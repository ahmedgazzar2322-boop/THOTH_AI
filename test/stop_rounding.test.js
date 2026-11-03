'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const egxMicro = require('../egx_microstructure');

test('EGX Microstructure: Asymmetric Stop and Target Tick Rounding', () => {
  // Selling Stop-Loss: MUST floor DOWN (away from market price) so stop is not prematurely hit
  const unroundedStop = 83.358;
  const roundedSellStop = egxMicro.roundStopToTick(unroundedStop, 'SELL');
  assert.equal(roundedSellStop, 83.35, 'Sell stop at 83.358 must round down to 83.35, not up to 83.36');

  // Selling Target: MUST floor DOWN (conservative limit execution)
  const unroundedTarget = 95.829;
  const roundedSellTarget = egxMicro.roundTargetToTick(unroundedTarget, 'SELL');
  assert.equal(roundedSellTarget, 95.82, 'Sell target at 95.829 must round down to 95.82');

  // Small-cap tick (< 2.00 EGP): 0.001 tick
  const smallCapStop = 1.4568;
  const roundedSmallStop = egxMicro.roundStopToTick(smallCapStop, 'SELL');
  assert.equal(roundedSmallStop, 1.456, 'Small cap stop at 1.4568 must round down to 1.456');

  // Large-cap tick (> 100.00 EGP): 0.05 tick
  const largeCapStop = 215.88;
  const roundedLargeStop = egxMicro.roundStopToTick(largeCapStop, 'SELL');
  assert.equal(roundedLargeStop, 215.85, 'Large cap stop at 215.88 must round down to 215.85');
});
