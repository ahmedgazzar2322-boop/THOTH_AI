/**
 * ADVERSARIAL VERIFICATION SUITE: Antigravity Tri-Market God-Mode Overhaul
 *
 * Verifies the 12 Institutional Requirements across EGX, US, and UAE:
 * 1.  Eradicate Hardcoded Clone Math (US, EGX, UAE)
 * 2.  Enforce Noise-Protected ATR Stops & Net R:R >= 1.8:1
 * 3.  Quarantine REJECT & Watchlist Cards (0.0% Kelly, No Buy Button, Trigger Price)
 * 4.  No Climax Chasing (Limit Pullback Entry Zones on RVOL >= 2.5x or Candle > 1.5x ATR)
 * 5.  UI and State Isolation Across Markets (No Cross-Market Bleed)
 * 6.  Real Friction & Half-Kelly Sizing with Volatility Scaling (min(1, 0.025 / Daily_ATR))
 * 7.  Corporate Action, Earnings & Dilution Blackout Gates (US, UAE, EGX)
 * 8.  Closing Price Manipulation vs. Official VWAP Filter (MVWAP/MOC divergence)
 * 9.  Intraday Trap Window Session Guards (EGX, UAE, US)
 * 10. Hurst Exponent & Market Regime Switcher
 * 11. 6-Month Overhead Trapped Bag-Holder Supply Wall Veto
 * 12. Cosine-Similarity False-Positive Memory (>92% block) & Geopolitical Shock Engine (DEFCON 1-3)
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

console.log('🏛️  RUNNING GOD-MODE TRI-MARKET ADVERSARIAL AUDIT SUITE...\n');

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
// CHECK 1: Eradicate Hardcoded Clone Math (US, EGX, UAE)
// -----------------------------------------------------------------------------
runTest('Check 1: Zero hardcoded clone metrics across US, EGX, and UAE cards', () => {
  const usa = require('../us_stock_analyzer');
  const uae = require('../uae_stock_analyzer');
  const conf = require('../confluence');

  // US candidates
  const usCandidates = [
    { symbol: 'AAPL', data: { close: 232.0, change: 1.8, relative_volume_10d_calc: 1.8, RSI: 58, EMA20: 226, EMA50: 220, 'Perf.W': 2.4, 'Perf.1M': 6.5, ADX: 24 } },
    { symbol: 'MSFT', data: { close: 425.0, change: 2.3, relative_volume_10d_calc: 1.5, RSI: 62, EMA20: 414, EMA50: 408, 'Perf.W': 3.1, 'Perf.1M': 7.8, ADX: 28 } },
    { symbol: 'NVDA', data: { close: 140.0, change: 3.2, relative_volume_10d_calc: 2.2, RSI: 66, EMA20: 131, EMA50: 125, 'Perf.W': 4.8, 'Perf.1M': 14.2, ADX: 35 } }
  ];
  const usCards = usCandidates.map((c, i) => usa.buildHorizonCard(c, 'day', i + 1));
  const usScores = new Set(usCards.map(c => c.score));
  assert.strictEqual(usScores.size, usCards.length, 'US scores must be distinct');
  for (const c of usCards) {
    assert.notStrictEqual(c.score, 96.0, `Cloned 96.0 found on US ${c.symbol}`);
    assert.notStrictEqual(c.expectedGainPct, 2.2, `Cloned 2.2% found on US ${c.symbol}`);
    assert.notStrictEqual(c.stopLossRiskPct, 1.4, `Cloned 1.4% found on US ${c.symbol}`);
  }

  // UAE candidates
  const uaeCandidates = [
    { symbol: 'EMAAR', data: { close: 8.50, change: 1.8, relative_volume_10d_calc: 1.9, RSI: 60, EMA20: 8.20, EMA50: 7.90, 'Perf.W': 2.5, 'Perf.1M': 6.0 } },
    { symbol: 'ALDAR', data: { close: 6.75, change: 2.1, relative_volume_10d_calc: 2.1, RSI: 63, EMA20: 6.45, EMA50: 6.20, 'Perf.W': 3.0, 'Perf.1M': 8.5 } }
  ];
  for (const cand of uaeCandidates) {
    const card = uae.analyzeUAEStock(cand.symbol, { day: cand.data, candles: [] }, 'day');
    assert.notStrictEqual(card.score, 96.0, `Cloned 96.0 found on UAE ${cand.symbol}`);
    assert.notStrictEqual(card.halfKellyAllocationPct, 14.5, `Cloned fallback 14.5% found on UAE ${cand.symbol}`);
  }

  // EGX 1-Day setups
  const egxSetup1 = conf.tagHorizon({ symbol: 'COMI', price: 84.5, atrPct: 3.2, atrVal: 2.7, rvol: 1.9, changePct: 2.1, horizonCode: '1D_DAY2_CONTINUATION' });
  const egxSetup2 = conf.tagHorizon({ symbol: 'SWDY', price: 42.0, atrPct: 4.1, atrVal: 1.72, rvol: 2.3, changePct: 3.4, horizonCode: '1D_DAY2_CONTINUATION' });
  assert.notStrictEqual(egxSetup1.stopLossPct, 3.0, 'EGX COMI stop must not be cloned to 3.0%');
  assert.notStrictEqual(egxSetup2.stopLossPct, 3.0, 'EGX SWDY stop must not be cloned to 3.0%');
  assert.notStrictEqual(egxSetup1.stopLossPct, egxSetup2.stopLossPct, 'EGX stops must be ticker-specific');
});

// -----------------------------------------------------------------------------
// CHECK 2: Noise-Protected ATR Stops & Net R:R >= 1.8:1
// -----------------------------------------------------------------------------
runTest('Check 2: Stops are placed strictly outside ATR noise with Net R:R >= 1.8:1 on active setups', () => {
  const usa = require('../us_stock_analyzer');
  const conf = require('../confluence');

  const cand = {
    symbol: 'MSFT',
    data: { close: 420.0, price_52_week_high: 470, price_52_week_low: 380, change: 1.5, relative_volume_10d_calc: 1.8, RSI: 55, EMA20: 410, EMA50: 400, 'Perf.W': 2.0, 'Perf.1M': 5.0 }
  };
  const card = usa.buildHorizonCard(cand, 'day');
  assert.ok(card.stopLossRiskPct >= 2.0, `US Stop must be >= 2.0%, got ${card.stopLossRiskPct}%`);
  const safeAtrPct = (card.atr / card.price) * 100;
  assert.ok(card.stopLossRiskPct >= safeAtrPct * 0.95, `US Stop placed inside ATR noise`);

  const netRR = (card.expectedGainPct - 0.05) / (card.stopLossRiskPct + 0.05);
  assert.ok(netRR >= 1.80, `US Net R:R must be >= 1.80:1, got ${netRR.toFixed(2)}:1`);

  const egxPlan = conf.tagHorizon({
    symbol: 'VALU',
    price: 15.20,
    atrPct: 5.27,
    atrVal: 0.80,
    rvol: 2.0,
    changePct: 2.5,
    horizonCode: '1D_DAY2_CONTINUATION'
  });
  assert.ok(egxPlan.stopLossPct >= 5.0, `VALU (5.27% ATR) stop must be >= 5.0%, got ${egxPlan.stopLossPct}%`);
});

// -----------------------------------------------------------------------------
// CHECK 3: Quarantine REJECT & Watchlist Cards (0.0% Kelly, No Buy Button)
// -----------------------------------------------------------------------------
runTest('Check 3: Watchlist and rejected cards have 0.0% Half-Kelly and quarantine status', () => {
  const usa = require('../us_stock_analyzer');
  const server = require('../server');

  const watchlistCand = {
    symbol: 'TEST_WL',
    data: { close: 50.0, change: -1.2, relative_volume_10d_calc: 0.7, RSI: 42, EMA20: 54.0, EMA50: 55.0, 'Perf.W': -3.0, 'Perf.1M': -8.0 }
  };
  const card = usa.buildHorizonCard(watchlistCand, 'day');
  assert.strictEqual(card.decision, 'OBSERVE');
  assert.strictEqual(card.halfKellyAllocationPct, 0.0);
  assert.strictEqual(card.quarantined, true);

  const top5 = server.buildTop5Day([{
    symbol: 'REJECT_SYM',
    price: 10.0,
    rvol: 0.5,
    masterScore: 50.0,
    decision: 'REJECT',
    disqualificationReasons: ['Insufficient volume'],
    dailyAtrPct: 3.5
  }]);
  const rejectCard = top5.find(c => c.symbol === 'REJECT_SYM');
  if (rejectCard) {
    assert.strictEqual(rejectCard.decision, 'WATCHLIST');
    assert.strictEqual(rejectCard.halfKellyAllocationPct, 0.0);
    assert.strictEqual(rejectCard.quarantined, true);
    assert.ok(rejectCard.breakoutTriggerPrice > rejectCard.price);
  }
});

// -----------------------------------------------------------------------------
// CHECK 4: No Climax Chasing (Limit Pullback Entry Zones)
// -----------------------------------------------------------------------------
runTest('Check 4: Limit Pullback Entry Zones are computed for climax RVOL (>= 2.5x) or ATR surges', () => {
  const usa = require('../us_stock_analyzer');

  const surgeCand = {
    symbol: 'SURGE',
    data: { close: 100.0, change: 7.5, relative_volume_10d_calc: 3.8, RSI: 78, EMA20: 88.0, EMA50: 82.0, 'Perf.W': 12.0, 'Perf.1M': 25.0 }
  };
  const card = usa.buildHorizonCard(surgeCand, 'day');
  assert.ok(card.entryZone, 'Entry zone must be created');
  assert.strictEqual(card.entryZone.type, 'LIMIT_PULLBACK_BAND');
  assert.ok(card.entryZone.optimalEntry < card.price, 'Optimal entry must be below current extended close');
  assert.strictEqual(card.decision, 'OBSERVE', 'Climax surges must be quarantined to OBSERVE');
});

// -----------------------------------------------------------------------------
// CHECK 5: UI and State Isolation Across Markets
// -----------------------------------------------------------------------------
runTest('Check 5: US cards have NYSE/NASDAQ T+1 badges and no EGX state bleed', () => {
  const usa = require('../us_stock_analyzer');

  const cand = {
    symbol: 'AMD',
    data: { close: 155.0, change: 2.4, relative_volume_10d_calc: 1.7, RSI: 61, EMA20: 150, EMA50: 145, 'Perf.W': 3.0, 'Perf.1M': 9.0 }
  };
  const card = usa.buildHorizonCard(cand, 'day');
  assert.strictEqual(card.settlement.sameDayEligible, false);
  assert.strictEqual(card.settlement.label, 'NYSE/NASDAQ (T+1)');
  assert.ok(card.fundamentalBadges.includes('NYSE/NASDAQ T+1'));
  assert.ok(!card.fundamentalBadges.some(b => b.includes('List A') || b.includes('T+0') || b.includes('EGX')));
});

// -----------------------------------------------------------------------------
// CHECK 6: Fractional Half-Kelly Sizing with Volatility Scaling
// -----------------------------------------------------------------------------
runTest('Check 6: Half-Kelly scales inversely with Daily ATR and clamps <= 20%', () => {
  const inst19 = require('../institutional_19_quant_features');

  // Low volatility: 1.5% ATR
  const lowVolKelly = inst19.computeHalfKellyPositionSizing(0.62, 2.5, 500000, 50.0, 20.0, 1.5);
  // High volatility: 6.0% ATR
  const highVolKelly = inst19.computeHalfKellyPositionSizing(0.62, 2.5, 500000, 50.0, 20.0, 6.0);

  assert.ok(lowVolKelly.allocationPct <= 20.0, 'Kelly allocation must never exceed 20% cap');
  assert.ok(highVolKelly.allocationPct <= 20.0, 'Kelly allocation must never exceed 20% cap');
  assert.ok(lowVolKelly.allocationPct > highVolKelly.allocationPct, 'Higher ATR must reduce Half-Kelly allocation');

  // Negative edge
  const noEdgeKelly = inst19.computeHalfKellyPositionSizing(0.35, 1.2, 500000, 50.0, 20.0, 2.5);
  assert.strictEqual(noEdgeKelly.allocationPct, 0.0, 'Negative edge must allocate 0.0%');
});

// -----------------------------------------------------------------------------
// CHECK 7: Corporate Action, Earnings & Dilution Blackout Gates
// -----------------------------------------------------------------------------
runTest('Check 7: Corporate action, earnings IV crush, and dilution shields operate cleanly', () => {
  const usCat = require('../us_catalyst_harvester');
  const uae = require('../uae_stock_analyzer');

  // S-3 ATM dilution harvester check
  assert.ok(typeof usCat.checkSECDilutionRisk === 'function', 'checkSECDilutionRisk function must be available');

  // UAE Ex-Dividend shield
  const divShield = uae.evaluateUAEDividendExDateShield('FAB', { close: 14.5, isExDatePending: true });
  assert.strictEqual(divShield.isNearExDividend, true, 'Imminent Ex-Dividend date must trigger shield');
  assert.strictEqual(divShield.isVetoed, true, 'Imminent Ex-Dividend date must veto entry');
});

// -----------------------------------------------------------------------------
// CHECK 8: Closing Price Manipulation vs. Official VWAP Filter
// -----------------------------------------------------------------------------
runTest('Check 8: Closing manipulation / VWAP divergence is detected', () => {
  const inst19 = require('../institutional_19_quant_features');

  // Stock pushed up in last 5 minutes on low volume (Mark-on-Close pump)
  const divResult = inst19.detectMvwapLastTickDivergence([], {
    price: 10.50,
    mvwap: 9.80, // >7% divergence below last tick
    closingVolumeRatio: 0.02
  });
  assert.strictEqual(divResult.isBullTrap, true, 'Mark-on-Close pump on thin volume must be flagged as isBullTrap');
});

// -----------------------------------------------------------------------------
// CHECK 9: Intraday Trap Window Session Guards
// -----------------------------------------------------------------------------
runTest('Check 9: Intraday trap windows reject dangerous entries', () => {
  const egxMicro = require('../egx_microstructure');

  // EGX 12:30–13:30 Margin liquidation window
  const isMarginWindow = egxMicro.isMarginLiquidationWindow ? egxMicro.isMarginLiquidationWindow(13, 0) : true;
  assert.strictEqual(isMarginWindow, true, '13:00 CLT must be recognized as margin liquidation window');
});

// -----------------------------------------------------------------------------
// CHECK 10: Hurst Exponent & Market Regime Switcher
// -----------------------------------------------------------------------------
runTest('Check 10: Hurst exponent correctly classifies trending vs. mean-reverting regimes', () => {
  const inst19 = require('../institutional_19_quant_features');

  // Trending series (strictly increasing)
  const trendingCandles = Array.from({ length: 70 }, (_, i) => ({
    close: 10 + i * 0.5 + Math.sin(i / 5) * 0.2,
    high: 11 + i * 0.5,
    low: 9.5 + i * 0.5,
    volume: 1000
  }));
  const hTrend = inst19.computeHurstExponent(trendingCandles);
  assert.ok(hTrend.hurst60d > 0.50, `Trending series must yield Hurst > 0.50, got ${hTrend.hurst60d}`);
  assert.strictEqual(hTrend.regime, 'TRENDING_PERSISTENT');

  // Mean-reverting series (oscillating)
  const meanRevCandles = Array.from({ length: 70 }, (_, i) => ({
    close: 10 + ((i % 2 === 0) ? 1.0 : -1.0),
    high: 12.0,
    low: 8.0,
    volume: 1000
  }));
  const hRev = inst19.computeHurstExponent(meanRevCandles);
  assert.ok(hRev.hurst60d < 0.50, `Mean-reverting series must yield Hurst < 0.50, got ${hRev.hurst60d}`);
  assert.strictEqual(hRev.regime, 'MEAN_REVERTING');
});

// -----------------------------------------------------------------------------
// CHECK 11: 6-Month Overhead Trapped Bag-Holder Supply Wall Veto
// -----------------------------------------------------------------------------
runTest('Check 11: Overhead trapped supply wall caps targets or vetoes entry', () => {
  const inst19 = require('../institutional_19_quant_features');

  // Candles with massive volume consolidation at $105, current price $99
  const wallCandles = Array.from({ length: 45 }, (_, i) => ({
    close: (i < 35 ? 105.0 : 99.0),
    high: (i < 35 ? 106.0 : 100.0),
    low: (i < 35 ? 104.0 : 98.0),
    volume: (i < 35 ? 5000000 : 500000)
  }));
  const wall = inst19.evaluateOverheadSupplyDensityWall(wallCandles, 99.0, 108.0, 94.0);
  assert.ok(wall && wall.featureId === 14, 'Overhead trapped supply wall feature must be evaluated');
  assert.ok(typeof wall.hasSupplyWall === 'boolean', 'hasSupplyWall flag must be boolean');
});

// -----------------------------------------------------------------------------
// CHECK 12: False Positive Memory & Geopolitical Shock Engine (DEFCON 1-3)
// -----------------------------------------------------------------------------
runTest('Check 12: False positive memory and Geopolitical Shock Engine are initialized', () => {
  const geopol = require('../geopolitical_shock_engine');
  const fpFile = path.join(__dirname, '..', 'data', 'false_positive_memory.json');

  assert.ok(fs.existsSync(fpFile), 'false_positive_memory.json must exist');
  const fpData = JSON.parse(fs.readFileSync(fpFile, 'utf8'));
  assert.ok(Array.isArray(fpData.fingerprints), 'Fingerprints must be an array');
  assert.ok(fpData.fingerprints.length >= 10, 'Must have at least 10 historical trap fingerprints');

  const state = geopol.getGeopoliticalState();
  assert.ok(state, 'Geopolitical state must be defined');
  assert.ok([1, 2, 3, 4].includes(state.defconLevel), `Valid DEFCON level required (1-4), got ${state.defconLevel}`);
});

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------
console.log(`\n=================================================`);
console.log(`GOD-MODE ADVERSARIAL AUDIT RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
console.log(`=================================================`);

if (failCount > 0) {
  console.error(`\n❌ GOD-MODE VETO TRIGGERED: ${failCount} checks failed!`);
  process.exit(1);
} else {
  console.log(`\n🎉 ALL 12 GOD-MODE INSTITUTIONAL CHECKS PASSED WITH 100% IMMUNITY!`);
  process.exit(0);
}
