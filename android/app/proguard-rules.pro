-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class net.reelfren.app.shield.** { *; }
-keep class net.reelfren.app.push.** { *; }
-keep class net.reelfren.app.update.** { *; }
