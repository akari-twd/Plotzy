package net.reelfren.app.shield

import android.net.Uri
import android.os.SystemClock

class RedirectGuard(
    private val adDomainBlocker: AdDomainBlocker
) {

    private val enabled = true
    private val browserMode = true
    private val preserveAuthAndCaptcha = true
    private val maxRedirectsPerSecond = 3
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
