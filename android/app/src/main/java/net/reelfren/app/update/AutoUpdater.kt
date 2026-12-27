package net.reelfren.app.update

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.core.content.FileProvider
import net.reelfren.app.BuildConfig
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

object AutoUpdater {

    private val executor = Executors.newSingleThreadExecutor()

    private data class ReleaseInfo(
        val versionCode: Int,
        val versionName: String,
        val apkUrl: String,
        val notes: String
    )

    private data class FetchResult(
        val release: ReleaseInfo?,
        val errorMessage: String?
    )

    fun checkForUpdate(activity: Activity, silent: Boolean = true) {
        val repo = BuildConfig.GITHUB_REPO.trim()
        if (repo.isEmpty()) {
            if (!silent) {
                activity.runOnUiThread {
                    Toast.makeText(activity, "Auto-update repository not configured.", Toast.LENGTH_SHORT).show()
                }
            }
            return
        }

        if (!silent) {
            activity.runOnUiThread {
                Toast.makeText(activity, "Checking for updates...", Toast.LENGTH_SHORT).show()
            }
        }

        executor.execute {
            val result = fetchLatestRelease(repo)
            if (activity.isFinishing || activity.isDestroyed) return@execute

            val info = result.release
            if (info == null) {
                if (!silent) {
                    val msg = result.errorMessage ?: "Could not check for updates right now."
                    activity.runOnUiThread {
                        Toast.makeText(activity, msg, Toast.LENGTH_LONG).show()
                    }
                }
                return@execute
            }

            if (info.versionCode > BuildConfig.VERSION_CODE && info.apkUrl.isNotBlank()) {
                activity.runOnUiThread {
                    if (!activity.isFinishing && !activity.isDestroyed) {
                        showUpdateDialog(activity, info)
                    }
                }
            } else if (!silent) {
                activity.runOnUiThread {
                    Toast.makeText(
                        activity,
                        "Up to date (v${BuildConfig.VERSION_NAME}, latest v${info.versionName}).",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }
    }

    private fun fetchLatestRelease(repo: String): FetchResult {
        // Primary: live GitHub Releases API (no stale CDN redirect caching)
        val apiResult = runCatching { fetchFromGitHubApi(repo) }.getOrNull()
        if (apiResult?.release != null) {
            return apiResult
        }

        // Fallback: direct version.json asset with cache-buster
        val jsonResult = runCatching { fetchFromVersionJson(repo) }.getOrNull()
        if (jsonResult?.release != null) {
            return jsonResult
        }

        val err = apiResult?.errorMessage ?: jsonResult?.errorMessage
        return FetchResult(null, err ?: "Could not reach GitHub Releases.")
    }

    private fun fetchFromGitHubApi(repo: String): FetchResult {
        val apiUrl = "https://api.github.com/repos/$repo/releases/latest"
        val conn = openFollowingRedirects(apiUrl, accept = "application/vnd.github+json")
            ?: return FetchResult(null, "Connection failed.")
        return try {
            val code = conn.responseCode
            if (code == 404) {
                return FetchResult(null, "Releases not reachable (HTTP 404). Make sure the GitHub repo is Public.")
            }
            if (code !in 200..299) {
                return FetchResult(null, "Update check failed (HTTP $code).")
            }
            val text = conn.inputStream.bufferedReader().use { it.readText() }
            val json = JSONObject(text)
            val tagName = json.optString("tag_name", "").removePrefix("v")
            val body = json.optString("body", "A new version is ready to install.")
            val assets = json.optJSONArray("assets")

            var apkUrl = ""
            var versionJsonAssetUrl = ""
            if (assets != null) {
                for (i in 0 until assets.length()) {
                    val asset = assets.optJSONObject(i) ?: continue
                    val name = asset.optString("name", "")
                    val dlUrl = asset.optString("browser_download_url", "")
                    if (name.equals("plotzy.apk", ignoreCase = true) || name.endsWith(".apk", ignoreCase = true)) {
                        apkUrl = dlUrl
                    } else if (name.equals("version.json", ignoreCase = true)) {
                        versionJsonAssetUrl = dlUrl
                    }
                }
            }

            // Prefer exact versionCode inside the release's version.json asset when present
            if (versionJsonAssetUrl.isNotBlank()) {
                val parsed = runCatching { fetchVersionJsonDirect(versionJsonAssetUrl) }.getOrNull()
                if (parsed != null) {
                    return FetchResult(
                        parsed.copy(apkUrl = apkUrl.ifBlank { parsed.apkUrl }),
                        null
                    )
                }
            }

            val parsedCode = extractVersionCodeFromTag(tagName)
            if (parsedCode <= 0 || apkUrl.isBlank()) {
                return FetchResult(null, "Latest release has no plotzy.apk asset.")
            }
            FetchResult(ReleaseInfo(parsedCode, tagName.ifBlank { "$parsedCode" }, apkUrl, body), null)
        } finally {
            conn.disconnect()
        }
    }

    private fun fetchFromVersionJson(repo: String): FetchResult {
        val url = "https://github.com/$repo/releases/latest/download/version.json?t=${System.currentTimeMillis()}"
        val conn = openFollowingRedirects(url) ?: return FetchResult(null, "Connection failed.")
        return try {
            val code = conn.responseCode
            if (code == 404) {
                return FetchResult(null, "Update file not found (HTTP 404). Make sure the GitHub repo is Public.")
            }
            if (code !in 200..299) {
                return FetchResult(null, "Update check failed (HTTP $code).")
            }
            val text = conn.inputStream.bufferedReader().use { it.readText() }
            val info = parseVersionJson(text, repo)
            if (info == null) FetchResult(null, "Invalid version.json.") else FetchResult(info, null)
        } finally {
            conn.disconnect()
        }
    }

    private fun fetchVersionJsonDirect(url: String): ReleaseInfo? {
        val conn = openFollowingRedirects("$url?t=${System.currentTimeMillis()}") ?: return null
        return try {
            if (conn.responseCode !in 200..299) return null
            val text = conn.inputStream.bufferedReader().use { it.readText() }
            parseVersionJson(text, BuildConfig.GITHUB_REPO)
        } finally {
            conn.disconnect()
        }
    }

    private fun parseVersionJson(text: String, repo: String): ReleaseInfo? {
        val json = JSONObject(text)
        val versionCode = json.optInt("versionCode", 0)
        val versionName = json.optString("versionName", "")
        val apkUrl = json.optString(
            "apkUrl",
            "https://github.com/$repo/releases/latest/download/plotzy.apk"
        )
        val notes = json.optString("notes", "A new version is ready to install.")
        return if (versionCode <= 0) null else ReleaseInfo(versionCode, versionName, apkUrl, notes)
    }

    private fun extractVersionCodeFromTag(tag: String): Int {
        val parts = tag.split('.').mapNotNull { it.filter(Char::isDigit).toIntOrNull() }
        return when {
            parts.size >= 3 -> 100 + parts[2] * 10
            parts.isNotEmpty() -> parts.last()
            else -> 0
        }
    }

    private fun showUpdateDialog(activity: Activity, info: ReleaseInfo) {
        val message = buildString {
            appendLine("New version v${info.versionName} is available.")
            if (info.notes.isNotBlank()) {
                appendLine()
                append(info.notes)
            }
        }

        AlertDialog.Builder(activity)
            .setTitle("Update Available")
            .setMessage(message)
            .setPositiveButton("Update Now") { _, _ ->
                downloadAndInstallApk(activity, info)
            }
            .setNegativeButton("Later", null)
            .show()
    }

    private fun downloadAndInstallApk(activity: Activity, info: ReleaseInfo) {
        val padding = (20 * activity.resources.displayMetrics.density).toInt()
        val statusText = TextView(activity).apply {
            text = "Downloading plotzy.apk..."
            setPadding(0, 0, 0, padding / 2)
        }
        val progressBar = ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal).apply {
            isIndeterminate = true
            max = 100
        }
        val container = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(padding, padding, padding, padding / 2)
            addView(statusText)
            addView(progressBar)
        }

        val progressDialog = AlertDialog.Builder(activity)
            .setTitle("Updating to v${info.versionName}")
            .setView(container)
            .setCancelable(false)
            .show()

        executor.execute {
            val downloadedFile = runCatching {
                val updatesDir = File(activity.cacheDir, "updates").apply { mkdirs() }
                val apkFile = File(updatesDir, "plotzy.apk")
                if (apkFile.exists()) apkFile.delete()

                val conn = openFollowingRedirects(info.apkUrl)
                    ?: error("Connection failed")
                try {
                    if (conn.responseCode !in 200..299) {
                        error("HTTP ${conn.responseCode}")
                    }
                    val totalBytes = conn.contentLengthLong
                    var downloadedBytes = 0L
                    conn.inputStream.use { input ->
                        FileOutputStream(apkFile).use { output ->
                            val buffer = ByteArray(16 * 1024)
                            while (true) {
                                val read = input.read(buffer)
                                if (read == -1) break
                                output.write(buffer, 0, read)
                                downloadedBytes += read
                                if (totalBytes > 0) {
                                    val pct = ((downloadedBytes * 100) / totalBytes).toInt().coerceIn(0, 100)
                                    activity.runOnUiThread {
                                        progressBar.isIndeterminate = false
                                        progressBar.progress = pct
                                        statusText.text = "Downloading plotzy.apk ($pct%)..."
                                    }
                                }
                            }
                        }
                    }
                } finally {
                    conn.disconnect()
                }
                apkFile
            }.getOrNull()

            activity.runOnUiThread {
                if (progressDialog.isShowing) progressDialog.dismiss()
                if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread

                if (downloadedFile == null || !downloadedFile.exists()) {
                    Toast.makeText(activity, "Download failed. Please try again later.", Toast.LENGTH_LONG).show()
                    return@runOnUiThread
                }
                installApkFile(activity, downloadedFile)
            }
        }
    }

    private fun installApkFile(activity: Activity, apkFile: File) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !activity.packageManager.canRequestPackageInstalls()
        ) {
            AlertDialog.Builder(activity)
                .setTitle("Allow App Updates")
                .setMessage("Enable \"Install unknown apps\" for this app, then tap Update again.")
                .setPositiveButton("Open Settings") { _, _ ->
                    val settingsIntent = Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:${activity.packageName}")
                    )
                    activity.startActivity(settingsIntent)
                }
                .setNegativeButton("Cancel", null)
                .show()
            return
        }

        val apkUri = FileProvider.getUriForFile(
            activity,
            "${activity.packageName}.fileprovider",
            apkFile
        )
        val installIntent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(apkUri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        activity.startActivity(installIntent)
    }

    private fun openFollowingRedirects(
        rawUrl: String,
        accept: String? = null,
        maxRedirects: Int = 6
    ): HttpURLConnection? {
        var currentUrl = rawUrl
        repeat(maxRedirects) {
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                useCaches = false
                connectTimeout = 15_000
                readTimeout = 30_000
                setRequestProperty("Cache-Control", "no-cache")
                setRequestProperty("User-Agent", "PlotzyAndroid/${BuildConfig.VERSION_NAME}")
                if (!accept.isNullOrBlank()) {
                    setRequestProperty("Accept", accept)
                }
            }
            val code = conn.responseCode
            if (code == HttpURLConnection.HTTP_MOVED_PERM ||
                code == HttpURLConnection.HTTP_MOVED_TEMP ||
                code == HttpURLConnection.HTTP_SEE_OTHER ||
                code == 307 || code == 308
            ) {
                val nextLocation = conn.getHeaderField("Location")
                conn.disconnect()
                if (nextLocation.isNullOrBlank()) return null
                currentUrl = URL(URL(currentUrl), nextLocation).toString()
            } else {
                return conn
            }
        }
        return null
    }
}
