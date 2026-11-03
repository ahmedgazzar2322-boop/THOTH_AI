'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const validator = require('../validation_engine');

test('Validation Engine: Gap-Down Slippage & 1.3% Friction Deduction', () => {
  // Scenario 1: Price opens below stop loss (gap down)
  // Entry: 100.0, Stop: 96.0, Target: 115.0
  // Next bar opens at 92.0 (gap below 96.0 stop)
  const gapDownBars = [
    { open: 98.0, high: 101.0, low: 97.5, close: 99.0 }, // Bar 0: filled entry at 100.0 (low reached 97.5)
    { open: 92.0, high: 93.0, low: 90.0, close: 91.0 },   // Bar 1: gapped down to 92.0
  ];

  const outcomeGap = validator.simulateTradeExecution({
    symbol: 'COMI',
    entryPrice: 100.0,
    targetPrice: 115.0,
    stopLossPrice: 96.0,
    futureCandles: gapDownBars,
    frictionPct: 1.3,
  });

  assert.equal(outcomeGap.status, 'COMPLETED');
  assert.equal(outcomeGap.exitPrice, 92.0, 'Gap down must fill at OPEN (92.0 EGP), not theoretical stop (96.0 EGP)');
  assert.equal(outcomeGap.exitReason, 'STOP_LOSS_GAP');
  assert.equal(outcomeGap.grossReturnPct, -8.0, 'Gross return is -8.0%');
  assert.equal(outcomeGap.netReturnPct, -9.3, 'Net return must deduct 1.3% friction (-8.0% - 1.3% = -9.3%)');
  assert.equal(outcomeGap.isWin, false);

  // Scenario 2: Target profit hit
  const targetHitBars = [
    { open: 99.0, high: 101.0, low: 98.0, close: 100.0 }, // Bar 0: filled entry
    { open: 101.0, high: 116.0, low: 100.5, close: 115.5 }, // Bar 1: high reached 116 (target 115)
  ];

  const outcomeTarget = validator.simulateTradeExecution({
    symbol: 'COMI',
    entryPrice: 100.0,
    targetPrice: 115.0,
    stopLossPrice: 96.0,
    futureCandles: targetHitBars,
    frictionPct: 1.3,
  });

  assert.equal(outcomeTarget.status, 'COMPLETED');
  assert.equal(outcomeTarget.exitPrice, 115.0);
  assert.equal(outcomeTarget.exitReason, 'TARGET_HIT');
  assert.equal(outcomeTarget.grossReturnPct, 15.0);
  assert.equal(outcomeTarget.netReturnPct, 13.7, 'Net return must be 15.0% - 1.3% = 13.7%');
  assert.equal(outcomeTarget.isWin, true);
});
