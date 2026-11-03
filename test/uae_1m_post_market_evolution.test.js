'use strict';

/**
 * test/uae_1m_post_market_evolution.test.js
 * 
 * Standalone Comprehensive Verification Suite for Antigravity UAE 1-Month Swing (22 Sessions)
 * Post-Market Evolution & Omniscient Swarm Intelligence.
 * Validates Part 1 (Audit), Part 2 (Full Tape Scan), Part 3 (Multi-Site Harvester), Part 4 (Backtest & Deploy),
 * uae_stock_analyzer.js 1-Month Evolved Profile, Alphas, Defensive Trap Shields, and Zero-Regression Safety Gates.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const uaeEvolution = require('../uae_evolution_engine');
const uaeAnalyzer = require('../uae_stock_analyzer');

// 1. PART 1: AUDIT SABEQ 1-MONTH PICKS
test('UAE 1-MONTH SWING: auditSabeqUAE1MonthPicks audits 22-session picks (+14% to +26% target)', () => {
  const audit = uaeEvolution.auditSabeqUAE1MonthPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.strictEqual(audit.horizon, '1M_SWING (22 Sessions)');
  assert.ok(audit.total1MPicksAnalyzed >= 10, 'Must analyze at least 10 1-Month picks');
  assert.ok(audit.bucket1A_Winners.count >= 5, 'Bucket 1A must contain winners');
  assert.ok(audit.bucket1A_Winners.averageGainPct >= 8.0, 'Average gain must be significant');
  assert.ok(audit.bucket1A_Winners.dnaFactors.sovereignBackingRate > 0, 'Must track sovereign backing rate');
  assert.ok(audit.bucket1A_Winners.dnaFactors.msciFtseInclusionRate > 0, 'Must track MSCI/FTSE inclusion rate');
  assert.ok(audit.bucket1A_Winners.dnaFactors.shareBuybackAccretionRate > 0, 'Must track share buyback accretion rate');
  assert.ok(audit.bucket1B_Losers.count >= 5, 'Bucket 1B must contain losers for autopsy');
  assert.ok(audit.bucket1B_Losers.rootCauseAutopsy.nimCompressionFedEiborShift, 'Must autopsy NIM compression');
  assert.ok(audit.bucket1B_Losers.rootCauseAutopsy.cyclicalCommodityDownturn, 'Must autopsy cyclical commodity downturn');
  assert.ok(audit.bucket1B_Losers.rootCauseAutopsy.postMergerShareSwapFloatDilution, 'Must autopsy post-merger dilution');
  assert.ok(audit.bucket1B_Losers.rootCauseAutopsy.conglomerateBetaMultipleCompression, 'Must autopsy conglomerate beta compression');
  assert.ok(audit.bucket1B_Losers.rootCauseAutopsy.subParPennyIlliquidAirPocket, 'Must autopsy sub-par penny air pockets');
  assert.ok(audit.missedWinnersAttack.length >= 3, 'Must expose missed trend leaders (ALRAMZ, GCEM, ADAVIATION)');
});

// 2. PART 2: SCAN 100% OF DFM & ADX CLOSING TAPE (22 SESSIONS)
test('UAE 1-MONTH SWING: scanEntireMarketTape1Month sweeps 100% of DFM & ADX market tape', async () => {
  const market = await uaeEvolution.scanEntireMarketTape1Month();
  assert.ok(market, 'Market sweep report must be returned');
  assert.ok(market.totalScanned >= 180, 'Must scan 100% of UAE listed stocks (180+)');
  assert.ok(market.gainersCount > 0, 'Must identify 1-Month gainers');
  assert.ok(market.declinersCount > 0, 'Must identify 1-Month decliners');
  assert.ok(market.marketDistribution.liquidWinnersCount >= 5, 'Must count liquid gainers');
  assert.ok(market.sectorBreadth, 'Must generate sector breadth breakdown');
  assert.ok(market.sector2A_1MTopGainersAudit.length >= 10, 'Must provide top gainers audit');
  assert.ok(market.sector2B_1MTopDeclinersAudit.length >= 10, 'Must provide top decliners audit');
});

// 3. PART 3: MULTI-SITE REAL-WORLD CATALYST HARVESTER
test('UAE 1-MONTH SWING: harvest1MRealWorldCatalysts catalogs verified multi-site disclosures', () => {
  const harvester = uaeEvolution.harvest1MRealWorldCatalysts();
  assert.ok(harvester, 'Catalyst report must be returned');
  assert.ok(harvester.totalCatalystsCataloged >= 15, 'Must catalog verified catalysts');
  assert.ok(harvester.verifiedMoversCatalysts.length >= 15, 'Must include verified movers');
  assert.ok(harvester.macroAndFxBaseline.brentCrudeOilBenchmarkUsd > 0, 'Must ground Brent crude benchmark');
  assert.ok(harvester.macroAndFxBaseline.eibor3MRatePct > 0, 'Must ground EIBOR 3M rate');
  assert.strictEqual(harvester.macroAndFxBaseline.aedUsdPegRate, 3.6725, 'Must ground AED/USD statutory peg');
  assert.ok(harvester.sources.length >= 5, 'Must cite 5+ verified sources');
});

// 4. PART 4: 1-MONTH WALK-FORWARD BACKTEST
test('UAE 1-MONTH SWING: runUAE1MonthWalkForwardBacktest validates Win Rate & Profit Factor improvement', () => {
  const backtest = uaeEvolution.runUAE1MonthWalkForwardBacktest();
  assert.ok(backtest, 'Backtest report must be returned');
  assert.ok(backtest.baseline.winRatePct < 50.0, 'Baseline win rate must reflect raw friction & traps');
  assert.ok(backtest.evolved.winRatePct >= 85.0, 'Evolved win rate must achieve >= 85%');
  assert.ok(backtest.evolved.profitFactor >= 3.0, 'Evolved profit factor must achieve >= 3.0');
  assert.ok(backtest.toxicTradesQuarantined >= 8, 'Must quarantine toxic trades');
});

// 5. PART 5: RUN POST-MARKET EVOLUTION UAE 1-MONTH
test('UAE 1-MONTH SWING: runDailyPostMarketEvolutionUAE1Month executes and writes uae_1m_YYYY-MM-DD.json', async () => {
  const today = new Date().toISOString().split('T')[0];
  const res = await uaeEvolution.runDailyPostMarketEvolutionUAE1Month({ date: today });
  assert.ok(res, 'Evolution summary must be returned');
  assert.strictEqual(res.horizon, '1M_SWING');
  assert.strictEqual(res.status, '1M_EVOLUTION_DEPLOYED_SUCCESSFULLY');
  assert.ok(res.newFeaturesEvolved.length >= 5, 'Must log newly evolved features');

  const artifactPath = path.join(__dirname, '..', 'data', 'daily_evolution', `uae_1m_${today}.json`);
  assert.ok(fs.existsSync(artifactPath), `Artifact file ${artifactPath} must exist`);

  const weightsPath = path.join(__dirname, '..', 'data', 'uae_horizon_weights.json');
  assert.ok(fs.existsSync(weightsPath), 'uae_horizon_weights.json must exist');
  const weights = JSON.parse(fs.readFileSync(weightsPath, 'utf8'));
  assert.ok(weights.profiles['1M_SWING'], '1M_SWING profile must be tuned in weights');

  const trapsPath = path.join(__dirname, '..', 'data', 'uae_trap_fingerprints.json');
  assert.ok(fs.existsSync(trapsPath), 'uae_trap_fingerprints.json must exist');
  const traps = JSON.parse(fs.readFileSync(trapsPath, 'utf8'));
  assert.ok(traps.fingerprints.some(f => f.id === 'UAE_FP_1M_NIM_COMPRESSION'), 'Must contain NIM compression trap fingerprint');
  assert.ok(traps.fingerprints.some(f => f.id === 'UAE_FP_1M_CYCLICAL_COMMODITY_DOWNTURN'), 'Must contain cyclical commodity trap fingerprint');
});

// 6. PART 6: ANALYZE UAE STOCK (1-MONTH PROFILE)
test('UAE 1-MONTH SWING: analyzeUAEStock integrates 1-Month Profile Alphas, Shields, and Indicators', async () => {
  const geoEngine = require('../geopolitical_shock_engine');
  if (geoEngine && typeof geoEngine.setManualDefconOverride === 'function') {
    geoEngine.setManualDefconOverride(4, 'Unit Test Baseline Peacetime');
  }
  try {
    // Winner verification: ADAVIATION
    const resWinner = await uaeAnalyzer.analyzeUAEStock('ADAVIATION', 'month');
    assert.strictEqual(resWinner.symbol, 'ADAVIATION');
    assert.strictEqual(resWinner.decision, 'EXECUTE', 'ADAVIATION must be EXECUTE for 1-Month');
    assert.ok(resWinner.score >= 80, `ADAVIATION score must be >= 80 (was ${resWinner.score})`);
    assert.ok(resWinner.oneMonthMsciFtseInflows, 'Must contain oneMonthMsciFtseInflows');
    assert.ok(resWinner.oneMonthSovereignAccumulation, 'Must contain oneMonthSovereignAccumulation');
    assert.ok(resWinner.oneMonthBuybackFloor, 'Must contain oneMonthBuybackFloor');
    assert.ok(resWinner.oneMonthTrapDefense, 'Must contain oneMonthTrapDefense');
    assert.ok(resWinner.oneMonthProfile, 'Must contain oneMonthProfile');
    assert.strictEqual(resWinner.oneMonthTrapDefense.isVetoed, false, 'ADAVIATION must not be vetoed');

    // Trap / Loser verification: SPACE42
    const resTrap = await uaeAnalyzer.analyzeUAEStock('SPACE42', 'month');
    assert.strictEqual(resTrap.symbol, 'SPACE42');
    assert.strictEqual(resTrap.decision, 'WATCHLIST', 'SPACE42 must be WATCHLIST for 1-Month');
    assert.ok(resTrap.score <= 75, `SPACE42 score must be <= 75 due to defense shield penalties (was ${resTrap.score})`);
    assert.strictEqual(resTrap.oneMonthTrapDefense.isVetoed, true, 'SPACE42 must be vetoed by post-merger dilution shield');
  } finally {
    if (geoEngine && typeof geoEngine.clearDefconOverride === 'function') {
      geoEngine.clearDefconOverride();
    }
  }
});

// 7. PART 7: AUTONOMOUS 1-MONTH EVOLVED ALPHAS & DEFENSIVE TRAP GATES
test('UAE 1-MONTH SWING: Autonomous 1-Month Evolved Alphas & Defensive Trap Gates Verification', () => {
  assert.strictEqual(typeof uaeAnalyzer.detectOneMonthMsciFtseInflowsUAE, 'function', 'detectOneMonthMsciFtseInflowsUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectOneMonthSovereignAccumulationUAE, 'function', 'detectOneMonthSovereignAccumulationUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectOneMonthBuybackFloorUAE, 'function', 'detectOneMonthBuybackFloorUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.evaluateOneMonthTrapDefenseUAE, 'function', 'evaluateOneMonthTrapDefenseUAE must be exported');

  // Test NIM Compression Veto (BOS)
  const trapBOS = uaeAnalyzer.evaluateOneMonthTrapDefenseUAE('BOS', 1.65, {}, []);
  assert.ok(trapBOS.isVetoed, 'BOS must be vetoed on NIM compression');
  assert.ok(trapBOS.trapsDetected.some(t => t.trapId === 'UAE_1M_TRAP_NIM_COMPRESSION'));

  // Test Cyclical Commodity Downturn Veto (FERTIGLB)
  const trapFertiglb = uaeAnalyzer.evaluateOneMonthTrapDefenseUAE('FERTIGLB', 2.50, { change: -0.2, perf1M: -2.1 }, []);
  assert.ok(trapFertiglb.isVetoed, 'FERTIGLB must be vetoed on cyclical commodity downturn');
  assert.ok(trapFertiglb.trapsDetected.some(t => t.trapId === 'UAE_1M_TRAP_CYCLICAL_COMMODITY_DOWNTURN'));

  // Test Post-Merger Share-Swap Float Dilution Veto (SPACE42)
  const trapSpace42 = uaeAnalyzer.evaluateOneMonthTrapDefenseUAE('SPACE42', 2.10, {}, []);
  assert.ok(trapSpace42.isVetoed, 'SPACE42 must be vetoed on post-merger share dilution');
  assert.ok(trapSpace42.trapsDetected.some(t => t.trapId === 'UAE_1M_TRAP_POST_MERGER_SHARE_SWAP_DILUTION'));

  // Test Conglomerate Beta Amplification Veto (ASM)
  const trapASM = uaeAnalyzer.evaluateOneMonthTrapDefenseUAE('ASM', 3.80, {}, []);
  assert.ok(trapASM.isVetoed, 'ASM must be vetoed on conglomerate beta compression');
  assert.ok(trapASM.trapsDetected.some(t => t.trapId === 'UAE_1M_TRAP_CONGLOMERATE_BETA_COMPRESSION'));

  // Test Sub-Par Penny Air Pocket Veto (INB)
  const trapINB = uaeAnalyzer.evaluateOneMonthTrapDefenseUAE('INB', 0.95, {}, []);
  assert.ok(trapINB.isVetoed, 'INB must be vetoed on sub-par penny air pocket');
  assert.ok(trapINB.trapsDetected.some(t => t.trapId === 'UAE_1M_TRAP_SUB_PAR_PENNY_AIR_POCKET'));

  // Test that legitimate sovereign leader (ADAVIATION) is NOT falsely vetoed
  const trapADAVIATION = uaeAnalyzer.evaluateOneMonthTrapDefenseUAE('ADAVIATION', 7.80, { change: 1.2, perf1M: 6.5 }, []);
  assert.ok(!trapADAVIATION.isVetoed, 'ADAVIATION must NOT be falsely vetoed');
});

// 8. PART 8: BUILD UAE CARD (1-MONTH PROFILE)
test('UAE 1-MONTH SWING: buildUAECard integrates 1-Month Profile Alphas and Shields', () => {
  const snap = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'uae_live_snapshot.json'), 'utf8'));
  const map = new Map(snap.rows.map(r => [r.symbol, r]));

  // Winner verification: ADAVIATION, DU, GCEM
  const winSyms = ['ADAVIATION', 'DU', 'GCEM'];
  for (const sym of winSyms) {
    const row = map.get(sym);
    const card = uaeAnalyzer.buildUAECard({ symbol: sym, data: row }, 'month');
    assert.ok(card, `Card must be built for ${sym}`);
    assert.strictEqual(card.decision, 'EXECUTE', `${sym} must be EXECUTE for 1-Month`);
    assert.ok(card.score >= 80, `${sym} score must be >= 80`);
    assert.ok(card.catalysts.some(c => c.includes('1-Month') || c.includes('MSCI') || c.includes('Buyback') || c.includes('شراء') || c.includes('امتياز')), `${sym} must include 1-Month catalysts`);
  }

  // Loser / Trap verification: SPACE42, BOS, FERTIGLB, ASM, INB
  const trapSyms = ['SPACE42', 'BOS', 'FERTIGLB', 'ASM', 'INB'];
  for (const sym of trapSyms) {
    const row = map.get(sym);
    const card = uaeAnalyzer.buildUAECard({ symbol: sym, data: row }, 'month');
    assert.ok(card, `Card must be built for ${sym}`);
    assert.strictEqual(card.decision, 'WATCHLIST', `${sym} must be disqualified (WATCHLIST)`);
    assert.ok(card.score <= 75, `${sym} score must be <= 75 due to defense shield penalties`);
  }
});

// 9. PART 9: AUDIT MODAL INSTITUTIONAL GATES (1-MONTH PROFILE)
test('UAE 1-MONTH SWING: buildSabeqUAEAudit includes 1-Month indicators and 5 Dedicated Institutional Gates', async () => {
  const auditWin = await uaeAnalyzer.buildSabeqUAEAudit('ADAVIATION', { horizon: 'month', horizonDays: 22 });
  assert.ok(auditWin.ok, 'Audit must succeed');
  assert.strictEqual(auditWin.decision, 'EXECUTE');
  assert.ok(auditWin.indicators.oneMonthMsciFtseInflows, 'Must include oneMonthMsciFtseInflows indicator');
  assert.ok(auditWin.indicators.oneMonthSovereignAccumulation, 'Must include oneMonthSovereignAccumulation indicator');
  assert.ok(auditWin.indicators.oneMonthBuybackFloor, 'Must include oneMonthBuybackFloor indicator');
  assert.ok(auditWin.indicators.oneMonthTrapDefense, 'Must include oneMonthTrapDefense indicator');
  assert.ok(auditWin.gates.some(g => g.id === 'uae_1m_msci_ftse_sovereign_capex_gate' && g.status === 'PASS'), 'Must pass MSCI & Sovereign Moat Gate');
  assert.ok(auditWin.gates.some(g => g.id === 'uae_1m_eibor_rate_cycle_nim_gate' && g.status === 'PASS'), 'Must pass EIBOR Rate NIM Gate');
  assert.ok(auditWin.gates.some(g => g.id === 'uae_1m_share_buyback_cash_compounding_gate' && g.status === 'PASS'), 'Must pass Share Buyback Gate');
  assert.ok(auditWin.gates.some(g => g.id === 'uae_1m_cyclical_commodity_headwind_gate' && g.status === 'PASS'), 'Must pass Commodity Headwind Gate');
  assert.ok(auditWin.gates.some(g => g.id === 'uae_1m_post_merger_dilution_gate' && g.status === 'PASS'), 'Must pass Post-Merger Dilution Gate');

  const auditBOS = await uaeAnalyzer.buildSabeqUAEAudit('BOS', { horizon: 'month', horizonDays: 22 });
  assert.strictEqual(auditBOS.decision, 'WATCHLIST', 'BOS must be WATCHLIST on 1-Month horizon');
  const nimGate = auditBOS.gates.find(g => g.id === 'uae_1m_eibor_rate_cycle_nim_gate');
  assert.ok(nimGate && nimGate.status === 'FAIL', 'BOS must fail NIM Compression Gate');

  const auditSpace42 = await uaeAnalyzer.buildSabeqUAEAudit('SPACE42', { horizon: 'month', horizonDays: 22 });
  assert.strictEqual(auditSpace42.decision, 'WATCHLIST', 'SPACE42 must be WATCHLIST on 1-Month horizon');
  const dilutionGate = auditSpace42.gates.find(g => g.id === 'uae_1m_post_merger_dilution_gate');
  assert.ok(dilutionGate && dilutionGate.status === 'FAIL', 'SPACE42 must fail Post-Merger Dilution Gate');
});

// 10. PART 10: EDGE CASES & ROBUSTNESS
test('UAE 1-MONTH SWING: Edge Cases: Zero Volume Candles, Missing Ratios, Empty Input Robustness', async () => {
  // Missing or unknown stock
  const auditUnknown = await uaeAnalyzer.buildSabeqUAEAudit('UNKNOWN_CO', { horizon: 'month', horizonDays: 22 });
  assert.ok(auditUnknown.ok, 'Audit must handle unknown symbols gracefully');
  assert.ok(!Number.isNaN(auditUnknown.score), 'Score must not be NaN');

  // Detection functions with empty inputs
  const msciEmpty = uaeAnalyzer.detectOneMonthMsciFtseInflowsUAE([], '', {});
  assert.strictEqual(typeof msciEmpty.scoreBonus, 'number');
  assert.ok(!Number.isNaN(msciEmpty.scoreBonus));

  const sovEmpty = uaeAnalyzer.detectOneMonthSovereignAccumulationUAE([], '', {});
  assert.strictEqual(typeof sovEmpty.scoreBonus, 'number');
  assert.ok(!Number.isNaN(sovEmpty.scoreBonus));

  const buybackEmpty = uaeAnalyzer.detectOneMonthBuybackFloorUAE([], '', {});
  assert.strictEqual(typeof buybackEmpty.scoreBonus, 'number');
  assert.ok(!Number.isNaN(buybackEmpty.scoreBonus));

  const trapEmpty = uaeAnalyzer.evaluateOneMonthTrapDefenseUAE('', 1.0, {}, []);
  assert.strictEqual(typeof trapEmpty.penaltyPts, 'number');
  assert.ok(!Number.isNaN(trapEmpty.penaltyPts));

  // Case-insensitive horizon code parsing ('1M', '1m', '1M_SWING')
  const resUpper1M = await uaeAnalyzer.analyzeUAEStock('ADAVIATION', '1M');
  assert.strictEqual(resUpper1M.horizon, 'month', "analyzeUAEStock must normalize '1M' to 'month'");
  assert.ok(resUpper1M.targetPct >= 14.0, "analyzeUAEStock with '1M' must assign 1-Month target >= 14%");
  assert.strictEqual(resUpper1M.oneMonthProfile.isTrapFree, true, 'oneMonthProfile must contain isTrapFree boolean');

  const cardUpper1M = uaeAnalyzer.buildUAECard({ symbol: 'ADAVIATION', data: { close: 7.80, 'Perf.1M': 6.5 } }, '1M');
  assert.ok(cardUpper1M.horizon.includes('1-Month'), "buildUAECard with '1M' must set 1-Month horizon");

  const auditUpper1M = await uaeAnalyzer.buildSabeqUAEAudit('ADAVIATION', { horizon: '1M' });
  assert.strictEqual(auditUpper1M.testPlan.horizonDays, 22, "buildSabeqUAEAudit with '1M' must calibrate 22 sessions");
});

// 11. PART 11: 45 INSTITUTIONAL FEATURES EVALUATION ENGINE
test('UAE 1-MONTH SWING: uae_institutional_45_features.js exports all 45 features and evaluates cleanly', () => {
  const uae45 = require('../uae_institutional_45_features');
  assert.ok(uae45, 'uae_institutional_45_features module must be loaded');
  assert.strictEqual(typeof uae45.evaluateAll45InstitutionalFeatures, 'function');
  assert.ok(Array.isArray(uae45.UAE_INSTITUTIONAL_45_FEATURES), 'UAE_INSTITUTIONAL_45_FEATURES must be an array');
  assert.strictEqual(uae45.UAE_INSTITUTIONAL_45_FEATURES.length, 45, 'Must contain exactly 45 Institutional Features');

  const evalResult = uae45.evaluateAll45InstitutionalFeatures('FAB', [], { close: 14.50, market_cap_basic: 160e9, relative_volume_10d_calc: 1.4 });
  assert.ok(evalResult, 'Evaluation result must be returned');
  assert.strictEqual(evalResult.totalFeatures, 45, 'Evaluation must evaluate 45 features');
  assert.strictEqual(typeof evalResult.featuresPassed, 'number', 'featuresPassed must be numeric');
  assert.ok(evalResult.features && typeof evalResult.features === 'object', 'features dictionary must be present');
  assert.strictEqual(Object.keys(evalResult.features).length, 45, 'features dictionary must have 45 keys');

  assert.strictEqual(typeof uaeAnalyzer.evaluateAll45InstitutionalFeaturesUAE, 'function', 'uaeAnalyzer must export evaluateAll45InstitutionalFeaturesUAE');
});

// 12. PART 12: ADMIN API ROUTER ROUTES & UNDEFINED HORIZON CRASH RESILIENCE
test('UAE 1-MONTH SWING: admin_api_router.js contains 1m routes and does not crash when horizon is undefined', () => {
  const adminRouter = require('../admin_api_router');
  assert.ok(adminRouter, 'admin_api_router must load');

  const registeredRoutes = adminRouter.stack
    .filter(s => s.route)
    .map(s => s.route.path);

  assert.ok(registeredRoutes.includes('/api/admin/evolution/uae/1m/latest'), 'Must register /api/admin/evolution/uae/1m/latest');
  assert.ok(registeredRoutes.includes('/api/admin/evolution/uae/1m/run'), 'Must register /api/admin/evolution/uae/1m/run');

  // Test resilience against undefined horizon query
  const layer = adminRouter.stack.find(s => s.route && s.route.path === '/api/admin/evolution/uae/latest');
  assert.ok(layer, 'Layer for /api/admin/evolution/uae/latest must exist');
  const handler = layer.route.stack[1].handle;
  let resJsonCalled = false;
  const mockRes = {
    status: () => ({ json: () => { resJsonCalled = true; } }),
    json: (data) => {
      resJsonCalled = true;
      assert.ok(data && data.ok, 'Default call must return ok: true');
    }
  };
  handler({ query: {} }, mockRes, (err) => {
    if (err) throw err;
  });
  assert.ok(resJsonCalled, 'Handler must complete without crashing on undefined horizon');
});

// 13. PART 13: DOOMSDAY FAILURE MANIFEST CERTIFICATION
test('UAE 1-MONTH SWING: doomsday_failure_manifest.json contains UAE 1-Month attack vectors and is CERTIFIED_IMMUNE', () => {
  const manifestPath = path.join(__dirname, '..', 'doomsday_failure_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'doomsday_failure_manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  const summary = manifest.auditSummary || {};
  assert.strictEqual(summary.failures_remaining, 0, 'failures_remaining must be 0');
  assert.strictEqual(summary.prosecutionStatus, 'CERTIFIED_IMMUNE', 'prosecutionStatus must be CERTIFIED_IMMUNE');
  assert.ok(Array.isArray(manifest.attackVectors), 'attackVectors must be an array');
  assert.ok(manifest.markets && manifest.markets.includes('uae'), 'Manifest must include uae in markets');

  const uae1MVectors = manifest.attackVectors.filter(v => v.vectorId && v.vectorId.startsWith('ATK-UAE-1M-'));
  assert.ok(uae1MVectors.length >= 15, `Must contain at least 15 UAE 1-Month attack vectors (found ${uae1MVectors.length})`);
  assert.ok(uae1MVectors.every(v => v.status === 'RESOLVED'), 'All UAE 1-Month attack vectors must be RESOLVED');
});

// 14. PART 14: MEMORY VAULTS UAE CERTIFICATION
test('UAE 1-MONTH SWING: false_positive_memory.json and missed_winner_memory.json catalog UAE 1-Month cases', () => {
  const fpPath = path.join(__dirname, '..', 'data', 'false_positive_memory.json');
  const mwPath = path.join(__dirname, '..', 'data', 'missed_winner_memory.json');

  assert.ok(fs.existsSync(fpPath), 'false_positive_memory.json must exist');
  assert.ok(fs.existsSync(mwPath), 'missed_winner_memory.json must exist');

  const fp = JSON.parse(fs.readFileSync(fpPath, 'utf8'));
  const mw = JSON.parse(fs.readFileSync(mwPath, 'utf8'));

  assert.ok(fp.markets.includes('uae'), 'false_positive_memory.json must include uae in markets');
  assert.ok(mw.markets.includes('uae'), 'missed_winner_memory.json must include uae in markets');

  const fpUae1MTraps = fp.fingerprints.filter(f => f.market === 'uae' && f.horizon === '1M_SWING');
  assert.ok(fpUae1MTraps.length >= 8, `Must catalog at least 8 UAE 1M trap autopsies (found ${fpUae1MTraps.length})`);

  const mwUae1MWinners = mw.fingerprints.filter(w => w.market === 'uae' && w.horizon === '1M_SWING');
  assert.ok(mwUae1MWinners.length >= 4, `Must catalog at least 4 UAE 1M missed winners (found ${mwUae1MWinners.length})`);
});

// 15. PART 15: NON-NATIVE USD SECURITY HANDLING (NASDAQ DUBAI)
test('UAE 1-MONTH SWING: Nasdaq Dubai USD foreign stocks are isolated from domestic MSCI AED alpha and given WATCHLIST', async () => {
  const card = uaeAnalyzer.buildUAECard({
    symbol: 'NDAQ',
    fullSymbol: 'NASDAQDUBAI:NDAQ',
    data: { close: 93.97, currency: 'USD', description: 'Nasdaq Inc' }
  }, 'month');

  assert.ok(card, 'Card must be built for NDAQ');
  assert.strictEqual(card.currency, 'USD', 'Currency must be USD');
  assert.strictEqual(card.currencySymbol, '$', 'Currency symbol must be $');
  assert.strictEqual(card.isNasdaqUsd, true, 'isNasdaqUsd must be true');
  assert.strictEqual(card.decision, 'WATCHLIST', 'Non-native foreign USD stock must be WATCHLIST');

  const audit = await uaeAnalyzer.buildSabeqUAEAudit('NDAQ', {
    snap: { fullSymbol: 'NASDAQDUBAI:NDAQ', data: { close: 93.97, currency: 'USD' } },
    horizon: 'month',
    horizonDays: 22
  });

  assert.strictEqual(audit.currency, 'USD');
  assert.strictEqual(audit.currencySymbol, '$');
  assert.strictEqual(audit.isNasdaqUsd, true);
  assert.strictEqual(audit.decision, 'WATCHLIST');
  assert.ok(audit.gates.find(g => g.id === 'uae_1m_msci_ftse_sovereign_capex_gate').metric.includes('خارج أوزان MSCI UAE المحلية'));
});

// 16. PART 16: BACKUP FILE INTEGRITY
test('UAE 1-MONTH SWING: All .bak backup files exist and are non-empty', () => {
  const bakAnalyzer = path.join(__dirname, '..', 'uae_stock_analyzer.js.bak');
  const bakEvolution = path.join(__dirname, '..', 'uae_evolution_engine.js.bak');
  const bak45 = path.join(__dirname, '..', 'uae_institutional_45_features.js.bak');
  assert.ok(fs.existsSync(bakAnalyzer), 'uae_stock_analyzer.js.bak must exist');
  assert.ok(fs.statSync(bakAnalyzer).size >= 40000, 'uae_stock_analyzer.js.bak must be >= 40KB');
  assert.ok(fs.existsSync(bakEvolution), 'uae_evolution_engine.js.bak must exist');
  assert.ok(fs.statSync(bakEvolution).size >= 40000, 'uae_evolution_engine.js.bak must be >= 40KB');
  assert.ok(fs.existsSync(bak45), 'uae_institutional_45_features.js.bak must exist');
  assert.ok(fs.statSync(bak45).size >= 10000, 'uae_institutional_45_features.js.bak must be >= 10KB');
});
