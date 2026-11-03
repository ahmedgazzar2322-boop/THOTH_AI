'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const express = require('express');
const ssrEngine = require('../ssr_engine');
const agentReadiness = require('../agent_readiness_engine');

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    const app = express();

    app.get(['/payment', '/checkout', '/pay', '/payment.html'], (req, res) => {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.setHeader('Vary', 'Accept, Accept-Encoding, Cookie');
      if (agentReadiness.prefersMarkdown(req)) {
        return res.type('text/markdown; charset=utf-8').send(agentReadiness.getPricingMarkdown());
      }
      const content = ssrEngine.renderPayment(req);
      res.type('html').send(content);
    });

    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => {
    server.close(resolve);
  });
});

function fetchEndpoint(urlPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlPath, baseUrl);
    const req = http.request(url, { method: 'GET', headers }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body
        });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

test('Dedicated Payment Page: /payment serves full standalone payment page with 200 OK', async () => {
  const res = await fetchEndpoint('/payment');
  assert.equal(res.statusCode, 200);
  assert.match(res.headers['content-type'], /text\/html/);
  assert.match(res.body, /<title>.*Payment.*Sabeq/i);
});

test('Dedicated Payment Page: /checkout and /pay route to payment page', async () => {
  const resCheckout = await fetchEndpoint('/checkout');
  assert.equal(resCheckout.statusCode, 200);
  assert.match(resCheckout.body, /id="paymentPageContainer"/);

  const resPay = await fetchEndpoint('/pay');
  assert.equal(resPay.statusCode, 200);
  assert.match(resPay.body, /id="paymentPageContainer"/);
});

test('Payment Page Requirement: Contains prominent "X" close buttons and closePaymentPage logic', async () => {
  const res = await fetchEndpoint('/payment');
  
  // Both floating and header "X" buttons must exist
  assert.match(res.body, /btnFloatingClose/);
  assert.match(res.body, /floating-close-btn/);
  assert.match(res.body, /btnHeaderClose/);
  assert.match(res.body, /btn-close-payment/);
  assert.match(res.body, /onclick="closePaymentPage\(\)"/);
  assert.match(res.body, /fa-xmark/);

  // Close functionality must handle window.close(), window.history.back(), and fallback redirect
  assert.match(res.body, /function closePaymentPage\(\)/);
  assert.match(res.body, /window\.close\(\)/);
  assert.match(res.body, /window\.history\.back\(\)/);
  assert.match(res.body, /Escape/);
});

test('Payment Page Content: Contains official InstaPay, Mobile Wallets, and Banque du Caire details', async () => {
  const res = await fetchEndpoint('/payment');
  assert.match(res.body, /01100093333/);
  assert.match(res.body, /Ahmed Hussein Elgazzar/);
  assert.match(res.body, /Banque du Caire/);
  assert.match(res.body, /https:\/\/ipn\.eg\/S\/eltop01\/instapay\/1lALbI/);
});

test('Payment Page Plans: Includes all 4 official subscription tiers', async () => {
  const res = await fetchEndpoint('/payment');
  assert.match(res.body, /pill_quarterly_3m/);
  assert.match(res.body, /pill_yearly_1y/);
  assert.match(res.body, /pill_semiannual_6m/);
  assert.match(res.body, /pill_monthly_1m/);
  assert.match(res.body, /999/);
  assert.match(res.body, /2,999/);
});

test('Payment Page Form: Contains verification fields and submit handler', async () => {
  const res = await fetchEndpoint('/payment');
  assert.match(res.body, /id="senderPhone"/);
  assert.match(res.body, /id="refNumber"/);
  assert.match(res.body, /id="dropzone"/);
  assert.match(res.body, /id="fileInput"/);
  assert.match(res.body, /id="btnSubmitPayment"/);
  assert.match(res.body, /\/api\/sabeq\/payments\/instapay\/submit/);
});

test('Console Security: Payment page and Admin portals silence console logging to remove data leaks', () => {
  const fs = require('fs');
  const path = require('path');
  const paymentHtml = fs.readFileSync(path.join(__dirname, '../public/payment.html'), 'utf8');
  assert.match(paymentHtml, /window\.console\.log\s*=\s*noop/);

  const devHtml = fs.readFileSync(path.join(__dirname, '../protected/developer.html'), 'utf8');
  assert.match(devHtml, /window\.console\.log\s*=\s*noop/);

  const sabeqHtml = fs.readFileSync(path.join(__dirname, '../protected/sabeq.html'), 'utf8');
  assert.match(sabeqHtml, /window\.console\.log\s*=\s*noop/);
});

test('Admin InstaPay Hub: developer.html has transaction details modal, screenshot inspection, and receipt viewer', () => {
  const fs = require('fs');
  const path = require('path');
  const devHtml = fs.readFileSync(path.join(__dirname, '../protected/developer.html'), 'utf8');
  assert.match(devHtml, /id="txDetailsModal"/);
  assert.match(devHtml, /function viewTransaction\(/);
  assert.match(devHtml, /function closeTxModal\(/);
  assert.match(devHtml, /id="navPendingBadge"/);
  assert.match(devHtml, /Receipt Screenshot/);
});

test('Zero Native Alert Policy: All pages use in-page modals/toasts and zero native alert() calls', () => {
  const fs = require('fs');
  const path = require('path');

  const files = [
    '../protected/developer.html',
    '../protected/sabeq.html',
    '../public/payment.html',
    '../protected/clients.html',
    '../public/pricing.html'
  ];

  for (const rel of files) {
    const content = fs.readFileSync(path.join(__dirname, rel), 'utf8');
    // Extract everything inside <script> tags except comments and overrides
    const scriptBlocks = content.match(/<script[\s\S]*?<\/script>/gi) || [];
    for (const block of scriptBlocks) {
      // Ignore the window.alert = ... override assignment line
      const cleaned = block.replace(/window\.alert\s*=\s*[^;]+;/g, '');
      const nativeAlertMatch = cleaned.match(/\balert\s*\(/);
      assert.equal(nativeAlertMatch, null, `Found native alert() call in ${rel}`);
    }
  }
});

test('Custom Modals: Dedicated Approve, Reject, and Receipt Success Modals exist in DOM', () => {
  const fs = require('fs');
  const path = require('path');

  const devHtml = fs.readFileSync(path.join(__dirname, '../protected/developer.html'), 'utf8');
  assert.match(devHtml, /id="approveModal"/);
  assert.match(devHtml, /id="rejectModal"/);
  assert.match(devHtml, /function executeApprovePayment\(/);
  assert.match(devHtml, /function executeRejectPayment\(/);
  assert.match(devHtml, /setRejectReason\(/);

  const sabeqHtml = fs.readFileSync(path.join(__dirname, '../protected/sabeq.html'), 'utf8');
  assert.match(sabeqHtml, /id="receiptSubmissionSuccessModal"/);
  assert.match(sabeqHtml, /function openReceiptSuccessModal\(/);
  assert.match(sabeqHtml, /function closeReceiptSuccessModal\(/);

  const paymentHtml = fs.readFileSync(path.join(__dirname, '../public/payment.html'), 'utf8');
  assert.match(paymentHtml, /id="paymentToast"/);
  assert.match(paymentHtml, /function showToast\(/);
});

test('Backend Resilience: approvePayment and rejectPayment find transactions by ID or reference and handle statuses gracefully', () => {
  const growth = require('../growth_engine.js');
  assert.equal(typeof growth.approvePayment, 'function');
  assert.equal(typeof growth.rejectPayment, 'function');

  // Verify non-existent ID throws a descriptive message
  assert.throws(() => {
    growth.approvePayment('non_existent_payment_12345');
  }, /Payment transaction "non_existent_payment_12345" not found in queue/);

  assert.throws(() => {
    growth.rejectPayment('non_existent_payment_12345', 'testing');
  }, /Payment transaction "non_existent_payment_12345" not found in queue/);
});

test('Pending Payment Feedback: payment.html contains pending verification modal, banner, and WhatsApp expedite link', () => {
  const fs = require('fs');
  const path = require('path');
  const paymentHtml = fs.readFileSync(path.join(__dirname, '../public/payment.html'), 'utf8');

  // Assert pending payment modal elements
  assert.match(paymentHtml, /id="successModal"/);
  assert.match(paymentHtml, /id="modalStatusBadge"/);
  assert.match(paymentHtml, /id="modalDetailsCard"/);
  assert.match(paymentHtml, /id="valModalRef"/);
  assert.match(paymentHtml, /id="valModalStatus"/);
  assert.match(paymentHtml, /id="btnModalWhatsApp"/);
  assert.match(paymentHtml, /function showPendingPaymentModal\(/);
  assert.match(paymentHtml, /function closeSuccessModal\(/);

  // Assert persistent pending notice banner elements
  assert.match(paymentHtml, /id="pendingPaymentNotice"/);
  assert.match(paymentHtml, /id="txtPendingNoticeBadge"/);
  assert.match(paymentHtml, /id="txtPendingNoticeTitle"/);
  assert.match(paymentHtml, /id="txtPendingNoticeDesc"/);
  assert.match(paymentHtml, /id="btnPendingWhatsApp"/);
  assert.match(paymentHtml, /function showPendingPaymentNotice\(/);

  // Assert bilingual pending text strings
  assert.match(paymentHtml, /Payment Pending Verification/);
  assert.match(paymentHtml, /الدفعة قيد المراجعة والتحقق/);
});

test('Plan Switch Feedback & Visibility: payment.html contains selectedPlanBanner, radio indicators, and dynamic step2 updates', () => {
  const fs = require('fs');
  const path = require('path');
  const paymentHtml = fs.readFileSync(path.join(__dirname, '../public/payment.html'), 'utf8');

  // Assert selected plan confirmation banner
  assert.match(paymentHtml, /id="selectedPlanBanner"/);
  assert.match(paymentHtml, /id="bannerChosenPlanName"/);
  assert.match(paymentHtml, /id="bannerChosenPrice"/);
  assert.match(paymentHtml, /id="badgeChosenSavings"/);

  // Assert radio indicator circles on all 4 pills
  assert.match(paymentHtml, /id="radio_quarterly_3m"/);
  assert.match(paymentHtml, /id="radio_yearly_1y"/);
  assert.match(paymentHtml, /id="radio_semiannual_6m"/);
  assert.match(paymentHtml, /id="radio_monthly_1m"/);

  // Assert accessibility attributes
  assert.match(paymentHtml, /role="radiogroup"/);
  assert.match(paymentHtml, /role="radio"/);
  assert.match(paymentHtml, /aria-checked="true"/);

  // Assert normalization and update functions
  assert.match(paymentHtml, /function normalizePlanId\(/);
  assert.match(paymentHtml, /history\.replaceState/);
});

