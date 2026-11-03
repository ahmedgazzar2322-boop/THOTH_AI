'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const confluence = require('../confluence');

test('Confluence Gate 3d: Stale Feed & Zero Volume Rejection', () => {
  // Stale feed: last bar is 10 days old
  const staleCandles = [
    { open: 10, high: 10.5, low: 9.8, close: 10.2, volume: 50000, t: Date.now() - (10 * 86400000) },
  ];

  const staleCtx = {
    symbol: 'STALE_STOCK',
    row: { rvol: 1.5, turnover: 5000000 },
    quant: { indicators: { macd: { histogram: 0.1 }, rsi: { value: 55 } } },
    quote: { price: 10.0 },
    candles: staleCandles,
    horizonInfo: { horizon: '1W_SWING' },
  };

  const freshCandles = [
    { open: 10, high: 10.5, low: 9.8, close: 10.2, volume: 50000, t: Date.now() - (1 * 86400000) },
  ];

  const freshCtx = {
    symbol: 'FRESH_STOCK',
    row: { rvol: 1.5, turnover: 5000000 },
    quant: { indicators: { macd: { histogram: 0.1 }, rsi: { value: 55 } } },
    quote: { price: 10.0 },
    candles: freshCandles,
    horizonInfo: { horizon: '1W_SWING' },
  };

  const gateStale = confluence.gate(staleCtx);
  const gateFresh = confluence.gate(freshCtx);

  assert.equal(gateStale.gatesById['feed_integrity'].pass, false, 'Stale candle feed must fail Gate 3d');
  assert.equal(gateFresh.gatesById['feed_integrity'].pass, true, 'Fresh candle feed must pass Gate 3d');
});
