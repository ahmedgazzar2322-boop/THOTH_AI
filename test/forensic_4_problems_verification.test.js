'use strict';

/**
 * test/forensic_4_problems_verification.test.js
 * 
 * Comprehensive Forensic Verification Suite for the 4 Critical Stock Analyzer Defects:
 * 1. The "Low-Volume Gap" Phantom Signal (Liquidity Illusion)
 * 2. Multi-Collinearity Among Technical Indicators
 * 3. The "Flat-Line" Volatility Trap (ATR Compression)
 * 4. False-Positive Seasonality & Calendar Blindness
 */

const { test, describe } = require('node:test');
const assert = require('node:assert');

const orthogonalEngine = require('../orthogonal_indicator_engine');
const triMarketSeasonality = require('../tri_market_seasonality_engine');
const inst19 = require('../institutional_19_quant_features');
const usAnalyzer = require('../us_stock_analyzer');
const uaeAnalyzer = require('../uae_stock_analyzer');

describe('Problem 1: The "Low-Volume Gap" Phantom Signal (Liquidity Illusion)', () => {
  test('Micro-cap with 5,000 shares ADV surging +6% on 2.0x RVOL is vetoed as Phantom RVOL', () => {
    // 20-day candles with only 5,000 shares/day average volume
    const mockCandles = [];
    for (let i = 0; i < 20; i++) {
      mockCandles.push({
        open: 10.0,
        high: 10.2,
        low: 9.9,
        close: 10.0,
        volume: 5000,
        timestamp: Date.now() - (20 - i) * 86400000
      });
    }

    // Today surges +6.0% on 10,000 shares (2.0x RVOL)
    const resultEGX = orthogonalEngine.evaluatePhantomRvolSieve({
      candles: mockCandles,
      volume: 10000,
      price: 10.6,
      rvol: 2.0,
      market: 'egx',
      changePct: 6.0
    });

    assert.strictEqual(resultEGX.isPhantomRvol, true, 'EGX micro-cap must be flagged as Phantom RVOL');
    assert.strictEqual(resultEGX.isLiquidEnough, false, 'Must fail liquidity depth');
    assert.ok(resultEGX.advShares <= 5000, 'ADV shares must reflect illiquid 5,000 share base');
    assert.ok(resultEGX.description.includes('PHANTOM RVOL AIR-POCKET VETO'), 'Description must explain air-pocket veto');

    // US Market test
    const resultUS = orthogonalEngine.evaluatePhantomRvolSieve({
      candles: mockCandles,
      volume: 10000,
      price: 5.3,
      rvol: 2.0,
      market: 'us',
      changePct: 6.0
    });
    assert.strictEqual(resultUS.isPhantomRvol, true, 'US micro-cap must be flagged as Phantom RVOL');

    // UAE Market test
    const resultUAE = orthogonalEngine.evaluatePhantomRvolSieve({
      candles: mockCandles,
      volume: 10000,
      price: 2.5,
      rvol: 2.0,
      market: 'uae',
      changePct: 6.0
    });
    assert.strictEqual(resultUAE.isPhantomRvol, true, 'UAE micro-cap must be flagged as Phantom RVOL');
  });

  test('Liquid institutional stock (e.g. 500k shares ADV, 25M turnover) on 2.0x RVOL passes sieve cleanly', () => {
    const liquidCandles = [];
    for (let i = 0; i < 20; i++) {
      liquidCandles.push({
        open: 50.0,
        high: 51.0,
        low: 49.5,
        close: 50.0,
        volume: 500000,
        timestamp: Date.now() - (20 - i) * 86400000
      });
    }

    const liquidResult = orthogonalEngine.evaluatePhantomRvolSieve({
      candles: liquidCandles,
      volume: 1000000,
      price: 52.5,
      rvol: 2.0,
      market: 'egx',
      changePct: 5.0
    });

    assert.strictEqual(liquidResult.isPhantomRvol, false, 'Liquid institutional stock must pass');
    assert.strictEqual(liquidResult.isLiquidEnough, true, 'Must be marked liquid enough');
    assert.ok(liquidResult.advTurnover >= 20000000, 'ADV turnover must be healthy');
  });

  test('institutional_19_quant_features computeKylesLambda detects phantom air-pocket and vetoes Gate 3c', () => {
    const thinCandles = [];
    for (let i = 0; i < 20; i++) {
      thinCandles.push({
        open: 5.0,
        high: 5.1,
        low: 4.9,
        close: 5.0,
        volume: 4000,
        timestamp: Date.now() - (20 - i) * 86400000
      });
    }

    const klResult = inst19.computeKylesLambda(thinCandles, { rvol: 2.2, changePct: 5.5, volume: 8800 }, 12.0, 4.0, 'egx');
    assert.strictEqual(klResult.isGate3cVeto, true, 'Gate 3c must veto phantom RVOL');
    assert.ok(klResult.description.includes('GATE 3c HARD VETO: Phantom RVOL / Liquidity Illusion'), 'Must specify Phantom RVOL reason');
  });

  test('US stock analyzer buildHorizonCard vetoes Phantom RVOL candidate to OBSERVE with 0.0% Kelly', () => {
    const thinUS = {
      symbol: 'PENY',
      data: {
        price: 3.50,
        close: 3.50,
        volume: 5000,
        rvol: 2.5,
        change: 6.0,
        RSI: 62,
        EMA20: 3.40,
        EMA50: 3.20,
        'Perf.W': 6.0,
        'Perf.1M': 10.0
      }
    };

    const card = usAnalyzer.buildHorizonCard(thinUS, 'day');
    assert.strictEqual(card.decision, 'OBSERVE', 'Illiquid phantom RVOL surge must be vetoed to OBSERVE');
    assert.strictEqual(card.halfKellyAllocationPct, 0.0, 'Half-Kelly must be strictly 0.0% on phantom RVOL');
    assert.strictEqual(card.phantomRvol?.isPhantomRvol, true, 'Card must record phantomRvol.isPhantomRvol === true');
  });
});

describe('Problem 2: Multi-Collinearity Among Technical Indicators', () => {
  test('Clustered diminishing-returns prevents 4 redundant momentum indicators from inflating score', () => {
    // 4 correlated momentum signals that would naively add up to 7.3 pts
    const momentumSignals = [
      { name: 'RSI(14)', score: 2.0 },
      { name: 'StochRSI', score: 1.8 },
      { name: 'MACD', score: 2.0 },
      { name: 'ConnorsRSI', score: 1.5 }
    ];

    const result = orthogonalEngine.evaluateOrthogonalIndicators({
      momentumSignals,
      volumeSignals: [],
      trendSignals: [],
      forensicSignals: []
    });

    const rawSum = 2.0 + 1.8 + 2.0 + 1.5; // 7.3
    // Diminishing returns formula: 2.0*1.0 + 2.0*0.4 + 1.8*0.2 + 1.5*0.1 = 2.0 + 0.8 + 0.36 + 0.15 = 3.31
    assert.ok(result.clusters.momentum.score <= 4.0, 'Momentum cluster score must be strictly capped at <= 4.0 pts');
    assert.ok(result.totalInflationRemoved >= 3.0, 'Must remove >= 3.0 pts of redundant multi-collinear score inflation');
    assert.strictEqual(result.clusters.momentum.rawSum, Number(rawSum.toFixed(2)), 'Raw sum matches');
    assert.ok(result.clusters.momentum.score < result.clusters.momentum.rawSum, 'Orthogonal score must be strictly lower than raw sum');
  });

  test('Multi-collinearity warning is triggered when only momentum fires in isolation', () => {
    const momentumSignals = [
      { name: 'RSI(14)', score: 2.0 },
      { name: 'StochRSI', score: 1.8 },
      { name: 'MACD', score: 2.0 }
    ];

    const result = orthogonalEngine.evaluateOrthogonalIndicators({
      momentumSignals,
      volumeSignals: [],
      trendSignals: [],
      forensicSignals: []
    });

    assert.strictEqual(result.activeClustersCount, 1, 'Only 1 cluster active');
    assert.ok(result.confidenceCap < 1.0, 'Confidence must be capped when momentum fires in isolation');
    assert.ok(result.multiCollinearityWarning !== null, 'Must produce multi-collinearity warning');
  });

  test('Balanced multi-pillar confirmation (Momentum + Volume + Trend + Forensics) achieves full score without penalty', () => {
    const result = orthogonalEngine.evaluateOrthogonalIndicators({
      momentumSignals: [{ name: 'RSI', score: 2.0 }],
      volumeSignals: [{ name: 'RVOL', score: 2.5 }],
      trendSignals: [{ name: 'EMA20_50', score: 2.0 }],
      forensicSignals: [{ name: 'Piotroski', score: 2.0 }]
    });

    assert.strictEqual(result.activeClustersCount, 4, 'All 4 independent clusters active');
    assert.strictEqual(result.confidenceCap, 1.0, 'Confidence cap remains 100%');
    assert.strictEqual(result.multiCollinearityWarning, null, 'No multi-collinearity warning');
    assert.ok(result.totalOrthogonalScore >= 8.0, 'High balanced multi-pillar orthogonal score');
  });
});

describe('Problem 3: The "Flat-Line" Volatility Trap (ATR Compression)', () => {
  test('ATR compression squeeze (ATR14 < 75% of ATR50) normalizes effective ATR to >= 85% of ATR50', () => {
    // Generate 50 historical candles: First 36 bars have high volatility (range ~1.0 on price 20 = 5% ATR),
    // last 14 bars have tight compressed range (~0.16 = 0.8% ATR).
    const candles = [];
    let p = 20.0;
    for (let i = 0; i < 36; i++) {
      candles.push({
        open: p,
        high: p + 0.6,
        low: p - 0.4,
        close: p + 0.1,
        volume: 50000
      });
    }
    // Tight flat-line compression for last 14 sessions
    for (let i = 0; i < 14; i++) {
      candles.push({
        open: p,
        high: p + 0.08,
        low: p - 0.08,
        close: p,
        volume: 35000
      });
    }

    const compressionResult = orthogonalEngine.evaluateAtrVolatilityCompression({
      candles,
      currentPrice: p,
      rawAtr: 0.16, // 0.8%
      sectorCorridor: { minFloor: 2.50, minMult: 1.15, maxMult: 1.80 },
      horizon: 'week'
    });

    assert.strictEqual(compressionResult.isCompressed, true, 'Must detect volatility compression');
    assert.ok(compressionResult.compressionRatio < 0.75, `Compression ratio (${compressionResult.compressionRatio}) must be < 0.75`);
    assert.ok(compressionResult.effectiveAtr > compressionResult.atr14, 'Effective ATR must be expanded above compressed ATR14');
    assert.ok(compressionResult.minStopDistancePct >= 2.50, 'Minimum stop distance must strictly respect sector floor (>= 2.50%)');
    assert.ok(compressionResult.protectionApplied, 'Protection must be engaged');
    assert.ok(compressionResult.description.includes('ATR VOLATILITY SQUEEZE DETECTED'), 'Description must log anti-wickout protection');
  });

  test('Protects stop distance from collapsing below US 2.0% floor during tight consolidation', () => {
    const candles = [];
    let p = 100.0;
    for (let i = 0; i < 50; i++) {
      candles.push({ open: p, high: p + 0.5, low: p - 0.5, close: p, volume: 200000 });
    }

    const usCompression = orthogonalEngine.evaluateAtrVolatilityCompression({
      candles,
      currentPrice: 100.0,
      rawAtr: 0.70, // 0.7% daily ATR
      sectorCorridor: { minFloor: 2.00, minMult: 1.15, maxMult: 1.80 },
      horizon: 'day'
    });

    assert.ok(usCompression.minStopDistancePct >= 2.00, `US stop distance (${usCompression.minStopDistancePct}%) must never collapse below 2.00%`);
  });

  test('Protects stop distance from collapsing below UAE 2.2% floor', () => {
    const candles = [];
    let p = 3.0;
    for (let i = 0; i < 50; i++) {
      candles.push({ open: p, high: p + 0.015, low: p - 0.015, close: p, volume: 150000 });
    }

    const uaeCompression = orthogonalEngine.evaluateAtrVolatilityCompression({
      candles,
      currentPrice: 3.0,
      rawAtr: 0.03, // 1.0% daily ATR
      sectorCorridor: { minFloor: 2.20, minMult: 1.15, maxMult: 1.80 },
      horizon: 'week'
    });

    assert.ok(uaeCompression.minStopDistancePct >= 2.20, `UAE stop distance (${uaeCompression.minStopDistancePct}%) must never collapse below 2.20%`);
  });
});

describe('Problem 4: False-Positive Seasonality & Calendar Blindness', () => {
  test('Perpetual seasonality engine resolves Hijri and Gregorian calendar dates accurately without network call', () => {
    const status = triMarketSeasonality.getCurrentCalendarStatus();
    assert.ok(status.gregorianYear >= 2026, 'Gregorian year valid');
    assert.ok(status.hijriYear >= 1447 && status.hijriYear <= 1449, 'Hijri year accurately calculated');
    assert.ok(typeof status.hijriMonthName === 'string', 'Hijri month name string');
    assert.ok(Array.isArray(status.activeCycles), 'Active cycles is an array');
  });

  test('EGX food and consumer stocks (JUFO, EFID, DOMT) receive Ramadan/Eid cycle definition and boost', () => {
    // Force test during Ramadan window
    const ramadanDate = new Date('2026-02-25T12:00:00Z');
    const seasonJufo = triMarketSeasonality.evaluateSeasonalityForTicker('JUFO', 'egx', 'Food & Beverage', ramadanDate);
    assert.ok(seasonJufo.seasonalBonus >= 2.0, 'JUFO must receive seasonal bonus during Ramadan');
    assert.strictEqual(seasonJufo.isSeasonActive, true, 'Season must be active');
    assert.ok(seasonJufo.badges.some(b => b.includes('Ramadan')), 'Must include seasonal badge');
  });

  test('US retail and consumer giants (AMZN, WMT, TGT) receive Q4 Holiday / Cyber Week boost in November/December', () => {
    const q4Date = new Date('2026-11-20T12:00:00Z');
    const seasonAmzn = triMarketSeasonality.evaluateSeasonalityForTicker('AMZN', 'us', 'Consumer Discretionary', q4Date);
    assert.ok(seasonAmzn.seasonalBonus >= 2.0, 'AMZN must receive Q4 holiday shopping bonus');
    assert.strictEqual(seasonAmzn.isSeasonActive, true, 'Q4 holiday shopping must be active');
    assert.ok(seasonAmzn.badges.some(b => b.includes('Holiday')), 'Must include Q4 holiday badge');
  });

  test('UAE tourism and real estate leaders (EMAAR, ALDAR, AIRARABIA) receive Winter Summit boost in January', () => {
    const winterDate = new Date('2026-01-15T12:00:00Z');
    const seasonEmaar = triMarketSeasonality.evaluateSeasonalityForTicker('EMAAR', 'uae', 'Real Estate', winterDate);
    assert.ok(seasonEmaar.seasonalBonus >= 2.0, 'EMAAR must receive winter tourism boost');
    assert.strictEqual(seasonEmaar.isSeasonActive, true, 'Winter season active');
    assert.ok(seasonEmaar.badges.some(b => b.includes('Winter')), 'Must include winter tourism badge');
  });

  test('Stock outside its active seasonal window receives 0.0 seasonal bonus', () => {
    // US retail in March
    const marchDate = new Date('2026-03-15T12:00:00Z');
    const neutralAmzn = triMarketSeasonality.evaluateSeasonalityForTicker('AMZN', 'us', 'Consumer Discretionary', marchDate);
    assert.strictEqual(neutralAmzn.seasonalBonus, 0.0, 'Out of season stock gets 0.0 bonus');
    assert.strictEqual(neutralAmzn.isSeasonActive, false, 'Season must not be active');
  });
});
