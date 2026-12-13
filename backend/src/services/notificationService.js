const { getMessaging } = require("../config/firebase");
const logger = require("../utils/logger");

class NotificationService {
  /**
   * Sends a push notification to the mobile app.
   * The mobile app already includes the "flutter_local_notifications" infrastructure;
   * the FCM data payload will be processed there.
   *
   * @param {string} token User's FCM token
   * @param {string} title Notification title
   * @param {string} body Bildirim metni
   * @param {object} data Additional data (e.g. alertId, alarmType)
   */
  static async sendPushNotification(token, title, body, data = {}) {
    try {
      if (!token) {
        logger.warn("⚠️ FCM token is empty. Push notification was not sent.");
        return { sent: false, skipped: true };
      }

      const messaging = getMessaging();
      if (!messaging) {
        logger.warn("⚠️ Notification skipped because FCM is not configured.");
        return { sent: false, skipped: true };
      }

      const stringData = { click_action: "FLUTTER_NOTIFICATION_CLICK" };
      for (const [k, v] of Object.entries(data || {})) {
        if (v !== undefined && v !== null) {
          stringData[k] = String(v);
        }
      }

      const message = {
        notification: {
          title: String(title),
          body: String(body),
        },
        data: stringData,
        token,
        android: {
          priority: "high",
          notification: {
            // Use the v3 channel ID configured in the mobile app to enable sound/vibration
            channelId: "asset_alarm_channel_v3",
            sound: "default",
          }
        }
      };

      const response = await messaging.send(message);
      logger.info(`✅ FCM notification sent: ${response}`);
      return { sent: true, skipped: false };

    } catch (error) {
      logger.error(`❌ FCM send error: ${error.message}`);
      return { sent: false, skipped: false, error: error.message };
    }
  }
}

module.exports = NotificationService;
