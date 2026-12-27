package net.reelfren.app.shield

import android.annotation.SuppressLint
import android.app.Activity
import android.app.Dialog
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.net.Uri
import android.os.Handler
import android.os.Looper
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
    private val mainHandler = Handler(Looper.getMainLooper())

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreateWindow(
        view: WebView?,
        isDialog: Boolean,
        isUserGesture: Boolean,
        resultMsg: Message?
    ): Boolean {
        // Always reject script-triggered pop-unders without a user tap gesture
        if (!isUserGesture || resultMsg == null || view == null) {
            return false
        }

        // Fast-reject non-OAuth target links before even allocating a child WebView
        val hitExtra = view.hitTestResult.extra
        if (!hitExtra.isNullOrBlank()) {
            val hitUri = runCatching { Uri.parse(hitExtra) }.getOrNull()
            val hitHost = hitUri?.host?.lowercase().orEmpty()
            if (hitHost.isNotEmpty() && !adDomainBlocker.isOAuthOrCaptchaHost(hitHost)) {
                return false
            }
        }

        // Hidden probe WebView: allow modal dialog ONLY for verified OAuth/Login/CAPTCHA hosts.
        // Every pop-ad or unknown domain is killed silently before anything becomes visible.
        val childWebView = WebView(activity).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.setSupportMultipleWindows(false)
            settings.userAgentString = settings.userAgentString
                .replace("; wv", "")
                .replace(Regex("Version/\\d+\\.\\d+\\s+"), "")
        }
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(childWebView, true)

        var authDialog: Dialog? = null
        var destroyed = false

        fun destroyProbe() {
            if (destroyed) return
            destroyed = true
            authDialog?.dismiss()
            authDialog = null
            childWebView.stopLoading()
            childWebView.destroy()
        }

        fun evaluatePopupUri(uri: Uri?): Boolean {
            if (uri == null) {
                destroyProbe()
                return false
            }
            val raw = uri.toString()
            if (raw == "about:blank") {
                return true
            }
            val scheme = uri.scheme?.lowercase().orEmpty()
            val host = uri.host?.lowercase().orEmpty()
            if ((scheme != "https" && scheme != "http") ||
                adDomainBlocker.isBlockedAdUrl(uri) ||
                !adDomainBlocker.isOAuthOrCaptchaHost(host)
            ) {
                destroyProbe()
                return false
            }
            if (authDialog == null && !activity.isFinishing && !destroyed) {
                authDialog = Dialog(activity, android.R.style.Theme_DeviceDefault_NoActionBar_Fullscreen).apply {
                    setContentView(childWebView)
                    setOnDismissListener {
                        CookieManager.getInstance().flush()
                        if (!destroyed) {
                            destroyed = true
                            childWebView.destroy()
                        }
                    }
                    show()
                }
            }
            return true
        }

        // Auto-kill hidden blank pop-under probes that never navigate to a verified OAuth host
        mainHandler.postDelayed({
            if (!destroyed && authDialog == null) {
                destroyProbe()
            }
        }, 2500L)

        childWebView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                v: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                if (adDomainBlocker.isBlockedAdUrl(request.url)) {
                    return adDomainBlocker.emptyBlockedResponse(request.url)
                }
                return super.shouldInterceptRequest(v, request)
            }

            override fun shouldOverrideUrlLoading(
                v: WebView,
                request: WebResourceRequest
            ): Boolean {
                return !evaluatePopupUri(request.url)
            }

            override fun onPageStarted(v: WebView, url: String?, favicon: Bitmap?) {
                super.onPageStarted(v, url, favicon)
                val uri = runCatching { Uri.parse(url.orEmpty()) }.getOrNull()
                evaluatePopupUri(uri)
            }
        }

        childWebView.webChromeClient = object : WebChromeClient() {
            override fun onCloseWindow(window: WebView?) {
                destroyProbe()
            }
        }

        val transport = resultMsg.obj as? WebView.WebViewTransport ?: run {
            destroyProbe()
            return false
        }
        transport.webView = childWebView
        resultMsg.sendToTarget()
        return true
    }

    override fun onJsAlert(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
        val host = runCatching { Uri.parse(url.orEmpty()).host }.getOrNull()
        if (!adDomainBlocker.isTrustedHost(host)) {
            result?.cancel()
            return true
        }
        return super.onJsAlert(view, url, message, result)
    }

    override fun onJsConfirm(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
        val host = runCatching { Uri.parse(url.orEmpty()).host }.getOrNull()
        if (!adDomainBlocker.isTrustedHost(host)) {
            result?.cancel()
            return true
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
        val host = runCatching { Uri.parse(url.orEmpty()).host }.getOrNull()
        if (!adDomainBlocker.isTrustedHost(host)) {
            result?.cancel()
            return true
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
