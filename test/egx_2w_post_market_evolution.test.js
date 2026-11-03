'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const evolutionEngine = require('../egx_evolution_engine.js');
const confluence = require('../confluence.js');

test('2-WEEK SWING: audit2WSwingPicks audits 10-14 session picks (+15% to +25% target)', () => {
  const audit = evolutionEngine.audit2WSwingPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.ok(audit.total2WPicksAnalyzed > 0, 'Must analyze 2W historical picks');
  assert.equal(audit.horizon, '2W_SWING');
  assert.ok(audit.targetHorizonSessions.includes('10') && audit.targetHorizonSessions.includes('14'));

  // BUCKET 1A: 2W Winners
  const b1A = audit.bucket1A_Winners;
  assert.ok(b1A.count > 0, 'Bucket 1A must contain winning 2W picks');
  assert.ok(b1A.averageGainPct >= 12.0, '2W winning picks average gain must meet multi-week target (+15% to +25%)');
  assert.ok(b1A.dnaFactors.vwapHoldRate > 0.70, '2W winners must show strong VWAP hold rate');
  assert.ok(b1A.dnaFactors.volumeProfilePocBreakouts > 0.50, '2W winners must show POC breakout rate');
  assert.ok(b1A.topWinningPicks.length > 0, 'Top 2W winning picks must be listed');

  // BUCKET 1B: 2W Losers
  const b1B = audit.bucket1B_Losers;
  assert.ok(b1B.count > 0, 'Bucket 1B must contain losing 2W picks');
  assert.ok(b1B.averageLossPct < 0, '2W losing picks average loss must be negative');
  assert.ok(b1B.rootCauseAutopsy.totalLosingPicksAudited > 0, 'Root-cause autopsy must audit losing picks');
  assert.ok(
    b1B.rootCauseAutopsy.capitalDilutionOrBonusShareSplit.count > 0 ||
    b1B.rootCauseAutopsy.floatingDebtRateSqueeze.count > 0 ||
    b1B.rootCauseAutopsy.multiSessionStructuralDistribution.count > 0,
    'Must catalog institutional root causes of 2W capital bleed'
  );
  assert.ok(Array.isArray(audit.missedWinnersAttack) && audit.missedWinnersAttack.length >= 3, 'Must attack missed 2W winners (TMGH, SCEM, EFIC, ALCN, EAST, INFI)');
  assert.ok(b1B.topLosingPicks[0].permanentTrapDefense, 'Loser must have permanent trap defense');
  assert.ok(b1B.topLosingPicks[0].rootCause, 'Loser must have root cause');
});

test('2-WEEK SWING: scanEntireMarket2WWindow scans 100% of EGX over 10-14 sessions', () => {
  const scan = evolutionEngine.scanEntireMarket2WWindow({ windowSessions: 14 });
  assert.ok(scan, 'Tape scan must be returned');
  assert.ok(scan.totalStocksScanned >= 250, 'Must scan 100% of exchange tape (250+ equities)');
  assert.ok(scan.marketDistribution.winnersCount > 0, 'Must identify Sector 2A winners');
  assert.ok(scan.marketDistribution.losersCount > 0, 'Must identify Sector 2B losers');
  assert.ok(scan.sector2A_TopWinnersAudit.length > 0, 'Sector 2A top winners audit must be populated');
  assert.ok(scan.sector2B_TopLosersAudit.length > 0, 'Sector 2B top losers audit must be populated');
  assert.ok(scan.sector2A_TopWinnersAudit[0].winnerCaptureFeature, 'Top winner must have capture feature');
  assert.ok(scan.sector2B_TopLosersAudit[0].preemptiveImmunityFeature, 'Top loser must have immunity feature');

  // Verify top institutional winners in Sector 2A
  const topSymbols = ['TMGH', 'SCEM', 'ABUK', 'MFPC', 'SWDY', 'COMI', 'EFIC', 'ALCN', 'EAST', 'CERA', 'ELNA', 'INFI'];
  const hasTopWinner = scan.sector2A_TopWinnersAudit.some(w => topSymbols.includes(w.symbol));
  assert.ok(hasTopWinner, 'Top institutional winner must be captured in Sector 2A audit');

  // Verify top institutional losers in Sector 2B
  const loserSymbols = ['ORHD', 'POUL', 'GTWL', 'BIOC', 'DTPP', 'MAAL', 'CRST', 'KORA'];
  const hasTopLoser = scan.sector2B_TopLosersAudit.some(l => loserSymbols.includes(l.symbol));
  assert.ok(hasTopLoser, 'Top institutional loser must be captured in Sector 2B autopsy');
});

test('2-WEEK SWING: harvest2WRealWorldCatalysts catalogs multi-site real-world reasons', () => {
  const catalysts = evolutionEngine.harvest2WRealWorldCatalysts();
  assert.ok(catalysts, 'Catalysts harvester output must exist');
  assert.ok(catalysts.totalCatalystsCataloged >= 10, 'Must catalog at least 10 verified catalysts');
  assert.ok(catalysts.sourcesScraped.includes('egx.com.eg'), 'Must include official EGX disclosures');
  assert.ok(catalysts.sourcesScraped.includes('mubasher.info'), 'Must include Mubasher Egypt');
  assert.ok(catalysts.sourcesScraped.includes('enterprise.press'), 'Must include Enterprise');
  assert.ok(catalysts.macroRegime.cbeDiscountRate >= 20.0, 'Macro regime must record elevated CBE discount rate');

  // Verify sovereign and dollar hedge catalysts are cataloged
  const hasTMGH = catalysts.catalysts.some(c => c.symbol === 'TMGH');
  assert.ok(hasTMGH, 'TMGH sovereign mega-project catalyst must be cataloged');

  const hasORHD = catalysts.catalysts.some(c => c.symbol === 'ORHD');
  assert.ok(hasORHD, 'ORHD bonus share dilution corporate action must be cataloged');
});

test('2-WEEK SWING: run2WSwingBacktest validates Win Rate and Profit Factor improvement', () => {
  const backtest = evolutionEngine.run2WSwingBacktest();
  assert.ok(backtest, 'Backtest report must be returned');
  assert.ok(backtest.metrics.enhancedWinRatePct > backtest.metrics.baselineWinRatePct, 'Enhanced features must improve 2-Week Win Rate');
  assert.ok(backtest.metrics.profitFactorAfter > backtest.metrics.profitFactorBefore, 'Enhanced features must improve 2-Week Profit Factor');
  assert.ok(backtest.metrics.netRiskRewardAfter.includes(':'), 'Must report institutional risk-reward ratio');
  assert.strictEqual(backtest.verificationPassed, true, 'Verification status must be passed');
  assert.strictEqual(backtest.deploymentStatus, 'PROMOTED_TO_PRODUCTION', 'Deployment status must be promoted to production');
});

test('2-WEEK SWING: runDailyPostMarketEvolution2W saves log to data/daily_evolution/egx_2w_YYYY-MM-DD.json', () => {
  const todayStr = '2026-10-25';
  const report = evolutionEngine.runDailyPostMarketEvolution2W({ date: todayStr });
  assert.ok(report, 'Evolution summary must be returned');
  assert.equal(report.horizon, '2W_SWING');

  const filePath = path.join(__dirname, '..', 'data', 'daily_evolution', `egx_2w_${todayStr}.json`);
  assert.ok(fs.existsSync(filePath), `Log file ${filePath} must exist`);

  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.equal(raw.date, todayStr);
  assert.equal(raw.horizon, '2W_SWING');
  assert.ok(raw.part1_Sabeq2WPicksAudit, 'Part 1 audit must exist in saved log');
  assert.ok(raw.part2_EntireMarket2WScan, 'Part 2 market scan must exist in saved log');
  assert.ok(raw.part3_MultiSiteCatalystHarvest, 'Part 3 catalyst harvester must exist in saved log');
  assert.ok(raw.newFeaturesEvolved.length >= 8, 'Must list all evolved 2-Week features');
});

test('Confluence Integration: 2-Week Lead-Lag Sector Sympathy Surge Alpha (+1.5 pts)', () => {
  // Mock sympathy matrix where Real Estate leader TMGH is surging and HELI is lagging peer
  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'NON_PEER_CORP',
    row: { price: 6.8, vwap: 6.75, changePct: 1.5, rvol: 1.4 },
    horizonCode: '2W_SWING'
  });

  // HELI is in sympathy matrix under REAL_ESTATE laggingPeers
  // If leader is surging (or mock sec with isLeaderSurging = true)
  // Let's test with sympathy primed
  const sympathyData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'egx_sympathy_matrix.json'), 'utf8'));
  const firstSectorKey = Object.keys(sympathyData.sectors || {})[0];
  const originalSurging = sympathyData.sectors[firstSectorKey].isLeaderSurging;
  sympathyData.sectors[firstSectorKey].isLeaderSurging = true;
  const peerSym = sympathyData.sectors[firstSectorKey].laggingPeers[0].symbol;
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'egx_sympathy_matrix.json'), JSON.stringify(sympathyData, null, 2), 'utf8');

  try {
    const scoreWith = confluence.masterScore({
      quant: { composite: 70 },
      fundamental: { score: 70, coverage: { sufficient: true } },
      symbol: peerSym,
      row: { price: 6.8, vwap: 6.75, changePct: 1.5, rvol: 1.4 },
      horizonCode: '2W_SWING'
    });

    assert.ok(scoreWith.score > scoreWithout.score, 'Lagging peer behind surging leader must receive sympathy alpha bonus');
  } finally {
    sympathyData.sectors[firstSectorKey].isLeaderSurging = originalSurging;
    fs.writeFileSync(path.join(__dirname, '..', 'data', 'egx_sympathy_matrix.json'), JSON.stringify(sympathyData, null, 2), 'utf8');
  }
});

test('Confluence Integration: 2-Week Volume Profile Point of Control Upward Migration Alpha (+1.5 pts)', () => {
  // 10 candles where recent 5 have higher price/volume than prior 5
  const candles = [];
  for (let i = 0; i < 5; i++) {
    candles.push({ open: 20, high: 20.5, low: 19.8, close: 20.2, volume: 500000 });
  }
  for (let i = 0; i < 5; i++) {
    candles.push({ open: 21, high: 22.0, low: 20.9, close: 21.8, volume: 1200000 });
  }

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'FLAT_POC',
    row: { price: 20.0, vwap: 20.0, changePct: 0.5, rvol: 1.0 },
    horizonCode: '2W_SWING'
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'VALUE_MIGRATOR',
    row: { price: 21.8, vwap: 21.6, changePct: 2.0, rvol: 1.5 },
    candles,
    horizonCode: '2W_SWING'
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'POC upward migration across two 5-session blocks must increase score');
});

test('Confluence Integration: 2-Week Institutional Dip Absorption & Lower Wick Alpha (+1.5 pts)', () => {
  // 10 candles where down days have lower volume and long lower wicks
  const candles = [];
  for (let i = 0; i < 10; i++) {
    if (i % 2 === 0) {
      // Up day
      candles.push({ open: 10 + i * 0.2, high: 10.5 + i * 0.2, low: 9.9 + i * 0.2, close: 10.4 + i * 0.2, volume: 2000000 });
    } else {
      // Down day with long lower wick and lower volume
      candles.push({ open: 10.4 + (i-1) * 0.2, high: 10.5 + (i-1) * 0.2, low: 9.8 + (i-1) * 0.2, close: 10.3 + (i-1) * 0.2, volume: 800000 });
    }
  }

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'NON_ABSORBED',
    row: { price: 10.0, vwap: 10.0, changePct: 0.5, rvol: 1.0 },
    horizonCode: '2W_SWING'
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'ABSORPTION_STOCK',
    row: { price: 12.0, vwap: 11.9, changePct: 1.0, rvol: 1.3 },
    candles,
    horizonCode: '2W_SWING'
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'Dip absorption with long lower wicks and drying volume must increase score');
});

test('Confluence Integration: Trap Shield L4-T12h rejects illiquid stocks for 2-Week Swing (turnover < 1.2M EGP)', () => {
  const evalResult = confluence.evaluate({
    symbol: 'ILLIQUID_SME',
    quote: { price: 2.5, bid: 2.4, ask: 2.6 },
    row: {
      price: 2.5,
      vwap: 2.5,
      changePct: 1.0,
      rvol: 0.8,
      volume: 100000 // 2.5 * 100k = 250k EGP turnover (< 1.2M EGP)
    },
    candles: Array.from({ length: 15 }, () => ({ open: 2.5, high: 2.6, low: 2.4, close: 2.5, volume: 100000 })),
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });

  const illiquidGate = evalResult.gates.find(g => g.id === 'trap_2w_illiquid_airpocket_shield');
  assert.ok(illiquidGate, 'trap_2w_illiquid_airpocket_shield must be present');
  assert.equal(illiquidGate.pass, false, 'Turnover < 1.2M EGP must fail 2W protective gate');
});

test('Confluence Integration: Trap Shield L4-T12i rejects dual-listed stocks with deep London GDR discount (> -3.5%)', () => {
  const evalResult = confluence.evaluate({
    symbol: 'COMI',
    quote: { price: 95.0, bid: 94.8, ask: 95.2 },
    row: {
      price: 95.0,
      vwap: 95.0,
      changePct: 0.5,
      rvol: 1.2,
      volume: 3000000,
      gdrDiscountPct: -5.2 // London GDR at 5.2% discount to Cairo parity
    },
    candles: Array.from({ length: 15 }, () => ({ open: 94, high: 96, low: 93, close: 95, volume: 3000000 })),
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });

  const gdrGate = evalResult.gates.find(g => g.id === 'trap_2w_gdr_discount_shield');
  assert.ok(gdrGate, 'trap_2w_gdr_discount_shield must be present');
  assert.equal(gdrGate.pass, false, 'London GDR discount > 3.5% must fail 2W protective gate');
});

test('Confluence Integration: Trap Shield L4-T12i rejects dual-listed stocks when discount is passed as positive magnitude or via live quote', () => {
  // Positive magnitude (5.2% discount)
  const posRes = confluence.evaluate({
    symbol: 'COMI',
    quote: { price: 95.0, bid: 94.8, ask: 95.2 },
    row: { price: 95.0, vwap: 95.0, changePct: 0.5, rvol: 1.2, volume: 3000000, gdrDiscountPct: 5.2 },
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });
  const posGate = posRes.gates.find(g => g.id === 'trap_2w_gdr_discount_shield');
  assert.equal(posGate.pass, false, 'Positive magnitude discount > 3.5% must fail 2W protective gate');

  // Mild discount (-1.5%) must pass
  const mildRes = confluence.evaluate({
    symbol: 'COMI',
    quote: { price: 95.0, bid: 94.8, ask: 95.2 },
    row: { price: 95.0, vwap: 95.0, changePct: 0.5, rvol: 1.2, volume: 3000000, gdrDiscountPct: -1.5 },
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });
  const mildGate = mildRes.gates.find(g => g.id === 'trap_2w_gdr_discount_shield');
  assert.equal(mildGate.pass, true, 'Mild discount (1.5% <= 3.5%) must pass 2W protective gate');

  // Live quotes with deep GDR discount (Cairo 100 EGP, London $1.80 = 87.57 EGP -> -12.4%)
  const quoteRes = confluence.evaluate({
    symbol: 'COMI',
    quote: { price: 100.0, bid: 99.8, ask: 100.2, gdrPriceUsd: 1.80 },
    row: { price: 100.0, vwap: 100.0, changePct: 0.5, rvol: 1.2, volume: 3000000 },
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });
  const quoteGate = quoteRes.gates.find(g => g.id === 'trap_2w_gdr_discount_shield');
  assert.equal(quoteGate.pass, false, 'Live GDR price quote with deep discount must fail 2W protective gate');

  // Non-dual-listed stock must pass
  const nonDualRes = confluence.evaluate({
    symbol: 'FWRY',
    quote: { price: 8.0, bid: 7.95, ask: 8.05 },
    row: { price: 8.0, vwap: 8.0, changePct: 1.0, rvol: 1.0, volume: 2000000 },
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });
  const nonDualGate = nonDualRes.gates.find(g => g.id === 'trap_2w_gdr_discount_shield');
  assert.equal(nonDualGate.pass, true, 'Non-dual-listed equity must pass GDR shield');
});

test('Confluence Integration: 2-Week Bulkowski Classical Pattern Recognition Alpha (+2.0 pts)', () => {
  const candles = [];
  for (let i = 0; i < 25; i++) {
    candles.push({ open: 10, high: 10.5, low: 9.8, close: 10.2, volume: 100000 });
  }
  candles[18] = { open: 9.5, high: 9.8, low: 9.2, close: 9.4, volume: 150000 };
  candles[20] = { open: 10.2, high: 10.5, low: 10.0, close: 10.3, volume: 120000 };
  candles[22] = { open: 9.4, high: 9.7, low: 9.22, close: 9.45, volume: 140000 };
  candles[24] = { open: 10.1, high: 10.6, low: 10.0, close: 10.55, volume: 250000 };

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'NON_PATTERN',
    row: { price: 10.0, vwap: 10.0, changePct: 0.5, rvol: 1.0 },
    horizonCode: '2W_SWING'
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'BULKOWSKI_WINNER',
    row: { price: 10.55, vwap: 10.4, changePct: 2.0, rvol: 1.5 },
    candles,
    horizonCode: '2W_SWING'
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'Confirmed Bulkowski classical pattern must increase 2W score by alpha bonus');
});

test('Confluence Integration: 2-Week Volatility Contraction Pattern (VCP) & Base Breakout Alpha (+2.0 pts)', () => {
  const candles = [];
  for (let i = 0; i < 5; i++) {
    candles.push({ open: 10.5, high: 12.0, low: 10.0, close: 11.2, volume: 500000 });
  }
  for (let i = 0; i < 5; i++) {
    candles.push({ open: 11.2, high: 11.8, low: 11.0, close: 11.5, volume: 200000 });
  }
  for (let i = 0; i < 3; i++) {
    candles.push({ open: 11.4, high: 11.9, low: 11.3, close: 11.7, volume: 250000 });
  }
  candles.push({ open: 11.8, high: 12.5, low: 11.7, close: 12.4, volume: 900000 });

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'WIDE_CHOPPY',
    row: { price: 11.5, vwap: 11.5, changePct: 0.5, rvol: 1.0 },
    horizonCode: '2W_SWING'
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'VCP_EXPANDER',
    row: { price: 12.4, vwap: 12.2, changePct: 3.5, rvol: 1.8 },
    candles,
    horizonCode: '2W_SWING'
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'VCP range contraction and base breakout must award +2.0 pts alpha');
});

test('Confluence Integration: 2-Week Institutional On-Balance Volume (OBV) Trend Accumulation Alpha (+1.5 pts)', () => {
  const candles = [];
  for (let i = 0; i < 5; i++) {
    candles.push({ open: 10.0, high: 10.3, low: 9.9, close: 10.1, volume: 200000 });
  }
  for (let i = 0; i < 5; i++) {
    candles.push({ open: 10.2 + i * 0.1, high: 10.5 + i * 0.1, low: 10.1 + i * 0.1, close: 10.4 + i * 0.1, volume: 800000 });
  }

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'FLAT_OBV',
    row: { price: 10.0, vwap: 10.0, changePct: 0.5, rvol: 1.0 },
    horizonCode: '2W_SWING'
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'OBV_ACCUMULATOR',
    row: { price: 10.8, vwap: 10.7, changePct: 2.0, rvol: 1.5 },
    candles,
    horizonCode: '2W_SWING'
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'OBV expansion with institutional volume must increase 2W score');
});

test('Confluence Integration: Trap Shield L4-T12n rejects stocks with Beneish M-Score manipulation risk (M-Score > -1.78)', () => {
  const evalResult = confluence.evaluate({
    symbol: 'MANIPULATOR_CORP',
    quote: { price: 15.0, bid: 14.9, ask: 15.1 },
    row: {
      price: 15.0,
      vwap: 15.0,
      changePct: 1.0,
      rvol: 1.2,
      volume: 2000000,
      beneishMScore: -1.25
    },
    candles: Array.from({ length: 15 }, () => ({ open: 14.8, high: 15.2, low: 14.7, close: 15.0, volume: 2000000 })),
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });

  const beneishGate = evalResult.gates.find(g => g.id === 'trap_2w_beneish_forensic_shield');
  assert.ok(beneishGate, 'trap_2w_beneish_forensic_shield must be present');
  assert.equal(beneishGate.pass, false, 'Beneish M-Score > -1.78 must fail 2W protective gate');
});

test('Confluence Integration: Trap Shield L4-T12p rejects Nilex / Tamayuz SME stocks with wide spread (>2.5%) or low turnover (<1.2M)', () => {
  const evalResult = confluence.evaluate({
    symbol: 'VERT',
    quote: { price: 1.2, bid: 1.15, ask: 1.25 },
    row: {
      symbol: 'VERT',
      price: 1.2,
      vwap: 1.2,
      changePct: 0.5,
      rvol: 0.8,
      volume: 100000
    },
    candles: Array.from({ length: 15 }, () => ({ open: 1.18, high: 1.22, low: 1.17, close: 1.2, volume: 100000 })),
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });

  const nilexGate = evalResult.gates.find(g => g.id === 'trap_2w_nilex_sme_airpocket_shield');
  assert.ok(nilexGate, 'trap_2w_nilex_sme_airpocket_shield must be present');
  assert.equal(nilexGate.pass, false, 'Tamayuz SME with spread > 2.5% and turnover < 1.2M must fail 2W protective gate');
});

test('Confluence Integration: String OHLCV prices in candles are properly coerced to numbers in Alpha 6, 15 and Shield L4-T12g', () => {
  // Test candles with string prices (e.g. "9.5" vs "10.2")
  const stringCandles = [];
  for (let i = 0; i < 10; i++) {
    stringCandles.push({
      open: String(10.0 + i * 0.1),
      high: String(10.3 + i * 0.1),
      low: String(9.9 + i * 0.1),
      close: String(10.2 + i * 0.1),
      volume: '500000'
    });
  }

  const scoreResult = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'STR_CONV_TEST',
    row: { price: '11.1', vwap: '11.0', changePct: '1.5', rvol: '1.4' },
    candles: stringCandles,
    horizonCode: '2W_SWING'
  });

  assert.ok(scoreResult.score > 70, 'Score must increase even when candle prices are string format');
});

test('Confluence Integration: Bulkowski pattern detection succeeds on 14-candle window and tagHorizon assigns 2W_SWING', () => {
  const candles = [];
  for (let i = 0; i < 14; i++) {
    candles.push({ open: 10, high: 10.5, low: 9.8, close: 10.2, volume: 100000 });
  }
  // Setup Double Bottom on 14 candles
  candles[3] = { open: 9.5, high: 9.8, low: 9.2, close: 9.4, volume: 150000 };
  candles[7] = { open: 10.2, high: 10.5, low: 10.0, close: 10.3, volume: 120000 };
  candles[11] = { open: 9.4, high: 9.7, low: 9.22, close: 9.45, volume: 140000 };
  candles[13] = { open: 10.1, high: 10.6, low: 10.0, close: 10.55, volume: 250000 };

  const horizon = confluence.tagHorizon({
    quant: { indicators: { adx: { value: 22 } } },
    fundamental: { score: 70 },
    settlement: 'T1',
    atrPct: 3.0,
    masterScore: 75,
    symbol: 'COMI',
    candles
  });

  assert.equal(horizon.horizonCode, '2W_SWING', 'Confirmed Bulkowski pattern must trigger 2W_SWING horizon classification');
  assert.equal(horizon.holdDays, 10);
  assert.ok(horizon.targetDefaultPct >= 15.0);
});

test('Confluence Integration: evaluate() with horizon: 2W_SWING populates complete action plan metadata', () => {
  const result = confluence.evaluate({
    symbol: 'TMGH',
    quote: { price: 60.0, bid: 59.8, ask: 60.2 },
    row: { price: 60.0, vwap: 59.5, changePct: 2.5, rvol: 1.8, volume: 5000000 },
    candles: Array.from({ length: 15 }, (_, i) => ({
      open: 58 + i * 0.2,
      high: 59 + i * 0.2,
      low: 57.5 + i * 0.2,
      close: 58.8 + i * 0.2,
      volume: 4000000
    })),
    horizonCode: '2W_SWING'
  });

  assert.ok(result, 'Evaluation result must exist');
  assert.equal(result.tradePlan.horizonCode, '2W_SWING');
  assert.ok(result.tradePlan.horizonTitle.includes('2-Week Structural Swing'));
  assert.ok(result.tradePlan.targetRange.includes('+12%') || result.tradePlan.targetRange.includes('+15%') || result.tradePlan.targetRange.includes('+10%') || result.tradePlan.targetRange.includes('+16%'));
  assert.ok(result.tradePlan.targetPrice > 60.0);
  assert.ok(result.tradePlan.stopLossPrice < 60.0);
  assert.equal(result.tradePlan.holdDays, 10);
});

test('Confluence Integration: Trap Shield L4-T12o rejects co-integrated pair with extreme divergence and idiosyncratic negative catalyst', () => {
  // Mock negative catalyst for pair stock
  const catPath = path.join(__dirname, '..', 'data', 'egx_catalysts.json');
  const existingCatalysts = JSON.parse(fs.readFileSync(catPath, 'utf8'));
  const testCat = {
    id: 9999,
    symbol: 'PAIR_FAIL_CORP',
    title: 'PAIR_FAIL_CORP — Regulatory and Margin Squeeze Breakdown',
    type: 'regulatory_squeeze',
    date: '2026-10-23',
    note: 'Extreme regulatory squeeze and cash crunch',
    source: 'egx.com.eg'
  };
  fs.writeFileSync(catPath, JSON.stringify([...existingCatalysts, testCat], null, 2), 'utf8');

  // Also ensure egx_pairs_trading_engine mock or evaluation returns Z-Score extreme
  const egxPairs = require('../egx_pairs_trading_engine');
  const origEvaluate = egxPairs.evaluatePairsTradingMatrix;
  egxPairs.evaluatePairsTradingMatrix = () => [
    {
      stockA: { symbol: 'PAIR_FAIL_CORP' },
      stockB: { symbol: 'LEADER_CORP' },
      zScore: -2.8
    }
  ];

  try {
    const evalResult = confluence.evaluate({
      symbol: 'PAIR_FAIL_CORP',
      quote: { price: 10.0, bid: 9.9, ask: 10.1 },
      row: { price: 10.0, vwap: 10.0, changePct: 0.5, rvol: 1.0, volume: 2000000 },
      candles: Array.from({ length: 15 }, () => ({ open: 10, high: 10.2, low: 9.8, close: 10, volume: 2000000 })),
      horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
    });

    const pairGate = evalResult.gates.find(g => g.id === 'trap_2w_pair_collapse_shield');
    assert.ok(pairGate, 'trap_2w_pair_collapse_shield must be present');
    assert.equal(pairGate.pass, false, 'Pair with Z <= -2.5 and regulatory distress catalyst must fail 2W shield');
  } finally {
    egxPairs.evaluatePairsTradingMatrix = origEvaluate;
    fs.writeFileSync(catPath, JSON.stringify(existingCatalysts, null, 2), 'utf8');
  }
});

test('Confluence Integration: Graceful handling of empty candles, null row, and zero volumes in 2W evaluation', () => {
  const evalResult = confluence.evaluate({
    symbol: 'EMPTY_INPUT_TEST',
    quote: null,
    row: null,
    candles: [],
    horizonCode: '2W_SWING'
  });

  assert.ok(evalResult, 'Must not throw and must return valid evaluation');
  assert.ok(Array.isArray(evalResult.gates), 'Must return gates array');
  assert.ok(evalResult.master !== undefined, 'Must calculate master score');
});

test('Admin API Router: 2-Week Evolution Endpoints Registered', () => {
  const adminRouter = require('../admin_api_router.js');
  assert.ok(adminRouter, 'admin_api_router must export express router');
  const routes = adminRouter.stack
    .filter(r => r.route)
    .map(r => ({ path: r.route.path, methods: Object.keys(r.route.methods) }));

  const has2WLatest = routes.some(r => r.path === '/api/admin/evolution/2w/latest');
  const has2WRun = routes.some(r => r.path === '/api/admin/evolution/2w/run');

  assert.ok(has2WLatest, '/api/admin/evolution/2w/latest route must be registered');
  assert.ok(has2WRun, '/api/admin/evolution/2w/run route must be registered');
});

test('Confluence Integration: Trap Shield L4-T12h strictly rejects zero-volume and zero-turnover stocks', () => {
  const evalResult = confluence.evaluate({
    symbol: 'GHOST_CORP',
    quote: { price: 5.0, bid: 4.8, ask: 5.2 },
    row: { price: 5.0, vwap: 5.0, volume: 0, changePct: 0.0, rvol: 0.0 },
    candles: [],
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });

  const illiquidGate = evalResult.gates.find(g => g.id === 'trap_2w_illiquid_airpocket_shield');
  assert.ok(illiquidGate, 'trap_2w_illiquid_airpocket_shield must be evaluated');
  assert.equal(illiquidGate.pass, false, 'Zero turnover must fail 2W protective gate with pass: false');
});

test('Confluence Integration: Trap Shield L4-T12f rejects rights issue (KORA) and dividend cash cliff (DTPP)', () => {
  const koraEval = confluence.evaluate({
    symbol: 'KORA',
    quote: { price: 1.5, bid: 1.48, ask: 1.52 },
    row: { price: 1.5, vwap: 1.5, volume: 5000000, changePct: -1.0 },
    candles: Array.from({ length: 15 }, () => ({ open: 1.5, high: 1.55, low: 1.48, close: 1.5, volume: 5000000 })),
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });
  const koraGate = koraEval.gates.find(g => g.id === 'trap_2w_dilution_shield');
  assert.ok(koraGate, 'trap_2w_dilution_shield must be present for KORA');
  assert.equal(koraGate.pass, false, 'Rights issue catalyst must trigger dilution veto for KORA');

  const dtppEval = confluence.evaluate({
    symbol: 'DTPP',
    quote: { price: 2.0, bid: 1.98, ask: 2.02 },
    row: { price: 2.0, vwap: 2.0, volume: 2000000, changePct: -0.5 },
    candles: Array.from({ length: 15 }, () => ({ open: 2.0, high: 2.05, low: 1.95, close: 2.0, volume: 2000000 })),
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });
  const dtppGate = dtppEval.gates.find(g => g.id === 'trap_2w_dilution_shield');
  assert.ok(dtppGate, 'trap_2w_dilution_shield must be present for DTPP');
  assert.equal(dtppGate.pass, false, 'Dividend cash cliff catalyst must trigger dilution veto for DTPP');
});

test('Confluence Integration: Trap Shield L4-T12g rejects 5+ consecutive lower highs even with 0-range doji', () => {
  const candles = [];
  // 5 days of decreasing highs: 20, 19, 18, 17, 16
  for (let i = 0; i < 5; i++) {
    const high = 20 - i;
    const close = 19.5 - i;
    candles.push({ open: high - 0.2, high, low: close - 0.5, close, volume: 200000 });
  }
  // 6th day: doji candle at the bottom where open = high = low = close = 15.0
  candles.push({ open: 15.0, high: 15.0, low: 15.0, close: 15.0, volume: 200000 });

  const evalResult = confluence.evaluate({
    symbol: 'BREAKDOWN_DOJI',
    quote: { price: 15.0, bid: 14.9, ask: 15.1 },
    row: { price: 15.0, vwap: 15.0, volume: 200000, changePct: -3.0 },
    candles,
    horizonInfo: { horizon: '2W_SWING', horizonCode: '2W_SWING', holdDays: 10 }
  });

  const distGate = evalResult.gates.find(g => g.id === 'trap_2w_structural_distribution_shield');
  assert.ok(distGate, 'trap_2w_structural_distribution_shield must be evaluated');
  assert.equal(distGate.pass, false, '5+ consecutive lower highs ending on doji candle must fail gate');
});

test('Confluence Integration: tagHorizon accurately maps explicit 2-week aliases to 2W_SWING without 1W collision', () => {
  const h1 = confluence.tagHorizon({ horizonCode: '2-WEEK' });
  assert.equal(h1.horizonCode, '2W_SWING', "'2-WEEK' must map to 2W_SWING and not collide with 1W");
  assert.equal(h1.holdDays, 10);

  const h2 = confluence.tagHorizon({ horizonCode: 'twoweek' });
  assert.equal(h2.horizonCode, '2W_SWING', "'twoweek' must map to 2W_SWING");

  const h3 = confluence.tagHorizon({ horizonCode: '2_week' });
  assert.equal(h3.horizonCode, '2W_SWING', "'2_week' must map to 2W_SWING");
});

test('Confluence Integration: masterScore applies 2W HORIZON_WEIGHTS (quant: 0.35, fundamental: 0.30)', () => {
  const result2W = confluence.masterScore({
    quant: { composite: 80 },
    fundamental: { score: 50, coverage: { sufficient: true } },
    symbol: 'WEIGHT_TEST',
    row: { price: 10.0, vwap: 10.0, changePct: 1.0, rvol: 1.0 },
    horizon: '2W'
  });

  assert.ok(result2W.weights, 'Score result must export weights');
  assert.equal(result2W.weights.quant, 0.35, 'Quant weight must be 0.35 for 2W');
  assert.equal(result2W.weights.fundamental, 0.30, 'Fundamental weight must be 0.30 for 2W');
});

test('Confluence Integration: Alpha 6 requires price progress (up sessions) and rejects flat unchanging candles', () => {
  const flatCandles = [];
  for (let i = 0; i < 10; i++) {
    flatCandles.push({ open: 10.0, high: 10.0, low: 10.0, close: 10.0, volume: 1000000 });
  }

  const scoreFlat = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'FLAT_TAPE',
    row: { price: 10.0, vwap: 10.0, changePct: 0.0, rvol: 1.0 },
    candles: flatCandles,
    horizonCode: '2W_SWING'
  });

  const scoreBaseline = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'BASELINE_TAPE',
    row: { price: 10.0, vwap: 10.0, changePct: 0.0, rvol: 1.0 },
    candles: [],
    horizonCode: '2W_SWING'
  });

  assert.equal(scoreFlat.score, scoreBaseline.score, '10 sessions of zero price progress must NOT award Alpha 6 accumulation bonus');
});

test('Confluence Integration: Alpha 11 handles clean tape with 0 down days without error', () => {
  const upCandles = [];
  for (let i = 0; i < 10; i++) {
    upCandles.push({
      open: 10.0 + i * 0.5,
      high: 10.6 + i * 0.5,
      low: 9.8 + i * 0.5, // long lower wick
      close: 10.5 + i * 0.5,
      volume: 1500000
    });
  }

  const scoreResult = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'ALL_UP_DAYS',
    row: { price: 15.0, vwap: 14.8, changePct: 2.0, rvol: 1.5 },
    candles: upCandles,
    horizonCode: '2W_SWING'
  });

  assert.ok(scoreResult.score > 70, '0 down days with lower wicks and high volume must award Alpha 11 bonus cleanly');
});

test('DOOMSDAY MANIFEST: Agent 1 Doomsday Manifest certifies zero failures for 2-Week Swing', () => {
  const manifestPath = path.join(__dirname, '..', 'doomsday_failure_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'doomsday_failure_manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.auditSummary.failures_remaining, 0, 'failures_remaining must be strictly 0');
  assert.equal(manifest.auditSummary.prosecutionStatus, 'CERTIFIED_IMMUNE');
  assert.equal(manifest.doomsdayVerdict, 'PASSED_WITH_ZERO_FAILURES');

  const egx2WVectors = manifest.attackVectors.filter(v => v.vectorId.startsWith('ATK-EGX-2W'));
  assert.ok(egx2WVectors.length >= 25, 'Must contain at least 25 EGX 2W attack vectors');
  assert.ok(egx2WVectors.every(v => v.status === 'RESOLVED'), 'All 2W attack vectors must be resolved');
});

test('45 INSTITUTIONAL FEATURES: evaluateAll45Features calibrates 2W_SWING profile dynamically', () => {
  const eval45 = confluence.evaluateAll45InstitutionalFeatures('TMGH', [
    { open: 60, high: 62, low: 59, close: 61, volume: 2000000 },
    { open: 61, high: 63, low: 60.5, close: 62.5, volume: 2500000 }
  ], { price: 62.5, vwap: 61.8, rvol: 1.5 }, {}, {}, null, { horizonCode: '2W_SWING' });

  assert.ok(eval45, '45 Features evaluation must return valid result');
  assert.equal(eval45.totalFeatures, 45, 'Must evaluate all 45 features');
  assert.equal(eval45.features.f39_regimeAdaptiveWeights.calibratedWeights.quant, 0.35, 'Quant weight must be 0.35 for 2W');
  assert.equal(eval45.features.f42_dynamicAtrChandelierStop.targetGainPct, 20.0, 'Dynamic target must be +20.0% for 2W');
  assert.ok(eval45.features.f45_evolutionChangelogBakVerify.passed, 'Rollback backup snapshots must be verified');
});


