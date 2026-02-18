// backend/utils/fcm.js
const admin = require('firebase-admin');
const path = require('path');

// Initialize Firebase Admin only once
if (!admin.apps.length) {
  try {
    const serviceAccount = require('../service-account-key.json');
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
    console.log('✅ Firebase Admin initialized for FCM');
  } catch (error) {
    console.error('❌ Failed to initialize Firebase Admin:', error);
  }
}

/**
 * Send push notification to a single user
 */
async function sendPushNotification(fcmToken, title, body, url = '/', additionalData = {}) {
  console.log('📨 fcm.js received token:', fcmToken ? fcmToken.substring(0, 20) + '...' : 'UNDEFINED');
  
  if (!fcmToken) {
    return { success: false, error: 'No FCM token provided to fcm.js' };
  }

  // ✅ CRITICAL: Convert ALL values to strings
  const stringifiedData = {};
  Object.keys(additionalData || {}).forEach(key => {
    stringifiedData[key] = String(additionalData[key]);
  });

  const message = {
    token: fcmToken,
    data: {
      title: String(title || ''),
      body: String(body || ''),
      click_action: String(url || '/'),
      icon: '/logo192.png',
      badge: '/logo192.png',
      priority: 'high',
      timestamp: String(Date.now()),
      ...stringifiedData
    },
    webpush: {
      headers: {
        Urgency: 'high',
        TTL: '86400'
      },
      fcm_options: {
        link: String(url || '/')
      }
    }
  };

  try {
    const response = await admin.messaging().send(message);
    console.log(`✅ Push sent to ${fcmToken.substring(0, 20)}...`);
    return { success: true, messageId: response };
  } catch (error) {
    console.error('❌ Push failed:', error);
    return { success: false, error: error.message, code: error.code };
  }
}

/**
 * Send push notification to multiple users
 */
async function sendBulkPushNotifications(fcmTokens, title, body, url = '/') {
  if (!fcmTokens || fcmTokens.length === 0) {
    return { success: false, error: 'No tokens provided' };
  }

  const message = {
    tokens: fcmTokens,
    data: {
      title: String(title),
      body: String(body),
      click_action: String(url),
      icon: '/logo192.png',
      badge: '/logo192.png',
      priority: 'high',
      timestamp: String(Date.now())
    },
    webpush: {
      headers: { Urgency: 'high', TTL: '86400' },
      fcm_options: { link: url }
    }
  };

  try {
    const response = await admin.messaging().sendEachForMulticast(message);
    console.log(`✅ Bulk push: ${response.successCount} sent, ${response.failureCount} failed`);
    return { 
      success: true, 
      successCount: response.successCount,
      failureCount: response.failureCount
    };
  } catch (error) {
    console.error('❌ Bulk push failed:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  sendPushNotification,
  sendBulkPushNotifications
};