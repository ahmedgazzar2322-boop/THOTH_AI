'use strict';

process.env.NO_WHATSAPP = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');

const survivalShield = require('../survival_shield_engine');

test('Survival Shield Trap 6: Downside Correlation rho- differentiates panic from devaluation rallies', () => {
  // Test case 1: Real systemic panic (negative day correlation = 0.92, breadth = 20%, EGX30 < EMA20)
  const panic = survivalShield.evaluateDownsideCorrelation({
    pairwiseCorrMatrix: 0.90,
    downsideCorrNegativeDays: 0.92,
    egx30Price: 28000,
    egx30Ema20: 29800,
    marketBreadth: 0.20
  });
  assert.equal(panic.action, 'SYSTEMIC_LIQUIDITY_PANIC_DEFENSE');
  assert.equal(panic.isLiquidityPanic, true);
  assert.equal(panic.maxEquityExposurePct, 25.0);
  assert.equal(panic.recommendCashTBillSweep, true);

  // Test case 2: Inflationary devaluation hyper-rally (overall correlation = 0.88, breadth = 78%, EGX30 > EMA20)
  const devalRally = survivalShield.evaluateDownsideCorrelation({
    pairwiseCorrMatrix: 0.88,
    downsideCorrNegativeDays: 0.45,
    egx30Price: 32500,
    egx30Ema20: 30000,
    marketBreadth: 0.78
  });
  assert.equal(devalRally.action, 'INFLATIONARY_DEVALUATION_HYPER_RALLY');
  assert.equal(devalRally.isInflationaryHyperRally, true);
  assert.equal(devalRally.maxEquityExposurePct, 100.0);
  assert.equal(devalRally.recommendCashTBillSweep, false);
});

test('Survival Shield Trap 7: Delisted historical archive vault loads 42 companies and enforces purged CV', () => {
  const archive = survivalShield.loadDelistedArchive();
  assert.ok(Array.isArray(archive.delistedCompanies));
  assert.equal(archive.delistedCompanies.length, 42);
  assert.equal(archive.totalEntities, 42);

  const integrity = survivalShield.verifySurvivorshipIntegrity('SMC_ACCUMULATION');
  assert.equal(integrity.purgedCrossValidationEnforced, true);
  assert.equal(integrity.embargoHoldingPeriodDays, 15);
  assert.equal(integrity.delistedCountTracked, 42);
});

test('Survival Shield Trap 8: Latent uncensored returns & emergency stop trigger 2.5% above daily collar', () => {
  // Stock trading at 50 EGP with a 10% collar (collar price = 45 EGP)
  const lockupCheck = survivalShield.evaluateCircuitBreakerLockupRisk({
    currentPrice: 50.0,
    limitDownCollarPrice: 45.0,
    dailyCollarPct: 10.0,
    bidDepthTotal: 30000,
    askDepthTotal: 1200000
  });

  // Emergency stop is exactly 45.0 * 1.025 = 46.125 -> 46.13 EGP
  assert.equal(lockupCheck.emergencyExitBufferPrice, 46.13);
  assert.ok(lockupCheck.depthRatio < 0.10);
});

test('Survival Shield Trap 9: Tri-Partite Solvency Matrix correctly branches Banks, Exporters, and Industrials', () => {
  // Case A: Commercial Bank
  const bank = survivalShield.evaluateTriPartiteSolvency({
    symbol: 'ADIB',
    entityType: 'BANK',
    carRatio: 17.2,
    nplRatio: 2.1
  });
  assert.equal(bank.solvencyPassed, true);
  assert.equal(bank.solvencyClass, 'CASE_A_CAMELS_BANK');

  // Case B: Cash-Rich Net Exporter (Interest Income >= Gross Interest Expense)
  const exporter = survivalShield.evaluateTriPartiteSolvency({
    symbol: 'MFPC',
    entityType: 'EXPORTER',
    grossInterestExpenseEgp: 20000000,
    interestIncomeEgp: 65000000,
    cashEquivalentsEgp: 120000000,
    shortTermDebtEgp: 40000000
  });
  assert.equal(exporter.solvencyPassed, true);
  assert.equal(exporter.solvencyClass, 'CASE_B_NET_CASH_EXPORTER');

  // Case C: Levered Industrial with clean Gross ICR >= 2.50x
  const industrialPass = survivalShield.evaluateTriPartiteSolvency({
    symbol: 'SWDY',
    entityType: 'INDUSTRIAL',
    ebitEgp: 250000000,
    grossInterestExpenseEgp: 60000000, // Gross ICR = 4.16x
    floatingDebtPct: 22.0
  });
  assert.equal(industrialPass.solvencyPassed, true);
  assert.equal(industrialPass.solvencyClass, 'CASE_C_GROSS_ICR_INDUSTRIAL');

  // Case C Failure: Levered Industrial with broken Gross ICR < 1.80x
  const industrialFail = survivalShield.evaluateTriPartiteSolvency({
    symbol: 'HIGH_DEBT_CO',
    entityType: 'INDUSTRIAL',
    ebitEgp: 40000000,
    grossInterestExpenseEgp: 30000000, // Gross ICR = 1.33x
    floatingDebtPct: 45.0
  });
  assert.equal(industrialFail.solvencyPassed, false);
  assert.ok(industrialFail.veto !== null);
  assert.match(industrialFail.veto, /SOLVENCY_HARD_VETO/);
});

test('Survival Shield Trap 10: Fractional Quarter-Kelly sizing throttles gracefully with drawdown', () => {
  // Step 1: 0% Drawdown
  const k0 = survivalShield.calculateQuarterKellySizing({ accountEquityEgp: 500000, currentDrawdownPct: 0.0 });
  assert.equal(k0.drawdownScalar, 1.0);
  assert.equal(k0.isMasterFreeze, false);

  // Step 2: 6% Drawdown (Moderate throttle = 0.50x)
  const k6 = survivalShield.calculateQuarterKellySizing({ accountEquityEgp: 500000, currentDrawdownPct: 6.0 });
  assert.equal(k6.drawdownScalar, 0.50);

  // Step 3: 9% Drawdown (Severe throttle = 0.25x)
  const k9 = survivalShield.calculateQuarterKellySizing({ accountEquityEgp: 500000, currentDrawdownPct: 9.0 });
  assert.equal(k9.drawdownScalar, 0.25);

  // Step 4: 13% Drawdown (Master Trading Freeze = 0.0x)
  const k13 = survivalShield.calculateQuarterKellySizing({ accountEquityEgp: 500000, currentDrawdownPct: 13.0 });
  assert.equal(k13.drawdownScalar, 0.0);
  assert.equal(k13.isMasterFreeze, true);
});

test('Survival Shield Trap 11: Immutable Horizon Passport issues drift-locked passports and enforces MOC exits', () => {
  const passport = survivalShield.createHorizonPassport({
    symbol: 'COMI',
    horizonCode: 'SWING_MULTI_WEEK',
    entryPrice: 95.0,
    targetPrice: 110.0,
    stopPrice: 90.0,
    maxHoldSessions: 15
  });

  assert.equal(passport.symbol, 'COMI');
  assert.equal(passport.is1DIntraday, false);
  assert.equal(passport.driftLock, true);
  assert.equal(passport.maxHoldSessions, 15);

  // Position within horizon (3 sessions elapsed)
  const checkActive = survivalShield.evaluateHorizonExpiry(passport, 3);
  assert.equal(checkActive.shouldLiquidate, false);
  assert.equal(checkActive.remainingSessions, 12);

  // Position expired (16 sessions elapsed)
  const checkExpired = survivalShield.evaluateHorizonExpiry(passport, 16);
  assert.equal(checkExpired.shouldLiquidate, true);
  assert.equal(checkExpired.orderType, 'STRUCTURAL_EXPIRY_EXIT');
});
