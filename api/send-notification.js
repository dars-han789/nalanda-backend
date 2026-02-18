// backend/api/send-notification.js
const admin = require('firebase-admin');

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: 'nalanda-coaching-system'
});

const sendPushNotification = async (req, res) => {
  try {
    const { token, title, body, data } = req.body;

    const message = {
      token: token,
      notification: {
        title: title,
        body: body,
      },
      data: data || {},
      android: {
        priority: 'high',
        notification: {
          sound: 'default',
          channelId: 'default'
        }
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1,
            'content-available': 1
          }
        }
      },
      webpush: {
        headers: {
          Urgency: 'high'
        }
      }
    };

    const response = await admin.messaging().send(message);
    
    console.log('✅ Push notification sent:', response);
    res.json({ success: true, messageId: response });
    
  } catch (error) {
    console.error('❌ Error sending push notification:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = { sendPushNotification };