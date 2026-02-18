// backend/routes/notificationRoutes.js
const express = require('express');
const router = express.Router();
const { sendPushNotification } = require('../utils/fcm');

// Mock user database for now (replace with your actual User model)
const users = {};

// Save FCM token
router.post('/fcm-token', async (req, res) => {
  try {
    const { token, userId, deviceInfo } = req.body;
    
    if (!token || !userId) {
      return res.status(400).json({ error: 'Token and userId required' });
    }

    // Store token
    users[userId] = {
      fcmToken: token,
      deviceInfo,
      updatedAt: new Date().toISOString()
    };

    console.log(`✅ FCM token saved for user ${userId}`);
    res.json({ success: true, message: 'Token saved' });
  } catch (error) {
    console.error('❌ Error saving token:', error);
    res.status(500).json({ error: error.message });
  }
});

// Remove FCM token
router.delete('/fcm-token', async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (users[userId]) {
      delete users[userId];
      console.log(`✅ FCM token removed for user ${userId}`);
    }
    
    res.json({ success: true, message: 'Token removed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Test push notification
router.post('/test-push', async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId || !users[userId]) {
      return res.status(400).json({ error: 'No FCM token found for user' });
    }

    const result = await sendPushNotification(
      users[userId].fcmToken,
      '🔔 Test Notification',
      'Your push notifications are working in production!',
      '/dashboard',
      { test: true, source: 'main_backend' }
    );

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Send custom notification
router.post('/send', async (req, res) => {
  try {
    const { userId, title, body, url, data } = req.body;
    
    if (!userId || !users[userId]) {
      return res.status(400).json({ error: 'User not found or no FCM token' });
    }

    const result = await sendPushNotification(
      users[userId].fcmToken,
      title || '🔔 New Notification',
      body || 'You have a new notification',
      url || '/notifications',
      data || {}
    );

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user's notification status
router.get('/status/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    res.json({
      hasToken: !!users[userId],
      token: users[userId]?.fcmToken ? 'Present' : 'None',
      updatedAt: users[userId]?.updatedAt || null,
      deviceInfo: users[userId]?.deviceInfo || null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;