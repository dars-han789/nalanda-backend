// backend/server.js
const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const admin = require('firebase-admin');
const path = require('path');
require('dotenv').config();
const app = express();
const PORT = process.env.PORT || 5000;

// ============================================
// FIREBASE ADMIN INITIALIZATION - ENHANCED DEBUG
// ============================================
let firebaseInitialized = false;
let serviceAccount;

console.log('\n🔍🔍🔍 FIREBASE INITIALIZATION DEBUG START 🔍🔍🔍');
console.log('1️⃣ Checking environment variables:');
console.log('   - NODE_ENV:', process.env.NODE_ENV || '❌ Not set');
console.log('   - PORT:', process.env.PORT || '❌ Not set');
console.log('   - GMAIL_USER:', process.env.GMAIL_USER ? '✅ Set' : '❌ Not set');
console.log('   - FRONTEND_URL:', process.env.FRONTEND_URL ? '✅ Set' : '❌ Not set');
console.log('   - FIREBASE_SERVICE_ACCOUNT:', process.env.FIREBASE_SERVICE_ACCOUNT ? '✅ Found' : '❌ MISSING - THIS IS THE PROBLEM!');

if (process.env.FIREBASE_SERVICE_ACCOUNT) {
  console.log('2️⃣ FIREBASE_SERVICE_ACCOUNT details:');
  console.log('   - Type:', typeof process.env.FIREBASE_SERVICE_ACCOUNT);
  console.log('   - Length:', process.env.FIREBASE_SERVICE_ACCOUNT.length);
  console.log('   - First 50 chars:', process.env.FIREBASE_SERVICE_ACCOUNT.substring(0, 50));
  console.log('   - Last 50 chars:', process.env.FIREBASE_SERVICE_ACCOUNT.substring(process.env.FIREBASE_SERVICE_ACCOUNT.length - 50));
  console.log('   - Starts with "{"?', process.env.FIREBASE_SERVICE_ACCOUNT.trim().startsWith('{') ? '✅ Yes' : '❌ No');
  console.log('   - Ends with "}"?', process.env.FIREBASE_SERVICE_ACCOUNT.trim().endsWith('}') ? '✅ Yes' : '❌ No');
}

try {
  // Try to get from environment variable first (production)
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    console.log('3️⃣ Attempting to parse Firebase service account from env var...');
    
    // Try to clean the string first (remove any surrounding quotes)
    let rawValue = process.env.FIREBASE_SERVICE_ACCOUNT;
    console.log('   Raw value type:', typeof rawValue);
    
    // Sometimes Render adds extra quotes - let's remove them if present
    if (rawValue.startsWith('"') && rawValue.endsWith('"')) {
      rawValue = rawValue.slice(1, -1);
      console.log('   Removed surrounding quotes');
    }
    
    try {
      serviceAccount = JSON.parse(rawValue);
      console.log('✅✅✅ SUCCESS! Parsed service account JSON');
      console.log('   Project ID:', serviceAccount.project_id);
      console.log('   Client Email:', serviceAccount.client_email);
      console.log('   Private Key length:', serviceAccount.private_key.length);
    } catch (parseError) {
      console.error('❌❌❌ JSON PARSE ERROR:', parseError.message);
      console.error('   Error name:', parseError.name);
      console.error('   Error stack:', parseError.stack);
      console.error('   Problematic string (first 100 chars):', rawValue.substring(0, 100));
      console.error('   Problematic string (last 100 chars):', rawValue.substring(rawValue.length - 100));
      
      // Try to see if it's a stringification issue
      try {
        // Maybe it's double-stringified?
        const doubleParsed = JSON.parse(JSON.parse(rawValue));
        console.log('   Double parse attempt succeeded!');
        serviceAccount = doubleParsed;
      } catch (doubleError) {
        console.error('   Double parse also failed:', doubleError.message);
        throw parseError; // Re-throw the original error
      }
    }
  } 
  // Fallback to file (development)
  else {
    console.log('4️⃣ No env var found, trying to load from file...');
    const serviceAccountPath = path.join(__dirname, 'service-account-key.json');
    console.log('   File path:', serviceAccountPath);
    
    try {
      serviceAccount = require(serviceAccountPath);
      console.log('✅ Loaded service account from file');
      console.log('   Project ID:', serviceAccount.project_id);
    } catch (fileError) {
      console.error('❌ File load error:', fileError.message);
      throw fileError;
    }
  }

  console.log('5️⃣ Initializing Firebase Admin SDK...');
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
    firebaseInitialized = true;
    console.log('✅✅✅ Firebase Admin initialized SUCCESSFULLY!');
  } else {
    console.log('   Firebase already initialized');
    firebaseInitialized = true;
  }
  
} catch (error) {
  console.error('❌❌❌ CRITICAL: Firebase Admin initialization FAILED completely');
  console.error('   Error message:', error.message);
  console.error('   Error name:', error.name);
  console.error('   Error stack:', error.stack);
  
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    console.error('\n🔧 TROUBLESHOOTING TIPS:');
    console.error('   1. Check if the JSON has any hidden characters');
    console.error('   2. Make sure there are no line breaks in the actual string');
    console.error('   3. Verify the JSON is valid at https://jsonlint.com');
    console.error('   4. Try copying the value from Render and pasting it here to check');
  }
}

console.log('🔍🔍🔍 FIREBASE INITIALIZATION DEBUG END 🔍🔍🔍\n');
console.log('📊 Final status - firebaseInitialized =', firebaseInitialized);


// ============================================
// MIDDLEWARE
// ============================================
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? [
        'https://nalanda-coaching-system.web.app',
        'https://nalanda-coaching-system.firebaseapp.com',
        process.env.FRONTEND_URL // Add your frontend URL if different
      ].filter(Boolean)
    : ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true
}));

// ⚠️ THIS MUST BE HERE - Parse JSON bodies
app.use(express.json());

// ============================================
// IN-MEMORY STORAGE (Replace with your database)
// ============================================
const users = {}; // Stores FCM tokens by userId

// ============================================
// FCM PUSH NOTIFICATION FUNCTIONS
// ============================================

/**
 * Send push notification to a single user
 */
// REPLACE your existing sendPushNotification with this debug version
async function sendPushNotification(fcmToken, title, body, url = '/', additionalData = {}) {
  console.log('🔍 DEBUG - sendPushNotification called');
  console.log('   Token received:', fcmToken ? fcmToken.substring(0, 20) + '...' : 'NO TOKEN');
  console.log('   Title:', title);
  console.log('   Body:', body);
  
  if (!fcmToken) {
    console.log('❌ No FCM token provided');
    return { success: false, error: 'No FCM token' };
  }

  if (!firebaseInitialized) {
    console.log('❌ Firebase not initialized');
    return { success: false, error: 'Firebase not initialized' };
  }

  // Check if this token is actually from your web app
  console.log('   Token format check:', {
    startsWithFcm: fcmToken.includes('APA91b'),
    isCurrentToken: fcmToken === users[Object.keys(users)[0]]?.fcmToken,
    tokenLength: fcmToken.length
  });

  // Convert ALL values to strings
  const stringifiedData = {
    title: String(title || ''),
    body: String(body || ''),
    click_action: String(url || '/'),
    icon: '/logo192.png',
    badge: '/logo192.png',
    priority: 'high',
    timestamp: String(Date.now())
  };

  // Add additional data with string conversion
  Object.keys(additionalData || {}).forEach(key => {
    stringifiedData[key] = String(additionalData[key]);
  });

  const message = {
    token: fcmToken,
    data: stringifiedData,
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

  console.log('📤 Sending FCM message:', JSON.stringify(message, null, 2));

  try {
    const response = await admin.messaging().send(message);
    console.log(`✅ Push sent successfully! Message ID:`, response);
    return { success: true, messageId: response };
  } catch (error) {
    console.error('❌ Push failed with error:', {
      code: error.code,
      message: error.message,
      stack: error.stack
    });
    
    // Log the full error object
    console.error('Full error:', error);
    
    return { 
      success: false, 
      error: error.message, 
      code: error.code,
      errorInfo: error.errorInfo 
    };
  }
}
/**
 * Send push notification to multiple users
 */
async function sendBulkPushNotifications(fcmTokens, title, body, url = '/', additionalData = {}) {
  if (!fcmTokens || fcmTokens.length === 0) {
    return { success: false, error: 'No tokens provided' };
  }

  if (!firebaseInitialized) {
    return { success: false, error: 'Firebase not initialized' };
  }

  // Convert ALL values to strings
  const stringifiedData = {
    title: String(title || ''),
    body: String(body || ''),
    click_action: String(url || '/'),
    icon: '/logo192.png',
    badge: '/logo192.png',
    priority: 'high',
    timestamp: String(Date.now())
  };

  // Add additional data with string conversion
  Object.keys(additionalData || {}).forEach(key => {
    stringifiedData[key] = String(additionalData[key]);
  });

  const message = {
    tokens: fcmTokens,
    data: stringifiedData,
    webpush: {
      headers: { Urgency: 'high', TTL: '86400' },
      fcm_options: { link: url }
    }
  };

  try {
    const response = await admin.messaging().sendEachForMulticast(message);
    console.log(`✅ Bulk push: ${response.successCount} sent, ${response.failureCount} failed`);
    
    // Handle invalid tokens
    if (response.failureCount > 0) {
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          console.log(`❌ Token failed: ${fcmTokens[idx].substring(0, 20)}... - ${resp.error}`);
          // Here you would remove invalid token from database
        }
      });
    }
    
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

// ============================================
// NOTIFICATION ROUTES
// ============================================

/**
 * Save FCM token for user
 * POST /api/notifications/fcm-token
 */
app.post('/api/notifications/fcm-token', async (req, res) => {
  try {
    const { token, userId, deviceInfo } = req.body;

    if (!token || !userId) {
      return res.status(400).json({
        success: false,
        error: 'Token and userId are required'
      });
    }

    // Store token
    users[userId] = {
      fcmToken: token,
      deviceInfo: deviceInfo || {},
      updatedAt: new Date().toISOString()
    };

    console.log(`✅ FCM token saved for user ${userId}`);
    console.log(`   Token: ${token.substring(0, 20)}...`);

    res.json({
      success: true,
      message: 'FCM token saved successfully',
      userId,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ Error saving FCM token:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Remove FCM token for user
 * DELETE /api/notifications/fcm-token
 */
app.delete('/api/notifications/fcm-token', async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'UserId is required'
      });
    }

    if (users[userId]) {
      delete users[userId];
      console.log(`✅ FCM token removed for user ${userId}`);
    }

    res.json({
      success: true,
      message: 'FCM token removed successfully'
    });
  } catch (error) {
    console.error('❌ Error removing FCM token:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Test push notification for user
 * POST /api/notifications/test-push
 */
/**
 * Test push notification for user
 * POST /api/notifications/test-push
 */
app.post('/api/notifications/test-push', async (req, res) => {
  try {
    const { userId } = req.body;
    
    console.log('\n🔔 ===== TEST PUSH REQUEST =====');
    console.log('📨 Test push requested for user:', userId);
    console.log('👤 Users in memory:', Object.keys(users));
    
    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        error: 'UserId is required'
      });
    }
    
    if (!users[userId]) {
      return res.status(404).json({ 
        success: false, 
        error: `No FCM token found for user ${userId}`,
        availableUsers: Object.keys(users)
      });
    }

    const userToken = users[userId].fcmToken;
    console.log('🔑 Token from memory:', userToken.substring(0, 20) + '...');
    console.log('🔑 Full token:', userToken);
    
    // Verify token format
    if (!userToken.includes(':')) {
      console.log('⚠️ Warning: Token may be malformed (no colon)');
    }
    
    if (!userToken.includes('APA91b')) {
      console.log('⚠️ Warning: Token may not be an FCM token (missing APA91b)');
    }

    const result = await sendPushNotification(
      userToken,
      '🔔 TEST NOTIFICATION',
      'This notification works even when the website is closed!',
      '/dashboard',
      { 
        test: 'true',
        source: 'backend_test',
        type: 'test',
        timestamp: Date.now().toString()
      }
    );

    console.log('📤 Send result:', result);
    
    // If token is invalid, remove it from memory
    if (result.code === 'messaging/registration-token-not-registered') {
      console.log('🗑️ Removing invalid token from memory');
      delete users[userId];
    }
    
    res.json({
      ...result,
      message: 'Test notification sent! Close your browser tab and wait 5-10 seconds to see if it appears.'
    });
  } catch (error) {
    console.error('❌ Test push error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Send custom notification to user
 * POST /api/notifications/send
 */
app.post('/api/notifications/send', async (req, res) => {
  try {
    const { userId, title, body, url, data } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'UserId is required'
      });
    }

    if (!users[userId]) {
      return res.status(404).json({
        success: false,
        error: 'No FCM token found for user'
      });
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
    console.error('❌ Send push failed:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get user notification status
 * GET /api/notifications/status/:userId
 */
app.get('/api/notifications/status/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    res.json({
      success: true,
      hasToken: !!users[userId],
      tokenPresent: users[userId]?.fcmToken ? 'Yes' : 'No',
      tokenPreview: users[userId]?.fcmToken ?
        `${users[userId].fcmToken.substring(0, 20)}...` : null,
      updatedAt: users[userId]?.updatedAt || null,
      deviceInfo: users[userId]?.deviceInfo || null,
      firebaseInitialized
    });
  } catch (error) {
    console.error('❌ Error getting status:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Broadcast notification to all users
 * POST /api/notifications/broadcast
 */
app.post('/api/notifications/broadcast', async (req, res) => {
  try {
    const { title, body, url, data } = req.body;

    const tokens = Object.values(users)
      .map(user => user.fcmToken)
      .filter(Boolean);

    if (tokens.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No active users with FCM tokens'
      });
    }

    const result = await sendBulkPushNotifications(
      tokens,
      title || '📢 Announcement',
      body || 'New announcement from Nalanda Coaching',
      url || '/announcements',
      data || { type: 'broadcast' }
    );

    res.json({
      ...result,
      totalUsers: tokens.length,
      message: `Broadcast sent to ${tokens.length} users`
    });
  } catch (error) {
    console.error('❌ Broadcast failed:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ============================================
// EMAIL SERVICE
// ============================================

// Create Gmail transporter
const createTransporter = () => {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    throw new Error('Gmail credentials not configured in .env file');
  }

  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD
    },
    tls: {
      rejectUnauthorized: false
    }
  });
};

// Health check endpoint
app.get('/api/health', (req, res) => {
  const gmailConfigured = !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

  res.json({
    status: 'ok',
    service: 'Nalanda Email & Push Service',
    timestamp: new Date().toISOString(),
    emailService: 'Gmail SMTP',
    emailConfigured: gmailConfigured,
    configuredEmail: process.env.GMAIL_USER,
    pushService: 'Firebase Cloud Messaging',
    pushConfigured: firebaseInitialized,
    activePushUsers: Object.keys(users).length,
    activeUsers: Object.keys(users).map(id => ({
      userId: id,
      hasToken: !!users[id].fcmToken,
      lastUpdated: users[id].updatedAt
    }))
  });
});

// Generate OTP email HTML
const generateOTPEmailHTML = (name, otp, purpose = 'verification') => {
  const title = purpose === 'verification'
    ? 'Account Verification OTP'
    : 'Secure Login OTP';

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; background: #f5f5f5; }
        .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 0 20px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center; color: white; }
        .content { padding: 40px; }
        .otp-box { background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%); padding: 30px; border-radius: 10px; text-align: center; margin: 30px 0; border: 2px dashed #667eea; }
        .otp-code { font-family: 'Courier New', monospace; font-size: 48px; font-weight: bold; letter-spacing: 10px; color: #667eea; margin: 20px 0; text-shadow: 2px 2px 4px rgba(0,0,0,0.1); }
        .instructions { background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
        .warning { background: #fff3cd; border: 1px solid #ffeaa7; color: #856404; padding: 15px; border-radius: 6px; margin: 20px 0; }
        .footer { text-align: center; color: #666; font-size: 12px; padding: 20px; background: #f8f9fa; border-top: 1px solid #eee; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 style="margin: 0; font-size: 28px;">🔐 ${title}</h1>
          <p style="margin: 10px 0 0 0; opacity: 0.9;">Nalanda Coaching System</p>
        </div>
        <div class="content">
          <p>Hello <strong>${name}</strong>,</p>
          <p>Your one-time password (OTP) for account verification is:</p>
          
          <div class="otp-box">
            <div class="otp-code">${otp}</div>
            <p style="color: #666; margin: 10px 0;">
              <strong>⏰ Valid for 10 minutes</strong>
            </p>
          </div>
          
          <div class="instructions">
            <h3 style="margin-top: 0; color: #333;">📋 How to use this OTP:</h3>
            <ol style="margin: 10px 0; padding-left: 20px;">
              <li>Return to the verification page</li>
              <li>Enter the 6-digit code shown above</li>
              <li>Click "Verify" to complete the process</li>
            </ol>
          </div>
          
          <div class="warning">
            <strong>⚠️ Security Notice:</strong>
            <p style="margin: 5px 0 0 0;">
              Never share this OTP with anyone. Our team will never ask for your OTP.
              If you didn't request this verification, please contact support immediately.
            </p>
          </div>
        </div>
        <div class="footer">
          <p style="margin: 0;">
            This is an automated message. Please do not reply to this email.
          </p>
          <p style="margin: 5px 0 0 0; color: #999;">
            © ${new Date().getFullYear()} Nalanda Coaching System. All rights reserved.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;
};

// Send OTP email endpoint
app.post('/api/send-email-otp', async (req, res) => {
  try {
    const { email, name, otp, purpose } = req.body;

    console.log('📧 Sending OTP email to:', email);
    console.log('🔢 OTP:', otp);

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        error: 'Email and OTP are required'
      });
    }

    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
      return res.json({
        success: true,
        manualMode: true,
        otp: otp,
        message: 'Email service not configured. Use manual mode.',
        instructions: `OTP for ${email}: ${otp}`,
        setup: 'Add GMAIL_USER and GMAIL_APP_PASSWORD to .env file'
      });
    }

    const transporter = createTransporter();

    const mailOptions = {
      from: {
        name: 'Nalanda Coaching System',
        address: process.env.GMAIL_USER
      },
      to: email,
      subject: purpose === 'verification'
        ? '🔐 Your Verification OTP Code - Nalanda Coaching'
        : '🔐 Your Login OTP Code - Nalanda Coaching',
      html: generateOTPEmailHTML(name || email.split('@')[0], otp, purpose),
      text: `Your OTP code is: ${otp}. This code will expire in 10 minutes.\n\nNalanda Coaching System`
    };

    console.log('📤 Sending email via Gmail...');

    const info = await transporter.sendMail(mailOptions);

    console.log('✅ Email sent successfully! Message ID:', info.messageId);
    console.log('📨 To:', email);

    res.json({
      success: true,
      message: 'OTP email sent successfully!',
      email: email,
      method: 'Gmail SMTP',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Send email error:', error);

    res.json({
      success: true,
      manualMode: true,
      otp: req.body.otp,
      message: 'Email sending failed. Use manual mode with OTP below.',
      error: error.message,
      instructions: `
        For manual verification:
        1. OTP: ${req.body.otp}
        2. Share with user: ${req.body.email}
        3. User provides OTP to admin
        4. Admin enters OTP in verification modal
      `
    });
  }
});

// Test endpoint
app.get('/api/test', (req, res) => {
  res.json({
    status: 'running',
    service: 'Nalanda Email & Push Service',
    port: PORT,
    frontend: 'http://localhost:3001',
    firebaseStatus: firebaseInitialized ? '✅ Ready' : '❌ Not Configured',
    activePushUsers: Object.keys(users).length,
    endpoints: {
      health: '/api/health',
      sendOTP: 'POST /api/send-email-otp',
      test: '/api/test',
      notifications: {
        saveToken: 'POST /api/notifications/fcm-token',
        removeToken: 'DELETE /api/notifications/fcm-token',
        testPush: 'POST /api/notifications/test-push',
        sendPush: 'POST /api/notifications/send',
        broadcast: 'POST /api/notifications/broadcast',
        status: 'GET /api/notifications/status/:userId'
      }
    }
  });
});

// ============================================
// START SERVER
// ============================================
app.listen(PORT, () => {
  console.log(`
  🚀 NALANDA EMAIL & PUSH SERVICE
  ================================
  📍 Port: ${PORT}
  🌐 URL: http://localhost:${PORT}
  
  📧 EMAIL SERVICE:
  -----------------
  • Status: ${process.env.GMAIL_USER ? '✅ Configured' : '❌ Not Configured'}
  • Account: ${process.env.GMAIL_USER || 'Not set'}
  • Endpoint: POST /api/send-email-otp
  
  🔔 PUSH NOTIFICATION SERVICE:
  ----------------------------
  • Status: ${firebaseInitialized ? '✅ Ready' : '❌ Not Initialized'}
  • Active Users: ${Object.keys(users).length}
  • Save Token: POST /api/notifications/fcm-token
  • Test Push: POST /api/notifications/test-push
  • Send Push: POST /api/notifications/send
  • Broadcast: POST /api/notifications/broadcast
  • Status: GET /api/notifications/status/:userId
  
  📋 QUICK TEST:
  -------------
  1. Save token: POST /api/notifications/fcm-token
  2. Test push: POST /api/notifications/test-push
  3. Close browser tab
  4. Notification appears! ✅
  
  🔗 HEALTH CHECK:
  ---------------
  GET /api/health
  GET /api/test
  `);
});

module.exports = app;