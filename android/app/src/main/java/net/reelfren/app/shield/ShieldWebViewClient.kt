package net.reelfren.app.shield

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
