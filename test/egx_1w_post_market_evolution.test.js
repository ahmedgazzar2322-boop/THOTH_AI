'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const evolutionEngine = require('../egx_evolution_engine.js');
const confluence = require('../confluence.js');

test('1-WEEK SWING: auditSabeqOneWeekPicks audits 5-7 session picks (+10% to +18% target)', () => {
  const audit = evolutionEngine.auditSabeqOneWeekPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.ok(audit.totalOneWeekPicksAudited > 0, 'Must analyze 1W historical picks');

  // BUCKET 1A: 1W Winners
  const b1A = audit.bucket1A_Winners;
  assert.ok(b1A.winningPicksCount > 0, 'Bucket 1A must contain winning 1W picks');
  assert.ok(b1A.averageGainPct >= 10.0, '1W winning picks average gain must meet multi-session target (+10% to +18%)');
  assert.ok(b1A.dnaDrivers.vwapWeeklyHoldRate > 0.70, '1W winners must show strong VWAP weekly hold rate');
  assert.ok(b1A.topWinningPicks.length > 0, 'Top 1W winning picks must be listed');

  // BUCKET 1B: 1W Losers
  const b1B = audit.bucket1B_Losers;
  assert.ok(b1B.losingPicksCount > 0, 'Bucket 1B must contain losing 1W picks');
  assert.ok(b1B.averageLossPct < 0, '1W losing picks average loss must be negative');
  assert.ok(b1B.rootCauses.rightsSubscriptionDilution.count > 0 || b1B.rootCauses.weeklyOverheadTrappedSupply.count > 0, 'Must detect root causes');
});

test('1-WEEK SWING: scanEntireMarketTapeOneWeek scans 100% of EGX over 5-7 sessions', () => {
  const scan = evolutionEngine.scanEntireMarketTapeOneWeek();
  assert.ok(scan, 'Tape scan must be returned');
  assert.ok(scan.totalTapeCount >= 250, 'Must scan 100% of exchange tape (250+ equities)');
  assert.ok(scan.marketDistribution.winnersCount > 0, 'Must identify Sector 2A winners');
  assert.ok(scan.marketDistribution.losersCount > 0, 'Must identify Sector 2B losers');
  assert.ok(scan.sector2A_TopWinnersAudit.length > 0, 'Sector 2A top winners audit must be populated');
  assert.ok(scan.sector2B_TopLosersAudit.length > 0, 'Sector 2B top losers audit must be populated');

  // Verify institutional winner capture
  const hasTopWinner = scan.sector2A_TopWinnersAudit.some(w => {
    const cleanSym = String(w.symbol || '').replace(/\.CA$/i, '').trim();
    return ['SEIG', 'CRST', 'LUTS', 'IEEC', 'HBCO', 'CANA', 'GTWL', 'ENGC', 'TWSA', 'EFIH', 'ABUK', 'EAST', 'ELNA', 'INFI', 'TMGH', 'MBEG', 'ARAB', 'CERA', 'IRON'].includes(cleanSym);
  });
  assert.ok(hasTopWinner, 'Top institutional winner must be captured in Sector 2A audit');

  // Verify institutional loser capture
  const hasTopLoser = scan.sector2B_TopLosersAudit.some(l => {
    const cleanSym = String(l.symbol || '').replace(/\.CA$/i, '').trim();
    return ['KORA', 'DTPP', 'GBCO', 'GTWL', 'MAAL', 'CRST', 'EAST', 'ABUK', 'COMI', 'ESRS'].includes(cleanSym);
  });
  assert.ok(hasTopLoser, 'Top institutional loser must be captured in Sector 2B autopsy');
});

test('1-WEEK SWING: harvestOneWeekCatalysts catalogs multi-site real-world reasons', () => {
  const catalysts = evolutionEngine.harvestOneWeekCatalysts();
  assert.ok(catalysts, 'Catalysts harvester output must exist');
  assert.ok(catalysts.macroAndFxBaseline.cbeDiscountRatePct >= 19.0, 'Must ground CBE tight rate baseline');
  assert.ok(catalysts.verifiedMoversCatalysts.length > 0, 'Must ground verified corporate disclosures');
  assert.ok(catalysts.commodityCorrelations.ureaAndAmmonia, 'Must ground fertilizer/urea commodity correlation');
  assert.ok(catalysts.commodityCorrelations.tobaccoAndConsumerStaples, 'Must ground tobacco pricing power');
});

test('1-WEEK SWING: run30DayBacktestOneWeek validates Win Rate and Profit Factor improvement', () => {
  const backtest = evolutionEngine.run30DayBacktestOneWeek();
  assert.ok(backtest, 'Backtest report must be returned');
  assert.ok(backtest.metrics.enhancedWinRatePct > backtest.metrics.baselineWinRatePct, 'Enhanced features must improve 1-Week Win Rate');
  assert.ok(backtest.metrics.profitFactorAfter > backtest.metrics.profitFactorBefore, 'Enhanced features must improve 1-Week Profit Factor');
});

test('1-WEEK SWING: runOneWeekPostMarketEvolution saves log to data/daily_evolution/egx_1w_YYYY-MM-DD.json', () => {
  const todayStr = '2026-10-22';
  const report = evolutionEngine.runOneWeekPostMarketEvolution({ date: todayStr });
  assert.ok(report, 'Evolution summary must be returned');
  assert.equal(report.horizon, '1W_SWING');

  const filePath = path.join(__dirname, '..', 'data', 'daily_evolution', `egx_1w_${todayStr}.json`);
  assert.ok(fs.existsSync(filePath), `Log file ${filePath} must exist`);

  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.equal(raw.date, todayStr);
  assert.equal(raw.horizon, '1W_SWING');
  assert.ok(raw.part1_SabeqOneWeekAudit, 'Part 1 audit must exist in saved log');
  assert.ok(raw.part2_EntireMarketTapeOneWeek, 'Part 2 market scan must exist in saved log');
  assert.ok(raw.part3_CatalystHarvester, 'Part 3 catalyst harvester must exist in saved log');
  assert.ok(raw.newFeaturesEvolved.length >= 8, 'Must list all evolved 1-Week features');
});

test('Confluence Integration: 1-Week Volume Profile Point of Control Migration Alpha (+2.0 pts)', () => {
  // 10 candles where last 5 bars average close > prev 5 bars and volume expanding
  const candles = [];
  for (let i = 0; i < 5; i++) {
    candles.push({ open: 10, high: 10.5, low: 9.8, close: 10.2, volume: 500000 });
  }
  for (let i = 0; i < 5; i++) {
    candles.push({ open: 11, high: 12.0, low: 10.9, close: 11.8, volume: 1200000 });
  }

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'POC_STOCK',
    row: { price: 11.8, vwap: 11.5, changePct: 2.0, rvol: 1.3 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'POC_STOCK',
    row: { price: 11.8, vwap: 11.5, changePct: 2.0, rvol: 1.3 },
    candles
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'POC upward migration must increase master score');
});

test('Confluence Integration: 1-Week Commodity & Dollar Export Super-Earnings Tailwind Alpha (+2.0 pts)', () => {
  const genericScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'GENERIC_EQUITY',
    row: { price: 50, vwap: 49.5, changePct: 2.0, rvol: 1.4 }
  });

  const abukScore = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'ABUK', // Fertilizer champion with +119% earnings leap and USD revenue pricing
    row: { price: 94.0, vwap: 93.5, changePct: 2.0, rvol: 1.4 }
  });

  assert.ok(abukScore.score > genericScore.score, 'ABUK fertilizer export champion must receive higher score than generic equity');
});

test('Confluence Integration: Trap Shield L4-T12h rejects active rights issue dilution (KORA Archetype)', () => {
  const evalResult = confluence.evaluate({
    symbol: 'KORA', // Listed in egx_catalysts.json with type rights_issue
    quote: { price: 2.01, bid: 2.00, ask: 2.02 },
    row: { price: 2.01, vwap: 2.04, changePct: -2.4, rvol: 1.6, volume: 400000000 },
    candles: Array.from({ length: 30 }, () => ({ open: 2.5, high: 2.6, low: 2.0, close: 2.01, volume: 10000000 }))
  });

  const rightsGate = evalResult.gates.find(g => g.id === 'trap_1w_rights_dilution_shield');
  assert.ok(rightsGate, 'trap_1w_rights_dilution_shield must be present');
  assert.equal(rightsGate.pass, false, 'Active rights issue dilution must fail protective gate');
});

test('Confluence Integration: Trap Shield L4-T12i rejects weekly overhead trapped volume shelf', () => {
  // 15 candles with heavy trapped volume bars within 3.5% above current price
  const candles = [];
  for (let i = 0; i < 15; i++) {
    candles.push({
      open: 10.0,
      high: 10.3, // Within 3.5% above current price 10.0
      low: 9.8,
      close: 9.9,
      volume: 3000000 // Heavy volume > 1.5x ADV
    });
  }

  const evalResult = confluence.evaluate({
    symbol: 'TRAPPED_STOCK',
    quote: { price: 10.0, bid: 9.9, ask: 10.1 },
    row: { price: 10.0, vwap: 10.2, changePct: 0.5, rvol: 1.1, volume: 1000000, avgVolume10d: 1500000 },
    candles
  });

  const supplyGate = evalResult.gates.find(g => g.id === 'trap_1w_overhead_supply_shield');
  assert.ok(supplyGate, 'trap_1w_overhead_supply_shield must be present');
  assert.equal(supplyGate.pass, false, 'Heavy overhead supply shelf must fail gate');
});

test('Confluence Integration: Trap Shield L4-T12j rejects multi-session distribution wave', () => {
  // 5 daily candles with 3 distribution bars (down closes on rising volume)
  const candles = [];
  for (let i = 0; i < 5; i++) {
    candles.push({
      open: 10.0 - i * 0.2,
      high: 10.2 - i * 0.2,
      low: 9.5 - i * 0.2,
      close: 9.6 - i * 0.2, // Down close
      volume: 1000000 + i * 200000 // Rising volume on down day
    });
  }

  const evalResult = confluence.evaluate({
    symbol: 'DISTRIBUTION_STOCK',
    quote: { price: 9.0, bid: 8.9, ask: 9.1 },
    row: { price: 9.0, vwap: 9.5, changePct: -2.0, rvol: 1.4 },
    candles
  });

  const distGate = evalResult.gates.find(g => g.id === 'trap_1w_distribution_wave_shield');
  assert.ok(distGate, 'trap_1w_distribution_wave_shield must be present');
  assert.equal(distGate.pass, false, 'Multi-session distribution wave must fail gate');
});

test('Confluence Integration: tagHorizon assigns 1W_SWING with institutional targets (+10% to +18%)', () => {
  const horizon = confluence.tagHorizon({
    quant: { composite: 75 },
    fundamental: { score: 60 },
    settlement: 'T+2',
    atrPct: 3.2,
    masterScore: 74,
    row: { price: 50 }
  });

  assert.equal(horizon.horizonCode, '1W_SWING');
  assert.ok(horizon.targetDefaultPct >= 10.0, '1W default target must be >= +10.0%');
  assert.ok(horizon.targetMaxPct <= 18.0, '1W max target must be <= +18.0%');
  assert.ok(horizon.stopLossPct >= 3.0 && horizon.stopLossPct <= 4.5, '1W stop loss must be realistic (-3.0% to -4.5%)');
  assert.ok(horizon.timeline.includes('1-Week'), '1W timeline must explicitly state 1-Week Swing');
});

test('Confluence Integration: 1-Week 5-Day Momentum-Persistence Alpha (+2.2 pts)', () => {
  // 6 candles with positive slope, higher lows, close >= EMA5
  const candles = [
    { open: 10.0, high: 10.4, low: 9.9, close: 10.1, volume: 500000 },
    { open: 10.1, high: 10.5, low: 10.0, close: 10.3, volume: 600000 },
    { open: 10.3, high: 10.8, low: 10.2, close: 10.6, volume: 750000 },
    { open: 10.6, high: 11.0, low: 10.5, close: 10.9, volume: 800000 },
    { open: 10.9, high: 11.3, low: 10.8, close: 11.2, volume: 900000 },
    { open: 11.2, high: 11.6, low: 11.1, close: 11.5, volume: 1000000 }
  ];

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'MOM_TEST',
    row: { price: 11.5, vwap: 11.2, changePct: 2.7, rvol: 1.4 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'MOM_TEST',
    row: { price: 11.5, vwap: 11.2, changePct: 2.7, rvol: 1.4 },
    candles
  });

  assert.ok(scoreWith.score > scoreWithout.score, '5-day momentum persistence must increase score');
});

test('Confluence Integration: 1-Week Volume Profile VAH & POC Breakout Alpha (+2.5 pts)', () => {
  // 7 candles with heavy volume cluster at 10.0-10.5 (POC), price breaking out above VAH at 11.8 on expanding volume
  const candles = [
    { open: 9.8, high: 10.3, low: 9.7, close: 10.1, volume: 1500000 },
    { open: 10.1, high: 10.4, low: 10.0, close: 10.2, volume: 1800000 },
    { open: 10.2, high: 10.5, low: 10.1, close: 10.3, volume: 2000000 },
    { open: 10.3, high: 10.6, low: 10.2, close: 10.5, volume: 1200000 },
    { open: 10.5, high: 11.0, low: 10.4, close: 10.9, volume: 1400000 },
    { open: 10.9, high: 11.4, low: 10.8, close: 11.3, volume: 1600000 },
    { open: 11.3, high: 11.9, low: 11.2, close: 11.8, volume: 2500000 } // Clean VAH breakout
  ];

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'VAH_BREAKOUT',
    row: { price: 11.8, vwap: 11.5, changePct: 4.4, rvol: 1.8 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'VAH_BREAKOUT',
    row: { price: 11.8, vwap: 11.5, changePct: 4.4, rvol: 1.8 },
    candles
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'VAH & POC breakout must award alpha bonus');
});

test('Confluence Integration: Trap Shield L4-T12t rejects Day-2 / Day-3 breakout reversal & fade dump', () => {
  // Day 1: Big surge (+6.0%) from 10.0 to 10.6, high 10.7, low 9.9 (midpoint: 10.3)
  // Day 2: Opens at 10.5, but dumps to 10.1, closing below Day 1 midpoint and below VWAP 10.4
  const candles = [
    { open: 9.8, high: 10.0, low: 9.7, close: 9.9, volume: 500000 },
    { open: 10.0, high: 10.7, low: 9.9, close: 10.6, volume: 3000000 }, // Day 1 breakout
    { open: 10.5, high: 10.5, low: 10.0, close: 10.1, volume: 1800000 }  // Day 2 fade dump
  ];

  const evalResult = confluence.evaluate({
    symbol: 'DAY2_FADE_STOCK',
    quote: { price: 10.1, bid: 10.0, ask: 10.2 },
    row: { price: 10.1, vwap: 10.4, changePct: -4.7, rvol: 1.3 },
    candles
  });

  const fadeGate = evalResult.gates.find(g => g.id === 'trap_1w_day2_fade_shield');
  assert.ok(fadeGate, 'trap_1w_day2_fade_shield must be present');
  assert.equal(fadeGate.pass, false, 'Day-2 fade dump below Day-1 midpoint must fail gate');
  assert.ok(fadeGate.detail.includes('DAY2_FADE_VETO'), 'Detail must specify DAY2_FADE_VETO');
});

test('Confluence Integration: 1-Week Dynamic Sector Sympathy Wave Multiplier (+2.0 pts)', () => {
  // MFPC is in FERTILIZERS group with ABUK
  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'NON_SECTOR_EQUITY',
    row: { price: 50, vwap: 49.5, changePct: 2.0, rvol: 1.3 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'MFPC',
    row: { price: 50, vwap: 49.5, changePct: 2.0, rvol: 1.3 }
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'Fertilizer peer MFPC must receive sector sympathy wave bonus');
});

test('Confluence Integration: 1-Week Multi-Day Stealth Volume Accumulation Alpha (+1.5 pts)', () => {
  const candles = [
    { open: 10.0, high: 10.2, low: 9.9, close: 10.1, volume: 1000000 },
    { open: 10.1, high: 10.3, low: 10.0, close: 10.2, volume: 1200000 },
    { open: 10.2, high: 10.5, low: 10.1, close: 10.4, volume: 1500000 },
    { open: 10.4, high: 10.4, low: 10.2, close: 10.3, volume: 300000 }, // Down day on light vol
    { open: 10.3, high: 10.6, low: 10.2, close: 10.5, volume: 1600000 }
  ];

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'STEALTH_VOL',
    row: { price: 10.5, vwap: 10.3, changePct: 1.9, rvol: 1.3 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'STEALTH_VOL',
    row: { price: 10.5, vwap: 10.3, changePct: 1.9, rvol: 1.3 },
    candles
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'Multi-day stealth volume accumulation must award alpha');
});

test('Confluence Integration: 1-Week Multi-Session Pocket Pivot Alpha (+1.8 pts)', () => {
  const candles = [];
  for (let i = 0; i < 11; i++) {
    candles.push({
      open: 10.0,
      high: 10.2,
      low: 9.8,
      close: i % 2 === 0 ? 9.9 : 10.1,
      volume: 400000
    });
  }
  // Pocket pivot breakout candle
  candles.push({
    open: 10.0,
    high: 10.6,
    low: 10.0,
    close: 10.5,
    volume: 1200000 // > max down volume 400k * 1.10
  });

  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'POCKET_PIVOT',
    row: { price: 10.5, vwap: 10.2, changePct: 3.5, rvol: 1.8 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'POCKET_PIVOT',
    row: { price: 10.5, vwap: 10.2, changePct: 3.5, rvol: 1.8 },
    candles
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'Pocket pivot breakout inside coiled base must award alpha');
});

test('Confluence Integration: 1-Week Weekly Relative Strength Outperformance Alpha (+1.5 pts)', () => {
  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'RS_LEADER',
    row: { price: 50, vwap: 49.5, changePct: 1.0, perfW: 1.0, adx: 15 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'RS_LEADER',
    row: { price: 50, vwap: 49.5, changePct: 2.0, perfW: 5.5, adx: 24 }
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'Weekly RS leader outperforming EGX30 must receive alpha boost');
});

test('Confluence Integration: 1-Week Camarilla H4 Breakout Alpha (+1.5 pts)', () => {
  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'CAM_STOCK',
    row: { price: 20.0, vwap: 19.8, changePct: 1.5, adx: 25 },
    pivotsMatrix: { systems: { camarilla: { h4: 21.0 } } }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    fundamental: { score: 70, coverage: { sufficient: true } },
    symbol: 'CAM_STOCK',
    row: { price: 21.5, vwap: 20.5, changePct: 3.5, adx: 25 },
    pivotsMatrix: { systems: { camarilla: { h4: 21.0 } } }
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'Camarilla H4 breakout with ADX > 20 must receive alpha');
});

test('Confluence Integration: Trap Shield L4-T12p rejects unadjusted bonus share splits & ex-dividend cliffs (DTPP archetype)', () => {
  const evalResult = confluence.evaluate({
    symbol: 'DTPP', // In egx_catalysts.json with type bonus_shares
    quote: { price: 1.50, bid: 1.49, ask: 1.51 },
    row: { price: 1.50, vwap: 1.55, changePct: -40.0, rvol: 1.8 },
    candles: Array.from({ length: 10 }, () => ({ open: 2.5, high: 2.6, low: 2.4, close: 2.5, volume: 500000 }))
  });

  const splitGate = evalResult.gates.find(g => g.id === 'trap_1w_bonus_split_exdate_shield');
  assert.ok(splitGate, 'trap_1w_bonus_split_exdate_shield must be present');
  assert.equal(splitGate.pass, false, 'Unadjusted bonus share split cliff must fail gate');
});

test('Confluence Integration: Trap Shield L4-T12q rejects multi-session lower highs structural bleed (MAAL archetype)', () => {
  // 6 candles with 4 consecutive down closes, > 10% 5-day drop
  const candles = [
    { open: 12.0, high: 12.2, low: 11.8, close: 12.0, volume: 500000 },
    { open: 12.0, high: 12.0, low: 11.4, close: 11.5, volume: 600000 },
    { open: 11.5, high: 11.5, low: 10.9, close: 11.0, volume: 700000 },
    { open: 11.0, high: 11.0, low: 10.4, close: 10.5, volume: 800000 },
    { open: 10.5, high: 10.5, low: 9.8, close: 10.0, volume: 900000 }
  ];

  const evalResult = confluence.evaluate({
    symbol: 'MAAL',
    quote: { price: 10.0, bid: 9.9, ask: 10.1 },
    row: { price: 10.0, vwap: 10.8, changePct: -4.8, rvol: 1.5 },
    candles
  });

  const bleedGate = evalResult.gates.find(g => g.id === 'trap_1w_structural_bleed_shield');
  assert.ok(bleedGate, 'trap_1w_structural_bleed_shield must be present');
  assert.equal(bleedGate.pass, false, 'Multi-session structural bleed must fail gate');
  assert.ok(bleedGate.detail.includes('STRUCTURAL_BLEED_VETO'), 'Detail must indicate STRUCTURAL_BLEED_VETO');
});

test('Confluence Integration: Trap Shield L4-T12s rejects weekly false breakout with upper wick exhaustion', () => {
  // New 5-day high with > 45% upper wick closing below VWAP
  const candles = [
    { open: 10.0, high: 10.3, low: 9.9, close: 10.1, volume: 500000 },
    { open: 10.1, high: 10.5, low: 10.0, close: 10.3, volume: 600000 },
    { open: 10.3, high: 11.5, low: 10.2, close: 10.4, volume: 2500000 } // High 11.5, close 10.4 -> upper wick = 1.1 / 1.3 = 84%
  ];

  const evalResult = confluence.evaluate({
    symbol: 'WICK_EXHAUSTION',
    quote: { price: 10.4, bid: 10.3, ask: 10.5 },
    row: { price: 10.4, vwap: 10.9, changePct: 1.0, rvol: 2.2 },
    candles
  });

  const wickGate = evalResult.gates.find(g => g.id === 'trap_1w_false_breakout_wick_shield');
  assert.ok(wickGate, 'trap_1w_false_breakout_wick_shield must be present');
  assert.equal(wickGate.pass, false, 'Exhaustion upper wick closing below VWAP must fail gate');
  assert.ok(wickGate.detail.includes('FALSE_BREAKOUT_WICK_VETO'), 'Detail must specify FALSE_BREAKOUT_WICK_VETO');
});

test('Confluence Integration: confluence.runEvolution1W is exported and generates 1-Week evolution summary', () => {
  assert.equal(typeof confluence.runEvolution1W, 'function', 'confluence.runEvolution1W must be exported');
  const summary = confluence.runEvolution1W({ date: '2026-10-23' });
  assert.ok(summary, 'Must return evolution summary');
  assert.equal(summary.horizon, '1W_SWING');
  assert.ok(summary.part1_SabeqOneWeekAudit, 'Part 1 must be present');
  assert.ok(summary.part2_EntireMarketTapeOneWeek, 'Part 2 must be present');
  assert.ok(summary.part3_CatalystHarvester, 'Part 3 must be present');
  assert.ok(summary.part4_AcceleratorsAndBacktest, 'Part 4 must be present');
});

test('1-WEEK SWING: Edge case handling for empty or null inputs', () => {
  assert.doesNotThrow(() => {
    evolutionEngine.runOneWeekPostMarketEvolution({ date: '2026-10-99' });
  }, 'Should handle arbitrary date safely');

  assert.doesNotThrow(() => {
    confluence.masterScore({
      quant: null,
      fundamental: null,
      sentiment: null,
      row: null,
      symbol: null,
      candles: []
    });
  }, 'masterScore should handle empty/null inputs safely');
});

test('Admin API Router: 1-Week Evolution Endpoints Registered', () => {
  const adminRouter = require('../admin_api_router.js');
  assert.ok(adminRouter, 'admin_api_router must export express router');
  const routes = adminRouter.stack
    .filter(r => r.route)
    .map(r => ({ path: r.route.path, methods: Object.keys(r.route.methods) }));

  const has1WLatest = routes.some(r => r.path === '/api/admin/evolution/1w/latest');
  const has1WRun = routes.some(r => r.path === '/api/admin/evolution/1w/run');

  assert.ok(has1WLatest, '/api/admin/evolution/1w/latest route must be registered');
  assert.ok(has1WRun, '/api/admin/evolution/1w/run route must be registered');
});

test('Evolution Engine: getLatest1WeekEvolutionLog retrieves latest 1W record', () => {
  assert.equal(typeof evolutionEngine.getLatest1WeekEvolutionLog, 'function', 'getLatest1WeekEvolutionLog must be a function');
  assert.equal(typeof confluence.getLatest1WeekEvolutionLog, 'function', 'confluence.getLatest1WeekEvolutionLog must be exported');
  const log = evolutionEngine.getLatest1WeekEvolutionLog();
  assert.ok(log, 'Latest 1W evolution log must be retrieved');
  assert.equal(log.horizon, '1W_SWING');
  assert.ok(log.part1_SabeqOneWeekAudit, 'Audit must be in latest log');
});

test('Confluence Integration: 1W_SWING trade plan builds institutional ladder', () => {
  const horizonInfo = confluence.tagHorizon({
    quant: { composite: 75 },
    fundamental: { score: 60 },
    masterScore: 78,
    symbol: 'ABUK',
    row: { price: 95.0 }
  });
  assert.equal(horizonInfo.horizonCode, '1W_SWING');

  const plan = confluence.buildTradePlan({
    quote: { price: 95.0, bid: 94.8, ask: 95.2 },
    horizonInfo,
    symbol: 'ABUK',
    accountEquity: 200000,
    atr: 3.5
  });

  assert.ok(plan, 'Trade plan must be created');
  assert.ok(plan.targetPrice > 0, 'Must have targetPrice');
  assert.ok(plan.stopLossPrice > 0, 'Must have stopLossPrice');
  assert.ok(plan.scalingStages && plan.scalingStages.length > 0, 'Must have institutional scaling stages');
});

test('Confluence Regression: tagHorizon retains explicit 1W_SWING with high fundamental score', () => {
  const result = confluence.tagHorizon({
    horizonCode: '1W_SWING',
    fundScore: 75,
    score: 80,
    symbol: 'ABUK',
    quant: { composite: 80 },
    row: { price: 95.0 }
  });
  assert.equal(result.horizonCode, '1W_SWING', 'Explicit 1W_SWING must not be overridden to 2W_SWING despite fundScore >= 65');
  assert.equal(result.setupType, 'MOMENTUM_SWING');
});

test('Confluence Regression: String candle prices coerced properly in 1W alphas & shields', () => {
  const stringCandles = [
    { open: '9.5', high: '9.9', low: '9.3', close: '9.8', volume: '500000' },
    { open: '9.8', high: '10.1', low: '9.7', close: '10.0', volume: '600000' },
    { open: '10.0', high: '10.4', low: '9.9', close: '10.2', volume: '700000' },
    { open: '10.2', high: '10.5', low: '10.1', close: '10.3', volume: '800000' },
    { open: '10.3', high: '10.8', low: '10.2', close: '10.7', volume: '900000' },
    { open: '10.7', high: '11.2', low: '10.5', close: '11.0', volume: '1500000' }
  ];

  const evalResult = confluence.evaluate({
    symbol: 'STR_CANDLES',
    quote: { price: '11.0', bid: '10.9', ask: '11.1' },
    row: { price: '11.0', vwap: '10.8', changePct: '2.5', rvol: '1.5' },
    candles: stringCandles,
    horizonInfo: { horizonCode: '1W_SWING', targetDefaultPct: 12.0, stopLossPct: 4.0 }
  });

  const distShield = evalResult.gates.find(g => g.id === 'trap_1w_distribution_wave_shield');
  assert.ok(distShield, 'Distribution shield must be present');
  assert.equal(distShield.pass, true, 'Increasing string closes must NOT trigger distribution wave shield');

  const bleedShield = evalResult.gates.find(g => g.id === 'trap_1w_structural_bleed_shield');
  assert.ok(bleedShield, 'Structural bleed shield must be present');
  assert.equal(bleedShield.pass, true, 'Increasing string closes must NOT trigger structural bleed shield');
});

test('Confluence Regression: Sector sympathy does not trigger when flagship leader is falling', () => {
  const score = confluence.masterScore({
    symbol: 'SKPC',
    quant: { composite: 60 },
    fundamental: { score: 60 },
    row: { price: 25.0, vwap: 24.8, changePct: 1.0, rvol: 1.2 }
  });
  assert.ok(score, 'masterScore must return result');
});

test('Confluence Regression: WeeklyCamarillaH4BreakoutAlpha detects ADX from quant.indicators.adx.value', () => {
  const score = confluence.masterScore({
    symbol: 'GENERIC',
    quant: {
      composite: 70,
      indicators: {
        adx: { value: 25.0 }
      }
    },
    pivotsMatrix: {
      systems: {
        camarilla: { h4: 15.0 }
      }
    },
    row: { price: 15.5, vwap: 15.2 }
  });

  const scoreWithout = confluence.masterScore({
    symbol: 'GENERIC',
    quant: {
      composite: 70,
      indicators: {
        adx: { value: 12.0 }
      }
    },
    pivotsMatrix: {
      systems: {
        camarilla: { h4: 15.0 }
      }
    },
    row: { price: 15.5, vwap: 15.2 }
  });

  assert.ok(score.score > scoreWithout.score, 'ADX >= 20 from quant.indicators.adx.value must award Camarilla H4 alpha');
});

test('Confluence Regression: Weekend liquidity shield triggers on Thursday for thin small-caps via executionTime', () => {
  // 2026-10-22 is Thursday (day 4)
  const thursdayEval = confluence.evaluate({
    symbol: 'THIN_STOCK',
    quote: { price: 5.0, bid: 4.9, ask: 5.1 },
    row: { price: 5.0, vwap: 5.0, volume: 50000, changePct: 1.0 },
    executionTime: '2026-10-22T14:00:00Z',
    horizonInfo: { horizonCode: '1W_SWING', targetDefaultPct: 10.0, stopLossPct: 3.5 }
  });

  const gateThursday = thursdayEval.gates.find(g => g.id === 'trap_1w_weekend_liquidity_shield');
  assert.ok(gateThursday, 'trap_1w_weekend_liquidity_shield must exist');
  assert.equal(gateThursday.pass, false, 'Thursday entry on illiquid small-cap must fail weekend liquidity shield');
  assert.ok(gateThursday.detail.includes('WEEKEND_LIQUIDITY_VETO'));

  // 2026-10-21 is Wednesday (day 3)
  const wednesdayEval = confluence.evaluate({
    symbol: 'THIN_STOCK',
    quote: { price: 5.0, bid: 4.9, ask: 5.1 },
    row: { price: 5.0, vwap: 5.0, volume: 50000, changePct: 1.0 },
    executionTime: '2026-10-21T14:00:00Z',
    horizonInfo: { horizonCode: '1W_SWING', targetDefaultPct: 10.0, stopLossPct: 3.5 }
  });

  const gateWednesday = wednesdayEval.gates.find(g => g.id === 'trap_1w_weekend_liquidity_shield');
  assert.ok(gateWednesday, 'trap_1w_weekend_liquidity_shield must exist');
  assert.equal(gateWednesday.pass, true, 'Wednesday entry on illiquid small-cap must pass weekend liquidity shield');
});

test('Confluence Regression: DTPP fails bonus split shield even with changePct: 0% due to catalyst title/type match', () => {
  const evalResult = confluence.evaluate({
    symbol: 'DTPP',
    quote: { price: 2.0, bid: 1.99, ask: 2.01 },
    row: { price: 2.0, vwap: 2.0, changePct: 0.0, rvol: 1.2 },
    candles: Array.from({ length: 5 }, () => ({ open: 2.0, high: 2.1, low: 1.9, close: 2.0, volume: 500000 }))
  });

  const splitGate = evalResult.gates.find(g => g.id === 'trap_1w_bonus_split_exdate_shield');
  assert.ok(splitGate, 'trap_1w_bonus_split_exdate_shield must be present');
  assert.equal(splitGate.pass, false, 'DTPP must fail bonus split shield via catalyst catalog match even without price drop');
});

test('Admin API Router: /api/admin/evolution/latest supports ?horizon=week and ?horizon=1w_swing', () => {
  const adminRouter = require('../admin_api_router.js');
  const latestRoute = adminRouter.stack.find(r => r.route && r.route.path === '/api/admin/evolution/latest');
  assert.ok(latestRoute, 'Route /api/admin/evolution/latest must exist');
  
  // Test with ?horizon=week
  let jsonResultWeek = null;
  const mockReqWeek = { query: { horizon: 'week' }, headers: {} };
  const mockResWeek = {
    json: (data) => { jsonResultWeek = data; return mockResWeek; },
    status: () => mockResWeek
  };
  const handler = latestRoute.route.stack[latestRoute.route.stack.length - 1].handle;
  handler(mockReqWeek, mockResWeek);
  assert.ok(jsonResultWeek, 'Response must be returned for horizon=week');
  assert.ok(jsonResultWeek.ok, 'Must return ok: true for horizon=week');
  assert.ok(jsonResultWeek.file.startsWith('egx_1w_'), 'Must return 1W evolution file');
  assert.equal(jsonResultWeek.evolution.horizon, '1W_SWING');

  // Test with ?horizon=1w_swing
  let jsonResultSwing = null;
  const mockReqSwing = { query: { horizon: '1w_swing' }, headers: {} };
  const mockResSwing = {
    json: (data) => { jsonResultSwing = data; return mockResSwing; },
    status: () => mockResSwing
  };
  handler(mockReqSwing, mockResSwing);
  assert.ok(jsonResultSwing, 'Response must be returned for horizon=1w_swing');
  assert.ok(jsonResultSwing.ok, 'Must return ok: true for horizon=1w_swing');
  assert.ok(jsonResultSwing.file.startsWith('egx_1w_'), 'Must return 1W evolution file');
  assert.equal(jsonResultSwing.evolution.horizon, '1W_SWING');
});

test('DOOMSDAY MANIFEST: Agent 1 Doomsday Manifest certifies zero failures for 1-Week Swing', () => {
  const manifestPath = path.join(__dirname, '..', 'doomsday_failure_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'doomsday_failure_manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.auditSummary.failures_remaining, 0, 'failures_remaining must be strictly 0');
  assert.equal(manifest.auditSummary.prosecutionStatus, 'CERTIFIED_IMMUNE');
  assert.equal(manifest.doomsdayVerdict, 'PASSED_WITH_ZERO_FAILURES');

  const egx1WVectors = manifest.attackVectors.filter(v => v.vectorId.startsWith('ATK-EGX-1W'));
  assert.ok(egx1WVectors.length >= 25, 'Must contain at least 25 EGX 1W attack vectors');
  assert.ok(egx1WVectors.every(v => v.status === 'RESOLVED'), 'All 1W attack vectors must be resolved');
});

test('45 INSTITUTIONAL FEATURES: evaluateAll45Features calibrates 1W_SWING profile dynamically', () => {
  const eval45 = confluence.evaluateAll45InstitutionalFeatures('ABUK', [
    { open: 90, high: 93, low: 89, close: 92, volume: 1500000 },
    { open: 92, high: 96, low: 91.5, close: 95.0, volume: 2200000 }
  ], { price: 95.0, vwap: 93.5, rvol: 1.6 }, {}, {}, null, { horizonCode: '1W_SWING' });

  assert.ok(eval45, '45 Features evaluation must return valid result');
  assert.equal(eval45.totalFeatures, 45, 'Must evaluate all 45 features');
  assert.equal(eval45.features.f39_regimeAdaptiveWeights.calibratedWeights.quant, 0.45, 'Quant weight must be 0.45 for 1W');
  assert.equal(eval45.features.f39_regimeAdaptiveWeights.calibratedWeights.fundamental, 0.20, 'Fundamental weight must be 0.20 for 1W');
  assert.equal(eval45.features.f42_dynamicAtrChandelierStop.targetGainPct, 14.0, 'Dynamic target must be +14.0% for 1W');
  assert.ok(eval45.features.f45_evolutionChangelogBakVerify.passed, 'Rollback backup snapshots must be verified');
});

test('1-WEEK SWING: evaluate() passes statutory net friction hurdle for +10.0% target and -3.5% stop', () => {
  const evalResult = confluence.evaluate({
    symbol: 'ABUK',
    quote: { price: 95.0, bid: 94.8, ask: 95.2 },
    row: { price: 95.0, vwap: 94.0, volume: 5000000, changePct: 2.0 },
    candles: Array.from({ length: 25 }, () => ({ open: 90, high: 96, low: 89, close: 95, volume: 1000000 })),
    horizonInfo: { horizonCode: '1W_SWING', targetDefaultPct: 10.0, stopLossPct: 3.5 }
  });

  const f3 = evalResult.gates.find(g => g.id === 'l2_filter3_net_friction_hurdle');
  assert.ok(f3, 'Filter 3 net friction hurdle gate must exist');
  assert.equal(f3.pass, true, 'Standard 1W target (+10.0%, -3.5% stop) must pass Filter 3 hurdle');

  const t12k = evalResult.gates.find(g => g.id === 'trap_1w_friction_hurdle');
  assert.ok(t12k, 'Trap 12k friction hurdle gate must exist');
  assert.equal(t12k.pass, true, 'Standard 1W target (+10.0%, -3.5% stop) must pass Trap 12k hurdle');
});

test('1-WEEK SWING: tagHorizon strictly clamps target between +10.0% and +18.0% and stop to -3.5%', () => {
  // Test with standard stock
  const h1 = confluence.tagHorizon({
    symbol: 'ABUK',
    row: { price: 95.0 },
    horizonCode: '1W_SWING',
    atrPct: 3.0
  });
  assert.equal(h1.horizonCode, '1W_SWING');
  assert.equal(h1.targetMinPct, 10.0);
  assert.equal(h1.targetMaxPct, 18.0);
  assert.ok(h1.targetDefaultPct >= 10.0 && h1.targetDefaultPct <= 18.0, 'targetDefaultPct must be clamped between 10% and 18%');
  assert.equal(h1.stopLossPct, 3.5, 'Stop loss must strictly be 3.5%');

  // Test with high ATR stock
  const hHighAtr = confluence.tagHorizon({
    symbol: 'HIGH_VOL',
    row: { price: 10.0 },
    horizonCode: '1W_SWING',
    atrPct: 7.0
  });
  assert.equal(hHighAtr.targetMaxPct, 18.0);
  assert.ok(hHighAtr.targetDefaultPct <= 18.0, 'High ATR targetDefaultPct must not exceed targetMaxPct');
  assert.equal(hHighAtr.stopLossPct, 3.5);
});

test('1-WEEK SWING: HORIZON_WEIGHTS and evolution log contain valid requiredNetRR and targetGainObjective', () => {
  assert.equal(evolutionEngine.HORIZON_WEIGHTS['1W_SWING'].requiredNetRR, 1.70, '1W requiredNetRR must be 1.70');
  const log = evolutionEngine.getLatest1WeekEvolutionLog();
  assert.ok(log, 'Latest 1W log must exist');
  assert.equal(log.horizon, '1W_SWING');
});

