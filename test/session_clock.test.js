'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

function evaluateCairoExecutionWindow(hour, minute) {
  // Banned: 10:00 - 10:15 AM (Retail FOMO & Block Dump)
  if (hour === 10 && minute < 15) {
    return { allowed: false, reason: 'BANNED_OPENING_SURGE' };
  }
  // Banned: 12:30 - 01:30 PM (Forced Margin Liquidation Cascade بيع جبري)
  if ((hour === 12 && minute >= 30) || (hour === 13 && minute <= 30)) {
    return { allowed: false, reason: 'BANNED_MARGIN_CASCADE' };
  }
  // Allowed: 10:15 - 12:00 PM and 01:31 - 02:15 PM
  if ((hour === 10 && minute >= 15) || (hour === 11) || (hour === 12 && minute < 30) || (hour === 13 && minute > 30) || (hour === 14 && minute <= 15)) {
    return { allowed: true, reason: 'LIQUID_EXECUTION_WINDOW' };
  }
  return { allowed: false, reason: 'MARKET_CLOSED' };
}

test('EGX Session Clock: Cairo Execution Window Enforcement', () => {
  // 1. 10:05 AM -> Must be banned
  const r1005 = evaluateCairoExecutionWindow(10, 5);
  assert.equal(r1005.allowed, false);
  assert.equal(r1005.reason, 'BANNED_OPENING_SURGE');

  // 2. 10:30 AM -> Allowed primary execution window
  const r1030 = evaluateCairoExecutionWindow(10, 30);
  assert.equal(r1030.allowed, true);
  assert.equal(r1030.reason, 'LIQUID_EXECUTION_WINDOW');

  // 3. 12:45 PM -> Must be banned (margin cascade)
  const r1245 = evaluateCairoExecutionWindow(12, 45);
  assert.equal(r1245.allowed, false);
  assert.equal(r1245.reason, 'BANNED_MARGIN_CASCADE');

  // 4. 01:15 PM -> Must be banned (margin cascade)
  const r1315 = evaluateCairoExecutionWindow(13, 15);
  assert.equal(r1315.allowed, false);
  assert.equal(r1315.reason, 'BANNED_MARGIN_CASCADE');

  // 5. 01:45 PM -> Allowed secondary afternoon window
  const r1345 = evaluateCairoExecutionWindow(13, 45);
  assert.equal(r1345.allowed, true);
  assert.equal(r1345.reason, 'LIQUID_EXECUTION_WINDOW');
});
