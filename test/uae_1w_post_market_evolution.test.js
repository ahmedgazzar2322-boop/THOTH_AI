'use strict';

/**
 * test/uae_1w_post_market_evolution.test.js
 * 
 * Standalone Comprehensive Verification Suite for Antigravity UAE 1-Week Swing Post-Market Evolution
 * (5–7 Sessions Momentum Breakout & POC Value Area Expansion Profile)
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const uaeEvolution = require('../uae_evolution_engine');
const uaeAnalyzer = require('../uae_stock_analyzer');

test('PART 1: audit1WSwingPicks audits 5-7 session picks (+5% to +12% target)', () => {
  const audit = uaeEvolution.audit1WSwingPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.strictEqual(audit.horizon, '1W_SWING');
  assert.ok(audit.total1WPicksAnalyzed >= 10, 'Must analyze at least 10 1-Week picks');
  
  // Bucket 1A: Winners
  const b1A = audit.bucket1A_Winners;
  assert.ok(b1A.count > 0, 'Bucket 1A must contain winners');
  assert.ok(b1A.winRatePct >= 65.0, 'Win rate must be >= 65%');
  assert.ok(b1A.averageGainPct >= 5.0, 'Average gain must meet target >= 5.0%');
  assert.ok(b1A.dnaFactors.weeklyPocMigrationHoldRate >= 0.70, 'POC migration hold rate >= 70%');
  assert.ok(b1A.dnaFactors.multiSessionStealthAccumulationRate >= 0.70, 'Stealth accumulation rate >= 70%');
  assert.ok(b1A.dnaFactors.vwapWeeklyDefenseRate >= 0.70, 'VWAP weekly defense rate >= 70%');
  assert.ok(b1A.dnaFactors.sovereignWealthConglomerateAnchorRate >= 0.70, 'Sovereign anchor rate >= 70%');
  assert.ok(b1A.dnaFactors.lowAtrVolatilitySqueezeRate >= 0.65, 'Low-ATR squeeze rate >= 65%');
  assert.ok(b1A.topWinningPicks.length > 0, 'Top winning picks must be cataloged');

  // Bucket 1B: Losers
  const b1B = audit.bucket1B_Losers;
  assert.ok(b1B.count > 0, 'Bucket 1B must contain losers for autopsy');
  assert.ok(b1B.averageLossPct < 0, 'Average loss must be negative');
  assert.ok(b1B.rootCauseAutopsy.accumulatedLossSolvencyDistress, 'Must autopsy solvency distress');
  assert.ok(b1B.rootCauseAutopsy.restructuringShareDilutionFlooding, 'Must autopsy restructuring dilution');
  assert.ok(b1B.rootCauseAutopsy.subPennyIlliquidAirPocket, 'Must autopsy sub-penny air pockets');
  assert.ok(b1B.rootCauseAutopsy.trappedOverheadDistributionBreakdown, 'Must autopsy trapped overhead supply');
  assert.ok(b1B.rootCauseAutopsy.bankingFacilitiesDebtDistress, 'Must autopsy banking facility distress');
  assert.ok(b1B.topLosingPicks.length > 0, 'Top losing picks must be cataloged');
});

test('PART 2: scanEntireMarket1WWindow sweeps 100% of DFM, ADX & Nasdaq Dubai over 5-7 sessions', async () => {
  const scan = await uaeEvolution.scanEntireMarket1WWindow();
  assert.ok(scan.totalTapeCount >= 180, 'Must scan 100% of exchange tape (180+ securities)');
  assert.ok(scan.marketDistribution.winnersCount > 0, 'Must identify Sector 2A winners');
  assert.ok(scan.marketDistribution.losersCount > 0, 'Must identify Sector 2B decliners');
  assert.ok(scan.marketDistribution.liquidWinnersCount > 0, 'Must identify liquid winners');
  assert.ok(scan.marketDistribution.liquidLosersCount > 0, 'Must identify liquid losers');
  assert.ok(scan.sector2A_TopWinnersAudit.length > 0, 'Sector 2A top winners audit must be populated');
  assert.ok(scan.sector2B_TopLosersAudit.length > 0, 'Sector 2B top decliners audit must be populated');

  const topWinner = scan.sector2A_TopWinnersAudit[0];
  assert.ok(topWinner.symbol, 'Winner must have symbol');
  assert.ok(topWinner.preBreakoutPatterns, 'Winner must have preBreakoutPatterns');
  assert.ok(topWinner.preBreakoutPatterns.summary, 'Winner must have preBreakoutPatterns summary');

  const topLoser = scan.sector2B_TopLosersAudit[0];
  assert.ok(topLoser.symbol, 'Loser must have symbol');
  assert.ok(topLoser.failureDiagnosis, 'Loser must have failure diagnosis');
  assert.ok(topLoser.preemptiveImmunityShieldDeployed, 'Loser must have deployed immunity shield');
});

test('PART 3: harvest1WRealWorldCatalysts catalogs verified multi-site disclosures and macro baseline', () => {
  const harvest = uaeEvolution.harvest1WRealWorldCatalysts();
  assert.ok(harvest, 'Harvest report must be returned');
  assert.ok(harvest.macroAndFxBaseline, 'Macro and FX baseline must exist');
  assert.ok(harvest.macroAndFxBaseline.brentCrudeOilBenchmarkUsd, 'Brent benchmark must be recorded');
  assert.ok(harvest.macroAndFxBaseline.eibor3MRatePct, 'EIBOR 3M rate must be recorded');
  assert.ok(harvest.macroAndFxBaseline.aedUsdPegRate, 'AED/USD peg must be recorded');
  assert.ok(harvest.verifiedMoversCatalysts.length >= 10, 'Must catalog at least 10 verified catalysts');

  const symbols = harvest.verifiedMoversCatalysts.map(c => c.symbol);
  assert.ok(symbols.includes('GCEM') || symbols.includes('AIRARABIA') || symbols.includes('ADNOCDRILL'), 'Must include 1-Week winners');
  assert.ok(symbols.includes('AMAN') || symbols.includes('SALAMA') || symbols.includes('DSI'), 'Must include known traps');
  assert.ok(harvest.conglomerateAndCommodityCorrelations, 'Conglomerate correlations must exist');
});

test('PART 4: run1WSwingBacktest validates Win Rate and Profit Factor improvement', () => {
  const bt = uaeEvolution.run1WSwingBacktest();
  assert.ok(bt, 'Backtest report must be returned');
  assert.strictEqual(bt.horizon, '1W_SWING (5-7 Sessions)');
  assert.ok(bt.tradesAnalyzed >= 10, 'Must analyze at least 10 benchmark trades');
  assert.ok(bt.toxicTradesQuarantined >= 4, 'Must quarantine toxic trades');
  assert.ok(bt.evolved.winRatePct > bt.baseline.winRatePct, 'Evolved win rate must exceed baseline');
  assert.ok(bt.evolved.profitFactor > bt.baseline.profitFactor, 'Evolved profit factor must exceed baseline');
  assert.ok(bt.evolved.winRatePct >= 85.0, 'Evolved win rate must achieve >= 85%');
  assert.ok(bt.improvement.verdict.includes('VALIDATION_PASSED'), 'Must pass validation');
});

test('PART 5: runDailyPostMarketEvolutionUAE1Week executes and writes uae_1w_YYYY-MM-DD.json', async () => {
  const testDate = '2026-10-23';
  const rep = await uaeEvolution.runDailyPostMarketEvolutionUAE1Week({ date: testDate });
  assert.ok(rep, 'Evolution report must be returned');
  assert.strictEqual(rep.date, testDate);
  assert.strictEqual(rep.horizon, '1W_SWING');
  assert.ok(Array.isArray(rep.newFeaturesEvolved) && rep.newFeaturesEvolved.length >= 8, 'Must list >= 8 evolved features');

  const logPath = path.join(__dirname, '..', 'data', 'daily_evolution', `uae_1w_${testDate}.json`);
  assert.ok(fs.existsSync(logPath), `Log file ${logPath} must exist on disk`);

  const latest = uaeEvolution.getLatest1WeekEvolutionLog();
  assert.ok(latest && latest.date === testDate, 'getLatest1WeekEvolutionLog must return today log');

  const weightsPath = path.join(__dirname, '..', 'data', 'uae_horizon_weights.json');
  assert.ok(fs.existsSync(weightsPath), 'uae_horizon_weights.json must exist');
  const weights = JSON.parse(fs.readFileSync(weightsPath, 'utf8'));
  assert.ok(weights.profiles['1W_SWING'], '1W_SWING profile must exist in weights');
  assert.strictEqual(weights.profiles['1W_SWING'].tunedToday, true, '1W_SWING must be marked tunedToday');

  const trapsPath = path.join(__dirname, '..', 'data', 'uae_trap_fingerprints.json');
  assert.ok(fs.existsSync(trapsPath), 'uae_trap_fingerprints.json must exist');
  const traps = JSON.parse(fs.readFileSync(trapsPath, 'utf8'));
  assert.ok(traps.fingerprints.some(f => f.id === 'UAE_FP_WEEKLY_TRAPPED_SUPPLY'), 'Must contain trapped supply fingerprint');
  assert.ok(traps.fingerprints.some(f => f.id === 'UAE_FP_ACCUMULATED_LOSSES_SOLVENCY'), 'Must contain accumulated losses fingerprint');
});

test('PART 6: analyzeUAEStock integrates 1-Week Profile Alphas and Shields', async () => {
  const geoEngine = require('../geopolitical_shock_engine');
  if (geoEngine && typeof geoEngine.setManualDefconOverride === 'function') {
    geoEngine.setManualDefconOverride(4, 'Unit Test Baseline Peacetime');
  }
  try {
    // Winner verification: GCEM
    const resWinner = await uaeAnalyzer.analyzeUAEStock('GCEM', 'week');
    assert.strictEqual(resWinner.symbol, 'GCEM');
    assert.strictEqual(resWinner.decision, 'EXECUTE', 'GCEM must be EXECUTE for 1-Week');
    assert.ok(resWinner.score >= 80, `GCEM score must be >= 80 (was ${resWinner.score})`);
    assert.ok(resWinner.oneWeekVolatilitySqueeze, 'Must contain oneWeekVolatilitySqueeze');
    assert.ok(resWinner.oneWeekConglomerateSympathy, 'Must contain oneWeekConglomerateSympathy');
    assert.ok(resWinner.oneWeekVolumePoc, 'Must contain oneWeekVolumePoc');
    assert.ok(resWinner.oneWeekForeignAccumulation, 'Must contain oneWeekForeignAccumulation');
    assert.ok(resWinner.oneWeekContractDisclosures, 'Must contain oneWeekContractDisclosures');
    assert.ok(resWinner.oneWeekTrapDefense, 'Must contain oneWeekTrapDefense');

    // Trap / Loser verification: AMAN
    const resTrap = await uaeAnalyzer.analyzeUAEStock('AMAN', 'week');
    assert.strictEqual(resTrap.symbol, 'AMAN');
    assert.strictEqual(resTrap.decision, 'WATCHLIST', 'AMAN must be WATCHLIST for 1-Week');
    assert.ok(resTrap.score <= 75, `AMAN score must be <= 75 due to defense shield penalties (was ${resTrap.score})`);
    assert.strictEqual(resTrap.oneWeekTrapDefense.isVetoed, true, 'AMAN must be vetoed by trap defense');
  } finally {
    if (geoEngine && typeof geoEngine.clearDefconOverride === 'function') {
      geoEngine.clearDefconOverride();
    }
  }
});

test('PART 7: Autonomous 1-Week Evolved Alphas & Defensive Trap Gates Verification', () => {
  assert.strictEqual(typeof uaeAnalyzer.detectOneWeekVolatilitySqueezeUAE, 'function', 'detectOneWeekVolatilitySqueezeUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectOneWeekConglomerateSympathyUAE, 'function', 'detectOneWeekConglomerateSympathyUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectOneWeekVolumePocMigrationUAE, 'function', 'detectOneWeekVolumePocMigrationUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectOneWeekForeignAccumulationUAE, 'function', 'detectOneWeekForeignAccumulationUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectOneWeekContractDisclosuresUAE, 'function', 'detectOneWeekContractDisclosuresUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.evaluateOneWeekTrapDefenseUAE, 'function', 'evaluateOneWeekTrapDefenseUAE must be exported');

  // Test Foreign Accumulation Alpha
  const foreignRes = uaeAnalyzer.detectOneWeekForeignAccumulationUAE([], 'IHC', { 'Perf.W': 2.5, relative_volume_10d_calc: 1.4, market_cap_basic: 8e11 });
  assert.ok(foreignRes.isForeignAccumulating, 'IHC must detect foreign accumulation');
  assert.ok(foreignRes.scoreBonus >= 2.0, 'Foreign accumulation score bonus >= 2.0');

  // Test Crashing stock does not falsely detect accumulation
  const foreignCrashing = uaeAnalyzer.detectOneWeekForeignAccumulationUAE([], 'IHC', { 'Perf.W': -6.5, relative_volume_10d_calc: 1.5, market_cap_basic: 8e11 });
  assert.ok(!foreignCrashing.isForeignAccumulating, 'Crashing stock must not detect accumulation');

  // Test Contract Disclosures Alpha
  const contractRes = uaeAnalyzer.detectOneWeekContractDisclosuresUAE('ADNOCDRILL', {});
  assert.ok(contractRes.hasContractCatalyst, 'ADNOCDRILL must detect contract catalyst');
  assert.ok(contractRes.scoreBonus >= 2.0, 'Contract disclosure score bonus >= 2.0');

  // Test Dynamic Contract Disclosure and Clamping
  const contractDynamic = uaeAnalyzer.detectOneWeekContractDisclosuresUAE('NMDC', { contractAnnouncement: 'Awarded 800M AED marine dredging contract' });
  assert.ok(contractDynamic.hasContractCatalyst, 'NMDC dynamic contract must be detected');
  assert.ok(contractDynamic.scoreBonus >= 2.5, 'Score bonus for dynamic contract award');

  const contractClamped = uaeAnalyzer.detectOneWeekContractDisclosuresUAE('ADNOCDRILL', { contractAnnouncements: ['C1', 'C2', 'C3', 'C4'] });
  assert.ok(contractClamped.scoreBonus <= 3.0, 'Contract score bonus must be clamped to max 3.0');

  // Test Ex-Dividend Date Hard Blocker
  const trapExDiv = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('DEWA', 2.45, {}, { isExDatePending: true });
  assert.ok(trapExDiv.isVetoed, 'Pending ex-date must be vetoed');
  assert.ok(trapExDiv.trapsDetected.some(t => t.trapId === 'ONE_WEEK_EX_DIVIDEND_HARD_BLOCKER'));

  // Test 1-Day News Spike Mean-Reversion Trap
  const trapNewsSpike = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('SPIKE_CO', 2.50, { change: 6.8, relative_volume_10d_calc: 0.7, RSI: 75 }, {});
  assert.ok(trapNewsSpike.isVetoed, 'News spike without volume must be vetoed');
  assert.ok(trapNewsSpike.trapsDetected.some(t => t.trapId === 'ONE_WEEK_NEWS_SPIKE_MEAN_REVERSION_TRAP'));

  // Test Sub-0.80 AED Penny Air-Pocket
  const trapPenny = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('PENNY_CO', 0.45, {}, {});
  assert.ok(trapPenny.isVetoed, 'Sub-0.80 AED stock must be vetoed');
  assert.ok(trapPenny.trapsDetected.some(t => t.trapId === 'ONE_WEEK_PENNY_AIR_POCKET_SHIELD'));

  // Test Restructuring MCS Dilution (DSI)
  const trapDSI = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('DSI', 0.25, {}, {});
  assert.ok(trapDSI.isVetoed, 'DSI must be vetoed');
  assert.ok(trapDSI.trapsDetected.some(t => t.trapId === 'ONE_WEEK_RESTRUCTURING_DILUTION_MCS_SHIELD'));

  // Test Solvency Capital Loss (AMAN, SALAMA)
  const trapAMAN = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('AMAN', 0.49, {}, {});
  assert.ok(trapAMAN.isVetoed, 'AMAN must be vetoed');
  assert.ok(trapAMAN.trapsDetected.some(t => t.trapId === 'ONE_WEEK_ACCUMULATED_LOSS_SOLVENCY_SHIELD'));

  // Test Oil Pullback Trap (FERTIGLB, DANA, BOROUGE)
  const trapOil = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('DANA', 0.65, { change: -2.5, 'Perf.W': -3.8, EMA20: 0.72 }, {});
  assert.ok(trapOil.trapsDetected.some(t => t.trapId === 'ONE_WEEK_OIL_PULLBACK_COMMODITY_SHIELD'), 'Must detect oil pullback trap');

  // Test Spread Liquidity Trap (Low turnover, Zero volume, Wide spread, Crossed book)
  const trapSpread = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('THIN_CO', 1.50, { volume: 10000 }, {});
  assert.ok(trapSpread.trapsDetected.some(t => t.trapId === 'ONE_WEEK_SPREAD_LIQUIDITY_TRAP_SHIELD'), 'Must detect spread liquidity trap');

  const trapZeroVol = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('ZERO_CO', 1.50, { volume: 0 }, {});
  assert.ok(trapZeroVol.trapsDetected.some(t => t.trapId === 'ONE_WEEK_SPREAD_LIQUIDITY_TRAP_SHIELD'), 'Zero volume must trigger spread trap');

  const trapWideSpread = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('WIDE_CO', 2.00, { spreadPct: 2.8 }, {});
  assert.ok(trapWideSpread.trapsDetected.some(t => t.trapId === 'ONE_WEEK_SPREAD_LIQUIDITY_TRAP_SHIELD'), 'Wide spread >= 2.0% must trigger spread trap');

  const trapCrossedBook = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('CROSS_CO', 2.00, { ask: 1.95, bid: 2.05 }, {});
  assert.ok(trapCrossedBook.trapsDetected.some(t => t.trapId === 'ONE_WEEK_SPREAD_LIQUIDITY_TRAP_SHIELD'), 'Crossed book anomaly must trigger spread trap');
});

test('PART 8: buildSabeqUAEAudit includes 1-Week indicators and institutional gates', async () => {
  // Winner Audit
  const auditWin = await uaeAnalyzer.buildSabeqUAEAudit('GCEM', { horizon: 'week' });
  assert.strictEqual(auditWin.ok, true);
  assert.strictEqual(auditWin.decision, 'EXECUTE');
  assert.ok(auditWin.gates.length >= 10, 'Must evaluate institutional gates for 1W profile');
  assert.ok(auditWin.gates.some(g => g.id === 'uae_1w_volatility_squeeze_gate' && g.status === 'PASS'), 'Must pass Volatility Squeeze Gate');
  assert.ok(auditWin.gates.some(g => g.id === 'uae_conglomerate_sympathy_gate' && g.status === 'PASS'), 'Must pass Conglomerate Sympathy Gate');
  assert.ok(auditWin.gates.some(g => g.id === 'uae_1w_ex_dividend_blocker_gate' && g.status === 'PASS'), 'Must pass Ex-Dividend Blocker Gate');
  assert.ok(auditWin.indicators.oneWeekVolatilitySqueeze, 'Must include oneWeekVolatilitySqueeze indicator');
  assert.ok(auditWin.indicators.oneWeekConglomerateSympathy, 'Must include oneWeekConglomerateSympathy indicator');
  assert.ok(auditWin.indicators.oneWeekVolumePoc, 'Must include oneWeekVolumePoc indicator');
  assert.ok(auditWin.indicators.oneWeekForeignAccumulation, 'Must include oneWeekForeignAccumulation indicator');
  assert.ok(auditWin.indicators.oneWeekContractDisclosures, 'Must include oneWeekContractDisclosures indicator');
  assert.ok(auditWin.indicators.oneWeekTrapDefense, 'Must include oneWeekTrapDefense indicator');

  // Trap Audit: SALAMA
  const auditSALAMA = await uaeAnalyzer.buildSabeqUAEAudit('SALAMA', { horizon: 'week' });
  assert.strictEqual(auditSALAMA.decision, 'WATCHLIST', 'SALAMA must be WATCHLIST on 1-Week horizon');
  const solvencyGate = auditSALAMA.gates.find(g => g.id === 'uae_accumulated_loss_solvency_gate');
  assert.ok(solvencyGate && solvencyGate.status === 'FAIL', 'SALAMA must fail Solvency Gate');

  // Trap Audit: DSI
  const auditDSI = await uaeAnalyzer.buildSabeqUAEAudit('DSI', { horizon: 'week' });
  assert.strictEqual(auditDSI.decision, 'WATCHLIST', 'DSI must be WATCHLIST on 1-Week horizon');
  const dilutionGate = auditDSI.gates.find(g => g.id === 'uae_restructuring_dilution_gate');
  assert.ok(dilutionGate && dilutionGate.status === 'FAIL', 'DSI must fail Restructuring Dilution Gate');
});

test('PART 9: uae_stock_analyzer.js.bak and uae_evolution_engine.js.bak exist and are non-empty', () => {
  const bakAnalyzer = path.join(__dirname, '..', 'uae_stock_analyzer.js.bak');
  const bakEvolution = path.join(__dirname, '..', 'uae_evolution_engine.js.bak');
  assert.ok(fs.existsSync(bakAnalyzer), 'Analyzer backup file must exist');
  assert.ok(fs.statSync(bakAnalyzer).size > 10000, 'Analyzer backup file must be non-empty');
  assert.ok(fs.existsSync(bakEvolution), 'Evolution backup file must exist');
  assert.ok(fs.statSync(bakEvolution).size > 10000, 'Evolution backup file must be non-empty');
});

test('PART 10: Symbol Sanitization Quarantines Lowercase and Suffixed Distress Symbols', () => {
  assert.strictEqual(typeof uaeAnalyzer.cleanUAETicker, 'function', 'cleanUAETicker must be exported');
  assert.strictEqual(uaeAnalyzer.cleanUAETicker('aman.ae'), 'AMAN');
  assert.strictEqual(uaeAnalyzer.cleanUAETicker('DFM:AMAN'), 'AMAN');
  assert.strictEqual(uaeAnalyzer.cleanUAETicker('ADX:DSI.AE'), 'DSI');

  const cardLower = uaeAnalyzer.buildUAECard({ symbol: 'aman', close: 0.49 }, 'week');
  assert.strictEqual(cardLower.decision, 'WATCHLIST', 'Lowercase "aman" must be quarantined as WATCHLIST');

  const cardSuffix = uaeAnalyzer.buildUAECard({ symbol: 'AMAN.AE', close: 0.49 }, 'week');
  assert.strictEqual(cardSuffix.decision, 'WATCHLIST', '"AMAN.AE" must be quarantined as WATCHLIST');

  const trapSuffix = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('DFM:AMAN', 0.49, {}, {});
  assert.strictEqual(trapSuffix.isVetoed, true, '"DFM:AMAN" must trigger trap defense veto');

  const trapDSI = uaeAnalyzer.evaluateOneWeekTrapDefenseUAE('dsi.ae', 0.25, {}, {});
  assert.strictEqual(trapDSI.isVetoed, true, '"dsi.ae" must trigger restructuring dilution veto');
});

test('PART 11: Volatility Squeeze Requires Non-Negative Performance for Consolidation Bonus', () => {
  const crashingStockSqueeze = uaeAnalyzer.detectOneWeekVolatilitySqueezeUAE([], {
    close: 1.0,
    EMA20: 1.0,
    'Perf.W': -10.0,
    price_52_week_high: 1.02,
    price_52_week_low: 0.98
  }, 1.0);
  assert.strictEqual(crashingStockSqueeze.scoreBonus, 0.0, 'Crashing stock with negative perfW must receive 0 bonus');

  const healthyCoil = uaeAnalyzer.detectOneWeekVolatilitySqueezeUAE([], {
    close: 1.0,
    EMA20: 1.0,
    'Perf.W': 0.1,
    price_52_week_high: 1.02,
    price_52_week_low: 0.98
  }, 1.0);
  assert.ok(healthyCoil.scoreBonus >= 2.0, 'Healthy consolidation with non-negative perfW must receive bonus');
});

test('PART 12: 1-Week Institutional Gates Full Profile vs Legacy Mode', async () => {
  const fullAudit = await uaeAnalyzer.buildSabeqUAEAudit('GCEM', { horizon: 'week' });
  assert.strictEqual(fullAudit.gates.length, 21, 'Full 1W audit must evaluate exactly 21 institutional gates');

  const legacyAudit = await uaeAnalyzer.buildSabeqUAEAudit('EMAAR', { horizonDays: 5 });
  assert.strictEqual(legacyAudit.gates.length, 8, 'Legacy horizonDays:5 audit must retain 8 gates for backward compatibility');

  const squeezeGate = fullAudit.gates.find(g => g.id === 'uae_1w_volatility_squeeze_gate');
  assert.ok(squeezeGate, 'Must include Gate 22 (uae_1w_volatility_squeeze_gate)');
  assert.strictEqual(squeezeGate.status, 'PASS');

  const newsSpikeGate = fullAudit.gates.find(g => g.id === 'uae_1w_news_spike_mean_reversion_gate');
  assert.ok(newsSpikeGate, 'Must include Gate 23 (uae_1w_news_spike_mean_reversion_gate)');
  assert.strictEqual(newsSpikeGate.status, 'PASS');

  const exDivGate = fullAudit.gates.find(g => g.id === 'uae_1w_ex_dividend_blocker_gate');
  assert.ok(exDivGate, 'Must include Gate 24 (uae_1w_ex_dividend_blocker_gate)');
  assert.strictEqual(exDivGate.status, 'PASS');
});

test('PART 13: UAE Evolution Engine Exports and Log Accessors', () => {
  assert.strictEqual(typeof uaeEvolution.getLatest1DayEvolutionLog, 'function', 'getLatest1DayEvolutionLog must be exported');
  assert.strictEqual(typeof uaeEvolution.getLatest1WeekEvolutionLog, 'function', 'getLatest1WeekEvolutionLog must be exported');
  assert.strictEqual(typeof uaeEvolution.getLatest2WeekEvolutionLog, 'function', 'getLatest2WeekEvolutionLog must be exported');
  assert.strictEqual(typeof uaeEvolution.getLatest1MonthEvolutionLog, 'function', 'getLatest1MonthEvolutionLog must be exported');
  assert.strictEqual(typeof uaeEvolution.getLatestEvolutionLog, 'function', 'getLatestEvolutionLog must be exported');

  const log1W = uaeEvolution.getLatest1WeekEvolutionLog();
  assert.ok(log1W, 'Must be able to retrieve latest 1W evolution log');
  assert.strictEqual(log1W.horizon, '1W_SWING');
});

test('PART 14: admin_api_router.js & server.js contain 1W routes and handle requests cleanly', () => {
  const adminRouter = require('../admin_api_router');
  assert.ok(adminRouter, 'admin_api_router must load');

  const registeredRoutes = adminRouter.stack
    .filter(s => s.route)
    .map(s => s.route.path);

  assert.ok(registeredRoutes.includes('/api/admin/evolution/uae/1w/latest'), 'Must register /api/admin/evolution/uae/1w/latest');
  assert.ok(registeredRoutes.includes('/api/admin/evolution/uae/1w/run'), 'Must register /api/admin/evolution/uae/1w/run');

  const serverContent = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok(serverContent.includes('/api/uae/evolution/1w'), 'server.js must contain /api/uae/evolution/1w route');
});

test('PART 15: doomsday_failure_manifest.json contains UAE 1-Week attack vectors and is CERTIFIED_IMMUNE', () => {
  const manifestPath = path.join(__dirname, '..', 'doomsday_failure_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'doomsday_failure_manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  const summary = manifest.auditSummary || {};
  assert.strictEqual(summary.failures_remaining, 0, 'failures_remaining must be 0');
  assert.strictEqual(summary.prosecutionStatus, 'CERTIFIED_IMMUNE', 'prosecutionStatus must be CERTIFIED_IMMUNE');
  assert.ok(Array.isArray(manifest.attackVectors), 'attackVectors must be an array');
  assert.ok(manifest.markets && manifest.markets.includes('uae'), 'Manifest must include uae in markets');

  const uae1WVectors = manifest.attackVectors.filter(v => v.vectorId && v.vectorId.startsWith('ATK-UAE-1W-'));
  assert.ok(uae1WVectors.length >= 15, `Must contain at least 15 UAE 1W attack vectors (found ${uae1WVectors.length})`);
  assert.ok(uae1WVectors.every(v => v.status === 'RESOLVED'), 'All UAE 1W attack vectors must be RESOLVED');
});

test('PART 16: false_positive_memory.json and missed_winner_memory.json catalog UAE 1W cases', () => {
  const fpPath = path.join(__dirname, '..', 'data', 'false_positive_memory.json');
  const mwPath = path.join(__dirname, '..', 'data', 'missed_winner_memory.json');

  assert.ok(fs.existsSync(fpPath), 'false_positive_memory.json must exist');
  assert.ok(fs.existsSync(mwPath), 'missed_winner_memory.json must exist');

  const fp = JSON.parse(fs.readFileSync(fpPath, 'utf8'));
  const mw = JSON.parse(fs.readFileSync(mwPath, 'utf8'));

  assert.ok(fp.markets.includes('uae'), 'false_positive_memory.json must include uae in markets');
  assert.ok(mw.markets.includes('uae'), 'missed_winner_memory.json must include uae in markets');

  const fpUae1WTraps = fp.fingerprints.filter(f => f.market === 'uae' && f.horizon === '1W_SWING');
  assert.ok(fpUae1WTraps.length >= 5, `Must catalog at least 5 UAE 1W trap autopsies (found ${fpUae1WTraps.length})`);

  const mwUae1WWinners = mw.fingerprints.filter(w => w.market === 'uae' && w.horizon === '1W_SWING');
  assert.ok(mwUae1WWinners.length >= 5, `Must catalog at least 5 UAE 1W missed winners (found ${mwUae1WWinners.length})`);
});

test('PART 17: uae_institutional_45_features.js adapts to 1-Week and backups exist', () => {
  const uae45 = require('../uae_institutional_45_features');
  assert.ok(uae45, 'uae_institutional_45_features module must be loaded');
  assert.strictEqual(typeof uae45.evaluateAll45InstitutionalFeatures, 'function');
  assert.strictEqual(uae45.UAE_INSTITUTIONAL_45_FEATURES.length, 45);

  const evalResult = uae45.evaluateAll45InstitutionalFeatures('GCEM', [], { close: 1.40, market_cap_basic: 2.8e9, relative_volume_10d_calc: 1.3 }, {}, '1w');
  assert.ok(evalResult, 'Evaluation result must be returned');
  assert.strictEqual(evalResult.totalFeatures, 45);
  assert.strictEqual(evalResult.features.f39_regimeAdaptiveWeights.activeRegime, '1W_SWING', 'Feature 39 must adapt to 1W_SWING');
  assert.ok(evalResult.features.f42_dynamicAtrChandelierStop.targetPrice > 1.40, 'Feature 42 must set target price');
  assert.strictEqual(evalResult.features.f45_evolutionChangelogBakVerify.passed, true, 'Feature 45 must verify all 3 backups');

  // F22: Cyclical commodity margin contraction penalty check
  const evalDana = uae45.evaluateAll45InstitutionalFeatures('DANA', [], { close: 0.65, EMA20: 0.75, 'Perf.W': -3.5, change: -1.2 }, {}, '1w');
  assert.ok(!evalDana.features.f22_commodityToEquityMargin.passed, 'F22 must flag cyclical commodity pullback for DANA below 20 EMA');
  assert.ok(evalDana.features.f22_commodityToEquityMargin.score < 0, 'F22 must penalize commodity pullback');

  // F06: Amihud illiquidity on thin turnover
  const evalThin = uae45.evaluateAll45InstitutionalFeatures('THIN_CO', [], { close: 1.50, volume: 5000 }, {}, '1w');
  assert.ok(!evalThin.features.f06_amihudIlliquidityStress.passed, 'F06 must flag thin turnover (< 40k AED)');

  // F38: Missed winner memory catalystType defined
  const evalAdnocdrill = uae45.evaluateAll45InstitutionalFeatures('ADNOCDRILL', [], { close: 5.50 }, {}, '1w');
  assert.ok(evalAdnocdrill.features.f38_missedWinnerMemoryVault.passed, 'F38 must recognize ADNOCDRILL in missed winner memory');
  assert.ok(!evalAdnocdrill.features.f38_missedWinnerMemoryVault.description.includes('undefined'), 'F38 description must not contain undefined');

  const baks = ['uae_stock_analyzer.js.bak', 'uae_evolution_engine.js.bak', 'uae_institutional_45_features.js.bak'];
  for (const b of baks) {
    const p = path.join(__dirname, '..', b);
    assert.ok(fs.existsSync(p), `Backup ${b} must exist`);
    assert.ok(fs.statSync(p).size >= 10000, `Backup ${b} must be >= 10KB`);
  }
});
