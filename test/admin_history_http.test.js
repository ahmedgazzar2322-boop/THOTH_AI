'use strict';

const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const http = require('http');

test('Doomsday Prosecutor Audit: Express Endpoints Integration', async (t) => {
  const app = express();
  app.use(express.json());

  // Mount admin_api_router
  const adminRouter = require('../admin_api_router.js');
  app.use(adminRouter);

  // Mount history route
  const path = require('path');
  app.get(['/admin/history', '/developer/history'], (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'protected', 'admin.html'));
  });

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(() => {
    server.close();
  });

  // 1. Test /admin/history HTML serving
  const htmlRes = await fetch(`${baseUrl}/admin/history`);
  assert.strictEqual(htmlRes.status, 200, '/admin/history should return 200');
  const htmlText = await htmlRes.text();
  assert(htmlText.includes('id="pane-history"'), 'HTML must contain pane-history');
  assert(htmlText.includes('admin-history.js'), 'HTML must include admin-history.js script tag');
  assert(htmlText.includes('id="modal-deep-audit"'), 'HTML must include modal-deep-audit');
  assert(htmlText.includes('id="drawer-json-snapshot"'), 'HTML must include drawer-json-snapshot');

  // 2. Test GET /api/admin/analysis-history baseline
  const apiRes = await fetch(`${baseUrl}/api/admin/analysis-history`);
  assert.strictEqual(apiRes.status, 200, 'API endpoint should return 200');
  const apiData = await apiRes.json();
  assert.strictEqual(apiData.ok, true, 'API response ok must be true');
  assert(Array.isArray(apiData.records), 'API response records must be an array');
  assert(apiData.records.length > 0, 'API response must return records');
  assert(typeof apiData.stats === 'object', 'API stats must be returned');

  // 3. Test Filter by market
  const egxRes = await fetch(`${baseUrl}/api/admin/analysis-history?market=egx&limit=10`);
  assert.strictEqual(egxRes.status, 200);
  const egxData = await egxRes.json();
  assert.strictEqual(egxData.ok, true);
  egxData.records.forEach(r => assert.strictEqual(r.market, 'egx'));

  // 4. Test Filter by status=won
  const wonRes = await fetch(`${baseUrl}/api/admin/analysis-history?status=won`);
  assert.strictEqual(wonRes.status, 200);
  const wonData = await wonRes.json();
  assert.strictEqual(wonData.ok, true);
  wonData.records.forEach(r => assert.strictEqual(r.status, 'WON'));

  // 5. Test Filter by status=rejected
  const rejRes = await fetch(`${baseUrl}/api/admin/analysis-history?status=rejected&limit=5`);
  assert.strictEqual(rejRes.status, 200);
  const rejData = await rejRes.json();
  assert.strictEqual(rejData.ok, true);
  rejData.records.forEach(r => assert.strictEqual(r.status, 'REJECTED'));

  // 6. Test GET /api/admin/analysis-history/record/:id
  const sampleId = apiData.records[0].id;
  const detailRes = await fetch(`${baseUrl}/api/admin/analysis-history/record/${encodeURIComponent(sampleId)}`);
  assert.strictEqual(detailRes.status, 200);
  const detailData = await detailRes.json();
  assert.strictEqual(detailData.ok, true);
  assert.strictEqual(detailData.record.id, sampleId);
  assert(detailData.rawJson, 'Detail must include rawJson');

  // 7. Test Non-existent record returns 404
  const notFoundRes = await fetch(`${baseUrl}/api/admin/analysis-history/record/non_existent_symbol_12345`);
  assert.strictEqual(notFoundRes.status, 404);

  // 8. Test GET /api/admin/analysis-history/vector
  const vectorRes = await fetch(`${baseUrl}/api/admin/analysis-history/vector?symbol=COMI`);
  assert.strictEqual(vectorRes.status, 200);
  const vectorData = await vectorRes.json();
  assert.strictEqual(vectorData.ok, true);
  assert.strictEqual(vectorData.symbol, 'COMI');
});
