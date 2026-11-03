'use strict';

process.env.NO_WHATSAPP = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');

const usEvolution = require('../us_evolution_engine');
const usAnalyzer = require('../us_stock_analyzer');

const DATA_DIR = path.join(__dirname, '..', 'data');
const EVOLUTION_DIR = path.join(DATA_DIR, 'daily_evolution');

test('PART 1: auditSabeqPicks audits 4 horizons and populates Bucket 1A & 1B', () => {
  const audit = usEvolution.auditSabeqPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.ok(typeof audit.totalPicksAudited === 'number', 'totalPicksAudited must be number');
  assert.ok(audit.totalPicksAudited >= 1, 'Must have audited real Sabeq US picks');

  // Verify all 4 horizons exist
  const horizons = audit.horizons;
  assert.ok(horizons, 'horizons breakdown must exist');
  assert.ok(horizons.day, 'day horizon must exist');
  assert.ok(horizons.week, 'week horizon must exist');
  assert.ok(horizons.twoweek, 'twoweek horizon must exist');
  assert.ok(horizons.month, 'month horizon must exist');

  // BUCKET 1A: Winners
  assert.ok(Array.isArray(audit.bucket1A_topWinners), 'bucket1A_topWinners must be array');
  assert.ok(audit.bucket1A_winners_count > 0, 'Bucket 1A must contain winning picks');
  const winner = audit.bucket1A_topWinners[0];
  assert.ok(winner.symbol, 'Winner must have symbol');
  assert.ok(winner.drivers, 'Winner must have multi-angle drivers');
  assert.ok(winner.inventedAlphaFeature, 'Winner must invent alpha feature');

  // BUCKET 1B: Losers
  assert.ok(Array.isArray(audit.bucket1B_topLosers), 'bucket1B_topLosers must be array');
  assert.ok(audit.bucket1B_losers_count > 0, 'Bucket 1B must contain losing picks (honest auditing)');
  const loser = audit.bucket1B_topLosers[0];
  assert.ok(loser.symbol, 'Loser must have symbol');
  assert.ok(loser.rootCause, 'Loser must have identified root cause');
  assert.ok(loser.trapType, 'Loser must have classified trap type');
  assert.ok(loser.permanentTrapDefense, 'Loser must have permanent defense');
});

test('PART 2: scanEntireMarketTape scans NYSE/NASDAQ and auto-promotes institutional movers', async () => {
  const tape = await usEvolution.scanEntireMarketTape();
  assert.ok(tape, 'Tape scan report must be returned');
  assert.ok(tape.totalTapeScanned >= 50, 'Must have scanned liquid market tape');
  assert.ok(Array.isArray(tape.newlyPromotedTickers), 'newlyPromotedTickers must be array');
  assert.ok(tape.sector2A_winners_count >= 1, 'Sector 2A winners must exist');
  assert.ok(tape.sector2B_losers_count >= 1, 'Sector 2B losers must exist');

  // Sector 2A Winners
  const topWinner = tape.sector2A_topWinners[0];
  assert.ok(topWinner && topWinner.symbol, 'Top winner must have symbol');
  assert.ok(Array.isArray(topWinner.preBreakoutClues), 'Winner must have pre-breakout clues');
  assert.ok(topWinner.missDiagnosis, 'Winner must include miss diagnosis for why missed/low-ranked');
  assert.ok(topWinner.winnerCaptureFeature, 'Winner must have capture feature');

  // Sector 2B Losers
  const topLoser = tape.sector2B_topLosers[0];
  assert.ok(topLoser && topLoser.symbol, 'Top loser must have symbol');
  assert.ok(Array.isArray(topLoser.breakdownClues), 'Loser must have breakdown clues');
  assert.ok(topLoser.crashDiagnosis, 'Loser must include structural crash diagnosis');
  assert.ok(topLoser.preemptiveImmunityFeature, 'Loser must have immunity feature');

  // us_roster.json check
  const roster = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'us_roster.json'), 'utf8'));
  assert.ok(Array.isArray(roster.benchmarks) && roster.benchmarks.length >= 4, 'Roster must have benchmarks');
  assert.ok(Array.isArray(roster.stocks) && roster.stocks.length >= 25, 'Roster must contain stocks');
});

test('PART 3 - Accelerator 1: Market Regime Switcher (SPY/QQQ/VIX/TNX Brain)', async () => {
  const regime = await usEvolution.tuneMarketRegimeSwitcher();
  assert.ok(regime, 'Regime must exist');
  assert.ok(['BULL_TREND', 'CHOPPY_RANGE', 'HIGH_VIX_CORRECTION'].includes(regime.regime), 'Regime must be valid');
  assert.ok(typeof regime.vixPrice === 'number' && regime.vixPrice > 0, 'VIX price must be positive number');
  assert.ok(typeof regime.scoreMultiplier === 'number', 'Multiplier must be number');
  assert.ok(regime.strategyGuidance || regime.advice, 'Guidance must be provided');
});

test('PART 3 - Accelerator 2: Multi-Horizon Parameter Weight Optimizer', () => {
  const weights = usEvolution.optimizeMultiHorizonWeights();
  assert.ok(weights.profiles['1D_SWING'], 'Must have 1D profile');
  assert.ok(weights.profiles['1W_SWING'], 'Must have 1W profile');
  assert.ok(weights.profiles['2W_SWING'], 'Must have 2W profile');
  assert.ok(weights.profiles['1M_SWING'], 'Must have 1M profile');
  assert.ok(weights.profiles['1D_SWING'].minRvol >= 1.1, '1D requires high RVOL');
  assert.ok(fs.existsSync(path.join(DATA_DIR, 'us_horizon_weights.json')), 'Horizon weights file must exist');
});

test('PART 3 - Accelerator 3: Peer & Supply-Chain Sympathy Graph', () => {
  const matrix = usEvolution.buildPeerSympathyMatrix();
  assert.ok(matrix.themes.AI_HARDWARE_SEMIS, 'Must have AI hardware theme');
  assert.equal(matrix.themes.AI_HARDWARE_SEMIS.leader, 'NVDA', 'NVDA must be AI semi leader');
  assert.ok(matrix.themes.CRYPTO_DIGITAL_ASSETS, 'Must have crypto theme');
  assert.equal(matrix.themes.CRYPTO_DIGITAL_ASSETS.leader, 'COIN', 'COIN must be crypto leader');
  assert.ok(matrix.themes.CRYPTO_DIGITAL_ASSETS.peers.some(p => p.symbol === 'MARA'), 'MARA must be a crypto peer');
  assert.ok(fs.existsSync(path.join(DATA_DIR, 'us_sympathy_matrix.json')), 'Sympathy matrix file must exist');

  // Test sympathy query helper in us_stock_analyzer
  const boostAMD = usAnalyzer.getSympathyBoost('AMD', [{ symbol: 'NVDA', changePercent: 3.5 }]);
  assert.equal(boostAMD.isPeer, true, 'AMD must be identified as peer');
  assert.equal(boostAMD.leader, 'NVDA', 'AMD leader must be NVDA');
  assert.equal(boostAMD.boostApplied, true, 'Boost must apply when NVDA surges');
  assert.equal(boostAMD.bonusPts, 3.0, 'Must provide +3.0 pts');

  // Test MARA -> COIN link
  const boostMARA = usAnalyzer.getSympathyBoost('MARA', [{ symbol: 'COIN', changePercent: 4.0 }]);
  assert.equal(boostMARA.isPeer, true, 'MARA must be identified as peer of COIN');
  assert.equal(boostMARA.boostApplied, true, 'MARA boost must apply when COIN surges');
});

test('PART 3 - Accelerator 4: Fake-Breakout & Trap Fingerprints Library', () => {
  const traps = usEvolution.updateTrapFingerprintLibrary();
  assert.ok(traps.totalFingerprints >= 5, 'Must have at least 5 trap patterns');
  const ids = traps.fingerprints.map(f => f.id);
  assert.ok(ids.includes('US_FP_GAP_AND_CRAP_0930'), 'Must contain 09:30 gap and crap');
  assert.ok(ids.includes('US_FP_STRUCTURAL_EMA_BREAKDOWN'), 'Must contain structural breakdown');
  assert.ok(ids.includes('US_FP_BEARISH_VOLUME_EXHAUSTION'), 'Must contain volume exhaustion');
  assert.ok(fs.existsSync(path.join(DATA_DIR, 'us_trap_fingerprints.json')), 'Trap file must exist');
});

test('PART 3 - Accelerator 5: 30-Day Walk-Forward Backtest Gate', () => {
  const backtest = usEvolution.run30DayWalkForwardBacktest();
  assert.ok(backtest.testedSecuritiesCount >= 10, 'Must have tested candle securities');
  assert.equal(backtest.testPeriodSessions, 30, 'Test period must be 30 sessions');
  assert.ok(backtest.baseline.trades > 0, 'Baseline trades must be > 0');
  assert.ok(backtest.evolved.trades > 0, 'Evolved trades must be > 0');
  assert.ok(backtest.evolved.winRate >= backtest.baseline.winRate, 'Evolved win rate must be >= baseline win rate');
  assert.ok(backtest.evolved.profitFactor >= backtest.baseline.profitFactor, 'Evolved PF must be >= baseline PF');
  assert.equal(backtest.verificationPassed, true, 'Verification must pass for promotion');
  assert.equal(backtest.deploymentStatus, 'PROMOTED_TO_PRODUCTION', 'Must be promoted to production');
});

test('PART 3 - Accelerator 5: runDailyPostMarketEvolutionUS creates daily log in data/daily_evolution/', async () => {
  const dateStr = '2026-10-22';
  const report = await usEvolution.runDailyPostMarketEvolutionUS({ date: dateStr });
  assert.equal(report.id, `us_evolution_${dateStr}`);
  assert.equal(report.status, 'EVOLVED_AND_DEPLOYED');
  assert.equal(report.summary.backtestVerificationPassed, true, 'Backtest must pass in summary');
  assert.ok(Array.isArray(report.newFeaturesDeployed) && report.newFeaturesDeployed.length >= 8, 'Must list deployed features');

  const logPath = path.join(EVOLUTION_DIR, `us_${dateStr}.json`);
  assert.ok(fs.existsSync(logPath), `Evolution log file ${logPath} must exist on disk`);
  const written = JSON.parse(fs.readFileSync(logPath, 'utf8'));
  assert.equal(written.id, `us_evolution_${dateStr}`);

  const latest = usEvolution.getLatestEvolutionLog();
  assert.ok(latest && latest.id === `us_evolution_${dateStr}`, 'Latest evolution log must match');
});

test('US Stock Analyzer: analyzeUSStock returns Alpha & Defensive metrics and handles young stocks safely', async () => {
  const res = await usAnalyzer.analyzeUSStock('NVDA');
  assert.equal(res.symbol, 'NVDA', 'Symbol must match');
  assert.ok(typeof res.confluenceScore === 'number' && res.confluenceScore >= 1 && res.confluenceScore <= 99, 'Score in bounds');
  assert.ok(res.marketRegime && res.marketRegime.regime, 'Must contain market regime');
  assert.ok(res.relativeStrength && typeof res.relativeStrength.rsScore === 'number', 'Must contain RS');
  assert.ok(res.vcp && typeof res.vcp.isVCP === 'boolean', 'Must contain VCP');
  assert.ok(res.pocketPivot && typeof res.pocketPivot.isPocketPivot === 'boolean', 'Must contain Pocket Pivot');
  assert.ok(res.camarilla && typeof res.camarilla.h4 === 'number', 'Must contain Camarilla H4');
  assert.ok(res.trapImmunity && typeof res.trapImmunity.isShieldActive === 'boolean', 'Must contain Trap Immunity');
  assert.ok(res.executionSetup && res.executionSetup.riskRewardRatio, 'Must contain execution setup');

  // Verify peer AMD gets sympathy boost from surging NVDA via disk fallback
  const resAMD = await usAnalyzer.analyzeUSStock('AMD');
  assert.equal(resAMD.sympathy.isPeer, true, 'AMD must be identified as peer');
  assert.equal(resAMD.sympathy.boostApplied, true, 'AMD must receive sympathy boost when NVDA surged');
  assert.equal(resAMD.sympathy.bonusPts, 3, 'Sympathy bonus must be +3 pts');
});

test('US Stock Analyzer: buildSabeqUSAudit includes 7 Institutional Gates & rich indicators', async () => {
  const audit = await usAnalyzer.buildSabeqUSAudit('NVDA');
  assert.equal(audit.ok, true, 'Audit must be ok');
  assert.ok(Array.isArray(audit.gates), 'Gates must be array');
  assert.equal(audit.gates.length, 7, 'Must contain exactly 7 institutional gates');

  const gateIds = audit.gates.map(g => g.id);
  assert.ok(gateIds.includes('us_statutory_friction_gate'), 'Must contain statutory gate');
  assert.ok(gateIds.includes('asymmetric_rr_gate'), 'Must contain RR gate');
  assert.ok(gateIds.includes('smart_money_options_gate'), 'Must contain options gate');
  assert.ok(gateIds.includes('high_liquidity_depth_gate'), 'Must contain liquidity gate');
  assert.ok(gateIds.includes('position_sizing_gate'), 'Must contain position sizing gate');
  assert.ok(gateIds.includes('market_regime_rs_gate'), 'Must contain market regime RS gate');
  assert.ok(gateIds.includes('permanent_trap_immunity_gate'), 'Must contain permanent trap immunity gate');

  assert.ok(audit.indicators.relativeStrength, 'Must contain relativeStrength indicator');
  assert.ok(audit.indicators.vcpPattern, 'Must contain vcpPattern indicator');
  assert.ok(audit.indicators.pocketPivot, 'Must contain pocketPivot indicator');
  assert.ok(audit.indicators.camarillaLevels, 'Must contain camarillaLevels indicator');
  assert.ok(audit.indicators.trapShield, 'Must contain trapShield indicator');
  assert.ok(audit.indicators.marketRegime, 'Must contain marketRegime indicator');
});

test('Regression Check: buildSabeqUSPredictions & runUSScreener operate flawlessly', async () => {
  const preds = await usAnalyzer.buildSabeqUSPredictions();
  assert.equal(preds.ok, true, 'Predictions must be ok');
  assert.ok(Array.isArray(preds.top5Day) && preds.top5Day.length === 5, 'top5Day must have 5 cards');
  assert.ok(Array.isArray(preds.top5Week) && preds.top5Week.length === 5, 'top5Week must have 5 cards');
  assert.ok(Array.isArray(preds.top5TwoWeek) && preds.top5TwoWeek.length === 5, 'top5TwoWeek must have 5 cards');
  assert.ok(Array.isArray(preds.top5Month) && preds.top5Month.length === 5, 'top5Month must have 5 cards');
  assert.ok(preds.weekSwings.length >= 20, 'Universe table must have items');

  const screener = await usAnalyzer.runUSScreener(false);
  assert.ok(screener && Array.isArray(screener.opportunities), 'Screener must return opportunities');
});

test('UI DOM Check: public/us_analyzer.html renders Market Regime & Evolved Alpha elements', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'us_analyzer.html'), 'utf8');
  assert.ok(html.includes('id="marketRegimeBar"'), 'HTML must have marketRegimeBar');
  assert.ok(html.includes('id="regimeBadge"'), 'HTML must have regimeBadge');
  assert.ok(html.includes('id="alphaRS"'), 'HTML must have alphaRS');
  assert.ok(html.includes('id="alphaVCP"'), 'HTML must have alphaVCP');
  assert.ok(html.includes('id="alphaPocketPivot"'), 'HTML must have alphaPocketPivot');
  assert.ok(html.includes('id="alphaCamarilla"'), 'HTML must have alphaCamarilla');
  assert.ok(html.includes('id="alphaTrapShield"'), 'HTML must have alphaTrapShield');
  assert.ok(html.includes('id="alphaSympathy"'), 'HTML must have alphaSympathy');
  assert.ok(html.includes('initEvolutionBar()'), 'HTML must call initEvolutionBar');
});

test('Backup Check: us_stock_analyzer.js.bak exists on disk per Part 3 Accelerator 4', () => {
  const bakPath = path.join(__dirname, '..', 'us_stock_analyzer.js.bak');
  assert.ok(fs.existsSync(bakPath), 'us_stock_analyzer.js.bak must exist');
  assert.ok(fs.statSync(bakPath).size > 10000, 'Backup file must be non-empty');
});

test('1-WEEK EVOLUTION: auditSabeqUS1WeekPicks, scanEntire1WeekMarketTape, and WhyItMoved Harvester', async () => {
  const audit1W = usEvolution.auditSabeqUS1WeekPicks();
  assert.ok(audit1W.total1WPicksAudited >= 1, 'Audit must have picks');
  assert.ok(audit1W.bucket1A_winners_count >= 1, 'Must have 1W winners');
  assert.ok(audit1W.bucket1B_losers_count >= 1, 'Must have 1W losers');

  const tape1W = await usEvolution.scanEntire1WeekMarketTape();
  assert.ok(tape1W.total1WTapeScanned >= 50, 'Tape must have 50+ items');
  assert.ok(tape1W.sector2A_winners_count >= 1, 'Must have 2A winners');
  assert.ok(tape1W.sector2B_losers_count >= 1, 'Must have 2B losers');

  const harvester = usEvolution.harvestWhyItMovedResearch1Week();
  assert.ok(harvester.verifiedCatalysts['BETR'], 'Must have BETR');
  assert.ok(harvester.verifiedCatalysts['BRZE'], 'Must have BRZE');
  assert.ok(harvester.verifiedCatalysts['BHVN'], 'Must have BHVN');
  assert.ok(harvester.verifiedCatalysts['CABO'], 'Must have CABO');
  assert.ok(harvester.verifiedCatalysts['AVTX'], 'Must have AVTX');

  const bt1W = usEvolution.run1WeekWalkForwardBacktest();
  assert.equal(bt1W.verificationPassed, true, '1W backtest gate must pass');
  assert.ok(bt1W.delta.winRatePct > 0, 'Win rate must improve');
});

test('1-WEEK FEATURES: detectWeeklyStage2Compression and evaluateWeeklyTrapDefense', () => {
  const fakeCandles = [
    { open: 100, high: 102, low: 99, close: 101, volume: 1000 },
    { open: 101, high: 103, low: 100, close: 102, volume: 1100 },
    { open: 102, high: 103, low: 101, close: 102.5, volume: 950 },
    { open: 102.5, high: 104, low: 102, close: 103, volume: 1200 },
    { open: 103, high: 105, low: 102.5, close: 104.5, volume: 1400 },
    { open: 104.5, high: 107, low: 104, close: 106.5, volume: 1600 },
    { open: 106.5, high: 109, low: 106, close: 108.5, volume: 2000 },
    { open: 108.5, high: 111, low: 108, close: 110, volume: 2200 },
    { open: 110, high: 113, low: 109.5, close: 112.5, volume: 2500 },
    { open: 112.5, high: 116, low: 112, close: 115, volume: 3000 }
  ];
  const s2 = usAnalyzer.detectWeeklyStage2Compression(fakeCandles, { EMA20: 105, 'Perf.W': 8.5 });
  assert.equal(s2.isStage2Compression, true, 'Stage 2 must be detected');

  const pocket = usAnalyzer.detect5DayPocketPivotCoiling(fakeCandles);
  assert.equal(pocket.is5DayAccumulation, true, 'Pocket accumulation must be true');

  const trapCabo = usAnalyzer.evaluateWeeklyTrapDefense(fakeCandles, { EMA20: 120, 'Perf.W': -40.0 }, { altmanZScore: 1.1 });
  assert.equal(trapCabo.isVetoed, true, 'CABO solvency distress must be vetoed');
});
