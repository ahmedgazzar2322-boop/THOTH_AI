'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('--- STARTING SEO MASTER VALIDATION SUITE ---');

// 1. Verify files exist
const requiredFiles = [
  'public/ar.html',
  'public/stocks.html',
  'public/academy.html',
  'public/egx30.html',
  'public/egx70.html',
  'public/sitemap.xml',
  'public/robots.txt',
  'public/llms.txt',
  'public/llms-full.txt',
  'stock_template.js'
];

requiredFiles.forEach(f => {
  assert(fs.existsSync(f), `Missing required SEO file: ${f}`);
  console.log(`[PASS] File exists: ${f}`);
});

// 2. Validate Arabic Landing Page
const arHtml = fs.readFileSync('public/ar.html', 'utf8');
assert(arHtml.includes('lang="ar" dir="rtl"'), 'ar.html missing lang="ar" or dir="rtl"');
assert(arHtml.includes('hreflang="ar"'), 'ar.html missing hreflang="ar"');
assert(arHtml.includes('hreflang="en"'), 'ar.html missing hreflang="en"');
assert(arHtml.includes('https://sabeq.org/ar'), 'ar.html missing canonical to /ar');
assert(arHtml.includes('"@type": "FAQPage"'), 'ar.html missing FAQPage schema');
assert(arHtml.includes('"@type": "WebSite"'), 'ar.html missing WebSite schema');
console.log('[PASS] public/ar.html passed all SEO, RTL, and Schema assertions');

// 3. Validate Stocks Directory Page
const stocksHtml = fs.readFileSync('public/stocks.html', 'utf8');
assert(stocksHtml.includes('COMI'), 'stocks.html missing COMI');
assert(stocksHtml.includes('TMGH'), 'stocks.html missing TMGH');
assert(stocksHtml.includes('SWDY'), 'stocks.html missing SWDY');
assert(stocksHtml.includes('hreflang="en"'), 'stocks.html missing hreflang="en"');
assert(stocksHtml.includes('hreflang="ar"'), 'stocks.html missing hreflang="ar"');
console.log('[PASS] public/stocks.html passed universe and SEO assertions');

// 4. Validate Stock Template
const { renderStockPage } = require('../stock_template.js');
const comiHtml = renderStockPage('COMI');
assert(comiHtml.includes('Commercial International Bank'), 'COMI page missing company name');
assert(comiHtml.includes('EGX: COMI.CA'), 'COMI page missing exchange badge');
assert(comiHtml.includes('"@type": "FinancialProduct"'), 'COMI page missing FinancialProduct schema');
assert(comiHtml.includes('hreflang="en"'), 'COMI page missing hreflang');
console.log('[PASS] stock_template.js successfully renders programmatic ticker pages');

// 5. Validate Academy Page
const academyHtml = fs.readFileSync('public/academy.html', 'utf8');
assert(academyHtml.includes('Bullish Engulfing'), 'academy.html missing Bullish Engulfing');
assert(academyHtml.includes('Bullish Hammer'), 'academy.html missing Bullish Hammer');
assert(academyHtml.includes('Pillar 01'), 'academy.html missing Pillar 01');
assert(academyHtml.includes('"@type": "TechArticle"'), 'academy.html missing TechArticle schema');
assert(academyHtml.includes('"@type": "Course"'), 'academy.html missing Course schema');
console.log('[PASS] public/academy.html passed candlestick, indicators, and schema assertions');

// 6. Validate Index Deep Dives
const egx30Html = fs.readFileSync('public/egx30.html', 'utf8');
assert(egx30Html.includes('EGX 30 Index'), 'egx30.html missing title');
assert(egx30Html.includes('COMI'), 'egx30.html missing COMI constituent');

const egx70Html = fs.readFileSync('public/egx70.html', 'utf8');
assert(egx70Html.includes('EGX 70'), 'egx70.html missing title');
console.log('[PASS] public/egx30.html and public/egx70.html passed all assertions');

// 7. Validate Robots.txt
const robotsTxt = fs.readFileSync('public/robots.txt', 'utf8');
assert(robotsTxt.includes('Allow: /ar'), 'robots.txt missing Allow: /ar');
assert(robotsTxt.includes('Allow: /stocks'), 'robots.txt missing Allow: /stocks');
assert(robotsTxt.includes('Allow: /academy'), 'robots.txt missing Allow: /academy');
assert(robotsTxt.includes('Disallow: /us'), 'robots.txt missing Disallow: /us');
assert(robotsTxt.includes('Disallow: /api/'), 'robots.txt missing Disallow: /api/');
assert(robotsTxt.includes('Sitemap: https://sabeq.org/sitemap.xml'), 'robots.txt missing Sitemap link');
console.log('[PASS] public/robots.txt passed all allow/disallow guardrails');

// 8. Validate Sitemap.xml
const sitemapXml = fs.readFileSync('public/sitemap.xml', 'utf8');
assert(sitemapXml.includes('<loc>https://sabeq.org/</loc>'), 'sitemap missing root');
assert(sitemapXml.includes('<loc>https://sabeq.org/ar</loc>'), 'sitemap missing /ar');
assert(sitemapXml.includes('<loc>https://sabeq.org/stocks</loc>'), 'sitemap missing /stocks');
assert(sitemapXml.includes('<loc>https://sabeq.org/stocks/COMI</loc>'), 'sitemap missing COMI ticker');
assert(sitemapXml.includes('<loc>https://sabeq.org/academy</loc>'), 'sitemap missing /academy');
assert(sitemapXml.includes('xhtml:link rel="alternate" hreflang="ar"'), 'sitemap missing xhtml:link hreflang');
console.log('[PASS] public/sitemap.xml passed all URL and XML namespace assertions');

// 9. Validate agent_readiness_engine Cache-Control & Cookie safety
const agentReadiness = require('../agent_readiness_engine.js');
const mockRes = {
  headers: {},
  setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
  getHeader(k) { return this.headers[k.toLowerCase()]; }
};
agentReadiness.setNegotiationHeaders(mockRes, true);
assert(mockRes.headers['cache-control'].includes('public'), 'Public negotiation headers must include public');
assert(!mockRes.headers['set-cookie'], 'Public negotiation headers must NOT set cookies');
console.log('[PASS] agent_readiness_engine correctly preserves public cacheability without cookies');

// 10. Validate SSR Engine renderArabicLanding
const ssrEngine = require('../ssr_engine.js');
const mockReq = { headers: {} };
const arabicSsrHtml = ssrEngine.renderArabicLanding(mockReq);
assert(arabicSsrHtml.includes('dir="rtl"'), 'renderArabicLanding missing dir="rtl"');
assert(arabicSsrHtml.includes('<!-- Server-Side Rendered (SSR) by THOTH AI Engine -->'), 'renderArabicLanding missing SSR marker');
console.log('[PASS] ssr_engine.renderArabicLanding correctly server-renders Arabic landing');

console.log('\n>>> ALL 10 SEO SUITE TEST SUITES PASSED FLAWLESSLY! <<<');
