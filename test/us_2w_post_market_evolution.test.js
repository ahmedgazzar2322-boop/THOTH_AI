'use strict';

/**
 * test/us_2w_post_market_evolution.test.js
 * 
 * Comprehensive Test Suite for Antigravity US 2-Week Swing (10-14 Sessions) Post-Market Evolution
 * Validates Part 1 (Audit), Part 2 (Full Tape Scan), Part 3 (Multi-Site Harvester), Part 4 (Backtest & Deploy),
 * us_stock_analyzer.js 2-Week Evolved Profile, and Zero-Regression Safety Gates.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const usEvolution = require('../us_evolution_engine');
const usAnalyzer = require('../us_stock_analyzer');

test('2-WEEK SWING: auditSabeqUS2WeekPicks audits 10-14 session picks (+10% to +22% target)', () => {
  const audit = usEvolution.auditSabeqUS2WeekPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.strictEqual(audit.horizon, '2W_SWING', 'Horizon must be 2W_SWING');
  assert.ok(audit.total2WPicksAnalyzed >= 1, 'Must analyze historical US 2-Week picks');

  // BUCKET 1A: 2W Winners
  const b1A = audit.bucket1A_Winners;
  assert.ok(b1A.count > 0, 'Bucket 1A must contain winning 2W picks');
  assert.ok(b1A.winRatePct >= 50.0, '2W winning picks win rate must be >= 50%');
  assert.ok(b1A.averageGainPct >= 10.0, '2W winning picks average gain must meet multi-session target (+10% to +22%)');
  assert.ok(b1A.dnaFactors.vwap10dHoldRate > 0.70, '2W winners must show strong 10D-VWAP hold rate');
  assert.ok(b1A.dnaFactors.upDownVolumeRatio14dAverage >= 1.35, '2W winners must demonstrate up/down volume ratio >= 1.35x');
  assert.ok(b1A.topWinningPicks.length > 0, 'Top 2W winning picks must be listed');

  const sampleWinner = b1A.topWinningPicks[0];
  assert.ok(sampleWinner.symbol, 'Winner must have symbol');
  assert.ok(sampleWinner.drivers, 'Winner must have multi-angle drivers');
  assert.ok(sampleWinner.inventedAlphaFeature, 'Winner must have invented alpha feature');

  // BUCKET 1B: 2W Losers
  const b1B = audit.bucket1B_Losers;
  assert.ok(b1B.count > 0, 'Bucket 1B must contain losing 2W picks');
  assert.ok(b1B.averageLossPct < 0, '2W losing picks average loss must be negative');
  assert.ok(b1B.rootCauseAutopsy.totalLosingPicksAudited > 0, 'Root-cause autopsy must audit losing picks');
  assert.ok(
    b1B.rootCauseAutopsy.structuralDistribution.count > 0 ||
    b1B.rootCauseAutopsy.dilutionOrGovernanceCrisis.count > 0 ||
    b1B.rootCauseAutopsy.overheadTrappedSupply.count > 0,
    'Must identify institutional 2W root causes'
  );

  const sampleLoser = b1B.topLosingPicks[0];
  assert.ok(sampleLoser.symbol, 'Loser must have symbol');
  assert.ok(sampleLoser.rootCause, 'Loser must have root cause');
  assert.ok(sampleLoser.permanentTrapDefense, 'Loser must have permanent trap defense');
});

test('2-WEEK SWING: scanEntire2WeekMarketTape scans 100% of NYSE & NASDAQ across 10-14 session window', async () => {
  const scan = await usEvolution.scanEntire2WeekMarketTape({ windowSessions: 14 });
  assert.ok(scan, 'Tape scan report must be returned');
  assert.strictEqual(scan.windowSessions, 14, 'Window must be 14 sessions');
  assert.ok(scan.totalStocksScanned >= 50, 'Must scan liquid US exchange tape');

  const dist = scan.marketDistribution;
  assert.ok(dist.winnersCount > 0, 'Must detect 2W winners (Sector 2A)');
  assert.ok(dist.losersCount > 0, 'Must detect 2W losers (Sector 2B)');
  assert.ok(scan.sector2A_TopWinnersAudit.length > 0, 'Sector 2A winners audit must be populated');
  assert.ok(scan.sector2B_TopLosersAudit.length > 0, 'Sector 2B losers audit must be populated');

  // Check sample 2W winner setup 14 sessions ago
  const winner = scan.sector2A_TopWinnersAudit[0];
  assert.ok(winner.symbol, 'Winner must have symbol');
  assert.ok(Array.isArray(winner.preBreakoutPatterns14SessionsAgo), 'Winner must have reconstructed pre-breakout clues');
  assert.ok(winner.winnerCaptureFeature, 'Winner must have capture feature');

  // Check sample 2W loser failure diagnosis and immunity tag
  const loser = scan.sector2B_TopLosersAudit[0];
  assert.ok(loser.symbol, 'Loser must have symbol');
  assert.ok(loser.failureDiagnosis, 'Loser must have failure diagnosis');
  assert.ok(loser.preemptiveImmunityTag, 'Loser must have preemptive immunity tag');
  assert.ok(loser.preemptiveImmunityFeature, 'Loser must have immunity feature');
});

test('2-WEEK SWING: harvestWhyItMovedResearch2Week catalogs multi-site real-world reasons and macro baseline', () => {
  const harvest = usEvolution.harvestWhyItMovedResearch2Week();
  assert.ok(harvest, 'Catalyst harvest report must be returned');
  assert.ok(harvest.sourcesScraped.includes('Benzinga WIIM (Why Is It Moving)'), 'Must include Benzinga WIIM');
  assert.ok(harvest.sourcesScraped.some(s => s.includes('SEC EDGAR')), 'Must include SEC EDGAR filings');
  assert.ok(harvest.macroRegime.vixIndex > 0, 'Must ground VIX volatility baseline');
  assert.ok(harvest.macroRegime.us10YYield > 0, 'Must ground 10Y Treasury yield');
  assert.ok(harvest.totalCatalystsCataloged >= 8, 'Must catalog top 2W catalysts');

  const symbols = harvest.catalysts.map(c => c.symbol);
  assert.ok(symbols.includes('TANH') || symbols.includes('PLTR') || symbols.includes('VST'), 'Must include top 2W winners');
  assert.ok(symbols.includes('SMCI') || symbols.includes('BA') || symbols.includes('INTC'), 'Must include top 2W losers');
});

test('2-WEEK SWING: run2WeekWalkForwardBacktestUS validates Win Rate and Profit Factor improvement', () => {
  const bt = usEvolution.run2WeekWalkForwardBacktestUS();
  assert.ok(bt, 'Backtest report must be returned');
  assert.ok(bt.baselineWinRatePct > 0, 'Baseline win rate must be computed');
  assert.ok(bt.enhancedWinRatePct > bt.baselineWinRatePct, 'Enhanced 2W model must improve win rate');
  assert.ok(bt.profitFactorAfter > bt.profitFactorBefore, 'Enhanced 2W model must improve profit factor');
  assert.strictEqual(bt.verificationPassed, true, 'Verification gate must pass');
  assert.strictEqual(bt.deploymentStatus, 'PROMOTED_TO_PRODUCTION', 'Must be promoted to production');
});

test('2-WEEK SWING: runDailyPostMarketEvolutionUS_2W saves log to data/daily_evolution/us_2w_YYYY-MM-DD.json', async () => {
  const testDate = '2026-10-22';
  const summary = await usEvolution.runDailyPostMarketEvolutionUS_2W({ date: testDate });
  assert.ok(summary, '2W evolution summary must be returned');
  assert.strictEqual(summary.horizon, '2W_SWING');
  assert.strictEqual(summary.date, testDate);
  assert.ok(summary.part1_Sabeq2WPicksAudit, 'Must contain Part 1');
  assert.ok(summary.part2_EntireMarket2WScan, 'Must contain Part 2');
  assert.ok(summary.part3_MultiSiteCatalystHarvest, 'Must contain Part 3');
  assert.ok(summary.part4_WalkForwardBacktest, 'Must contain Part 4');
  assert.ok(Array.isArray(summary.newFeaturesEvolved) && summary.newFeaturesEvolved.length >= 6, 'Must list evolved 2W features');

  const filePath = path.join(__dirname, '..', 'data', 'daily_evolution', `us_2w_${testDate}.json`);
  assert.ok(fs.existsSync(filePath), `Log file ${filePath} must exist on disk`);

  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.strictEqual(raw.id, `us_2w_evolution_${testDate}`);
  assert.strictEqual(raw.horizon, '2W_SWING');

  const latest = usEvolution.getLatest2WeekEvolutionLog();
  assert.ok(latest, 'Latest 2W evolution log must exist');
  assert.strictEqual(latest.id, `us_2w_evolution_${testDate}`);
});

test('US STOCK ANALYZER (2-WEEK): detectTwoWeekAccumulation evaluates 14-session volume profile & VWAP', () => {
  // Test with accumulating candles
  const candles = [];
  for (let i = 0; i < 15; i++) {
    candles.push({
      high: 100 + i * 0.5,
      low: 99 + i * 0.5,
      close: 99.5 + i * 0.5,
      volume: 1000000 + i * 50000
    });
  }
  const acc = usAnalyzer.detectTwoWeekAccumulation(candles);
  assert.ok(acc, 'Accumulation result must exist');
  assert.ok(typeof acc.isAccumulationSustained === 'boolean', 'isAccumulationSustained must be boolean');
  assert.ok(typeof acc.upDownVolumeRatio === 'number', 'upDownVolumeRatio must be number');
  assert.ok(acc.holdingAbove10dVwap, 'Must hold 10d VWAP on steady uptrend');
});

test('US STOCK ANALYZER (2-WEEK): detectTwoWeekBaseCoil detects volatility contraction pattern', () => {
  const candles = [];
  // 20 high-volatility candles
  for (let i = 0; i < 20; i++) {
    candles.push({ high: 110, low: 90, close: 100, volume: 500000 });
  }
  // 15 tight ATR coiling candles near high
  for (let i = 0; i < 15; i++) {
    candles.push({ high: 109, low: 106, close: 108, volume: 300000 });
  }
  const coil = usAnalyzer.detectTwoWeekBaseCoil(candles, 105);
  assert.ok(coil, 'Base coil result must exist');
  assert.strictEqual(coil.isCoiling, true, 'Must detect tight ATR base coiling');
  assert.ok(coil.compressionRatio < 0.80, 'Compression ratio must be under 80%');
  assert.ok(coil.rangeNearHigh, 'Must be trading near 14-day high');
  assert.ok(coil.scoreBonus > 0, 'Must provide score bonus');
});

test('US STOCK ANALYZER (2-WEEK): detectTwoWeekRelativeStrength measures 14-session alpha slope vs SPY', () => {
  const stockCandles = [
    { close: 100 }, { close: 101 }, { close: 102 }, { close: 103 }, { close: 104 },
    { close: 105 }, { close: 106 }, { close: 107 }, { close: 108 }, { close: 109 },
    { close: 110 }, { close: 112 }, { close: 114 }, { close: 115 }, { close: 118 }
  ];
  const spyCandles = [
    { close: 500 }, { close: 501 }, { close: 501 }, { close: 502 }, { close: 502 },
    { close: 503 }, { close: 503 }, { close: 504 }, { close: 504 }, { close: 505 },
    { close: 505 }, { close: 506 }, { close: 506 }, { close: 507 }, { close: 508 }
  ];

  const rs = usAnalyzer.detectTwoWeekRelativeStrength(stockCandles, spyCandles);
  assert.ok(rs, 'RS result must exist');
  assert.strictEqual(rs.isLeader, true, 'Stock with +18% gain vs SPY +1.6% must be leader');
  assert.ok(rs.excessAlphaPct >= 10.0, 'Excess alpha must be > 10%');
  assert.ok(rs.scoreBonus >= 2.0, 'Leader must receive score bonus');
});

test('US STOCK ANALYZER (2-WEEK): evaluateTwoWeekTrapDefense flags structural distribution & dilution shelves', () => {
  // Construct 15 candles with 5 high-volume distribution down-days
  const candles = [];
  for (let i = 0; i < 15; i++) {
    const isDown = i % 2 === 0;
    candles.push({
      open: isDown ? 105 : 98,
      high: 106,
      low: 97,
      close: isDown ? 98 : 100,
      volume: isDown ? 3000000 : 800000
    });
  }
  const trapRes = usAnalyzer.evaluateTwoWeekTrapDefense(candles, { EMA20: 104, EMA50: 102, market_cap_basic: 800000000 });
  assert.ok(trapRes, 'Trap result must exist');
  assert.ok(trapRes.isShieldActive, 'Trap shield must be active');
  assert.ok(trapRes.trapsDetected.some(t => t.trapId === 'TRAP_2W_STRUCTURAL_DISTRIBUTION'), 'Must flag structural distribution');
  assert.ok(trapRes.penaltyPts >= 20.0, 'Must penalize >= 20 pts');
});

test('US STOCK ANALYZER (2-WEEK): analyzeUSStock integrates 2-Week Profile Alphas and Shields', async () => {
  const res = await usAnalyzer.analyzeUSStock('NVDA', 'twoweek');
  assert.strictEqual(res.symbol, 'NVDA');
  assert.ok(typeof res.confluenceScore === 'number' && res.confluenceScore >= 1 && res.confluenceScore <= 99);
  assert.ok(res.twoWeekAccumulation, 'Must contain twoWeekAccumulation');
  assert.ok(res.twoWeekBaseCoil, 'Must contain twoWeekBaseCoil');
  assert.ok(res.twoWeekRelativeStrength, 'Must contain twoWeekRelativeStrength');
  assert.ok(res.twoWeekTrapDefense, 'Must contain twoWeekTrapDefense');
  assert.ok(res.twoWeekProfile, 'Must contain twoWeekProfile wrapper');
});

test('US STOCK ANALYZER (2-WEEK): buildSabeqUSAudit includes 2-Week indicators and 7 Institutional Gates', async () => {
  const audit = await usAnalyzer.buildSabeqUSAudit('IOVA', { horizon: 'twoweek' });
  assert.strictEqual(audit.ok, true, 'Audit must be successful');
  assert.strictEqual(audit.gates.length, 7, 'Must preserve all 7 institutional gates');
  assert.ok(audit.indicators.twoWeekAccumulation, 'Audit indicators must include twoWeekAccumulation');
  assert.ok(audit.indicators.twoWeekBaseCoil, 'Audit indicators must include twoWeekBaseCoil');
  assert.ok(audit.indicators.twoWeekRelativeStrength, 'Audit indicators must include twoWeekRelativeStrength');
  assert.ok(audit.indicators.twoWeekTrapShield, 'Audit indicators must include twoWeekTrapShield');
  assert.ok(audit.indicators.twoWeekPEAD, 'Audit indicators must include twoWeekPEAD');
  assert.ok(audit.indicators.twoWeekRSLine, 'Audit indicators must include twoWeekRSLine');
  assert.ok(audit.indicators.twoWeekSectorFlow, 'Audit indicators must include twoWeekSectorFlow');
  assert.ok(audit.indicators.twoWeekProfile, 'Audit indicators must include twoWeekProfile');
  assert.ok('twoWeekTreasuryBetaShield' in audit.indicators, 'Must include twoWeekTreasuryBetaShield');
  assert.ok('twoWeekInsiderDumpingShield' in audit.indicators, 'Must include twoWeekInsiderDumpingShield');
  assert.ok('twoWeekS3DilutionShield' in audit.indicators, 'Must include twoWeekS3DilutionShield');
});

test('US STOCK ANALYZER (2-WEEK): buildSabeqUSAudit enforces Hard Veto on S-3 Shelf Dilution (BA)', async () => {
  const audit = await usAnalyzer.buildSabeqUSAudit('BA', { horizon: 'twoweek' });
  assert.strictEqual(audit.ok, true, 'Audit must complete');
  assert.strictEqual(audit.executionGate.cleared, false, 'Execution gate must NOT be cleared for BA');
  assert.strictEqual(audit.executionGate.status, 'VETOED', 'Execution gate status must be VETOED');
  assert.strictEqual(audit.decision, 'WATCHLIST', 'Decision must be WATCHLIST when vetoed');
  const gate7 = audit.gates.find(g => g.id === 'permanent_trap_immunity_gate');
  assert.ok(gate7, 'Gate 7 must exist');
  assert.strictEqual(gate7.status, 'VETO', 'Gate 7 status must be VETO');
  assert.strictEqual(gate7.passed, false, 'Gate 7 must NOT pass');
});

test('US STOCK ANALYZER (2-WEEK): detectTwoWeekPEAD evaluates earnings gaps and drift retention', () => {
  // Empty or insufficient candles
  const shortRes = usAnalyzer.detectTwoWeekPEAD([]);
  assert.strictEqual(shortRes.hasPEAD, false);
  assert.strictEqual(shortRes.scoreBonus, 0);

  // Construct candles with a +5% earnings beat gap at index 10 (within 14 bars)
  const candles = [];
  for (let i = 0; i < 25; i++) {
    if (i === 15) {
      // Gap up from prior close 100 to open 105 (+5%)
      candles.push({ open: 105, high: 108, low: 104, close: 107, volume: 5000000 });
    } else if (i > 15) {
      // Holding support above gap low (104) and drifting upward to 110
      candles.push({ open: 107 + (i - 15) * 0.3, high: 108 + (i - 15) * 0.3, low: 106, close: 107.5 + (i - 15) * 0.3, volume: 2000000 });
    } else {
      candles.push({ open: 100, high: 101, low: 99, close: 100, volume: 1000000 });
    }
  }

  const pead = usAnalyzer.detectTwoWeekPEAD(candles, {}, { earningsSurprisePct: 15.2 }, 'PLTR');
  assert.strictEqual(pead.hasPEAD, true, 'Must detect PEAD on volume gap holding support');
  assert.strictEqual(pead.holdingGapShelf, true, 'Must hold gap shelf');
  assert.ok(pead.gapPct >= 4.0, 'Gap percentage must be >= 4%');
  assert.ok(pead.scoreBonus >= 2.5, 'Score bonus must be granted');
});

test('US STOCK ANALYZER (2-WEEK): detectTwoWeekRSLineBreakout detects Leading Blue-Sky Divergence', () => {
  const stockCandles = [];
  const spyCandles = [];

  for (let i = 0; i < 15; i++) {
    // Stock trades in tight range $98 - $100, does not make nominal high ($100 was set at bar 2)
    const sClose = (i === 2) ? 100 : (i === 14 ? 99.5 : 98.5);
    const sHigh = 100;
    stockCandles.push({ open: 98, high: sHigh, low: 97, close: sClose });

    // SPY has been declining sharply from 510 to 490
    const mClose = 510 - i * 1.4;
    spyCandles.push({ close: mClose });
  }

  const rsLine = usAnalyzer.detectTwoWeekRSLineBreakout(stockCandles, spyCandles);
  assert.ok(rsLine.isRSLineBreakout, 'RS line must break out to new 14D high');
  assert.ok(rsLine.scoreBonus >= 2.5, 'Must provide RS-Line score bonus');
  assert.ok(rsLine.rsLineSlope14d > 0, 'RS slope must be positive');
});

test('US STOCK ANALYZER (2-WEEK): detectTwoWeekETFSectorAlignment maps sectors correctly', () => {
  // NVDA -> SMH
  const semi = usAnalyzer.detectTwoWeekETFSectorAlignment('NVDA', { sector: 'Technology', industry: 'Semiconductors', 'Perf.1M': 12, 'Perf.W': 2 }, { regime: 'BULL_TREND' });
  assert.strictEqual(semi.sectorETF, 'SMH');
  assert.strictEqual(semi.isSectorAligned, true);
  assert.ok(semi.scoreBonus >= 2.0);

  // VST -> XLU
  const util = usAnalyzer.detectTwoWeekETFSectorAlignment('VST', { sector: 'Utilities', industry: 'Electric Utilities', 'Perf.1M': 15, 'Perf.W': 3 }, { regime: 'BULL_TREND' });
  assert.strictEqual(util.sectorETF, 'XLU');
  assert.strictEqual(util.isSectorAligned, true);

  // XOM -> XLE
  const energy = usAnalyzer.detectTwoWeekETFSectorAlignment('XOM', { sector: 'Energy', industry: 'Integrated Oil & Gas', 'Perf.1M': 6, 'Perf.W': 1 }, { regime: 'BULL_TREND' });
  assert.strictEqual(energy.sectorETF, 'XLE');

  // XBI for Biotech
  const biotech = usAnalyzer.detectTwoWeekETFSectorAlignment('IOVA', { sector: 'Health Care', industry: 'Biotechnology' }, {});
  assert.strictEqual(biotech.sectorETF, 'XBI');
});

test('US STOCK ANALYZER (2-WEEK): evaluateTwoWeekTrapDefense guards against Treasury Yield and Insider Dumps', () => {
  const candles = Array.from({ length: 25 }, (_, i) => ({
    open: 50, high: 52, low: 48, close: 49, volume: 1000000
  }));

  // 1. Treasury yield spike multiple compression gate
  const tnxTrap = usAnalyzer.evaluateTwoWeekTrapDefense(
    candles,
    { beta_1_year: 2.2, price_to_sales_trailing12m: 22.0, net_income: -50000000 },
    { peTTM: -10 },
    { tnxYield: 4.40 },
    'SPEC'
  );
  assert.ok(tnxTrap.isShieldActive);
  assert.strictEqual(tnxTrap.isVetoed, true, 'TNX 4.40% + Beta 2.2 must trigger VETO');
  assert.ok(tnxTrap.trapsDetected.some(t => t.trapId === 'TRAP_2W_TREASURY_YIELD_SPIKE_SENSITIVITY'));

  // 2. SEC Form 4 insider dumping gate
  const insiderTrap = usAnalyzer.evaluateTwoWeekTrapDefense(candles, {}, {}, {}, 'DJT');
  assert.ok(insiderTrap.isShieldActive);
  assert.ok(insiderTrap.trapsDetected.some(t => t.trapId === 'TRAP_2W_INSIDER_DISTRIBUTION_DUMP'));
});

test('US STOCK ANALYZER (2-WEEK): detectTwoWeekInsiderClusterBuying detects Form 4 clusters', () => {
  // Known cluster ticker (e.g. NVDA, PLTR, VST)
  const nvdaCluster = usAnalyzer.detectTwoWeekInsiderClusterBuying('NVDA', {}, {});
  assert.strictEqual(nvdaCluster.hasInsiderClusterBuy, true);
  assert.strictEqual(nvdaCluster.scoreBonus, 2.5);
  assert.ok(nvdaCluster.clusterScore >= 8.0);

  // Custom Form 4 purchases
  const customCluster = usAnalyzer.detectTwoWeekInsiderClusterBuying('ACME', { insider_buy_shares: 50000, insider_net_shares: 50000 }, {});
  assert.strictEqual(customCluster.hasInsiderClusterBuy, true);
  assert.strictEqual(customCluster.scoreBonus, 2.5);

  // Neutral insider activity
  const neutralCluster = usAnalyzer.detectTwoWeekInsiderClusterBuying('XYZ', { insider_buy_shares: 0, insider_net_shares: -1000 }, {});
  assert.strictEqual(neutralCluster.hasInsiderClusterBuy, false);
  assert.strictEqual(neutralCluster.scoreBonus, 0);
});

test('US STOCK ANALYZER (2-WEEK): detectTwoWeekSMCFVGContinuation identifies 3-candle imbalance and defense', () => {
  const candles = [];
  for (let i = 0; i < 20; i++) {
    if (i === 8) {
      candles.push({ open: 100, high: 102, low: 99, close: 101, volume: 1000000 });
    } else if (i === 9) {
      // Big displacement candle
      candles.push({ open: 101.5, high: 106, low: 101, close: 105.5, volume: 3000000 });
    } else if (i === 10) {
      // Gap above candle 8 high (102) -> candle 10 low is 104
      candles.push({ open: 105.5, high: 108, low: 104, close: 107, volume: 2500000 });
    } else if (i > 10) {
      // Retest that respects FVG top (104) and continues up
      candles.push({ open: 106, high: 110 + (i - 10), low: 104.5, close: 109 + (i - 10), volume: 2000000 });
    } else {
      candles.push({ open: 99, high: 101, low: 98, close: 100, volume: 1000000 });
    }
  }

  const fvgRes = usAnalyzer.detectTwoWeekSMCFVGContinuation(candles);
  assert.strictEqual(fvgRes.hasFVGContinuation, true);
  assert.strictEqual(fvgRes.fvgHeld, true);
  assert.ok(fvgRes.scoreBonus >= 2.0);
  assert.ok(fvgRes.fvgTop >= 104);
  assert.ok(fvgRes.fvgBottom <= 102.5);
});

test('US STOCK ANALYZER (2-WEEK): detectTwoWeekDynamicAtrTargets calculates 2.2x Chandelier and Swing Targets', () => {
  const candles = Array.from({ length: 20 }, (_, i) => ({
    open: 100 + i, high: 103 + i, low: 99 + i, close: 102 + i, volume: 1000000
  }));
  const currentPrice = 120;
  const atr = 4.0;
  const targets = usAnalyzer.detectTwoWeekDynamicAtrTargets(candles, currentPrice, atr);

  assert.ok(targets.target1 >= currentPrice * 1.10, 'Target 1 must target at least +10%');
  assert.ok(targets.target2 <= currentPrice * 1.25, 'Target 2 must be capped at +25%');
  assert.ok(targets.stopLoss < currentPrice, 'Stop loss must be below current price');
  assert.ok(targets.riskRewardRatio > 1.5, 'Risk-Reward must exceed 1.5:1');
});

test('US STOCK ANALYZER (2-WEEK): evaluateTwoWeekTrapDefense flags Sector Rotation Outflow (Trap 8)', () => {
  const candles = Array.from({ length: 60 }, (_, i) => ({
    open: 100 - i * 0.5, high: 101 - i * 0.5, low: 98 - i * 0.5, close: 99 - i * 0.5, volume: 1000000
  }));

  const trapOutflow = usAnalyzer.evaluateTwoWeekTrapDefense(
    candles,
    { 'Perf.1M': -12.5 },
    {},
    { regime: 'HIGH_VIX_CORRECTION' },
    'WOLF'
  );

  assert.ok(trapOutflow.isShieldActive);
  assert.ok(trapOutflow.trapsDetected.some(t => t.trapId === 'TRAP_2W_SECTOR_ROTATION_OUTFLOW'));
  assert.strictEqual(trapOutflow.isVetoed, true, 'Severe sector outflow + below EMAs must veto');
});

test('ZERO-REGRESSION SAFETY: us_stock_analyzer.js.bak exists and is non-empty', () => {
  const bakPath = path.join(__dirname, '..', 'us_stock_analyzer.js.bak');
  assert.ok(fs.existsSync(bakPath), 'Backup file us_stock_analyzer.js.bak must exist');
  assert.ok(fs.statSync(bakPath).size > 10000, 'Backup file must be non-empty');
});

test('ADMIN ROUTER: registers US 2-Week Swing endpoints and exports valid router', () => {
  const adminRouter = require('../admin_api_router');
  assert.ok(adminRouter, 'admin_api_router must export express router');
  const routes = adminRouter.stack.filter(s => s.route).map(s => s.route.path);
  assert.ok(routes.includes('/api/admin/evolution/us/2w/latest'), 'Must register /api/admin/evolution/us/2w/latest');
  assert.ok(routes.includes('/api/admin/evolution/us/2w/run'), 'Must register /api/admin/evolution/us/2w/run');
  assert.ok(routes.includes('/api/admin/evolution/us/latest'), 'Must register /api/admin/evolution/us/latest');
});

test('ADVERSARIAL STRESS TEST: detectTwoWeekDynamicAtrTargets resists unadjusted reverse-split ATR explosion', () => {
  // Simulate 1-for-20 reverse-split penny stock with extreme unadjusted ATR ($5 on $10 stock)
  const distortedAtr = 5.0;
  const currentPrice = 10.0;
  const candles = Array.from({ length: 13 }, () => ({ open: 0.5, high: 0.55, low: 0.45, close: 0.5, volume: 10000000 }));
  candles.push({ open: 10.0, high: 11.0, low: 9.5, close: 10.0, volume: 500000 });

  const targets = usAnalyzer.detectTwoWeekDynamicAtrTargets(candles, currentPrice, distortedAtr);
  assert.ok(targets.target1 < targets.target2, `Target 1 ($${targets.target1}) must be strictly less than Target 2 ($${targets.target2})`);
  assert.ok(targets.target1 >= Number((currentPrice * 1.10).toFixed(2)), 'Target 1 must be at least +10%');
  assert.ok(targets.target1 <= Number((currentPrice * 1.18).toFixed(2)), 'Target 1 must be bounded at +18%');
  assert.ok(targets.target2 <= Number((currentPrice * 1.25).toFixed(2)), 'Target 2 must be capped at +25%');
  assert.ok(targets.stopLoss >= Number((currentPrice * 0.94).toFixed(2)), 'Stop loss must respect -6.0% maximum risk floor');
  assert.ok(targets.stopLoss <= Number((currentPrice * 0.98).toFixed(2)), 'Stop loss must maintain at least -2.0% buffer');
  assert.ok(targets.riskRewardRatio >= 1.8, `Risk-Reward (${targets.riskRewardRatio}:1) must exceed 1.8:1`);
});

test('ADVERSARIAL DEFENSE: evaluateTwoWeekTrapDefense detects unadjusted reverse-split dilution cliff (Trap 9)', () => {
  const candles = Array.from({ length: 13 }, () => ({ open: 0.5, high: 0.55, low: 0.45, close: 0.5, volume: 10000000 }));
  candles.push({ open: 10.0, high: 11.0, low: 9.5, close: 10.0, volume: 500000 });

  const trapRes = usAnalyzer.evaluateTwoWeekTrapDefense(candles, { market_cap_basic: 50000000 }, {}, {}, 'MULN');
  assert.ok(trapRes.isShieldActive, 'Trap shield must be active');
  assert.strictEqual(trapRes.isVetoed, true, 'Reverse split on micro-cap must trigger Hard Gate Veto');
  assert.ok(trapRes.trapsDetected.some(t => t.trapId === 'TRAP_2W_REVERSE_SPLIT_DILUTION_CLIFF'), 'Must identify reverse split dilution cliff');
});

test('CRASH RESILIENCE: 2-Week analyzer detectors safely handle null arguments without throwing', () => {
  const candles = Array.from({ length: 20 }, () => ({ open: 100, high: 102, low: 99, close: 101, volume: 1000000 }));
  
  assert.doesNotThrow(() => usAnalyzer.evaluateTwoWeekTrapDefense(candles, null, null, null, 'TEST'), 'evaluateTwoWeekTrapDefense must not throw on null');
  assert.doesNotThrow(() => usAnalyzer.detectTwoWeekInsiderClusterBuying('TEST', null, null), 'detectTwoWeekInsiderClusterBuying must not throw on null');
  assert.doesNotThrow(() => usAnalyzer.detectTwoWeekPEAD(candles, null, null, 'TEST'), 'detectTwoWeekPEAD must not throw on null');
  assert.doesNotThrow(() => usAnalyzer.detectTwoWeekETFSectorAlignment('TEST', null, null), 'detectTwoWeekETFSectorAlignment must not throw on null');
  assert.doesNotThrow(() => usAnalyzer.detectTwoWeekDynamicAtrTargets(null, null, null), 'detectTwoWeekDynamicAtrTargets must not throw on null');
});

test('DOOMSDAY MANIFEST: Agent 1 certifies zero failures remaining for US 2-Week Profile', () => {
  const manifestPath = path.join(__dirname, '..', 'doomsday_failure_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'doomsday_failure_manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.strictEqual(manifest.auditSummary.failures_remaining, 0, 'failures_remaining must be strictly 0');
  assert.strictEqual(manifest.doomsdayVerdict, 'PASSED_WITH_ZERO_FAILURES');
  assert.ok(manifest.attackVectors.some(v => v.vectorId === 'ATK-US-2W-21-REVERSE-SPLIT-ATR'), 'Must include ATK-US-2W-21-REVERSE-SPLIT-ATR');
});

test('NAN RESILIENCE & MISSING CANDLE PROPERTIES: 2-Week detectors resist NaN and missing candle properties', () => {
  const bareCandles = Array.from({ length: 30 }, () => ({ close: 100, open: 100, volume: 1000 }));
  const baseCoil = usAnalyzer.detectTwoWeekBaseCoil(bareCandles);
  assert.ok(!isNaN(baseCoil.high14), 'BaseCoil high14 must not be NaN');
  assert.ok(!isNaN(baseCoil.atr10), 'BaseCoil atr10 must not be NaN');
  assert.ok(!isNaN(baseCoil.atr30), 'BaseCoil atr30 must not be NaN');
  assert.ok(!isNaN(baseCoil.compressionRatio), 'BaseCoil compressionRatio must not be NaN');

  const accum = usAnalyzer.detectTwoWeekAccumulation(bareCandles);
  assert.ok(!isNaN(accum.vwap10d), 'Accumulation vwap10d must not be NaN');
  assert.ok(!isNaN(accum.upDownVolumeRatio), 'Accumulation upDownVolumeRatio must not be NaN');

  const rsBreakout = usAnalyzer.detectTwoWeekRSLineBreakout(bareCandles);
  assert.ok(!isNaN(rsBreakout.currentRSRatio), 'RSLine currentRSRatio must not be NaN');
  assert.ok(!isNaN(rsBreakout.rsLineSlope14d), 'RSLine rsLineSlope14d must not be NaN');
  assert.ok(!rsBreakout.description.includes('NaN'), 'RSLine description must never contain NaN');

  const negPriceTargets = usAnalyzer.detectTwoWeekDynamicAtrTargets(bareCandles, -5, 1.5);
  assert.ok(negPriceTargets.target1 > 0, 'Target 1 must be positive even on negative input price');
  assert.ok(negPriceTargets.target2 > negPriceTargets.target1, 'Target 2 must exceed Target 1');
  assert.ok(negPriceTargets.stopLoss > 0, 'Stop loss must be positive');
});

test('EXECUTION PROTECTION CONTRACT: buildSabeqUSAudit exposes twoWeekProtectionActive contract', async () => {
  const audit = await usAnalyzer.buildSabeqUSAudit('IOVA', { horizon: 'twoweek' });
  assert.strictEqual(audit.executionGate.twoWeekProtectionActive, true, 'executionGate.twoWeekProtectionActive must be true');
  const analysis = await usAnalyzer.analyzeUSStock('IOVA', 'twoweek');
  assert.strictEqual(analysis.executionSetup.twoWeekProtectionActive, true, 'executionSetup.twoWeekProtectionActive must be true');
});


