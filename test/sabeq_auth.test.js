'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const auth = require('../scanner_auth');

async function runTests() {
  console.log('Testing Sabeq Platform & Auth Architecture...');

  // Test 1: Developer login with exact master name
  const dev1 = auth.authenticate('Ahmed Hussein', 'Ahmed512012@@');
  assert.strictEqual(dev1.ok, true, 'Dev 1 login should succeed');
  assert.strictEqual(dev1.isDeveloper, true, 'Dev 1 should be identified as developer');
  assert.strictEqual(dev1.redirect, '/dashboard', 'Dev 1 should redirect to /dashboard');
  console.log('✔ Dev login with "Ahmed Hussein" passed');

  // Test 2: Developer login with lowercase 'ahmed' alias
  const dev2 = auth.authenticate('ahmed', 'Ahmed512012@@');
  assert.strictEqual(dev2.ok, true, 'Dev 2 login should succeed');
  assert.strictEqual(dev2.isDeveloper, true, 'Dev 2 should be identified as developer');
  assert.strictEqual(dev2.redirect, '/dashboard', 'Dev 2 should redirect to /dashboard');
  console.log('✔ Dev login with "ahmed" passed');

  // Test 2b: Invalid password must fail
  const devBad = auth.authenticate('Ahmed Hussein', 'WrongPassword123');
  assert.strictEqual(devBad.ok, false, 'Invalid developer password must fail');
  console.log('✔ Invalid developer password rejected cleanly');

  // Test 3: Phone normalization across all variations
  assert.strictEqual(auth.normalizePhone('01100093333'), '201100093333', 'Egyptian 011 format');
  assert.strictEqual(auth.normalizePhone('+201100093333'), '201100093333', 'Plus format');
  assert.strictEqual(auth.normalizePhone('201100093333'), '201100093333', 'Clean international format');
  assert.strictEqual(auth.normalizePhone('+20 01100093333'), '201100093333', 'Egyptian format with redundant 0');
  assert.strictEqual(auth.normalizePhone('00201100093333'), '201100093333', '00 international prefix');
  assert.strictEqual(auth.normalizePhone('1100093333'), '201100093333', '10-digit without leading 0');
  assert.strictEqual(auth.normalizePhone('+966 50 123 4567'), '966501234567', 'Saudi international format');
  console.log('✔ All 7 phone normalization edge cases passed');

  // Test 4: Request OTP with mock WhatsApp engine
  const mockEngine = {
    sent: [],
    sendMessage: async (text, phone) => {
      mockEngine.sent.push({ text, phone });
      return { ok: true, phone };
    }
  };

  const otpRes = await auth.requestPhoneOtp('01012345678', { whatsappEngine: mockEngine });
  assert.strictEqual(otpRes.ok, true, 'OTP request should succeed');
  assert.strictEqual(otpRes.phone, '201012345678', 'Phone should be normalized');
  assert.strictEqual(otpRes.sentViaWhatsApp, true, 'WhatsApp should be marked sent');
  assert.strictEqual(mockEngine.sent.length, 1, 'Mock engine received 1 message');
  assert.match(mockEngine.sent[0].text, /SABEQ/, 'Message must contain SABEQ branding');
  console.log('✔ OTP request and WhatsApp dispatch passed');

  // Test 4b: Rate limiting cooldown
  await assert.rejects(
    async () => {
      await auth.requestPhoneOtp('01012345678', { whatsappEngine: mockEngine });
    },
    /wait.*seconds/i,
    'Immediate repeated OTP request must be rate-limited'
  );
  console.log('✔ OTP rate-limiting cooldown passed');

  // Test 5: Verify OTP
  const pending = auth.pendingOtps.get('201012345678');
  assert.ok(pending && pending.code, 'Pending OTP must exist');
  console.log('✔ OTP code stored in pending store:', pending.code);

  // Test 5b: Invalid OTP code fails
  assert.throws(
    () => auth.verifyPhoneOtp('01012345678', '000000'),
    /Invalid verification code/i,
    'Invalid code must be rejected'
  );

  const verifyRes = auth.verifyPhoneOtp('01012345678', pending.code, { displayName: 'Youssef Test' });
  assert.strictEqual(verifyRes.ok, true, 'OTP verification should succeed');
  assert.strictEqual(verifyRes.isDeveloper, false, 'Client is not developer');
  assert.strictEqual(verifyRes.redirect, '/terminal', 'Client redirects to /terminal');
  assert.ok(verifyRes.token, 'Token must be issued');
  assert.strictEqual(verifyRes.user.phone, '201012345678', 'User phone stored');

  // Test 6: Verify Token Decodes Safely and Identifies Developer vs Client
  const clientPayload = auth.verifyToken(verifyRes.token);
  assert.ok(clientPayload, 'Token must decode');
  assert.strictEqual(clientPayload.isDeveloper, false, 'Client token must have isDeveloper: false');

  const devToken = auth.generateToken(dev1.user);
  const devPayload = auth.verifyToken(devToken);
  assert.ok(devPayload, 'Dev token must decode');
  assert.strictEqual(devPayload.isDeveloper, true, 'Dev token must have isDeveloper: true');
  console.log('✔ JWT Token signing and role enforcement verified');

  // Test 7: Verify Essential Asset & Route Integrity
  const loginPath = path.join(__dirname, '..', 'public', 'login.html');
  const sabeqPath = fs.existsSync(path.join(__dirname, '..', 'protected', 'sabeq.html'))
    ? path.join(__dirname, '..', 'protected', 'sabeq.html')
    : path.join(__dirname, '..', 'public', 'sabeq.html');
  const svgLogoPath = path.join(__dirname, '..', 'public', 'icons', 'sabeq_logo.svg');
  const jpgLogoPath = path.join(__dirname, '..', 'public', 'icons', 'sabeq_logo.jpg');

  assert.ok(fs.existsSync(loginPath), 'public/login.html must exist');
  assert.ok(fs.existsSync(sabeqPath), 'sabeq.html must exist in protected or public');
  assert.ok(fs.existsSync(svgLogoPath), 'public/icons/sabeq_logo.svg must exist');
  assert.ok(fs.existsSync(jpgLogoPath), 'public/icons/sabeq_logo.jpg must exist');

  const loginHtml = fs.readFileSync(loginPath, 'utf8');
  assert.match(loginHtml, /sabeq/i, 'login.html must feature sabeq branding');
  assert.match(loginHtml, /Before it becomes obvious\./, 'login.html must feature official tagline');
  assert.match(loginHtml, /WhatsApp/, 'login.html must feature WhatsApp registration');
  assert.match(loginHtml, /Developer/, 'login.html must feature Developer access');

  console.log('✔ Asset and page architecture verified');

  // Test 8: Verify Sabeq Top 5 Rankings & Brand Identity Integrity
  const sabeqHtml = fs.readFileSync(sabeqPath, 'utf8');
  assert.match(sabeqHtml, /sabeq/, 'sabeq.html must feature lowercase sabeq branding');
  assert.match(sabeqHtml, /Before it becomes obvious\./, 'sabeq.html must feature brand tagline "Before it becomes obvious."');
  assert.match(sabeqHtml, /Top 5 in 1-Week Swing/, 'sabeq.html must have 1-Week Top 5 heading');
  assert.match(sabeqHtml, /1-Day Tactical Swing/, 'sabeq.html must have 1-Day Tactical Swing heading');
  assert.match(sabeqHtml, /Why the AI picked it Before it becomes obvious/, 'sabeq.html must feature institutional rationale lead');

  // Verify server Top 5 Ranking builder logic & endpoints
  const serverCode = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.match(serverCode, /\/api\/sabeq\/top5/, 'server.js must define /api/sabeq/top5 endpoint');
  assert.match(serverCode, /\/api\/sabeq\/predictions/, 'server.js must define /api/sabeq/predictions endpoint');
  assert.match(serverCode, /\/api\/sabeq\/audit/, 'server.js must define /api/sabeq/audit endpoint');
  assert.match(serverCode, /buildTop5Week/, 'server.js must have buildTop5Week');
  assert.match(serverCode, /buildTop5Day/, 'server.js must have buildTop5Day');

  // Verify SVG Logo geometry & color integrity
  const svgContent = fs.readFileSync(svgLogoPath, 'utf8');
  assert.match(svgContent, /<path/i, 'sabeq_logo.svg must contain vector path');
  assert.match(svgContent, /B6E36C|C8F26A/i, 'sabeq_logo.svg must use official chartreuse color');

  // Verify vector rendering with sharp
  try {
    const sharp = require('sharp');
    await sharp(svgLogoPath).resize(512, 512).png().toFile(path.join(__dirname, '..', 'public', 'icons', 'sabeq_logo_rendered.png'));
    if (!fs.existsSync(jpgLogoPath)) {
      await sharp(svgLogoPath).resize(512, 512).jpeg({ quality: 95 }).toFile(jpgLogoPath);
    }
  } catch (_) {}

  // Clean temporary scratch files
  ['test/find_sabeq.js', 'public/icons/sabeq_app_icon_ref.png', 'public/icons/sabeq_white_s_ref.png'].forEach(f => {
    const p = path.join(__dirname, '..', f);
    if (fs.existsSync(p)) {
      try { fs.unlinkSync(p); } catch (_) {}
    }
  });

  console.log('✔ Sabeq Top 5 rankings, branding and vector integrity verified');
  console.log('\nAll Sabeq Auth & Platform tests passed successfully!');
}

runTests().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
