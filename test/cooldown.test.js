'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const risk = require('../risk_engine');

test('Risk Engine: 5-Session Stop-Loss Cooldown Blacklist', () => {
  // Reset daily state to baseline
  risk.resetDailyRiskState();
  const initialState = risk.loadRiskState();
  initialState.consecutiveLosses = 0;
  initialState.dailyRealizedR = 0;
  initialState.killSwitchEngaged = false;
  initialState.cooldowns = {};
  risk.saveRiskState(initialState);

  // Record a stop-out loss for symbol 'ORAS'
  risk.recordTradeResult({
    symbol: 'ORAS',
    pnlR: -0.5,
    pnlEgp: -500,
    isWin: false,
  });

  const audit = risk.auditPortfolioRisk({
    symbol: 'ORAS',
    startingEquity: 100000,
    currentEquity: 99500,
  });

  assert.equal(audit.isBlocked, true, 'Stopped out symbol must be blocked during 5-session cooldown');
  assert.ok(audit.reason.includes('cooldown') || audit.reason.includes('Blacklisted'), 'Reason must mention cooldown');

  // Verify non-blacklisted symbol passes
  const auditClean = risk.auditPortfolioRisk({
    symbol: 'COMI',
    startingEquity: 100000,
    currentEquity: 98500,
  });
  assert.equal(auditClean.isBlocked, false, 'Clean symbol must pass risk audit');
});
