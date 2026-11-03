'use strict';

/**
 * test/us_1w_post_market_evolution.test.js
 * 
 * Comprehensive Test Suite for Antigravity US 1-Week Swing (5-7 Sessions) Post-Market Evolution
 * Validates Part 1 (Audit), Part 2 (Full Tape Scan), Part 3 (Multi-Site Harvester), Part 4 (Backtest & Deploy),
 * us_stock_analyzer.js 1-Week Evolved Profile, and 45 Institutional Features calibration.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const usEvolution = require('../us_evolution_engine');
const usAnalyzer = require('../us_stock_analyzer');

test('1-WEEK SWING: auditSabeqUS1WeekPicks audits 5-7 session picks with Doomsday Prosecution', () => {
  const audit = usEvolution.auditSabeqUS1WeekPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.strictEqual(audit.horizon, '1W_SWING');
  assert.ok(audit.total1WPicksAudited >= 1, 'Must analyze 1W picks');
  assert.ok(audit.bucket1A_winners_count > 0, 'Bucket 1A must contain winners');
  assert.ok(audit.bucket1A_Winners.averageGainPct >= 5.0, 'Average gain must meet swing target');
  assert.ok(audit.bucket1A_Winners.dnaFactors.vcpContractionHoldRate >= 0.70, 'VCP contraction hold rate >= 70%');
  assert.ok(audit.bucket1A_Winners.dnaFactors.pocketPivot5dRate >= 0.70, 'Pocket pivot rate >= 70%');
  assert.ok(audit.bucket1B_losers_count > 0, 'Bucket 1B must contain losers');
  assert.ok(audit.bucket1B_Losers.averageLossPct < 0, 'Average loss must be negative');
  assert.ok(audit.bucket1B_topLosers[0].permanentTrapDefense, 'Loser must have trap defense');

  // Doomsday Prosecution verification
  assert.ok(audit.doomsdayProsecutionReport, 'Must contain Doomsday Prosecution Report');
  assert.ok(audit.doomsdayProsecutionReport.prosecutionNarrative.includes('binary earnings'), 'Prosecution must document binary earnings IV crush');
  assert.ok(audit.doomsdayProsecutionReport.failureCategories.binaryEarningsIVCrush, 'Must categorize earnings IV crush failures');
  assert.ok(audit.doomsdayProsecutionReport.failureCategories.macroYieldShock, 'Must categorize macro yield shock failures');
  assert.ok(audit.doomsdayProsecutionReport.failureCategories.volumeDivergenceBullTrap, 'Must categorize volume divergence bull traps');

  // Missed Breakout Winners Autopsy verification
  assert.ok(audit.missedWinnersAutopsyReport, 'Must contain Missed Winners Autopsy Report');
  assert.ok(audit.missedWinnersAutopsyReport.auditedMissedCount >= 5, 'Must autopsy at least 5 missed breakouts');
  const missedSymbols = audit.missedWinnersAutopsyReport.missedPicks.map(p => p.symbol);
  assert.ok(missedSymbols.includes('BETR') && missedSymbols.includes('BRZE') && missedSymbols.includes('PLTR'), 'Must include BETR, BRZE, and PLTR in missed breakouts');
});

test('1-WEEK SWING: scanEntire1WeekMarketTape scans 100% NYSE & NASDAQ tape over 1-Week window', async () => {
  const scan = await usEvolution.scanEntire1WeekMarketTape();
  assert.ok(scan.total1WTapeScanned >= 50, 'Must scan 50+ stocks');
  assert.ok(scan.sector2A_winners_count > 0, 'Must have Sector 2A winners');
  assert.ok(scan.sector2B_losers_count > 0, 'Must have Sector 2B losers');
  assert.ok(scan.sector2A_topWinners[0].winnerCaptureFeature, 'Winner must have capture feature');
  assert.ok(scan.sector2B_topLosers[0].preemptiveImmunityFeature, 'Loser must have immunity feature');
});

test('1-WEEK SWING: harvestWhyItMovedResearch1Week catalogs multi-site real-world reasons & ETF sector trackers', () => {
  const harvest = usEvolution.harvestWhyItMovedResearch1Week();
  assert.ok(harvest.harvesterSources.includes('Benzinga WIIM (Why Is It Moving)'));
  assert.ok(harvest.harvesterSources.includes('SEC EDGAR (8-K, Form 4, 13D/G, Form S-3/424B5)'));
  assert.ok(harvest.macroRegime.vixIndex > 0, 'VIX must be positive');
  assert.ok(harvest.macroRegime.us10YYield > 0, '10Y Yield must be positive');
  assert.ok(harvest.macroRegime.sectorEtfFlows.SMH, 'Must track SMH semiconductor ETF flow');
  assert.ok(harvest.macroRegime.sectorEtfFlows.XLK, 'Must track XLK tech ETF flow');
  assert.ok(harvest.macroRegime.sectorEtfFlows.XLF, 'Must track XLF financial ETF flow');
  assert.ok(harvest.macroRegime.sectorEtfFlows.XBI, 'Must track XBI biotech ETF flow');
  assert.ok(harvest.macroRegime.sectorEtfFlows.XLE, 'Must track XLE energy ETF flow');
  assert.ok(harvest.totalCatalystsCataloged >= 10, 'Must catalog 10+ verified catalysts');

  const symbols = Object.keys(harvest.verifiedCatalysts);
  assert.ok(symbols.includes('BETR') && symbols.includes('BRZE') && symbols.includes('BHVN'));
  assert.ok(symbols.includes('PLTR') && symbols.includes('NVDA') && symbols.includes('TRV'));
  assert.ok(symbols.includes('CABO') && symbols.includes('AVTX') && symbols.includes('SMCI') && symbols.includes('BA'));
});

test('1-WEEK SWING: run1WeekWalkForwardBacktest validates Win Rate and Profit Factor improvement', () => {
  const bt = usEvolution.run1WeekWalkForwardBacktest();
  assert.ok(bt.enhancedWinRatePct > bt.baselineWinRatePct, 'Enhanced WR must exceed baseline');
  assert.ok(bt.profitFactorAfter >= bt.profitFactorBefore, 'Enhanced PF must meet or exceed baseline');
  assert.strictEqual(bt.verificationPassed, true, 'Verification must pass');
  assert.strictEqual(bt.deploymentStatus, 'PROMOTED_TO_PRODUCTION');
});

test('1-WEEK SWING: runDailyPostMarketEvolutionUS1Week executes and writes us_1w_YYYY-MM-DD.json', async () => {
  const testDate = '2026-10-25';
  const rep = await usEvolution.runDailyPostMarketEvolutionUS1Week({ date: testDate });
  assert.strictEqual(rep.id, `us_1w_evolution_${testDate}`);
  assert.strictEqual(rep.horizon, '1W_SWING');
  assert.ok(Array.isArray(rep.newFeaturesDeployed) && rep.newFeaturesDeployed.length >= 7);

  const logPath = path.join(__dirname, '..', 'data', 'daily_evolution', `us_1w_${testDate}.json`);
  assert.ok(fs.existsSync(logPath), 'Log file must exist on disk');

  const latest = usEvolution.getLatest1WeekEvolutionLog();
  assert.ok(latest && latest.id === `us_1w_evolution_${testDate}`);
});

test('1-WEEK SWING: analyzeUSStock integrates 1-Week Profile Alphas and Shields', async () => {
  const res = await usAnalyzer.analyzeUSStock('NVDA', 'week');
  assert.strictEqual(res.symbol, 'NVDA');
  assert.ok(res.weeklyStage2, 'Must contain weeklyStage2');
  assert.ok(res.fiveDayPocket, 'Must contain fiveDayPocket');
  assert.ok(res.weeklyRelativeStrength, 'Must contain weeklyRelativeStrength');
  assert.ok(res.weeklyTrapDefense, 'Must contain weeklyTrapDefense');
  assert.ok(res.oneWeekVCP, 'Must contain oneWeekVCP');
  assert.ok(res.oneWeekPocketPivot, 'Must contain oneWeekPocketPivot');
  assert.ok(res.oneWeekSectorSympathy, 'Must contain oneWeekSectorSympathy');
  assert.ok(res.oneWeekProfile, 'Must contain oneWeekProfile');
  assert.strictEqual(res.oneWeekProfile.sectorSympathy.sectorEtf, 'SMH', 'NVDA must map to SMH semiconductor ETF');
  assert.ok(res.oneWeekProfile.insideDayCoil, 'Must contain insideDayCoil');
  assert.ok(res.oneWeekProfile.emaSurfing, 'Must contain emaSurfing');
  assert.ok(res.oneWeekProfile.analystRevisions, 'Must contain analystRevisions');
  assert.ok(res.oneWeekProfile.optionsSweep, 'Must contain optionsSweep');
  assert.ok(res.oneWeekProfile.atrTargets, 'Must contain atrTargets');
  assert.ok(res.oneWeekProfile.atrTargets.rrRatio >= 2.0, '1W Risk-Reward ratio must be >= 2.0:1');

  // Test binary earnings shield & volume divergence defense
  const fakeBreakoutCandles = [
    { open: 100, high: 101, low: 99, close: 100.5, volume: 5000 },
    { open: 100.5, high: 102, low: 100, close: 101.5, volume: 4800 },
    { open: 101.5, high: 103, low: 101, close: 102.5, volume: 4600 },
    { open: 102.5, high: 104, low: 102, close: 103.5, volume: 4200 },
    { open: 103.5, high: 108, low: 103, close: 107.5, volume: 800 } // Divergence: new high on tiny volume
  ];
  const trapShield = usAnalyzer.evaluateWeeklyTrapDefense(fakeBreakoutCandles, {
    EMA20: 102,
    'Perf.W': 7.5,
    is_earnings_imminent: true
  }, { peTTM: 85, piotroskiFScore: 3 }, { regime: 'HIGH_VIX_CORRECTION', vixPrice: 26.5 });

  assert.strictEqual(trapShield.isVetoed, true, 'Binary earnings shield must VETO');
  assert.ok(trapShield.trapsDetected.some(t => t.trapId === 'TRAP_EARNINGS_BINARY_EVENT'), 'Must detect binary earnings risk');
  assert.ok(trapShield.trapsDetected.some(t => t.trapId === 'TRAP_MACRO_EVENT_EXPOSURE'), 'Must detect macro shock exposure');
  assert.ok(trapShield.trapsDetected.some(t => t.trapId === 'TRAP_VOLUME_DIVERGENCE_BREAKOUT'), 'Must detect failed breakout volume divergence');
});

test('1-WEEK SWING: buildSabeqUSAudit includes 1-Week indicators and 7 Institutional Gates', async () => {
  const audit = await usAnalyzer.buildSabeqUSAudit('NVDA', { horizon: 'week' });
  assert.strictEqual(audit.ok, true);
  assert.strictEqual(audit.gates.length, 7);
  assert.ok(audit.indicators.weeklyStage2, 'Must have weeklyStage2 indicator');
  assert.ok(audit.indicators.fiveDayPocket, 'Must have fiveDayPocket indicator');
  assert.ok(audit.indicators.weeklyRelativeStrength, 'Must have weeklyRelativeStrength indicator');
  assert.ok(audit.indicators.weeklyTrapShield, 'Must have weeklyTrapShield indicator');
  assert.ok(audit.indicators.oneWeekVCP, 'Must have oneWeekVCP indicator');
  assert.ok(audit.indicators.oneWeekPocketPivot, 'Must have oneWeekPocketPivot indicator');
  assert.ok(audit.indicators.sectorSympathy, 'Must have sectorSympathy indicator');
  assert.ok(audit.indicators.binaryEarningsShield, 'Must have binaryEarningsShield indicator');
  assert.ok(audit.indicators.macroShockShield, 'Must have macroShockShield indicator');
  assert.ok(audit.indicators.failedBreakoutFilter, 'Must have failedBreakoutFilter indicator');
  assert.ok(audit.indicators.oneWeekInsideDayCoil, 'Must have oneWeekInsideDayCoil indicator');
  assert.ok(audit.indicators.oneWeekEmaSurfing, 'Must have oneWeekEmaSurfing indicator');
  assert.ok(audit.indicators.oneWeekAnalystRevisions, 'Must have oneWeekAnalystRevisions indicator');
  assert.ok(audit.indicators.oneWeekOptionsSweep, 'Must have oneWeekOptionsSweep indicator');
  assert.ok(audit.indicators.oneWeekAtrTargets, 'Must have oneWeekAtrTargets indicator');
  assert.ok(audit.indicators.analystDowngradeShield, 'Must have analystDowngradeShield indicator');
  assert.ok(audit.indicators.gapAndFadeFilter, 'Must have gapAndFadeFilter indicator');
  assert.ok(audit.indicators.insideDayFailureFilter, 'Must have insideDayFailureFilter indicator');
});

test('1-WEEK SWING: evaluateAll45InstitutionalFeatures is calibrated for 1-Week profile', () => {
  const fakeCandles = [
    { open: 100, high: 102, low: 99, close: 101, volume: 1000000 },
    { open: 101, high: 103, low: 100, close: 102, volume: 1100000 },
    { open: 102, high: 104, low: 101, close: 103, volume: 1200000 },
    { open: 103, high: 105, low: 102, close: 104, volume: 1300000 },
    { open: 104, high: 106, low: 103, close: 105.5, volume: 1500000 }
  ];
  const institutional45 = usAnalyzer.evaluateAll45InstitutionalFeatures('NVDA', fakeCandles, { close: 105.5 }, {}, { regime: 'BULL_TREND' }, { hasOptions: true, putCallRatio: 0.55 }, null, 'week');
  assert.ok(institutional45, 'Must return institutional45 evaluation');
  assert.strictEqual(institutional45.totalFeatures, 45, 'Must evaluate exactly 45 features');
  assert.ok(institutional45.features.f12_anchoredVwap.description.includes('5-session'), 'F12 AVWAP must calibrate to 5 sessions for 1-Week horizon');
  assert.ok(institutional45.features.f39_regimeAdaptiveWeights.description.includes('1-Week'), 'F39 must activate 1-Week weights');
  assert.ok(institutional45.features.f37_falsePositiveMemoryVault, 'F37 must evaluate false positive memory');
  assert.ok(institutional45.features.f38_missedWinnerMemoryVault, 'F38 must evaluate missed winner memory');
});

test('1-WEEK SWING: Admin Router registers US 1-Week Swing endpoints', () => {
  const adminRouter = require('../admin_api_router');
  assert.ok(adminRouter, 'admin_api_router must export express router');
  const routes = adminRouter.stack.filter(s => s.route).map(s => s.route.path);
  assert.ok(routes.includes('/api/admin/evolution/us/1w/latest'), 'Must register /api/admin/evolution/us/1w/latest');
  assert.ok(routes.includes('/api/admin/evolution/us/1w/run'), 'Must register /api/admin/evolution/us/1w/run');
});
