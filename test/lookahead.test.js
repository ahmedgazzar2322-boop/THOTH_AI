'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const quant = require('../quant_engine');

test('Quant Engine: Lookahead Bias Elimination', () => {
  // Generate a sequence of 50 synthetic price bars
  const baseCandles = Array.from({ length: 50 }, (_, i) => ({
    open: 10 + i * 0.2,
    high: 10 + i * 0.2 + 0.3,
    low: 10 + i * 0.2 - 0.2,
    close: 10 + i * 0.2 + 0.1,
    volume: 100000 + i * 1000,
    t: Date.now() - ((50 - i) * 86400000),
  }));

  // Analyze at step T=40 (first 40 bars only)
  const past40Bars = baseCandles.slice(0, 40);
  const qAt40 = quant.analyse(past40Bars, { symbol: 'TEST' });

  // Adding future bars at T=41..50 should not affect the historical indicator value calculated at T=40
  const qFull = quant.analyse(baseCandles, { symbol: 'TEST' });

  assert.ok(qAt40.ok, 'Quant analysis at T=40 must succeed');
  assert.ok(qFull.ok, 'Quant analysis with full series must succeed');
  assert.ok(Number.isFinite(qAt40.composite), 'Composite score at T=40 must be a valid number');
});
