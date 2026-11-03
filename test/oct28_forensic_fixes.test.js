/**
 * ADVERSARIAL VERIFICATION SUITE: Agent 1 (The Doomsday Prosecutor)
 * Forensic Verification of Oct 28 1-Day US & EGX Fixes:
 * - Elimination of Hardcoded Clone Math (US & EGX)
 * - Elimination of Inside-ATR Stop-Outs
 * - Elimination of Watchlist/Reject Leak (0.0% Half-Kelly Mandate)
 * - Climax RVOL Pullback Entry Zones & Climax Exhaustion Veto
 * - US vs. EGX Microstructure Badge Separation
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

console.log('⚖️  RUNNING AGENT 1 (THE DOOMSDAY PROSECUTOR) FORENSIC TEST SUITE...\n');

let passCount = 0;
let failCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passCount++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Error: ${err.message}`);
    failCount++;
  }
}

// -----------------------------------------------------------------------------
// TEST 1: US 1-Day Multi-Candidate Clone Elimination Test
// -----------------------------------------------------------------------------
runTest('US 1-Day: No two cards in Top 5 have identical Score, Target %, Stop %, or Kelly %', () => {
  const usa = require('../us_stock_analyzer');

  const candidates = [
    { symbol: 'AAPL', data: { close: 230.5, change: 1.8, relative_volume_10d_calc: 1.8, RSI: 58, EMA20: 226, EMA50: 220, 'Perf.W': 2.4, 'Perf.1M': 6.5, ADX: 24 } },
    { symbol: 'MSFT', data: { close: 422.0, change: 2.3, relative_volume_10d_calc: 1.5, RSI: 62, EMA20: 414, EMA50: 408, 'Perf.W': 3.1, 'Perf.1M': 7.8, ADX: 28 } },
    { symbol: 'NVDA', data: { close: 138.4, change: 3.2, relative_volume_10d_calc: 2.2, RSI: 66, EMA20: 131, EMA50: 125, 'Perf.W': 4.8, 'Perf.1M': 14.2, ADX: 35 } },
    { symbol: 'AMZN', data: { close: 188.0, change: 1.2, relative_volume_10d_calc: 1.3, RSI: 52, EMA20: 184, EMA50: 180, 'Perf.W': 1.5, 'Perf.1M': 4.2, ADX: 20 } },
    { symbol: 'META', data: { close: 575.0, change: 2.9, relative_volume_10d_calc: 1.9, RSI: 64, EMA20: 560, EMA50: 545, 'Perf.W': 3.8, 'Perf.1M': 11.5, ADX: 31 } }
  ];

  const cards = candidates.map((cand, idx) => usa.buildHorizonCard(cand, 'day', idx + 1));

  const scores = new Set(cards.map(c => c.score));
  const targets = new Set(cards.map(c => c.expectedGainPct));
  const stops = new Set(cards.map(c => c.stopLossRiskPct));
  const kellys = new Set(cards.map(c => c.halfKellyAllocationPct));

  assert.strictEqual(scores.size, cards.length, `Expected 5 unique scores, got ${scores.size}: ${[...scores]}`);
  assert.strictEqual(targets.size, cards.length, `Expected 5 unique targets, got ${targets.size}: ${[...targets]}`);
  assert.strictEqual(stops.size, cards.length, `Expected 5 unique stops, got ${stops.size}: ${[...stops]}`);
  assert.strictEqual(kellys.size, cards.length, `Expected 5 unique Kelly allocations, got ${kellys.size}: ${[...kellys]}`);

  // Specifically check for legacy cloned values (96.0, 2.2, 1.4, 19.1)
  for (const c of cards) {
    assert.notStrictEqual(c.score, 96.0, `Legacy cloned score 96.0 detected on ${c.symbol}`);
    assert.notStrictEqual(c.expectedGainPct, 2.2, `Legacy cloned target 2.2% detected on ${c.symbol}`);
    assert.notStrictEqual(c.stopLossRiskPct, 1.4, `Legacy cloned stop 1.4% detected on ${c.symbol}`);
    assert.notStrictEqual(c.halfKellyAllocationPct, 19.1, `Legacy cloned Kelly 19.1% detected on ${c.symbol}`);
  }
});

// -----------------------------------------------------------------------------
// TEST 2: Stop Must NEVER Be Inside 1-Day ATR Noise (US & EGX)
// -----------------------------------------------------------------------------
runTest('1-Day Stops must be >= 1.0x Daily ATR (Never inside intraday noise)', () => {
  const usa = require('../us_stock_analyzer');

  // Test high-beta US stock (REPL)
  const highBetaCand = {
    symbol: 'REPL',
    data: {
      close: 13.05,
      price_52_week_high: 22.0,
      price_52_week_low: 6.5, // approx ATR ~0.34 (2.6%)
      change: 2.1,
      relative_volume_10d_calc: 2.4,
      RSI: 55,
      EMA20: 12.2,
      'Perf.W': 3.0,
      'Perf.1M': 10.0
    }
  };
  const replCard = usa.buildHorizonCard(highBetaCand, 'day');
  assert.ok(replCard.stopLossRiskPct >= 2.0, `REPL stop must be >= 2.0%, got ${replCard.stopLossRiskPct}%`);
  assert.ok(replCard.stopLossRiskPct >= (replCard.atr / replCard.price) * 100 * 0.95, `REPL stop placed inside ATR noise`);

  // Test EGX 1-Day setup with AJWA (ATR 5.49%) and VALU (ATR 5.27%)
  const conf = require('../confluence');
  const planValu = conf.tagHorizon({
    symbol: 'VALU',
    price: 15.20,
    atrPct: 5.27,
    atrVal: 0.80,
    rvol: 2.0,
    changePct: 2.5,
    horizonCode: '1D_DAY2_CONTINUATION'
  });

  assert.ok(planValu.stopLossPct >= 5.0, `VALU (5.27% ATR) stop must be >= 5.0%, got ${planValu.stopLossPct}%`);
  assert.ok(planValu.stopLossPct > 3.0, `VALU stop was clamped to 3.0% inside noise`);

  const planAjwa = conf.tagHorizon({
    symbol: 'AJWA',
    price: 48.50,
    atrPct: 5.49,
    atrVal: 2.66,
    rvol: 2.2,
    changePct: 3.1,
    horizonCode: '1D_DAY2_CONTINUATION'
  });

  assert.ok(planAjwa.stopLossPct >= 5.2, `AJWA (5.49% ATR) stop must be >= 5.2%, got ${planAjwa.stopLossPct}%`);
  assert.ok(planAjwa.stopLossPct > 3.0, `AJWA stop was clamped to 3.0% inside noise`);
});

// -----------------------------------------------------------------------------
// TEST 3: Strict Quarantine & 0.0% Kelly on WATCHLIST / REJECT / Low R:R
// -----------------------------------------------------------------------------
runTest('Rejected or Watchlist stocks (like HRHO) must have Half-Kelly === 0.0% and quarantine flag', () => {
  const usa = require('../us_stock_analyzer');

  // Test US stock below EMA20 (consolidation / watchlist)
  const watchlistCand = {
    symbol: 'WCHR',
    data: {
      close: 25.0,
      change: -0.5,
      relative_volume_10d_calc: 0.8,
      RSI: 42,
      EMA20: 27.5, // Price below EMA20
      'Perf.W': -2.1,
      'Perf.1M': -5.0
    }
  };
  const wlCard = usa.buildHorizonCard(watchlistCand, 'day');
  assert.strictEqual(wlCard.decision, 'OBSERVE', 'Expected OBSERVE decision');
  assert.strictEqual(wlCard.halfKellyAllocationPct, 0.0, `Kelly allocation must be 0.0% on non-EXECUTE, got ${wlCard.halfKellyAllocationPct}%`);
  assert.strictEqual(wlCard.quarantined, true, 'Card must be marked quarantined');

  // Test EGX 1-Day makeCard logic for rejected HRHO
  const server = require('../server');
  // Build a test candle for HRHO with 0.4x RVOL and 0.5:1 RR
  const testItem = {
    symbol: 'HRHO',
    price: 21.50,
    rvol: 0.4,
    masterScore: 54.0,
    decision: 'REJECT',
    disqualificationReasons: ['Confluence Engine REJECT: Liquidity Deficit (0.4x RVOL) & Insufficient 0.5:1 Risk:Reward'],
    dailyAtrPct: 3.8
  };

  const top5 = server.buildTop5Day([testItem]);
  const hrhoCard = top5.find(c => c.symbol === 'HRHO');
  if (hrhoCard) {
    assert.strictEqual(hrhoCard.decision, 'WATCHLIST', 'HRHO must be WATCHLIST, not EXECUTE');
    assert.strictEqual(hrhoCard.halfKellyAllocationPct, 0.0, `HRHO Half-Kelly must be 0.0%, got ${hrhoCard.halfKellyAllocationPct}%`);
    assert.strictEqual(hrhoCard.quarantined, true, 'HRHO must be marked quarantined');
    assert.ok(hrhoCard.breakoutTriggerPrice > hrhoCard.price, 'HRHO must specify a valid breakout trigger price');
  }
});

// -----------------------------------------------------------------------------
// TEST 4: Climax RVOL Anti-Chasing: Limit Pullback Entry Zone Calculation
// -----------------------------------------------------------------------------
runTest('Climax RVOL spikes (>2.5x) or ATR surges (>1.5x) must compute Limit Pullback Entry Zone', () => {
  const usa = require('../us_stock_analyzer');

  // Stock that surged with 4.0x RVOL (FSUN archetype)
  const fsunCand = {
    symbol: 'FSUN',
    data: {
      close: 14.50,
      change: 6.8,
      relative_volume_10d_calc: 4.0,
      RSI: 76,
      EMA20: 12.0,
      'Perf.W': 14.5,
      'Perf.1M': 32.0
    }
  };

  const fsunCard = usa.buildHorizonCard(fsunCand, 'day');
  assert.ok(fsunCard.entryZone, 'Entry zone must be present');
  assert.strictEqual(fsunCard.entryZone.type, 'LIMIT_PULLBACK_BAND', 'Entry zone type must be LIMIT_PULLBACK_BAND');
  assert.ok(fsunCard.entryZone.optimalEntry < fsunCard.price, `Optimal limit entry ($${fsunCard.entryZone.optimalEntry}) must be lower than last close ($${fsunCard.price})`);
  assert.ok(fsunCard.entryZone.low < fsunCard.entryZone.high, 'Pullback low must be less than pullback high');
  assert.strictEqual(fsunCard.decision, 'OBSERVE', 'Climax exhaustion spike must be vetoed to OBSERVE');
  assert.strictEqual(fsunCard.halfKellyAllocationPct, 0.0, 'Climax exhaustion must have 0.0% Kelly');
});

// -----------------------------------------------------------------------------
// TEST 5: US Microstructure & Settlement Badge Separation
// -----------------------------------------------------------------------------
runTest('US cards must have NYSE/NASDAQ T+1 badge and NEVER Egyptian List A (T+0)', () => {
  const usa = require('../us_stock_analyzer');

  const cand = {
    symbol: 'NVDA',
    data: {
      close: 135.0,
      change: 2.1,
      relative_volume_10d_calc: 1.8,
      RSI: 60,
      EMA20: 130,
      EMA50: 125,
      'Perf.W': 3.5,
      'Perf.1M': 12.0
    }
  };

  const card = usa.buildHorizonCard(cand, 'day');
  assert.strictEqual(card.settlement.sameDayEligible, false, 'US settlement sameDayEligible must be false');
  assert.strictEqual(card.settlement.label, 'NYSE/NASDAQ (T+1)', 'Label must be NYSE/NASDAQ (T+1)');
  assert.ok(card.fundamentalBadges.includes('NYSE/NASDAQ T+1'), 'fundamentalBadges must include NYSE/NASDAQ T+1');
  assert.ok(!card.fundamentalBadges.some(b => b.includes('List A') || b.includes('T+0')), 'US cards must not have List A (T+0) badges');
});

// -----------------------------------------------------------------------------
// TEST 6: False Positive Memory Integrity
// -----------------------------------------------------------------------------
runTest('False positive memory must catalog all 10 Oct 28 losing picks', () => {
  const fpFile = path.join(__dirname, '..', 'data', 'false_positive_memory.json');
  assert.ok(fs.existsSync(fpFile), 'false_positive_memory.json must exist');
  const fpData = JSON.parse(fs.readFileSync(fpFile, 'utf8'));

  const oct28Symbols = ['FSUN', 'GSAT', 'PFG', 'REPL', 'OSW', 'VALU', 'AJWA', 'ETRS', 'FAIT', 'HRHO'];
  const indexed = new Set(fpData.fingerprints.map(f => f.symbol));

  for (const sym of oct28Symbols) {
    assert.ok(indexed.has(sym), `Missing Oct 28 losing pick: ${sym} in false_positive_memory.json`);
  }
});

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------
console.log(`\n=================================================`);
console.log(`AGENT 1 AUDIT RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
console.log(`=================================================`);

if (failCount > 0) {
  console.error(`\n❌ BUILD VETO TRIGGERED: ${failCount} forensic checks failed!`);
  process.exit(1);
} else {
  console.log(`\n✅ ALL FORENSIC CHECKS CLEARED 100%! Ready for production deploy.`);
  process.exit(0);
}
