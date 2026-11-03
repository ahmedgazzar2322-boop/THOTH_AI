'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const confluence = require('../confluence');

test('Confluence Gate 3a: Relative Volume (RVOL) Threshold Enforcement', () => {
  // Gate 3a requires RVOL >= 1.30x for 1W/2W swings, and >= 1.50x for 1-Day momentum setups
  const passCtx = {
    symbol: 'COMI',
    row: { rvol: 1.45, turnover: 5000000 },
    quant: { indicators: { macd: { histogram: 0.1 }, rsi: { value: 55 } } },
    quote: { price: 85.0 },
    horizonInfo: { horizon: '1W_SWING' },
  };

  const failCtx = {
    symbol: 'COMI',
    row: { rvol: 0.95, turnover: 5000000 },
    quant: { indicators: { macd: { histogram: 0.1 }, rsi: { value: 55 } } },
    quote: { price: 85.0 },
    horizonInfo: { horizon: '1W_SWING' },
  };

  const gateResultPass = confluence.gate(passCtx);
  const gateResultFail = confluence.gate(failCtx);

  assert.equal(gateResultPass.gatesById['rvol_accumulation'].pass, true, 'RVOL of 1.45x must pass Gate 3a for 1W swing');
  assert.equal(gateResultFail.gatesById['rvol_accumulation'].pass, false, 'RVOL of 0.95x must fail Gate 3a (insufficient institutional volume)');
});
