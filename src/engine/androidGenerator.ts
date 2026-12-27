import type { ApkProjectConfig, GeneratedFile } from '../types/apkConfig';
import {
  buildInjectedShieldScript,
  extractPrimaryHost,
  getEnabledServerHosts,
} from './shieldRuntime';

function packageToPath(packageName: string): string {
  const safe = packageName.replace(/[^a-zA-Z0-9._]/g, '') || 'net.reelfren.app';
  return safe.split('.').filter(Boolean).join('/');
}

function escapeKotlinString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$');
}

function formatKotlinStringSet(items: string[], indent = '        '): string {
  return items
    .map((item) => `${indent}"${escapeKotlinString(item.trim().toLowerCase())}"`)
    .join(',\n');
}

export function generateAndroidProject(config: ApkProjectConfig): GeneratedFile[] {
  const pkg = config.packageName.replace(/[^a-zA-Z0-9._]/g, '') || 'net.reelfren.app';
  const pkgPath = packageToPath(pkg);
  const primaryHost = extractPrimaryHost(config.targetUrl);
  const targetUrl = config.targetUrl.startsWith('http')
    ? config.targetUrl
    : `https://${config.targetUrl}`;
  const enabledServers = config.servers.filter((s) => s.enabled && s.url.trim().length > 0);
  const effectiveServers =
    enabledServers.length > 0
      ? enabledServers
      : [{ id: 'primary', label: config.appName, url: targetUrl, enabled: true }];
  const enabledServerHosts = getEnabledServerHosts(config);
  const shieldJs = buildInjectedShieldScript(config);

  const files: GeneratedFile[] = [];

  // 1. settings.gradle.kts
  files.push({
    path: 'settings.gradle.kts',
    language: 'gradle',
    category: 'Build & CI',
    description: 'Root Gradle settings and Maven repository configuration.',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "${escapeKotlinString(config.appName.replace(/\s+/g, ''))}Android"
include(":app")
`,
  });

  // 2. Root build.gradle.kts
  files.push({
    path: 'build.gradle.kts',
    language: 'gradle',
    category: 'Build & CI',
    description: 'Root Gradle plugin versions (AGP 8.7, Kotlin 2.1, Google Services).',
    content: `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.1.0" apply false
    id("com.google.gms.google-services") version "4.4.2" apply false
}
`,
  });

  // 3. gradle.properties
  files.push({
    path: 'gradle.properties',
    language: 'properties',
    category: 'Build & CI',
    description: 'JVM memory, AndroidX, and Gradle build performance flags.',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
org.gradle.caching=true
org.gradle.parallel=true
`,
  });

  // 4. gradle-wrapper.properties
  files.push({
    path: 'gradle/wrapper/gradle-wrapper.properties',
    language: 'properties',
    category: 'Build & CI',
    description: 'Gradle 8.10.2 wrapper distribution descriptor.',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.10.2-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  });

  // 5. app/build.gradle.kts
  files.push({
    path: 'app/build.gradle.kts',
    language: 'gradle',
    category: 'Build & CI',
    description: 'Application module build config with AndroidX WebKit, SwipeRefresh, and conditional FCM.',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Automatically enable Google Services when app/google-services.json is present
if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

android {
    namespace = "${pkg}"
    compileSdk = ${config.targetSdk}

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${config.minSdk}
        targetSdk = ${config.targetSdk}
        versionCode = ${config.versionCode}
        versionName = "${escapeKotlinString(config.versionName)}"

        buildConfigField("String", "TARGET_URL", "\\"${escapeKotlinString(targetUrl)}\\"")
        buildConfigField("String", "PRIMARY_HOST", "\\"${escapeKotlinString(primaryHost)}\\"")
        buildConfigField("String", "FCM_CHANNEL_ID", "\\"${escapeKotlinString(config.fcmDefaultChannelId)}\\"")
        buildConfigField("String", "FCM_CHANNEL_NAME", "\\"${escapeKotlinString(config.fcmDefaultChannelName)}\\"")
        buildConfigField("String", "FCM_TOPIC", "\\"${escapeKotlinString(config.fcmTopic)}\\"")
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation("com.google.android.material:material:1.12.0")
${
  config.features.pushNotifications
    ? `
    // Firebase Cloud Messaging for native push notifications
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-messaging-ktx")`
    : ''
}
}
`,
  });

  // 6. app/proguard-rules.pro
  files.push({
    path: 'app/proguard-rules.pro',
    language: 'proguard',
    category: 'Build & CI',
    description: 'R8 keep rules for JavascriptInterface bridge and FCM messaging service.',
    content: `-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class ${pkg}.shield.** { *; }
-keep class ${pkg}.push.** { *; }
`,
  });

  // 7. AndroidManifest.xml
  files.push({
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    category: 'Android Source',
    description: 'App permissions, HTTPS deep links, hardware-accelerated activity, and FCM service registration.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
${
  config.features.pushNotifications
    ? `    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.VIBRATE" />`
    : ''
}

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:networkSecurityConfig="@xml/network_security_config"
        android:supportsRtl="true"
        android:theme="@style/Theme.Reelfren"
        android:usesCleartextTraffic="false">

        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden|smallestScreenSize"
            android:exported="true"
            android:launchMode="singleTop"
            android:windowSoftInputMode="adjustResize">

            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
${enabledServerHosts
  .map(
    (host) => `                <data
                    android:host="${host}"
                    android:scheme="https" />`
  )
  .join('\n')}
            </intent-filter>
        </activity>
${
  config.features.pushNotifications
    ? `
        <service
            android:name=".push.ReelfrenMessagingService"
            android:exported="false">
            <intent-filter>
                <action android:name="com.google.firebase.MESSAGING_EVENT" />
            </intent-filter>
        </service>

        <meta-data
            android:name="com.google.firebase.messaging.default_notification_channel_id"
            android:value="@string/default_notification_channel_id" />
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_icon"
            android:resource="@drawable/ic_notification" />
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_color"
            android:resource="@color/brand_primary" />`
    : ''
}
    </application>
</manifest>
`,
  });

  // 7b. ServerRegistry.kt
  files.push({
    path: `app/src/main/java/${pkgPath}/ServerRegistry.kt`,
    language: 'kotlin',
    category: 'Android Source',
    description: 'Configured primary and mirror server endpoints with allowed host registry.',
    content: `package ${pkg}

data class ServerEndpoint(
    val id: String,
    val label: String,
    val url: String,
    val host: String
)

object ServerRegistry {

    val servers: List<ServerEndpoint> = listOf(
${effectiveServers
  .map((s) => {
    const normalizedUrl = s.url.startsWith('http') ? s.url.trim() : `https://${s.url.trim()}`;
    const host = extractPrimaryHost(normalizedUrl);
    return `        ServerEndpoint(
            id = "${escapeKotlinString(s.id)}",
            label = "${escapeKotlinString(s.label)}",
            url = "${escapeKotlinString(normalizedUrl)}",
            host = "${escapeKotlinString(host)}"
        )`;
  })
  .join(',\n')}
    )

    val allowedHosts: Set<String> = hashSetOf(
${formatKotlinStringSet(enabledServerHosts)}
    )

    fun defaultServer(): ServerEndpoint =
        servers.firstOrNull { it.url.equals(BuildConfig.TARGET_URL, ignoreCase = true) }
            ?: servers.first()

    fun findById(id: String?): ServerEndpoint? =
        servers.firstOrNull { it.id == id }

    fun findByHost(host: String?): ServerEndpoint? {
        val target = host?.lowercase()?.trim().orEmpty()
        if (target.isEmpty()) return null
        return servers.firstOrNull { target == it.host || target.endsWith(".\${it.host}") }
    }
}
`,
  });

  // 8. MainActivity.kt
  files.push({
    path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
    language: 'kotlin',
    category: 'Android Source',
    description: 'Native Activity hosting full-height hardened WebView with right-side 10-button control rail (Back, Forward, Scroll, Reload, Home, Server Switcher, Collapse, Rotate, Info).',
    content: `package ${pkg}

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
import ${pkg}.push.NotificationHelper
import ${pkg}.shield.AdDomainBlocker
import ${pkg}.shield.RedirectGuard
import ${pkg}.shield.ShieldScriptInjector
import ${pkg}.shield.ShieldWebChromeClient
import ${pkg}.shield.ShieldWebViewClient
import ${pkg}.shield.UrlSanitizer
import java.util.concurrent.atomic.AtomicInteger

class MainActivity : AppCompatActivity() {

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
        window.statusBarColor = Color.parseColor("${config.themeColorHex}")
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
        sideRail.visibility = if (${config.enableSideControlRail}) View.VISIBLE else View.GONE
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
${
  config.features.pushNotifications
    ? `        NotificationHelper.ensureChannels(this)
        requestPushPermissionIfNeeded()
        NotificationHelper.subscribeToDefaultTopic()`
    : ''
}

        val deepLinkUrl = extractDeepLinkUrl(intent)
        if (deepLinkUrl != null) {
            ServerRegistry.findByHost(Uri.parse(deepLinkUrl).host)?.let { matched ->
                activeServer = matched
            }
            webView.loadUrl(urlSanitizer.sanitize(deepLinkUrl))
        } else {
            loadServer(activeServer)
        }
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

        val actions: List<Triple<Int, String, () -> Unit>> = listOf(
            Triple(R.drawable.ic_rail_back, "Back") {
                if (webView.canGoBack()) webView.goBack()
            },
            Triple(R.drawable.ic_rail_forward, "Forward") {
                if (webView.canGoForward()) webView.goForward()
            },
            Triple(R.drawable.ic_rail_up, "Scroll Up") {
                webView.pageUp(false)
            },
            Triple(R.drawable.ic_rail_down, "Scroll Down") {
                webView.pageDown(false)
            },
            Triple(R.drawable.ic_rail_reload, "Reload") {
                webView.reload()
            },
            Triple(R.drawable.ic_rail_home, "Home") {
                loadServer(activeServer)
            },
            Triple(R.drawable.ic_rail_servers, "Switch Server") {
                showServerPickerDialog()
            },
            Triple(R.drawable.ic_rail_close, "Hide Side Rail") {
                setSideRailVisible(false)
            },
            Triple(R.drawable.ic_rail_rotate, "Toggle Screen Rotation") {
                toggleOrientation()
            },
            Triple(R.drawable.ic_rail_info, "Shield & Server Info") {
                showShieldInfoDialog()
            }
        )

        actions.forEachIndexed { index, (iconRes, description, handler) ->
            val button = ImageButton(this).apply {
                contentDescription = description
                setImageResource(iconRes)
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
                setOnClickListener { handler() }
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
            visibility = if (${config.enableSideControlRail}) View.GONE else View.VISIBLE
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
        val labels = servers.map { "\${it.label} — \${it.host}" }.toTypedArray()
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
            appendLine("Active Server: \${activeServer.label}")
            appendLine("URL: \${webView.url ?: activeServer.url}")
            appendLine()
            appendLine("Shield Runtime Counters:")
            appendLine("• Pop-ups / Pop-unders blocked: \${blockedPopupsCount.get()}")
            appendLine("• Ad frames & domains blocked: \${blockedAdsCount.get()}")
            appendLine("• Clickjacking / fake prompts removed: \${blockedOverlaysCount.get()}")
            appendLine("• Configured servers: \${ServerRegistry.servers.size}")
        }

        AlertDialog.Builder(this)
            .setTitle("${escapeKotlinString(config.appName)} Shield")
            .setMessage(summary)
            .setPositiveButton("Switch Server") { _, _ -> showServerPickerDialog() }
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
        cookieManager.setAcceptThirdPartyCookies(webView, ${config.features.preserveLoginsAndCaptcha})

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
            javaScriptCanOpenWindowsAutomatically = ${!config.features.blockPopupsAndPopunders}
            setSupportMultipleWindows(${config.features.preserveLoginsAndCaptcha || !config.features.blockPopupsAndPopunders})

            // Standard mobile Chrome User-Agent segment prevents CAPTCHA/login rejections
            userAgentString = userAgentString.replace("; wv", "")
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
            ${
              config.features.pushNotifications
                ? `if (url.isBlank() || redirectGuard.isAllowedNavigation(Uri.parse(url), hasUserGesture = true)) {
                NotificationHelper.showNotification(this@MainActivity, title, body, url.ifBlank { activeServer.url })
            }`
                : '// Native push notifications disabled in configuration'
            }
        }
    }
}
`,
  });

  // 9. AdDomainBlocker.kt
  files.push({
    path: `app/src/main/java/${pkgPath}/shield/AdDomainBlocker.kt`,
    language: 'kotlin',
    category: 'Shield Engine',
    description: 'O(1) host and parent-suffix domain blocker with trusted login/CAPTCHA allowlist exemptions.',
    content: `package ${pkg}.shield

import android.net.Uri
import android.webkit.WebResourceResponse
import ${pkg}.ServerRegistry
import java.io.ByteArrayInputStream

class AdDomainBlocker {

    private val domainBlockingEnabled = ${config.features.domainBlocking}
    private val preserveAuthAndCaptcha = ${config.features.preserveLoginsAndCaptcha}

    private val configuredServerHosts: Set<String> = ServerRegistry.allowedHosts

    private val trustedAuthAndCaptchaDomains: Set<String> = hashSetOf(
${formatKotlinStringSet(config.trustedAuthAndCaptchaDomains)}
    )

    private val blockedAdDomains: Set<String> = hashSetOf(
${formatKotlinStringSet(config.blockedDomains)}
    )

    fun isTrustedHost(host: String?): Boolean {
        val normalized = host?.lowercase()?.trim().orEmpty()
        if (normalized.isEmpty()) return false
        if (matchesHostOrSuffix(normalized, configuredServerHosts)) return true
        if (!preserveAuthAndCaptcha) return false
        return matchesHostOrSuffix(normalized, trustedAuthAndCaptchaDomains)
    }

    fun isBlockedAdUrl(uri: Uri?): Boolean {
        if (!domainBlockingEnabled || uri == null) return false
        val host = uri.host?.lowercase()?.trim().orEmpty()
        if (host.isEmpty()) return false
        if (isTrustedHost(host)) return false
        return matchesHostOrSuffix(host, blockedAdDomains)
    }

    fun emptyBlockedResponse(): WebResourceResponse {
        return WebResourceResponse(
            "text/plain",
            "UTF-8",
            204,
            "No Content",
            mapOf("X-Reelfren-Shield" to "Blocked"),
            ByteArrayInputStream(ByteArray(0))
        )
    }

    private fun matchesHostOrSuffix(host: String, domainSet: Set<String>): Boolean {
        if (domainSet.contains(host)) return true
        val labels = host.split('.')
        for (index in 1 until labels.size - 1) {
            val candidate = labels.subList(index, labels.size).joinToString(".")
            if (domainSet.contains(candidate)) return true
        }
        return false
    }
}
`,
  });

  // 10. UrlSanitizer.kt
  files.push({
    path: `app/src/main/java/${pkgPath}/shield/UrlSanitizer.kt`,
    language: 'kotlin',
    category: 'Shield Engine',
    description: 'Strips known ad & referral tracking query parameters while preserving login, search, and OAuth tokens.',
    content: `package ${pkg}.shield

import android.net.Uri

class UrlSanitizer {

    private val enabled = ${config.features.stripTrackingParams}
    private val preserveAuthAndCaptcha = ${config.features.preserveLoginsAndCaptcha}

    private val trackingParams: Set<String> = hashSetOf(
${formatKotlinStringSet(config.trackingParams)}
    )

    private val authOrCaptchaPathRegex = Regex(
        "/(oauth|auth|login|signin|sso|callback|cdn-cgi/challenge)|(__cf_chl|recaptcha|hcaptcha|turnstile|cf_clearance)",
        RegexOption.IGNORE_CASE
    )

    fun sanitize(rawUrl: String): String {
        if (!enabled) return rawUrl
        if (preserveAuthAndCaptcha && authOrCaptchaPathRegex.containsMatchIn(rawUrl)) {
            return rawUrl
        }
        val uri = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return rawUrl
        val queryNames = runCatching { uri.queryParameterNames }.getOrNull() ?: return rawUrl
        if (queryNames.isEmpty()) return rawUrl

        var strippedAny = false
        val builder = uri.buildUpon().clearQuery()

        for (name in queryNames) {
            val lower = name.lowercase()
            if (trackingParams.contains(lower) || lower.startsWith("utm_")) {
                strippedAny = true
                continue
            }
            for (value in uri.getQueryParameters(name)) {
                builder.appendQueryParameter(name, value)
            }
        }

        return if (strippedAny) builder.build().toString() else rawUrl
    }
}
`,
  });

  // 11. RedirectGuard.kt
  files.push({
    path: `app/src/main/java/${pkgPath}/shield/RedirectGuard.kt`,
    language: 'kotlin',
    category: 'Shield Engine',
    description: 'Stops off-site ad redirects and app hijacks while preserving OAuth login handshakes and Cloudflare/CAPTCHA challenge redirects.',
    content: `package ${pkg}.shield

import android.net.Uri
import android.os.SystemClock

class RedirectGuard(
    private val adDomainBlocker: AdDomainBlocker
) {

    private val enabled = ${config.features.stopUnwantedRedirects}
    private val browserMode = ${config.browserMode}
    private val preserveAuthAndCaptcha = ${config.features.preserveLoginsAndCaptcha}
    private val maxRedirectsPerSecond = ${config.maxRedirectsPerSecond}
    private val recentRedirects = ArrayDeque<Long>()

    private val authChallengeRegex = Regex(
        "/(oauth|auth|login|signin|sso|callback|cdn-cgi/challenge)|(__cf_chl|cf_clearance|recaptcha|hcaptcha|turnstile)",
        RegexOption.IGNORE_CASE
    )

    fun isAllowedNavigation(uri: Uri?, hasUserGesture: Boolean): Boolean {
        if (uri == null) return false
        val scheme = uri.scheme?.lowercase().orEmpty()

        // Always reject non-HTTP(S) hijack schemes (intent://, market://, ad-app://)
        if (scheme != "https" && scheme != "http") {
            return false
        }

        if (adDomainBlocker.isBlockedAdUrl(uri)) {
            return false
        }

        if (!enabled) return true

        val host = uri.host?.lowercase().orEmpty()
        val fullUrl = uri.toString()
        val isTrusted = adDomainBlocker.isTrustedHost(host)

        // Always allow Cloudflare challenge handshakes and OAuth login callbacks
        if (preserveAuthAndCaptcha && (isTrusted || authChallengeRegex.containsMatchIn(fullUrl))) {
            if (authChallengeRegex.containsMatchIn(fullUrl)) {
                return true
            }
            if (!hasUserGesture && isRedirectBurst()) {
                return false
            }
            return true
        }

        if (isTrusted) {
            if (!hasUserGesture && isRedirectBurst()) {
                return false
            }
            return true
        }

        // In Browser Mode, allow explicit user-tapped links to non-ad HTTPS sites,
        // while still blocking automatic script-triggered off-site redirects
        if (browserMode && hasUserGesture) {
            return true
        }

        // Reject automatic or untrusted cross-origin redirects
        return false
    }

    private fun isRedirectBurst(): Boolean {
        val now = SystemClock.elapsedRealtime()
        while (recentRedirects.isNotEmpty() && now - recentRedirects.first() > 1000L) {
            recentRedirects.removeFirst()
        }
        recentRedirects.addLast(now)
        return recentRedirects.size > maxRedirectsPerSecond
    }
}
`,
  });

  // 12. ShieldWebViewClient.kt
  files.push({
    path: `app/src/main/java/${pkgPath}/shield/ShieldWebViewClient.kt`,
    language: 'kotlin',
    category: 'Shield Engine',
    description: 'Intercepts subresources, enforces redirect & URL sanitization rules, and injects the MutationObserver shield.',
    content: `package ${pkg}.shield

import android.graphics.Bitmap
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient

class ShieldWebViewClient(
    private val adDomainBlocker: AdDomainBlocker,
    private val urlSanitizer: UrlSanitizer,
    private val redirectGuard: RedirectGuard,
    private val scriptInjector: ShieldScriptInjector,
    private val onPageLoadingChanged: (Boolean) -> Unit
) : WebViewClient() {

    override fun shouldInterceptRequest(
        view: WebView,
        request: WebResourceRequest
    ): WebResourceResponse? {
        if (adDomainBlocker.isBlockedAdUrl(request.url)) {
            return adDomainBlocker.emptyBlockedResponse()
        }
        return super.shouldInterceptRequest(view, request)
    }

    override fun shouldOverrideUrlLoading(
        view: WebView,
        request: WebResourceRequest
    ): Boolean {
        val uri = request.url

        if (!redirectGuard.isAllowedNavigation(uri, request.hasGesture())) {
            // Returning true cancels the unwanted redirect or ad hijack
            return true
        }

        val rawUrl = uri.toString()
        val sanitizedUrl = urlSanitizer.sanitize(rawUrl)
        if (sanitizedUrl != rawUrl) {
            view.loadUrl(sanitizedUrl)
            return true
        }

        return false
    }

    override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
        super.onPageStarted(view, url, favicon)
        onPageLoadingChanged(true)
        scriptInjector.inject(view)
    }

    override fun onPageFinished(view: WebView, url: String?) {
        super.onPageFinished(view, url)
        onPageLoadingChanged(false)
        // Persist newly issued login sessions and Cloudflare cf_clearance cookies immediately
        android.webkit.CookieManager.getInstance().flush()
        scriptInjector.inject(view)
    }
}
`,
  });

  // 13. ShieldWebChromeClient.kt
  files.push({
    path: `app/src/main/java/${pkgPath}/shield/ShieldWebChromeClient.kt`,
    language: 'kotlin',
    category: 'Shield Engine',
    description: 'Blocks ad pop-ups/pop-unders while preserving trusted OAuth & CAPTCHA popup dialogs, fullscreen video, and file uploads.',
    content: `package ${pkg}.shield

import android.annotation.SuppressLint
import android.app.Activity
import android.app.Dialog
import android.content.Intent
import android.content.pm.ActivityInfo
import android.net.Uri
import android.os.Message
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout

class ShieldWebChromeClient(
    private val activity: Activity,
    private val fullscreenContainer: FrameLayout,
    private val adDomainBlocker: AdDomainBlocker,
    private val onShowFileChooser: (ValueCallback<Array<Uri>>, Intent) -> Unit
) : WebChromeClient() {

    private var customView: View? = null
    private var customViewCallback: CustomViewCallback? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreateWindow(
        view: WebView?,
        isDialog: Boolean,
        isUserGesture: Boolean,
        resultMsg: Message?
    ): Boolean {
        ${
          config.features.blockPopupsAndPopunders
            ? `// Always reject script-triggered pop-unders without a user tap gesture
        if (!isUserGesture || resultMsg == null || view == null) {
            return false
        }
        ${
          config.features.preserveLoginsAndCaptcha
            ? `// Inspect target URL in a hidden child WebView: allow ONLY trusted OAuth/Login/CAPTCHA dialogs
        val childWebView = WebView(activity).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.userAgentString = settings.userAgentString.replace("; wv", "")
        }
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(childWebView, true)

        var authDialog: Dialog? = null

        childWebView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                v: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                if (adDomainBlocker.isBlockedAdUrl(request.url)) {
                    return adDomainBlocker.emptyBlockedResponse()
                }
                return super.shouldInterceptRequest(v, request)
            }

            override fun shouldOverrideUrlLoading(
                v: WebView,
                request: WebResourceRequest
            ): Boolean {
                val uri = request.url
                val host = uri.host?.lowercase().orEmpty()
                if (adDomainBlocker.isBlockedAdUrl(uri) || !adDomainBlocker.isTrustedHost(host)) {
                    // Kill ad pop-up immediately before it ever becomes visible
                    authDialog?.dismiss()
                    v.stopLoading()
                    v.destroy()
                    return true
                }
                // Show clean modal dialog ONLY for verified OAuth / Login / CAPTCHA popups
                if (authDialog == null && !activity.isFinishing) {
                    authDialog = Dialog(activity, android.R.style.Theme_DeviceDefault_NoActionBar_Fullscreen).apply {
                        setContentView(childWebView)
                        setOnDismissListener {
                            CookieManager.getInstance().flush()
                            childWebView.destroy()
                        }
                        show()
                    }
                }
                return false
            }
        }

        childWebView.webChromeClient = object : WebChromeClient() {
            override fun onCloseWindow(window: WebView?) {
                authDialog?.dismiss()
            }
        }

        val transport = resultMsg.obj as? WebView.WebViewTransport ?: return false
        transport.webView = childWebView
        resultMsg.sendToTarget()
        return true`
            : `return false`
        }`
            : `return super.onCreateWindow(view, isDialog, isUserGesture, resultMsg)`
        }
    }

    override fun onJsAlert(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
        ${
          config.features.fakeNotificationRemoval
            ? `val host = runCatching { Uri.parse(url.orEmpty()).host }.getOrNull()
        if (!adDomainBlocker.isTrustedHost(host)) {
            result?.cancel()
            return true
        }`
            : ''
        }
        return super.onJsAlert(view, url, message, result)
    }

    override fun onJsConfirm(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
        ${
          config.features.fakeNotificationRemoval
            ? `val host = runCatching { Uri.parse(url.orEmpty()).host }.getOrNull()
        if (!adDomainBlocker.isTrustedHost(host)) {
            result?.cancel()
            return true
        }`
            : ''
        }
        return super.onJsConfirm(view, url, message, result)
    }

    override fun onJsPrompt(
        view: WebView?,
        url: String?,
        message: String?,
        defaultValue: String?,
        result: JsPromptResult?
    ): Boolean {
        ${
          config.features.fakeNotificationRemoval
            ? `val host = runCatching { Uri.parse(url.orEmpty()).host }.getOrNull()
        if (!adDomainBlocker.isTrustedHost(host)) {
            result?.cancel()
            return true
        }`
            : ''
        }
        return super.onJsPrompt(view, url, message, defaultValue, result)
    }

    override fun onShowFileChooser(
        webView: WebView?,
        filePathCallback: ValueCallback<Array<Uri>>,
        fileChooserParams: FileChooserParams
    ): Boolean {
        val intent = runCatching { fileChooserParams.createIntent() }.getOrNull() ?: return false
        onShowFileChooser(filePathCallback, intent)
        return true
    }

    override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
        if (customView != null) {
            callback?.onCustomViewHidden()
            return
        }
        customView = view
        customViewCallback = callback
        fullscreenContainer.addView(
            view,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
        activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
    }

    override fun onHideCustomView() {
        exitFullscreen()
    }

    fun isInFullscreen(): Boolean = customView != null

    fun exitFullscreen() {
        customView?.let { fullscreenContainer.removeView(it) }
        customView = null
        customViewCallback?.onCustomViewHidden()
        customViewCallback = null
        activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    }
}
`,
  });

  // 14. ShieldScriptInjector.kt + assets/shield_engine.js
  files.push({
    path: `app/src/main/java/${pkgPath}/shield/ShieldScriptInjector.kt`,
    language: 'kotlin',
    category: 'Shield Engine',
    description: 'Loads and caches assets/shield_engine.js once into memory and evaluates it safely inside WebView.',
    content: `package ${pkg}.shield

import android.content.Context
import android.webkit.WebView

class ShieldScriptInjector(context: Context) {

    private val cachedScript: String by lazy {
        context.assets.open("shield_engine.js").bufferedReader().use { it.readText() }
    }

    fun inject(webView: WebView) {
        webView.evaluateJavascript(cachedScript, null)
    }
}
`,
  });

  files.push({
    path: 'app/src/main/assets/shield_engine.js',
    language: 'javascript',
    category: 'Shield Engine',
    description: 'Real-time rAF-batched MutationObserver for dynamic ad frame removal, clickjacking defense, pop-up trapping, and fake notification removal.',
    content: shieldJs,
  });

  // 15. Push Notifications: ReelfrenMessagingService.kt & NotificationHelper.kt
  files.push({
    path: `app/src/main/java/${pkgPath}/push/NotificationHelper.kt`,
    language: 'kotlin',
    category: 'Push & Resources',
    description: 'Creates Android 8+ NotificationChannel, displays high-priority deep-link notifications, and manages FCM topic subscription.',
    content: `package ${pkg}.push

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import ${pkg}.BuildConfig
import ${pkg}.MainActivity
import ${pkg}.R
${
  config.features.pushNotifications
    ? `import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging`
    : ''
}

object NotificationHelper {

    const val EXTRA_TARGET_URL = "extra_reelfren_target_url"

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                BuildConfig.FCM_CHANNEL_ID,
                BuildConfig.FCM_CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Updates, replies, and release alerts from ${escapeKotlinString(config.appName)}"
                enableVibration(true)
            }
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.createNotificationChannel(channel)
        }
    }

    fun subscribeToDefaultTopic() {
        ${
          config.features.pushNotifications
            ? `runCatching {
            if (FirebaseApp.getApps(FirebaseApp.getInstance().applicationContext).isNotEmpty()) {
                FirebaseMessaging.getInstance().subscribeToTopic(BuildConfig.FCM_TOPIC)
            }
        }`
            : '// Push notifications disabled in configuration'
        }
    }

    fun showNotification(context: Context, title: String, body: String, targetUrl: String) {
        ensureChannels(context)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        val tapIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_TARGET_URL, targetUrl)
        }

        val pendingIntent = PendingIntent.getActivity(
            context,
            targetUrl.hashCode(),
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(context, BuildConfig.FCM_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title.ifBlank { "${escapeKotlinString(config.appName)}" })
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        NotificationManagerCompat.from(context)
            .notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), notification)
    }
}
`,
  });

  if (config.features.pushNotifications) {
    files.push({
      path: `app/src/main/java/${pkgPath}/push/ReelfrenMessagingService.kt`,
      language: 'kotlin',
      category: 'Push & Resources',
      description: 'FirebaseMessagingService handling remote push notifications and deep-link URLs.',
      content: `package ${pkg}.push

import ${pkg}.BuildConfig
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class ReelfrenMessagingService : FirebaseMessagingService() {

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)

        val title = message.notification?.title
            ?: message.data["title"]
            ?: "${escapeKotlinString(config.appName)}"
        val body = message.notification?.body
            ?: message.data["body"]
            ?: "New update available"
        val targetUrl = message.data["url"] ?: BuildConfig.TARGET_URL

        NotificationHelper.showNotification(
            context = applicationContext,
            title = title,
            body = body,
            targetUrl = targetUrl
        )
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        // Forward refreshed FCM device token to your backend if targeted per-user push is needed
    }
}
`,
    });
  }

  // 16. Android Resources (strings.xml, colors.xml, themes.xml, network_security_config.xml, adaptive icons)
  files.push({
    path: 'app/src/main/res/values/strings.xml',
    language: 'xml',
    category: 'Push & Resources',
    description: 'Application name and default notification channel string resources.',
    content: `<resources>
    <string name="app_name">${config.appName.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</string>
    <string name="default_notification_channel_id">${config.fcmDefaultChannelId}</string>
</resources>
`,
  });

  files.push({
    path: 'app/src/main/res/values/colors.xml',
    language: 'xml',
    category: 'Push & Resources',
    description: 'Brand primary color and launcher icon background palette.',
    content: `<resources>
    <color name="brand_primary">${config.themeColorHex}</color>
    <color name="launcher_bg">#0F172A</color>
</resources>
`,
  });

  files.push({
    path: 'app/src/main/res/values/themes.xml',
    language: 'xml',
    category: 'Push & Resources',
    description: 'Material 3 NoActionBar theme for edge-to-edge full-viewport WebView presentation.',
    content: `<resources>
    <style name="Theme.Reelfren" parent="Theme.Material3.DayNight.NoActionBar">
        <item name="colorPrimary">@color/brand_primary</item>
        <item name="android:statusBarColor">@color/brand_primary</item>
        <item name="android:windowBackground">@color/launcher_bg</item>
    </style>
</resources>
`,
  });

  files.push({
    path: 'app/src/main/res/xml/network_security_config.xml',
    language: 'xml',
    category: 'Push & Resources',
    description: 'Enforces strict HTTPS-only transport security across all domains.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
`,
  });

  files.push({
    path: 'app/src/main/res/drawable/ic_notification.xml',
    language: 'xml',
    category: 'Push & Resources',
    description: 'Monochrome vector drawable for Android status bar push notifications.',
    content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M12,2L4,5v6.09c0,5.05 3.41,9.76 8,10.91c4.59,-1.15 8,-5.86 8,-10.91V5L12,2zM10,15.5v-7l6,3.5L10,15.5z" />
</vector>
`,
  });

  files.push({
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    language: 'xml',
    category: 'Push & Resources',
    description: 'Adaptive launcher icon definition for Android 8.0+.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/launcher_bg" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  });

  files.push({
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    language: 'xml',
    category: 'Push & Resources',
    description: 'Vector adaptive icon foreground combining the Reelfren play reel and shield contour.',
    content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="${config.themeColorHex}"
        android:pathData="M54,20L28,30v20.3c0,16.8 11.4,32.5 26,36.4c14.6,-3.9 26,-19.6 26,-36.4V30L54,20z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M46,40v28l22,-14L46,40z" />
</vector>
`,
  });

  // 16b. Side Rail Vector Drawables (Back, Forward, Up, Down, Reload, Home, Servers, Close, Rotate, Info)
  const railIcons: Array<{ name: string; desc: string; pathData: string }> = [
    {
      name: 'ic_rail_back',
      desc: 'Back arrow icon for right-side control rail.',
      pathData: 'M15.41,7.41L14,6l-6,6 6,6 1.41,-1.41L10.83,12z',
    },
    {
      name: 'ic_rail_forward',
      desc: 'Forward arrow icon for right-side control rail.',
      pathData: 'M10,6L8.59,7.41 13.17,12l-4.58,4.59L10,18l6,-6z',
    },
    {
      name: 'ic_rail_up',
      desc: 'Scroll up icon for right-side control rail.',
      pathData: 'M7.41,15.41L12,10.83l4.59,4.58L18,14l-6,-6 -6,6z',
    },
    {
      name: 'ic_rail_down',
      desc: 'Scroll down icon for right-side control rail.',
      pathData: 'M7.41,8.59L12,13.17l4.59,-4.58L18,10l-6,6 -6,-6z',
    },
    {
      name: 'ic_rail_reload',
      desc: 'Reload page icon for right-side control rail.',
      pathData: 'M17.65,6.35C16.2,4.9 14.21,4 12,4c-4.42,0 -7.99,3.58 -7.99,8s3.57,8 7.99,8c3.73,0 6.84,-2.55 7.73,-6h-2.08c-0.82,2.33 -3.04,4 -5.65,4 -3.31,0 -6,-2.69 -6,-6s2.69,-6 6,-6c1.66,0 3.14,0.69 4.22,1.78L13,11h7V4l-2.35,2.35z',
    },
    {
      name: 'ic_rail_home',
      desc: 'Home icon for right-side control rail.',
      pathData: 'M10,20v-6h4v6h5v-8h3L12,3 2,12h3v8z',
    },
    {
      name: 'ic_rail_servers',
      desc: 'Globe server-switcher icon for right-side control rail.',
      pathData: 'M12,2C6.48,2 2,6.48 2,12s4.48,10 10,10 10,-4.48 10,-10S17.52,2 12,2zM11,19.93c-3.95,-0.49 -7,-3.85 -7,-7.93 0,-0.62 0.08,-1.21 0.21,-1.79L9,15v1c0,1.1 0.9,2 2,2v1.93zM17.9,17.39c-0.26,-0.81 -1,-1.39 -1.9,-1.39h-1v-3c0,-0.55 -0.45,-1 -1,-1H8v-2h2c0.55,0 1,-0.45 1,-1V7h2c1.1,0 2,-0.9 2,-2v-0.41c2.93,1.19 5,4.06 5,7.41 0,2.08 -0.8,3.97 -2.1,5.39z',
    },
    {
      name: 'ic_rail_close',
      desc: 'Collapse side rail icon.',
      pathData: 'M19,6.41L17.59,5 12,10.59 6.41,5 5,6.41 10.59,12 5,17.59 6.41,19 12,13.41 17.59,19 19,17.59 13.41,12z',
    },
    {
      name: 'ic_rail_rotate',
      desc: 'Screen rotation toggle icon for right-side control rail.',
      pathData: 'M16.48,2.52c3.27,1.55 5.61,4.72 5.97,8.48h1.5C23.44,4.84 18.29,0 12,0l-0.66,0.03 3.81,3.81 1.33,-1.32zM10.23,1.75c-0.59,-0.59 -1.54,-0.59 -2.12,0L1.75,8.11c-0.59,0.59 -0.59,1.54 0,2.12l12.02,12.02c0.59,0.59 1.54,0.59 2.12,0l6.36,-6.36c0.59,-0.59 0.59,-1.54 0,-2.12L10.23,1.75zM14.83,21.19L2.81,9.17l6.36,-6.36 12.02,12.02 -6.36,6.36zM7.52,21.48C4.25,19.94 1.91,16.76 1.55,13H0.05C0.56,19.16 5.71,24 12,24l0.66,-0.03 -3.81,-3.81 -1.33,1.32z',
    },
    {
      name: 'ic_rail_info',
      desc: 'Shield & server info icon for right-side control rail.',
      pathData: 'M11,7h2v2h-2zM11,11h2v6h-2zM12,2C6.48,2 2,6.48 2,12s4.48,10 10,10 10,-4.48 10,-10S17.52,2 12,2zM12,20c-4.41,0 -8,-3.59 -8,-8s3.59,-8 8,-8 8,3.59 8,8 -3.59,8 -8,8z',
    },
  ];

  for (const icon of railIcons) {
    files.push({
      path: `app/src/main/res/drawable/${icon.name}.xml`,
      language: 'xml',
      category: 'Push & Resources',
      description: icon.desc,
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="18dp"
    android:height="18dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#E2E8F0"
        android:pathData="${icon.pathData}" />
</vector>
`,
    });
  }

  // 17. GitHub Actions Workflow for zero-setup cloud APK compilation
  files.push({
    path: '.github/workflows/build-apk.yml',
    language: 'yaml',
    category: 'Build & CI',
    description: 'GitHub Actions pipeline that compiles a ready-to-install Android APK automatically in the cloud.',
    content: `name: Build ${config.appName} Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Set up Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.10.2'

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Build Unsigned Release APK
        run: gradle assembleRelease --no-daemon

      - name: Upload Debug APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${config.appName.toLowerCase().replace(/\s+/g, '-')}-debug-apk
          path: app/build/outputs/apk/debug/*.apk

      - name: Upload Release APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${config.appName.toLowerCase().replace(/\s+/g, '-')}-release-apk
          path: app/build/outputs/apk/release/*.apk
`,
  });

  // 18. README.md
  files.push({
    path: 'README.md',
    language: 'markdown',
    category: 'Build & CI',
    description: 'Step-by-step build instructions for Android Studio, Gradle CLI, Firebase FCM, and GitHub Actions.',
    content: `# ${config.appName} Android APK Project

Native Kotlin Android WebView wrapper (\`${pkg}\`) with built-in multi-server switching.

## Configured Servers (${effectiveServers.length})

${effectiveServers.map((s) => `- **${s.label}**: ${s.url.startsWith('http') ? s.url : `https://${s.url}`}`).join('\n')}

## Included Protections & Capabilities

- **Multi-Server Switcher**: Switch between all ${effectiveServers.length} configured servers natively inside \`MainActivity.kt\` (\`ServerRegistry.kt\`), with automatic host allowlisting in \`RedirectGuard.kt\` and \`AdDomainBlocker.kt\`.
- **Push Notifications**: Firebase Cloud Messaging (\`ReelfrenMessagingService.kt\`) + Android 13+ \`POST_NOTIFICATIONS\` permission + deep-link WebView routing.
- **Pop-Up & Pop-Under Blocking**: Disabled \`setSupportMultipleWindows\`, hardened \`onCreateWindow\`, and \`window.open\` interception.
- **Ad Domain Blocking**: ${config.blockedDomains.length} known ad/tracker/popunder domains blocked at \`shouldInterceptRequest\` with HTTP 204 empty responses.
- **Dynamic Ad Removal**: Injected \`shield_engine.js\` strips ad iframes and dynamic containers in real time.
- **Redirect Guard**: Blocks off-site ad redirects, non-HTTP app hijacks (\`intent://\`, \`market://\`), and rapid automatic redirect loops while allowing all configured servers.
- **Tracking Parameter Stripper**: Strips ${config.trackingParams.length} tracking keys (\`utm_*\`, \`fbclid\`, \`gclid\`, etc.) before loading pages.
- **Fake Notification Removal**: Blocks deceptive browser notification prompts and scareware overlays.
- **Clickjacking Detection**: Scans high \`z-index\` transparent overlays (\`>= ${config.clickjackingMinCoveragePercent}%\` viewport coverage) and strips pointer hijacks.
- **Login & CAPTCHA Compatibility**: Persistent \`CookieManager\` + third-party cookies + ${config.trustedAuthAndCaptchaDomains.length} allowlisted auth/CAPTCHA domains (Cloudflare Turnstile, reCAPTCHA, hCaptcha, Google/Apple/Discord OAuth).
- **Performance Optimization**: \`requestAnimationFrame\`-batched \`MutationObserver\` throttled at \`${config.observerThrottleMs}ms\`.

## Option 1: Build the APK in the Cloud (No Android Studio Needed)

1. Extract this ZIP and push it to a new GitHub repository.
2. Open the **Actions** tab on GitHub and run **Build ${config.appName} Android APK**.
3. Download the compiled \`.apk\` file from the workflow **Artifacts** section and install it on your Android device.

## Option 2: Build Locally in Android Studio or CLI

1. Open the extracted folder in **Android Studio (Ladybug or newer)**.
2. Wait for Gradle Sync to finish.
3. Click **Build > Build Bundle(s) / APK(s) > Build APK(s)** (or run \`gradle assembleDebug\` in terminal).
4. Locate your APK at \`app/build/outputs/apk/debug/app-debug.apk\`.

## Enabling Firebase Cloud Messaging (Push Notifications)

The project compiles out-of-the-box without Firebase credentials. To enable live remote push notifications:
1. Create a Firebase project in the Firebase Console and register Android package \`${pkg}\`.
2. Download \`google-services.json\` and place it inside \`app/google-services.json\`.
3. Rebuild the APK — \`app/build.gradle.kts\` automatically applies the Google Services plugin when the file is detected.
`,
  });

  return files;
}
