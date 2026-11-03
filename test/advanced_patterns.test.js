'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  calculateAtr,
  calculateExtremeAvwap,
  detectWedgePattern,
  detectMSnRFailures,
  detectWolfeWaves,
  detectDisplacementFVGAndOB,
  detectPremiumDiscountZones,
  analyzeAdvancedPriceAction,
} = require('../technical_advanced_patterns');

test('Wedge Pattern: detects Falling Wedge with TP1/TP2/TP3 ladder and AVWAP', () => {
  // Synthesize a Falling Wedge:
  // Points:
  // P1: Low at bar 0 (price 10.0)
  // P2: High at bar 5 (price 13.0)
  // P3: High at bar 10 (price 12.0) [Upper slope: (12-13)/(10-5) = -0.20]
  // P4: Low at bar 15 (price 9.5)   [Lower slope: (9.5-10)/(15-0) = -0.033]
  // Upper slope (-0.20) < Lower slope (-0.033), both < 0 -> Converging Falling Wedge!
  const candles = [];
  for (let i = 0; i <= 20; i++) {
    let high = 11.0;
    let low = 9.0;
    let close = 10.0;
    let open = 10.0;

    if (i === 0) { high = 10.5; low = 10.0; close = 10.2; }
    else if (i === 5) { high = 13.0; low = 12.0; close = 12.8; }
    else if (i === 10) { high = 12.0; low = 11.2; close = 11.5; }
    else if (i === 15) { high = 10.2; low = 9.5; close = 9.8; }
    else if (i === 20) { high = 11.8; low = 11.0; close = 11.5; open = 11.1; } // Bullish breakout

    candles.push({ high, low, close, open, volume: 50000 });
  }

  const manualIndices = [0, 5, 10, 15];
  const res = detectWedgePattern(candles, manualIndices);

  assert.equal(res.detected, true, 'Falling wedge should be detected');
  assert.equal(res.pattern, 'FALLING_WEDGE', 'Pattern must be FALLING_WEDGE');
  assert.equal(res.bias, 'BULLISH', 'Falling wedge has bullish bias');

  // Height H = |P2 - P1| = |13.0 - 10.0| = 3.0
  assert.equal(res.targetLadder.heightH, 3.0, 'Height H must be 3.0');
  // TP1 = entry + 0.33 * 3.0 = entry + 0.99
  assert.ok(res.targetLadder.tp1 > res.entry, 'TP1 must be above entry');
  assert.ok(res.targetLadder.tp2 > res.targetLadder.tp1, 'TP2 must be above TP1');
  assert.ok(res.targetLadder.tp3 > res.targetLadder.tp2, 'TP3 must be above TP2');

  // Extreme AVWAP from Point 4 Low
  assert.ok(res.avwap > 0, 'AVWAP must be calculated');
});

test('MSnR Engine: tracks staircase and detects DBO V Failed (Resistance flipped to Support)', () => {
  // Build a series that creates a V staircase:
  // Candle 1: Red (close < open)
  // Candle 2: Green (close > open) -> triggers vNew
  // Then break below v1 to confirm v2
  // Later green bar closes above v2 -> triggers DBO V Failed
  const candles = [
    { open: 10.0, close: 10.0, high: 10.1, low: 9.9 },
    { open: 10.0, close: 10.0, high: 10.1, low: 9.9 },
    { open: 12.0, close: 10.5, high: 12.1, low: 10.4 }, // Red
    { open: 10.5, close: 11.2, high: 11.3, low: 10.4 }, // Green -> vNew (lvlPx = 10.5)
    { open: 11.2, close: 11.0, high: 11.3, low: 10.9 }, // Red
    { open: 11.0, close: 11.8, high: 11.9, low: 10.9 }, // Green -> vNew with lvlPx = 11.0 > 10.5 (vWait = true)
    { open: 11.8, close: 10.2, high: 11.8, low: 10.1 }, // Close < v1 (10.5) -> Confirms V2 at 11.0!
    { open: 10.2, close: 11.5, high: 11.6, low: 10.2 }, // Close > 11.0 (Green) -> DBO V Failed (Resistance flipped to Support!)
  ];

  const res = detectMSnRFailures(candles);
  assert.equal(res.detected, true, 'MSnR levels should be detected');
  assert.equal(res.recentSignalVF, true, 'DBO V Failed signal should be triggered');
  assert.ok(res.nearestSupport > 0, 'Nearest support should be established from DBO V Failed level');
});

test('Wolfe Waves Engine: detects 5-point bullish Wolfe Wave with EPA target', () => {
  // Synthesize 5 swing pivots:
  // P1: Low (index 2, px 10.0)
  // P2: High (index 5, px 14.0)
  // P3: Low (index 8, px 8.5 < 10.0)
  // P4: High (index 11, px 11.5, inside P1-P2 [10..14])
  // P5: Low (index 14, px 7.5, false breakdown below 1-3 line)
  const candles = [];
  for (let i = 0; i <= 25; i++) {
    candles.push({ high: 11.0, low: 10.5, close: 10.8, open: 10.7, volume: 10000 });
  }
  // P1 Low at 2
  candles[2] = { high: 10.2, low: 10.0, close: 10.1, open: 10.1, volume: 10000 };
  candles[0] = { high: 12.0, low: 11.0, close: 11.5, open: 11.5, volume: 10000 };
  candles[1] = { high: 12.0, low: 11.0, close: 11.5, open: 11.5, volume: 10000 };
  candles[3] = { high: 12.0, low: 11.0, close: 11.5, open: 11.5, volume: 10000 };
  candles[4] = { high: 12.5, low: 11.5, close: 12.0, open: 12.0, volume: 10000 };

  // P2 High at 6
  candles[6] = { high: 14.5, low: 13.5, close: 14.2, open: 14.0, volume: 10000 };
  candles[5] = { high: 13.0, low: 12.0, close: 12.5, open: 12.5, volume: 10000 };
  candles[7] = { high: 13.0, low: 12.0, close: 12.5, open: 12.5, volume: 10000 };

  // P3 Low at 10
  candles[10] = { high: 9.0, low: 8.5, close: 8.8, open: 8.8, volume: 10000 };
  candles[8] = { high: 11.0, low: 10.0, close: 10.5, open: 10.5, volume: 10000 };
  candles[9] = { high: 11.0, low: 10.0, close: 10.5, open: 10.5, volume: 10000 };
  candles[11] = { high: 11.0, low: 10.0, close: 10.5, open: 10.5, volume: 10000 };

  // P4 High at 14
  candles[14] = { high: 12.2, low: 11.5, close: 12.0, open: 11.8, volume: 10000 };
  candles[12] = { high: 10.5, low: 9.5, close: 10.0, open: 10.0, volume: 10000 };
  candles[13] = { high: 10.5, low: 9.5, close: 10.0, open: 10.0, volume: 10000 };
  candles[15] = { high: 10.5, low: 9.5, close: 10.0, open: 10.0, volume: 10000 };

  // P5 Low at 18
  candles[18] = { high: 7.8, low: 7.0, close: 7.5, open: 7.4, volume: 10000 };
  candles[16] = { high: 9.0, low: 8.2, close: 8.5, open: 8.5, volume: 10000 };
  candles[17] = { high: 9.0, low: 8.2, close: 8.5, open: 8.5, volume: 10000 };
  candles[19] = { high: 9.0, low: 8.2, close: 8.5, open: 8.5, volume: 10000 };

  // Subsequent bars establishing reclamation
  for (let i = 20; i <= 25; i++) {
    candles[i] = { high: 10.0, low: 9.0, close: 9.5, open: 9.2, volume: 10000 };
  }

  const res = detectWolfeWaves(candles, 2, 2);
  assert.equal(res.detected, true, 'Bullish Wolfe Wave should be detected');
  assert.equal(res.pattern, 'BULLISH_WOLFE_WAVE', 'Pattern must be BULLISH_WOLFE_WAVE');
  assert.ok(res.epaTarget > res.entry, 'EPA target ray must be above entry price');
  assert.ok(res.rewardRiskRatio > 1.5, 'Reward to risk ratio must exceed 1.5');
});

test('Displacement FVG & OB: filters noise and detects institutional displacement', () => {
  const candles = [];
  // Baseline candles with ATR ~ 0.5
  for (let i = 0; i < 15; i++) {
    candles.push({ high: 10.5, low: 10.0, open: 10.1, close: 10.3, volume: 10000 });
  }
  // Candle [15]: Red setup bar (c2)
  candles.push({ high: 10.4, low: 9.8, open: 10.2, close: 9.9, volume: 12000 });
  // Candle [16]: Massive displacement green bar with range = 13.0 - 9.9 = 3.1 (> 1.5x ATR)
  candles.push({ high: 13.0, low: 9.9, open: 10.0, close: 12.8, volume: 80000 });
  // Candle [17]: High bar leaving FVG (low = 11.5 > c2.high = 10.4)
  candles.push({ high: 13.5, low: 11.5, open: 12.8, close: 13.2, volume: 50000 });

  const res = detectDisplacementFVGAndOB(candles, 1.5);
  assert.equal(res.detected, true, 'Displacement FVG should be detected');
  assert.ok(res.displacementFVGs >= 1, 'At least 1 displacement FVG must pass 1.5x ATR threshold');
  assert.ok(res.bullishOrderBlocksCount >= 1, 'Bullish Order Block must be formed prior to displacement');
});

test('Dynamic Premium/Discount: enforces Gate 11 Veto in Deep Premium (>75%)', () => {
  const candles = [];
  // Swing low 10.0, swing high 20.0 (Range = 10.0, Equilibrium = 15.0)
  for (let i = 0; i < 20; i++) {
    candles.push({ high: 15.0, low: 10.0, close: 12.0, open: 11.0 });
  }
  candles.push({ high: 20.0, low: 18.0, close: 19.5, open: 18.2 }); // Price 19.5 is 95% of range!

  const resDeepPremium = detectPremiumDiscountZones(candles, 20);
  assert.equal(resDeepPremium.zone, 'DEEP_PREMIUM', 'Price near range high must be DEEP_PREMIUM');
  assert.equal(resDeepPremium.gate11Pass, false, 'Gate 11 must VETO in Deep Premium');
  assert.ok(resDeepPremium.scoreBonus < 0, 'Score bonus must be negative in Deep Premium');

  // Test Deep Discount: Price 11.0 is 10% of range (Deep Discount)
  candles[candles.length - 1] = { high: 12.0, low: 10.5, close: 11.0, open: 11.5 };
  const resDeepDiscount = detectPremiumDiscountZones(candles, 20);
  assert.equal(resDeepDiscount.zone, 'DEEP_DISCOUNT', 'Price near range low must be DEEP_DISCOUNT');
  assert.equal(resDeepDiscount.gate11Pass, true, 'Gate 11 must PASS in Deep Discount');
  assert.ok(resDeepDiscount.scoreBonus > 0, 'Score bonus must be positive in Deep Discount');
});

test('Unified Price Action Analyzer: provides composite score bonus and tags', () => {
  const candles = [];
  for (let i = 0; i < 30; i++) {
    candles.push({ high: 10.5 + i * 0.1, low: 9.8 + i * 0.1, close: 10.2 + i * 0.1, open: 10.0 + i * 0.1, volume: 20000 });
  }

  const analysis = analyzeAdvancedPriceAction({ candles, price: 12.5 });
  assert.equal(analysis.available, true, 'Unified analysis must be available');
  assert.ok(Array.isArray(analysis.confluenceTags), 'Must provide confluence tags array');
  assert.ok(typeof analysis.scoreBonus === 'number', 'Score bonus must be numeric');
});

test('Confluence Integration: Gate 11 verifies dealing range on ANY stock (COMI, SWDY, etc)', () => {
  const confluence = require('../confluence');
  const candles = [];
  for (let i = 0; i < 25; i++) {
    candles.push({ high: 105.0, low: 95.0, close: 100.0, open: 98.0, volume: 500000 });
  }
  // Low in discount territory
  candles.push({ high: 101.0, low: 96.0, close: 97.5, open: 99.0, volume: 600000 });

  const result = confluence.evaluate({
    symbol: 'COMI',
    candles,
    quote: { price: 97.5, bid: 97.4, ask: 97.6 },
    row: { price: 97.5, volume: 2000000, rvol: 1.5 },
  });

  const gate11 = result.gates.find((g) => g.id === 'dealing_range_discount');
  assert.ok(gate11, 'Gate 11 dealing_range_discount must be present');
  assert.equal(gate11.pass, true, 'Gate 11 should pass for accumulation in discount range');
  assert.ok(result.priceAction, 'priceAction data must be attached to result');
});

test('Chart Generator Integration: successfully builds chart configuration with price action overlays', async () => {
  const chartGen = require('../chart_generator');
  const candles = [];
  for (let i = 0; i < 20; i++) {
    candles.push({ high: 12.0, low: 10.0, close: 11.0, open: 10.5, volume: 150000 });
  }
  
  const chartResult = await chartGen.generateTechnicalChart({
    symbol: 'AMOC',
    price: 11.0,
    targetPrice: 12.5,
    stopLossPrice: 10.4,
    candles,
  });

  assert.equal(chartResult.ok, true, 'generateTechnicalChart should return ok: true');
  assert.ok(chartResult.fileName.includes('AMOC'), 'File name must include symbol');
});

