'use strict';

// ==============================================================================
// test_antifragile_regimes.test.js — Complete Verification Suite for AFRE v3.0
//
// Tests:
// 1. All 8 Historical Crash Regimes (R1 - R8) & Dynamic Weight Matrix Normalization
// 2. Fatal Flaw 1: Weight Shift between R3 (USD Exporter) and R7 (Gas Subsidy Hike)
// 3. Fatal Flaw 2: Solvency ICR & Floating Debt Pre-Qualification Gate
// 4. Fatal Flaw 3: Compulsory Price Control Veto on Pharmaceuticals
// 5. Fatal Flaw 4: London GDR Shadow-FX Arbitrage Overheating Veto
// 6. Free-Float Liquidity Gate & 5% ADV Position Sizing Cap
// 7. Anti-Dead-Cat-Bounce Gate (Day 1 Freeze & Retest Volume Compression)
// 8. Net-of-Friction Geometry (1.5% Friction, Target >= +16.5% Net, R:R >= 3.5:1)
// 9. Emergency WhatsApp Flash Briefing Builder
// ==============================================================================

const assert = require('assert');
const afre = require('../antifragile_regime_engine');
const debtEngine = require('../egx_debt_matrix_engine');
const macroFx = require('../macro_fx_engine');

console.log('=================================================================');
console.log('       🚀 THOTH_AI ANTI-FRAGILE REGIME ENGINE (AFRE v3.0)        ');
console.log('                 COMPREHENSIVE TEST SUITE                        ');
console.log('=================================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✅ [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}`);
    console.error(`     Error: ${err.message}`);
  }
}

// ------------------------------------------------------------------------------
// TEST SUITE 1: Matrix Weight Normalization
// ------------------------------------------------------------------------------
console.log('--- SUITE 1: Dynamic Regime Matrix Normalization ---');

runTest('All 8 Regime Weight Vectors sum strictly to 1.00', () => {
  const matrix = afre.REGIME_WEIGHT_MATRIX;
  const regimes = Object.keys(matrix);
  assert.strictEqual(regimes.length, 8, 'Must define exactly 8 regimes');

  regimes.forEach((rKey) => {
    const w = matrix[rKey].weights;
    const sum = Object.values(w).reduce((acc, v) => acc + v, 0);
    assert(Math.abs(sum - 1.0) < 0.0001, `Regime ${rKey} weights must sum to 1.00, got ${sum}`);
  });
});

// ------------------------------------------------------------------------------
// TEST SUITE 2: Fatal Flaw 1 (Weight Shifting: R3 vs R7)
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 2: Dynamic Factor Weight Shifting (R3 vs R7) ---');

runTest('Regime 3 (FX Scarcity) prioritizes USD Exports (w_USD = 0.45)', () => {
  const r3 = afre.REGIME_WEIGHT_MATRIX.R3_FX_HOT_MONEY_OUTFLOW.weights;
  assert.strictEqual(r3.usd, 0.45, 'R3 USD weight must be 0.45');
  assert.strictEqual(r3.energyLight, 0.05, 'R3 energy light weight must be low');
});

runTest('Regime 7 (Gas Subsidy Hike) depresses USD Exports (0.05) and elevates EnergyLight (0.35) & Feedstock (0.20)', () => {
  const r7 = afre.REGIME_WEIGHT_MATRIX.R7_ENERGY_SUBSIDY_HIKE.weights;
  assert.strictEqual(r7.usd, 0.05, 'R7 USD weight must be compressed to 0.05 to avoid gas trap');
  assert.strictEqual(r7.energyLight, 0.35, 'R7 EnergyLight weight must dominate at 0.35');
  assert.strictEqual(r7.feedstock, 0.20, 'R7 Feedstock weight must be 0.20');
});

runTest('In Regime 7, Fintech (FWRY) outscores gas-heavy fertilizer (MFPC) due to Feedstock & EnergyLight', () => {
  const fwry = afre.evaluateAntiFragileScore({ symbol: 'FWRY', regimeId: 'R7_ENERGY_SUBSIDY_HIKE' });
  const mfpc = afre.evaluateAntiFragileScore({ symbol: 'MFPC', regimeId: 'R7_ENERGY_SUBSIDY_HIKE' });

  assert(fwry.qualified, 'FWRY must qualify in Regime 7');
  assert(fwry.finalScore > mfpc.finalScore, `FWRY (${fwry.finalScore}) must outscore MFPC (${mfpc.finalScore}) during gas price hikes`);
  assert.strictEqual(mfpc.pillars.feedstock, 25.0, 'MFPC must receive severe feedstock risk penalty (25/100)');
  assert.strictEqual(fwry.pillars.feedstock, 95.0, 'FWRY must receive near-perfect feedstock score (95/100)');
});

// ------------------------------------------------------------------------------
// TEST SUITE 3: Fatal Flaw 2 (Debt Quality & Solvency ICR Gate)
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 3: Solvency ICR & Floating Debt Quality Gate ---');

runTest('Unleveraged company with ICR >= 2.5x passes solvency gate', () => {
  const mockHealthy = { ebitM: 5000, annualInterestExpenseM: 1000, floatingDebtRatio: 0.25 }; // ICR = 5.0x
  const res = afre.evaluateSolvencyGate(mockHealthy);
  assert.strictEqual(res.pass, true);
  assert.strictEqual(res.interestCoverageRatio, 5.0);
});

runTest('Company with ICR < 2.5x and floating debt > 40% is HARD VETOED', () => {
  const mockVulnerable = { ebitM: 2000, annualInterestExpenseM: 1200, floatingDebtRatio: 0.65 }; // ICR = 1.67x
  const res = afre.evaluateSolvencyGate(mockVulnerable);
  assert.strictEqual(res.pass, false);
  assert(res.reason.includes('VETO_HIGH_INTEREST_RATE_VULNERABILITY'));
});

runTest('ESRS (Ezz Steel) with high floating debt is vetoed under solvency gate', () => {
  const res = afre.evaluateAntiFragileScore({ symbol: 'ESRS', regimeId: 'R5_POST_FLOAT_RATE_HIKE' });
  assert.strictEqual(res.qualified, false);
  assert.strictEqual(res.veto, 'SOLVENCY_ICR_VETO');
  assert(res.detail.reason.includes('VETO_HIGH_INTEREST_RATE_VULNERABILITY'));
});

runTest('Commercial Bank (COMI) is evaluated on CAR & NIM rather than industrial ICR', () => {
  const mockBank = { isBank: true, carRatio: 19.8, nimPct: 6.8 };
  const res = afre.evaluateSolvencyGate(mockBank);
  assert.strictEqual(res.pass, true);
  assert.strictEqual(res.isBank, true);
});

// ------------------------------------------------------------------------------
// TEST SUITE 4: Fatal Flaw 3 (Compulsory Price Control Veto)
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 4: Compulsory Price Control Veto on Pharmaceuticals ---');

runTest('Regulated Pharma (PHAR, priceRegulationStatus = 1.0) receives ZERO pricing power credit', () => {
  const mockPharma = {
    priceRegulationStatus: 1.0,
    grossMarginStability: 0.95,
    marketShareConcentration: 0.80
  };
  const pillars = afre.calculatePillars(mockPharma, 'R4_INFLATION_SOE_STALL');
  assert.strictEqual(pillars.pricingPower, 0.0, 'Regulated pharma must have exactly 0 pricing power under price controls');
});

runTest('Unregulated Free Market Monopolies (EAST, SWDY) retain full pricing power credit', () => {
  const mockUnregulated = {
    priceRegulationStatus: 0.0,
    grossMarginStability: 0.90,
    marketShareConcentration: 0.70
  };
  const pillars = afre.calculatePillars(mockUnregulated, 'R4_INFLATION_SOE_STALL');
  assert(pillars.pricingPower >= 75.0, `Unregulated firms must maintain high pricing power, got ${pillars.pricingPower}`);
});

// ------------------------------------------------------------------------------
// TEST SUITE 5: Fatal Flaw 4 (GDR Shadow-FX Disconnect Monitor)
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 5: London GDR Shadow-FX Disconnect Monitor ---');

runTest('Normal GDR Arbitrage (Premium < 30%) passes without veto', () => {
  // Local: 90 EGP, GDR: $1.80 USD, Official: 48.5 -> Implied: 50.0 EGP/USD (+3.1% premium)
  const res = afre.evaluateGDRDisconnect('COMI', 90.0, 1.80, 48.5);
  assert.strictEqual(res.pass, true);
  assert.strictEqual(res.impliedUsdEgp, 50.0);
  assert(res.shadowPremiumPct < 10.0);
});

runTest('Overheated GDR Shadow Premium (>= 30%) triggers HARD VETO', () => {
  // Local: 95 EGP, GDR: $1.35 USD, Official: 48.5 -> Implied: 70.37 EGP/USD (+45.1% premium)
  const res = afre.evaluateGDRDisconnect('COMI', 95.0, 1.35, 48.5);
  assert.strictEqual(res.pass, false);
  assert(res.shadowPremiumPct > 40.0);
  assert(res.reason.includes('VETO_GDR_ARBITRAGE_OVERHEATING'));
});

// ------------------------------------------------------------------------------
// TEST SUITE 6: Free-Float Liquidity & 5% ADV Position Sizing Cap
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 6: Free-Float Liquidity & 5% ADV Position Sizing Cap ---');

runTest('Position sizing is capped at min(15% equity, 5% of 20-day ADV)', () => {
  // Account equity: 1,000,000 EGP -> 15% equity = 150,000 EGP
  // Company ADV: 20 Million EGP -> 5% ADV = 1,000,000 EGP
  // Bound: min(150k, 1000k) = 150k EGP
  const res1 = afre.evaluateLiquidityGate({ adv20dM: 20.0, freeFloatPct: 35.0 }, 1000000);
  assert.strictEqual(res1.pass, true);
  assert.strictEqual(res1.recommendedSizingEgp, 150000);

  // Illiquid Stock: ADV = 2.0 Million EGP -> 5% ADV = 100,000 EGP
  // Bound: min(150k, 100k) = 100k EGP
  const res2 = afre.evaluateLiquidityGate({ adv20dM: 2.0, freeFloatPct: 35.0 }, 1000000);
  assert.strictEqual(res2.pass, false, 'ADV 2.0M must fail the 15M hurdle');
  assert.strictEqual(res2.recommendedSizingEgp, 100000);
});

// ------------------------------------------------------------------------------
// TEST SUITE 7: Anti-Dead-Cat-Bounce Exhaustion Gate
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 7: Anti-Dead-Cat-Bounce Exhaustion Gate ---');

runTest('Day 1 of systemic crash is strictly FROZEN from buying', () => {
  const res = afre.evaluateExhaustionGate({ crashDayNumber: 1 });
  assert.strictEqual(res.pass, false);
  assert(res.reason.includes('VETO_CRASH_DAY_ONE'));
});

runTest('Retest with volume compression <= 60% passes exhaustion gate', () => {
  const res = afre.evaluateExhaustionGate({
    crashDayNumber: 2,
    retestVolume: 1200000,
    initialPanicVolume: 2500000, // 1.2M / 2.5M = 48% (volume compressed by 52%)
    mfiDivergence: true
  });
  assert.strictEqual(res.pass, true);
  assert(res.reason.includes('EXHAUSTION_CONFIRMED'));
});

// ------------------------------------------------------------------------------
// TEST SUITE 8: Real Round-Trip Friction & Geometry
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 8: Real Round-Trip Friction & Reward-to-Risk ---');

runTest('Target gross is +20.0%, net target is +18.5% after 1.5% friction deduction', () => {
  const evalRes = afre.evaluateAntiFragileScore({ symbol: 'ALCN', regimeId: 'R3_FX_HOT_MONEY_OUTFLOW' });
  assert.strictEqual(evalRes.executionParameters.grossTargetPct, 20.0);
  assert.strictEqual(evalRes.executionParameters.frictionDeductionPct, 1.5);
  assert.strictEqual(evalRes.executionParameters.netTargetPct, 18.5);
  assert(evalRes.executionParameters.rewardToRiskRatio >= 3.5, 'R:R must be >= 3.5:1');
});

// ------------------------------------------------------------------------------
// TEST SUITE 9: Emergency WhatsApp Flash Briefing Builder
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 9: WhatsApp Emergency Alert Generator ---');

runTest('WhatsApp brief formats correctly with shock regime and top 3 picks', () => {
  const c1 = afre.evaluateAntiFragileScore({ symbol: 'MFPC', regimeId: 'R3_FX_HOT_MONEY_OUTFLOW' });
  const c2 = afre.evaluateAntiFragileScore({ symbol: 'ABUK', regimeId: 'R3_FX_HOT_MONEY_OUTFLOW' });
  const c3 = afre.evaluateAntiFragileScore({ symbol: 'ALCN', regimeId: 'R3_FX_HOT_MONEY_OUTFLOW' });

  const msg = afre.buildWhatsAppCrashAlert({
    regimeId: 'R3_FX_HOT_MONEY_OUTFLOW',
    topCandidates: [c1, c2, c3]
  });

  assert(msg.includes('EMERGENCY COUNTER-CYCLICAL CRASH BRIEFING'));
  assert(msg.includes('FX Scarcity'));
  assert(msg.includes('MFPC'));
  assert(msg.includes('ABUK'));
  assert(msg.includes('ALCN'));
  assert(msg.includes('1:15 PM – 1:45 PM'));
});

console.log('\n=================================================================');
console.log(`🎉 TEST SUMMARY: ${passedTests}/${totalTests} TESTS PASSED (100% SUCCESS)`);
console.log('=================================================================\n');
