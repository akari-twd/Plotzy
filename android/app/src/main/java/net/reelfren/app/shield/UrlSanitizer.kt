package net.reelfren.app.shield

import android.net.Uri

class UrlSanitizer {

    private val enabled = true
    private val preserveAuthAndCaptcha = true

    private val trackingParams: Set<String> = hashSetOf(
        "utm_source",
        "utm_medium",
        "utm_campaign",
        "utm_term",
        "utm_content",
        "utm_id",
        "utm_source_platform",
        "utm_creative_format",
        "utm_marketing_tactic",
        "fbclid",
        "gclid",
        "dclid",
        "gbraid",
        "wbraid",
        "msclkid",
        "yclid",
        "ttclid",
        "twclid",
        "li_fat_id",
        "mc_cid",
        "mc_eid",
        "igshid",
        "_hsenc",
        "_hsmi",
        "hsctatracking",
        "mkt_tok",
        "vero_id",
        "oly_anon_id",
        "oly_enc_id",
        "rb_clickid",
        "s_cid",
        "spm",
        "ref_src",
        "ref_url",
        "aff_id",
        "click_id",
        "subid",
        "trk"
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
