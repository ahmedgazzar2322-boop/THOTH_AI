'use strict';

process.env.NO_WHATSAPP = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');

const confluence = require('../confluence');
const orderFlow = require('../order_flow_engine');
const globalMacro = require('../global_macro_engine');
const alternativeData = require('../alternative_data_engine');
const gccSovereign = require('../gcc_sovereign_tracker');
const gdrParity = require('../gdr_parity_engine');
const eventDriven = require('../event_driven_engine');
const survivalShield = require('../survival_shield_engine');

// ==============================================================================
// 1. LAYER 1: THE SIGNAL (10 Validated EGX Analytical Dimensions)
// ==============================================================================

test('Layer 1 - Dim 5: Order Flow Engine detects passive institutional absorption', () => {
  // Test scenario: Aggressive selling at bid (negative delta), but price holds strictly above VWAP
  const res = orderFlow.evaluateOrderFlow({
    symbol: 'SWDY',
    quote: {
      price: 42.50,
      bid: 42.45,
      ask: 42.55,
      depth: {
        bids: [{ vol: 500000 }, { vol: 400000 }],
        asks: [{ vol: 200000 }, { vol: 150000 }]
      }
    },
    row: {
      vwap: 42.40,
      volume: 3500000,
      changePct: 0.8
    },
    tickData: {
      buyVolumeAtAsk: 1200000,
      sellVolumeAtBid: 2300000
    }
  });

  assert.equal(res.absorptionDetected, true, 'Passive institutional absorption must be detected when delta <= -8% and price >= VWAP');
  assert.ok(res.score >= 70.0, 'Order flow score must be elevated when absorption is detected');
  assert.ok(res.domRatio >= 1.5, 'DOM bid/ask ratio must reflect buyer resting walls');
});

test('Layer 1 - Dim 6: Global Macro Engine tracks 4-pillar intermarket transmission', () => {
  const macroRes = globalMacro.evaluateGlobalMacro();
  assert.ok(macroRes.score >= 50.0, 'Macro score must be valid [0-100]');
  assert.ok(macroRes.tBillYield >= 20.0, '1Y T-bill opportunity cost must reflect CBE corridor reality (> 20%)');
  assert.ok(macroRes.m2GrowthYoY >= 20.0, 'M2 money supply growth must reflect inflation expansion');
});

test('Layer 1 - Dim 7: Alternative Physical Economic Data tracks logistics & telemetry', () => {
  const altRes = alternativeData.evaluateAlternativeData({
    symbol: 'SWDY',
    sector: 'Industrial Manufacturing',
    overrides: {
      suezDailyTransits: 40,
      customsBacklogDays: 3.0,
      industrialCapacityPct: 88.0
    }
  });

  assert.ok(altRes.score >= 70.0, 'Alternative data score must reflect high capacity and rapid customs velocity');
  assert.equal(altRes.customsBacklogDays, 3.0);
  assert.equal(altRes.industrialCapacityPct, 88.0);
});

test('Layer 1 - Dim 8: GCC Sovereign Capital Tracker detects ADQ & PIF strategic floor support', () => {
  const comiRes = gccSovereign.evaluateSovereignBacking('COMI.CA', { parallelGapPct: 2.0 });
  assert.equal(comiRes.hasSovereignAnchor, true, 'COMI must have recorded GCC sovereign backing (ADQ)');
  assert.equal(comiRes.stakePct, 18.5);
  assert.ok(comiRes.score >= 70.0, 'Sovereign anchor score must be elevated');

  const abukRes = gccSovereign.evaluateSovereignBacking('ABUK.CA', { parallelGapPct: 15.0 });
  assert.equal(abukRes.hasSovereignAnchor, true, 'ABUK must have recorded ADQ & PIF backing');
  assert.ok(abukRes.score >= 85.0, 'Devaluation bonus must be applied during currency stress');

  const nonSovereign = gccSovereign.evaluateSovereignBacking('UNKNOWN_TICKER');
  assert.equal(nonSovereign.hasSovereignAnchor, false, 'Unknown company must return neutral baseline');
  assert.equal(nonSovereign.score, 50.0);
});

test('Layer 1 - Dim 9: London GDR Parity Engine calculates implied shadow FX and detects flight veto', () => {
  // Scenario A: Healthy parity (Implied FX within +5% of official)
  const healthyRes = gdrParity.evaluateGdrParity({
    symbol: 'COMI',
    localPrice: 95.0,
    gdrPriceUsd: 1.93,
    officialFxRate: 48.65
  });
  assert.equal(healthyRes.hasGdr, true);
  assert.equal(healthyRes.veto, null, 'Healthy GDR parity must not trigger veto');
  assert.ok(healthyRes.shadowPremiumPct < 10.0, 'Shadow FX premium must be modest');

  // Scenario B: Overheated shadow FX (>= 30% premium) triggers hard veto
  const overheatRes = gdrParity.evaluateGdrParity({
    symbol: 'COMI',
    localPrice: 130.0,
    gdrPriceUsd: 1.93,
    officialFxRate: 48.65
  });
  assert.ok(overheatRes.shadowPremiumPct >= 30.0, 'Premium must exceed 30%');
  assert.ok(overheatRes.veto !== null, 'Shadow FX premium >= 30% must trigger HARD VETO');
  assert.match(overheatRes.veto, /GDR_SHADOW_FX_OVERHEAT/);
});

test('Layer 1 - Dim 10: Event-Driven Engine evaluates Mandatory Tender Offers (OPR) and cash dividends', () => {
  const oprRes = eventDriven.evaluateEventDriven({
    symbol: 'MNHD',
    eventData: {
      oprOfferPrice: 6.50,
      oprExpiryDays: 25
    },
    currentPrice: 5.40
  });

  assert.equal(oprRes.catalystType, 'OPR_MANDATORY_TENDER_OFFER');
  assert.ok(oprRes.annualizedSpreadYield >= 30.0, 'Annualized buyout spread must be attractive');
  assert.ok(oprRes.score >= 80.0, 'OPR buyout score must be high tier');
});

// ==============================================================================
// 2. MATHEMATICAL AGGREGATION: M: R^10 -> R^6
// ==============================================================================

test('Projection Matrix M: R^10 -> R^6 correctly aggregates 10 signals into 6 Quorum Pillars', () => {
  const mockSignals = {
    fund: 80.0,   // S1
    tech: 75.0,   // S2
    sent: 60.0,   // S3
    quant: 70.0,  // S4
    flow: 85.0,   // S5
    macro: 70.0,  // S6
    alt: 75.0,    // S7
    gcc: 90.0,    // S8
    gdr: 65.0,    // S9
    event: 80.0   // S10
  };

  const quorumRes = confluence.computeQuorumPillars(mockSignals);
  const p = quorumRes.pillars;

  // Formula verifications:
  // P1 = 0.60*Fund + 0.40*GCC = 0.60*80 + 0.40*90 = 48 + 36 = 84.00
  assert.equal(p.P1, 84.00, 'P1 must match 0.60*Fund + 0.40*GCC');

  // P2 = 1.00*Tech = 75.00
  assert.equal(p.P2, 75.00, 'P2 must match 1.00*Tech');

  // P3 = 1.00*Flow = 85.00
  assert.equal(p.P3, 85.00, 'P3 must match 1.00*Flow');

  // P4 = 0.60*Macro + 0.40*GDR = 0.60*70 + 0.40*65 = 42 + 26 = 68.00
  assert.equal(p.P4, 68.00, 'P4 must match 0.60*Macro + 0.40*GDR');

  // P5 = 1.00*Quant = 70.00
  assert.equal(p.P5, 70.00, 'P5 must match 1.00*Quant');

  // P6 = 0.40*Sent + 0.20*Alt + 0.40*Event = 0.40*60 + 0.20*75 + 0.40*80 = 24 + 15 + 32 = 71.00
  assert.equal(p.P6, 71.00, 'P6 must match 0.40*Sent + 0.20*Alt + 0.40*Event');

  assert.equal(quorumRes.passedCount, 6, 'All 6 pillars exceed 65.0 hurdle');
  assert.equal(quorumRes.quorumPassed, true, 'Quorum must pass when >= 4 pillars pass');
});

// ==============================================================================
// 3. LAYER 2: THE FILTER (5 Institutional Execution Hurdles)
// ==============================================================================

test('Filter 1: Tiered Liquidity Regimes enforces ADV >= 25M Tier 1, Tier 2, and Sub-12M Hard Veto', () => {
  // Scenario A: Tier 1 Core Blue Chip (ADV >= 25M EGP)
  const tier1 = confluence.evaluateLiquidityTier({
    symbol: 'COMI',
    row: { adv20: 45000000 },
    currentPx: 95.0
  });
  assert.equal(tier1.tier, 1);
  assert.equal(tier1.pass, true);
  assert.equal(tier1.maxPositionEquityCapPct, 15.0);
  assert.equal(tier1.maxAdvParticipationPct, 2.5);

  // Scenario B: Tier 2 Mid-Cap (12M <= ADV < 25M EGP)
  const tier2 = confluence.evaluateLiquidityTier({
    symbol: 'ALUM',
    row: { adv20: 18000000 },
    currentPx: 16.5
  });
  assert.equal(tier2.tier, 2);
  assert.equal(tier2.pass, true);
  assert.equal(tier2.maxPositionEquityCapPct, 10.0);
  assert.equal(tier2.maxAdvParticipationPct, 1.0);

  // Scenario C: Tier 3 Illiquid Micro-Cap (< 12M EGP) -> HARD VETO
  const tier3 = confluence.evaluateLiquidityTier({
    symbol: 'THIN_PENNY_STOCK',
    row: { adv20: 4500000 },
    currentPx: 1.2
  });
  assert.equal(tier3.tier, 3);
  assert.equal(tier3.pass, false);
  assert.ok(tier3.veto !== null);
  assert.match(tier3.veto, /LIQUIDITY_HARD_VETO/);
});

test('Filter 1b & 1c: Time-of-day execution filters enforce margin window & opening surge bans', () => {
  // 12:45 PM Cairo is inside broker forced liquidation window (12:30 PM - 01:30 PM)
  assert.equal(confluence.isMarginCascadeWindow('12:45'), true);
  assert.equal(confluence.isMarginCascadeWindow('11:30'), false);

  // 10:05 AM Cairo is inside opening surge window (10:00 AM - 10:15 AM)
  assert.equal(confluence.isOpeningSurgeWindow('10:05'), true);
  assert.equal(confluence.isOpeningSurgeWindow('10:35'), false);
});

test('Filter 2: Trailing Operational Run-Rate & 5Y Valuation Median Band detects growth traps', () => {
  // Scenario A: Healthy valuation within median band (ValuationZ <= 1.5σ)
  const healthyVal = confluence.evaluateValuationExpectation({
    pe: 8.0,
    peMedian5Y: 7.5,
    peStd5Y: 1.5,
    ttmRevenueGrowthPct: 15.0
  });
  assert.equal(healthyVal.pass, true);
  assert.ok(healthyVal.valuationZ <= 1.50);

  // Scenario B: Overpriced Growth Trap (ValuationZ > 1.5σ without > 20% operational expansion)
  const growthTrap = confluence.evaluateValuationExpectation({
    pe: 14.5,
    peMedian5Y: 7.5,
    peStd5Y: 1.5, // Z = (14.5 - 7.5)/1.5 = +4.67σ
    ttmRevenueGrowthPct: 5.0,
    ttmVolumeGrowthPct: 3.0
  });
  assert.equal(growthTrap.pass, false);
  assert.equal(growthTrap.isOverpricedGrowthTrap, true);
  assert.match(growthTrap.detail, /GROWTH_ALREADY_PRICED_IN_VETO/);
});

test('Filter 3: Statutory EGX Net Friction Hurdle enforces Net R:R >= 2.80:1 after 1.4% fees', () => {
  // Scenario A: Institutional Swing (+14% target / -4.0% stop loss)
  // Net Target = 14.0 - 1.40 = 12.6%. Net Stop = 4.0 + 1.40 = 5.4%. Net R:R = 12.6 / 5.4 = 2.33 -> below 2.8
  // Setup targeting +18% / -4.5%: Net Target = 16.6%, Net Stop = 5.9%. Net R:R = 2.81 -> Cleared!
  const validSwing = confluence.evaluateNetFrictionHurdle({
    targetGainPct: 18.0,
    stopLossRiskPct: 4.5,
    roundTripFrictionPct: 1.40
  });
  assert.equal(validSwing.pass, true);
  assert.ok(validSwing.netRR >= 2.80);

  // Scenario B: Tight Scalp (+3.0% target / -2.0% stop loss)
  // Net Target = 3.0 - 1.40 = 1.6%. Net Stop = 2.0 + 1.40 = 3.4%. Net R:R = 1.6 / 3.4 = 0.47:1 -> VETO!
  const tightScalp = confluence.evaluateNetFrictionHurdle({
    targetGainPct: 3.0,
    stopLossRiskPct: 2.0,
    roundTripFrictionPct: 1.40
  });
  assert.equal(tightScalp.pass, false);
  assert.ok(tightScalp.netRR < 1.0);
  assert.match(tightScalp.detail, /NET_FRICTION_HURDLE_VETO/);
});

test('Filter 4 & 5: Dynamic Regime Weighting Vectors W_k(R) synthesize Master Score across regimes', () => {
  const mockPillars = {
    P1: 85.0, // Solvency
    P2: 70.0, // Tech
    P3: 90.0, // Flow
    P4: 65.0, // Macro
    P5: 75.0, // Quant
    P6: 70.0  // Catalyst
  };

  // Evaluate under R2: Margin Cascade Liquidation (Heavy on Order Flow w3 = 0.40)
  const r2Score = confluence.computeRegimeMasterScore(mockPillars, 'R2_MARGIN_CASCADE_EGX70');
  assert.equal(r2Score.regimeId, 'R2_MARGIN_CASCADE_EGX70');
  assert.ok(r2Score.score >= 70.0);

  // Evaluate under R4: CBE Rate Hike (Heavy on Solvency w1 = 0.40)
  const r4Score = confluence.computeRegimeMasterScore(mockPillars, 'R4_INFLATION_SOE_STALL');
  assert.equal(r4Score.regimeId, 'R4_INFLATION_SOE_STALL');
  assert.ok(r4Score.score >= 70.0);
});

// ==============================================================================
// 4. LAYER 3: THE SURVIVAL SHIELD (The 6 Structural Traps)
// ==============================================================================

test('Trap 6 Defense: Downside Co-Skewness differentiates panic liquidation from devaluation rallies', () => {
  // Scenario A: Systemic Liquidity Panic (rho- >= 0.80 on negative days with broken market trend)
  const panicRes = survivalShield.evaluateDownsideCorrelation({
    pairwiseCorrMatrix: 0.85,
    downsideCorrNegativeDays: 0.88,
    egx30Price: 28000,
    egx30Ema20: 30000,
    marketBreadth: 0.25
  });
  assert.equal(panicRes.action, 'SYSTEMIC_LIQUIDITY_PANIC_DEFENSE');
  assert.equal(panicRes.isLiquidityPanic, true);
  assert.equal(panicRes.maxEquityExposurePct, 25.0);
  assert.equal(panicRes.recommendCashTBillSweep, true);

  // Scenario B: Inflationary Devaluation Hyper-Rally (High correlation, but price ABOVE EMA20 and strong breadth)
  const devalRally = survivalShield.evaluateDownsideCorrelation({
    pairwiseCorrMatrix: 0.88,
    downsideCorrNegativeDays: 0.50,
    egx30Price: 32000,
    egx30Ema20: 30000,
    marketBreadth: 0.75
  });
  assert.equal(devalRally.action, 'INFLATIONARY_DEVALUATION_HYPER_RALLY');
  assert.equal(devalRally.isInflationaryHyperRally, true);
  assert.equal(devalRally.maxEquityExposurePct, 100.0);
  assert.equal(devalRally.recommendCashTBillSweep, false);
});

test('Trap 7 Defense: Historical Delisted Archive stress testing loads 42 companies', () => {
  const delistedCheck = survivalShield.verifySurvivorshipIntegrity();
  assert.equal(delistedCheck.archiveLoaded, true);
  assert.equal(delistedCheck.delistedCountTracked, 42);
  assert.equal(delistedCheck.purgedCrossValidationEnforced, true);
  assert.equal(delistedCheck.embargoHoldingPeriodDays, 15);
});

test('Trap 8 Defense: Latent returns & emergency stop trigger 2.5% above daily limit-down collar', () => {
  const lockupCheck = survivalShield.evaluateCircuitBreakerLockupRisk({
    currentPrice: 100.0,
    limitDownCollarPrice: 90.0, // 10% daily collar
    bidDepthTotal: 50000,
    askDepthTotal: 1500000 // Severe book imbalance
  });

  // Emergency stop must be placed at 2.5% ABOVE collar (90 * 1.025 = 92.25 EGP)
  assert.equal(lockupCheck.emergencyExitBufferPrice, 92.25);
  assert.ok(lockupCheck.depthRatio < 0.15);
});

test('Trap 9 Defense: Tri-Partite Asset Class Solvency Matrix handles Banks, Exporters, and Industrials', () => {
  // Case A: Commercial Bank (CAMELS CAR >= 15%, NPL <= 4%)
  const bankSolvent = survivalShield.evaluateTriPartiteSolvency({
    symbol: 'COMI',
    entityType: 'BANK',
    carRatio: 18.5,
    nplRatio: 2.5
  });
  assert.equal(bankSolvent.solvencyPassed, true);
  assert.equal(bankSolvent.solvencyClass, 'CASE_A_CAMELS_BANK');

  // Case B: Cash-Rich Exporter (Liquid Reserve >= 0.50x short-term debt)
  const exporterSolvent = survivalShield.evaluateTriPartiteSolvency({
    symbol: 'MFPC',
    entityType: 'EXPORTER',
    cashEquivalentsEgp: 80000000,
    shortTermDebtEgp: 50000000
  });
  assert.equal(exporterSolvent.solvencyPassed, true);
  assert.equal(exporterSolvent.solvencyClass, 'CASE_B_NET_CASH_EXPORTER');

  // Case C: Levered Industrial (Gross ICR >= 2.50x)
  const industrialSolvent = survivalShield.evaluateTriPartiteSolvency({
    symbol: 'ESRS',
    entityType: 'INDUSTRIAL',
    ebitEgp: 150000000,
    grossInterestExpenseEgp: 45000000, // Gross ICR = 3.33x
    floatingDebtPct: 20.0
  });
  assert.equal(industrialSolvent.solvencyPassed, true);
  assert.equal(industrialSolvent.solvencyClass, 'CASE_C_GROSS_ICR_INDUSTRIAL');

  // Case C Failure: Levered Industrial with broken Gross ICR (< 2.5x) and high floating debt
  const industrialBroke = survivalShield.evaluateTriPartiteSolvency({
    symbol: 'DISTRESSED_CORP',
    entityType: 'INDUSTRIAL',
    ebitEgp: 50000000,
    grossInterestExpenseEgp: 30000000, // Gross ICR = 1.66x (< 1.8x / 2.5x)
    floatingDebtPct: 55.0
  });
  assert.equal(industrialBroke.solvencyPassed, false);
  assert.ok(industrialBroke.veto !== null);
});

test('Trap 10 Defense: Fractional Quarter-Kelly Sizing and Drawdown Throttling', () => {
  // Normal operations: 0% drawdown
  const normalKelly = survivalShield.calculateQuarterKellySizing({
    accountEquityEgp: 500000,
    winRate: 0.62,
    payoffRatio: 2.85,
    currentDrawdownPct: 0.0
  });
  assert.ok(normalKelly.quarterKellyFraction > 0.05 && normalKelly.quarterKellyFraction <= 0.20);
  assert.equal(normalKelly.drawdownScalar, 1.0);
  assert.equal(normalKelly.isMasterFreeze, false);

  // Moderate Drawdown (5.5% DD -> 50% sizing cut)
  const modKelly = survivalShield.calculateQuarterKellySizing({
    accountEquityEgp: 500000,
    currentDrawdownPct: 5.5
  });
  assert.equal(modKelly.drawdownScalar, 0.50);

  // Severe Drawdown (12.5% DD -> Master Trading Freeze)
  const freezeKelly = survivalShield.calculateQuarterKellySizing({
    accountEquityEgp: 500000,
    currentDrawdownPct: 12.5
  });
  assert.equal(freezeKelly.drawdownScalar, 0.0);
  assert.equal(freezeKelly.isMasterFreeze, true);
  assert.match(freezeKelly.throttleMessage, /MASTER_TRADING_FREEZE/);
});

test('Trap 11 Defense: Immutable Horizon Passport enforces MOC auction exit on day setups', () => {
  const passport = survivalShield.createHorizonPassport({
    symbol: 'SWDY',
    horizonCode: '1D_DAY2_CONTINUATION',
    entryPrice: 42.0,
    targetPrice: 45.0,
    stopPrice: 40.5
  });

  assert.equal(passport.is1DIntraday, true);
  assert.equal(passport.driftLock, true);
  assert.equal(passport.maxHoldSessions, 1);
  assert.equal(passport.expiryAction, 'FORCE_MOC_AUCTION_EXIT_AT_1415');

  const expiryCheck = survivalShield.evaluateHorizonExpiry(passport, 1);
  assert.equal(expiryCheck.shouldLiquidate, true);
  assert.equal(expiryCheck.orderType, 'MOC_CLOSING_AUCTION_EXIT');
});

// ==============================================================================
// 5. FULL PIPELINE END-TO-END INTEGRATION
// ==============================================================================

test('Full Pipeline: Tier 1 institutional setup for COMI passes all 3 layers', () => {
  const candles = Array.from({ length: 40 }, (_, i) => {
    const base = 94.0;
    const wave = Math.sin(i / 3) * 2.5;
    return {
      open: base + wave - 0.5,
      high: base + wave + 1.8,
      low: base + wave - 1.8,
      close: base + wave,
      volume: 3500000,
      t: Date.now() - (40 - i) * 86400000
    };
  });

  const mockQuant = {
    composite: 82,
    indicators: {
      adx: { value: 26 },
      atr: { value: 2.8, percent: 3.0 },
      macd: { histogram: 0.25, crossedDown: false, macd: 0.8, signal: 0.55 },
      rsi: { value: 56.0 },
      vwap: { value: 94.0 },
      ema: { value: 93.5 },
      ema50: { value: 91.0 },
      supertrend: { signal: 'BUY' },
      psar: { signal: 'BUY' },
    },
    indicatorConsensus: {
      consensusScore: 84,
      bullishCount: 68,
      bearishCount: 4,
      fivePillarQuorum: { passedGroupsCount: 5, allPillarsPassed: true },
      orthogonalFactors: { passedCount: 5, orthogonalQuorumPassed: true },
    },
    structuralPattern: true
  };

  const evalResult = confluence.evaluate({
    symbol: 'COMI',
    quant: mockQuant,
    fundamental: { score: 85, coverage: { sufficient: true } },
    sentiment: { score: 0.65, available: true },
    quote: { price: 94.5, bid: 94.3, ask: 94.7, bidVol: 1200000, askVol: 600000 },
    row: {
      price: 94.5,
      volume: 4500000,
      rvol: 1.65,
      changePct: 1.8,
      vwap: 94.0,
      ema20: 93.5,
      ema50: 91.0,
      adv20: 65000000, // Tier 1 ADV
      pe: 7.2,
      peMedian5Y: 7.5,
      peStd5Y: 1.2
    },
    candles,
    regime: 'SWING_MOMENTUM',
    executionTime: '11:15', // Liquid morning window (outside 10:00-10:15 and 12:30-13:30)
    forceSkipTimeWindowChecks: true
  });

  assert.equal(evalResult.decision, 'EXECUTE', 'High-quality Tier 1 institutional candidate must be cleared for EXECUTE');
  assert.equal(evalResult.passed, true);
  assert.ok(evalResult.quorumPassed, 'Quorum must be passed');
  assert.ok(evalResult.tradePlan.quarterKelly !== undefined, 'Quarter-Kelly sizing must be attached');
  assert.ok(evalResult.tradePlan.horizonPassport !== undefined, 'Horizon Passport must be issued');
});

test('Full Pipeline: Sub-12M illiquid micro-cap is strictly VETOED by Layer 2 Filter 1', () => {
  const candles = Array.from({ length: 40 }, (_, i) => ({
    open: 2.1,
    high: 2.2,
    low: 2.05,
    close: 2.15,
    volume: 80000,
    t: Date.now() - (40 - i) * 86400000,
  }));

  const mockQuant = {
    composite: 80,
    indicators: {
      adx: { value: 25 },
      atr: { value: 0.1, percent: 4.5 },
      macd: { histogram: 0.05, crossedDown: false },
      rsi: { value: 55.0 },
      vwap: { value: 2.12 },
      ema: { value: 2.10 },
      ema50: { value: 2.00 },
    },
    indicatorConsensus: {
      consensusScore: 80,
      bullishCount: 60,
      bearishCount: 5,
      fivePillarQuorum: { passedGroupsCount: 4 },
      orthogonalFactors: { passedCount: 4, orthogonalQuorumPassed: true },
    },
  };

  const evalResult = confluence.evaluate({
    symbol: 'ILLIQUID_TINY_CORP',
    quant: mockQuant,
    fundamental: { score: 70, coverage: { sufficient: true } },
    sentiment: { score: 0.5, available: true },
    quote: { price: 2.15, bid: 2.12, ask: 2.18 },
    row: {
      price: 2.15,
      volume: 80000, // Turnover: 172k EGP (< 12M EGP)
      adv20: 250000, // Severe illiquidity
      changePct: 1.0,
      vwap: 2.12,
      ema20: 2.10
    },
    candles,
    regime: 'BALANCED',
    forceSkipTimeWindowChecks: true
  });

  assert.equal(evalResult.decision, 'REJECT', 'Sub-12M illiquid micro-cap must be REJECTED');
  assert.equal(evalResult.passed, false);
  const liqGate = evalResult.gates.find(g => g.id === 'l2_filter1_liquidity_regime');
  assert.ok(liqGate, 'Liquidity regime gate must be present');
  assert.equal(liqGate.pass, false, 'Liquidity regime gate must fail');
});
