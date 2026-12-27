package net.reelfren.app.shield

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
