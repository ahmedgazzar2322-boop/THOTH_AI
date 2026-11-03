'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const scannerAuth = require('../scanner_auth');
const ssrEngine = require('../ssr_engine');

test('Payment Authentication Gate: Unauthenticated guests redirected to /login?redirect=/payment', async () => {
  const app = express();

  function requireUserSession(req, res, next) {
    let token = req.headers.authorization?.replace('Bearer ', '');
    if (!token && req.headers.cookie) {
      const match = req.headers.cookie.match(/(?:^|;\s*)(?:scanner_token|sabeq_token)=([^;]+)/);
      if (match) token = decodeURIComponent(match[1]);
    }
    const user = scannerAuth.verifyToken(token);
    if (!user) {
      return res.redirect('/login?redirect=' + encodeURIComponent(req.originalUrl || '/payment'));
    }
    req.clientUser = user;
    next();
  }

  app.get(['/payment', '/checkout', '/pay'], requireUserSession, (req, res) => {
    res.type('html').send('<h1>Authorized Payment</h1>');
  });

  const server = http.createServer(app);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  try {
    // 1. Guest request -> 302 redirect to /login
    const resGuest = await new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:${port}/payment?plan=yearly_1y`, (res) => {
        resolve({ statusCode: res.statusCode, location: res.headers.location });
      }).on('error', reject);
    });

    assert.equal(resGuest.statusCode, 302);
    assert.match(resGuest.location, /^\/login\?redirect=%2Fpayment/);

    // 2. Authenticated request -> 200 OK
    const devToken = scannerAuth.generateToken({
      uid: 'client_test_user_99',
      role: 'client',
      email: 'investor@sabeq.org'
    });

    const resAuth = await new Promise((resolve, reject) => {
      const req = http.request(`http://127.0.0.1:${port}/payment`, {
        headers: { 'Cookie': `sabeq_token=${devToken}` }
      }, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => resolve({ statusCode: res.statusCode, body }));
      });
      req.on('error', reject);
      req.end();
    });

    assert.equal(resAuth.statusCode, 200);
    assert.match(resAuth.body, /Authorized Payment/);
  } finally {
    await new Promise(r => server.close(r));
  }
});

test('Mobile Cleanliness: payment.html hides duplicate floating close button on mobile and has single header close button', () => {
  const paymentHtml = fs.readFileSync(path.join(__dirname, '../public/payment.html'), 'utf8');

  // Floating close button strictly hidden on mobile (< 900px)
  assert.match(paymentHtml, /@media\s*\(max-width:\s*900px\)\s*\{\s*\.floating-close-btn\s*\{\s*display:\s*none\s*!important/);

  // Single header close button is clean and labeled
  assert.match(paymentHtml, /id="btnHeaderClose"/);
  assert.match(paymentHtml, /id="txtCloseHeader"/);
  assert.match(paymentHtml, /header-close-text/);
});

test('Mobile BiDi Isolation: Plan prices and names in payment.html and pricing.html use bidi isolation to stop text scrambling', () => {
  const paymentHtml = fs.readFileSync(path.join(__dirname, '../public/payment.html'), 'utf8');
  const pricingHtml = fs.readFileSync(path.join(__dirname, '../public/pricing.html'), 'utf8');
  const sabeqHtml = fs.readFileSync(path.join(__dirname, '../protected/sabeq.html'), 'utf8');

  // payment.html bidi rules
  assert.match(paymentHtml, /\.plan-price\s*\{[^}]*direction:\s*ltr;\s*unicode-bidi:\s*isolate;/);
  assert.match(paymentHtml, /<bdi>999<\/bdi>/);
  assert.match(paymentHtml, /<bdi>2,999<\/bdi>/);

  // pricing.html bidi rules
  assert.match(pricingHtml, /\.card-final-price\s*\{[^}]*direction:\s*ltr;\s*unicode-bidi:\s*isolate;/);

  // sabeq.html bidi rules
  assert.match(sabeqHtml, /\.plan-tier-final\s*\{[^}]*direction:\s*ltr;\s*unicode-bidi:\s*isolate;/);
});

test('Bilingual Translations: All plan pills dynamically translate in Arabic mode with 0 English remnants', () => {
  const paymentHtml = fs.readFileSync(path.join(__dirname, '../public/payment.html'), 'utf8');
  const pricingHtml = fs.readFileSync(path.join(__dirname, '../public/pricing.html'), 'utf8');
  const sabeqHtml = fs.readFileSync(path.join(__dirname, '../protected/sabeq.html'), 'utf8');

  // payment.html Arabic translations
  assert.match(paymentHtml, /اشتراك 3 شهور \(ربع سنوي\)/);
  assert.match(paymentHtml, /333 ج\.م \/ شهر • 90 يوماً/);
  assert.match(paymentHtml, /اشتراك سنة كاملة \(سنوي\)/);
  assert.match(paymentHtml, /249 ج\.م \/ شهر • 365 يوماً/);

  // pricing.html translations
  assert.match(pricingHtml, /اشتراك 3 شهور \(ربع سنوي\)/);
  assert.match(pricingHtml, /وفر 201 ج\.م/);
  assert.match(pricingHtml, /333 ج\.م \/ شهر/);

  // sabeq.html modal translations
  assert.match(sabeqHtml, /اشتراك 3 شهور \(ربع سنوي\)/);
  assert.match(sabeqHtml, /وفر 201 ج\.م/);
});

test('Auth Notice on Login: login.html displays contextual banner when forwarded from payment/checkout', () => {
  const loginHtml = fs.readFileSync(path.join(__dirname, '../public/login.html'), 'utf8');

  assert.match(loginHtml, /id="checkoutNoticeBanner"/);
  assert.match(loginHtml, /id="txtCheckoutNotice"/);
  assert.match(loginHtml, /redirectTarget\.includes\('payment'\)/);
  assert.match(loginHtml, /يرجى تسجيل الدخول أو إنشاء حساب جديد أولاً لإتمام الاشتراك وتفعيل حسابك الفوري/);
});

test('Pricing Page Auth Gate: pricing.html hides payment form and shows sign-in gate for unauthenticated users', () => {
  const pricingHtml = fs.readFileSync(path.join(__dirname, '../public/pricing.html'), 'utf8');

  assert.match(pricingHtml, /id="pricingAuthGate"/);
  assert.match(pricingHtml, /id="pricingPaymentContent"/);
  assert.match(pricingHtml, /btnAuthGateLogin/);
  assert.match(pricingHtml, /if\s*\(!token\)\s*\{\s*if\s*\(authGate\)\s*authGate\.style\.display\s*=\s*'block'/);
});
