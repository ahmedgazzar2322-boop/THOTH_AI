'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const userHoldingsEngine = require('../user_holdings_engine');
const growthEngine = require('../growth_engine');

test('WhatsApp Holdings Engine: Phone Normalization', () => {
  assert.equal(userHoldingsEngine.cleanPhone('01100093333'), '201100093333');
  assert.equal(userHoldingsEngine.cleanPhone('+20 10 1234 5678'), '201012345678');
  assert.equal(userHoldingsEngine.cleanPhone('00201200000000'), '201200000000');
  assert.equal(userHoldingsEngine.cleanPhone('201500000000'), '201500000000');
  assert.equal(userHoldingsEngine.cleanPhone(''), '');
});

test('WhatsApp Holdings Engine: Track User Holding ("I Bought This")', async () => {
  const testUserId = `test_user_${Date.now()}`;
  const res = await userHoldingsEngine.trackUserHolding({
    userId: testUserId,
    username: 'test_trader',
    displayName: 'Test Trader',
    phone: '01099887766',
    symbol: 'SWDY',
    entryPrice: 80.0,
    targetPrice: 94.4,
    stopLossPrice: 76.0,
    horizon: '1W',
    shares: 100
  });

  assert.equal(res.ok, true);
  assert.ok(res.holding);
  assert.equal(res.holding.symbol, 'SWDY');
  assert.equal(res.holding.entryPrice, 80.0);
  assert.equal(res.holding.targetPrice, 94.4);
  assert.equal(res.holding.stopLossPrice, 76.0);
  assert.equal(res.holding.status, 'HOLDING');
  assert.equal(res.holding.phone, '201099887766');

  // Verify retrieval
  const holdings = userHoldingsEngine.getUserHoldings(testUserId);
  assert.ok(holdings.length >= 1);
  const found = holdings.find(h => h.symbol === 'SWDY');
  assert.ok(found);

  // Clean up
  userHoldingsEngine.untrackUserHolding(testUserId, 'SWDY');
  const updatedHoldings = userHoldingsEngine.getUserHoldings(testUserId);
  assert.equal(updatedHoldings.some(h => h.symbol === 'SWDY'), false);
});

test('WhatsApp Holdings Engine: Live Check and Sell Alert Trigger (Take Profit & Stop Loss)', async () => {
  const testUserId = `test_user_tp_${Date.now()}`;
  
  // Track position
  await userHoldingsEngine.trackUserHolding({
    userId: testUserId,
    phone: '01122334455',
    symbol: 'COMI',
    entryPrice: 100.0,
    targetPrice: 115.0,
    stopLossPrice: 95.0
  });

  // Test 1: Price below target, above stop -> No sell alert
  const neutralQuotes = new Map();
  neutralQuotes.set('COMI', { price: 105.0 });
  const neutralCheck = await userHoldingsEngine.checkHoldingsAndAlert(neutralQuotes);
  assert.equal(neutralCheck.alertsSent, 0);

  // Test 2: Price reaches or exceeds target TP (115.0) -> Triggers Sell Alert
  const tpQuotes = new Map();
  tpQuotes.set('COMI', { price: 116.0 });
  const tpCheck = await userHoldingsEngine.checkHoldingsAndAlert(tpQuotes);
  assert.ok(tpCheck.checkedCount >= 1);

  // Verify holding status updated to SELL_NOTIFIED
  const userHoldings = userHoldingsEngine.getUserHoldings(testUserId);
  // Status is now SELL_NOTIFIED
  const allHoldings = JSON.parse(fs.readFileSync(userHoldingsEngine.HOLDINGS_FILE, 'utf8'));
  const targetH = allHoldings.find(h => h.userId === testUserId && h.symbol === 'COMI');
  assert.ok(targetH);
  assert.equal(targetH.status, 'SELL_NOTIFIED');
  assert.equal(targetH.alertCondition, 'TARGET_REACHED');

  // Clean up
  userHoldingsEngine.untrackUserHolding(testUserId, 'COMI');
});

test('Growth Engine: Broadcast Recipients Preparation & Audience Segments', () => {
  // Test 'all' segment
  const allRecipients = growthEngine.prepareBroadcastRecipients('all');
  assert.ok(Array.isArray(allRecipients));

  // Test 'custom' segment with arbitrary phone numbers
  const customList = '01011112222, 01133334444\n01255556666';
  const customRecipients = growthEngine.prepareBroadcastRecipients('custom', { customPhones: customList });
  assert.equal(customRecipients.length, 3);
  assert.equal(customRecipients[0].phone, '201011112222');
  assert.equal(customRecipients[1].phone, '201133334444');
  assert.equal(customRecipients[2].phone, '201255556666');

  // Test 'unpaid_30m' segment
  const unpaidRecipients = growthEngine.prepareBroadcastRecipients('unpaid_30m');
  assert.ok(Array.isArray(unpaidRecipients));
});

test('Growth Engine: 30-Minute Abandoned Signup / Lead Nurturing Execution', async () => {
  assert.equal(typeof growthEngine.processUnpaidLeadNurturing, 'function');
  const result = await growthEngine.processUnpaidLeadNurturing();
  assert.equal(result.ok, true);
  assert.ok(typeof result.nurturedCount === 'number');
});

test('Growth Engine: Broadcast Start, Live Status, and Stop Control', async () => {
  assert.equal(typeof growthEngine.startBroadcast, 'function');
  assert.equal(typeof growthEngine.stopBroadcast, 'function');
  assert.equal(typeof growthEngine.getBroadcastStatus, 'function');

  const statusInitial = growthEngine.getBroadcastStatus();
  assert.equal(statusInitial.ok, true);

  // Test validation on empty message
  const emptyRes = await growthEngine.startBroadcast({
    segment: 'custom',
    customPhones: '01012345678',
    messageTemplate: ''
  });
  assert.equal(emptyRes.ok, false);
});

test('Broadcast Hub & Terminal UI: Console Silencing and Zero Native Alert Compliance', () => {
  const broadcastHtml = fs.readFileSync(path.join(__dirname, '..', 'protected', 'broadcast.html'), 'utf8');
  const sabeqHtml = fs.readFileSync(path.join(__dirname, '..', 'protected', 'sabeq.html'), 'utf8');

  // Must silence developer console
  assert.match(broadcastHtml, /window\.console\.log\s*=\s*noop/);
  assert.match(sabeqHtml, /window\.console\.log\s*=\s*noop/);

  // Zero native alert(), prompt(), confirm() in broadcast.html
  assert.doesNotMatch(broadcastHtml, /\balert\s*\(/);
  assert.doesNotMatch(broadcastHtml, /\bprompt\s*\(/);
  assert.doesNotMatch(broadcastHtml, /\bconfirm\s*\(/);

  // Zero native alert(), prompt() in sabeq.html
  assert.doesNotMatch(sabeqHtml, /\balert\s*\(/);
  assert.doesNotMatch(sabeqHtml, /\bprompt\s*\(/);

  // Must have phone prompt modal in sabeq.html
  assert.match(sabeqHtml, /id="sabeqPhonePromptModal"/);
  assert.match(sabeqHtml, /syncUserHoldingsFromBackend/);

  // Broadcast page must have WhatsApp broadcast elements
  assert.match(broadcastHtml, /id="waMessageText"/);
  assert.match(broadcastHtml, /id="waBubbleContent"/);
  assert.match(broadcastHtml, /id="btnSubmitWaBroadcast"/);
  assert.match(broadcastHtml, /id="btnStopWaBroadcast"/);
});

test('Server Configuration: Broadcast & Holdings Routes Registered', () => {
  const serverCode = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');

  // Holdings endpoints
  assert.match(serverCode, /\/api\/sabeq\/holdings\/track/);
  assert.match(serverCode, /\/api\/sabeq\/holdings\/my/);
  assert.match(serverCode, /\/api\/sabeq\/holdings\/untrack/);

  // Growth Broadcast endpoints
  assert.match(serverCode, /\/api\/admin\/growth\/broadcast\/preview/);
  assert.match(serverCode, /\/api\/admin\/growth\/broadcast\/send/);
  assert.match(serverCode, /\/api\/admin\/growth\/broadcast\/stop/);
  assert.match(serverCode, /\/api\/admin\/growth\/broadcast\/status/);
  assert.match(serverCode, /\/api\/admin\/growth\/nurture\/trigger/);

  // Dedicated Route Serving
  assert.match(serverCode, /app\.get\(\['\/admin\/broadcast',\s*'\/developer\/broadcast',\s*'\/broadcast'\]/);
});
