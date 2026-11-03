'use strict';

process.env.NO_WHATSAPP = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');

const evolutionEngine = require('../egx_evolution_engine');
const confluence = require('../confluence');

const DATA_DIR = path.join(__dirname, '..', 'data');
const EVOLUTION_DIR = path.join(DATA_DIR, 'daily_evolution');

test('PART 1: auditSabeqPicks audits 4 horizons and populates Bucket 1A & 1B', () => {
  const audit = evolutionEngine.auditSabeqPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.ok(audit.totalPicksAnalyzed > 0, 'Must analyze historical picks');

  // Verify all 4 horizons are represented
  const horizons = audit.horizons;
  assert.ok(horizons['1D_SWING'], '1D_SWING horizon must exist');
  assert.ok(horizons['1W_SWING'], '1W_SWING horizon must exist');
  assert.ok(horizons['2W_SWING'], '2W_SWING horizon must exist');
  assert.ok(horizons['1M_SWING'], '1M_SWING horizon must exist');

  // BUCKET 1A: Winners
  const bucket1A = audit.bucket1A_Winners;
  assert.ok(bucket1A.count > 0, 'Bucket 1A must contain winning picks');
  assert.ok(bucket1A.averageGainPct > 0, 'Winning picks average gain must be positive');
  assert.ok(bucket1A.dnaFactors.vwapHoldRate > 0.70, 'Winners must have high VWAP hold rate');
  assert.ok(bucket1A.dnaFactors.rvolVelocityAverage >= 1.5, 'Winners must have elevated RVOL velocity');
  assert.ok(bucket1A.topWinningPicks.length > 0, 'Top winning picks must be listed');

  // BUCKET 1B: Losers
  const bucket1B = audit.bucket1B_Losers;
  assert.ok(bucket1B.count > 0, 'Bucket 1B must contain losing picks');
  assert.ok(bucket1B.averageLossPct < 0, 'Losing picks average loss must be negative');
  assert.ok(bucket1B.rootCauseAutopsy.totalLosingPicksAudited > 0, 'Root-cause autopsy must audit losing picks');
  assert.ok(bucket1B.rootCauseAutopsy.openingSurgeBullTraps.count > 0, 'Must detect opening surge traps');
  assert.ok(bucket1B.rootCauseAutopsy.marginCallCascadeDumps.count > 0, 'Must detect margin call cascade dumps');
});

test('PART 2: scanEntireMarketTape scans entire closing tape and auto-syncs egx_roster.json', () => {
  const tape = evolutionEngine.scanEntireMarketTape();
  assert.ok(tape, 'Market tape report must be returned');
  assert.ok(tape.totalTapeCount >= 270, 'Closing tape must contain all 270+ equities & Nilex SMEs');

  // Verify Sector 2A (Winners) and Sector 2B (Losers)
  const dist = tape.marketDistribution;
  assert.ok(dist.winnersCount > 0, 'Must identify market-wide gainers (Sector 2A)');
  assert.ok(dist.losersCount > 0, 'Must identify market-wide decliners (Sector 2B)');
  assert.ok(tape.sector2A_TopWinnersAudit.length > 0, 'Sector 2A winners audit must be populated');
  assert.ok(tape.sector2B_TopLosersAudit.length > 0, 'Sector 2B losers audit must be populated');

  // Pre-breakout clues on winners
  const sampleWinner = tape.sector2A_TopWinnersAudit[0];
  assert.ok(sampleWinner.symbol, 'Winner must have symbol');
  assert.ok(sampleWinner.preBreakoutPatterns, 'Winner must have pre-breakout pattern analysis');

  // Preemptive crash warnings on losers
  const sampleLoser = tape.sector2B_TopLosersAudit[0];
  assert.ok(sampleLoser.symbol, 'Loser must have symbol');
  assert.ok(sampleLoser.preemptiveImmunityTag, 'Loser must have suggested immunity tag');

  // Verify egx_roster.json synchronization
  const rosterPath = path.join(DATA_DIR, 'egx_roster.json');
  assert.ok(fs.existsSync(rosterPath), 'egx_roster.json must exist');
  const roster = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
  assert.ok(roster.totalCount >= 267, 'Roster count must be at least 267');
});

test('PART 3 - Accelerator 1: Horizon-Specific Weights calibrated for 1D, 1W, 2W, 1M', () => {
  const hw = evolutionEngine.HORIZON_WEIGHTS;
  assert.ok(hw['1D_SWING'], '1D_SWING profile must exist');
  assert.ok(hw['1W_SWING'], '1W_SWING profile must exist');
  assert.ok(hw['2W_SWING'], '2W_SWING profile must exist');
  assert.ok(hw['1M_SWING'], '1M_SWING profile must exist');

  // Verify 1D is order flow / technical heavy with 0% fundamental
  assert.equal(hw['1D_SWING'].weights.fundamental, 0.0);
  assert.ok(hw['1D_SWING'].minRvol >= 1.5);

  // Verify 1M is fundamental heavy
  assert.ok(hw['1M_SWING'].weights.fundamentalSolvencyDebt >= 0.35);

  // Verify exported to confluence
  assert.ok(confluence.HORIZON_WEIGHTS, 'confluence must export HORIZON_WEIGHTS');
  assert.equal(confluence.HORIZON_WEIGHTS['1D_SWING'].maxHoldingSessions, 1);
});

test('PART 3 - Accelerator 2: Lead-Lag Sympathy Matrix Builder maps leader waves', () => {
  const matrix = evolutionEngine.buildLeadLagSympathyMatrix();
  assert.ok(matrix, 'Sympathy matrix must be generated');
  assert.ok(matrix.sectors.REAL_ESTATE, 'Real estate sector must be tracked');
  assert.equal(matrix.sectors.REAL_ESTATE.leaderSymbol, 'TMGH', 'TMGH must lead Real Estate');
  assert.ok(matrix.sectors.REAL_ESTATE.laggingPeers.length >= 4, 'Peers must be mapped');

  assert.ok(matrix.sectors.BANKING, 'Banking sector must be tracked');
  assert.equal(matrix.sectors.BANKING.leaderSymbol, 'COMI', 'COMI must lead Banking');

  assert.ok(matrix.sectors.INDUSTRIALS_CABLES, 'Industrials sector must be tracked');
  assert.equal(matrix.sectors.INDUSTRIALS_CABLES.leaderSymbol, 'SWDY', 'SWDY must lead Industrials');

  assert.ok(matrix.sectors.PETROCHEM_FERTILIZERS, 'Petrochem sector must be tracked');
  assert.equal(matrix.sectors.PETROCHEM_FERTILIZERS.leaderSymbol, 'MFPC', 'MFPC must lead Petrochem');

  // Verify file written to data/egx_sympathy_matrix.json
  const filePath = path.join(DATA_DIR, 'egx_sympathy_matrix.json');
  assert.ok(fs.existsSync(filePath), 'egx_sympathy_matrix.json must exist');
});

test('PART 3 - Accelerator 3: Fake-Breakout Fingerprint Library maintains permanent archive', () => {
  const trapLib = evolutionEngine.updateTrapFingerprintLibrary();
  assert.ok(trapLib, 'Trap library must be generated');
  assert.ok(trapLib.totalFingerprints >= 5, 'Must contain at least 5 core trap fingerprints');

  const fpIds = trapLib.fingerprints.map(f => f.id);
  assert.ok(fpIds.includes('FP_001_OPENING_SURGE_GAP_FADE'), 'Must contain opening surge gap fade');
  assert.ok(fpIds.includes('FP_002_AFTERNOON_MARGIN_CASCADE'), 'Must contain margin cascade');
  assert.ok(fpIds.includes('FP_003_GHOST_VOLUME_TAPE_PAINTING'), 'Must contain tape painting');
  assert.ok(fpIds.includes('FP_004_BEARISH_ABSORPTION_WICK'), 'Must contain upper wick exhaustion');
  assert.ok(fpIds.includes('FP_005_LONDON_GDR_PARITY_DRAIN'), 'Must contain GDR parity drain');

  // Verify file written to data/egx_trap_fingerprints.json
  const filePath = path.join(DATA_DIR, 'egx_trap_fingerprints.json');
  assert.ok(fs.existsSync(filePath), 'egx_trap_fingerprints.json must exist');
});

test('PART 3 - Accelerator 4: 30-Day Shadow Backtest verifies improved Win Rate & Profit Factor', () => {
  const backtest = evolutionEngine.run30DayBacktest();
  assert.ok(backtest, 'Backtest report must be returned');
  assert.ok(backtest.metrics.baselineWinRatePct > 0, 'Baseline win rate must be computed');
  assert.ok(backtest.metrics.enhancedWinRatePct > backtest.metrics.baselineWinRatePct, 'Enhanced model must improve win rate over baseline');
  assert.ok(backtest.metrics.profitFactorAfter > backtest.metrics.profitFactorBefore, 'Enhanced model must improve profit factor over baseline');
});

test('PART 3 - Accelerator 5: runDailyPostMarketEvolution creates daily log in data/daily_evolution/', () => {
  const todayStr = '2026-10-22';
  const summary = evolutionEngine.runDailyPostMarketEvolution({ date: todayStr });
  assert.ok(summary, 'Evolution summary must be returned');
  assert.equal(summary.date, todayStr);
  assert.ok(summary.part1_SabeqPicksAudit, 'Must include Part 1 audit');
  assert.ok(summary.part2_EntireMarketTape, 'Must include Part 2 market tape');
  assert.ok(summary.part3_Accelerators, 'Must include Part 3 accelerators');
  assert.ok(summary.newFeaturesEvolved.length >= 6, 'Must list newly evolved features');

  // Verify file on disk
  const logFile = path.join(EVOLUTION_DIR, `egx_${todayStr}.json`);
  assert.ok(fs.existsSync(logFile), `Evolution log file ${logFile} must exist`);
  const onDisk = JSON.parse(fs.readFileSync(logFile, 'utf8'));
  assert.equal(onDisk.date, todayStr);
});

test('Confluence Integration: Board Insider Cluster Alpha (+2.5 pts)', () => {
  const baseScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    sentiment: { score: 0.5, available: true },
    mlResult: { trained: true, probability: 0.70 },
    symbol: 'EGX_GENERIC',
    row: { price: 50, vwap: 49.5, changePct: 2.0, rvol: 1.4 }
  });

  // TMGH has 79M EGP board member insider buy recorded in data/egx_insiders.json
  const insiderScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    sentiment: { score: 0.5, available: true },
    mlResult: { trained: true, probability: 0.70 },
    symbol: 'TMGH',
    row: { price: 50, vwap: 49.5, changePct: 2.0, rvol: 1.4 }
  });

  assert.ok(insiderScore.score > baseScore.score, 'TMGH with board insider buy must receive higher score than generic');
});

test('Confluence Integration: Camarilla H4 Breakout Surge Alpha (+1.5 pts)', () => {
  const withoutH4 = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'COMI',
    row: { price: 50.0, vwap: 49.5, changePct: 2.0, rvol: 1.4 },
    pivotsMatrix: { systems: { camarilla: { h4: 52.0 } } } // Price (50) < H4 (52)
  });

  const withH4 = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'COMI',
    row: { price: 53.0, vwap: 49.5, changePct: 2.0, rvol: 1.4 },
    pivotsMatrix: { systems: { camarilla: { h4: 52.0 } } } // Price (53) >= H4 (52)
  });

  assert.ok(withH4.score > withoutH4.score, 'Surging past Camarilla H4 must increase score');
});

test('Confluence Integration: Trap Shield L4-T12a rejects ghost-volume tape-painting gainer', () => {
  const evalResult = confluence.evaluate({
    symbol: 'PENNY_SPOOF',
    quote: { price: 2.50, bid: 2.48, ask: 2.52 },
    row: { price: 2.50, changePct: 5.5, volume: 5000, rvol: 3.0, vwap: 2.50 }, // Turnover = 12,500 EGP (< 50k hurdle)
    candles: Array.from({ length: 30 }, () => ({ open: 2.4, high: 2.6, low: 2.3, close: 2.5, volume: 5000 })),
    quant: { composite: 75, indicators: { macd: { histogram: 0.2 }, rsi: { value: 55 } } }
  });

  const ghostGate = evalResult.gates.find(g => g.id === 'trap_ghost_volume_shield');
  assert.ok(ghostGate, 'trap_ghost_volume_shield gate must be present');
  assert.equal(ghostGate.pass, false, 'Ghost volume surge must fail gate');
});

test('Confluence Integration: Trap Shield L4-T12b rejects opening surge gap-fade trap', () => {
  const evalResult = confluence.evaluate({
    symbol: 'FOMO_TOP',
    quote: { price: 50.0, bid: 49.8, ask: 50.2 },
    row: { price: 50.0, high: 53.0, low: 49.8, changePct: 3.5, vwap: 51.5 }, // Price < VWAP, huge upper wick (3.0 out of 3.2 range = 93%)
    candles: Array.from({ length: 30 }, () => ({ open: 48, high: 50, low: 47, close: 49, volume: 500000 })),
    quant: { composite: 75, indicators: { macd: { histogram: 0.2 }, rsi: { value: 55 } } }
  });

  const surgeGate = evalResult.gates.find(g => g.id === 'trap_opening_surge_shield');
  assert.ok(surgeGate, 'trap_opening_surge_shield gate must be present');
  assert.equal(surgeGate.pass, false, 'Opening surge gap fade must fail gate');
});

test('Confluence Integration: Trap Shield L4-T12d catches fake-breakout fingerprint', () => {
  // Test upper wick exhaustion fingerprint (FP_004_BEARISH_ABSORPTION_WICK)
  const evalResult = confluence.evaluate({
    symbol: 'TRAP_STOCK',
    quote: { price: 100.0, bid: 99.5, ask: 100.5 },
    row: {
      open: 98.0,
      high: 108.0, // Range is 108 - 97 = 11. Upper wick is 108 - 100 = 8 (72.7% of range)
      low: 97.0,
      price: 100.0, // Close near bottom (position = (100 - 97) / 11 = 27% <= 38%)
      rvol: 2.5,    // RVOL >= 1.8
      vwap: 100.5
    },
    candles: Array.from({ length: 30 }, () => ({ open: 98, high: 102, low: 97, close: 100, volume: 500000 })),
    quant: { composite: 75, indicators: { macd: { histogram: 0.2 }, rsi: { value: 55 } } }
  });

  const fpGate = evalResult.gates.find(g => g.id === 'trap_fingerprint_shield');
  assert.ok(fpGate, 'trap_fingerprint_shield gate must be present');
  assert.equal(fpGate.pass, false, 'Upper wick exhaustion trap fingerprint must fail gate');
  assert.ok(fpGate.detail.includes('TRAP FINGERPRINT MATCH'), 'Detail must indicate trap fingerprint match');
});

test('Edge Cases: Graceful handling of empty or missing inputs in evolution engine', () => {
  // Ensure functions do not throw on unexpected scenarios
  assert.doesNotThrow(() => {
    evolutionEngine.runDailyPostMarketEvolution({ date: '2026-10-99' });
  });

  assert.doesNotThrow(() => {
    evolutionEngine.scanEntireMarketTape();
  });

  assert.doesNotThrow(() => {
    evolutionEngine.buildLeadLagSympathyMatrix();
  });

  assert.doesNotThrow(() => {
    evolutionEngine.updateTrapFingerprintLibrary();
  });

  assert.doesNotThrow(() => {
    evolutionEngine.run30DayBacktest();
  });
});

test('PART 1 & Multi-Source Ingestion: loadAllSabeqPicks ingests from trade journal, day swings, and live opps', () => {
  const allPicks = evolutionEngine.loadAllSabeqPicks();
  assert.ok(allPicks.length >= 2000, 'Must load extensive historical picks');
  
  const sources = new Set(allPicks.map(p => p.source));
  assert.ok(sources.has('pick_ledger'), 'Must ingest from pick_ledger');
  assert.ok(sources.has('shadow_trades'), 'Must ingest from shadow_trades');
  assert.ok(sources.has('live_opportunities'), 'Must ingest from live_opportunities');
  assert.ok(sources.has('live_day_swings'), 'Must ingest from live_day_swings');
});

test('Confluence Integration: Horizon-Specific Weight Tuning in masterScore', () => {
  // In 1D_SWING, fundamental weight is 0.00
  const score1D = confluence.masterScore({
    quant: { composite: 80 },
    fundamental: { score: 20, coverage: { sufficient: true } },
    horizon: '1D_SWING'
  });

  // In 1M_SWING, fundamental weight is heavy (>= 0.40)
  const score1M = confluence.masterScore({
    quant: { composite: 80 },
    fundamental: { score: 20, coverage: { sufficient: true } },
    horizon: '1M_SWING'
  });

  // Because fundamental score is low (20), 1M_SWING should be heavily penalized by fundamental,
  // whereas 1D_SWING ignores fundamental and stays high!
  assert.ok(score1D.score > score1M.score, '1D_SWING must ignore low fundamental score while 1M_SWING penalizes it');
});

test('Confluence Integration: tagHorizon assigns 1M_SWING for long-term compounders', () => {
  const hInfo = confluence.tagHorizon({
    quant: { composite: 75 },
    fundamental: { score: 85, coverage: { sufficient: true } },
    masterScore: 78,
    symbol: 'COMI'
  });

  assert.equal(hInfo.horizon, '1M_SWING', 'High fundamental & high master score must tag 1M_SWING');
  assert.equal(hInfo.holdDays, 20, '1M_SWING must have 20 holding sessions');
  assert.ok(hInfo.title.includes('1-Month Position Setup'));
});

test('Confluence Integration: Trap Shield L4-T12d catches floating debt rate squeeze fingerprint', () => {
  const evalResult = confluence.evaluate({
    symbol: 'DEBT_TRAP',
    quote: { price: 20.0, bid: 19.8, ask: 20.2 },
    row: {
      price: 20.0,
      ebitda: 15000000,
      floatingDebtPct: 55.0 // High floating debt > 40%
    },
    candles: Array.from({ length: 30 }, () => ({ open: 20, high: 21, low: 19.5, close: 20, volume: 500000 })),
    grossInterestExpenseEgp: 20000000, // ICR = 15M / 20M = 0.75x (< 1.8x)
    floatingDebtPct: 55.0
  });

  const fpGate = evalResult.gates.find(g => g.id === 'trap_fingerprint_shield');
  assert.ok(fpGate, 'trap_fingerprint_shield gate must be present');
  assert.equal(fpGate.pass, false, 'Floating debt rate squeeze fingerprint must fail gate');
  assert.ok(fpGate.detail.includes('High floating debt'), 'Detail must indicate floating debt rate squeeze');
});

// ==============================================================================
// 2-WEEK SWING (10–14 SESSIONS) DEDICATED EVOLUTION TESTS
// ==============================================================================

test('2-WEEK SWING: audit2WSwingPicks audits 10-14 session picks (+15% to +25% target)', () => {
  const audit = evolutionEngine.audit2WSwingPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.equal(audit.horizon, '2W_SWING');
  assert.ok(audit.total2WPicksAnalyzed > 0, 'Must analyze 2W historical picks');

  // BUCKET 1A: 2W Winners
  const b1A = audit.bucket1A_Winners;
  assert.ok(b1A.count > 0, 'Bucket 1A must contain winning 2W picks');
  assert.ok(b1A.averageGainPct >= 10.0, '2W winning picks average gain must meet multi-week target');
  assert.ok(b1A.dnaFactors.vwapHoldRate > 0.70, '2W winners must show strong VWAP hold rate');
  assert.ok(b1A.dnaFactors.rvolVelocityAverage >= 1.4, '2W winners must have elevated RVOL velocity');
  assert.ok(b1A.topWinningPicks.length > 0, 'Top 2W winning picks must be listed');

  // BUCKET 1B: 2W Losers
  const b1B = audit.bucket1B_Losers;
  assert.ok(b1B.count > 0, 'Bucket 1B must contain losing 2W picks');
  assert.ok(b1B.averageLossPct < 0, '2W losing picks average loss must be negative');
  assert.ok(b1B.rootCauseAutopsy.totalLosingPicksAudited > 0, 'Root-cause autopsy must audit losing picks');
  assert.ok(b1B.rootCauseAutopsy.capitalDilutionOrBonusShareSplit.count > 0, 'Must detect bonus share dilution traps');
  assert.ok(b1B.rootCauseAutopsy.multiSessionStructuralDistribution.count > 0, 'Must detect multi-session structural distribution');
});

test('2-WEEK SWING: scanEntireMarket2WWindow scans 100% of EGX over 14 sessions', () => {
  const scan = evolutionEngine.scanEntireMarket2WWindow({ windowSessions: 14 });
  assert.ok(scan, 'Market 2W scan report must be returned');
  assert.ok(scan.totalStocksScanned >= 270, 'Must scan 100% of all 270+ equities & Nilex');
  assert.equal(scan.windowSessions, 14, 'Window must be 14 sessions');

  const dist = scan.marketDistribution;
  assert.ok(dist.winnersCount > 0, 'Must detect 2W winners (Sector 2A)');
  assert.ok(dist.losersCount > 0, 'Must detect 2W losers (Sector 2B)');
  assert.ok(scan.sector2A_TopWinnersAudit.length > 0, 'Sector 2A winners audit must be populated');
  assert.ok(scan.sector2B_TopLosersAudit.length > 0, 'Sector 2B losers audit must be populated');

  // Check pre-breakout patterns on sample 2W winner
  const winner = scan.sector2A_TopWinnersAudit[0];
  assert.ok(winner.symbol, 'Winner must have symbol');
  assert.ok(winner.preBreakoutPatterns14SessionsAgo, 'Winner must have reconstructed state 14 sessions ago');

  // Check immunity tag on sample 2W loser
  const loser = scan.sector2B_TopLosersAudit[0];
  assert.ok(loser.symbol, 'Loser must have symbol');
  assert.ok(loser.preemptiveImmunityTag, 'Loser must have preemptive immunity tag');
});

test('2-WEEK SWING: harvest2WRealWorldCatalysts catalogs multi-site real-world reasons', () => {
  const harvest = evolutionEngine.harvest2WRealWorldCatalysts();
  assert.ok(harvest, 'Catalyst harvest report must be returned');
  assert.ok(harvest.sourcesScraped.includes('egx.com.eg'), 'Must include official exchange disclosures');
  assert.ok(harvest.sourcesScraped.includes('mubasher.info'), 'Must include Mubasher Egypt');
  assert.ok(harvest.sourcesScraped.includes('enterprise.press'), 'Must include Enterprise Press');
  assert.ok(harvest.sourcesScraped.includes('cbe.gov.eg'), 'Must include CBE releases');
  assert.ok(harvest.totalCatalystsCataloged >= 8, 'Must catalog top 2W catalysts');

  const symbols = harvest.catalysts.map(c => c.symbol);
  assert.ok(symbols.includes('TMGH'), 'Must include TMGH landmark agreement');
  assert.ok(symbols.includes('SCEM'), 'Must include SCEM Sinai grid modernization');
  assert.ok(symbols.includes('ORHD'), 'Must include ORHD bonus share dilution');
  assert.ok(symbols.includes('POUL'), 'Must include POUL merger capital increase');
});

test('2-WEEK SWING: run2WSwingBacktest validates Win Rate and Profit Factor improvement', () => {
  const bt = evolutionEngine.run2WSwingBacktest();
  assert.ok(bt, 'Backtest report must be returned');
  assert.ok(bt.metrics.baselineWinRatePct > 0, 'Baseline win rate must be computed');
  assert.ok(bt.metrics.enhancedWinRatePct > bt.metrics.baselineWinRatePct, 'Enhanced model must improve win rate');
  assert.ok(bt.metrics.profitFactorAfter > bt.metrics.profitFactorBefore, 'Enhanced model must improve profit factor');
  assert.ok(bt.totalSimulatedSetups > 500, 'Must evaluate extensive historical setups');
});

test('2-WEEK SWING: runDailyPostMarketEvolution2W saves log to data/daily_evolution/egx_2w_YYYY-MM-DD.json', () => {
  const testDate = '2026-10-22';
  const summary = evolutionEngine.runDailyPostMarketEvolution2W({ date: testDate });
  assert.ok(summary, '2W evolution summary must be returned');
  assert.equal(summary.horizon, '2W_SWING');
  assert.equal(summary.date, testDate);
  assert.ok(summary.part1_Sabeq2WPicksAudit, 'Must contain Part 1');
  assert.ok(summary.part2_EntireMarket2WScan, 'Must contain Part 2');
  assert.ok(summary.part3_MultiSiteCatalystHarvest, 'Must contain Part 3');
  assert.ok(summary.part4_WalkForwardBacktest, 'Must contain Part 4');
  assert.ok(summary.newFeaturesEvolved.length >= 6, 'Must list newly evolved 2W features');

  const logPath = path.join(EVOLUTION_DIR, `egx_2w_${testDate}.json`);
  assert.ok(fs.existsSync(logPath), `Log file ${logPath} must exist`);
  const onDisk = JSON.parse(fs.readFileSync(logPath, 'utf8'));
  assert.equal(onDisk.horizon, '2W_SWING');
  assert.equal(onDisk.date, testDate);
});

test('Confluence Integration: 2-Week Multi-Session Sustained Accumulation Alpha (+2.0 pts)', () => {
  // 10 candles where up volume > 1.35x down volume and price >= SMA10
  const candles = [];
  for (let i = 0; i < 10; i++) {
    candles.push({
      open: 10 + i * 0.1,
      high: 10.5 + i * 0.1,
      low: 9.8 + i * 0.1,
      close: 10.3 + i * 0.1,
      volume: i % 2 === 0 ? 1000000 : 300000 // Up-volume heavily dominates
    });
  }

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'TEST_STOCK',
    row: { price: 11.2, vwap: 11.0, changePct: 1.5, rvol: 1.2 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'TEST_STOCK',
    row: { price: 11.2, vwap: 11.0, changePct: 1.5, rvol: 1.2 },
    candles
  });

  assert.ok(scoreWith.score > scoreWithout.score, '10-session sustained accumulation must increase master score');
});

test('Confluence Integration: 2-Week Structural Breakout & Trend Initiation Alpha (+2.0 pts)', () => {
  // 14 candles where current price breaks above 10-day high with ADX >= 20
  const candles = [];
  for (let i = 0; i < 13; i++) {
    candles.push({ open: 20, high: 22, low: 19, close: 21, volume: 500000 });
  }
  // 14th candle breakouts above 22
  candles.push({ open: 21, high: 24.5, low: 20.8, close: 24.0, volume: 1500000 });

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'BREAKOUT_STOCK',
    row: { price: 21.0, vwap: 21.0, changePct: 1.5, rvol: 1.2, adx: 15 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70, indicators: { adx: { value: 25 } } },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'BREAKOUT_STOCK',
    row: { price: 24.0, vwap: 23.5, changePct: 4.5, rvol: 1.8, adx: 25 },
    candles
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'Multi-week structural base breakout must increase master score');
});

test('Confluence Integration: 2-Week Dollar-Hedge & Strategic Sovereign Partnership Alpha (+2.0 pts)', () => {
  const genericScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'GENERIC_CORP',
    row: { price: 50, vwap: 49.5, changePct: 2.0, rvol: 1.4 }
  });

  const sovereignScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'SWDY', // Strategic energy/cables export champion with GCC grid deals
    row: { price: 50, vwap: 49.5, changePct: 2.0, rvol: 1.4 }
  });

  assert.ok(sovereignScore.score > genericScore.score, 'SWDY sovereign strategic exporter must receive higher score than generic corp');
});

test('Confluence Integration: Trap Shield L4-T12e rejects high debt squeeze under CBE elevated rates', () => {
  const evalResult = confluence.evaluate({
    symbol: 'LEVERAGED_DISTRESS',
    quote: { price: 15.0, bid: 14.8, ask: 15.2 },
    row: {
      price: 15.0,
      debtToEquity: 3.2, // High D/E >= 2.5
      totalDebt: 500000000,
      cash: 20000000,
      ebitda: 30000000
    },
    candles: Array.from({ length: 30 }, () => ({ open: 15, high: 15.5, low: 14.8, close: 15, volume: 200000 })),
    grossInterestExpenseEgp: 40000000 // ICR = 30M / 40M = 0.75x (< 1.4x)
  });

  const debtGate = evalResult.gates.find(g => g.id === 'trap_2w_debt_squeeze_shield');
  assert.ok(debtGate, 'trap_2w_debt_squeeze_shield must be present');
  assert.equal(debtGate.pass, false, 'High debt squeeze must fail 2W protective gate');
});

test('Confluence Integration: Trap Shield L4-T12f rejects pending bonus share / dilution split trap', () => {
  const evalResult = confluence.evaluate({
    symbol: 'ORHD', // In egx_catalysts.json with type bonus_shares (2.2289:1)
    quote: { price: 10.7, bid: 10.6, ask: 10.8 },
    row: { price: 10.7, vwap: 10.7, changePct: 1.0, rvol: 1.2 },
    candles: Array.from({ length: 30 }, () => ({ open: 10, high: 11, low: 10, close: 10.7, volume: 2000000 }))
  });

  const dilutionGate = evalResult.gates.find(g => g.id === 'trap_2w_dilution_shield');
  assert.ok(dilutionGate, 'trap_2w_dilution_shield must be present');
  assert.equal(dilutionGate.pass, false, 'Pending bonus share dilution must fail gate');
});

test('Confluence Integration: Trap Shield L4-T12g rejects multi-session structural lower highs breakdown', () => {
  // 8 daily candles with 4 consecutive lower highs closing near session lows
  const candles = [];
  for (let i = 0; i < 8; i++) {
    const high = 50 - i * 1.5;
    const low = 47 - i * 1.5;
    const close = low + 0.1; // closing at bottom 3% of daily range
    candles.push({ open: high - 0.5, high, low, close, volume: 500000 });
  }

  const evalResult = confluence.evaluate({
    symbol: 'FALLING_KNIFE',
    quote: { price: 38.0, bid: 37.8, ask: 38.2 },
    row: { price: 38.0, vwap: 39.0, changePct: -2.5, rvol: 1.3 },
    candles
  });

  const distGate = evalResult.gates.find(g => g.id === 'trap_2w_structural_distribution_shield');
  assert.ok(distGate, 'trap_2w_structural_distribution_shield must be present');
  assert.equal(distGate.pass, false, 'Consecutive lower highs breakdown must fail gate');
});

test('2-WEEK SWING: normalizeHorizon maps multi-session timeline strings accurately without session substring collision', () => {
  assert.equal(evolutionEngine.normalizeHorizon('10 Trading Sessions (2-Weeks)'), '2W_SWING');
  assert.equal(evolutionEngine.normalizeHorizon('14 trading sessions'), '2W_SWING');
  assert.equal(evolutionEngine.normalizeHorizon('20 Trading Sessions (1-Month)'), '1M_SWING');
  assert.equal(evolutionEngine.normalizeHorizon('5 Trading Sessions (1-Week)'), '1W_SWING');
  assert.equal(evolutionEngine.normalizeHorizon('1-Day Intraday Session'), '1D_SWING');
  assert.equal(evolutionEngine.normalizeHorizon('', 15.0), '2W_SWING');
  assert.equal(evolutionEngine.normalizeHorizon('', null, 10), '2W_SWING');
});

test('Confluence Integration: confluence.runEvolution2W is exported and returns 2-Week evolution record', () => {
  assert.equal(typeof confluence.runEvolution2W, 'function', 'runEvolution2W must be exported by confluence.js');
  const evo = confluence.runEvolution2W({ date: '2026-10-22' });
  assert.equal(evo.horizon, '2W_SWING');
  assert.ok(evo.part1_Sabeq2WPicksAudit.total2WPicksAnalyzed > 0);
  assert.ok(evo.part2_EntireMarket2WScan.totalStocksScanned > 0);
  assert.ok(evo.part3_MultiSiteCatalystHarvest.totalCatalystsCataloged >= 10);
});

test('Confluence Integration: Trap Shield L4-T12e exempts banking/financial entities from non-bank D/E ratio', () => {
  const bankEval = confluence.evaluate({
    symbol: 'COMI',
    sector: 'Banking',
    quote: { price: 95.0, bid: 94.8, ask: 95.2 },
    row: {
      price: 95.0,
      debtToEquity: 4.5, // High leverage standard for banks due to customer deposits
      totalDebt: 5000000000,
      cash: 200000000,
      ebitda: 150000000
    },
    candles: Array.from({ length: 30 }, () => ({ open: 94, high: 96, low: 93, close: 95, volume: 5000000 }))
  });

  const debtGate = bankEval.gates.find(g => g.id === 'trap_2w_debt_squeeze_shield');
  assert.ok(debtGate, 'trap_2w_debt_squeeze_shield must be present');
  assert.equal(debtGate.pass, true, 'Banks evaluated via CBE CAMELS CAR must pass debt squeeze shield');
});

test('Confluence Integration: Trap Shield L4-T12g does not falsely veto coiling consolidation wedge with alternating lower highs and higher lows', () => {
  // Symmetrical triangle / coiling wedge: higher lows and alternating highs (ascending coil)
  const coilingCandles = [
    { open: 9.0, high: 10.0, low: 8.0, close: 9.0, volume: 100000 },
    { open: 8.8, high: 9.8, low: 8.2, close: 8.8, volume: 100000 },
    { open: 8.9, high: 9.9, low: 8.3, close: 9.1, volume: 100000 },
    { open: 9.0, high: 9.7, low: 8.5, close: 8.9, volume: 100000 },
    { open: 9.1, high: 9.8, low: 8.6, close: 9.2, volume: 100000 },
    { open: 9.0, high: 9.6, low: 8.8, close: 9.0, volume: 100000 },
    { open: 9.2, high: 9.7, low: 8.9, close: 9.3, volume: 100000 },
    { open: 9.1, high: 9.5, low: 9.0, close: 9.1, volume: 100000 }
  ];

  const evalResult = confluence.evaluate({
    symbol: 'COILING_WEDGE',
    quote: { price: 9.1, bid: 9.0, ask: 9.2 },
    row: { price: 9.1, vwap: 9.1, changePct: 0.5, rvol: 1.1 },
    candles: coilingCandles
  });

  const distGate = evalResult.gates.find(g => g.id === 'trap_2w_structural_distribution_shield');
  assert.ok(distGate, 'trap_2w_structural_distribution_shield must be present');
  assert.equal(distGate.pass, true, 'Coiling consolidation base must not trigger structural breakdown veto');
});

test('Confluence Integration: Alpha 6 ignores zero-volume flat candles and requires true positive accumulation volume', () => {
  // 10 candles with zero volume
  const zeroVolCandles = Array.from({ length: 10 }, () => ({
    open: 10, high: 10, low: 10, close: 10, volume: 0
  }));

  const genericScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'ZERO_VOL_TICKER',
    row: { price: 10, vwap: 10, changePct: 0.0, rvol: 0.0 },
    candles: zeroVolCandles
  });

  // Compare to stock without candles
  const baseScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'ZERO_VOL_TICKER',
    row: { price: 10, vwap: 10, changePct: 0.0, rvol: 0.0 }
  });

  assert.equal(genericScore.score, baseScore.score, 'Zero volume candles must not receive +2.0 accumulation alpha bonus');
});

test('Confluence Integration: Alpha 8 dynamically rewards sovereign registry holdings (ALCN in gcc_sovereign_holdings.json)', () => {
  const genericScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'NON_SOVEREIGN_CORP',
    row: { price: 30, vwap: 29.5, changePct: 1.5, rvol: 1.3 }
  });

  const sovereignScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'ALCN', // In gcc_sovereign_holdings.json (ADQ Mediterranean port logistics champion)
    row: { price: 30, vwap: 29.5, changePct: 1.5, rvol: 1.3 }
  });

  assert.ok(sovereignScore.score > genericScore.score, 'ALCN sovereign registry holding must receive sovereign alpha bonus');
});


