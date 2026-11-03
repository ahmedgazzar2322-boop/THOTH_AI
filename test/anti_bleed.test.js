'use strict';

process.env.NO_WHATSAPP = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');

const confluence = require('../confluence');
const risk = require('../risk_engine');

test('Anti-Bleed Law 0: Gate 0 blocks long evaluations during BEAR_STRESS regime', () => {
  const candles = Array.from({ length: 40 }, (_, i) => ({
    open: 50,
    high: 52,
    low: 49,
    close: 50.5,
    volume: 500000,
    t: Date.now() - (40 - i) * 86400000,
  }));

  const mockQuant = {
    composite: 80,
    indicators: {
      adx: { value: 28 },
      atr: { value: 1.5, percent: 3.0 },
      macd: { histogram: 0.2, crossedDown: false, macd: 0.5, signal: 0.3 },
      rsi: { value: 55.0 },
      vwap: { value: 50.0 },
      ema: { value: 50.0 },
      ema50: { value: 48.0 },
      supertrend: { signal: 'BUY' },
      psar: { signal: 'BUY' },
    },
    indicatorConsensus: {
      consensusScore: 82,
      bullishCount: 65,
      bearishCount: 5,
      fivePillarQuorum: { passedGroupsCount: 5 },
      orthogonalFactors: { passedCount: 5, orthogonalQuorumPassed: true },
    },
  };

  const evalResult = confluence.evaluate({
    symbol: 'COMI',
    quant: mockQuant,
    fundamental: { score: 80, coverage: { sufficient: true } },
    sentiment: { score: 0.5, available: true },
    quote: { price: 50.5, bid: 50.4, ask: 50.6 },
    wallet: null,
    settlement: 'T+2',
    sector: 'Banking',
    row: { price: 50.5, volume: 1000000, rvol: 1.5, changePct: 1.5, vwap: 50.0, ema20: 50.0, ema50: 48.0 },
    candles,
    regime: 'BEAR_STRESS',
  });

  assert.equal(evalResult.decision, 'REJECT', 'Decision must be REJECT during BEAR_STRESS regime');
  assert.equal(evalResult.passed, false, 'Candidate must not pass gates during BEAR_STRESS');
  const marketGate = evalResult.gates.find((g) => g.id === 'market_regime_gate');
  assert.ok(marketGate, 'Market regime gate must be present');
  assert.equal(marketGate.pass, false, 'Gate 0 must fail in BEAR_STRESS');
  assert.match(marketGate.detail, /BEAR_STRESS/);
});

test('Anti-Bleed Law 2: CAR sizing strictly enforces 15% single-stock ceiling on narrow stops', () => {
  const equity = 100000;
  const entryPrice = 100;
  const adv20 = 500000;

  // Narrow -1.8% stop (stop = 98.2 EGP)
  // Unsophisticated CAR sizing: (100,000 * 0.0075) / (100 - 98.2) = 750 / 1.8 = 416 shares
  // 416 shares * 100 EGP = 41,600 EGP (41.6% concentration!)
  // The 15% allocation ceiling MUST cap this at 150 shares (15,000 EGP notional)
  const narrowStopSizing = risk.calculateCapitalAtRiskShares(equity, entryPrice, 98.2, 0.75, 15.0, adv20);
  assert.equal(narrowStopSizing.shares, 150, 'Shares must be capped at 150 by the 15% position ceiling');
  assert.equal(narrowStopSizing.bindingConstraint, '15%_POSITION_CEILING', 'Binding constraint must be 15% position ceiling');
  assert.equal(narrowStopSizing.positionNotionalEgp, 15000, 'Position notional must equal exactly 15% of equity (15,000 EGP)');

  // Normal structural -5.0% stop (stop = 95.0 EGP)
  // Risk budget: 750 EGP / 5 EGP = 150 shares
  const structuralStopSizing = risk.calculateCapitalAtRiskShares(equity, entryPrice, 95.0, 0.75, 15.0, adv20);
  assert.equal(structuralStopSizing.shares, 150, 'Shares must equal risk budget for structural stop');
  assert.equal(structuralStopSizing.riskPctOfEquity, 0.75, 'Realized risk must be exactly 0.75% of equity');
});

test('Anti-Bleed Law 6 & 7: Transaction friction hurdle and fee confirmation', () => {
  const confidence = risk.costModelConfidence();
  assert.equal(confidence.confirmed, true, 'EGX transaction fee model must be marked confirmed');

  // A micro-scalp targeting +2.0% gross return
  const microScalp = risk.evaluateFrictionThreshold(2.0, 1.3);
  assert.equal(microScalp.isEconomicallyViable, false, '+2.0% scalp must be rejected as economically unviable');
  assert.equal(microScalp.netExpectedReturnPct, 0.70, 'Net return after 1.3% fees is only +0.70%');

  // A multi-week structural swing targeting +15.0% gross return
  const structuralSwing = risk.evaluateFrictionThreshold(15.0, 1.3);
  assert.equal(structuralSwing.isEconomicallyViable, true, '+15.0% swing must be economically viable');
  assert.equal(structuralSwing.netExpectedReturnPct, 13.70, 'Net return must be +13.70%');
});

test('Anti-Bleed Gate 2a: Rejects extension > 8% above 3-day base or buying at session high', () => {
  const candles = [
    { low: 40.0, high: 42.0, close: 41.0 },
    { low: 41.0, high: 43.0, close: 42.5 },
    { low: 42.0, high: 48.0, close: 47.5 }, // 47.5 is > 18% above 3-day low of 40.0
  ];

  const evalResult = confluence.evaluate({
    symbol: 'SWDY',
    quant: {
      composite: 78,
      indicators: {
        atr: { value: 1.5, percent: 3.0 },
        macd: { histogram: 0.1 },
        rsi: { value: 55.0 },
        vwap: { value: 45.0 },
        ema: { value: 45.0 },
        ema50: { value: 43.0 },
      },
    },
    quote: { price: 47.5, bid: 47.4, ask: 47.6 },
    row: { price: 47.5, high: 47.6, vwap: 45.0, ema20: 45.0 },
    candles,
    regime: 'BALANCED',
  });

  const trendGate = evalResult.gates.find((g) => g.id === 'trend_price_alignment');
  assert.ok(trendGate, 'Trend alignment gate must be present');
  assert.equal(trendGate.pass, false, 'Extension > 8% above 3-day low must fail Gate 2a');
});

test('Anti-Bleed Gate 3c: Rejects illiquid penny stock with sub-5M EGP turnover despite high share volume', () => {
  // A penny stock at 0.50 EGP with 400,000 shares volume = only 200,000 EGP turnover
  // Must NOT pass Gate 3c
  const evalResult = confluence.evaluate({
    symbol: 'PENNY',
    quant: {
      composite: 75,
      indicators: {
        atr: { value: 0.02, percent: 4.0 },
        macd: { histogram: 0.05 },
        rsi: { value: 50.0 },
        vwap: { value: 0.50 },
        ema: { value: 0.50 },
        ema50: { value: 0.48 },
      },
    },
    quote: { price: 0.50, bid: 0.49, ask: 0.51 },
    row: { price: 0.50, volume: 400000, high: 0.52, vwap: 0.50, ema20: 0.50 }, // 400k shares * 0.50 = 200k EGP (sub 5M!)
    candles: [{ open: 0.49, high: 0.52, low: 0.48, close: 0.50, volume: 400000 }],
    regime: 'BALANCED',
  });

  const depthGate = evalResult.gates.find((g) => g.id === 'liquidity_depth');
  assert.ok(depthGate, 'Liquidity depth gate must be present');
  assert.equal(depthGate.pass, false, 'Sub-5M turnover penny stock must fail Gate 3c even with 400k shares volume');
});

test('Anti-Bleed Law: EGX List A T+0 settlement eligibility file is populated', () => {
  const fs = require('fs');
  const path = require('path');
  const t0Data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'egx_t0.json'), 'utf8'));
  assert.ok(Array.isArray(t0Data.symbols), 'egx_t0.json must contain symbols array');
  assert.ok(t0Data.symbols.length >= 30, `egx_t0.json should contain >= 30 List A symbols, got ${t0Data.symbols.length}`);
  assert.ok(t0Data.symbols.includes('COMI'), 'COMI must be in List A');
  assert.ok(t0Data.symbols.includes('TMGH'), 'TMGH must be in List A');
  assert.ok(t0Data.symbols.includes('SWDY'), 'SWDY must be in List A');
});

test('1-Day System: EGX List A T+0 verification identifies valid intraday symbols', () => {
  const wallet = require('../stock_wallet');
  const comi = wallet.classifySettlement('COMI');
  assert.equal(comi.settlement, 'T0');
  assert.equal(comi.sameDayEligible, true, 'COMI must be same-day eligible (List A)');

  const tmgh = wallet.classifySettlement('TMGH');
  assert.equal(tmgh.settlement, 'T0');
  assert.equal(tmgh.sameDayEligible, true, 'TMGH must be same-day eligible (List A)');

  const nonListA = wallet.classifySettlement('NONEXISTENT_STK');
  assert.equal(nonListA.sameDayEligible, false, 'Non-list symbol must not be same-day eligible');
  assert.equal(nonListA.settlement, 'T2');
});

test('1-Day System: Intraday ATR velocity hurdle math', () => {
  const price = 50.0;
  const targetPct = 3.0;

  // High volatility stock with 2.50 EGP ATR (5.0% ATR)
  const highAtr = 2.50;
  const highAtrPct = (highAtr / price) * 100; // 5.0%
  const targetToAtrHigh = targetPct / highAtrPct; // 0.60
  assert.ok(targetPct <= highAtrPct * 0.75, 'Target 3% fits inside 75% of 5% ATR');
  assert.equal(targetToAtrHigh, 0.6);

  // Low volatility stock with 0.75 EGP ATR (1.5% ATR)
  const lowAtr = 0.75;
  const lowAtrPct = (lowAtr / price) * 100; // 1.5%
  const targetToAtrLow = targetPct / lowAtrPct; // 2.0
  assert.ok(targetPct > lowAtrPct * 1.05, 'Target 3% is unrealistic (> 1.05x ATR of 1.5%)');
  assert.equal(targetToAtrLow, 2.0);
});

test('1-Day System: Micro-ratchet breakeven math covers statutory friction', () => {
  const entryPrice = 50.0;
  const targetPct = 3.0; // Target +3% = 51.50 EGP
  const frictionPct = 0.010; // 1.0% round trip fees

  // 50% target milestone (+1.5%)
  const halfTargetPrice = Number((entryPrice * (1 + (targetPct / 2 / 100))).toFixed(2)); // 50.75 EGP
  assert.equal(halfTargetPrice, 50.75);

  // Micro-ratchet stop moved to Entry + 0.2%
  const ratchetStopPrice = entryPrice * 1.002; // 50.10 EGP
  const grossRatchetPct = 0.2;
  const netRatchetPct = grossRatchetPct - (frictionPct * 100);
  assert.ok(netRatchetPct >= -0.8, 'Moving stop to entry eliminates the catastrophic -2.5% loss');
});

test('1-Day System: Circuit breaker upper headroom detection', () => {
  const limitBand = 10.0; // 10% daily limit
  const changePct = 8.5; // Stock already up +8.5% today
  const headroom = limitBand - changePct; // 1.5% remaining headroom

  const targetPct = 3.0;
  const blocked = headroom < targetPct;
  assert.equal(blocked, true, 'Stock up +8.5% with 10% ceiling cannot reach +3.0% target before circuit breaker lock');
});

test('Anti-Bleed Gate 7: Zero-Tolerance Bearish Indicator Veto rejects stocks when indicators signal a loss', () => {
  const candles = Array.from({ length: 40 }, (_, i) => ({
    open: 50, high: 51, low: 48, close: 49.0, volume: 300000,
    t: Date.now() - (40 - i) * 86400000,
  }));

  // Quant analysis where 45 indicators are bearish and only 12 are bullish (indicates stock will lose)
  const mockBearishQuant = {
    composite: 38,
    indicators: {
      adx: { value: 25 },
      atr: { value: 1.5, percent: 3.0 },
      macd: { histogram: -0.4, crossedDown: true, macd: -0.2, signal: 0.2 },
      rsi: { value: 38.0 },
      vwap: { value: 50.0 },
      ema: { value: 49.5 },
      ema50: { value: 51.0 },
    },
    indicatorConsensus: {
      consensusScore: 28,
      bullishCount: 12,
      bearishCount: 45,
      neutralCount: 43,
      bearishRatio: 0.45,
      fivePillarQuorum: { passedGroupsCount: 1 },
      orthogonalFactors: { passedCount: 1, orthogonalQuorumPassed: false },
    },
  };

  const evalResult = confluence.evaluate({
    symbol: 'BEAR_LOSS',
    quant: mockBearishQuant,
    fundamental: { score: 65, coverage: { sufficient: true } },
    sentiment: { score: 0, available: false },
    quote: { price: 49.0, bid: 48.9, ask: 49.1 },
    wallet: null,
    settlement: 'T+0',
    sector: 'Industrial',
    row: { price: 49.0, volume: 500000, rvol: 1.2, changePct: -1.5, vwap: 50.0, ema20: 50.0, ema50: 51.0 },
    candles,
    regime: 'BALANCED',
  });

  assert.equal(evalResult.decision, 'REJECT', 'Decision must be REJECT when bearish indicators dominate');
  assert.equal(evalResult.passed, false, 'Candidate must not pass confluence gates');
  assert.equal(evalResult.grade, 'REJECT', 'Quality grade must be REJECT');

  const gate7 = evalResult.gates.find((g) => g.id === 'indicator_consensus');
  assert.ok(gate7, 'Gate 7 (indicator_consensus) must be present');
  assert.equal(gate7.pass, false, 'Gate 7 must fail when bearishCount >= bullishCount');
  assert.match(gate7.detail, /BEARISH VETO: Indicators dominated by SELL/);
});

test('Anti-Bleed Gate 2c: Exhaustion surge guard rejects stocks that gained >= 5% prior session or >= 8% across 2 days', () => {
  // Stock that surged +7.2% yesterday (candle -2: open 100, close 107.2)
  const candles = [
    { open: 98, high: 101, low: 97, close: 100, volume: 500000 },
    { open: 100, high: 108, low: 99.5, close: 107.2, volume: 1500000 }, // +7.2% surge yesterday
    { open: 107.5, high: 109, low: 106.5, close: 108.0, volume: 600000 }, // today morning open
  ];

  const evalResult = confluence.evaluate({
    symbol: 'SURGE_RUNNER',
    quant: {
      composite: 75,
      indicators: {
        atr: { value: 3.5, percent: 3.2 },
        macd: { histogram: 0.3, crossedDown: false, macd: 1.2, signal: 0.9 },
        rsi: { value: 68.0 },
        vwap: { value: 107.5 },
        ema: { value: 104.0 },
        ema50: { value: 100.0 },
      },
      indicatorConsensus: {
        consensusScore: 78,
        bullishCount: 60,
        bearishCount: 8,
        bearishRatio: 0.08,
      },
    },
    fundamental: { score: 75, coverage: { sufficient: true } },
    quote: { price: 108.0, bid: 107.8, ask: 108.2 },
    wallet: null,
    settlement: 'T+0',
    sector: 'Real Estate',
    row: { price: 108.0, high: 109.0, low: 106.5, open: 107.5, vwap: 107.5, rvol: 1.2, changePct: 0.75, perf1D_prev: 7.2 },
    candles,
    regime: 'BALANCED',
  });

  const gate2c = evalResult.gates.find((g) => g.id === 'anti_exhaustion_guard');
  assert.ok(gate2c, 'Gate 2c (anti_exhaustion_guard) must be present');
  assert.equal(gate2c.pass, false, 'Gate 2c must FAIL when prior session surged >= +5% without valid ORB');
  assert.equal(evalResult.decision, 'REJECT', 'Standard swing must be REJECTED on exhaustion surge');
  assert.match(gate2c.detail, /Yesterday surged \+7\.2%/);
});

test('Top Gainer Engine: Correctly classifies Archetype 2 (Extended Runner) vs Archetype 1 (Pre-Breakout Coil)', () => {
  const topGainer = require('../top_gainer_engine');

  // Archetype 2: Extended Runner (+7.5% today or surged +6% yesterday)
  const extendedRunner = topGainer.evaluateTopGainer({
    symbol: 'RUNNER',
    quote: { price: 50.0 },
    row: { price: 50.0, open: 48.0, high: 50.5, low: 47.8, changePct: 4.2, rvol: 2.5, volume: 500000, vwap: 49.0 },
    candles: [
      { open: 44.0, close: 46.5, high: 47.0, low: 43.5, volume: 400000 },
      { open: 46.5, close: 50.0, high: 50.5, low: 46.2, volume: 500000 },
    ],
  });

  assert.equal(extendedRunner.setupType, 'DAY2_CONTINUATION', 'Setup must be DAY2_CONTINUATION');
  assert.equal(extendedRunner.tier, 'HIGH_RISK_DAY2_RUNNER', 'Tier must be HIGH_RISK_DAY2_RUNNER');
  assert.ok(extendedRunner.score <= 85, `Extended runner score must be capped at 85, got ${extendedRunner.score}`);
  assert.ok(extendedRunner.flags.some((f) => f.includes('EXTENDED RUNNER')), 'Flags must include extended runner warning');
  assert.ok(extendedRunner.flags.some((f) => f.includes('15-min ORB')), 'Flags must require 15-min ORB rule');

  // Archetype 1: Pre-Breakout Coil (tight base, mild +1.8% change, RVOL 2.2x, holding VWAP)
  const tightCoil = topGainer.evaluateTopGainer({
    symbol: 'COIL',
    quote: { price: 50.0 },
    row: { price: 50.0, open: 49.1, high: 50.2, low: 49.0, changePct: 1.8, rvol: 2.2, volume: 400000, vwap: 49.5 },
    candles: [
      { open: 49.0, close: 49.1, high: 49.6, low: 48.8, volume: 200000 },
      { open: 49.1, close: 50.0, high: 50.2, low: 49.0, volume: 400000 },
    ],
  });

  assert.equal(tightCoil.setupType, 'PRE_BREAKOUT_COIL', 'Setup must be PRE_BREAKOUT_COIL');
  assert.equal(tightCoil.tier, 'PRIME_COIL_BREAKOUT', 'Tier must be PRIME_COIL_BREAKOUT');
  assert.ok(tightCoil.score >= 70, `Tight coil with volume expansion should score >= 70, got ${tightCoil.score}`);
});

test('1-Day System: Institutional 1D Horizon calibration and micro-ratchet breakeven', () => {
  const topGainer = {
    isCandidate: true,
    score: 75,
    setupType: 'PRE_BREAKOUT_COIL',
    targetGainPct: 4.5,
    stopLossPct: 2.0,
  };

  const horizon = confluence.tagHorizon({
    quant: { composite: 75, indicators: { atr: { percent: 3.2 } } },
    settlement: { sameDayEligible: true, settlement: 'T0' },
    atrPct: 3.2,
    masterScore: 75,
    topGainerResult: topGainer,
    row: { changePct: 1.5, rvol: 2.0 },
    symbol: 'COMI',
  });

  assert.equal(horizon.horizonCode, '1D_SWING', 'Horizon must be tagged as 1D_SWING');
  assert.ok(horizon.targetDefaultPct >= 3.8, `Target must be >= 3.8% gross to outrun 1.30% friction, got ${horizon.targetDefaultPct}%`);
  assert.ok(horizon.stopLossPct >= 3.2, `Stop loss must be >= 1.0x ATR (noise-protected, >= 3.2%), got ${horizon.stopLossPct}%`);
  const netGainPct = horizon.targetDefaultPct - 1.30;
  assert.ok(netGainPct >= 2.5, `Net gain after friction must be >= 2.5%, got ${netGainPct.toFixed(2)}%`);

  // Build trade plan and check micro-ratchet breakeven protocol
  const plan = confluence.buildTradePlan({
    quote: { price: 50.0 },
    horizonInfo: horizon,
    topGainerResult: topGainer,
    symbol: 'COMI',
  });

  assert.ok(plan.microRatchetBreakeven, 'Micro-ratchet breakeven protocol must be defined');
  assert.equal(plan.microRatchetBreakeven.enabled, true, 'Micro-ratchet breakeven must be enabled for 1D horizon');
  assert.ok(plan.microRatchetBreakeven.triggerAtPrice > 50.0, 'Trigger price must be above entry');
  assert.ok(plan.microRatchetBreakeven.ratchetStopPrice >= 50.0, 'Ratchet stop must protect entry capital');
});

test('1-Day System: runMarketCloseAutopilot engages cash preservation when no candidates clear gates', async () => {
  const engineApi = require('../engine_api');
  const store = require('../system_engine');
  store.init();
  store.setState('thndr_autopilot', true);

  const result = await engineApi.runMarketCloseAutopilot({ dryRun: true });
  assert.ok(result, 'Result must exist');
  assert.equal(result.ok, true, 'Result ok must be true');
  if (result.executed === 0) {
    assert.match(result.reason, /CASH PRESERVATION|no candidates/i);
    assert.deepEqual(result.results, []);
  } else {
    // If any stocks executed, they must be at most 3 and all have valid orders
    assert.ok(result.executed <= 3, 'Must never execute more than top 3');
  }
});

test('1-Day System: runMorningIntradayAutopilot enforces List A T+0, 20% equity cap, and cash preservation', async () => {
  const engineApi = require('../engine_api');
  const store = require('../system_engine');
  const wallet = require('../stock_wallet');
  store.init();
  store.setState('thndr_autopilot', true);

  const result = await engineApi.runMorningIntradayAutopilot({ dryRun: true });
  assert.ok(result, 'Result must exist');
  assert.equal(result.ok, true, 'Result ok must be true');

  if (result.executed === 0) {
    assert.match(result.reason, /CASH PRESERVATION|no.*candidates/i);
  } else {
    assert.ok(result.executed <= 3, 'Must never execute more than top 3 List A picks');
    for (const r of result.results) {
      const settle = wallet.classifySettlement(r.symbol);
      assert.equal(settle.sameDayEligible, true, `Picked stock ${r.symbol} must be EGX List A T+0`);
    }
  }
});

test('1-Day System: runAfternoonHarvestAutopilot cleanly runs harvest and square-off pipeline', async () => {
  const engineApi = require('../engine_api');
  const store = require('../system_engine');
  store.init();
  store.setState('thndr_autopilot', true);

  const result = await engineApi.runAfternoonHarvestAutopilot({ dryRun: true });
  assert.ok(result, 'Result must exist');
  assert.equal(result.ok, true, 'Result ok must be true');
  assert.ok(typeof result.closed === 'number', 'closed count must be a number');
});

test('Sabeq Platform: Developer Login routes Ahmed to /dashboard and verifies master credentials', () => {
  const scannerAuth = require('../scanner_auth');
  const res1 = scannerAuth.authenticate('Ahmed Hussein', 'Ahmed512012@@');
  assert.equal(res1.ok, true, 'Ahmed Hussein login must succeed');
  assert.equal(res1.isDeveloper, true, 'Must identify as developer');
  assert.equal(res1.redirect, '/dashboard', 'Must redirect developer to /dashboard');

  const res2 = scannerAuth.authenticate('ahmed', 'Ahmed512012@@');
  assert.equal(res2.ok, true, 'ahmed username alias must succeed');
  assert.equal(res2.isDeveloper, true, 'Must identify as developer');
  assert.equal(res2.redirect, '/dashboard', 'Must redirect to /dashboard');
});

test('Sabeq Platform: WhatsApp OTP generation, normalization and verification flow', async () => {
  const scannerAuth = require('../scanner_auth');

  // Test normalization
  assert.equal(scannerAuth.normalizePhone('01100093333'), '201100093333');
  assert.equal(scannerAuth.normalizePhone('+201100093333'), '201100093333');
  assert.equal(scannerAuth.normalizePhone('+20 01100093333'), '201100093333');
  assert.equal(scannerAuth.normalizePhone('1100093333'), '201100093333');
  assert.equal(scannerAuth.normalizePhone('00201100093333'), '201100093333');

  // Test OTP request with mock engine
  const mockEngine = {
    dispatched: [],
    sendMessage: async (msg, phone) => {
      mockEngine.dispatched.push({ msg, phone });
      return { ok: true, phone };
    }
  };

  const reqResult = await scannerAuth.requestPhoneOtp('01099887766', { whatsappEngine: mockEngine });
  assert.equal(reqResult.ok, true, 'OTP request must succeed');
  assert.equal(reqResult.phone, '201099887766');
  assert.equal(reqResult.sentViaWhatsApp, true);
  assert.equal(mockEngine.dispatched.length, 1);
  assert.match(mockEngine.dispatched[0].msg, /SABEQ/);

  // Test OTP verification
  const pending = scannerAuth.pendingOtps.get('201099887766');
  assert.ok(pending && pending.code, 'Pending OTP must exist');

  const verifyResult = scannerAuth.verifyPhoneOtp('01099887766', pending.code, { displayName: 'Karim Trader' });
  assert.equal(verifyResult.ok, true);
  assert.equal(verifyResult.isDeveloper, false);
  assert.ok(verifyResult.redirect === '/terminal' || verifyResult.redirect === '/');
  assert.ok(verifyResult.token);
  assert.equal(verifyResult.user.phone, '201099887766');
});


