package net.reelfren.app.shield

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
        // Always reject script-triggered pop-unders without a user tap gesture
        if (!isUserGesture || resultMsg == null || view == null) {
            return false
        }
        // Inspect target URL in a hidden child WebView: allow ONLY trusted OAuth/Login/CAPTCHA dialogs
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
