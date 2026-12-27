package net.reelfren.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import net.reelfren.app.push.NotificationHelper
import net.reelfren.app.shield.AdDomainBlocker
import net.reelfren.app.shield.RedirectGuard
import net.reelfren.app.shield.ShieldScriptInjector
import net.reelfren.app.shield.ShieldWebChromeClient
import net.reelfren.app.shield.ShieldWebViewClient
import net.reelfren.app.shield.UrlSanitizer
import net.reelfren.app.update.AutoUpdater
import java.util.concurrent.atomic.AtomicInteger

class MainActivity : AppCompatActivity() {

    private data class RailAction(
        val iconRes: Int,
        val description: String,
        val onClick: () -> Unit
    )

    private lateinit var rootContainer: FrameLayout
    private lateinit var mainRow: LinearLayout
    private lateinit var sideRail: LinearLayout
    private lateinit var restoreRailHandle: ImageButton
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var activeServer: ServerEndpoint = ServerRegistry.defaultServer()
    private var isLandscapeLocked = false

    private val blockedPopupsCount = AtomicInteger(0)
    private val blockedAdsCount = AtomicInteger(0)
    private val blockedOverlaysCount = AtomicInteger(0)

    private val prefs by lazy { getSharedPreferences("reelfren_prefs", MODE_PRIVATE) }
    private val adDomainBlocker by lazy { AdDomainBlocker() }
    private val urlSanitizer by lazy { UrlSanitizer() }
    private val redirectGuard by lazy { RedirectGuard(adDomainBlocker) }
    private val scriptInjector by lazy { ShieldScriptInjector(this) }

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val uris = if (result.resultCode == RESULT_OK && result.data != null) {
                val clip = result.data?.clipData
                if (clip != null) {
                    Array(clip.itemCount) { idx -> clip.getItemAt(idx).uri }
                } else {
                    result.data?.data?.let { arrayOf(it) }
                }
            } else {
                null
            }
            filePathCallback?.onReceiveValue(uris)
            filePathCallback = null
        }

    private val notificationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ ->
            // Permission handled gracefully without interrupting browsing
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, true)
        window.statusBarColor = Color.parseColor("#0B0E17")
        window.navigationBarColor = Color.parseColor("#0B0E17")

        val savedServerId = prefs.getString("selected_server_id", null)
        activeServer = ServerRegistry.findById(savedServerId) ?: ServerRegistry.defaultServer()

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0B0E17"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        mainRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        swipeRefresh = SwipeRefreshLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                0,
                ViewGroup.LayoutParams.MATCH_PARENT,
                1f
            )
            setColorSchemeColors(Color.parseColor("#14B8A6"))
            setProgressBackgroundColorSchemeColor(Color.parseColor("#131722"))
            setOnRefreshListener { webView.reload() }
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0B0E17"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        swipeRefresh.addView(webView)
        mainRow.addView(swipeRefresh)

        sideRail = buildRightControlRail()
        sideRail.visibility = if (true) View.VISIBLE else View.GONE
        mainRow.addView(sideRail)

        restoreRailHandle = buildRestoreRailHandle()

        rootContainer.addView(mainRow)
        rootContainer.addView(restoreRailHandle)
        setContentView(rootContainer)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom)
            insets
        }

        configureWebView()
        setupBackNavigation()
        NotificationHelper.ensureChannels(this)
        requestPushPermissionIfNeeded()
        NotificationHelper.subscribeToDefaultTopic(this)

        val deepLinkUrl = extractDeepLinkUrl(intent)
        if (deepLinkUrl != null) {
            ServerRegistry.findByHost(Uri.parse(deepLinkUrl).host)?.let { matched ->
                activeServer = matched
            }
            webView.loadUrl(urlSanitizer.sanitize(deepLinkUrl))
        } else {
            loadServer(activeServer)
        }

        // Automatically check GitHub Releases for a newer plotzy.apk version
        AutoUpdater.checkForUpdate(this, silent = true)
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun buildRightControlRail(): LinearLayout {
        val rail = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setBackgroundColor(Color.parseColor("#0B0E17"))
            setPadding(dp(4), dp(6), dp(4), dp(6))
            layoutParams = LinearLayout.LayoutParams(
                dp(46),
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        val actions = listOf(
            RailAction(R.drawable.ic_rail_back, "Back") {
                if (webView.canGoBack()) webView.goBack()
            },
            RailAction(R.drawable.ic_rail_forward, "Forward") {
                if (webView.canGoForward()) webView.goForward()
            },
            RailAction(R.drawable.ic_rail_reload, "Reload") {
                webView.reload()
            },
            RailAction(R.drawable.ic_rail_home, "Home") {
                loadServer(activeServer)
            },
            RailAction(R.drawable.ic_rail_servers, "Switch Server") {
                showServerPickerDialog()
            },
            RailAction(R.drawable.ic_rail_close, "Hide Side Rail") {
                setSideRailVisible(false)
            },
            RailAction(R.drawable.ic_rail_rotate, "Toggle Screen Rotation") {
                toggleOrientation()
            },
            RailAction(R.drawable.ic_rail_info, "Shield & Server Info") {
                showShieldInfoDialog()
            }
        )

        actions.forEachIndexed { index, action ->
            val button = ImageButton(this).apply {
                contentDescription = action.description
                setImageResource(action.iconRes)
                scaleType = ImageView.ScaleType.CENTER_INSIDE
                setColorFilter(Color.parseColor("#E2E8F0"))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#131826"))
                    cornerRadius = dp(8).toFloat()
                    setStroke(dp(1), Color.parseColor("#242C3F"))
                }
                val params = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    0,
                    1f
                ).apply {
                    if (index > 0) topMargin = dp(5)
                }
                layoutParams = params
                setOnClickListener { action.onClick() }
            }
            rail.addView(button)
        }

        return rail
    }

    private fun buildRestoreRailHandle(): ImageButton {
        return ImageButton(this).apply {
            contentDescription = "Show Side Rail"
            setImageResource(R.drawable.ic_rail_back)
            scaleType = ImageView.ScaleType.CENTER_INSIDE
            setColorFilter(Color.parseColor("#E2E8F0"))
            background = GradientDrawable().apply {
                setColor(Color.argb(215, 19, 24, 38))
                cornerRadii = floatArrayOf(
                    dp(8).toFloat(), dp(8).toFloat(),
                    0f, 0f,
                    0f, 0f,
                    dp(8).toFloat(), dp(8).toFloat()
                )
                setStroke(dp(1), Color.parseColor("#2E3852"))
            }
            layoutParams = FrameLayout.LayoutParams(dp(26), dp(52)).apply {
                gravity = Gravity.END or Gravity.CENTER_VERTICAL
            }
            visibility = if (true) View.GONE else View.VISIBLE
            setOnClickListener { setSideRailVisible(true) }
        }
    }

    private fun setSideRailVisible(visible: Boolean) {
        sideRail.visibility = if (visible) View.VISIBLE else View.GONE
        restoreRailHandle.visibility = if (visible) View.GONE else View.VISIBLE
    }

    private fun toggleOrientation() {
        val currentIsLandscape =
            resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE
        isLandscapeLocked = !currentIsLandscape
        requestedOrientation = if (isLandscapeLocked) {
            ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        } else {
            ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        }
    }

    private fun showServerPickerDialog() {
        val servers = ServerRegistry.servers
        val labels = servers.map { "${it.label} — ${it.host}" }.toTypedArray()
        val checkedIndex = servers.indexOfFirst { it.id == activeServer.id }.coerceAtLeast(0)

        AlertDialog.Builder(this)
            .setTitle("Select Server")
            .setSingleChoiceItems(labels, checkedIndex) { dialog, which ->
                val chosen = servers[which]
                dialog.dismiss()
                loadServer(chosen)
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun showShieldInfoDialog() {
        val summary = buildString {
            appendLine("Server: ${activeServer.label}")
            append("Version: ${BuildConfig.VERSION_NAME}")
        }

        AlertDialog.Builder(this)
            .setTitle("Reelfren")
            .setMessage(summary)
            .setPositiveButton("Switch Server") { _, _ -> showServerPickerDialog() }
            .setNeutralButton("Check Update") { _, _ ->
                AutoUpdater.checkForUpdate(this, silent = false)
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun loadServer(server: ServerEndpoint) {
        activeServer = server
        prefs.edit().putString("selected_server_id", server.id).apply()
        webView.loadUrl(urlSanitizer.sanitize(server.url))
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        // Preserve login sessions, OAuth flows, and CAPTCHA challenge tokens
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = false
            displayZoomControls = false

            // Allow controlled multi-window ONLY for trusted OAuth/CAPTCHA popups in ShieldWebChromeClient;
            // script-initiated pop-unders are rejected automatically
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(true)

            // Standard mobile Chrome User-Agent prevents Cloudflare/CAPTCHA/WebView detection
            userAgentString = userAgentString
                .replace("; wv", "")
                .replace(Regex("Version/\\d+\\.\\d+\\s+"), "")
        }

        // Prevent websites from detecting Android WebView via the X-Requested-With header
        runCatching {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST)) {
                WebSettingsCompat.setRequestedWithHeaderOriginAllowList(webView.settings, emptySet())
            }
        }

        webView.addJavascriptInterface(ShieldJsBridge(), "ReelfrenShieldBridge")

        webView.webViewClient = ShieldWebViewClient(
            adDomainBlocker = adDomainBlocker,
            urlSanitizer = urlSanitizer,
            redirectGuard = redirectGuard,
            scriptInjector = scriptInjector,
            onPageLoadingChanged = { loading ->
                swipeRefresh.isRefreshing = loading
            }
        )

        webView.webChromeClient = ShieldWebChromeClient(
            activity = this,
            fullscreenContainer = rootContainer,
            adDomainBlocker = adDomainBlocker,
            onShowFileChooser = { callback, intent ->
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                fileChooserLauncher.launch(intent)
            }
        )
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val chrome = webView.webChromeClient as? ShieldWebChromeClient
                if (chrome?.isInFullscreen() == true) {
                    chrome.exitFullscreen()
                    return
                }
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    private fun requestPushPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private fun extractDeepLinkUrl(intent: Intent?): String? {
        val fromPush = intent?.getStringExtra(NotificationHelper.EXTRA_TARGET_URL)
        if (!fromPush.isNullOrBlank() && redirectGuard.isAllowedNavigation(Uri.parse(fromPush), hasUserGesture = true)) {
            return fromPush
        }
        val dataUri = intent?.data ?: return null
        return if (redirectGuard.isAllowedNavigation(dataUri, hasUserGesture = true)) {
            dataUri.toString()
        } else {
            null
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        extractDeepLinkUrl(intent)?.let { target ->
            ServerRegistry.findByHost(Uri.parse(target).host)?.let { matched ->
                activeServer = matched
            }
            webView.loadUrl(urlSanitizer.sanitize(target))
        }
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onDestroy() {
        CookieManager.getInstance().flush()
        webView.destroy()
        super.onDestroy()
    }

    private inner class ShieldJsBridge {
        @JavascriptInterface
        fun onShieldEvent(eventType: String, detail: String) {
            when {
                eventType.contains("popup") || eventType.contains("popunder") ->
                    blockedPopupsCount.incrementAndGet()
                eventType.contains("ad_") ->
                    blockedAdsCount.incrementAndGet()
                eventType.contains("clickjack") || eventType.contains("notification") ->
                    blockedOverlaysCount.incrementAndGet()
            }
        }

        @JavascriptInterface
        fun showNativeNotification(title: String, body: String, url: String) {
            if (url.isBlank() || redirectGuard.isAllowedNavigation(Uri.parse(url), hasUserGesture = true)) {
                NotificationHelper.showNotification(this@MainActivity, title, body, url.ifBlank { activeServer.url })
            }
        }
    }
}
