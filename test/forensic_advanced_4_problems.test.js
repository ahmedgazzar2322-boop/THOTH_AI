'use strict';

/**
 * ADVERSARIAL VERIFICATION SUITE: Forensic Advanced 4 Problems
 * 
 * 1. Survivorship Bias in Historical Roster Universes (survivorship_bias_engine.js)
 * 2. Look-Ahead Bias via Improper Feature Timestamping (point_in_time_feature_engine.js)
 * 3. Execution Slippage and Latency Decay / Backtest-to-Live Gap (execution_slippage_engine.js)
 * 4. Cross-Asset Regime Synchronization Drift (cross_asset_regime_synchronizer.js)
 */

const assert = require('assert');
const path = require('path');
const test = require('node:test');

const survivorshipEngine = require('../survivorship_bias_engine');
const pointInTimeEngine = require('../point_in_time_feature_engine');
const executionSlippageEngine = require('../execution_slippage_engine');
const crossAssetRegimeEngine = require('../cross_asset_regime_synchronizer');
const usa = require('../us_stock_analyzer');
const uae = require('../uae_stock_analyzer');
const conf = require('../confluence');
const inst19 = require('../institutional_19_quant_features');

test('Problem 1: Survivorship Bias in Historical Roster Universes', async (t) => {
  await t.test('Loads complete delisted archives across EGX, UAE, and US without missing data', () => {
    const egxArchive = survivorshipEngine.loadDelistedArchive('egx');
    assert.ok(egxArchive.delistedCompanies.length >= 40, `Expected >= 40 EGX delisted companies, got ${egxArchive.delistedCompanies.length}`);

    const uaeArchive = survivorshipEngine.loadDelistedArchive('uae');
    assert.ok(uaeArchive.delistedCompanies.length >= 20, `Expected >= 20 UAE delisted companies, got ${uaeArchive.delistedCompanies.length}`);

    const usArchive = survivorshipEngine.loadDelistedArchive('us');
    assert.ok(usArchive.delistedCompanies.length >= 30, `Expected >= 30 US delisted companies, got ${usArchive.delistedCompanies.length}`);
  });

  await t.test('Correctly identifies active vs delisted status based on historical asOfDate', () => {
    // SIVB was active in 2022, but bankrupted and delisted on 2023-03-28
    const sivb2022 = survivorshipEngine.isDelistedAtDate('SIVB', 'us', '2022-06-15');
    assert.strictEqual(sivb2022.isDelisted, false, 'SIVB must be active in 2022');

    const sivb2024 = survivorshipEngine.isDelistedAtDate('SIVB', 'us', '2024-01-01');
    assert.strictEqual(sivb2024.isDelisted, true, 'SIVB must be marked delisted in 2024');
    assert.strictEqual(sivb2024.reason, 'BANK_RUN_FDIC_RECEIVERSHIP');

    // Arabtec (ARTC.AE) in UAE
    const artc2018 = survivorshipEngine.isDelistedAtDate('ARTC.AE', 'uae', '2018-05-10');
    assert.strictEqual(artc2018.isDelisted, false, 'Arabtec must be active in 2018');

    const artc2022 = survivorshipEngine.isDelistedAtDate('ARTC.AE', 'uae', '2022-01-01');
    assert.strictEqual(artc2022.isDelisted, true, 'Arabtec must be marked liquidated in 2022');
  });

  await t.test('Point-in-Time constituent universe reconstructs historical roster including dead entities', () => {
    const activeSample = ['AAPL', 'MSFT', 'NVDA'];
    const pit2020 = survivorshipEngine.getPointInTimeUniverse('us', '2020-01-01', activeSample);

    assert.ok(pit2020.totalConstituents > activeSample.length, 'PIT universe must include dead companies active in 2020');
    const hasSivb = pit2020.universe.some(c => c.normalizedSymbol === 'SIVB');
    const hasFrc = pit2020.universe.some(c => c.normalizedSymbol === 'FRC');
    assert.ok(hasSivb, 'Historical 2020 PIT universe must contain SIVB');
    assert.ok(hasFrc, 'Historical 2020 PIT universe must contain FRC');
  });

  await t.test('Calculates realistic quantitative survivorship bias haircut on win-rate and Sharpe', () => {
    const haircut = survivorshipEngine.calculateSurvivorshipBiasHaircut({
      rawWinRate: 0.68,
      rawSharpe: 2.10,
      rawAnnualReturnPct: 32.0,
      market: 'us',
      lookbackYears: 3.0
    });

    assert.ok(haircut.winRateHaircutPct >= 4.5, `Win rate haircut should be >= 4.5%, got ${haircut.winRateHaircutPct}%`);
    assert.ok(haircut.adjustedWinRate < 0.68, 'Adjusted win-rate must be strictly less than unadjusted win-rate');
    assert.ok(haircut.adjustedSharpe < 2.10, 'Adjusted Sharpe must be strictly less than unadjusted Sharpe');
    assert.strictEqual(haircut.isSurvivorshipCleaned, true);
  });

  await t.test('Stock analyzer vetoes delisted/bankrupt ticker to OBSERVE with 0.0% Kelly allocation', () => {
    const deadCand = {
      symbol: 'SIVB',
      data: {
        close: 106.0,
        change: 2.5,
        relative_volume_10d_calc: 2.0,
        RSI: 55,
        EMA20: 100,
        EMA50: 95,
        'Perf.W': 3.0,
        'Perf.1M': 8.0
      }
    };
    const card = usa.buildHorizonCard(deadCand, 'day');
    assert.strictEqual(card.decision, 'OBSERVE', 'Delisted stock must be vetoed to OBSERVE');
    assert.strictEqual(card.halfKellyAllocationPct, 0.0, 'Delisted stock must receive 0.0% Kelly allocation');
    assert.strictEqual(card.quarantined, true, 'Delisted stock must be quarantined');
  });
});

test('Problem 2: Look-Ahead Bias via Improper Feature Timestamping', async (t) => {
  await t.test('Rejects financial statement metrics evaluated before statutory dissemination lag', () => {
    // Q3 ended 2026-09-30 evaluated 5 days later on 2026-10-05 without filing timestamp
    const checkPremature = pointInTimeEngine.validatePointInTimeFeature({
      featureKey: 'q3_revenue_growth',
      periodDate: '2026-09-30',
      asOfTimestamp: '2026-10-05T12:00:00Z',
      market: 'us',
      reportType: 'quarterly'
    });

    assert.strictEqual(checkPremature.isValid, false, 'Premature evaluation must be invalid');
    assert.strictEqual(checkPremature.isLookAheadViolation, true, 'Look-ahead violation must be flagged');
    assert.ok(checkPremature.leadAheadHours > 0, 'Must calculate positive lead-ahead hours');
  });

  await t.test('Approves financial statement metrics evaluated after verified filing dissemination', () => {
    // Q3 ended 2026-09-30, officially filed on 2026-11-08, evaluated on 2026-11-10
    const checkValid = pointInTimeEngine.validatePointInTimeFeature({
      featureKey: 'q3_net_income',
      periodDate: '2026-09-30',
      filingTimestamp: '2026-11-08T14:30:00Z',
      asOfTimestamp: '2026-11-10T10:00:00Z',
      market: 'us'
    });

    assert.strictEqual(checkValid.isValid, true, 'Post-filing evaluation must be valid');
    assert.strictEqual(checkValid.isLookAheadViolation, false, 'No look-ahead violation after publication');
  });

  await t.test('sanitizePointInTimeCandle strips future unreleased filings and future catalysts', () => {
    const candidateWithFutureData = {
      symbol: 'AAPL',
      data: {
        close: 230.0,
        statementPeriodDate: '2026-09-30',
        catalysts: [
          { title: 'Past Earnings Beat', timestamp: '2026-09-15T10:00:00Z' },
          { title: 'Future Product Announcement', timestamp: '2026-12-01T10:00:00Z' }
        ],
        secFilings: [
          { form: '10-Q', filingDate: '2026-11-10T18:00:00Z' }
        ]
      }
    };

    // Evaluate on 2026-10-01 (before future catalyst and before 10-Q filing)
    const sanitizedResult = pointInTimeEngine.sanitizePointInTimeCandle(
      candidateWithFutureData,
      '2026-10-01T12:00:00Z',
      'us'
    );

    assert.strictEqual(sanitizedResult.isLookAheadClean, false, 'Should detect future look-ahead items');
    assert.ok(sanitizedResult.purgedCount >= 2, `Expected >= 2 purged items, got ${sanitizedResult.purgedCount}`);
    assert.strictEqual(sanitizedResult.sanitizedData.catalysts.length, 1, 'Future catalyst must be stripped');
    assert.strictEqual(sanitizedResult.sanitizedData.catalysts[0].title, 'Past Earnings Beat');
    assert.strictEqual(sanitizedResult.sanitizedData.secFilings.length, 0, 'Future 10-Q filing must be stripped');
  });
});

test('Problem 3: Execution Slippage and Latency Decay (The Backtest-to-Live Gap)', async (t) => {
  await t.test('Calculates market impact, half-spread crossing, and network queue latency decay', () => {
    const slippageResult = executionSlippageEngine.evaluateExecutionSlippage({
      symbol: 'ETEL.CA',
      market: 'egx',
      price: 35.0,
      targetPct: 8.0,
      stopLossPct: 3.5,
      dailyAtrPct: 3.2,
      rvol: 1.4,
      turnover20: 3000000,
      ticketValue: 250000,
      latencyMs: 150
    });

    assert.ok(slippageResult.totalExecutionSlippagePct > 0, 'Total slippage must be positive');
    assert.ok(slippageResult.marketImpactPct > 0, 'Market impact must be positive');
    assert.ok(slippageResult.fillProbability > 0 && slippageResult.fillProbability <= 1.0, 'Fill probability must be bounded (0, 1]');
    assert.ok(slippageResult.realTargetGainPct < 8.0, 'Real target must deduct slippage and friction');
    assert.ok(slippageResult.realStopRiskPct > 3.5, 'Real stop must add slippage and friction');
  });

  await t.test('Vetoes trade setup when execution slippage erodes real-world Net R:R below statutory hurdle', () => {
    // Narrow micro-target with high spread and small liquidity
    const narrowSetup = executionSlippageEngine.evaluateExecutionSlippage({
      symbol: 'ILLIQ',
      market: 'egx',
      price: 10.0,
      targetPct: 2.2, // Small target
      stopLossPct: 2.0,
      dailyAtrPct: 4.5,
      turnover20: 500000, // Thin book
      bidAskSpreadPct: 1.2, // Wide spread
      ticketValue: 250000
    });

    assert.strictEqual(narrowSetup.isEdgeEroded, true, 'Narrow setup in thin book must trigger edge erosion veto');
    assert.ok(narrowSetup.realWorldNetRR < narrowSetup.minRequiredNetRR, 'Real-world Net R:R must collapse below hurdle');
  });

  await t.test('Kyle Lambda gate in institutional_19_quant_features integrates slippage engine analysis', () => {
    const kyleResult = inst19.computeKylesLambda([], { price: 25.0, turnover: 10000000, spreadPct: 0.25 }, 12.0, 4.0, 'egx');
    assert.ok(kyleResult.slippageEngineAnalysis, 'Must attach slippageEngineAnalysis');
    assert.strictEqual(kyleResult.isGate3cVeto, false, 'Liquid stock must pass Gate 3c cleanly');
  });
});

test('Problem 4: Cross-Asset Regime Synchronization Drift', async (t) => {
  await t.test('Normalizes cross-market time zones to canonical UTC ISO strings', () => {
    const utcCairo = crossAssetRegimeEngine.normalizeToUtc('2026-10-29T10:00:00', 'cairo');
    const utcDubai = crossAssetRegimeEngine.normalizeToUtc('2026-10-29T10:00:00', 'dubai');
    const utcNy = crossAssetRegimeEngine.normalizeToUtc('2026-10-29T10:00:00', 'ny');

    assert.ok(utcCairo.endsWith('Z'), 'Cairo timestamp must end with UTC Z');
    assert.ok(utcDubai.endsWith('Z'), 'Dubai timestamp must end with UTC Z');
    assert.ok(utcNy.endsWith('Z'), 'New York timestamp must end with UTC Z');
  });

  await t.test('Synchronizes global macro telemetry and classifies macro shock regimes accurately', () => {
    // 1. Normal peacetime baseline
    const normalSync = crossAssetRegimeEngine.synchronizeMacroRegimes({
      vixIndex: 15.2,
      us10YearChange24hPct: 0.3,
      brentChange24hPct: 0.5,
      dxyChange24hPct: 0.1
    });
    assert.strictEqual(normalSync.globalRegime, 'GLOBAL_PEACETIME_ACCUMULATION');
    assert.strictEqual(normalSync.isRiskOff, false);

    // 2. VIX explosion shock
    const vixShockSync = crossAssetRegimeEngine.synchronizeMacroRegimes({
      vixIndex: 28.5,
      brentChange24hPct: 1.0
    });
    assert.strictEqual(vixShockSync.globalRegime, 'MACRO_REGIME_RISK_OFF');
    assert.strictEqual(vixShockSync.isRiskOff, true);

    // 3. Emerging market capital flight shock (DXY surge + US 10Y yield spike)
    const emFlightSync = crossAssetRegimeEngine.synchronizeMacroRegimes({
      vixIndex: 18.0,
      us10YearChange24hPct: 2.8,
      dxyChange24hPct: 0.95
    });
    assert.strictEqual(emFlightSync.globalRegime, 'EM_CAPITAL_FLIGHT_WARNING');
    assert.strictEqual(emFlightSync.isRiskOff, true);
  });

  await t.test('Applies market-specific contagion risk constraints during global risk-off', () => {
    const riskOffTelemetry = {
      vixIndex: 29.0,
      brentChange24hPct: 4.8
    };

    const egxPolicy = crossAssetRegimeEngine.getMarketRegimePolicy('egx', riskOffTelemetry);
    assert.strictEqual(egxPolicy.isRiskOff, true);
    assert.strictEqual(egxPolicy.maxPositionCapPct, 10.0, 'Position cap must shrink to 10% during risk-off');
    assert.strictEqual(egxPolicy.forbidBreakoutChasing, true, 'Breakout chasing must be forbidden during risk-off');
    assert.ok(egxPolicy.minRequiredNetRR >= 2.00, 'Required Net R:R must rise to >= 2.00 during risk-off');

    const uaePolicy = crossAssetRegimeEngine.getMarketRegimePolicy('uae', riskOffTelemetry);
    assert.strictEqual(uaePolicy.isRiskOff, true);
    assert.strictEqual(uaePolicy.maxPositionCapPct, 10.0);
  });
});
