'use strict';

/**
 * test/uae_1d_post_market_evolution.test.js
 * 
 * Formal node:test Suite for Antigravity UAE 1-Day Tactical Scalp
 * & Day Swing Post-Market Evolution (Intraday & Next-Session Momentum Profile)
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const uaeEvolution = require('../uae_evolution_engine');
const uaeAnalyzer = require('../uae_stock_analyzer');
const uaeInstitutional45 = require('../uae_institutional_45_features');

test('PART 1: auditSabeqUAE1DPicks audits 1-Day Tactical Scalps (+1.5% to +3.8% target)', () => {
  const audit = uaeEvolution.auditSabeqUAE1DPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.ok(audit.total1DPicksAnalyzed > 0, 'Must analyze historical 1-Day scalps');

  // Bucket 1A: Winners
  const b1A = audit.bucket1A_Winners;
  assert.ok(b1A.winningPicksCount > 0, 'Bucket 1A must contain winning picks');
  assert.ok(b1A.averageGainPct >= 1.5, 'Average gain must meet 1-Day target >= 1.5%');
  assert.ok(b1A.dnaDrivers.vwapHoldRate >= 0.80, 'Winners must defend VWAP support >= 80%');
  assert.ok(b1A.dnaDrivers.orbBreakoutConfirmationRate >= 0.50, 'Winners must show ORB breakout >= 50%');
  assert.ok(b1A.dnaDrivers.orderImbalanceRate >= 0.80, 'Winners must track order book imbalance >= 80%');

  // Bucket 1B: Losers & Root Causes
  const b1B = audit.bucket1B_Losers;
  assert.ok(b1B.rootCauses.secondMarketSpreadTraps, 'Must autopsy ADX Second Market spread traps');
  assert.ok(b1B.rootCauses.middayLiquidityLullDrops, 'Must autopsy midday liquidity lulls');
  assert.ok(b1B.rootCauses.closingAuctionRebalanceDumps, 'Must autopsy closing auction dumps');
  assert.ok(b1B.rootCauses.pennyStockAirPocketTraps, 'Must autopsy penny stock air pockets');

  // Prosecutor Forensic Attacks & Missed Winners
  assert.ok(audit.doomsdayProsecutorAttacks.length >= 4, 'Must detail prosecutor attacks on 1-Day picks');
  assert.ok(audit.missedWinnersAudit.length >= 3, 'Must audit missed intraday winners (MASQ, SCIDC, ADNOCDRILL)');
});

test('PART 2: scanEntireMarketTape sweeps 100% of DFM & ADX equities', async () => {
  const tape = await uaeEvolution.scanEntireMarketTape();
  assert.ok(tape, 'Market tape report must be returned');
  assert.ok(tape.totalSecuritiesScanned >= 180, 'Must scan 180+ listed DFM/ADX equities');
  assert.ok(tape.marketBreadth.winnersCount > 0, 'Must identify market-wide gainers (Sector 2A)');
  assert.ok(tape.marketBreadth.losersCount > 0, 'Must identify market-wide decliners (Sector 2B)');
  assert.ok(tape.sector2A_TopWinnersAudit.length > 0, 'Sector 2A winners audit must be populated');
  assert.ok(tape.sector2B_TopLosersAudit.length > 0, 'Sector 2B losers audit must be populated');
});

test('PART 3: harvestWhyItMovedResearch1Day catalogs multi-site real-world reasons', () => {
  const cat = uaeEvolution.harvestWhyItMovedResearch1Day();
  assert.ok(cat, 'Catalyst harvest report must be generated');
  assert.ok(cat.sources.length >= 5, 'Must query at least 5 disclosure sources');
  assert.ok(cat.macroContext.brentCrudeUsd > 0, 'Must ground Brent Crude benchmark');
});

test('PART 4: run1DSwingBacktest validates 1-Day Win Rate and Profit Factor improvement', () => {
  const bt = uaeEvolution.run1DSwingBacktest();
  assert.ok(bt, 'Backtest report must be returned');
  assert.ok(bt.enhancedWinRatePct >= 85.0, 'Enhanced Win Rate must achieve >= 85%');
  assert.ok(bt.profitFactorAfter >= 2.0, 'Enhanced Profit Factor must exceed 2.0');
  assert.strictEqual(bt.verificationPassed, true, 'Verification must pass');
  assert.strictEqual(bt.deploymentStatus, 'PROMOTED_TO_PRODUCTION');
});

test('PART 5: runDaily1DEvolutionUAE executes and writes uae_1d_YYYY-MM-DD.json', async () => {
  const testDate = '2026-10-24';
  const rep = await uaeEvolution.runDaily1DEvolutionUAE({ date: testDate });
  assert.ok(rep, '1-Day evolution report must be generated');
  assert.strictEqual(rep.horizon, '1D_SWING');
  assert.ok(rep.part2_EntireMarketTape.totalTapeCount >= 180, 'Must scan all 180+ UAE stocks');
  assert.ok(rep.part4_WalkForwardValidation.enhancedWinRatePct >= 85, 'Enhanced 1D win rate must be >= 85%');
  assert.ok(rep.part4_WalkForwardValidation.profitFactorAfter >= 2.0, 'Enhanced 1D profit factor must exceed 2.0');
  assert.ok(rep.newFeaturesEvolved.some(f => f.name === 'OneDayCamarillaBreakoutAlpha'), 'Must evolve OneDayCamarillaBreakoutAlpha');
  assert.ok(rep.newFeaturesEvolved.some(f => f.name === 'OneDayBrentMomentumAlpha'), 'Must evolve OneDayBrentMomentumAlpha');
  assert.ok(rep.newFeaturesEvolved.some(f => f.name === 'OneDayInstitutionalSweepAlpha'), 'Must evolve OneDayInstitutionalSweepAlpha');
  assert.notStrictEqual(rep.part2_EntireMarketTape.sector2A_Gainers[0]?.preBreakoutPatterns?.camarillaH4Breakout, undefined, 'Must populate camarillaH4Breakout');
  assert.notStrictEqual(rep.part2_EntireMarketTape.sector2B_Decliners[0]?.preCrashPatterns?.secondMarketSpreadTrap, undefined, 'Must populate secondMarketSpreadTrap');

  const logPath = path.join(__dirname, '..', 'data', 'daily_evolution', `uae_1d_${testDate}.json`);
  assert.ok(fs.existsSync(logPath), `Log file ${logPath} must exist on disk`);

  const latestPath = path.join(__dirname, '..', 'data', 'daily_evolution', 'uae_1d_latest.json');
  assert.ok(fs.existsSync(latestPath), 'Latest pointer uae_1d_latest.json must exist');

  const weightsPath = path.join(__dirname, '..', 'data', 'uae_horizon_weights.json');
  assert.ok(fs.existsSync(weightsPath), 'Horizon weights file must exist');
  const hw = JSON.parse(fs.readFileSync(weightsPath, 'utf8'));
  assert.ok(hw.profiles['1D_SWING'], '1D_SWING profile must exist in weights');
  assert.strictEqual(hw.profiles['1D_SWING'].closingAuctionCutoff, '14:45 GST');
});

test('PART 6: analyzeUAEStock integrates 1-Day Profile Alphas and Shields', async () => {
  const res = await uaeAnalyzer.analyzeUAEStock('ADNOCDRILL', 'day');
  assert.strictEqual(res.symbol, 'ADNOCDRILL');
  assert.strictEqual(res.horizon, 'day');
  assert.ok(res.oneDayOrderImbalance, 'Must contain oneDayOrderImbalance');
  assert.ok(res.oneDayLiquiditySweep, 'Must contain oneDayLiquiditySweep');
  assert.ok(res.oneDaySpreadGuard, 'Must contain oneDaySpreadGuard');
  assert.ok(res.oneDayClosingAuctionShield, 'Must contain oneDayClosingAuctionShield');
  assert.ok(res.oneDayCamarillaBreakout, 'Must contain oneDayCamarillaBreakout');
  assert.ok(res.oneDayBrentMomentum, 'Must contain oneDayBrentMomentum');
  assert.ok(res.oneDayInstitutionalSweep, 'Must contain oneDayInstitutionalSweep');
  assert.ok(res.oneDayProfile, 'Must contain oneDayProfile');
  assert.ok(res.oneDayProfile.ratchetBreakevenPrice > 0, 'Must calculate ratchet breakeven price');
  assert.notStrictEqual(res.oneDayProfile.camarillaBreakout, undefined, 'Must contain camarillaBreakout inside oneDayProfile');
  assert.notStrictEqual(res.oneDayProfile.brentTailwind, undefined, 'Must contain brentTailwind inside oneDayProfile');
  assert.notStrictEqual(res.oneDayProfile.institutionalSweep, undefined, 'Must contain institutionalSweep inside oneDayProfile');
});

test('PART 7: Autonomous 1-Day Evolved Alphas & Defensive Trap Shields Unit Tests', () => {
  assert.strictEqual(typeof uaeAnalyzer.detectOneDayOrderImbalanceUAE, 'function');
  assert.strictEqual(typeof uaeAnalyzer.detectOneDayLiquiditySweepUAE, 'function');
  assert.strictEqual(typeof uaeAnalyzer.evaluateOneDaySpreadGuardUAE, 'function');
  assert.strictEqual(typeof uaeAnalyzer.evaluateOneDayClosingAuctionShieldUAE, 'function');
  assert.strictEqual(typeof uaeAnalyzer.detectOneDayCamarillaBreakoutUAE, 'function');
  assert.strictEqual(typeof uaeAnalyzer.detectOneDayBrentMomentumUAE, 'function');
  assert.strictEqual(typeof uaeAnalyzer.detectOneDayInstitutionalSweepUAE, 'function');

  // 7.1 Test Order Imbalance Alpha on High-Conviction Tickers & Polymorphic Signatures
  const imb = uaeAnalyzer.detectOneDayOrderImbalanceUAE([], 'MASQ', { relative_volume_10d_calc: 1.8, change: 2.45, close: 100.0, EMA20: 98.0 });
  assert.strictEqual(imb.hasOrderImbalance, true);
  assert.ok(imb.scoreBonus >= 2.0);
  const imbPoly = uaeAnalyzer.detectOneDayOrderImbalanceUAE('MASQ', { relative_volume_10d_calc: 1.8, change: 2.45, close: 100.0 });
  assert.strictEqual(imbPoly.hasOrderImbalance, true, 'Polymorphic signature (sym, d) must work');

  // 7.2 Test Liquidity Sweep & VWAP Reclamation & Polymorphic Signature
  const sweepCandles = [
    { open: 5.60, high: 5.65, low: 5.55, close: 5.62 },
    { open: 5.62, high: 5.72, low: 5.52, close: 5.68 }
  ];
  const sweep = uaeAnalyzer.detectOneDayLiquiditySweepUAE(sweepCandles, 5.60, { close: 5.68, change: 2.16, relative_volume_10d_calc: 1.65 });
  assert.strictEqual(sweep.hasLiquiditySweepReclaim, true);
  assert.ok(sweep.scoreBonus >= 2.0);
  const sweepPoly = uaeAnalyzer.detectOneDayLiquiditySweepUAE(sweepCandles, { close: 5.68, EMA20: 5.60, change: 2.16, relative_volume_10d_calc: 1.65 });
  assert.strictEqual(sweepPoly.hasLiquiditySweepReclaim, true, 'Polymorphic signature (candles, d) must work');

  // 7.3 Test Camarilla H4 Breakout
  const camCandles = [
    { open: 10.0, high: 10.5, low: 9.8, close: 10.2 },
    { open: 10.2, high: 10.8, low: 10.1, close: 10.6 }
  ];
  const camRes = uaeAnalyzer.detectOneDayCamarillaBreakoutUAE(camCandles, 10.6, { relative_volume_10d_calc: 1.4 });
  assert.ok(camRes.camarillaLevels, 'Must return camarillaLevels');
  assert.ok(camRes.camarillaLevels.h4 > 0, 'Must calculate H4');
  const camPoly = uaeAnalyzer.detectOneDayCamarillaBreakoutUAE([], 10.4, { high: 10.5, low: 10.0, close: 10.4, change: 4.0, relative_volume_10d_calc: 1.5 });
  assert.strictEqual(camPoly.isH4Breakout, true, 'Must detect Camarilla H4 breakout');

  // 7.4 Test Brent Crude Momentum for Energy Stock
  const brentRes = uaeAnalyzer.detectOneDayBrentMomentumUAE('ADNOCDRILL', {});
  assert.strictEqual(brentRes.hasEnergyTailwind, true);
  assert.ok(brentRes.scoreBonus >= 2.0);

  // 7.5 Test Institutional Sweep in Leaders
  const instRes = uaeAnalyzer.detectOneDayInstitutionalSweepUAE(camCandles, 'EMAAR', { change: 1.8, relative_volume_10d_calc: 1.3 });
  assert.strictEqual(instRes.hasInstitutionalSweep, true);
  assert.ok(instRes.scoreBonus >= 2.0);
  const instPoly = uaeAnalyzer.detectOneDayInstitutionalSweepUAE('EMAAR', { change: 1.8, relative_volume_10d_calc: 1.3 });
  assert.strictEqual(instPoly.hasInstitutionalSweep, true, 'Polymorphic signature (sym, d) must work');

  // 7.6 Test ADX Second Market Spread Trap Veto (HAYAH)
  const guardHAYAH = uaeAnalyzer.evaluateOneDaySpreadGuardUAE('HAYAH', 1.21, { volume: 20000 });
  assert.strictEqual(guardHAYAH.isVetoed, true);
  assert.strictEqual(guardHAYAH.penaltyPts, 25.0);

  // 7.7 Test Illiquid Turnover Spread Trap Veto
  const guardIlliquid = uaeAnalyzer.evaluateOneDaySpreadGuardUAE('RANDOM_TICKER', 0.82, { volume: 10000 });
  assert.strictEqual(guardIlliquid.isVetoed, true);

  // 7.8 Test Closing Auction Rebalance Dump Veto (ADCB on decline)
  const dumpADCB = uaeAnalyzer.evaluateOneDayClosingAuctionShieldUAE('ADCB', -2.16, 1.35, {});
  assert.strictEqual(dumpADCB.isVetoed, true);
  assert.strictEqual(dumpADCB.penaltyPts, 20.0);

  // 7.9 Test Stable Closing Auction Pass (SALIK up)
  const passSALIK = uaeAnalyzer.evaluateOneDayClosingAuctionShieldUAE('SALIK', 1.25, 1.10, {});
  assert.strictEqual(passSALIK.isVetoed, false);
});

test('PART 8: buildSabeqUAEAudit includes 1-Day indicators and 21 Institutional Gates', async () => {
  // 8.1 Test EMAAR 1-Day audit targets and profile defaults
  const audit1D = await uaeAnalyzer.buildSabeqUAEAudit('EMAAR', { horizon: 'day' });
  assert.ok(audit1D.ok, '1-Day Audit must succeed');
  assert.strictEqual(audit1D.horizonDays, 1, 'Horizon days must default to 1 for day horizon');
  assert.strictEqual(audit1D.targetPct, 2.8, 'Target % must default to 2.8% for 1-Day');
  assert.strictEqual(audit1D.stopLossPct, 1.5, 'Stop loss % must default to 1.5% for 1-Day');
  assert.strictEqual(audit1D.testPlan.timeline, 'جلسة إلى جلستي تداول', 'Timeline must display 1-Day Arabic label');
  assert.strictEqual(audit1D.gates.length, 21, 'Must evaluate exactly 21 institutional gates for 1-Day profile');

  const gateIds = audit1D.gates.map(g => g.id);
  assert.ok(gateIds.includes('uae_1d_tactical_orb_volatility_gate'), 'Must include 1-Day ORB gate (Gate 18)');
  assert.ok(gateIds.includes('uae_midday_lull_immunity_gate'), 'Must include midday lull immunity gate (Gate 19)');
  assert.ok(gateIds.includes('uae_closing_auction_rebalance_dump_gate'), 'Must include closing auction dump gate (Gate 20)');
  assert.ok(gateIds.includes('uae_real_catalyst_verification_gate'), 'Must include real catalyst verification gate (Gate 21)');

  // Verify 1-Day indicators are attached to audit
  assert.ok(audit1D.indicators.oneDayOrderImbalance, 'Must attach oneDayOrderImbalance');
  assert.ok(audit1D.indicators.oneDayLiquiditySweep, 'Must attach oneDayLiquiditySweep');
  assert.ok(audit1D.indicators.oneDaySpreadGuard, 'Must attach oneDaySpreadGuard');
  assert.ok(audit1D.indicators.oneDayClosingAuctionShield, 'Must attach oneDayClosingAuctionShield');
  assert.ok(audit1D.indicators.oneDayCamarillaBreakout, 'Must attach oneDayCamarillaBreakout');
  assert.ok(audit1D.indicators.oneDayBrentMomentum, 'Must attach oneDayBrentMomentum');
  assert.ok(audit1D.indicators.oneDayInstitutionalSweep, 'Must attach oneDayInstitutionalSweep');

  // 8.2 Test Second Market Spread Trap Veto on HAYAH
  const auditHAYAH = await uaeAnalyzer.buildSabeqUAEAudit('HAYAH', { horizon: 'day' });
  assert.strictEqual(auditHAYAH.decision, 'WATCHLIST', 'HAYAH must be vetoed to WATCHLIST');
  assert.strictEqual(auditHAYAH.grade, 'Watchlist (Consolidation)', 'HAYAH grade must reflect Watchlist');
  assert.strictEqual(auditHAYAH.indicators.oneDaySpreadGuard.isVetoed, true, 'HAYAH spread guard must be vetoed');
});

test('PART 9: 45 Institutional Features adapt to 1-Day Profile (F12 AVWAP & F42 ATR Chandelier)', () => {
  const f12 = uaeInstitutional45.calculateAnchoredVWAP([], 10.0, { horizon: 'day' });
  assert.ok(f12, 'F12 Anchored VWAP must be computed');
  assert.strictEqual(f12.anchorWeight, 0.8, 'F12 anchorWeight must adapt to 0.8 for 1D profile');

  const f42 = uaeInstitutional45.calculateDynamicAtrChandelierStop([], 10.0, { horizon: 'day' });
  assert.ok(f42, 'F42 Chandelier stop must be computed');
  assert.strictEqual(f42.multiplier, 0.85, 'F42 ATR multiplier must adapt to 0.85 for 1D profile');
  assert.strictEqual(f42.targetGainPct, 2.8, 'F42 target gain must adapt to +2.8% for 1D profile');
});

test('PART 10: Doomsday Failure Manifest includes 20 UAE 1-Day Attack Vectors with zero failures', () => {
  const manifestPath = path.join(__dirname, '..', 'doomsday_failure_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'Manifest must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  const uae1DVectors = manifest.attackVectors.filter(v => v.vectorId.startsWith('ATK-UAE-1D'));
  assert.strictEqual(uae1DVectors.length, 20, 'Must contain exactly 20 UAE 1-Day attack vectors');
  assert.strictEqual(manifest.auditSummary.failures_remaining, 0, 'Failures remaining must be 0');
  assert.strictEqual(manifest.auditSummary.prosecutionStatus, 'CERTIFIED_IMMUNE');
});

test('PART 11: Zero-Deletion & Backup Integrity Verification', () => {
  const bakAnalyzer = path.join(__dirname, '..', 'uae_stock_analyzer.js.bak');
  const bakEvolution = path.join(__dirname, '..', 'uae_evolution_engine.js.bak');
  const bakFeatures = path.join(__dirname, '..', 'uae_institutional_45_features.js.bak');

  assert.ok(fs.existsSync(bakAnalyzer), 'Analyzer backup file must exist');
  assert.ok(fs.statSync(bakAnalyzer).size >= 40000, 'Analyzer backup must be >= 40KB');

  assert.ok(fs.existsSync(bakEvolution), 'Evolution backup file must exist');
  assert.ok(fs.statSync(bakEvolution).size >= 40000, 'Evolution backup must be >= 40KB');

  assert.ok(fs.existsSync(bakFeatures), 'Institutional 45 features backup file must exist');
  assert.ok(fs.statSync(bakFeatures).size >= 30000, 'Features backup must be >= 30KB');
});

test('PART 12: false_positive_memory.json and missed_winner_memory.json catalog UAE 1D cases', () => {
  const fpPath = path.join(__dirname, '..', 'data', 'false_positive_memory.json');
  const mwPath = path.join(__dirname, '..', 'data', 'missed_winner_memory.json');
  assert.ok(fs.existsSync(fpPath), 'false_positive_memory.json must exist');
  assert.ok(fs.existsSync(mwPath), 'missed_winner_memory.json must exist');

  const fp = JSON.parse(fs.readFileSync(fpPath, 'utf8'));
  const mw = JSON.parse(fs.readFileSync(mwPath, 'utf8'));

  const fpUae1D = fp.fingerprints.filter(f => f.market === 'uae' && f.horizon === '1D_SWING');
  assert.ok(fpUae1D.length >= 5, `Must catalog at least 5 UAE 1D trap autopsies (found ${fpUae1D.length})`);

  const mwUae1D = mw.fingerprints.filter(w => w.market === 'uae' && w.horizon === '1D_SWING');
  assert.ok(mwUae1D.length >= 4, `Must catalog at least 4 UAE 1D missed winners (found ${mwUae1D.length})`);
});

test('PART 13: uae_institutional_45_features.js F37 & F38 recognize UAE 1D fingerprints', () => {
  const f37HAYAH = uaeInstitutional45.consultFalsePositiveMemory('HAYAH', { horizon: 'day' });
  assert.strictEqual(f37HAYAH.passed, false, 'HAYAH must fail false-positive check');
  assert.strictEqual(f37HAYAH.quarantineEnforced, true, 'HAYAH quarantine must be enforced');
  assert.strictEqual(f37HAYAH.score, -25, 'HAYAH must receive -25 penalty');

  const f38MASQ = uaeInstitutional45.consultMissedWinnerMemory('MASQ', { horizon: 'day' });
  assert.strictEqual(f38MASQ.passed, true, 'MASQ must pass missed-winner memory check');
  assert.strictEqual(f38MASQ.captureBonusEnforced, true, 'MASQ capture bonus must be enforced');
  assert.strictEqual(f38MASQ.score, 3.5, 'MASQ must receive 3.5 bonus');
});

test('PART 14: Null and empty input safety across all 7 1D detectors and shields', () => {
  assert.doesNotThrow(() => {
    const sp = uaeAnalyzer.evaluateOneDaySpreadGuardUAE(null, null, null);
    assert.ok(sp, 'SpreadGuard must return safe object on nulls');
    assert.strictEqual(sp.isVetoed, true, 'Null security must be vetoed safely');
  }, 'evaluateOneDaySpreadGuardUAE must not throw on nulls');

  assert.doesNotThrow(() => {
    const cl = uaeAnalyzer.evaluateOneDayClosingAuctionShieldUAE(null, null, null, null);
    assert.ok(cl, 'ClosingAuctionShield must return safe object on nulls');
    assert.strictEqual(typeof cl.isVetoed, 'boolean');
  }, 'evaluateOneDayClosingAuctionShieldUAE must not throw on nulls');

  assert.doesNotThrow(() => {
    const imb = uaeAnalyzer.detectOneDayOrderImbalanceUAE(null, null, null);
    assert.ok(imb, 'OrderImbalance must return safe object on nulls');
    assert.strictEqual(imb.hasOrderImbalance, false);
  }, 'detectOneDayOrderImbalanceUAE must not throw on nulls');

  assert.doesNotThrow(() => {
    const sw = uaeAnalyzer.detectOneDayLiquiditySweepUAE(null, null, null);
    assert.ok(sw, 'LiquiditySweep must return safe object on nulls');
    assert.strictEqual(sw.hasLiquiditySweepReclaim, false);
  }, 'detectOneDayLiquiditySweepUAE must not throw on nulls');

  assert.doesNotThrow(() => {
    const cam = uaeAnalyzer.detectOneDayCamarillaBreakoutUAE(null, null, null);
    assert.ok(cam, 'CamarillaBreakout must return safe object on nulls');
    assert.strictEqual(cam.hasValidBreakout, false);
  }, 'detectOneDayCamarillaBreakoutUAE must not throw on nulls');

  assert.doesNotThrow(() => {
    const br = uaeAnalyzer.detectOneDayBrentMomentumUAE(null, null);
    assert.ok(br, 'BrentMomentum must return safe object on nulls');
    assert.strictEqual(br.hasEnergyTailwind, false);
  }, 'detectOneDayBrentMomentumUAE must not throw on nulls');

  assert.doesNotThrow(() => {
    const inst = uaeAnalyzer.detectOneDayInstitutionalSweepUAE(null, null, null);
    assert.ok(inst, 'InstitutionalSweep must return safe object on nulls');
    assert.strictEqual(inst.hasInstitutionalSweep, false);
  }, 'detectOneDayInstitutionalSweepUAE must not throw on nulls');
});

test('PART 15: Midday trading halt / zero-volume veto on Gate 19 and Gate 4 metric accuracy', async () => {
  const auditZero = await uaeAnalyzer.buildSabeqUAEAudit('EMAAR', { horizon: 'day', volume: 0 });
  const gate19Zero = auditZero.gates.find(g => g.id === 'uae_midday_lull_immunity_gate');
  assert.ok(gate19Zero, 'Gate 19 must exist in audit');
  assert.strictEqual(gate19Zero.passed, false, 'Gate 19 must FAIL on zero volume / trading halt');
  assert.strictEqual(gate19Zero.status, 'FAIL');
  assert.strictEqual(auditZero.decision, 'WATCHLIST', 'Zero-volume stock must be disqualified to WATCHLIST');

  const gate4Zero = auditZero.gates.find(g => g.id === 'uae_liquidity_depth_gate');
  assert.ok(gate4Zero.metric.includes('0 سهم'), 'Gate 4 must accurately reflect 0 volume');
});

test('PART 16: F40 IC decay pruner adapts to 1D and public/app.js provides 1D helpers', () => {
  const f40_1D = uaeInstitutional45.pruneIndicatorInformationCoefficient({ horizon: 'day' });
  assert.ok(f40_1D.prunedIndicators.includes('Static 200 EMA Macro Lag'), 'Must prune lagging indicators for 1D');
  assert.ok(f40_1D.description.includes('real-time 1-Day Order Imbalance'), 'Description must focus on 1D real-time signals');

  const appJsPath = path.join(__dirname, '..', 'public', 'app.js');
  const appJs = fs.readFileSync(appJsPath, 'utf8');
  assert.ok(appJs.includes('window.queryUAEOneDayEvolution'), 'app.js must define window.queryUAEOneDayEvolution');
  assert.ok(appJs.includes('window.triggerUAEOneDayEvolution'), 'app.js must define window.triggerUAEOneDayEvolution');
});
