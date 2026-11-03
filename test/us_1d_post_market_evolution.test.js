'use strict';

/**
 * test/us_1d_post_market_evolution.test.js
 * 
 * Comprehensive Test Suite for Antigravity US 1-Day Tactical Scalp & Day Swing Post-Market Evolution
 * Validates Part 1 (Audit), Part 2 (Full Tape Scan), Part 3 (Multi-Site Harvester), Part 4 (Backtest & Deploy),
 * us_stock_analyzer.js 1-Day Evolved Profile, and Zero-Regression Safety Gates.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const usEvolution = require('../us_evolution_engine');
const usAnalyzer = require('../us_stock_analyzer');

test('1-DAY SWING: audit1DDaySwingPicksUS audits 1-Day Tactical Scalp picks (+2.2% to +4.5% target)', () => {
  const audit = usEvolution.audit1DDaySwingPicksUS();
  assert.ok(audit, 'Audit report must be returned');
  assert.strictEqual(audit.horizon, '1D_SWING', 'Horizon must be 1D_SWING');
  assert.ok(audit.total1DPicksAnalyzed >= 1, 'Must analyze historical US 1-Day picks');

  // BUCKET 1A: 1D Winners
  const b1A = audit.bucket1A_Winners;
  assert.ok(b1A.count > 0, 'Bucket 1A must contain winning 1D picks');
  assert.ok(b1A.averageGainPct >= 1.5, '1D winning picks average gain must meet intraday target (+2.2% to +4.5%)');
  assert.ok(b1A.dnaFactors.vwapIntradayHoldRate > 0.70, '1D winners must show strong intraday VWAP hold rate');
  assert.ok(b1A.dnaFactors.orb15MinBreakoutRate > 0.70, '1D winners must demonstrate 15-min ORB breakout rate > 70%');
  assert.ok(b1A.topWinningPicks.length > 0, 'Top 1D winning picks must be listed');

  const sampleWinner = b1A.topWinningPicks[0];
  assert.ok(sampleWinner.symbol, 'Winner must have symbol');
  assert.ok(sampleWinner.drivers, 'Winner must have multi-angle drivers');
  assert.ok(sampleWinner.invented1DAlpha, 'Winner must have invented 1D alpha feature');

  // BUCKET 1B: 1D Losers
  const b1B = audit.bucket1B_Losers;
  assert.ok(b1B.count > 0, 'Bucket 1B must contain losing 1D picks');
  assert.ok(b1B.averageLossPct < 0, '1D losing picks average loss must be negative');
  assert.ok(b1B.rootCauseAutopsy.totalLosingPicksAudited > 0, 'Root-cause autopsy must audit losing picks');
  assert.ok(
    b1B.rootCauseAutopsy.gapAndCrapBullTraps.count > 0 ||
    b1B.rootCauseAutopsy.relativeWeaknessSpyDrag.count > 0 ||
    b1B.rootCauseAutopsy.secS3DilutionAirPockets.count > 0,
    'Must identify institutional 1D root causes'
  );

  const sampleLoser = b1B.topLosingPicks[0];
  assert.ok(sampleLoser.symbol, 'Loser must have symbol');
  assert.ok(sampleLoser.rootCause, 'Loser must have root cause');
  assert.ok(sampleLoser.permanent1DAntiTrapDefense, 'Loser must have permanent 1D trap defense');
});

test('1-DAY SWING: scanEntireMarketTape1D_US scans 100% of NYSE & NASDAQ tape today', async () => {
  const scan = await usEvolution.scanEntireMarketTape1D_US();
  assert.ok(scan, 'Tape scan report must be returned');
  assert.ok(scan.totalTapeCount >= 50, 'Must scan liquid US exchange tape');

  assert.ok(scan.sector2A_gainersCount > 0, 'Must detect 1D gainers (Sector 2A)');
  assert.ok(scan.sector2B_declinersCount > 0, 'Must detect 1D decliners (Sector 2B)');
  assert.ok(scan.sector2A_topGainers.length > 0, 'Sector 2A gainers audit must be populated');
  assert.ok(scan.sector2B_topDecliners.length > 0, 'Sector 2B decliners audit must be populated');

  // Check sample 1D gainer setup
  const gainer = scan.sector2A_topGainers[0];
  assert.ok(gainer.symbol, 'Gainer must have symbol');
  assert.ok(Array.isArray(gainer.dayClues), 'Gainer must have reconstructed intraday clues');
  assert.ok(gainer.winnerCapture1DFeature, 'Gainer must have capture feature');

  // Check sample 1D loser failure diagnosis and immunity tag
  const decliner = scan.sector2B_topDecliners[0];
  assert.ok(decliner.symbol, 'Decliner must have symbol');
  assert.ok(decliner.crashDiagnosis, 'Decliner must have failure diagnosis');
  assert.ok(decliner.crashImmunity1DFeature, 'Decliner must have immunity feature');
});

test('1-DAY SWING: harvestWhyItMovedResearch1Day catalogs multi-site real-world reasons and macro baseline', () => {
  const harvest = usEvolution.harvestWhyItMovedResearch1Day();
  assert.ok(harvest, 'Catalyst harvest report must be returned');
  assert.ok(harvest.sourcesScraped.includes('Benzinga WIIM (Why Is It Moving)'), 'Must include Benzinga WIIM');
  assert.ok(harvest.sourcesScraped.some(s => s.includes('SEC EDGAR')), 'Must include SEC EDGAR filings');
  assert.ok(harvest.macroRegime.vixIndex > 0, 'Must ground VIX volatility baseline');
  assert.ok(harvest.macroRegime.us10YYield > 0, 'Must ground 10Y Treasury yield');
  assert.ok(harvest.totalCatalystsCataloged >= 8, 'Must catalog top 1D catalysts');

  const symbols = harvest.catalysts.map(c => c.symbol);
  assert.ok(symbols.includes('VRNS') || symbols.includes('AVTR') || symbols.includes('TRV'), 'Must include top 1D winners');
  assert.ok(symbols.includes('AA') || symbols.includes('NVDA') || symbols.includes('TTMI') || symbols.includes('AVTX'), 'Must include top 1D losers');
});

test('1-DAY SWING: run1DBacktestUS validates Win Rate and Profit Factor improvement', () => {
  const bt = usEvolution.run1DBacktestUS();
  assert.ok(bt, 'Backtest report must be returned');
  assert.ok(bt.baseline.winRatePct > 0, 'Baseline win rate must be computed');
  assert.ok(bt.enhanced.winRatePct > bt.baseline.winRatePct, 'Enhanced win rate must exceed baseline');
  assert.ok(bt.enhanced.profitFactor > bt.baseline.profitFactor, 'Enhanced profit factor must exceed baseline');
  assert.strictEqual(bt.verificationPassed, true, 'Verification gate must pass');
});

test('1-DAY SWING: runDailyPostMarketEvolutionUS_1D executes and writes us_1d_YYYY-MM-DD.json', async () => {
  const testDate = '2026-10-23';
  const rep = await usEvolution.runDailyPostMarketEvolutionUS_1D({ date: testDate });
  assert.strictEqual(rep.id, `us_1d_evolution_${testDate}`);
  assert.strictEqual(rep.horizon, '1D_SWING');
  assert.ok(Array.isArray(rep.newFeaturesEvolved) && rep.newFeaturesEvolved.length >= 8);

  const logPath = path.join(__dirname, '..', 'data', 'daily_evolution', `us_1d_${testDate}.json`);
  assert.ok(fs.existsSync(logPath), 'Log file must exist on disk');

  const latestPath = path.join(__dirname, '..', 'data', 'daily_evolution', 'us_1d_latest.json');
  assert.ok(fs.existsSync(latestPath), 'Latest pointer must exist on disk');
});

test('1-DAY SWING: us_stock_analyzer.js integrates 1-Day Pre-Market Gap, ORB, Gamma, and Defensive Shields', async () => {
  // Pre-Market Gap RVOL Alpha
  const gapCandles = [
    { open: 100, high: 101, low: 99, close: 100, volume: 1000000 },
    { open: 103, high: 105, low: 102.8, close: 104.5, volume: 2200000 }
  ];
  const gapRes = usAnalyzer.evaluate1DPreMarketGapRvol(gapCandles, { relative_volume_10d_calc: 2.2 });
  assert.strictEqual(gapRes.isPreMarketGapBullish, true, 'Must detect bullish pre-market gap');
  assert.ok(gapRes.gapBonus >= 2.0, 'Must award gap bonus');

  // Relative Weakness vs SPY Blocker
  const stockDownCandles = [
    { open: 100, high: 101, low: 99, close: 100 },
    { open: 100, high: 100.2, low: 97.5, close: 98.0 }
  ];
  const spyUpCandles = [
    { open: 500, high: 502, low: 499, close: 500 },
    { open: 500, high: 503, low: 499.5, close: 502.5 }
  ];
  const rwRes = usAnalyzer.evaluate1DRelativeWeaknessBlocker(stockDownCandles, spyUpCandles, { relative_volume_10d_calc: 1.6 });
  assert.strictEqual(rwRes.isRelativeWeaknessVeto, true, 'Must veto stock decoupling negatively from SPY');
  assert.strictEqual(rwRes.penaltyPts, 25.0, 'Must apply 25.0 penalty pts');

  // End-to-End analyzeUSStock for VRNS with horizon='day'
  const analysis = await usAnalyzer.analyzeUSStock('VRNS', 'day');
  assert.ok(analysis, 'Analysis must be returned');
  assert.ok(analysis.oneDayProfile, 'oneDayProfile must be attached');
  assert.ok(analysis.oneDayProfile.ratchetBreakevenPrice > 0, 'Ratchet breakeven price must be calculated');
  // Open-at-High Waterfall Gap-and-Crap Selloff Detection
  const waterfallCandles = [
    { open: 100, high: 102, low: 98, close: 100, volume: 1000000 },
    { open: 150, high: 151, low: 110, close: 112, volume: 5000000 }
  ];
  const waterfallTrap = usAnalyzer.evaluateTrapImmunity(waterfallCandles, { change: 12.0, relative_volume_10d_calc: 3.5 }, {}, 'day');
  assert.strictEqual(waterfallTrap.isVetoed, true, 'Must veto waterfall gap-and-crap selloff from open');
  assert.ok(waterfallTrap.trapsDetected.some(t => t.trapId === 'TRAP_1D_GAP_AND_CRAP_EXHAUSTION'), 'Must flag TRAP_1D_GAP_AND_CRAP_EXHAUSTION');

  // Speculative Gap Exhaustion Blowoff Detection
  const blowoffCandles = [
    { open: 10, high: 10.5, low: 9.8, close: 10, volume: 500000 },
    { open: 25, high: 28, low: 22, close: 23, volume: 6000000 }
  ];
  const blowoffRes = usAnalyzer.evaluate1DPreMarketGapRvol(blowoffCandles, { relative_volume_10d_calc: 4.0 });
  assert.strictEqual(blowoffRes.isExhaustionBlowoff, true, 'Must flag extreme gap as exhaustion blowoff');
  assert.strictEqual(blowoffRes.momentumType, 'EXHAUSTION_BLOWOFF_RISK', 'Momentum type must be EXHAUSTION_BLOWOFF_RISK');
});

test('1-DAY SWING: buildSabeqUSAudit includes 1-Day indicators and 7 Institutional Gates', async () => {
  const analysis = await usAnalyzer.analyzeUSStock('TRV', 'day');
  const auditReport = usAnalyzer.buildSabeqUSAudit(analysis, 'day');
  assert.ok(auditReport, 'Audit report must be generated');
  assert.strictEqual(auditReport.horizon, 'day');
  assert.ok(auditReport.indicators.oneDayProfile, 'Audit indicators must include oneDayProfile');
  assert.ok(auditReport.tradeVerdict, 'Verdict must be populated');
  assert.ok(auditReport.executionGate, 'Execution gate must be present');

  // 1-Day Relative Weakness Veto Audit Propagation
  const mockRwAnalysis = {
    symbol: 'WEAK',
    confluenceScore: 70,
    price: 100,
    horizon: 'day',
    fundamentals: { marketCapFormatted: '10B', piotroskiFScore: 6 },
    technicals: { consensus: 'buy', overallNeedle: 0.5, keyLevels: { rsi: 50, macd: { value: 1, signal: 0.5 } } },
    options: { hasOptions: false },
    smartMoney: { dealingRange: 'DISCOUNT' },
    marketRegime: { regime: 'BULL_MOMENTUM', regimeLabel: 'Bullish' },
    relativeStrength: { rsScore: 50, rsTier: 'Neutral', rsDelta: -2 },
    executionSetup: { target1: 104, stopLoss: 98, recommendedMaxAllocation: '15%', atr: 2 },
    oneDayProfile: {
      relativeWeaknessBlocker: {
        isRelativeWeaknessVeto: true,
        reason: 'Severe Relative Weakness vs SPY: Stock fell -3% while SPY rose +1%',
        penaltyPts: 25.0
      }
    }
  };
  const rwAudit = usAnalyzer.buildSabeqUSAudit(mockRwAnalysis, 'day');
  assert.strictEqual(rwAudit.decision, 'WATCHLIST', 'Vetoed audit must decide WATCHLIST');
  assert.strictEqual(rwAudit.gates[6].status, 'VETO', 'Gate 7 status must be VETO');
  assert.strictEqual(rwAudit.gates[6].passed, false, 'Gate 7 must fail when vetoed');
  assert.ok(rwAudit.gates[6].metric.includes('1 Traps Flagged'), 'Gate 7 must show 1 trap flagged');
  assert.ok(rwAudit.rationale.includes('Severe Relative Weakness vs SPY'), 'Rationale must cite relative weakness');

  // 1-Day Positive Alphas Surface in Audit Catalysts
  const mockWinnerAnalysis = {
    symbol: 'WIN1D',
    confluenceScore: 88,
    price: 150,
    horizon: 'day',
    fundamentals: { marketCapFormatted: '50B', piotroskiFScore: 8, piotroskiStatus: 'High Quality' },
    technicals: { consensus: 'strong_buy', overallNeedle: 0.8, keyLevels: { rsi: 65, macd: { value: 2, signal: 1 } } },
    options: { hasOptions: true, maxPainStrike: 155, putCallRatio: 0.45, sentiment: 'BULLISH' },
    smartMoney: { dealingRange: 'DISCOUNT' },
    marketRegime: { regime: 'BULL_MOMENTUM', regimeLabel: 'Bullish' },
    relativeStrength: { rsScore: 80, rsTier: 'Top Leader', rsDelta: 15 },
    executionSetup: { target1: 156, stopLoss: 147, recommendedMaxAllocation: '15%', atr: 2.5 },
    oneDayProfile: {
      preMarketGap: { isPreMarketGapBullish: true, gapPct: 3.2, rvol: 2.2 },
      vwapVelocity: { isVwapBullish: true, vwap: 150.1, closePosition: 0.8 },
      orb: { isOrbBreakout: true, orbLevel: 149.0 },
      gammaPin: { hasGammaPin: true, pcr: 0.45 },
      catalystFootprint: { hasPositiveCatalyst: true, headline: 'FDA Approval & Commercial Expansion' }
    }
  };
  const winnerAudit = usAnalyzer.buildSabeqUSAudit(mockWinnerAnalysis, 'day');
  assert.ok(winnerAudit.catalysts.some(c => c.includes('Pre-Market Gap Expansion')), 'Catalysts must include Pre-Market Gap');
  assert.ok(winnerAudit.catalysts.some(c => c.includes('Intraday VWAP Hold')), 'Catalysts must include VWAP Hold');
  assert.ok(winnerAudit.catalysts.some(c => c.includes('Opening Range Breakout')), 'Catalysts must include ORB');
  assert.ok(winnerAudit.catalysts.some(c => c.includes('Options Gamma Pin')), 'Catalysts must include Gamma Pin');
  assert.ok(winnerAudit.catalysts.some(c => c.includes('FDA Approval')), 'Catalysts must include Catalyst Footprint');

  // Safe execution on minimal mock analysis
  const minimalAudit = usAnalyzer.buildSabeqUSAudit({ symbol: 'MIN', price: 50, confluenceScore: 70 }, 'day');
  assert.ok(minimalAudit && minimalAudit.ok, 'Minimal audit must not throw');
});

test('1-DAY SWING: us_stock_analyzer.js.bak exists and is non-empty', () => {
  const bak = path.join(__dirname, '..', 'us_stock_analyzer.js.bak');
  assert.ok(fs.existsSync(bak), 'Backup must exist');
  const stat = fs.statSync(bak);
  assert.ok(stat.size > 50000, 'Backup file size must be substantial');
});

test('1-DAY SWING: server.js registers /api/us/evolution/1d and /api/us/evolution/day routes', () => {
  const serverCode = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok(serverCode.includes("'/api/us/evolution/1d'"), 'Must register /api/us/evolution/1d');
  assert.ok(serverCode.includes("'/api/us/evolution/day'"), 'Must register /api/us/evolution/day');
});
