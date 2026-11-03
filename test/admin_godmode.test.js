'use strict';

const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const fs = require('fs');
const path = require('path');

const adminGodMode = require('../admin_godmode_engine.js');

let server;
let baseUrl;

test.before(async () => {
  const app = express();
  app.use(express.json());
  app.use(adminGodMode);

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

// MODULE 1: Live Quant Engine, Master Equation & 7-Gate Cockpit
test('ADMIN GOD-MODE: Module 1 (Quant Equation & 7-Gate Cockpit) responds with valid config', async () => {
  const res = await fetch(`${baseUrl}/api/admin/quant/config`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.weights, 'Must return quant weights');
  assert.ok(data.gates, 'Must return 7-gate configuration');
});

// MODULE 2: Manual Signal Forgery, Pinning & Terminal Override Desk
test('ADMIN GOD-MODE: Module 2 (Signal Pinning & Forgery Desk) returns pinned signals catalog', async () => {
  const res = await fetch(`${baseUrl}/api/admin/signals/pinned`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.pinned, 'Must return pinned structure');
  assert.ok(Array.isArray(data.pinned.egx?.week) || Array.isArray(data.pinned.egx?.day), 'Must have EGX pinned signals array');
});

// MODULE 3: Market Microstructure, Session Guard & Shadow FX Radar
test('ADMIN GOD-MODE: Module 3 (Microstructure, Session Guard & Shadow FX) tracks EGX market phases', async () => {
  const res = await fetch(`${baseUrl}/api/admin/microstructure/status`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.autoPhase, 'Must identify active auto phase');
  assert.ok(data.sessionGuard, 'Must return session guard configuration');
  assert.ok(data.impliedShadowFx > 0, 'Must calculate implied London GDR shadow FX');
  assert.ok(Array.isArray(data.avalancheRisks), 'Must return vulnerable avalanche equities');
});

// MODULE 4: Raw Database Studio & 27-JSON Vault IDE
test('ADMIN GOD-MODE: Module 4 (Database Studio & 27-JSON Vault IDE) tails journal and diffs vaults', async () => {
  const tailRes = await fetch(`${baseUrl}/api/journal/tail?limit=5`);
  assert.equal(tailRes.status, 200);
  const tailData = await tailRes.json();
  assert.ok(tailData.records !== undefined || tailData.lines !== undefined, 'Must return journal records');

  const diffRes = await fetch(`${baseUrl}/api/vaults/diff/egx_catalysts`);
  assert.equal(diffRes.status, 200);
  const diffData = await diffRes.json();
  assert.ok(diffData.ok || diffData.message !== undefined, 'Must return vault diff status');
});

// MODULE 5: Deep CRM, Ghost User Impersonation & Session Hijack
test('ADMIN GOD-MODE: Module 5 (Deep CRM & Ghost User Impersonation) monitors active sessions', async () => {
  const res = await fetch(`${baseUrl}/api/admin/users/sessions`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.activeCount !== undefined, 'Must report session count');
  assert.ok(Array.isArray(data.sessions), 'Must return sessions array');
});

// MODULE 6: Hardware, Linux ARM64 & Daemon Process Controller
test('ADMIN GOD-MODE: Module 6 (Hardware, Linux ARM64 & Daemon Controller) returns system stats', async () => {
  const res = await fetch(`${baseUrl}/api/system/stats/detailed`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.platform, 'Must report OS platform');
  assert.ok(data.memory, 'Must report memory stats');
  assert.ok(Array.isArray(data.coreLoads), 'Must report core loads');
});

// MODULE 7: Multi-Market Roster, Feed Doctor & OHLCV Candle Surgeon
test('ADMIN GOD-MODE: Module 7 (Multi-Market Roster & Feed Doctor) reports multi-market feed health', async () => {
  const res = await fetch(`${baseUrl}/api/admin/feed/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.totalTracked > 0, 'Must report total tracked equities');
  assert.ok(data.egx.count >= 200, 'Must cover 200+ EGX equities');
  assert.ok(data.uae.count > 0, 'Must cover UAE equities');
  assert.ok(data.us.count > 0, 'Must cover US equities');
});

// MODULE 8: Thndr Broker Bridge & Portfolio Execution Blotter
test('ADMIN GOD-MODE: Module 8 (Broker Bridge & Execution Blotter) returns portfolio execution blotter', async () => {
  const res = await fetch(`${baseUrl}/api/admin/broker/blotter`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(Array.isArray(data.openHoldings), 'Must return open holdings');
  assert.ok(Array.isArray(data.closedTrades), 'Must return closed trades');
});

// MODULE 9: Omnichannel Support Desk, WhatsApp Bot & Story Studio
test('ADMIN GOD-MODE: Module 9 (Omnichannel Support Desk & Bot Studio) reads autoreply rules', async () => {
  const res = await fetch(`${baseUrl}/api/admin/comms/autoreply`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.rules !== undefined, 'Must return autoreply rules');
});

// MODULE 10: Treasury, Double-Entry Ledger & Unit Economics
test('ADMIN GOD-MODE: Module 10 (Treasury, Double-Entry Ledger & Unit Economics) calculates runway', async () => {
  const res = await fetch(`${baseUrl}/api/admin/treasury/summary`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.mrrEgp > 0, 'Must report MRR');
  assert.ok(data.runwayMonths > 0, 'Must report runway');
});

// MODULE 11: Public CMS, Dynamic Pricing, SEO & Funnel Analytics
test('ADMIN GOD-MODE: Module 11 (Public CMS, Dynamic Pricing & Discovery) returns pricing & llms.txt', async () => {
  const res = await fetch(`${baseUrl}/api/admin/cms/pricing`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);

  const discRes = await fetch(`${baseUrl}/api/admin/cms/discovery-files?file=llms.txt`);
  assert.equal(discRes.status, 200);
  const discData = await discRes.json();
  assert.equal(discData.ok, true);
  assert.equal(discData.file, 'llms.txt');
});

// MODULE 12: Security Firewall, API Gateway & Immutable Audit Trail
test('ADMIN GOD-MODE: Module 12 (Security Firewall, Audit Log & Rollback) maintains audit trail', async () => {
  const res = await fetch(`${baseUrl}/api/admin/security/audit-log`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(Array.isArray(data.logs), 'Must return audit logs array');
});
