'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const egxMicro = require('../egx_microstructure');

test('EGX Microstructure: Discrete Legal Tick Quantization', () => {
  // 1. Bracket 1: Price < 2.00 EGP -> Tick = 0.001 EGP
  assert.equal(egxMicro.getLegalTick(1.4567), 0.001);
  assert.equal(egxMicro.roundToTick(1.4567), 1.457);
  assert.equal(egxMicro.roundToTick(0.8523), 0.852);

  // 2. Bracket 2: Price between 2.00 and 100.00 EGP -> Tick = 0.01 EGP
  assert.equal(egxMicro.getLegalTick(85.456), 0.01);
  assert.equal(egxMicro.roundToTick(85.456), 85.46);
  assert.equal(egxMicro.roundToTick(2.004), 2.00);
  assert.equal(egxMicro.roundToTick(99.994), 99.99);

  // 3. Bracket 3: Price > 100.00 EGP -> Tick = 0.05 EGP (EGX discrete tick schedule)
  assert.equal(egxMicro.getLegalTick(220.45), 0.05);
  assert.equal(egxMicro.roundToTick(220.45), 220.45);
  assert.equal(egxMicro.roundToTick(150.02), 150.00);
  assert.equal(egxMicro.roundToTick(150.04), 150.05);
});
