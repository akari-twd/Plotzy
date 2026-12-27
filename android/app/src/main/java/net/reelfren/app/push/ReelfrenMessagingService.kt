package net.reelfren.app.push

import net.reelfren.app.BuildConfig
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class ReelfrenMessagingService : FirebaseMessagingService() {

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)

        val title = message.notification?.title
            ?: message.data["title"]
            ?: "Reelfren"
        val body = message.notification?.body
            ?: message.data["body"]
            ?: "New update available"
        val targetUrl = message.data["url"] ?: BuildConfig.TARGET_URL

        NotificationHelper.showNotification(
            context = applicationContext,
            title = title,
            body = body,
            targetUrl = targetUrl
        )
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        // Forward refreshed FCM device token to your backend if targeted per-user push is needed
    }
}
