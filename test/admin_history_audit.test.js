'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const aggregator = require('../analysis_history_aggregator.js');

test('Doomsday Prosecutor Audit: analysis_history_aggregator handles empty options gracefully', () => {
  const res = aggregator.queryHistory({});
  assert.strictEqual(res.ok, true);
  assert(Array.isArray(res.records), 'records must be an array');
  assert(Number.isInteger(res.total), 'total must be an integer');
  assert(Number.isInteger(res.page), 'page must be an integer');
  assert(Number.isInteger(res.totalPages), 'totalPages must be an integer');
  assert(typeof res.stats === 'object' && res.stats !== null, 'stats must be an object');
  assert(typeof res.stats.winRate === 'number', 'winRate must be a number');
});

test('Doomsday Prosecutor Audit: Market filters return accurate records', () => {
  const egxRes = aggregator.queryHistory({ market: 'egx' });
  assert.strictEqual(egxRes.ok, true);
  egxRes.records.forEach(r => assert.strictEqual(r.market, 'egx'));

  const uaeRes = aggregator.queryHistory({ market: 'uae' });
  assert.strictEqual(uaeRes.ok, true);
  uaeRes.records.forEach(r => assert.strictEqual(r.market, 'uae'));

  const usRes = aggregator.queryHistory({ market: 'us' });
  assert.strictEqual(usRes.ok, true);
  usRes.records.forEach(r => assert.strictEqual(r.market, 'us'));
});

test('Doomsday Prosecutor Audit: Swing horizon filters work correctly', () => {
  const dayRes = aggregator.queryHistory({ swing: '1-day' });
  assert.strictEqual(dayRes.ok, true);
  dayRes.records.forEach(r => assert.strictEqual(r.horizon, 'day'));

  const weekRes = aggregator.queryHistory({ swing: '1-week' });
  assert.strictEqual(weekRes.ok, true);
  weekRes.records.forEach(r => assert.strictEqual(r.horizon, 'week'));

  const twoweekRes = aggregator.queryHistory({ swing: '2-week' });
  assert.strictEqual(twoweekRes.ok, true);
  twoweekRes.records.forEach(r => assert.strictEqual(r.horizon, 'twoweek'));

  const monthRes = aggregator.queryHistory({ swing: '1-month' });
  assert.strictEqual(monthRes.ok, true);
  monthRes.records.forEach(r => assert.strictEqual(r.horizon, 'month'));
});

test('Doomsday Prosecutor Audit: Status outcomes filter correctly', () => {
  const wonRes = aggregator.queryHistory({ status: 'won' });
  assert.strictEqual(wonRes.ok, true);
  wonRes.records.forEach(r => assert.strictEqual(r.status, 'WON'));

  const activeRes = aggregator.queryHistory({ status: 'active' });
  assert.strictEqual(activeRes.ok, true);
  activeRes.records.forEach(r => assert.strictEqual(r.status, 'ACTIVE'));

  const rejectedRes = aggregator.queryHistory({ status: 'rejected' });
  assert.strictEqual(rejectedRes.ok, true);
  rejectedRes.records.forEach(r => assert.strictEqual(r.status, 'REJECTED'));
});

test('Doomsday Prosecutor Audit: Search filter works case-insensitively', () => {
  const res = aggregator.queryHistory({ search: 'comi' });
  assert.strictEqual(res.ok, true);
  assert(res.total > 0, 'Search for COMI should return records');
  res.records.forEach(r => {
    const symMatch = r.symbol.toLowerCase().includes('comi');
    const nameMatch = (r.name || '').toLowerCase().includes('comi');
    assert(symMatch || nameMatch, `Record ${r.symbol} must match query`);
  });
});

test('Doomsday Prosecutor Audit: Pagination bounds and slicing', () => {
  const page1 = aggregator.queryHistory({ page: 1, limit: 10 });
  assert.strictEqual(page1.page, 1);
  assert.strictEqual(page1.limit, 10);
  assert.strictEqual(page1.records.length, Math.min(10, page1.total));

  if (page1.total > 10) {
    const page2 = aggregator.queryHistory({ page: 2, limit: 10 });
    assert.strictEqual(page2.page, 2);
    assert.notStrictEqual(page1.records[0].id, page2.records[0].id, 'Page 1 and Page 2 should have distinct items');
  }
});

test('Doomsday Prosecutor Audit: getRecordDetail returns full vector snapshot', async () => {
  const list = aggregator.queryHistory({ limit: 1 });
  assert(list.records.length > 0, 'Must have at least one record to inspect');
  const sample = list.records[0];

  const detail = await aggregator.getRecordDetail(sample.id);
  assert.strictEqual(detail.ok, true);
  assert.strictEqual(detail.record.symbol, sample.symbol);
  assert(typeof detail.rawJson === 'object' && detail.rawJson !== null, 'rawJson must exist');
});

test('Doomsday Prosecutor Audit: Syntax verification of files', () => {
  // Syntax check JS files
  const files = [
    'analysis_history_aggregator.js',
    'admin_api_router.js',
    'protected/js/admin-core.js',
    'protected/js/admin-history.js',
    'scripts/pc_to_pi_deploy.js'
  ];

  files.forEach(f => {
    const code = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.doesNotThrow(() => {
      new Function(code);
    }, `File ${f} must not have syntax errors`);
  });
});

test('Doomsday Prosecutor Audit: Zero Feature Removal Mandate in admin_api_router.js and admin.html', () => {
  const routerCode = fs.readFileSync(path.join(__dirname, '..', 'admin_api_router.js'), 'utf8');
  assert(routerCode.includes('/api/admin/analysis-history'), 'Must have analysis-history endpoint');
  assert(routerCode.includes('/api/metrics/summary'), 'Must preserve existing /api/metrics/summary');
  assert(routerCode.includes('/api/admin/purchases/all'), 'Must preserve existing purchases routes');
  assert(routerCode.includes('/api/admin/site-purchases'), 'Must preserve site purchases routes');

  const adminHtml = fs.readFileSync(path.join(__dirname, '..', 'protected', 'admin.html'), 'utf8');
  assert(adminHtml.includes('id="pane-growth"'), 'Must preserve growth pane');
  assert(adminHtml.includes('id="pane-markets"'), 'Must preserve markets pane');
  assert(adminHtml.includes('id="pane-subscribers"'), 'Must preserve subscribers pane');
  assert(adminHtml.includes('id="pane-history"'), 'Must have history pane');
  assert(adminHtml.includes('id="modal-deep-audit"'), 'Must have deep audit modal');
  assert(adminHtml.includes('id="drawer-json-snapshot"'), 'Must have json snapshot drawer');
});
