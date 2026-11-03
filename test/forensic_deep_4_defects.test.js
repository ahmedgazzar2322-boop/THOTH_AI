'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

// Load the 4 Deep Quantitative Problem Engines
const conceptDriftEngine = require('../concept_drift_adaptive_engine');
const crisisCorrelationEngine = require('../crisis_correlation_breakdown_engine');
const latentFactorRegularizer = require('../latent_factor_regularizer');
const liquidityPhaseEngine = require('../liquidity_phase_transition_engine');

// Load the integrated analyzers
const quant19 = require('../institutional_19_quant_features');
const confluence = require('../confluence');
const usAnalyzer = require('../us_stock_analyzer');
const uaeAnalyzer = require('../uae_stock_analyzer');

test('FORENSIC DEEP 4 DEFECTS SUITE', async (t) => {

  // =========================================================================
  // DEFECT 1: Statistical Non-Stationarity & Concept Drift
  // =========================================================================
  await t.test('Defect 1: Concept Drift Engine detects CUSUM residual shifts & recalibrates weights', () => {
    // Generate synthetic candles with a structural regime change:
    // Period 1 (40 days): Steady uptrend, low volatility (daily returns +0.5% +/- 0.3%)
    // Period 2 (15 days): Violent volatility spike and negative returns (-1.5% +/- 2.5%)
    const candles = [];
    let p = 100.0;
    for (let i = 0; i < 40; i++) {
      const ret = 0.005 + (Math.sin(i) * 0.003);
      p *= (1 + ret);
      candles.push({ close: p, high: p * 1.008, low: p * 0.992, open: p * 0.998, volume: 1000000 });
    }
    for (let i = 0; i < 15; i++) {
      const ret = -0.015 + ((i % 2 === 0 ? 1 : -1) * 0.025);
      p *= (1 + ret);
      candles.push({ close: p, high: p * 1.03, low: p * 0.97, open: p * 1.01, volume: 3000000 });
    }

    const driftResult = conceptDriftEngine.detectStatisticalConceptDrift({
      symbol: 'TEST_STOCK',
      market: 'egx',
      candles,
      macroIndicators: { interestRateHike: true, fxDevaluationShock: false }
    });

    assert.ok(driftResult, 'Drift result should exist');
    assert.strictEqual(driftResult.isDriftDetected, true, 'Drift should be detected due to volatility/return residual shift');
    assert.ok(['MODERATE', 'SEVERE'].includes(driftResult.driftSeverity), 'Severity must be MODERATE or SEVERE');
    assert.ok(driftResult.volatilityRatio > 1.25, `Volatility ratio should be elevated, got ${driftResult.volatilityRatio}`);
    assert.ok(driftResult.recommendedWeights, 'Should provide recalibrated factor weights');
    assert.ok(driftResult.recommendedWeights.solvency >= 0.25, 'Solvency weight should be increased during monetary tightening');
  });

  // =========================================================================
  // DEFECT 2: Multi-Market Correlation Breakdown During Crises
  // =========================================================================
  await t.test('Defect 2: Crisis Correlation Engine detects Downside Co-Skewness & executes portfolio triage', () => {
    // 30 trading sessions where down-days exhibit near-perfect correlation (rho^- >= 0.85)
    const benchmarkSeries = [];
    const stockSeries = [];
    let bPrice = 1000.0;
    let sPrice = 50.0;

    for (let i = 0; i < 30; i++) {
      // 15 days of severe market selling
      const bRet = (i % 2 === 0) ? (-0.015 - (i * 0.001)) : +0.005;
      const sRet = (i % 2 === 0) ? (-0.014 - (i * 0.001)) : +0.004; // moves in lockstep on down days
      bPrice *= (1 + bRet);
      sPrice *= (1 + sRet);
      benchmarkSeries.push(bPrice);
      stockSeries.push(sPrice);
    }

    const crisisResult = crisisCorrelationEngine.evaluateCrisisCorrelation({
      market: 'egx',
      returnSeries: stockSeries,
      benchmarkSeries: benchmarkSeries,
      asOfDate: '2026-06-15',
      currentGrossExposurePct: 65.0,
      activePositions: [{ symbol: 'COMI', weightPct: 20 }, { symbol: 'TMGH', weightPct: 20 }, { symbol: 'FWRY', weightPct: 25 }]
    });

    assert.ok(crisisResult, 'Crisis result should exist');
    assert.strictEqual(crisisResult.isCrisisPanic, true, 'Downside correlation convergence must trigger isCrisisPanic');
    assert.ok(crisisResult.downsideCoSkewnessRho >= 0.80, `Downside rho- must be >= 0.80, got ${crisisResult.downsideCoSkewnessRho}`);
    assert.strictEqual(crisisResult.grossExposureClampPct, 25.0, 'Gross exposure must be clamped to <= 25%');
    assert.strictEqual(crisisResult.sovereignTBillSweepPct, 75.0, '75% must be swept to sovereign T-Bills/risk-free cash');
    assert.strictEqual(crisisResult.singleAssetPositionCeilingPct, 6.0, 'Single asset cap must compress to <= 6%');
    assert.strictEqual(crisisResult.unhedgedLongEntryFreeze, true, 'Unhedged long entries must be frozen');

    // Test sovereign crisis hedges whitelist
    assert.strictEqual(crisisCorrelationEngine.isCrisisHedge('GOLD', 'us'), true, 'GLD/Gold must be recognized as crisis hedge');
    assert.strictEqual(crisisCorrelationEngine.isCrisisHedge('AMOC', 'egx'), true, 'AMOC (Oil/Energy) must be recognized as hedge');
    assert.strictEqual(crisisCorrelationEngine.isCrisisHedge('FWRY', 'egx'), false, 'Tech growth stock FWRY is not a crisis hedge');
  });

  // =========================================================================
  // DEFECT 3: Latent Hidden Factor Overfitting (Curse of Dimensionality)
  // =========================================================================
  await t.test('Defect 3: Latent Factor Regularizer applies DSR penalty & 4-PC Elastic-Net shrinkage', () => {
    // Generate returns with random noise but with one artificially high-performing single indicator
    const returns = [];
    let p = 100.0;
    for (let i = 0; i < 60; i++) {
      const r = (Math.random() - 0.48) * 0.02;
      p *= (1 + r);
      returns.push(p);
    }

    // High raw score (88.0) driven purely by a single indicator (RSI=78) while other 3 components are dead
    const regularized = latentFactorRegularizer.regularizeHighDimensionalFactors({
      rawFeatures: {
        rsi: 78.0,
        stochRsi: 82.0,
        macd: -0.05,
        rvol: 0.8,
        volumeProfile: 0.1,
        solvencyRatio: 0.2,
        vpin: 0.55,
        score: 88.0
      },
      historicalReturns: returns,
      numTrials: 45,
      trackLength: 60
    });

    assert.ok(regularized, 'Regularized object must exist');
    assert.ok(regularized.deflatedSharpeRatio < 0.60, `DSR should penalize 45 trials, got ${regularized.deflatedSharpeRatio}`);
    assert.strictEqual(regularized.isSpuriousOverfit, true, 'Single-factor runaway must be flagged as spurious overfit');
    assert.ok(regularized.penaltyPoints > 0, 'Penalty points must be deducted');
    assert.ok(regularized.regularizedScore < 88.0, 'Score must be deflated from raw 88.0');
    assert.ok(regularized.activeComponentCount < 2, 'Should fail to confirm across at least 2 orthogonal PCs');
  });

  // =========================================================================
  // DEFECT 4: Liquidity-Regime Phase Transitions & Dry-Up Spreads
  // =========================================================================
  await t.test('Defect 4: Liquidity Phase Transition Engine detects spread blowouts & adds anti-wickout buffer', () => {
    // Scenario A: Normal liquidity session
    const normalResult = liquidityPhaseEngine.evaluateLiquidityPhaseTransition({
      symbol: 'COMI',
      market: 'egx',
      price: 90.0,
      targetPct: 15.0,
      stopLossPct: 4.5,
      currentSpreadPct: 0.35,
      medianSpread20Pct: 0.35,
      turnover20: 30000000,
      currentTurnover: 28000000,
      asOfDate: '2026-05-10'
    });

    assert.strictEqual(normalResult.isDryUpVeto, false, 'Normal liquidity should pass');
    assert.ok(normalResult.spreadExpansionRatio < 1.30, 'Spread expansion ratio should be close to 1.0');
    assert.ok(normalResult.bufferedStopLossPct > 4.5, 'Buffered stop should add spread buffer');

    // Scenario B: Ramadan / Pre-holiday liquidity drain with 2.2x spread expansion
    const dryUpResult = liquidityPhaseEngine.evaluateLiquidityPhaseTransition({
      symbol: 'THIN_STOCK',
      market: 'egx',
      price: 15.0,
      targetPct: 8.0,
      stopLossPct: 4.0,
      currentSpreadPct: 1.80, // expanded from 0.70%
      medianSpread20Pct: 0.70,
      turnover20: 4000000,
      currentTurnover: 1200000, // volume dropped 70%
      asOfDate: '2026-03-20' // Ramadan window
    });

    assert.strictEqual(dryUpResult.isDryUpVeto, true, 'Wide dry-up spread must trigger hard veto');
    assert.ok(dryUpResult.spreadExpansionRatio >= 1.75, `SER must be >= 1.75, got ${dryUpResult.spreadExpansionRatio}`);
    assert.ok(dryUpResult.isSeasonalDryUpWindow, 'March 2026 Ramadan window must be identified');
    assert.ok(dryUpResult.bufferedStopLossPct > 5.5, 'Anti-wickout buffer must be applied to stop');
  });

  // =========================================================================
  // INTEGRATION TESTS: Confluence & Multi-Market Analyzers
  // =========================================================================
  await t.test('Integration: Confluence masterScore and buildTradePlan enforce deep defect sieves', () => {
    // 1. Check exports in institutional_19_quant_features
    assert.ok(quant19.conceptDriftEngine, 'quant19 must export conceptDriftEngine');
    assert.ok(quant19.crisisCorrelationEngine, 'quant19 must export crisisCorrelationEngine');
    assert.ok(quant19.latentFactorRegularizer, 'quant19 must export latentFactorRegularizer');
    assert.ok(quant19.liquidityPhaseEngine, 'quant19 must export liquidityPhaseEngine');

    // 2. Check Kyle\'s lambda Gate 3c veto when spread is blown out
    const kylesResult = quant19.computeKylesLambda(
      [{ close: 10, open: 10, high: 10.2, low: 9.8, volume: 50000 }],
      { symbol: 'TEST', turnover: 500000, spreadPct: 2.5, medianSpread20Pct: 0.8 },
      10.0,
      4.0,
      'egx'
    );
    assert.strictEqual(kylesResult.isGate3cVeto, true, 'Gate 3c must trigger veto on dry-up spread expansion');
    assert.ok(kylesResult.liquidityPhaseAnalysis, 'liquidityPhaseAnalysis must be attached');

    // 3. Check confluence buildTradePlan
    const tradePlan = confluence.buildTradePlan({
      horizonInfo: { horizon: '2W', title: '2-Week Swing', holdDays: 10, targetDefaultPct: 15.0, stopLossPct: 4.5, targetMinPct: 10, targetMaxPct: 25 },
      px: 50.0,
      atrVal: 1.5,
      sym: 'COMI',
      row: { spreadPct: 0.35, medianSpread20Pct: 0.35, turnover: 25000000 },
      accountEquity: 500000
    });

    assert.ok(tradePlan, 'tradePlan must be generated');
    assert.ok(tradePlan.liquidityPhase, 'tradePlan must attach liquidityPhase');
    assert.strictEqual(tradePlan.liquidityPhase.isDryUpVeto, false, 'COMI liquid profile should pass liquidity phase check');
  });

  await t.test('Integration: US stock analyzer buildHorizonCard incorporates 4 deep engines', () => {
    const candidate = {
      symbol: 'AAPL',
      nameEn: 'Apple Inc.',
      nameAr: 'أبل',
      sector: 'Technology',
      close: 230.0,
      change: 1.5,
      volume: 45000000,
      rvol: 1.8,
      rsi: 58.0,
      ema20: 225.0,
      ema50: 220.0,
      atr: 3.5,
      timestamp: Date.now()
    };

    const card = usAnalyzer.buildHorizonCard(candidate, 'week');
    assert.ok(card, 'Card must be generated');
    assert.ok(card.conceptDrift !== undefined, 'Card must attach conceptDrift');
    assert.ok(card.crisisCorrelation !== undefined, 'Card must attach crisisCorrelation');
    assert.ok(card.latentFactorAnalysis !== undefined, 'Card must attach latentFactorAnalysis');
    assert.ok(card.liquidityPhase !== undefined, 'Card must attach liquidityPhase');
    assert.ok(card.halfKelly, 'Card must compute halfKelly sizing');
  });

  await t.test('Integration: UAE stock analyzer buildUAECard incorporates 4 deep engines', () => {
    const candidate = {
      symbol: 'EMAAR',
      nameEn: 'Emaar Properties PJSC',
      nameAr: 'إعمار العقارية',
      sector: 'Real Estate',
      price: 8.50,
      close: 8.50,
      change: 1.8,
      volume: 12000000,
      rvol: 1.6,
      rsi: 60.0,
      ema20: 8.30,
      ema50: 8.10,
      atr: 0.18,
      timestamp: Date.now()
    };

    const card = uaeAnalyzer.buildUAECard(candidate, 'week');
    assert.ok(card, 'Card must be generated');
    assert.ok(card.conceptDrift !== undefined, 'Card must attach conceptDrift');
    assert.ok(card.crisisCorrelation !== undefined, 'Card must attach crisisCorrelation');
    assert.ok(card.latentFactorAnalysis !== undefined, 'Card must attach latentFactorAnalysis');
    assert.ok(card.liquidityPhase !== undefined, 'Card must attach liquidityPhase');
    assert.ok(card.halfKelly, 'Card must compute halfKelly sizing');
  });

});
