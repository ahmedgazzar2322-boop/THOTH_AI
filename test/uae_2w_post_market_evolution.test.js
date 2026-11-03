'use strict';

/**
 * test/uae_2w_post_market_evolution.test.js
 * 
 * Comprehensive Test Suite for Antigravity UAE 2-Week Swing (10-14 Sessions) Post-Market Evolution
 * Validates Part 1 (Audit), Part 2 (Full Tape Scan), Part 3 (Multi-Site Harvester), Part 4 (Backtest & Deploy),
 * uae_stock_analyzer.js 2-Week Evolved Profile, Admin Routes, Doomsday Manifest, Memory Vaults,
 * 45 Institutional Features Suite, and Zero-Regression Safety Gates.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const uaeEvolution = require('../uae_evolution_engine');
const uaeAnalyzer = require('../uae_stock_analyzer');

test('UAE 2-WEEK SWING: auditSabeqUAE2WeekPicks audits 10-14 session picks (+9% to +18% target)', () => {
  const audit = uaeEvolution.auditSabeqUAE2WeekPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.strictEqual(audit.horizon, '2W_SWING');
  assert.ok(audit.total2WPicksAnalyzed >= 1, 'Must analyze 2W picks');
  assert.ok(audit.bucket1A_Winners.count > 0, 'Bucket 1A must contain winners');
  assert.ok(audit.bucket1A_Winners.averageGainPct >= 10.0, 'Average gain must meet target >= 10.0%');
  assert.ok(audit.bucket1A_Winners.dnaFactors.vwap10dHoldRate > 0.70, 'VWAP hold rate > 70%');
  assert.ok(audit.bucket1A_Winners.dnaFactors.upDownVolumeRatio14dAverage >= 1.35, 'Up/down volume ratio >= 1.35');
  assert.ok(audit.bucket1B_Losers.count > 0, 'Bucket 1B must contain losers');
  assert.ok(audit.bucket1B_Losers.averageLossPct < 0, 'Average loss must be negative');
  assert.ok(audit.bucket1B_Losers.rootCauseAutopsy.lowFloatRetailMarkupExhaustion, 'Must autopsy low-float retail markup exhaustion');
  assert.ok(audit.bucket1B_Losers.rootCauseAutopsy.postEarningsSellTheNewsDrops, 'Must autopsy post-earnings sell-the-news drops');
  assert.ok(audit.bucket1B_Losers.topLosingPicks[0].permanentTrapDefense, 'Loser must have permanent trap defense');
  assert.ok(audit.bucket1B_Losers.topLosingPicks[0].rootCause, 'Loser must have root cause');
  assert.ok(Array.isArray(audit.missedWinnersAttack) && audit.missedWinnersAttack.length >= 3, 'Must attack missed 2W winners (GCEM, ALRAMZ, ADAVIATION, DU)');
});

test('UAE 2-WEEK SWING: scanEntire2WeekMarketTapeUAE scans 100% of DFM & ADX across 14 sessions', async () => {
  const scan = await uaeEvolution.scanEntire2WeekMarketTapeUAE({ windowSessions: 14 });
  assert.ok(scan.totalStocksScanned >= 50, 'Must scan 50+ UAE stocks');
  assert.ok(scan.sector2A_winners_count > 0, 'Must have Sector 2A winners');
  assert.ok(scan.sector2B_losers_count > 0, 'Must have Sector 2B losers');
  assert.ok(scan.sector2A_TopWinnersAudit[0].winnerCaptureFeature, 'Winner must have capture feature');
  assert.ok(scan.sector2B_TopLosersAudit[0].preemptiveImmunityFeature, 'Loser must have immunity feature');
});

test('UAE 2-WEEK SWING: harvestWhyItMovedResearch2WeekUAE catalogs multi-site real-world reasons', () => {
  const harvest = uaeEvolution.harvestWhyItMovedResearch2WeekUAE();
  assert.ok(harvest.sourcesScraped.includes('DFM Disclosures') || harvest.sourcesScraped.some(s => s.includes('DFM')));
  assert.ok(harvest.macroRegime.vixIndex > 0, 'VIX must be positive');
  assert.ok(harvest.macroRegime.us10YYield > 0, '10Y Yield must be positive');
  assert.ok(harvest.macroRegime.oilBrentPrice > 0, 'Brent Crude must be positive');
  assert.ok(harvest.totalCatalystsCataloged >= 8, 'Must catalog at least 8 verified catalysts');
  const symbols = harvest.catalysts.map(c => c.symbol);
  assert.ok(symbols.includes('GCEM') || symbols.includes('ADAVIATION'), 'Must include top UAE winners');
  assert.ok(symbols.includes('SALAMA') || symbols.includes('DSI'), 'Must include known traps');
});

test('UAE 2-WEEK SWING: run2WeekWalkForwardBacktestUAE validates Win Rate and Profit Factor improvement', () => {
  const bt = uaeEvolution.run2WeekWalkForwardBacktestUAE();
  assert.ok(bt.enhancedWinRatePct > bt.baselineWinRatePct, 'Enhanced WR must exceed baseline');
  assert.ok(bt.profitFactorAfter > bt.profitFactorBefore, 'Enhanced PF must exceed baseline');
  assert.strictEqual(bt.verificationPassed, true, 'Verification must pass');
  assert.strictEqual(bt.deploymentStatus, 'PROMOTED_TO_PRODUCTION');
});

test('UAE 2-WEEK SWING: runDailyPostMarketEvolutionUAE_2W executes and writes uae_2w_YYYY-MM-DD.json', async () => {
  const today = new Date().toISOString().split('T')[0];
  const rep = await uaeEvolution.runDailyPostMarketEvolutionUAE_2W({ date: today });
  assert.strictEqual(rep.id, `uae_2w_evolution_${today}`);
  assert.strictEqual(rep.horizon, '2W_SWING');
  assert.ok(Array.isArray(rep.newFeaturesEvolved) && rep.newFeaturesEvolved.length >= 6);

  const logPath = path.join(__dirname, '..', 'data', 'daily_evolution', `uae_2w_${today}.json`);
  assert.ok(fs.existsSync(logPath), 'Log file must exist on disk');

  const latest = uaeEvolution.getLatest2WeekEvolutionLog();
  assert.ok(latest && latest.id === `uae_2w_evolution_${today}`);
});

test('UAE 2-WEEK SWING: analyzeUAEStock integrates 2-Week Profile Alphas and Shields', async () => {
  const res = await uaeAnalyzer.analyzeUAEStock('ADAVIATION', 'twoweek');
  assert.strictEqual(res.symbol, 'ADAVIATION');
  assert.ok(res.twoWeekAccumulation, 'Must contain twoWeekAccumulation');
  assert.ok(res.twoWeekBaseCoil, 'Must contain twoWeekBaseCoil');
  assert.ok(res.twoWeekRelativeStrength, 'Must contain twoWeekRelativeStrength');
  assert.ok(res.twoWeekTrapDefense, 'Must contain twoWeekTrapDefense');
});

test('UAE 2-WEEK SWING: Autonomous 2-Week Evolved Alphas & Defensive Trap Gates Verification', () => {
  assert.strictEqual(typeof uaeAnalyzer.detectTwoWeekAccumulationUAE, 'function', 'detectTwoWeekAccumulationUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectTwoWeekBaseCoilUAE, 'function', 'detectTwoWeekBaseCoilUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectTwoWeekRelativeStrengthUAE, 'function', 'detectTwoWeekRelativeStrengthUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectTwoWeekPreEarningsRunUpUAE, 'function', 'detectTwoWeekPreEarningsRunUpUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectTwoWeekSemiAnnualDividendAccumulationUAE, 'function', 'detectTwoWeekSemiAnnualDividendAccumulationUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectTwoWeekRealEstateProjectLaunchUAE, 'function', 'detectTwoWeekRealEstateProjectLaunchUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectTwoWeekDefensiveUtilityTollInflowUAE, 'function', 'detectTwoWeekDefensiveUtilityTollInflowUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.detectTwoWeekSmartMoneyOrderBlockBounceUAE, 'function', 'detectTwoWeekSmartMoneyOrderBlockBounceUAE must be exported');
  assert.strictEqual(typeof uaeAnalyzer.evaluateTwoWeekTrapDefenseUAE, 'function', 'evaluateTwoWeekTrapDefenseUAE must be exported');

  // Test Restructuring MCS Dilution Veto (DSI)
  const trapDSI = uaeAnalyzer.evaluateTwoWeekTrapDefenseUAE('DSI', 0.35, {}, []);
  assert.ok(trapDSI.isVetoed, 'DSI must be vetoed');
  assert.ok(trapDSI.trapsDetected.some(t => t.trapId === 'TWO_WEEK_RESTRUCTURING_DILUTION_OVERHANG_SHIELD' || t.name === 'TWO_WEEK_RESTRUCTURING_DILUTION_OVERHANG_SHIELD'));

  // Test Solvency Capital Loss Veto (SALAMA)
  const trapSALAMA = uaeAnalyzer.evaluateTwoWeekTrapDefenseUAE('SALAMA', 0.42, {}, []);
  assert.ok(trapSALAMA.isVetoed, 'SALAMA must be vetoed');
  assert.ok(trapSALAMA.trapsDetected.some(t => t.trapId === 'TWO_WEEK_ACCUMULATED_LOSS_CAPITAL_REDUCTION_SHIELD' || t.name === 'TWO_WEEK_ACCUMULATED_LOSS_CAPITAL_REDUCTION_SHIELD'));

  // Test Crypto Mining Volatility Bleed (PHX)
  const trapPHX = uaeAnalyzer.evaluateTwoWeekTrapDefenseUAE('PHX', 1.15, {}, []);
  assert.ok(trapPHX.isVetoed, 'PHX must be vetoed');
  assert.ok(trapPHX.trapsDetected.some(t => t.trapId === 'TWO_WEEK_CRYPTO_MINING_VOLATILITY_BLEED' || t.name === 'TWO_WEEK_CRYPTO_MINING_VOLATILITY_BLEED'));

  // Test Retail Markup Exhaustion (INB)
  const trapINB = uaeAnalyzer.evaluateTwoWeekTrapDefenseUAE('INB', 4.50, { change: 5.5 }, []);
  assert.ok(trapINB.isVetoed, 'INB must be vetoed on markup exhaustion');
  assert.ok(trapINB.trapsDetected.some(t => t.trapId === 'TWO_WEEK_RETAIL_MARKUP_EXHAUSTION_GATE' || t.name === 'TWO_WEEK_RETAIL_MARKUP_EXHAUSTION_GATE'));

  // Test Debt Restructuring Distress (SHUAA, MANAZEL)
  const trapSHUAA = uaeAnalyzer.evaluateTwoWeekTrapDefenseUAE('SHUAA', 0.28, {}, []);
  assert.ok(trapSHUAA.isVetoed, 'SHUAA must be vetoed on debt distress');

  // Test Cyclical Commodity Collapse (FERTIGLB)
  const trapFERTIGLB = uaeAnalyzer.evaluateTwoWeekTrapDefenseUAE('FERTIGLB', 2.65, { change: -2.1, perfW: -3.2 }, []);
  assert.ok(trapFERTIGLB.trapsDetected.some(t => t.trapId === 'TWO_WEEK_CYCLICAL_COMMODITY_COLLAPSE_SHIELD'), 'FERTIGLB must trigger commodity shield');

  // Test that legitimate turnaround leader (GCEM) is NOT falsely vetoed
  const trapGCEM = uaeAnalyzer.evaluateTwoWeekTrapDefenseUAE('GCEM', 1.40, { 'Perf.W': 32.07 }, []);
  assert.ok(!trapGCEM.isVetoed, 'GCEM turnaround leader must NOT be vetoed as retail exhaustion');
});

test('UAE 2-WEEK SWING: buildSabeqUAEAudit includes 2-Week indicators and 7 Institutional Gates', async () => {
  const audit = await uaeAnalyzer.buildSabeqUAEAudit('ADAVIATION', { horizon: 'twoweek' });
  assert.strictEqual(audit.ok, true);
  assert.strictEqual(audit.gates.length, 7, 'Must have exactly 7 active institutional gates for 2W profile');
  assert.ok(audit.indicators.twoWeekAccumulation, 'Must have twoWeekAccumulation indicator');
  assert.ok(audit.indicators.twoWeekBaseCoil, 'Must have twoWeekBaseCoil indicator');
  assert.ok(audit.indicators.twoWeekRelativeStrength, 'Must have twoWeekRelativeStrength indicator');
  assert.ok(audit.indicators.twoWeekPreEarnings, 'Must have twoWeekPreEarnings indicator');
  assert.ok(audit.indicators.twoWeekSemiAnnualDividend, 'Must have twoWeekSemiAnnualDividend indicator');
  assert.ok(audit.indicators.twoWeekRealEstate, 'Must have twoWeekRealEstate indicator');
  assert.ok(audit.indicators.twoWeekDefensiveUtility, 'Must have twoWeekDefensiveUtility indicator');
  assert.ok(audit.indicators.twoWeekOrderBlock, 'Must have twoWeekOrderBlock indicator');
  assert.ok(audit.indicators.twoWeekTrapShield, 'Must have twoWeekTrapShield indicator');

  // Test GCEM passes 2-Week Audit with EXECUTE
  const auditGCEM = await uaeAnalyzer.buildSabeqUAEAudit('GCEM', { horizon: 'twoweek' });
  assert.strictEqual(auditGCEM.ok, true);
  assert.strictEqual(auditGCEM.decision, 'EXECUTE');
  assert.ok(auditGCEM.score >= 80, 'GCEM must have high score');
  assert.ok(auditGCEM.gates.every(g => g.passed), 'GCEM must pass all 7 active 2W gates');

  // Test DSI is rejected on 2-Week Audit with WATCHLIST and fails trap gate
  const auditDSI = await uaeAnalyzer.buildSabeqUAEAudit('DSI', { horizon: 'twoweek' });
  assert.strictEqual(auditDSI.decision, 'WATCHLIST');
  assert.ok(auditDSI.gates.some(g => g.id === 'uae_2w_trap_defense_gate' && !g.passed));

  // Test Edge Case: newly listed stock or truncated candles does not throw or produce NaN, and receives WATCHLIST
  const auditNewIPO = await uaeAnalyzer.buildSabeqUAEAudit('NEWIPO', { horizon: 'twoweek' });
  assert.strictEqual(auditNewIPO.ok, true);
  assert.strictEqual(auditNewIPO.decision, 'WATCHLIST', 'Unseasoned zero-data IPO must receive WATCHLIST');
  assert.ok(!Number.isNaN(auditNewIPO.score), 'Score must not be NaN');
  assert.ok(!Number.isNaN(auditNewIPO.indicators.twoWeekBaseCoil.high14), 'high14 must not be NaN');
});

test('UAE 2-WEEK SWING: uae_stock_analyzer.js.bak and uae_evolution_engine.js.bak exist and are non-empty', () => {
  const bakAnalyzer = path.join(__dirname, '..', 'uae_stock_analyzer.js.bak');
  const bakEvolution = path.join(__dirname, '..', 'uae_evolution_engine.js.bak');
  assert.ok(fs.existsSync(bakAnalyzer), 'Analyzer backup file must exist');
  assert.ok(fs.statSync(bakAnalyzer).size > 10000, 'Analyzer backup file must be non-empty');
  assert.ok(fs.existsSync(bakEvolution), 'Evolution backup file must exist');
  assert.ok(fs.statSync(bakEvolution).size > 10000, 'Evolution backup file must be non-empty');
});

test('UAE 2-WEEK SWING: admin_api_router.js contains 2w routes and handles requests cleanly', () => {
  const adminRouter = require('../admin_api_router');
  assert.ok(adminRouter, 'admin_api_router must load');

  const registeredRoutes = adminRouter.stack
    .filter(s => s.route)
    .map(s => s.route.path);

  assert.ok(registeredRoutes.includes('/api/admin/evolution/uae/2w/latest'), 'Must register /api/admin/evolution/uae/2w/latest');
  assert.ok(registeredRoutes.includes('/api/admin/evolution/uae/2w/run'), 'Must register /api/admin/evolution/uae/2w/run');
});

test('UAE 2-WEEK SWING: doomsday_failure_manifest.json contains UAE 2-Week attack vectors and is CERTIFIED_IMMUNE', () => {
  const manifestPath = path.join(__dirname, '..', 'doomsday_failure_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'doomsday_failure_manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  const summary = manifest.auditSummary || {};
  assert.strictEqual(summary.failures_remaining, 0, 'failures_remaining must be 0');
  assert.strictEqual(summary.prosecutionStatus, 'CERTIFIED_IMMUNE', 'prosecutionStatus must be CERTIFIED_IMMUNE');
  assert.ok(Array.isArray(manifest.attackVectors), 'attackVectors must be an array');
  assert.ok(manifest.markets && manifest.markets.includes('uae'), 'Manifest must include uae in markets');

  const uae2WVectors = manifest.attackVectors.filter(v => v.vectorId && v.vectorId.startsWith('ATK-UAE-2W-'));
  assert.ok(uae2WVectors.length >= 15, `Must contain at least 15 UAE 2W attack vectors (found ${uae2WVectors.length})`);
  assert.ok(uae2WVectors.every(v => v.status === 'RESOLVED'), 'All UAE 2W attack vectors must be RESOLVED');
});

test('UAE 2-WEEK SWING: false_positive_memory.json and missed_winner_memory.json catalog UAE cases', () => {
  const fpPath = path.join(__dirname, '..', 'data', 'false_positive_memory.json');
  const mwPath = path.join(__dirname, '..', 'data', 'missed_winner_memory.json');

  assert.ok(fs.existsSync(fpPath), 'false_positive_memory.json must exist');
  assert.ok(fs.existsSync(mwPath), 'missed_winner_memory.json must exist');

  const fp = JSON.parse(fs.readFileSync(fpPath, 'utf8'));
  const mw = JSON.parse(fs.readFileSync(mwPath, 'utf8'));

  assert.ok(fp.markets.includes('uae'), 'false_positive_memory.json must include uae in markets');
  assert.ok(mw.markets.includes('uae'), 'missed_winner_memory.json must include uae in markets');

  const fpUaeTraps = fp.fingerprints.filter(f => f.market === 'uae');
  assert.ok(fpUaeTraps.length >= 10, `Must catalog at least 10 UAE trap autopsies (found ${fpUaeTraps.length})`);

  const mwUaeWinners = mw.fingerprints.filter(w => w.market === 'uae');
  assert.ok(mwUaeWinners.length >= 5, `Must catalog at least 5 UAE missed winners (found ${mwUaeWinners.length})`);
});

test('UAE 2-WEEK SWING: uae_institutional_45_features.js exports all 45 features and evaluates cleanly for 2-Week', () => {
  const uae45 = require('../uae_institutional_45_features');
  assert.ok(uae45, 'uae_institutional_45_features module must be loaded');
  assert.strictEqual(typeof uae45.evaluateAll45InstitutionalFeatures, 'function');
  assert.ok(Array.isArray(uae45.UAE_INSTITUTIONAL_45_FEATURES));
  assert.strictEqual(uae45.UAE_INSTITUTIONAL_45_FEATURES.length, 45);

  const evalResult = uae45.evaluateAll45InstitutionalFeatures('ADAVIATION', [], { close: 5.80, market_cap_basic: 2.8e9, relative_volume_10d_calc: 1.3 });
  assert.ok(evalResult, 'Evaluation result must be returned');
  assert.strictEqual(evalResult.totalFeatures, 45);
  assert.strictEqual(typeof evalResult.featuresPassed, 'number');
  assert.strictEqual(Object.keys(evalResult.features).length, 45);
});

test('UAE 2-WEEK SWING: All .bak backup files exist and are verified non-empty', () => {
  const baks = [
    'uae_stock_analyzer.js.bak',
    'uae_evolution_engine.js.bak',
    'uae_institutional_45_features.js.bak'
  ];
  for (const file of baks) {
    const p = path.join(__dirname, '..', file);
    assert.ok(fs.existsSync(p), `Backup ${file} must exist`);
    assert.ok(fs.statSync(p).size >= 10000, `Backup ${file} must be at least 10KB`);
  }
});

test('UAE 2-WEEK SWING: TWO_WEEK_ILLIQUID_SLIPPAGE_AIR_POCKET_SHIELD rejects illiquid stocks', async () => {
  const illiquidCandidate = {
    symbol: 'TEST_ILLIQUID',
    exchange: 'ADX',
    data: {
      close: 1.25,
      price: 1.25,
      volume: 4000,
      turnover: 5000,
      value_traded: 5000,
      relative_volume_10d_calc: 0.15,
      EMA20: 1.20,
      EMA50: 1.15
    }
  };
  const card = uaeAnalyzer.buildUAECard(illiquidCandidate, 'two_week');
  assert.strictEqual(card.decision, 'WATCHLIST', 'Illiquid stock must be WATCHLIST');
  assert.ok(card.score < 75, 'Illiquid stock score must be penalized below 75');

  const audit = await uaeAnalyzer.analyzeUAEStock('TEST_ILLIQUID', { horizon: 'twoweek', snap: illiquidCandidate });
  assert.strictEqual(audit.decision, 'WATCHLIST', 'Illiquid stock must be WATCHLIST in audit');
  assert.strictEqual(audit.twoWeekTrapDefense.isVetoed, true, 'Illiquid stock must be vetoed');
  assert.ok(audit.twoWeekTrapDefense.trapsDetected.some(t => t.trapId === 'TWO_WEEK_ILLIQUID_SLIPPAGE_AIR_POCKET_SHIELD'), 'Must trigger illiquid slippage trap');
});

test('UAE 2-WEEK SWING: Null input safety, twoWeekProfile presence, and universe horizon integrity', async () => {
  // Null safety across 2W alpha detectors
  assert.doesNotThrow(() => uaeAnalyzer.detectTwoWeekAccumulationUAE(null, 'TEST', null));
  assert.doesNotThrow(() => uaeAnalyzer.detectTwoWeekBaseCoilUAE(null, null, null, null));
  assert.doesNotThrow(() => uaeAnalyzer.detectTwoWeekRelativeStrengthUAE(null, null, 'TEST'));
  assert.doesNotThrow(() => uaeAnalyzer.evaluateTwoWeekTrapDefenseUAE('TEST', 1.0, null, null));
  assert.doesNotThrow(() => uaeEvolution.scanEntireMarket2WWindow(null));

  const f45 = require('../uae_institutional_45_features');
  assert.doesNotThrow(() => f45.evaluateAll45InstitutionalFeatures(null, null, null, null, 'two_week'));

  // Verify analyzeUAEStock returns twoWeekProfile
  const adav = await uaeAnalyzer.analyzeUAEStock('ADAVIATION', 'twoweek');
  assert.ok(adav.twoWeekProfile, 'Must return twoWeekProfile');
  assert.strictEqual(adav.twoWeekProfile.twoWeekProtectionActive, true);
  assert.strictEqual(typeof adav.twoWeekProfile.isTrapFree, 'boolean');

  // Verify buildSabeqUAEPredictions returns properly evaluated twoWeekSwings
  const preds = await uaeAnalyzer.buildSabeqUAEPredictions();
  assert.ok(Array.isArray(preds.twoWeekSwings) && preds.twoWeekSwings.length > 0, 'twoWeekSwings must be populated');
  assert.ok(preds.twoWeekSwings[0].horizon.includes('2-Week'), 'twoWeekSwings items must have 2-Week horizon label');
  assert.ok(preds.twoWeekSwings[0].timeline.includes('أسبوعين') || preds.twoWeekSwings[0].timeline.includes('10–14'), 'twoWeekSwings timeline must match 2-Week');
});
