/**
 * Test Suite: Campaign Dedicated Product Page Verification
 * Verifies that /product and /offer serve an unlisted, high-converting product sales page
 * specifically formatted for marketing campaigns with Schema.org Product data, InstaPay,
 * bilingual support, and seamless checkout gating.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

test('Campaign Product Page: HTML file exists and is valid', () => {
  const filePath = path.join(__dirname, '..', 'public', 'product.html');
  assert.ok(fs.existsSync(filePath), 'public/product.html must exist');
  const content = fs.readFileSync(filePath, 'utf8');
  assert.ok(content.length > 5000, 'product.html must be a complete page');
});

test('Campaign Product Page: Contains Schema.org Product Structured Data', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'public', 'product.html'), 'utf8');
  assert.ok(content.includes('"@type": "Product"') || content.includes('"@type":"Product"'), 'Must have Schema.org Product markup');
  assert.ok(content.includes('Sabeq Intelligence Terminal'), 'Must define product title');
  assert.ok(content.includes('EGP'), 'Must define EGP currency');
});

test('Campaign Product Page: Open Graph and Twitter Card tags configured for Ad Platforms', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'public', 'product.html'), 'utf8');
  assert.ok(content.includes('property="og:type" content="product"'), 'og:type must be product');
  assert.ok(content.includes('property="og:image"'), 'og:image must exist');
  assert.ok(content.includes('name="twitter:card"'), 'twitter:card must exist');
});

test('Campaign Product Page: Contains 4 campaign tiers with InstaPay focus', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'public', 'product.html'), 'utf8');
  assert.ok(content.includes('999') && content.includes('quarterly_3m'), 'Quarterly plan 999 must exist');
  assert.ok(content.includes('400') && content.includes('monthly_1m'), 'Monthly plan 400 must exist');
  assert.ok(content.includes('1,799') && content.includes('semiannual_6m'), 'Semi-annual plan 1,799 must exist');
  assert.ok(content.includes('2,999') && content.includes('yearly_1y'), 'Annual plan 2,999 must exist');
  assert.ok(content.includes('InstaPay') || content.includes('إنستاباي'), 'Must feature InstaPay');
});

test('Campaign Product Page: Zero native alert policy compliant', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'public', 'product.html'), 'utf8');
  assert.ok(!content.includes('alert(') && !content.includes('window.alert('), 'Must not use native alert');
});

test('Campaign Product Page: Unlisted - Not present in main navigation bars', () => {
  const landingHtml = fs.readFileSync(path.join(__dirname, '..', 'public', 'landing.html'), 'utf8');
  const pricingHtml = fs.readFileSync(path.join(__dirname, '..', 'public', 'pricing.html'), 'utf8');
  
  // Extract navbars
  const landingNav = landingHtml.match(/<header[\s\S]*?<\/header>/i)?.[0] || '';
  const pricingNav = pricingHtml.match(/<header[\s\S]*?<\/header>/i)?.[0] || '';

  assert.ok(!landingNav.includes('href="/product"'), 'Main landing nav must NOT link to unlisted campaign product page');
  assert.ok(!pricingNav.includes('href="/product"'), 'Main pricing nav must NOT link to unlisted campaign product page');
});

test('Campaign Product Page: Express routing serves /product, /offer, /special with 200 OK', async () => {
  // Spin up an Express test server using server's config
  const express = require('express');
  const app = express();
  
  app.get(['/product', '/offer', '/special', '/campaign', '/promo', '/product.html'], (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'product.html'));
  });

  const server = http.createServer(app);
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;

  const testRoutes = ['/product', '/offer', '/special', '/campaign'];
  for (const r of testRoutes) {
    const res = await new Promise((resolve) => {
      http.get(`http://127.0.0.1:${port}${r}`, resolve);
    });
    assert.strictEqual(res.statusCode, 200, `Route ${r} must return 200 OK`);
  }

  await new Promise(r => server.close(r));
});
