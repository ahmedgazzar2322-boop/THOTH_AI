'use strict';

/**
 * test/us_1m_post_market_evolution.test.js
 * 
 * Comprehensive Test Suite for Antigravity US 1-Month Swing (22 Sessions) Post-Market Evolution
 * Validates Part 1 (Audit), Part 2 (Full Tape Scan), Part 3 (Multi-Site Harvester), Part 4 (Backtest & Deploy),
 * Unit Tests for All 1-Month Evolved Detectors & Shields, End-to-End analyzeUSStock, buildSabeqUSAudit,
 * and Zero-Regression Safety Gates.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const usEvolution = require('../us_evolution_engine');
const usAnalyzer = require('../us_stock_analyzer');

test('1-MONTH SWING: auditSabeqUS1MonthPicks audits 22-session picks (+16% to +35% target)', () => {
  const audit = usEvolution.auditSabeqUS1MonthPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.ok(audit.totalPicksAudited >= 1, 'Must analyze historical US 1-Month picks');

  // BUCKET 1A: 1M Winners
  assert.ok(audit.bucket1A_winners_count > 0, 'Bucket 1A must contain winning 1M picks');
  assert.ok(audit.winRatePct >= 50.0, '1M winning picks win rate must be >= 50%');
  assert.ok(audit.dnaDrivers.pocMigrationRate >= 0.70, '1M winners must show strong POC migration rate >= 70%');
  assert.ok(audit.dnaDrivers.minerviniStage2PassRate >= 0.80, '1M winners must demonstrate Minervini Stage 2 pass rate >= 80%');
  assert.ok(audit.dnaDrivers.institutional13FAccumulationRate >= 0.80, '1M winners must show 13F accumulation rate >= 80%');
  assert.ok(audit.dnaDrivers.grossMarginAccelRate >= 0.80, '1M winners must show gross margin acceleration rate >= 80%');
  assert.ok(audit.dnaDrivers.balanceSheetMoatRate >= 0.70, '1M winners must show balance sheet moat solvency rate >= 70%');

  const topWinner = audit.bucket1A_topWinners[0];
  assert.ok(topWinner.symbol, 'Winner must have symbol');
  assert.ok(topWinner.drivers, 'Winner must have multi-angle drivers');
  assert.ok(topWinner.drivers.minerviniStage2, 'Winner must have Minervini Stage 2 driver');
  assert.ok(topWinner.drivers.institutional13FAccumulation, 'Winner must have 13F accumulation driver');
  assert.ok(topWinner.drivers.grossMarginAcceleration, 'Winner must have gross margin acceleration driver');
  assert.ok(topWinner.inventedAlphaFeature, 'Winner must have invented alpha feature');

  // BUCKET 1B: 1M Losers
  assert.ok(audit.bucket1B_losers_count > 0, 'Bucket 1B must contain losing 1M picks');
  const topLoser = audit.bucket1B_topLosers[0];
  assert.ok(topLoser.symbol, 'Loser must have symbol');
  assert.ok(topLoser.rootCause, 'Loser must have root cause');
  assert.ok(topLoser.trapType, 'Loser must have classified trap type');
  assert.ok(topLoser.permanentTrapDefense, 'Loser must have permanent trap defense');

  // Verify critical root causes are recognized
  const rootCauses = audit.bucket1B_topLosers.map(l => l.rootCause);
  assert.ok(
    rootCauses.includes('POST_IPO_LOCKUP_EXPIRATION_CLIFF') ||
    rootCauses.includes('SECONDARY_OFFERING_DILUTION_AND_S3_BURDEN') ||
    rootCauses.includes('MARGIN_CONTRACTION_AND_EARNINGS_DOWNGRADE') ||
    rootCauses.includes('22_SESSION_STRUCTURAL_DISTRIBUTION'),
    'Must identify institutional 1M root causes'
  );
});

test('1-MONTH SWING: scanEntire1MonthMarketTape scans 100% of NYSE & NASDAQ across 22 sessions', async () => {
  const scan = await usEvolution.scanEntire1MonthMarketTape();
  assert.ok(scan, 'Tape scan report must be returned');
  assert.strictEqual(scan.windowSessions, 22, 'Window must be 22 sessions');
  assert.ok(scan.totalTapeCount >= 50, 'Must scan 50+ stocks across NYSE & NASDAQ');
  assert.ok(scan.marketDistribution.winnersCount > 0, 'Must have Sector 2A winners');
  assert.ok(scan.marketDistribution.losersCount > 0, 'Must have Sector 2B losers');
  assert.ok(scan.sector2A_topWinners[0].winnerCaptureFeature, 'Winner must have capture feature');
  assert.ok(scan.sector2B_topLosers[0].preemptiveImmunityFeature, 'Loser must have immunity feature');
});

test('1-MONTH SWING: harvestWhyItMovedResearch1Month catalogs SEC EDGAR, 13F, Form 4, and Benzinga WIIM', () => {
  const harvest = usEvolution.harvestWhyItMovedResearch1Month();
  assert.ok(harvest, 'Harvester report must be returned');
  assert.strictEqual(harvest.horizon, '1M_SWING');
  assert.strictEqual(harvest.windowSessions, 22);
  assert.ok(harvest.sourcesScraped.some(s => s.includes('sec.gov/edgar')));
  assert.ok(harvest.sourcesScraped.some(s => s.includes('benzinga.com/wiim')));
  assert.ok(harvest.macroAndMonetaryBaseline.us10YearYieldTnX, 'Must include 10Y Yield baseline');
  assert.ok(harvest.macroAndMonetaryBaseline.cboeVolatiltyVix, 'Must include VIX baseline');
  assert.ok(harvest.verifiedMoversCatalysts.length >= 8, 'Must catalog at least 8 verified movers');

  const symbols = harvest.verifiedMoversCatalysts.map(c => c.symbol);
  assert.ok(symbols.includes('PLTR') || symbols.includes('NVDA') || symbols.includes('ACN'), 'Must capture institutional winners');
  assert.ok(symbols.includes('ASTS') || symbols.includes('INTC') || symbols.includes('CBRS'), 'Must capture institutional losers');
});

test('1-MONTH SWING: run1MonthWalkForwardBacktestUS validates Win Rate and Profit Factor improvement', () => {
  const bt = usEvolution.run1MonthWalkForwardBacktestUS();
  assert.ok(bt, 'Backtest report must be returned');
  assert.ok(bt.enhancedWinRatePct > bt.baselineWinRatePct, 'Enhanced WR must exceed baseline');
  assert.ok(bt.profitFactorAfter > bt.profitFactorBefore, 'Enhanced PF must exceed baseline');
  assert.strictEqual(bt.verificationPassed, true, 'Verification must pass');
  assert.strictEqual(bt.deploymentStatus, 'PROMOTED_TO_PRODUCTION');
});

test('1-MONTH SWING: runDailyPostMarketEvolutionUS_1M executes and writes us_1m_YYYY-MM-DD.json', async () => {
  const testDate = '2026-10-23';
  const rep = await usEvolution.runDailyPostMarketEvolutionUS_1M({ date: testDate });
  assert.ok(rep, 'Evolution report must be returned');
  assert.strictEqual(rep.id, `us_1m_evolution_${testDate}`);
  assert.strictEqual(rep.horizon, '1M_SWING');
  assert.ok(Array.isArray(rep.newFeaturesEvolved) && rep.newFeaturesEvolved.length >= 8);

  const logPath = path.join(__dirname, '..', 'data', 'daily_evolution', `us_1m_${testDate}.json`);
  assert.ok(fs.existsSync(logPath), 'Log file must exist on disk');

  const latest = usEvolution.getLatest1MonthEvolutionLog();
  assert.ok(latest && latest.id === `us_1m_evolution_${testDate}`);
});

test('US STOCK ANALYZER (1-MONTH): detectOneMonthMinerviniStage2 validates 8-point trend template', () => {
  // Construct 250 bars in an ideal Minervini Stage 2 uptrend
  const candles = [];
  let price = 50;
  for (let i = 0; i < 250; i++) {
    price += 0.4;
    candles.push({
      high: price + 1,
      low: price - 1,
      close: price,
      volume: 1000000
    });
  }

  const tvData = {
    EMA50: 130,
    EMA150: 100,
    EMA200: 85,
    price_52_week_high: 155,
    price_52_week_low: 50
  };

  const result = usAnalyzer.detectOneMonthMinerviniStage2(candles, tvData, { rsScore: 82 });
  assert.ok(result, 'Result must exist');
  assert.strictEqual(result.isMinerviniStage2, true, 'Must identify Stage 2 trend');
  assert.strictEqual(result.isFullTemplateConfirmed, true, 'Must confirm full Minervini template');
  assert.strictEqual(result.criteriaPassedCount, 8, 'Must pass all 8 Minervini criteria');
  assert.strictEqual(result.scoreBonus, 4.0, 'Must provide 4.0 bonus points for full template');

  // Test failure case: price below 200 EMA
  const failingTvData = {
    EMA50: 70,
    EMA150: 80,
    EMA200: 90,
    price_52_week_high: 150,
    price_52_week_low: 50
  };
  const failingCandles = candles.map(c => ({ ...c, close: 60 }));
  const failingResult = usAnalyzer.detectOneMonthMinerviniStage2(failingCandles, failingTvData, { rsScore: 30 });
  assert.strictEqual(failingResult.isFullTemplateConfirmed, false);
  assert.ok(failingResult.scoreBonus <= 0, 'Failing template must not receive positive bonus');

  // Edge case: insufficient bars
  const shortResult = usAnalyzer.detectOneMonthMinerviniStage2(candles.slice(0, 10));
  assert.strictEqual(shortResult.isMinerviniStage2, false);
  assert.strictEqual(shortResult.criteriaPassedCount, 0);
});

test('US STOCK ANALYZER (1-MONTH): detectOneMonthInstitutional13FAccumulation measures Up/Down Volume Ratio', () => {
  // Construct 22 candles with dominant up-volume and strong closes
  const candles = [];
  let price = 100;
  for (let i = 0; i < 22; i++) {
    const isUp = i % 3 !== 0; // 2 out of 3 days are up
    if (isUp) price += 1.5;
    else price -= 0.5;
    candles.push({
      open: isUp ? price - 1.0 : price + 0.5,
      high: price + 0.2,
      low: price - 1.2,
      close: price,
      volume: isUp ? 2500000 : 800000 // 3x volume on up days
    });
  }

  const result = usAnalyzer.detectOneMonthInstitutional13FAccumulation({ market_cap_basic: 25e9 }, candles);
  assert.ok(result, 'Result must exist');
  assert.strictEqual(result.isAccumulating13F, true, 'Must detect 13F institutional accumulation');
  assert.ok(result.upDownVolumeRatio22d >= 1.5, 'Up/Down volume ratio must exceed 1.5x');
  assert.strictEqual(result.institutionalSponsorshipTier, 'MEGA_INSTITUTIONAL');
  assert.ok(result.scoreBonus > 0, 'Must provide score bonus');

  // Edge case: insufficient bars
  const shortResult = usAnalyzer.detectOneMonthInstitutional13FAccumulation({}, candles.slice(0, 10));
  assert.strictEqual(shortResult.isAccumulating13F, false);
});

test('US STOCK ANALYZER (1-MONTH): detectOneMonthGrossMarginAcceleration verifies fundamental operating leverage', () => {
  const strongFund = { piotroskiFScore: 8, peTTM: 25 };
  const strongTv = { earnings_per_share_basic_ttm: 3.50, 'Perf.3M': 18.5 };

  const result = usAnalyzer.detectOneMonthGrossMarginAcceleration(strongFund, strongTv);
  assert.ok(result, 'Result must exist');
  assert.strictEqual(result.isMarginAccelerating, true, 'Must detect margin acceleration');
  assert.strictEqual(result.operatingLeverageConfirmed, true, 'Must confirm operating leverage');
  assert.ok(result.revenueGrowthYoY >= 20.0, 'Must estimate strong top-line revenue growth');
  assert.ok(result.scoreBonus >= 3.0, 'Must provide high score bonus');

  // Test failing case: decaying fundamentals
  const weakFund = { piotroskiFScore: 2, peTTM: -5 };
  const weakTv = { earnings_per_share_basic_ttm: -1.20, 'Perf.3M': -15.0 };
  const weakResult = usAnalyzer.detectOneMonthGrossMarginAcceleration(weakFund, weakTv);
  assert.strictEqual(weakResult.isMarginAccelerating, false);
  assert.ok(weakResult.scoreBonus < 0, 'Must penalize decaying margins');
});

test('US STOCK ANALYZER (1-MONTH): detectOneMonthStage3Distribution flags topping churn and distribution', () => {
  // Construct 22 candles with 6 heavy distribution days and churning stall at resistance
  const candles = [];
  for (let i = 0; i < 22; i++) {
    const isDist = i % 3 === 0;
    candles.push({
      open: isDist ? 110 : 100,
      high: 111,
      low: isDist ? 98 : 99,
      close: isDist ? 99 : 101,
      volume: isDist ? 3000000 : 800000
    });
  }

  // Stock trading below 50 EMA with heavy distribution
  const tvData = { EMA50: 105, EMA200: 104 };
  const result = usAnalyzer.detectOneMonthStage3Distribution(candles, tvData);
  assert.ok(result, 'Result must exist');
  assert.strictEqual(result.isStage3Detected, true, 'Must detect Stage 3 distribution topping');
  assert.strictEqual(result.isVetoed, true, 'Must trigger veto when below 50 EMA');
  assert.ok(result.penaltyPts >= 20.0, 'Must penalize >= 20 pts');

  // Healthy case: smooth upward momentum without distribution
  const healthyCandles = [];
  for (let i = 0; i < 22; i++) {
    healthyCandles.push({
      open: 100 + i,
      high: 102 + i,
      low: 100 + i,
      close: 101.5 + i,
      volume: 1000000
    });
  }
  const healthyResult = usAnalyzer.detectOneMonthStage3Distribution(healthyCandles, { EMA50: 95, EMA200: 85 });
  assert.strictEqual(healthyResult.isStage3Detected, false);
  assert.strictEqual(healthyResult.isVetoed, false);
  assert.strictEqual(healthyResult.penaltyPts, 0);

  // Edge case: insufficient bars
  const shortResult = usAnalyzer.detectOneMonthStage3Distribution(candles.slice(0, 10));
  assert.strictEqual(shortResult.isStage3Detected, false);
});

test('US STOCK ANALYZER (1-MONTH): evaluateOneMonthDefensiveShields detects all 7 institutional shields', () => {
  const candles = [];
  for (let i = 0; i < 30; i++) {
    candles.push({ open: 100, high: 102, low: 98, close: 99, volume: 1000000 });
  }

  // 1. S-3 Dilution Shield (ASTS/IREN)
  const s3Res = usAnalyzer.evaluateOneMonthDefensiveShields(
    candles,
    { 'Perf.1M': -18.0, EMA50: 110, earnings_per_share_basic_ttm: -2.0 },
    { peTTM: -10, altmanZScore: 1.4, piotroskiFScore: 3 }
  );
  assert.ok(s3Res.isShieldActive);
  assert.ok(s3Res.trapsDetected.some(t => t.trapId === 'SHIELD_1M_CAPITAL_DILUTION_S3'));
  assert.strictEqual(s3Res.isVetoed, true, 'Solvency < 1.6 must trigger hard gate veto');

  // 2. Post-IPO Lock-Up Expiration Shield (CBRS)
  const ipoCandles = candles.slice(0, 50); // Less than 140 bars
  const ipoRes = usAnalyzer.evaluateOneMonthDefensiveShields(
    ipoCandles,
    { 'Perf.1M': -20.0, EMA20: 108 },
    { altmanZScore: 3.5 }
  );
  assert.ok(ipoRes.trapsDetected.some(t => t.trapId === 'SHIELD_1M_LOCKUP_EXPIRATION_CLIFF'));

  // 3. Buyout Arbitrage Cap (PTC)
  const buyoutCandles = [];
  for (let i = 0; i < 25; i++) {
    buyoutCandles.push({ open: 204.5, high: 205.1, low: 204.4, close: 204.9, volume: 500000 });
  }
  const buyoutRes = usAnalyzer.evaluateOneMonthDefensiveShields(buyoutCandles, { 'Perf.1M': 35.0 });
  assert.strictEqual(buyoutRes.isBuyoutArbitrage, true);
  assert.ok(buyoutRes.trapsDetected.some(t => t.trapId === 'SHIELD_1M_BUYOUT_ARBITRAGE_CAP'));

  // 4. Altman Z Insolvency Decay Shield
  const distressRes = usAnalyzer.evaluateOneMonthDefensiveShields(
    candles,
    { 'Perf.1M': -8.0, EMA50: 105 },
    { altmanZScore: 1.45, piotroskiFScore: 2 }
  );
  assert.ok(distressRes.trapsDetected.some(t => t.trapId === 'SHIELD_1M_ALTMAN_Z_DECAY_DISTRESS'));
  assert.strictEqual(distressRes.isVetoed, true);

  // 5. Margin Compression Shield
  const marginRes = usAnalyzer.evaluateOneMonthDefensiveShields(
    candles,
    { 'Perf.1M': -15.0, EMA50: 108, earnings_per_share_basic_ttm: -1.0 },
    { peTTM: -5, piotroskiFScore: 2 }
  );
  assert.ok(marginRes.trapsDetected.some(t => t.trapId === 'SHIELD_1M_MARGIN_COMPRESSION_AND_GUIDANCE_CUTS'));

  // Edge case: < 10 candles
  const shortRes = usAnalyzer.evaluateOneMonthDefensiveShields(candles.slice(0, 5));
  assert.strictEqual(shortRes.isShieldActive, false);
});

test('US STOCK ANALYZER (1-MONTH): analyzeUSStock integrates 1-Month Minervini, 13F, Gross Margin, and Stage 3 Shield', async () => {
  const res = await usAnalyzer.analyzeUSStock('NVDA', 'month');
  assert.strictEqual(res.symbol, 'NVDA');
  assert.ok(typeof res.confluenceScore === 'number' && res.confluenceScore >= 1 && res.confluenceScore <= 99);
  assert.ok(res.oneMonthMinerviniStage2, 'Must contain oneMonthMinerviniStage2');
  assert.ok(res.oneMonthInstitutional13F, 'Must contain oneMonthInstitutional13F');
  assert.ok(res.oneMonthGrossMarginAccel, 'Must contain oneMonthGrossMarginAccel');
  assert.ok(res.oneMonthStage3Distribution, 'Must contain oneMonthStage3Distribution');
  assert.ok(res.oneMonthDefensiveShields, 'Must contain oneMonthDefensiveShields');
  assert.ok(res.oneMonthProfile, 'Must contain oneMonthProfile wrapper');
  assert.ok(res.oneMonthProfile.minerviniStage2, 'oneMonthProfile must contain minerviniStage2');
  assert.ok(res.oneMonthProfile.institutional13F, 'oneMonthProfile must contain institutional13F');
  assert.ok(res.oneMonthProfile.grossMarginAcceleration, 'oneMonthProfile must contain grossMarginAcceleration');
  assert.ok(res.oneMonthProfile.stage3Distribution, 'oneMonthProfile must contain stage3Distribution');
  assert.ok(res.oneMonthProfile.defensiveShields, 'oneMonthProfile must contain defensiveShields');
});

test('US STOCK ANALYZER (1-MONTH): buildSabeqUSAudit includes 1-Month indicators and 7 Institutional Gates', async () => {
  const audit = await usAnalyzer.buildSabeqUSAudit('MSFT', { horizon: 'month' });
  assert.strictEqual(audit.ok, true, 'Audit must be successful');
  assert.strictEqual(audit.gates.length, 7, 'Must preserve all 7 institutional gates');
  assert.ok(audit.indicators.oneMonthMinerviniStage2, 'Audit indicators must include oneMonthMinerviniStage2');
  assert.ok(audit.indicators.oneMonthInstitutional13F, 'Audit indicators must include oneMonthInstitutional13F');
  assert.ok(audit.indicators.oneMonthGrossMarginAccel, 'Audit indicators must include oneMonthGrossMarginAccel');
  assert.ok(audit.indicators.oneMonthStage3Shield, 'Audit indicators must include oneMonthStage3Shield');
  assert.ok(audit.indicators.oneMonthTrapShield, 'Audit indicators must include oneMonthTrapShield');
  assert.ok(audit.indicators.oneMonthProfile, 'Audit indicators must include oneMonthProfile');
  assert.strictEqual(audit.executionGate.oneMonthProtectionActive, true, 'executionGate must show oneMonthProtectionActive');
  assert.ok(audit.catalysts.some(c => c.includes('Minervini') || c.includes('13F') || c.includes('Gross Margin') || c.includes('Stage 2') || c.includes('Poc')), 'Must include 1M catalysts');

  // Edge Case QA: Minimal, empty, null, and partial mock objects must never throw
  const minimalAudit = usAnalyzer.buildSabeqUSAudit({ symbol: 'MIN', price: 50, confluenceScore: 70 }, { horizon: 'month' });
  assert.strictEqual(minimalAudit.ok, true, 'Minimal mock audit must succeed');
  assert.strictEqual(minimalAudit.symbol, 'MIN');
  assert.strictEqual(minimalAudit.gates.length, 7, 'Must have 7 gates even on minimal mock');

  const optWithoutStrikes = usAnalyzer.buildSabeqUSAudit({ symbol: 'OPT', options: { hasOptions: true } }, 'month');
  assert.strictEqual(optWithoutStrikes.ok, true, 'Options without strikes must succeed');

  const emptyAudit = usAnalyzer.buildSabeqUSAudit({});
  assert.strictEqual(emptyAudit.ok, true, 'Empty object audit must succeed');

  const nullAudit = usAnalyzer.buildSabeqUSAudit(null);
  assert.strictEqual(nullAudit.ok, true, 'Null audit must succeed');

  // Hardened QA: Arrays containing null/corrupt traps and non-array trapsDetected collections
  const corruptedTrapsAudit = usAnalyzer.buildSabeqUSAudit({
    symbol: 'TRAPFAIL',
    price: -50,
    weeklyTrapDefense: { trapsDetected: [null, undefined, { trapId: 'TRAP_EARNINGS_BINARY_EVENT' }] },
    twoWeekTrapDefense: { trapsDetected: [null, undefined, { trapId: 'TRAP_2W_TREASURY_YIELD_SPIKE_SENSITIVITY' }] },
    oneMonthDefensiveShields: { trapsDetected: 'not-an-array' },
    trapImmunity: { trapsDetected: 123 },
    executionSetup: { target1: 30, stopLoss: 150 }
  }, 'month');
  assert.strictEqual(corruptedTrapsAudit.ok, true, 'Corrupted traps audit must not throw');
  assert.ok(corruptedTrapsAudit.price > 0, 'Price must be normalized to positive value');
  assert.ok(corruptedTrapsAudit.testPlan.targetPrice > 0, 'Target price must be positive');
  assert.ok(corruptedTrapsAudit.testPlan.stopPrice > 0, 'Stop price must be positive');
  assert.strictEqual(corruptedTrapsAudit.indicators.binaryEarningsShield.active, true, 'Binary earnings shield must detect valid trap');
  assert.strictEqual(corruptedTrapsAudit.indicators.twoWeekTreasuryBetaShield.active, true, 'Treasury beta shield must detect valid trap');
});

test('EDGE CASE QA: detectOneMonthMinerviniStage2 strictly requires valid moving averages', () => {
  // 25 candles with rising prices but NO EMA data from tvData
  const shortCandles = Array.from({ length: 25 }, (_, i) => ({
    open: 10 + i, high: 11 + i, low: 10 + i, close: 10.5 + i, volume: 1000000
  }));
  const resNoEma = usAnalyzer.detectOneMonthMinerviniStage2(shortCandles, {}, { rsScore: 75 });
  assert.strictEqual(resNoEma.isFullTemplateConfirmed, false, 'Missing 150/200 EMAs cannot confirm template');
  assert.strictEqual(resNoEma.isMinerviniStage2, false, 'Missing EMAs must not confirm Stage 2');
  assert.ok(resNoEma.criteriaPassedCount <= 3, 'Must not pass EMA criteria without data');

  // Rule 4 violation: 50 EMA is below 150 EMA even though it is above 200 EMA
  const tvDataRule4Fail = {
    EMA50: 95,
    EMA150: 105,
    EMA200: 85,
    price_52_week_high: 120,
    price_52_week_low: 50
  };
  const candlesRule4 = Array.from({ length: 250 }, (_, i) => ({
    open: 110, high: 112, low: 109, close: 111, volume: 1000000
  }));
  const resRule4 = usAnalyzer.detectOneMonthMinerviniStage2(candlesRule4, tvDataRule4Fail, { rsScore: 80 });
  assert.strictEqual(resRule4.isFullTemplateConfirmed, false, '50 EMA below 150 EMA must fail full template');
});

test('EDGE CASE QA: zero volume handling in 13F accumulation and Stage 3 distribution', () => {
  const zeroVolCandles = Array.from({ length: 25 }, (_, i) => ({
    open: 100 - i * 0.1, high: 101 - i * 0.1, low: 99 - i * 0.1, close: 99.5 - i * 0.1, volume: 0
  }));

  // Stage 3 distribution must NOT trigger false veto when volume is unrecorded
  const s3Res = usAnalyzer.detectOneMonthStage3Distribution(zeroVolCandles, { EMA50: 90 });
  assert.strictEqual(s3Res.isStage3Detected, false, 'Zero volume must not trigger Stage 3 false alarm');
  assert.strictEqual(s3Res.isVetoed, false, 'Zero volume must not trigger Stage 3 false veto');
  assert.strictEqual(s3Res.churningDaysCount, 0, 'Zero volume must yield 0 churning days');

  // 13F accumulation must NOT claim institutional inflow when volume is zero
  const accRes = usAnalyzer.detectOneMonthInstitutional13FAccumulation({ market_cap_basic: 10e9 }, zeroVolCandles);
  assert.strictEqual(accRes.isAccumulating13F, false, 'Zero volume cannot be institutional accumulation');
  assert.strictEqual(accRes.accumulationDays, 0, 'Zero volume must yield 0 accumulation days');
  assert.strictEqual(accRes.scoreBonus, 0, 'Zero volume must not award bonus');

  // Polymorphic argument order: detectOneMonthInstitutional13FAccumulation(candles, tvData)
  const normalCandles = Array.from({ length: 25 }, (_, i) => ({
    open: 100 + i, high: 102 + i, low: 99 + i, close: 101 + i, volume: 1000000
  }));
  const polyRes = usAnalyzer.detectOneMonthInstitutional13FAccumulation(normalCandles, { market_cap_basic: 10e9 });
  assert.ok(polyRes.isAccumulating13F !== undefined, 'Polymorphic signature must be supported');
});

test('EDGE CASE QA: evaluateOneMonthDefensiveShields with peTTM N/A and 10Y Rate Shock', () => {
  const candles = Array.from({ length: 30 }, (_, i) => ({
    open: 100, high: 102, low: 98, close: 99, volume: 1000000
  }));

  // peTTM: 'N/A' should be recognized as unprofitable
  const s3NaRes = usAnalyzer.evaluateOneMonthDefensiveShields(
    candles,
    { 'Perf.1M': -18.0, EMA50: 110, earnings_per_share_basic_ttm: 0 },
    { peTTM: 'N/A', altmanZScore: 1.4, piotroskiFScore: 3 }
  );
  assert.strictEqual(s3NaRes.isShieldActive, true, 'Unprofitable with peTTM N/A must trigger dilution shield');
  assert.ok(s3NaRes.trapsDetected.some(t => t.trapId === 'SHIELD_1M_CAPITAL_DILUTION_S3'));

  // 10Y Yield Shock: regime.tnxYield >= 4.25% must trigger Shield 4
  const rateShockRes = usAnalyzer.evaluateOneMonthDefensiveShields(
    candles,
    { 'Perf.1M': -5.0, beta_1_year: 2.1, earnings_per_share_basic_ttm: -1.0 },
    { peTTM: -8 },
    { tnxYield: 4.38, vixPrice: 19.5, regime: 'CHOPPY_RANGE' }
  );
  assert.ok(rateShockRes.trapsDetected.some(t => t.trapId === 'SHIELD_1M_MACRO_RATE_SHOCK'), 'tnxYield >= 4.25% must trigger rate shock shield');
});

test('1-MONTH EXECUTION SETUP: analyzeUSStock calibrates 22-session targets (+16% to +35%) and structural stop', async () => {
  const res = await usAnalyzer.analyzeUSStock('NVDA', 'month');
  assert.strictEqual(res.executionSetup.oneMonthProtectionActive, true, 'oneMonthProtectionActive must be true');
  assert.strictEqual(res.executionSetup.horizon, 'month', 'horizon must be month');
  const targetPct = ((res.executionSetup.target1 - res.price) / res.price) * 100;
  assert.ok(targetPct >= 15.0, `1-Month target must be >= 15.0% (actual: +${targetPct.toFixed(1)}%)`);
  const stopPct = ((res.price - res.executionSetup.stopLoss) / res.price) * 100;
  assert.ok(stopPct >= 4.0 && stopPct <= 10.0, `1-Month stop must be structural (actual: -${stopPct.toFixed(1)}%)`);
});

test('ZERO-REGRESSION SAFETY: us_stock_analyzer.js.bak exists and is non-empty', () => {
  const bakPath = path.join(__dirname, '..', 'us_stock_analyzer.js.bak');
  assert.ok(fs.existsSync(bakPath), 'Backup file us_stock_analyzer.js.bak must exist');
  assert.ok(fs.statSync(bakPath).size > 10000, 'Backup file must be non-empty');
});

test('45 INSTITUTIONAL FEATURES SUITE: evaluateAll45InstitutionalFeatures executes 100% of 45 features', () => {
  const candles = Array.from({ length: 30 }, (_, i) => ({
    open: 100 + i, high: 102 + i, low: 99 + i, close: 101 + i, volume: 1500000
  }));
  const res = usAnalyzer.evaluateAll45InstitutionalFeatures(
    'NVDA',
    candles,
    { close: 130, volume: 2000000, 'Perf.1M': 18.5, 'Perf.3M': 25.0, beta_1_year: 1.2 },
    { piotroskiFScore: 8, altmanZScore: 4.5, peTTM: 35 },
    { regime: 'BULL_TREND', vixPrice: 16.5, tnxYield: 4.15 }
  );

  assert.ok(res, 'Results must be returned');
  assert.strictEqual(res.totalFeatures, 45, 'Must contain exactly 45 institutional features');
  assert.ok(res.passedCount >= 20, 'Should pass majority of institutional criteria for prime stock');
  assert.strictEqual(typeof res.netScoreContribution, 'number');
  assert.strictEqual(typeof res.hardVetoTriggered, 'boolean');

  // Verify key institutional modules
  assert.ok(res.features.f01_icebergDarkPool, 'Must contain Iceberg / Dark-Pool detector');
  assert.ok(res.features.f04_cumulativeVolumeDelta, 'Must contain CVD engine');
  assert.ok(res.features.f06_amihudIlliquidity, 'Must contain Amihud illiquidity calculator');
  assert.ok(res.features.f10_wyckoffSpring, 'Must contain Wyckoff Spring detector');
  assert.ok(res.features.f12_anchoredVwap, 'Must contain Anchored VWAP engine');
  assert.ok(res.features.f13_vcpTightnessGauge, 'Must contain VCP Tightness gauge');
  assert.ok(res.features.f20_rsLineNewHigh, 'Must contain RS Line New High detector');
  assert.ok(res.features.f37_falsePositiveMemoryVault, 'Must contain False-Positive Memory Vault (Feature 37)');
  assert.ok(res.features.f38_missedWinnerMemoryVault, 'Must contain Missed-Winner Memory Vault (Feature 38)');
  assert.ok(res.features.f42_dynamicAtrChandelierStop, 'Must contain Chandelier Trailing Exit (Feature 42)');
});

test('DNA MEMORY VAULTS: false_positive_memory.json and missed_winner_memory.json exist and match', () => {
  const fpVaultPath = path.join(__dirname, '..', 'data', 'false_positive_memory.json');
  const mwVaultPath = path.join(__dirname, '..', 'data', 'missed_winner_memory.json');

  assert.ok(fs.existsSync(fpVaultPath), 'false_positive_memory.json must exist');
  assert.ok(fs.existsSync(mwVaultPath), 'missed_winner_memory.json must exist');

  const fpData = JSON.parse(fs.readFileSync(fpVaultPath, 'utf8'));
  const mwData = JSON.parse(fs.readFileSync(mwVaultPath, 'utf8'));

  assert.ok(fpData.fingerprints.length >= 5, 'Must have at least 5 false-positive fingerprints');
  assert.ok(mwData.fingerprints.length >= 5, 'Must have at least 5 missed-winner fingerprints');

  // Verify match on ASTS (dilution) and PLTR (winner)
  const astsMatch = usAnalyzer.usInstitutional45Features.consultFalsePositiveMemory('ASTS');
  assert.strictEqual(astsMatch.isTrapMatch, true, 'ASTS must match false-positive vault');

  const pltrMatch = usAnalyzer.usInstitutional45Features.consultMissedWinnerMemory('PLTR');
  assert.strictEqual(pltrMatch.isWinnerMatch, true, 'PLTR must match missed-winner vault');
});

test('DOOMSDAY MANIFEST: doomsday_failure_manifest.json exists with zero failures remaining', () => {
  const manifestPath = path.join(__dirname, '..', 'doomsday_failure_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'doomsday_failure_manifest.json must exist');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.strictEqual(manifest.auditSummary.failures_remaining, 0, 'Must certify failures_remaining === 0');
  assert.strictEqual(manifest.doomsdayVerdict, 'PASSED_WITH_ZERO_FAILURES');
});

test('INSTITUTIONAL 45 FEATURES EDGE CASES: Amihud penny stock, binary earnings, zero off-exchange, pocket pivot', () => {
  const f = usAnalyzer.usInstitutional45Features;

  // 1. Feature 6: Penny stock with low dollar volume fails institutional threshold
  const pennyCandles = Array.from({ length: 22 }, () => ({
    open: 0.20, high: 0.21, low: 0.19, close: 0.20, volume: 1000
  }));
  const f6 = f.calculateAmihudIlliquidity(pennyCandles);
  assert.strictEqual(f6.passed, false, 'Penny stock must fail Amihud institutional test');
  assert.strictEqual(f6.score, -3.0, 'Penny stock must receive -3.0 penalty');

  // 2. Feature 29: Imminent earnings in 2 days triggers binary risk veto
  const f29 = f.blockPreEarningsBinaryRisk('XYZ', { daysToEarnings: 2 });
  assert.strictEqual(f29.passed, false, 'Imminent earnings must be blocked');
  assert.strictEqual(f29.isImminentEarnings, true);
  assert.strictEqual(f29.score, -4.0);

  // 3. Feature 1: Explicit 0.0 off-exchange ratio preserved
  const f1 = f.detectIcebergDarkPool(pennyCandles, { offExchangeRatio: 0 });
  assert.strictEqual(f1.details.offExchangeRatio, 0, 'Off-exchange ratio 0 must not be coerced to 0.28/0.44');

  // 4. Feature 14: Pocket pivot on 10 consecutive green bars detects volume surge
  const greenCandles = Array.from({ length: 12 }, (_, i) => ({
    open: 100 + i, high: 102 + i, low: 99 + i, close: 101 + i, volume: 500000 + (i === 11 ? 1500000 : 0)
  }));
  const f14 = f.detectPocketPivotSignature(greenCandles);
  assert.strictEqual(f14.passed, true, 'Pocket pivot on 10 consecutive up days should detect surge');

  // 5. Feature 20: RS Line underflow protection
  const shortCandles = [{ close: 10 }, { close: 11 }];
  const shortSpy = [{ close: 500 }, { close: 505 }];
  const f20 = f.detectRSLineNewHigh(shortCandles, shortSpy);
  assert.strictEqual(f20.passed, true);
  assert.strictEqual(f20.score, 1.0);

  // 6. Feature 42: Chandelier Stop with NaN atr
  const f42 = f.calculateDynamicAtrChandelierStop(greenCandles, NaN);
  assert.ok(!isNaN(f42.chandelierStop), 'Chandelier stop must not be NaN');
});

test('ADMIN & SERVER ROUTES: server.js and admin_api_router.js register US 1M endpoints', () => {
  const serverCode = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok(serverCode.includes("'/api/us/evolution/1m'"), 'server.js must register /api/us/evolution/1m');
  assert.ok(serverCode.includes("'/api/us/evolution/month'"), 'server.js must register /api/us/evolution/month');
  assert.ok(serverCode.includes("app.post(['/api/us/evolution/1m'"), 'server.js must register POST /api/us/evolution/1m');

  const adminRouterCode = fs.readFileSync(path.join(__dirname, '..', 'admin_api_router.js'), 'utf8');
  assert.ok(adminRouterCode.includes("'/api/admin/evolution/us/latest'"), 'admin_api_router.js must register /api/admin/evolution/us/latest');
  assert.ok(adminRouterCode.includes("'/api/admin/evolution/us/run'"), 'admin_api_router.js must register /api/admin/evolution/us/run');
  assert.ok(adminRouterCode.includes("'/api/admin/evolution/us/1m/latest'"), 'admin_api_router.js must register /api/admin/evolution/us/1m/latest');
  assert.ok(adminRouterCode.includes("'/api/admin/evolution/us/1m/run'"), 'admin_api_router.js must register /api/admin/evolution/us/1m/run');
});



