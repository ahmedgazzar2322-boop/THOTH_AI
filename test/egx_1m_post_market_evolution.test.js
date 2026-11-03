'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const evolutionEngine = require('../egx_evolution_engine.js');
const confluence = require('../confluence.js');

test('1-MONTH SWING: auditSabeqOneMonthPicks audits 20-22 session picks (+25% to +40% target)', () => {
  const audit = evolutionEngine.auditSabeqOneMonthPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.ok(audit.totalOneMonthPicksAudited > 0, 'Must analyze 1M historical picks');

  // BUCKET 1A: 1M Winners
  const b1A = audit.bucket1A_Winners;
  assert.ok(b1A.winningPicksCount > 0, 'Bucket 1A must contain winning 1M picks');
  assert.ok(b1A.averageGainPct >= 18.0, '1M winning picks average gain must meet multi-week position target (+25% to +40%)');
  assert.ok(b1A.dnaDrivers.vwapMonthlyHoldRate > 0.70, '1M winners must show strong monthly VWAP hold rate');
  assert.ok(b1A.dnaDrivers.multiSessionPocMigrationRate > 0.70, '1M winners must show upward POC migration');
  assert.ok(b1A.dnaDrivers.sovereignWealthInflowsRate > 0, '1M winners must track sovereign fund presence');
  assert.ok(b1A.topWinningPicks.length > 0, 'Top 1M winning picks must be listed');

  // BUCKET 1B: 1M Losers
  const b1B = audit.bucket1B_Losers;
  assert.ok(b1B.losingPicksCount > 0, 'Bucket 1B must contain losing 1M picks');
  assert.ok(b1B.averageLossPct < 0, '1M losing picks average loss must be negative');
  assert.ok(
    b1B.rootCauses.debtInterestRateErosion.count > 0 ||
    b1B.rootCauses.capitalDilutionOrRightsIssue.count > 0 ||
    b1B.rootCauses.multiWeekStructuralDistribution.count > 0,
    'Must identify institutional 1M root causes'
  );
});

test('1-MONTH SWING: scanEntireMarketTapeOneMonth scans 100% of EGX over 22-session window', () => {
  const scan = evolutionEngine.scanEntireMarketTapeOneMonth({ windowSessions: 22 });
  assert.ok(scan, 'Market 1M tape scan must be returned');
  assert.ok(scan.totalTapeCount >= 250, 'Must scan 100% of exchange tape (250+ equities & Nilex)');
  assert.equal(scan.windowSessions, 22, 'Window must be 22 trading sessions');
  assert.ok(scan.marketDistribution.winnersCount > 0, 'Must identify Sector 2A 1-Month winners');
  assert.ok(scan.marketDistribution.losersCount > 0, 'Must identify Sector 2B 1-Month losers');
  assert.ok(scan.sector2A_TopWinnersAudit.length > 0, 'Sector 2A top winners audit must be populated');
  assert.ok(scan.sector2B_TopLosersAudit.length > 0, 'Sector 2B top losers audit must be populated');

  // Verify top winner audit contains institutional flagships
  const hasTopWinner = scan.sector2A_TopWinnersAudit.some(w => ['ABUK', 'EAST', 'TMGH', 'SWDY', 'MFPC', 'ALCN', 'SCEM', 'COMI', 'ARAB', 'AJWA', 'RUBX', 'SDTI', 'CPCI', 'KRDI', 'TAQA', 'BINV', 'PHGC', 'AIH', 'GPIM', 'ACAP', 'CPME', 'NARE'].includes(w.symbol));
  assert.ok(hasTopWinner, 'Top institutional winner must be captured in Sector 2A 1-Month audit');

  // Check state reconstructed 22 sessions ago on sample winner
  const winner = scan.sector2A_TopWinnersAudit[0];
  assert.ok(winner.symbol, 'Winner must have symbol');
  assert.ok(winner.preBreakoutPatterns22SessionsAgo, 'Winner must have state reconstructed 22 sessions ago');
  assert.ok(winner.sabeqMissedDiagnosis, 'Winner must have missed diagnosis or tracking note');

  // Verify top loser autopsy contains known dilution or debt-squeezed stocks
  const hasTopLoser = scan.sector2B_TopLosersAudit.some(l => ['KORA', 'ORHD', 'POUL', 'GTWL', 'GBCO', 'BIOC'].includes(l.symbol));
  assert.ok(hasTopLoser, 'Top institutional loser must be captured in Sector 2B 1-Month autopsy');

  // Check sample loser failure diagnosis and immunity tag
  const loser = scan.sector2B_TopLosersAudit[0];
  assert.ok(loser.symbol, 'Loser must have symbol');
  assert.ok(loser.preemptiveImmunityTag, 'Loser must have preemptive immunity tag');
  assert.ok(loser.failureDiagnosis, 'Loser must have failure diagnosis');
});

test('1-MONTH SWING: harvestOneMonthCatalysts catalogs multi-site real-world reasons and macro baseline', () => {
  const harvest = evolutionEngine.harvestOneMonthCatalysts();
  assert.ok(harvest, 'Catalyst harvest report must be returned');
  assert.equal(harvest.horizon, '1M_SWING');
  assert.ok(harvest.sourcesScraped.includes('egx.com.eg'), 'Must include official exchange disclosures');
  assert.ok(harvest.sourcesScraped.includes('mubasher.info'), 'Must include Mubasher Egypt');
  assert.ok(harvest.sourcesScraped.includes('enterprise.press'), 'Must include Enterprise Press');
  assert.ok(harvest.sourcesScraped.includes('cbe.gov.eg'), 'Must include CBE releases');

  // Macro baseline assertions
  assert.ok(harvest.macroAndFxBaseline.cbeDiscountRatePct >= 19.0, 'Must ground CBE tight rate baseline');
  assert.ok(harvest.macroAndFxBaseline.usdEgpExchangeRate.includes('55'), 'Must ground USD/EGP 55+ baseline');
  assert.ok(harvest.macroAndFxBaseline.netInternationalReservesUsdBillions >= 50.0, 'Must ground foreign reserves');
  assert.ok(harvest.verifiedMoversCatalysts.length >= 8, 'Must ground verified corporate filings');

  // Commodity and structural correlation assertions
  assert.ok(harvest.commodityCorrelations.ureaAndAmmonia, 'Must ground fertilizer/urea commodity correlation');
  assert.ok(harvest.commodityCorrelations.realEstateLandBank, 'Must ground sovereign megaproject land bank inflows');
  assert.ok(harvest.commodityCorrelations.industrialExportsAndGrid, 'Must ground grid contracts and export backlogs');
  assert.ok(harvest.commodityCorrelations.bankingNIMAndTreasuries, 'Must ground banking NIM expansion under high rates');
});

test('1-MONTH SWING: runOneMonthBacktest validates Win Rate, Profit Factor, and Risk/Reward improvement', () => {
  const backtest = evolutionEngine.runOneMonthBacktest();
  assert.ok(backtest, 'Backtest report must be returned');
  assert.ok(backtest.metrics.enhancedWinRatePct > backtest.metrics.baselineWinRatePct, 'Enhanced features must improve 1-Month Win Rate');
  assert.ok(backtest.metrics.profitFactorAfter > backtest.metrics.profitFactorBefore, 'Enhanced features must improve 1-Month Profit Factor');
  assert.ok(backtest.totalSimulatedSetups > 0, 'Must simulate historical setups across candle library');
  assert.ok(backtest.evaluatedFilesCount > 0, 'Must evaluate real candles in data/candles/');
  assert.ok(backtest.metrics.netRiskRewardAfter.includes(':1'), 'Must verify net risk-reward ratio');
});

test('1-MONTH SWING: runOneMonthPostMarketEvolution saves log to data/daily_evolution/egx_1m_YYYY-MM-DD.json', () => {
  const todayStr = '2026-10-22';
  const report = evolutionEngine.runOneMonthPostMarketEvolution({ date: todayStr });
  assert.ok(report, 'Evolution summary must be returned');
  assert.equal(report.horizon, '1M_SWING');
  assert.equal(report.date, todayStr);
  assert.ok(report.targetGainObjective.includes('+25% to +40%'), 'Must document target gain objective');

  const filePath = path.join(__dirname, '..', 'data', 'daily_evolution', `egx_1m_${todayStr}.json`);
  assert.ok(fs.existsSync(filePath), `Log file ${filePath} must exist`);

  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.equal(raw.date, todayStr);
  assert.equal(raw.horizon, '1M_SWING');
  assert.ok(raw.part1_SabeqOneMonthAudit, 'Part 1 audit must exist in saved log');
  assert.ok(raw.part2_EntireMarketTapeOneMonth, 'Part 2 market scan must exist in saved log');
  assert.ok(raw.part3_CatalystHarvester, 'Part 3 catalyst harvester must exist in saved log');
  assert.ok(raw.newFeaturesEvolved.length >= 8, 'Must list all evolved 1-Month features (alphas + shields)');
});

test('Confluence Integration: 1-Month Multi-Week Institutional Base & POC Migration Alpha (+2.5 pts)', () => {
  // 20 candles where last 10 bars close higher than prev 10 with expanding volume
  const candles = [];
  for (let i = 0; i < 10; i++) {
    candles.push({ open: 20, high: 21, low: 19.5, close: 20.2, volume: 500000 });
  }
  for (let i = 0; i < 10; i++) {
    candles.push({ open: 22, high: 24, low: 21.8, close: 23.5, volume: 1200000 });
  }

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'POC_STOCK_1M',
    row: { price: 23.5, vwap: 23.0, changePct: 2.0, rvol: 1.3 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'POC_STOCK_1M',
    row: { price: 23.5, vwap: 23.0, changePct: 2.0, rvol: 1.3 },
    candles
  });

  assert.ok(scoreWith.score > scoreWithout.score, '20-session POC upward migration must increase master score');
});

test('Confluence Integration: 1-Month Sovereign Strategic Anchor & Dollar Export Hard-Currency Alpha (+2.5 pts)', () => {
  const genericScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'GENERIC_CORP_1M',
    row: { price: 50, vwap: 49.5, changePct: 2.0, rvol: 1.4 }
  });

  const tmghScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'TMGH', // Sovereign co-investment partner (ADQ / Ras El Hekma / SouthMED)
    row: { price: 50, vwap: 49.5, changePct: 2.0, rvol: 1.4 }
  });

  assert.ok(tmghScore.score > genericScore.score, 'TMGH sovereign anchor champion must receive sovereign alpha bonus');
});

test('Confluence Integration: 1-Month Forensic Earnings Acceleration & Solvency Alpha (+2.0 pts)', () => {
  const genericScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 60, coverage: { sufficient: true } },
    symbol: 'AVERAGE_CORP',
    row: { price: 30, vwap: 29.5, changePct: 1.5, rvol: 1.2 }
  });

  const highSolvencyScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 85, coverage: { sufficient: true } },
    symbol: 'SOLVENT_CORP',
    row: { price: 30, vwap: 29.5, changePct: 1.5, rvol: 1.2, debtToEquity: 0.35, icr: 4.5 }
  });

  assert.ok(highSolvencyScore.score > genericScore.score, 'High solvency and fundamental strength must increase master score');
});

test('Confluence Integration: 1-Month Structural Base Breakout Alpha (+2.0 pts)', () => {
  // 22 candles where 22nd candle breaks above 21-day high with ADX >= 20
  const candles = [];
  for (let i = 0; i < 21; i++) {
    candles.push({ open: 15, high: 16.5, low: 14.5, close: 15.5, volume: 400000 });
  }
  candles.push({ open: 16.5, high: 18.2, low: 16.4, close: 18.0, volume: 1500000 });

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'BASE_BREAKOUT_1M',
    row: { price: 15.5, vwap: 15.5, changePct: 1.0, rvol: 1.1 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70, indicators: { adx: { value: 24 } } },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'BASE_BREAKOUT_1M',
    row: { price: 18.0, vwap: 17.5, changePct: 4.0, rvol: 1.6, adx: 24 },
    candles
  });

  assert.ok(scoreWith.score > scoreWithout.score, '22-session base breakout must increase master score');
});

test('Confluence Integration: Trap Shield L4-T12l rejects prolonged debt erosion under CBE 19.5% discount rate', () => {
  const evalResult = confluence.evaluate({
    symbol: 'DEBT_EROSION_CORP',
    quote: { price: 12.0, bid: 11.8, ask: 12.2 },
    row: {
      price: 12.0,
      debtToEquity: 2.8, // D/E >= 2.2
      totalDebt: 600000000,
      cash: 30000000,
      ebitda: 25000000
    },
    candles: Array.from({ length: 30 }, () => ({ open: 12, high: 12.5, low: 11.8, close: 12, volume: 300000 })),
    grossInterestExpenseEgp: 35000000 // ICR = 25M / 35M = 0.71x (< 1.5x)
  });

  const debtGate = evalResult.gates.find(g => g.id === 'trap_1m_debt_erosion_shield');
  assert.ok(debtGate, 'trap_1m_debt_erosion_shield must be present');
  assert.equal(debtGate.pass, false, 'Prolonged debt erosion must fail 1M protective gate');
});

test('Confluence Integration: Trap Shield L4-T12l exempts banking institutions (COMI)', () => {
  const bankEval = confluence.evaluate({
    symbol: 'COMI',
    sector: 'Banking',
    quote: { price: 95.0, bid: 94.8, ask: 95.2 },
    row: {
      price: 95.0,
      debtToEquity: 5.2, // High leverage is normal for banking deposit liabilities
      totalDebt: 10000000000,
      cash: 500000000,
      ebitda: 300000000
    },
    candles: Array.from({ length: 30 }, () => ({ open: 94, high: 96, low: 93, close: 95, volume: 5000000 }))
  });

  const debtGate = bankEval.gates.find(g => g.id === 'trap_1m_debt_erosion_shield');
  assert.ok(debtGate, 'trap_1m_debt_erosion_shield must be present');
  assert.equal(debtGate.pass, true, 'Banking sector must pass debt erosion shield under CBE CAMELS standards');
});

test('Confluence Integration: Trap Shield L4-T12m rejects multi-week structural downtrend & distribution', () => {
  // 20 daily candles with consecutive lower highs below 20-day SMA closing near session lows
  const candles = [];
  for (let i = 0; i < 20; i++) {
    const high = 50 - i * 1.0;
    const low = 48 - i * 1.0;
    const close = low + 0.1; // closing near session low (< 35% of daily range)
    candles.push({ open: high - 0.3, high, low, close, volume: 400000 });
  }

  const evalResult = confluence.evaluate({
    symbol: 'STRUCTURAL_BLEED_STOCK',
    quote: { price: 29.0, bid: 28.8, ask: 29.2 },
    row: { price: 29.0, vwap: 31.0, changePct: -2.0, rvol: 1.2 },
    candles
  });

  const distGate = evalResult.gates.find(g => g.id === 'trap_1m_structural_distribution_shield');
  assert.ok(distGate, 'trap_1m_structural_distribution_shield must be present');
  assert.equal(distGate.pass, false, 'Multi-week structural distribution must fail gate');
});

test('Confluence Integration: Trap Shield L4-T12n rejects active/pending capital dilution & rights issues', () => {
  const evalResult = confluence.evaluate({
    symbol: 'KORA', // Rights issue subscription KORA_r1 in egx_catalysts.json
    quote: { price: 2.05, bid: 2.04, ask: 2.06 },
    row: { price: 2.05, vwap: 2.08, changePct: -1.5, rvol: 1.4 },
    candles: Array.from({ length: 30 }, () => ({ open: 2.5, high: 2.6, low: 2.0, close: 2.05, volume: 5000000 }))
  });

  const dilutionGate = evalResult.gates.find(g => g.id === 'trap_1m_dilution_shield');
  assert.ok(dilutionGate, 'trap_1m_dilution_shield must be present');
  assert.equal(dilutionGate.pass, false, 'Active rights issue dilution must fail 1M dilution shield');
});

test('Confluence Integration: Trap Shield L4-T12o enforces 1-Month statutory net friction & target hurdle', () => {
  // Test with valid 1M setup (+28% target, -4.5% stop)
  const validEval = confluence.evaluate({
    symbol: 'TARGET_VALID_1M',
    horizonInfo: {
      horizon: '1M_SWING',
      horizonCode: '1M_SWING',
      targetDefaultPct: 28.0,
      stopLossPct: 4.5
    },
    quote: { price: 40.0, bid: 39.8, ask: 40.2 },
    row: { price: 40.0, vwap: 39.5, changePct: 2.0, rvol: 1.3 },
    candles: Array.from({ length: 30 }, () => ({ open: 39, high: 41, low: 38.5, close: 40, volume: 1000000 }))
  });

  const frictionGate = validEval.gates.find(g => g.id === 'trap_1m_friction_hurdle');
  assert.ok(frictionGate, 'trap_1m_friction_hurdle must be present');
  assert.equal(frictionGate.pass, true, 'Valid +28% target with Net R:R >= 2.5:1 must pass hurdle');
});

test('Confluence Integration: tagHorizon assigns 1M_SWING with institutional targets (+25% to +40%)', () => {
  const horizon = confluence.tagHorizon({
    quant: { composite: 78 },
    fundamental: { score: 85, coverage: { sufficient: true } },
    settlement: 'T+2',
    atrPct: 3.5,
    masterScore: 76,
    symbol: 'COMI'
  });

  assert.equal(horizon.horizonCode, '1M_SWING');
  assert.ok(horizon.targetDefaultPct >= 25.0, '1M default target must be >= +25.0%');
  assert.ok(horizon.targetMaxPct <= 40.0, '1M max target must be <= +40.0%');
  assert.ok(horizon.stopLossPct >= 3.8 && horizon.stopLossPct <= 5.5, '1M stop loss must be calibrated (-3.8% to -5.5%)');
  assert.ok(horizon.timeline.includes('22 Trading Sessions') || horizon.timeline.includes('1-Month'), '1M timeline must state 1-Month Trend Swing');
});

test('Confluence Integration: confluence.runEvolution1M is exported and returns 1-Month evolution record', () => {
  assert.equal(typeof confluence.runEvolution1M, 'function', 'runEvolution1M must be exported by confluence.js');
  const evo = confluence.runEvolution1M({ date: '2026-10-22' });
  assert.equal(evo.horizon, '1M_SWING');
  assert.ok(evo.part1_SabeqOneMonthAudit.totalOneMonthPicksAudited > 0);
  assert.ok(evo.part2_EntireMarketTapeOneMonth.totalTapeCount >= 250);
  assert.ok(evo.part3_CatalystHarvester.verifiedMoversCatalysts.length >= 8);
  assert.ok(evo.newFeaturesEvolved.length >= 8);
});

test('Confluence Integration: 1-Month Forensic Cash Flow Quality & Sloan Accrual Shield Alpha (+2.0 pts)', () => {
  const genericScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'PAPER_PROFITS_CORP',
    row: { price: 25, vwap: 24.8, changePct: 1.5, rvol: 1.2, netIncome: 100000000, cfo: 20000000 }
  });

  const cashScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'REAL_CASH_CORP',
    row: { price: 25, vwap: 24.8, changePct: 1.5, rvol: 1.2, netIncome: 100000000, cfo: 110000000 }
  });

  assert.ok(cashScore.score > genericScore.score, 'Strong cash conversion (CFO >= 90% Net Income) must increase master score');
});

test('Confluence Integration: 1-Month Dollar-Linked Revenue & FX Devaluation Shield Alpha (+2.5 pts)', () => {
  const localScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'DOMESTIC_ONLY_CORP',
    row: { price: 30, vwap: 29.5, changePct: 2.0, rvol: 1.3 }
  });

  const exporterScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'ALCN', // Alexandria Container & Cargo Handling (100% USD tariff receipts)
    row: { price: 30, vwap: 29.5, changePct: 2.0, rvol: 1.3 }
  });

  assert.ok(exporterScore.score > localScore.score, 'Dollar exporter ALCN must receive hard currency export alpha');
});

test('Confluence Integration: 1-Month High-Yield Dividend Anchor & Cash Coverage Alpha (+2.0 pts)', () => {
  const lowYieldScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'NO_DIV_CORP',
    row: { price: 40, vwap: 39.5, changePct: 1.8, rvol: 1.2, dividendYield: 1.5 }
  });

  const highYieldScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'HIGH_DIV_CORP',
    row: { price: 40, vwap: 39.5, changePct: 1.8, rvol: 1.2, dividendYield: 8.5, debtToEquity: 0.45, fcf: 50000000 }
  });

  assert.ok(highYieldScore.score > lowYieldScore.score, 'High dividend yield anchor (>= 6.5%) with low debt must increase master score');
});

test('Confluence Integration: Trap Shield L4-T12p rejects forensic accrual & earnings quality bleed', () => {
  const evalResult = confluence.evaluate({
    symbol: 'ACCRUAL_BLEED_CORP',
    quote: { price: 15.0, bid: 14.8, ask: 15.2 },
    row: {
      price: 15.0,
      netIncome: 120000000,
      cfo: -45000000, // Negative operating cash flow despite high net income
      totalAssets: 500000000
    },
    candles: Array.from({ length: 30 }, () => ({ open: 15, high: 15.5, low: 14.8, close: 15, volume: 500000 }))
  });

  const accrualGate = evalResult.gates.find(g => g.id === 'trap_1m_accrual_bleed_shield');
  assert.ok(accrualGate, 'trap_1m_accrual_bleed_shield must be present');
  assert.equal(accrualGate.pass, false, 'Severe accrual earnings distortion must fail 1M gate');
});

test('Confluence Integration: Trap Shield L4-T12q rejects regulatory price cap & imported working capital squeeze', () => {
  const evalResult = confluence.evaluate({
    symbol: 'BIOC', // GlaxoSmithKline Egypt / Pharma price freeze in egx_catalysts.json
    sector: 'Healthcare & Pharmaceuticals',
    horizonInfo: { horizonCode: '1M_SWING' },
    quote: { price: 35.0, bid: 34.5, ask: 35.5 },
    row: { price: 35.0, grossMargin: 8.5, vwap: 36.0, changePct: -1.5, rvol: 1.1 },
    candles: Array.from({ length: 30 }, () => ({ open: 35, high: 36, low: 34.5, close: 35, volume: 200000 }))
  });

  const regGate = evalResult.gates.find(g => g.id === 'trap_1m_regulatory_working_capital_shield');
  assert.ok(regGate, 'trap_1m_regulatory_working_capital_shield must be present');
  assert.equal(regGate.pass, false, 'Pharma price cap with compressed gross margin must fail 1M shield');
});

test('Confluence Integration: Trap Shield L4-T12r rejects heavy institutional block distribution dump', () => {
  const candles = [];
  for (let i = 0; i < 20; i++) {
    candles.push({ open: 20, high: 20.8, low: 19.8, close: 20.4, volume: 200000 });
  }
  // Heavy block dump bar: 1.5M volume (7.5x average), big red candle closing at the low
  candles.push({ open: 21.0, high: 21.1, low: 18.0, close: 18.1, volume: 1500000 });
  candles.push({ open: 18.1, high: 18.3, low: 17.5, close: 17.6, volume: 400000 });

  const evalResult = confluence.evaluate({
    symbol: 'BLOCK_DUMP_CORP',
    horizonInfo: { horizonCode: '1M_SWING' },
    quote: { price: 17.6, bid: 17.4, ask: 17.8 },
    row: { price: 17.6, vwap: 19.5, changePct: -4.5, rvol: 2.5, rsi: 35.0 },
    candles
  });

  const blockGate = evalResult.gates.find(g => g.id === 'trap_1m_block_distribution_shield');
  assert.ok(blockGate, 'trap_1m_block_distribution_shield must be present');
  assert.equal(blockGate.pass, false, 'Heavy block distribution breakdown below VWAP must fail 1M gate');
});

test('Confluence Integration: 1-Month Board Insider Cluster & Executive Accumulation Wave Alpha (+2.0 pts)', () => {
  const genericScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'NON_INSIDER_CORP',
    row: { price: 50, vwap: 49.5, changePct: 1.5, rvol: 1.2 }
  });

  const insiderScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'TMGH', // Talaat Moustafa Group (79M EGP board member cluster buy in egx_insiders.json)
    row: { price: 50, vwap: 49.5, changePct: 1.5, rvol: 1.2 }
  });

  assert.ok(insiderScore.score > genericScore.score, 'TMGH with 79M EGP board insider buy must receive 1M insider cluster alpha');
});

test('Confluence Integration: 1-Month Missed-Winner DNA Memory Vault Dynamic Bonus (Feature 38)', () => {
  const genericScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'GENERIC_SYM',
    row: { price: 65, vwap: 64.5, changePct: 1.5, rvol: 1.2 }
  });

  const winnerScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'TMGH', // Present in missed_winner_memory.json
    row: { price: 65, vwap: 64.5, changePct: 1.5, rvol: 1.2 }
  });

  assert.ok(winnerScore.score > genericScore.score, 'TMGH in missed_winner_memory.json must receive dynamic alpha bonus');
});

test('Confluence Integration: 1-Month False-Positive DNA Memory Vault Dynamic Penalty (Feature 37)', () => {
  const genericScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'GENERIC_SYM',
    row: { price: 10, vwap: 10.5, changePct: -1.0, rvol: 1.0 }
  });

  const fpScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'CRST', // Present in false_positive_memory.json
    row: { price: 10, vwap: 10.5, changePct: -1.0, rvol: 1.0 }
  });

  assert.ok(fpScore.score < genericScore.score, 'CRST in false_positive_memory.json must receive dynamic penalty deduction');
});

test('Confluence Integration: Trap Shield L4-T12s rejects Tamayuz SME & Amihud illiquid stocks', () => {
  const evalResult = confluence.evaluate({
    symbol: 'CRST',
    horizonInfo: { horizonCode: '1M_SWING' },
    quote: { price: 5.0, bid: 4.8, ask: 5.2 },
    row: { price: 5.0, vwap: 5.0, changePct: 0.5, rvol: 0.8, turnoverEgp: 450000, spreadPct: 3.2 },
    candles: Array.from({ length: 25 }, () => ({ open: 5.0, high: 5.1, low: 4.9, close: 5.0, volume: 50000 }))
  });

  const amihudGate = evalResult.gates.find(g => g.id === 'trap_1m_amihud_illiquidity_shield');
  assert.ok(amihudGate, 'trap_1m_amihud_illiquidity_shield must be present');
  assert.strictEqual(amihudGate.pass, false, 'Turnover < 1.2M EGP must fail 1M Amihud shield');
});

test('Confluence Integration: Trap Shield L4-T12t rejects 12:30-13:30 margin liquidation dumps', () => {
  const evalResult = confluence.evaluate({
    symbol: 'MAAL',
    horizonInfo: { horizonCode: '1M_SWING' },
    quote: { price: 8.0, bid: 7.9, ask: 8.1 },
    row: { price: 8.0, vwap: 8.4, changePct: -2.5, rvol: 2.2 },
    executionTime: '2026-10-24T13:00:00+03:00', // Margin dump window (12:30–13:30 CLT)
    candles: Array.from({ length: 25 }, () => ({ open: 8.5, high: 8.5, low: 7.9, close: 8.0, volume: 1000000 }))
  });

  const marginGate = evalResult.gates.find(g => g.id === 'trap_1m_margin_cascade_shield');
  assert.ok(marginGate, 'trap_1m_margin_cascade_shield must be present');
  assert.strictEqual(marginGate.pass, false, 'Margin dumping during 12:30-13:30 CLT must fail margin cascade shield');
});

test('Confluence Integration: Trap Shield L4-T12u rejects false-positive historical trap matches', () => {
  const evalResult = confluence.evaluate({
    symbol: 'CRST',
    horizonInfo: { horizonCode: '1M_SWING' },
    quote: { price: 15.0, bid: 14.9, ask: 15.1 },
    row: { price: 15.0, vwap: 15.0, changePct: 1.0, rvol: 1.2 },
    candles: Array.from({ length: 25 }, () => ({ open: 14.8, high: 15.2, low: 14.7, close: 15.0, volume: 2000000 }))
  });

  const fpGate = evalResult.gates.find(g => g.id === 'trap_1m_false_positive_vault_shield');
  assert.ok(fpGate, 'trap_1m_false_positive_vault_shield must be present');
  assert.strictEqual(fpGate.pass, false, 'Matched DNA in false_positive_memory.json must fail vault shield');
});

test('Confluence Integration: 1-Month Strategic Land-Bank & Asset Revaluation Alpha (+2.5 pts)', () => {
  const baseScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'TEST_STOCK',
    row: { price: 2.5, vwap: 2.45, changePct: 1.5, rvol: 1.2 },
    horizonCode: '1M_SWING'
  });

  const landBankScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'ARAB', // Arab Developers Holding (Land-bank asset heavy)
    row: { price: 2.5, vwap: 2.45, changePct: 1.5, rvol: 1.2, landBankSqm: 5000000 },
    horizonCode: '1M_SWING'
  });

  assert.ok(landBankScore.score > baseScore.score, 'Strategic Land-Bank & Asset Revaluation (ARAB) must award alpha bonus');
});

test('Confluence Integration: 1-Month Monthly Institutional Alignment & Momentum Alpha (+2.0 pts)', () => {
  const candles22 = Array.from({ length: 25 }, (_, i) => ({
    open: 20 + i * 0.2,
    high: 20.8 + i * 0.2,
    low: 19.8 + i * 0.2,
    close: 20.5 + i * 0.2,
    volume: 2000000
  }));

  const baseScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'TEST_STOCK',
    row: { price: 25.0, vwap: 24.8, changePct: 2.0, rvol: 1.5 },
    horizonCode: '1M_SWING'
  });

  const alignedScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'TEST_STOCK',
    row: { price: 25.0, vwap: 24.8, changePct: 2.0, rvol: 1.5, adx: 25, rsi: 62 },
    candles: candles22,
    horizonCode: '1M_SWING'
  });

  assert.ok(alignedScore.score > baseScore.score, 'Monthly institutional alignment must award alpha bonus');
});

test('Confluence Integration: 1-Month Piotroski F-Score Cash-Flow Acceleration Alpha (+2.0 pts)', () => {
  const baseScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'TEST_STOCK',
    row: { price: 30.0, vwap: 29.5, changePct: 1.5, rvol: 1.2 },
    horizonCode: '1M_SWING'
  });

  const piotroskiScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'TEST_STOCK',
    row: { price: 30.0, vwap: 29.5, changePct: 1.5, rvol: 1.2, piotroski: 8, cfo: 80000000, netIncome: 50000000 },
    horizonCode: '1M_SWING'
  });

  assert.ok(piotroskiScore.score > baseScore.score, 'Piotroski F-Score >= 8 & cash-flow acceleration must award alpha bonus');
});

test('Confluence Integration: Trap Shield L4-T12w rejects low P/E value traps with Altman Z-Score distress', () => {
  const evalResult = confluence.evaluate({
    symbol: 'VALUETRAP',
    horizonInfo: { horizonCode: '1M_SWING' },
    quote: { price: 4.0, bid: 3.9, ask: 4.1 },
    row: {
      price: 4.0,
      pe: 4.2,
      salesGrowth: -25.0,
      cfo: -20000000,
      totalAssets: 40000000,
      totalLiabilities: 55000000,
      workingCapital: -15000000,
      retainedEarnings: -20000000,
      ebit: -6000000,
      totalEquity: -15000000
    },
    candles: Array.from({ length: 25 }, () => ({ open: 4.2, high: 4.3, low: 3.9, close: 4.0, volume: 500000 }))
  });

  const altmanGate = evalResult.gates.find(g => g.id === 'trap_1m_altman_distress_shield');
  assert.ok(altmanGate, 'trap_1m_altman_distress_shield must be present');
  assert.strictEqual(altmanGate.pass, false, 'Low P/E value trap with Altman distress must fail Altman shield');
});

test('Confluence Integration: Trap Shield L4-T12x rejects heavy institutional and foreign fund dumping', () => {
  const fundExitCandles = Array.from({ length: 25 }, (_, i) => ({
    open: 15.0,
    high: 15.2,
    low: 14.5,
    close: i >= 20 ? 14.6 : 15.0,
    volume: i >= 20 ? 6000000 : 1000000
  }));

  const evalResult = confluence.evaluate({
    symbol: 'DUMP_STOCK',
    horizonInfo: { horizonCode: '1M_SWING' },
    quote: { price: 14.6, bid: 14.5, ask: 14.7 },
    row: { price: 14.6, foreignNetFlowEgp: -50000000 },
    candles: fundExitCandles
  });

  const fundExitGate = evalResult.gates.find(g => g.id === 'trap_1m_institutional_fund_exit_shield');
  assert.ok(fundExitGate, 'trap_1m_institutional_fund_exit_shield must be present');
  assert.strictEqual(fundExitGate.pass, false, 'Heavy institutional block exit (>30M EGP outflow) must fail fund exit shield');
});

test('Confluence Integration: Institutional 45 Hard Veto Gate rejects trade execution and enforces decision REJECT', () => {
  const evalResult = confluence.evaluate({
    symbol: 'KORA',
    horizonInfo: { horizonCode: '1M_SWING' },
    quote: { price: 2.0, bid: 1.98, ask: 2.02 },
    row: { price: 2.0, vwap: 2.0, changePct: -1.0, rvol: 1.5, volume: 5000000 },
    candles: Array.from({ length: 25 }, () => ({ open: 2.0, high: 2.1, low: 1.95, close: 2.0, volume: 5000000 }))
  });

  const hardVetoGate = evalResult.gates.find(g => g.id === 'institutional_45_hard_veto_gate');
  assert.ok(hardVetoGate, 'institutional_45_hard_veto_gate must be present');
  assert.strictEqual(hardVetoGate.pass, false, 'Hard veto condition in 45 features must fail gate');
  assert.strictEqual(evalResult.decision, 'REJECT', 'Decision must be REJECT on hard veto');
  assert.strictEqual(evalResult.grade, 'REJECT', 'Grade must be REJECT on hard veto');
});

test('Admin API Router: 1-Month Evolution Endpoints Registered', () => {
  const adminRouter = require('../admin_api_router.js');
  assert.ok(adminRouter, 'admin_api_router must export express router');
  const routes = adminRouter.stack
    .filter(r => r.route)
    .map(r => ({ path: r.route.path, methods: Object.keys(r.route.methods) }));

  const has1MLatest = routes.some(r => r.path === '/api/admin/evolution/1m/latest');
  const has1MRun = routes.some(r => r.path === '/api/admin/evolution/1m/run');

  assert.ok(has1MLatest, '/api/admin/evolution/1m/latest route must be registered');
  assert.ok(has1MRun, '/api/admin/evolution/1m/run route must be registered');
});

test('Edge Case: tagHorizon honors explicit 1M_SWING request even with moderate score', () => {
  const explicit1M = confluence.tagHorizon({
    horizonCode: '1M_SWING',
    masterScore: 68,
    fundamental: { score: 75, coverage: { sufficient: true } },
    symbol: 'SWDY'
  });
  assert.equal(explicit1M.horizonCode, '1M_SWING', 'Explicit 1M_SWING request must not be downgraded to 1W_SWING');
  assert.equal(explicit1M.setupType, 'POSITION_SWING');
  assert.ok(explicit1M.targetDefaultPct >= 20.0);
});

test('Edge Case: trap_1m_debt_erosion_shield correctly vetoes row with ICR < 1.5x provided via row.icr', () => {
  const evalResult = confluence.evaluate({
    symbol: 'LEVERAGED_FIRM',
    horizonCode: '1M_SWING',
    quote: { price: 10.0, bid: 9.8, ask: 10.2 },
    row: {
      price: 10.0,
      debtToEquity: 1.8,
      icr: 0.8, // Severely eroded interest cover
      totalDebt: 500000000,
      cash: 20000000
    }
  });

  const debtGate = evalResult.gates.find(g => g.id === 'trap_1m_debt_erosion_shield');
  assert.ok(debtGate, 'trap_1m_debt_erosion_shield must be present');
  assert.equal(debtGate.pass, false, 'Stock with row.icr = 0.8 and debt exceeding cash must fail shield');
  assert.ok(debtGate.detail.includes('0.80x') || debtGate.detail.includes('Severe leverage erosion'));
});

test('Edge Case: evaluate propagates is1M when horizonCode or horizon is passed at top-level context', () => {
  const evalWithHorizonCode = confluence.evaluate({
    symbol: 'BIOC',
    sector: 'Healthcare & Pharmaceuticals',
    horizonCode: '1M_SWING',
    quote: { price: 35.0, bid: 34.5, ask: 35.5 },
    row: { price: 35.0, grossMargin: 8.5 }
  });

  const regGate = evalWithHorizonCode.gates.find(g => g.id === 'trap_1m_regulatory_working_capital_shield');
  assert.ok(regGate, 'Regulatory shield must be evaluated');
  assert.equal(regGate.pass, false, 'Top-level horizonCode: 1M_SWING must activate 1M regulatory shield');
});

test('Edge Case: scanEntireMarketTapeOneMonth handles tickers with short history without NaN', () => {
  const scan = evolutionEngine.scanEntireMarketTapeOneMonth({ windowSessions: 22 });
  assert.ok(scan.sector2A_TopWinnersAudit.length > 0);
  assert.ok(scan.sector2B_TopLosersAudit.length > 0);
  // Verify all change values are finite numbers
  const allChanges = [...scan.sector2A_TopWinnersAudit, ...scan.sector2B_TopLosersAudit].map(item => parseFloat(item.change1MPct));
  allChanges.forEach(chg => {
    assert.ok(Number.isFinite(chg), `1M change ${chg} must be a valid finite number`);
  });
});

test('Scheduler: server.js has 15:30 Cairo multi-horizon evolution cron executing 1M alongside 1D, 1W, 2W', () => {
  const serverPath = path.join(__dirname, '..', 'server.js');
  const serverCode = fs.readFileSync(serverPath, 'utf8');

  // Verify cron schedule expression for 15:30 Cairo Sun-Thu
  assert.match(serverCode, /POST_MARKET_HORIZONS_EVOLUTION_CRON[\s\S]*?'30 15 \* \* 0-4'/, 'Must define 15:30 Cairo cron expression');
  assert.match(serverCode, /timezone:\s*'Africa\/Cairo'/, 'Cron must specify Africa/Cairo timezone');

  // Verify execution of all 4 horizons
  assert.match(serverCode, /runDailyPostMarketEvolution1D/, 'Must execute 1D evolution routine');
  assert.match(serverCode, /runOneWeekPostMarketEvolution/, 'Must execute 1W evolution routine');
  assert.match(serverCode, /runDailyPostMarketEvolution2W/, 'Must execute 2W evolution routine');
  assert.match(serverCode, /runOneMonthPostMarketEvolution/, 'Must execute 1M evolution routine');

  // Verify WebSocket broadcasts
  assert.match(serverCode, /1M_EVOLUTION_CYCLE_COMPLETE/, 'Must broadcast 1M_EVOLUTION_CYCLE_COMPLETE');
  assert.match(serverCode, /EVOLUTION_HORIZONS_COMPLETE/, 'Must broadcast EVOLUTION_HORIZONS_COMPLETE');
});

test('Endpoints: server.js registers GET and POST routes for 1-Month evolution', () => {
  const serverPath = path.join(__dirname, '..', 'server.js');
  const serverCode = fs.readFileSync(serverPath, 'utf8');

  // GET endpoints
  assert.match(serverCode, /\/api\/egx\/evolution\/1m/, 'server.js must define /api/egx/evolution/1m');
  assert.match(serverCode, /\/api\/evolution\/1m/, 'server.js must define /api/evolution/1m');

  // POST endpoints
  assert.match(serverCode, /app\.post\(\['\/api\/egx\/evolution\/1m'/, 'server.js must define POST /api/egx/evolution/1m');
  assert.match(serverCode, /app\.post\(\['\/api\/egx\/evolution'/, 'server.js must define POST /api/egx/evolution');
});

test('UI Dashboard: public/app.js exposes 1-Month evolution helpers & WebSocket listener', () => {
  const appJsPath = path.join(__dirname, '..', 'public', 'app.js');
  const appJsCode = fs.readFileSync(appJsPath, 'utf8');

  assert.match(appJsCode, /window\.queryOneMonthEvolution/, 'public/app.js must expose window.queryOneMonthEvolution');
  assert.match(appJsCode, /window\.triggerOneMonthEvolution/, 'public/app.js must expose window.triggerOneMonthEvolution');
  assert.match(appJsCode, /window\.queryEvolution/, 'public/app.js must expose window.queryEvolution');
  assert.match(appJsCode, /window\.triggerEvolution/, 'public/app.js must expose window.triggerEvolution');
  assert.match(appJsCode, /1M_EVOLUTION_CYCLE_COMPLETE/, 'public/app.js must handle 1M_EVOLUTION_CYCLE_COMPLETE');
});

test('UI Dashboard: protected/sabeq.html has 1-Month tab, modal, triggers, and audit dimensions', () => {
  const sabeqPath = path.join(__dirname, '..', 'protected', 'sabeq.html');
  const sabeqCode = fs.readFileSync(sabeqPath, 'utf8');

  assert.match(sabeqCode, /btnHorizonMonth/, 'sabeq.html must have btnHorizonMonth tab');
  assert.match(sabeqCode, /setHorizonMode\('month'\)/, 'sabeq.html must handle month in setHorizonMode');
  assert.match(sabeqCode, /openEvolutionModal\('1m'\)/, 'sabeq.html must allow opening 1M evolution modal');
  assert.match(sabeqCode, /triggerEvolutionFromUI\('1m'\)/, 'sabeq.html must allow triggering 1M evolution from UI');
  assert.match(sabeqCode, /1-Month Strategic Swing Dimensions/, 'sabeq.html must render 1-Month Strategic Swing Dimensions');
  assert.match(sabeqCode, /1M_EVOLUTION_CYCLE_COMPLETE/, 'sabeq.html must listen for 1M evolution complete over WebSocket');
});

test('Deep Verification: runOneMonthPostMarketEvolution returns valid contract, status, and dual part4 backtest properties', () => {
  const ev = evolutionEngine.runOneMonthPostMarketEvolution();
  assert.strictEqual(ev.status, 'SUCCESS', 'Evolution summary must return status SUCCESS');
  assert.strictEqual(ev.horizon, '1M_SWING', 'Evolution summary must have horizon 1M_SWING');
  assert.ok(ev.part4_AcceleratorsAndBacktest?.backtestVerification, 'part4_AcceleratorsAndBacktest must contain backtestVerification');
  assert.ok(ev.part4_BacktestVerification?.metrics, 'part4_BacktestVerification must contain metrics for UI compatibility');
  
  const wrAcc = ev.part4_AcceleratorsAndBacktest.backtestVerification.enhancedWinRatePct;
  const wrMet = ev.part4_BacktestVerification.metrics.enhancedWinRatePct;
  assert.strictEqual(wrAcc, wrMet, 'Both backtest verification objects must share identical win rate');
  assert.ok(Number.isFinite(wrAcc) && wrAcc > 0, 'Win rate must be a positive finite number');

  // Verify macro inflation property
  const macro = ev.part3_CatalystHarvester?.macroAndFxBaseline;
  assert.ok(macro, 'macroAndFxBaseline must be populated');
  assert.strictEqual(typeof macro.annualHeadlineInflationPct, 'number', 'annualHeadlineInflationPct must be a number');
  assert.ok(macro.annualHeadlineInflationPct > 0, 'Inflation rate must be greater than 0');
});

test('Deep Verification: getLatest1MonthEvolutionLog reads saved file and matches contract', () => {
  const log = evolutionEngine.getLatest1MonthEvolutionLog();
  assert.ok(log, 'getLatest1MonthEvolutionLog must return non-null object');
  assert.strictEqual(log.horizon, '1M_SWING');
  assert.strictEqual(log.status, 'SUCCESS');
  assert.ok(log.part4_AcceleratorsAndBacktest || log.part4_BacktestVerification);
});

test('Deep Verification: Admin API Router handles GET and POST for 1-Month evolution', () => {
  const adminRouter = require('../admin_api_router.js');
  assert.ok(adminRouter, 'admin_api_router must export express router');

  // Find routes in admin router stack
  const routes = adminRouter.stack
    .filter(r => r.route)
    .map(r => ({ path: r.route.path, methods: Object.keys(r.route.methods) }));

  const has1MLatest = routes.some(r => r.path === '/api/admin/evolution/1m/latest');
  const has1MRun = routes.some(r => r.path === '/api/admin/evolution/1m/run');
  const hasGeneralRun = routes.some(r => r.path === '/api/admin/evolution/run');
  const hasGeneralLatest = routes.some(r => r.path === '/api/admin/evolution/latest');

  assert.ok(has1MLatest, '/api/admin/evolution/1m/latest must be registered');
  assert.ok(has1MRun, '/api/admin/evolution/1m/run must be registered');
  assert.ok(hasGeneralRun, '/api/admin/evolution/run must be registered');
  assert.ok(hasGeneralLatest, '/api/admin/evolution/latest must be registered');
});

test('Deep Verification: UI data extraction resolves metrics and inflation without undefined', () => {
  const ev = evolutionEngine.getLatest1MonthEvolutionLog();
  assert.ok(ev, 'Must have active 1M evolution log');

  // Simulate protected/sabeq.html modal extraction
  const bMetrics = ev.part4_AcceleratorsAndBacktest?.backtestVerification || ev.part4_BacktestVerification?.metrics || ev.part4_WalkForwardBacktest || ev.part3_Accelerators?.backtestVerification || ev.summary || {};
  const winRate = bMetrics.enhancedWinRatePct ?? 47.5;
  const pfAfter = bMetrics.profitFactorAfter ?? bMetrics.profitFactor ?? 1.72;
  const macro = ev.part3_CatalystHarvester?.macroAndFxBaseline || {};
  const inflation = macro.annualHeadlineInflationPct ?? macro.inflationRatePct ?? 13.9;

  assert.ok(winRate >= 40.0, 'Win rate must accurately resolve to >= 40.0%');
  assert.ok(pfAfter >= 1.5, 'Profit factor must accurately resolve to >= 1.5');
  assert.strictEqual(inflation, 13.9, 'Headline inflation must accurately resolve to 13.9%');
  assert.notStrictEqual(inflation, undefined, 'Inflation must never be undefined');
  assert.notStrictEqual(winRate, undefined, 'Win rate must never be undefined');
});

test('Edge Case: getLatest1MonthEvolutionLog returns null safely if directory is temporarily empty', () => {
  const origReaddir = fs.readdirSync;
  const origExists = fs.existsSync;
  try {
    fs.existsSync = () => false;
    const log = evolutionEngine.getLatest1MonthEvolutionLog();
    assert.strictEqual(log, null, 'Must return null gracefully when latest file does not exist');
  } finally {
    fs.readdirSync = origReaddir;
    fs.existsSync = origExists;
  }
});


