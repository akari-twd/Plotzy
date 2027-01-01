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
            return adDomainBlocker.emptyBlockedResponse(request.url)
        }
        return super.shouldInterceptRequest(view, request)
    }

    override fun shouldOverrideUrlLoading(
        view: WebView,
        request: WebResourceRequest
    ): Boolean {
        val uri = request.url

        if (!redirectGuard.isAllowedNavigation(uri, request.hasGesture(), request.isForMainFrame)) {
            // Returning true cancels the unwanted redirect, pop-ad, or app hijack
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

    private fun isCloudflareChallengeUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val lower = url.lowercase()
        return lower.contains("/cdn-cgi/challenge") ||
            lower.contains("__cf_chl") ||
            lower.contains("challenges.cloudflare.com")
    }

    override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
        super.onPageStarted(view, url, favicon)
        onPageLoadingChanged(true)
        if (!isCloudflareChallengeUrl(url)) {
            scriptInjector.inject(view)
        }
    }

    override fun onPageFinished(view: WebView, url: String?) {
        super.onPageFinished(view, url)
        onPageLoadingChanged(false)
        // Persist newly issued login sessions and Cloudflare cf_clearance cookies immediately
        android.webkit.CookieManager.getInstance().flush()
        if (!isCloudflareChallengeUrl(url)) {
            scriptInjector.inject(view)
        }
    }

    override fun onReceivedError(
        view: WebView,
        request: WebResourceRequest,
        error: android.webkit.WebResourceError
    ) {
        super.onReceivedError(view, request, error)
        if (request.isForMainFrame) {
            onPageLoadingChanged(false)
        }
    }
}
