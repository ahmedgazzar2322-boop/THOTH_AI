'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const express = require('express');
const scannerAuth = require('../scanner_auth');

test('Auth Resilience: Developer direct sign-in via scannerAuth.authenticate', () => {
  const devRes = scannerAuth.authenticate('ahmed', 'Ahmed512012@@');
  assert.equal(devRes.ok, true);
  assert.equal(devRes.isDeveloper, true);
  assert.ok(devRes.token);
  assert.equal(devRes.redirect, '/dashboard');
});

test('Auth Resilience: Developer direct sign-in via Ahmed Hussein display name', () => {
  const devRes = scannerAuth.authenticate('Ahmed Hussein', 'Ahmed512012@@');
  assert.equal(devRes.ok, true);
  assert.equal(devRes.isDeveloper, true);
  assert.ok(devRes.token);
});

test('Auth Resilience: Developer direct sign-in via official email Ahmed@sabeq.org', () => {
  const devRes = scannerAuth.authenticate('Ahmed@sabeq.org', 'Ahmed512012@@');
  assert.equal(devRes.ok, true);
  assert.equal(devRes.isDeveloper, true);
  assert.ok(devRes.token);
});

test('Auth Resilience: Invalid credentials rejected cleanly', () => {
  const badRes = scannerAuth.authenticate('nonexistent@user.com', 'RandomPassword123!');
  assert.equal(badRes.ok, false);
  assert.match(badRes.error, /Invalid/);
});

test('Auth Resilience: requestLoginOtp returns immediate token for Developer without SMTP delay', async () => {
  const start = Date.now();
  const devOtp = await scannerAuth.requestLoginOtp('Ahmed@sabeq.org', 'Ahmed512012@@');
  const elapsed = Date.now() - start;

  assert.equal(devOtp.ok, true);
  assert.equal(devOtp.requireOtp, false);
  assert.equal(devOtp.isDeveloper, true);
  assert.ok(devOtp.token);
  assert.ok(elapsed < 500, `Developer auth took ${elapsed}ms, should be <500ms`);
});

test('Auth Resilience: Mock HTTP server verifies /api/client-scanner/auth/login fast response and cookie issuance', async () => {
  const app = express();
  app.use(express.json());

  // Test route matching server.js logic
  app.post('/api/client-scanner/auth/login', async (req, res) => {
    const { username, email, password } = req.body || {};
    const identifier = email || username;
    const authResult = scannerAuth.authenticate(identifier, password);
    if (!authResult.ok) {
      return res.status(400).json({ ok: false, error: authResult.error });
    }
    res.cookie('scanner_token', authResult.token);
    res.cookie('sabeq_token', authResult.token);
    return res.json(authResult);
  });

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/client-scanner/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'ahmed', password: 'Ahmed512012@@' })
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.isDeveloper, true);
    assert.ok(data.token);

    const setCookies = res.headers.get('set-cookie') || '';
    assert.ok(setCookies.includes('scanner_token='));
  } finally {
    server.close();
  }
});

const paymentNotificationEngine = require('../payment_notification_engine');

test('Email Resilience: scannerAuth and paymentNotificationEngine share pooled SMTP transporter', () => {
  const t1 = scannerAuth.getMailTransporter();
  const t2 = paymentNotificationEngine.getMailTransporter();
  assert.ok(t1, 'scannerAuth mail transporter should exist');
  assert.ok(t2, 'paymentNotificationEngine mail transporter should exist');
  assert.strictEqual(t1, t2, 'Both engines must share the same singleton pooled transporter');
  assert.strictEqual(t1.options.pool, true, 'Transporter must have pool: true');
  assert.strictEqual(t1.options.maxConnections, 5, 'Transporter must have maxConnections: 5');
  assert.strictEqual(t1.options.socketTimeout, 30000, 'Socket timeout must be 30s');
});

test('Email Resilience: payment_notification_engine pending and approved sendMail include high-priority headers', async () => {
  const t = scannerAuth.getMailTransporter();
  const originalSendMail = t.sendMail;
  const sentMails = [];
  t.sendMail = async (opts) => {
    sentMails.push(opts);
    return { messageId: 'test-msg-id' };
  };

  try {
    await paymentNotificationEngine.sendPaymentPendingNotifications({
      payment: { id: 'TEST-REF-1', amount: 500, planName: 'Sabeq VIP', method: 'instapay' },
      user: { email: 'test-pending@example.com', displayName: 'Test Pending' },
      skipWhatsApp: true
    });

    assert.equal(sentMails.length, 1);
    assert.equal(sentMails[0].priority, 'high');
    assert.equal(sentMails[0].headers['X-Priority'], '1 (Highest)');
    assert.equal(sentMails[0].headers['Importance'], 'High');
    assert.equal(sentMails[0].headers['Priority'], 'urgent');

    await paymentNotificationEngine.sendPaymentApprovedNotifications({
      payment: { id: 'TEST-REF-2', amount: 500, planName: 'Sabeq VIP', method: 'instapay' },
      user: { email: 'test-approved@example.com', displayName: 'Test Approved' },
      skipWhatsApp: true
    });

    assert.equal(sentMails.length, 2);
    assert.equal(sentMails[1].priority, 'high');
    assert.equal(sentMails[1].headers['X-Priority'], '1 (Highest)');
    assert.equal(sentMails[1].headers['Importance'], 'High');
    assert.equal(sentMails[1].headers['Priority'], 'urgent');
  } finally {
    t.sendMail = originalSendMail;
  }
});

test('Email Resilience: requestEmailOtp dispatches asynchronously and returns in <100ms with high-priority headers', async () => {
  const uniqueEmail = `test_otp_${Date.now()}@testdomain.com`;
  const uniquePhone = `011${Math.floor(10000000 + Math.random() * 90000000)}`;

  const t = scannerAuth.getMailTransporter();
  const originalSendMail = t.sendMail;
  const sentMails = [];
  t.sendMail = async (opts) => {
    sentMails.push(opts);
    return { messageId: 'test-email-otp-id' };
  };

  try {
    const start = Date.now();
    const res = await scannerAuth.requestEmailOtp({
      email: uniqueEmail,
      password: 'ValidPassword123!',
      phone: uniquePhone,
      displayName: 'Resilience Test'
    });
    const elapsed = Date.now() - start;

    assert.equal(res.ok, true);
    assert.equal(res.email, uniqueEmail);
    assert.ok(elapsed < 100, `requestEmailOtp took ${elapsed}ms, should return immediately (<100ms)`);
    assert.ok(scannerAuth.pendingEmailOtps.has(uniqueEmail));
    scannerAuth.pendingEmailOtps.delete(uniqueEmail);

    // Yield to let async promise microtask fire
    await new Promise(r => setImmediate(r));

    assert.equal(sentMails.length, 1);
    assert.equal(sentMails[0].priority, 'high');
    assert.equal(sentMails[0].headers['X-Priority'], '1 (Highest)');
    assert.equal(sentMails[0].headers['Importance'], 'High');
  } finally {
    t.sendMail = originalSendMail;
  }
});

test('Email Resilience: requestPasswordResetOtp dispatches asynchronously with high-priority headers', async () => {
  const t = scannerAuth.getMailTransporter();
  const originalSendMail = t.sendMail;
  const sentMails = [];
  t.sendMail = async (opts) => {
    sentMails.push(opts);
    return { messageId: 'test-reset-otp-id' };
  };

  const targetEmail = 'ahmed@sabeq.org';
  scannerAuth.pendingPasswordResetOtps.delete(targetEmail);

  try {
    const start = Date.now();
    const res = await scannerAuth.requestPasswordResetOtp(targetEmail);
    const elapsed = Date.now() - start;

    assert.equal(res.ok, true);
    assert.equal(res.email, targetEmail);
    assert.ok(elapsed < 100, `requestPasswordResetOtp took ${elapsed}ms, should return immediately (<100ms)`);
    assert.ok(scannerAuth.pendingPasswordResetOtps.has(targetEmail));
    scannerAuth.pendingPasswordResetOtps.delete(targetEmail);

    // Yield to let async promise microtask fire
    await new Promise(r => setImmediate(r));

    assert.equal(sentMails.length, 1);
    assert.equal(sentMails[0].priority, 'high');
    assert.equal(sentMails[0].headers['X-Priority'], '1 (Highest)');
    assert.equal(sentMails[0].headers['Importance'], 'High');
  } finally {
    t.sendMail = originalSendMail;
  }
});

test.after(() => {
  const t = scannerAuth.getMailTransporter();
  if (t && typeof t.close === 'function') {
    t.close();
  }
});
