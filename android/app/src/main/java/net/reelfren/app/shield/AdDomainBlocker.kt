package net.reelfren.app.shield

import android.net.Uri
import android.webkit.WebResourceResponse
import net.reelfren.app.ServerRegistry
import java.io.ByteArrayInputStream

class AdDomainBlocker {

    private val domainBlockingEnabled = true
    private val preserveAuthAndCaptcha = true

    private val configuredServerHosts: Set<String> = ServerRegistry.allowedHosts

    private val trustedAuthAndCaptchaDomains: Set<String> = hashSetOf(
        "reelfren.net",
        "www.reelfren.net",
        "challenges.cloudflare.com",
        "turnstile.cloudflare.com",
        "cloudflare.com",
        "www.google.com",
        "google.com",
        "www.gstatic.com",
        "gstatic.com",
        "recaptcha.net",
        "www.recaptcha.net",
        "hcaptcha.com",
        "js.hcaptcha.com",
        "assets.hcaptcha.com",
        "newassets.hcaptcha.com",
        "api.hcaptcha.com",
        "client-api.arkoselabs.com",
        "arkoselabs.com",
        "static.geetest.com",
        "gcaptcha4.geetest.com",
        "geetest.com",
        "accounts.google.com",
        "apis.google.com",
        "oauth2.googleapis.com",
        "identitytoolkit.googleapis.com",
        "securetoken.googleapis.com",
        "appleid.apple.com",
        "github.com",
        "discord.com",
        "oauth.telegram.org",
        "auth0.com",
        "clerk.accounts.dev",
        "cdn.jsdelivr.net"
    )

    private val blockedAdDomains: Set<String> = hashSetOf(
        "doubleclick.net",
        "googlesyndication.com",
        "googleadservices.com",
        "adservice.google.com",
        "pagead2.googlesyndication.com",
        "popads.net",
        "popcash.net",
        "propellerads.com",
        "onclickmax.com",
        "onclicksuper.com",
        "exoclick.com",
        "syndication.exoclick.com",
        "juicyads.com",
        "adsterra.com",
        "highperformanceformat.com",
        "monetag.com",
        "alwingulla.com",
        "clickadu.com",
        "hilltopads.net",
        "admaven.com",
        "adcash.com",
        "galaksion.com",
        "evadav.com",
        "pushground.com",
        "richpush.co",
        "trafficjunky.net",
        "trafficstars.com",
        "taboola.com",
        "outbrain.com",
        "mgid.com",
        "revcontent.com",
        "adnxs.com",
        "rubiconproject.com",
        "pubmatic.com",
        "openx.net",
        "criteo.com",
        "criteo.net",
        "amazon-adsystem.com",
        "adsrvr.org",
        "casalemedia.com",
        "bidswitch.net",
        "sharethrough.com",
        "smartadserver.com",
        "yieldmo.com",
        "teads.tv",
        "zedo.com",
        "bidvertiser.com",
        "infolinks.com",
        "zeropark.com",
        "rtmark.net",
        "a-ads.com",
        "mc.yandex.ru",
        "scorecardresearch.com",
        "quantserve.com",
        "hotjar.com",
        "fullstory.com",
        "mouseflow.com",
        "crazyegg.com",
        "clarity.ms",
        "ads-twitter.com",
        "analytics.tiktok.com",
        "pixel.facebook.com",
        "connect.facebook.net",
        "bat.bing.com",
        "adroll.com",
        "outbrainimg.com",
        "trc.taboola.com",
        "pl19843210.profitablegatecpm.com",
        "profitablegatecpm.com",
        "topcreativeformat.com",
        "effectivegatecpm.com",
        "acscdn.com",
        "cdnondemand.org",
        "dolohen.com",
        "glizauvo.net"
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
