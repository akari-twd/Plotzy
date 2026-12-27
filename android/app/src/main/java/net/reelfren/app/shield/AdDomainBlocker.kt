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
        "popcash.com",
        "propellerads.com",
        "propellerclick.com",
        "onclickmax.com",
        "onclicksuper.com",
        "onclickalgo.com",
        "onclkds.com",
        "onclasrv.com",
        "oclasrv.com",
        "onclickperformance.com",
        "exoclick.com",
        "syndication.exoclick.com",
        "exdynsrv.com",
        "exosrv.com",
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
        "pushame.com",
        "inpagepush.com",
        "pushub.net",
        "zpush.biz",
        "trafficjunky.net",
        "trafficstars.com",
        "trafficfactory.biz",
        "taboola.com",
        "trc.taboola.com",
        "outbrain.com",
        "outbrainimg.com",
        "mgid.com",
        "jsc.mgid.com",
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
        "pl19843210.profitablegatecpm.com",
        "profitablegatecpm.com",
        "profitablecpmrate.com",
        "highcpmgate.com",
        "highcpmrevenuegate.com",
        "topcreativeformat.com",
        "effectivegatecpm.com",
        "acscdn.com",
        "cdnondemand.org",
        "dolohen.com",
        "glizauvo.net",
        "aarems.org",
        "bancadeltempoidea.org",
        "mamshirt.com",
        "nresystems.com",
        "directyp.org",
        "storageimagedisplay.com",
        "portalfluently.com",
        "cloudvideosa.com",
        "adskeeper.com",
        "adskeeper.co.uk",
        "tsyndicate.com",
        "tsyndicate.net",
        "realsrv.com",
        "magsrv.com",
        "pemsrv.com",
        "bidgear.com",
        "deloplen.com",
        "dtscout.com",
        "go2cloud.org",
        "al5sm.com",
        "ptaux.com",
        "bvtpk.com",
        "fpyf8.com",
        "histats.com",
        "amung.us",
        "adsco.re",
        "adspyglass.com",
        "adnium.com",
        "popunderjs.com",
        "betteradsystem.com",
        "twinrdsrv.com",
        "twinrdengine.com",
        "rtb-ads.com",
        "wpadmngr.com",
        "chaturbate.com",
        "stripchat.com",
        "bongacams.com",
        "1xbet.com",
        "melbet.com",
        "betwinner.com",
        "mostbet.com",
        "adk2x.com",
        "adxadserv.com",
        "adexchangeclear.com",
        "adsupply.com",
        "bidglass.com",
        "clkrev.com",
        "clksite.com",
        "directrev.com",
        "doublepimp.com",
        "ero-advertising.com",
        "intrev.co",
        "liveadexchanger.com",
        "mybestclick.net",
        "onmarshtompor.com",
        "padstm.com",
        "plugrush.com",
        "popmyads.com",
        "poponclick.com",
        "pops.pub",
        "revjet.com",
        "runative-syndicate.com",
        "smartpop.co",
        "trackvoluum.com",
        "voluumtrk.com",
        "highrevenuegate.com",
        "effectiveperformanceformat.com",
        "otieu.com",
        "grookilteepsou.net",
        "tzegilo.com",
        "upskittyan.com",
        "thubanoa.com",
        "groleegni.net",
        "whomeenoaglauns.com",
        "choupsee.com",
        "glimtors.net",
        "vaugroar.com",
        "kougeesu.com",
        "vebadu.com",
        "aistag.com",
        "wayfarerorthodox.com",
        "brutalcomply.com",
        "enormousrecess.com",
        "giggleunusual.com",
        "shadyretreat.com",
        "izooto.com",
        "pushnami.com"
    )

    // Heuristic matcher for rotating third-party pop-ad, Adsterra Social Bar, Monetag In-Page Push,
    // PropellerAds Vignette, and VAST ad scripts (never applied to configured servers or auth/CAPTCHA hosts)
    private val popAdUrlPattern = Regex(
        "(/[0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f]{32}\\.js)|(/[0-9a-f]{32}/invoke\\.js)|(/pfe/current/tag\\.min\\.js)|(/ntfc\\.php)|(/40[01]/\\d{6,})|(/vignette(\\.min)?\\.js)|(/(popunder|popads|popcash|socialbar|inpagepush|inpage|push-worker|aclib|adserver|adsystem|vast\\.xml|vpaid|invoke\\.js|ppu\\.js|pop\\.js|bnr\\.js|adblock[-_]?detect))|([?&](zoneid|popunder|ad_type|vast|clickid)=)",
        RegexOption.IGNORE_CASE
    )

    fun isConfiguredServerHost(host: String?): Boolean {
        val normalized = host?.lowercase()?.trim().orEmpty()
        if (normalized.isEmpty()) return false
        return matchesHostOrSuffix(normalized, configuredServerHosts)
    }

    fun isOAuthOrCaptchaHost(host: String?): Boolean {
        if (!preserveAuthAndCaptcha) return false
        val normalized = host?.lowercase()?.trim().orEmpty()
        if (normalized.isEmpty()) return false
        return matchesHostOrSuffix(normalized, trustedAuthAndCaptchaDomains)
    }

    fun isTrustedHost(host: String?): Boolean {
        return isConfiguredServerHost(host) || isOAuthOrCaptchaHost(host)
    }

    fun isBlockedAdUrl(uri: Uri?): Boolean {
        if (!domainBlockingEnabled || uri == null) return false
        val host = uri.host?.lowercase()?.trim().orEmpty()
        if (host.isEmpty()) return false
        if (isTrustedHost(host)) return false
        if (matchesHostOrSuffix(host, blockedAdDomains)) return true
        val fullUrl = uri.toString()
        if (popAdUrlPattern.containsMatchIn(fullUrl)) return true
        return false
    }

    fun emptyBlockedResponse(uri: Uri? = null): WebResourceResponse {
        val path = uri?.path?.lowercase().orEmpty()
        return when {
            path.endsWith(".js") || path.contains("/js/") -> WebResourceResponse(
                "application/javascript",
                "UTF-8",
                200,
                "OK",
                mapOf("Access-Control-Allow-Origin" to "*"),
                ByteArrayInputStream("/* */".toByteArray())
            )
            path.endsWith(".css") -> WebResourceResponse(
                "text/css",
                "UTF-8",
                200,
                "OK",
                mapOf("Access-Control-Allow-Origin" to "*"),
                ByteArrayInputStream(ByteArray(0))
            )
            else -> WebResourceResponse(
                "text/plain",
                "UTF-8",
                200,
                "OK",
                mapOf("Access-Control-Allow-Origin" to "*"),
                ByteArrayInputStream(ByteArray(0))
            )
        }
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
