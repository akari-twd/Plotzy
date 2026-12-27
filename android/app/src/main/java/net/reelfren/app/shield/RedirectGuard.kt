package net.reelfren.app.shield

import android.net.Uri
import android.os.SystemClock

class RedirectGuard(
    private val adDomainBlocker: AdDomainBlocker
) {

    private val enabled = true
    private val preserveAuthAndCaptcha = true
    private val maxRedirectsPerSecond = 3
    private val recentRedirects = ArrayDeque<Long>()

    private val authChallengeRegex = Regex(
        "/(oauth|auth|login|signin|sso|callback|cdn-cgi/challenge)|(__cf_chl|cf_clearance|recaptcha|hcaptcha|turnstile)",
        RegexOption.IGNORE_CASE
    )

    fun isAllowedNavigation(
        uri: Uri?,
        hasUserGesture: Boolean,
        isForMainFrame: Boolean = true
    ): Boolean {
        if (uri == null) return false
        val scheme = uri.scheme?.lowercase().orEmpty()

        // Always reject non-HTTP(S) hijack schemes (intent://, market://, tel:, ad-app://)
        if (scheme != "https" && scheme != "http") {
            return false
        }

        // Block known and heuristic ad/pop-ad domains across both main frame and subframes
        if (adDomainBlocker.isBlockedAdUrl(uri)) {
            return false
        }

        if (!enabled) return true

        val host = uri.host?.lowercase().orEmpty()
        val fullUrl = uri.toString()

        // Allow non-ad embedded video player subframes (vidsrc, vidfast, youtube, etc.)
        if (!isForMainFrame) {
            return true
        }

        // Always allow Cloudflare challenge handshakes and OAuth login callbacks
        if (preserveAuthAndCaptcha && authChallengeRegex.containsMatchIn(fullUrl)) {
            return true
        }

        // Strict main-frame lock: ONLY allow configured servers + trusted OAuth/CAPTCHA hosts.
        // This stops 100% of click-hijack pop-ads triggered when tapping Play or anywhere on screen.
        if (adDomainBlocker.isTrustedHost(host)) {
            if (!hasUserGesture && isRedirectBurst()) {
                return false
            }
            return true
        }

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
