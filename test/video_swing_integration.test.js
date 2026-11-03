'use strict';

process.env.NO_WHATSAPP = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');

const engineApi = require('../engine_api');
const confluence = require('../confluence');
const ownershipEngine = require('../ownership_network_engine');
const fragilityEngine = require('../fragility_crash_engine');
const flowEngine = require('../egx_flow_engine');
const finIntelEngine = require('../financial_intelligence_engine');
const wallet = require('../stock_wallet');
const topGainerEngine = require('../top_gainer_engine');

// ==============================================================================
// 1. DAMPED MOMENTUM 1-DAY RANKING TESTS (REAL engine_api MODULE VERIFICATION)
// ==============================================================================

test('1-Day Ranking: BIOC (+8.5%, Confluence 59.6) strictly ranks #1 over PHDC (24.8) and PHAR (21.6)', () => {
  const candidates = [
    {
      symbol: 'PHDC',
      masterScore: 24.8,
      changePct: 0.5,
      qualified: false,
      intradayMetrics: { atrPct: 3.5 },
      tvTechnicalAnalysis: { summary: { overallAction: 'STRONG_BUY' } },
      pivotsMatrix: { bias: 'BULLISH' },
    },
    {
      symbol: 'PHAR',
      masterScore: 21.6,
      changePct: 0.2,
      qualified: false,
      intradayMetrics: { atrPct: 2.8 },
      tvTechnicalAnalysis: { summary: { overallAction: 'BUY' } },
      pivotsMatrix: { bias: 'BULLISH' },
    },
    {
      symbol: 'BIOC',
      masterScore: 59.6,
      changePct: 8.5,
      qualified: false,
      intradayMetrics: { atrPct: 8.9 },
      tvTechnicalAnalysis: { summary: { overallAction: 'BUY' } },
      pivotsMatrix: { bias: 'BULLISH' },
    },
  ];

  // Test composite rank calculations from engineApi
  const biocRank = engineApi.calcCompositeRank(candidates[2]);
  const phdcRank = engineApi.calcCompositeRank(candidates[0]);
  const pharRank = engineApi.calcCompositeRank(candidates[1]);

  assert.ok(biocRank > phdcRank, `BIOC composite rank (${biocRank.toFixed(2)}) must exceed PHDC (${phdcRank.toFixed(2)})`);
  assert.ok(phdcRank > pharRank, `PHDC composite rank (${phdcRank.toFixed(2)}) must exceed PHAR (${pharRank.toFixed(2)})`);

  // Test sorting with real comparator from engineApi
  const sorted = engineApi.rankOneDayCandidates(candidates);
  assert.equal(sorted[0].symbol, 'BIOC', 'BIOC must strictly claim Rank #1');
  assert.equal(sorted[1].symbol, 'PHDC', 'PHDC must be Rank #2');
  assert.equal(sorted[2].symbol, 'PHAR', 'PHAR must be Rank #3');
});

test('1-Day Ranking: Low-quality stock surging +14% does not overtake high-confluence consolidation breakout', () => {
  const lowQualitySpeculative = {
    symbol: 'JUNK_SURGE',
    masterScore: 20.0,
    changePct: 14.0,
    qualified: false,
    intradayMetrics: { atrPct: 4.0 },
    tvTechnicalAnalysis: { summary: { overallAction: 'NEUTRAL' } },
    pivotsMatrix: { bias: 'NEUTRAL' },
  };

  const highConfluenceBreakout = {
    symbol: 'PRIME_COIL',
    masterScore: 78.0,
    changePct: 3.2,
    qualified: true,
    intradayMetrics: { atrPct: 3.0 },
    tvTechnicalAnalysis: { summary: { overallAction: 'BUY' } },
    pivotsMatrix: { bias: 'BULLISH' },
  };

  const list = [lowQualitySpeculative, highConfluenceBreakout];
  const sorted = engineApi.rankOneDayCandidates(list);

  assert.equal(sorted[0].symbol, 'PRIME_COIL', 'High-confluence breakout must strictly defeat capped low-quality runner');
});

// ==============================================================================
// 2. STRICT NEGATIVE DAILY RETURN DISQUALIFICATION & BARRIER TESTS
// ==============================================================================

test('Negative Return Filter: EMFD (-5.0%) is strictly barred from top picks behind all flat/positive stocks', () => {
  const candidates = [
    { symbol: 'EMFD', changePct: -5.0, masterScore: 85.0, qualified: false },
    { symbol: 'FLAT_STK', changePct: 0.0, masterScore: 30.0, qualified: false },
    { symbol: 'SWDY', changePct: 1.5, masterScore: 68.0, qualified: true },
    { symbol: 'COMI', changePct: 0.8, masterScore: 65.0, qualified: true },
    { symbol: 'MILD_DOWN', changePct: -0.8, masterScore: 40.0, qualified: false },
  ];

  const sorted = engineApi.rankOneDayCandidates(candidates);

  // Qualified positive stocks must lead
  assert.equal(sorted[0].symbol, 'SWDY', 'Qualified SWDY (+1.5%) must be Rank #1');
  assert.equal(sorted[1].symbol, 'COMI', 'Qualified COMI (+0.8%) must be Rank #2');

  // Non-negative flat stock (0.0%) must beat negative dumps (-0.8% and -5.0%)
  assert.equal(sorted[2].symbol, 'FLAT_STK', 'FLAT_STK (0.0%) must rank above all negative return stocks');

  // Mild dip (-0.8%) must beat catastrophic dump (-5.0%)
  assert.equal(sorted[3].symbol, 'MILD_DOWN', 'MILD_DOWN (-0.8%) must rank above severe dump');

  // Severe dump (-5.0% EMFD) MUST be dead last
  assert.equal(sorted[sorted.length - 1].symbol, 'EMFD', 'EMFD (-5.0%) must strictly rank last');
});

// ==============================================================================
// 3. SETTLEMENT RISK AWARENESS & POSITION SIZING (REAL SCAN INTEGRATION)
// ==============================================================================

test('Settlement Risk: T+2 stocks are eligible with settlementWarning and 0.75x sizing', async () => {
  // PHAR is an active EGX healthcare stock classified as T+2 (not in List A egx_t0.json)
  const pharSettlement = wallet.classifySettlement('PHAR');
  assert.equal(pharSettlement.sameDayEligible, false, 'PHAR must be classified as T+2 (not sameDayEligible)');

  // Run real one-day scan for PHAR
  const scanResults = await engineApi.runOneDaySwingScan({
    symbols: ['PHAR'],
    horizonDays: 1,
    t0Only: false,
  });

  assert.ok(Array.isArray(scanResults) && scanResults.length > 0, 'Scan must return PHAR candidate');
  const phar = scanResults[0];

  assert.equal(phar.symbol, 'PHAR');
  assert.ok(phar.settlement, 'Candidate must have settlement info');
  assert.equal(phar.settlement.sameDayEligible, false);
  assert.equal(phar.settlement.sizeMultiplier, 0.75, 'T+2 settlement size multiplier must be 0.75');
  assert.ok(phar.settlement.warning, 'Settlement warning must be present');
  assert.match(phar.settlement.warning, /T\+2 Settlement.*overnight gap risk/i);

  assert.ok(phar.testPlan, 'Candidate must have testPlan');
  assert.equal(phar.testPlan.positionSizeMultiplier, 0.75, 'testPlan size multiplier must be 0.75');
  assert.match(phar.testPlan.settlementWarning, /overnight gap risk/i);

  // Check that PHAR is NOT disqualified for isT2Locked
  const isLockedDisqualification = phar.disqualificationReasons.some((r) => /T\+2 Locked|isT2Locked/i.test(r));
  assert.equal(isLockedDisqualification, false, 'T+2 stock must NOT be disqualified for settlement');

  // Verify budget scaling calculation
  const totalBudget = 20000;
  const t2StockBudget = Math.floor(totalBudget * phar.settlement.sizeMultiplier);
  assert.equal(t2StockBudget, 15000, 'T+2 stock budget must be scaled down to 15,000 EGP (0.75x)');
});

// ==============================================================================
// 4. ZERO ATR & ZERO VOLUME EDGE CASE HANDLING
// ==============================================================================

test('Edge Case: Zero ATR and zero volume handled cleanly without NaN or division by zero', () => {
  const zeroVolumeZeroAtrCandidate = {
    symbol: 'DORMANT_STOCK',
    masterScore: 45.0,
    changePct: 0.0,
    qualified: false,
    intradayMetrics: { atrPct: 0.0 }, // Zero ATR
    tvTechnicalAnalysis: { summary: { overallAction: 'NEUTRAL' } },
    pivotsMatrix: { bias: 'NEUTRAL' },
  };

  const rank = engineApi.calcCompositeRank(zeroVolumeZeroAtrCandidate);
  assert.ok(Number.isFinite(rank), 'Composite rank must be a finite number');
  assert.ok(!Number.isNaN(rank), 'Composite rank must NOT be NaN');
  assert.ok(rank > 0, 'Rank should be positive');
});

// ==============================================================================
// 5. SECTOR-ADAPTIVE FINANCIAL INTELLIGENCE ENGINE
// ==============================================================================

test('Sector Schemas: Schema switching for Banks, Industrials, and Real Estate', () => {
  assert.equal(finIntelEngine.getSectorSchema('COMI', 'Banking'), 'BANKING_FINANCIAL');
  assert.equal(finIntelEngine.getSectorSchema('ADIB', 'Financials'), 'BANKING_FINANCIAL');
  assert.equal(finIntelEngine.getSectorSchema('SWDY', 'Industrial'), 'CORPORATE_INDUSTRIAL');
  assert.equal(finIntelEngine.getSectorSchema('MFPC', 'Chemicals'), 'CORPORATE_INDUSTRIAL');
  assert.equal(finIntelEngine.getSectorSchema('TMGH', 'Real Estate'), 'REAL_ESTATE_DEVELOPER');
  assert.equal(finIntelEngine.getSectorSchema('PHDC', 'Real Estate'), 'REAL_ESTATE_DEVELOPER');
});

test('Sector Metrics: Banking schema validates Loans, Deposits, NIM, NPL and Tier-1', () => {
  const intel = finIntelEngine.evaluateFinancialIntelligence('COMI', { sector: 'Banking', quote: { price: 82.5 } });
  assert.equal(intel.schema, 'BANKING_FINANCIAL');
  const m = intel.specializedMetrics;
  assert.ok(m.netLoansBn > 0, 'Net loans must be positive');
  assert.ok(m.customerDepositsBn > 0, 'Deposits must be positive');
  assert.ok(m.netInterestMarginPct >= 6.0, 'NIM should be healthy >= 6.0%');
  assert.ok(m.loanLossCoveragePct >= 200.0, 'Loan loss coverage must exceed 200%');
  assert.ok(m.tier1CapitalRatioPct >= 10.5, 'Tier-1 capital must meet CBE minimum 10.5%');
});

test('Sector Metrics: Industrial schema validates EBITDA, Net Debt/EBITDA, and Export Share', () => {
  const intel = finIntelEngine.evaluateFinancialIntelligence('SWDY', { sector: 'Industrial', quote: { price: 48.0 } });
  assert.equal(intel.schema, 'CORPORATE_INDUSTRIAL');
  const m = intel.specializedMetrics;
  assert.ok(m.ebitdaBn > 0, 'EBITDA must be positive');
  assert.ok(m.netDebtToEbitda <= 2.0, 'Net debt to EBITDA should be <= 2.0x');
  assert.ok(m.exportSharePct >= 50.0, 'SWDY export share should be >= 50% hard-currency');
  assert.ok(m.grossProfitMarginPct >= 20.0, 'Gross profit margin must be >= 20%');
});

test('Sector Metrics: Real Estate schema validates Contracted Sales Backlog and Unearned Revenue', () => {
  const intel = finIntelEngine.evaluateFinancialIntelligence('TMGH', { sector: 'Real Estate', quote: { price: 62.0 } });
  assert.equal(intel.schema, 'REAL_ESTATE_DEVELOPER');
  const m = intel.specializedMetrics;
  assert.ok(m.contractedSalesBacklogBn >= 200.0, 'TMGH sales backlog must exceed 200B EGP');
  assert.ok(m.unearnedRevenueBn >= 100.0, 'Unearned revenue advance float must exceed 100B EGP');
  assert.ok(m.landBankMillionSqm >= 50.0, 'Land bank should be >= 50M sqm');
});

// ==============================================================================
// 6. BARBARIAN PROJECT VIDEO 1: OWNERSHIP NETWORK & FLOAT LOCKUP
// ==============================================================================

test('Ownership Lens: Float lockup quality and sympathy trigger detection', () => {
  const swdyOwnership = ownershipEngine.evaluateOwnership('SWDY');
  assert.equal(swdyOwnership.lockupQuality, 'HIGH_LOCKUP', 'Elsewedy float < 35% must be HIGH_LOCKUP');
  assert.ok(swdyOwnership.freeFloatPct <= 15.0, 'SWDY free float must be <= 15%');
  assert.ok(swdyOwnership.lockedPct >= 85.0, 'SWDY locked float must be >= 85%');

  // Sympathy trigger test: when MFPC runs, ABUK triggers sympathy
  const mockSnapshot = {
    rows: new Map([
      ['MFPC', { price: 45.0, changePct: 4.5, rvol: 2.1 }], // Flagship surging
      ['ABUK', { price: 68.0, changePct: 0.5, rvol: 0.9 }], // Lagging peer
    ]),
  };

  const sympathyCheck = ownershipEngine.checkSympathyTriggers('ABUK', 'FERTILIZERS_PETROCHEM', mockSnapshot);
  assert.equal(sympathyCheck.active, true, 'Sympathy wave must be active when MFPC surges');
  assert.equal(sympathyCheck.triggerStock, 'MFPC', 'Trigger stock must be MFPC');
});

// ==============================================================================
// 7. BARBARIAN PROJECT VIDEO 2: MARKET FRAGILITY & CRASH MODEL (GATE 8)
// ==============================================================================

test('Fragility Gate 8: Freezes long breakouts and directs cash to T-Bills when fragility >= 70', () => {
  // Severe systemic collapse scenario: breadth collapsed, high VIX, FX shock
  const severeCrash = fragilityEngine.evaluateFragility({
    breadth: 0.15, // 15% advancing stocks
    egx30Candles: Array.from({ length: 20 }, (_, i) => ({
      close: 28000 - i * 300,
      volume: 800000000 + i * 50000000,
    })),
    macroIndicators: { vix: 38.5, parallelGapPct: 18.0 },
  });

  assert.ok(severeCrash.fragilityScore >= 70, `Fragility score must be >= 70, got ${severeCrash.fragilityScore}`);
  assert.equal(severeCrash.regimeStatus, 'CRASH_WARNING');
  assert.equal(severeCrash.gate8Pass, false, 'Gate 8 must FAIL during CRASH_WARNING');
  assert.equal(severeCrash.tBillRotationRecommended, true, 'T-Bill rotation must be recommended');
  assert.equal(severeCrash.recommendedAction, 'FREEZE_LONG_BREAKOUTS_ROTATE_TBILLS');
  assert.ok(severeCrash.tBillYieldPct >= 22.0, 'T-Bill net yield benchmark must be >= 22%');

  // Normal resilient scenario
  const normalMarket = fragilityEngine.evaluateFragility({
    breadth: 0.65,
    macroIndicators: { vix: 16.0, parallelGapPct: 2.0 },
  });

  assert.ok(normalMarket.fragilityScore < 45, 'Normal market fragility should be low');
  assert.equal(normalMarket.gate8Pass, true, 'Gate 8 must PASS under normal conditions');
});

// ==============================================================================
// 8. BARBARIAN PROJECT VIDEO 3: PARTICIPANT FLOW & RETAIL EXIT LIQUIDITY (GATE 9)
// ==============================================================================

test('Flow Gate 9: Retail Exit Liquidity Shield vetoes buys when institutions dump to retail', () => {
  // Trap scenario: Institutions dumping 3.5M EGP while retail is buying 3.0M EGP
  const retailTrap = flowEngine.evaluateOrderFlow({
    symbol: 'PUMP_DUMP',
    participantData: {
      institutionalNet: -3500000,
      retailNet: 3000000,
      instBuyRatio: 0.20,
    },
  });

  assert.equal(retailTrap.isRetailTrap, true, 'Must be flagged as retail trap');
  assert.equal(retailTrap.gate9Pass, false, 'Gate 9 must FAIL when institutions dump to retail');
  assert.match(retailTrap.detail, /RETAIL_EXIT_LIQUIDITY_VETO/);

  // Healthy smart money accumulation scenario
  const institutionalAccumulation = flowEngine.evaluateOrderFlow({
    symbol: 'COMI',
    participantData: {
      institutionalNet: 12000000,
      retailNet: -5000000,
      instBuyRatio: 0.75,
    },
  });

  assert.equal(institutionalAccumulation.isRetailTrap, false);
  assert.equal(institutionalAccumulation.gate9Pass, true, 'Gate 9 must PASS on institutional accumulation');
  assert.equal(institutionalAccumulation.flowArchetype, 'INSTITUTIONAL_ACCUMULATION');
});

// ==============================================================================
// 9. CONFLUENCE MASTER DOSSIER ATTACHMENT TEST
// ==============================================================================

test('Confluence Integration: Dossier is enriched with Ownership, Fragility, Flow, and Financial Intelligence', () => {
  const evalResult = confluence.evaluate({
    symbol: 'COMI',
    quote: { price: 82.5 },
    sector: 'Banking',
    candles: Array.from({ length: 30 }, (_, i) => ({
      open: 80 + i * 0.1,
      high: 81 + i * 0.1,
      low: 79.5 + i * 0.1,
      close: 80.5 + i * 0.1,
      volume: 500000,
    })),
    regime: 'BALANCED',
  });

  assert.ok(evalResult.ownership, 'Evaluation must attach ownership info');
  assert.ok(evalResult.fragility, 'Evaluation must attach fragility info');
  assert.ok(evalResult.flow, 'Evaluation must attach flow info');
  assert.ok(evalResult.financialIntelligence, 'Evaluation must attach financialIntelligence info');

  assert.equal(evalResult.financialIntelligence.schema, 'BANKING_FINANCIAL');
  assert.ok(evalResult.dossier, 'Dossier must be present');
  assert.ok(evalResult.dossier.ownership, 'Dossier must have ownership');
  assert.ok(evalResult.dossier.fragility, 'Dossier must have fragility');
  assert.ok(evalResult.dossier.flow, 'Dossier must have flow');
  assert.ok(evalResult.dossier.financialIntelligence, 'Dossier must have financialIntelligence');
});

// ==============================================================================
// 10. BARBARIAN PROJECT: UNIVERSAL 1-DAY MOMENTUM RUNNER VALIDATION (ALL STOCKS)
// ==============================================================================

test('Universal Runner: High-turnover runner qualifies across different EGX sectors', () => {
  // Test 1: Real Estate/Small Cap Runner (e.g. CRST archetype: +10% surge, 147M volume, 445M turnover)
  const realEstateRunner = topGainerEngine.evaluateTopGainer({
    symbol: 'CRST',
    quote: { price: 3.02 },
    row: {
      price: 3.02,
      changePct: 10.2,
      volume: 147612435,
      turnover: 445789553,
      rvol: 1.63,
      vwap: 2.95,
      open: 2.80,
      high: 3.02,
      low: 2.78,
    },
  });

  assert.equal(realEstateRunner.tier, 'HIGH_RISK_DAY2_RUNNER');
  assert.equal(realEstateRunner.setupType, 'DAY2_CONTINUATION');
  assert.ok(realEstateRunner.score >= 70, `CRST runner score (${realEstateRunner.score}) must clear 70 threshold`);
  assert.equal(realEstateRunner.isCandidate, true, 'CRST runner must qualify as isCandidate');
  assert.ok(realEstateRunner.targetGainPct >= 5.0, `Target (+${realEstateRunner.targetGainPct}%) must be >= +5.0% to outrun 1.3% friction`);
  assert.match(realEstateRunner.executionRule, /15-min ORB/i);

  // Test 2: Consumer Finance/Fintech Runner (e.g. VALU archetype: +6.9% surge, 10.7x RVOL, 97M turnover)
  const fintechRunner = topGainerEngine.evaluateTopGainer({
    symbol: 'VALU',
    quote: { price: 11.04 },
    row: {
      price: 11.04,
      changePct: 6.87,
      volume: 8776539,
      turnover: 96892990,
      rvol: 10.69,
      vwap: 10.80,
      open: 10.35,
      high: 11.15,
      low: 10.30,
    },
  });

  assert.equal(fintechRunner.tier, 'HIGH_RISK_DAY2_RUNNER');
  assert.ok(fintechRunner.score >= 75, `VALU runner score (${fintechRunner.score}) with 10.7x RVOL must exceed 75`);
  assert.equal(fintechRunner.isCandidate, true, 'VALU runner must qualify as isCandidate');
  assert.ok(fintechRunner.targetGainPct >= 5.0, `Target (+${fintechRunner.targetGainPct}%) must be >= +5.0%`);

  // Test 3: Industrial/Energy Blue Chip Runner (e.g. AMOC archetype: +5.7% surge, 190M turnover)
  const industrialRunner = topGainerEngine.evaluateTopGainer({
    symbol: 'AMOC',
    quote: { price: 14.05 },
    row: {
      price: 14.05,
      changePct: 5.72,
      volume: 13521460,
      turnover: 189976513,
      rvol: 1.77,
      vwap: 13.85,
      open: 13.30,
      high: 14.20,
      low: 13.25,
    },
  });

  assert.equal(industrialRunner.tier, 'HIGH_RISK_DAY2_RUNNER');
  assert.ok(industrialRunner.score >= 70, `AMOC runner score (${industrialRunner.score}) must clear 70`);
  assert.equal(industrialRunner.isCandidate, true, 'AMOC runner must qualify as isCandidate');

  // Test 4: Any arbitrary EGX stock (e.g. SWDY industrial giant running with high volume)
  const genericSurge = topGainerEngine.evaluateTopGainer({
    symbol: 'SWDY',
    quote: { price: 52.0 },
    row: {
      price: 52.0,
      changePct: 6.2,
      volume: 3500000,
      turnover: 182000000,
      rvol: 2.4,
      vwap: 51.2,
      open: 49.0,
      high: 52.5,
      low: 48.8,
    },
  });

  assert.equal(genericSurge.tier, 'HIGH_RISK_DAY2_RUNNER');
  assert.ok(genericSurge.score >= 75, 'Any qualifying EGX stock must get high-conviction score');
  assert.equal(genericSurge.isCandidate, true);
});

test('Universal Runner: Illiquid retail pump-and-dump is strictly rejected', () => {
  // Surging +8.0% but with only 500,000 EGP turnover (no real institutional money)
  const illiquidPump = topGainerEngine.evaluateTopGainer({
    symbol: 'THIN_STK',
    quote: { price: 4.50 },
    row: {
      price: 4.50,
      changePct: 8.0,
      volume: 110000,
      turnover: 495000,
      rvol: 3.5,
      vwap: 4.45,
    },
  });

  assert.ok(illiquidPump.score <= 68, 'Illiquid pump must be capped at <= 68');
  assert.equal(illiquidPump.isCandidate, false, 'Illiquid stock must NOT qualify as candidate');
});

test('Universal Horizon Tagging: tagHorizon assigns dynamic 1D_DAY2_CONTINUATION target', () => {
  const topGainerMock = {
    setupType: 'DAY2_CONTINUATION',
    tier: 'HIGH_RISK_DAY2_RUNNER',
    score: 82,
    isCandidate: true,
  };

  const horizon = confluence.tagHorizon({
    topGainerResult: topGainerMock,
    masterScore: 78,
    atrPct: 3.5,
    symbol: 'ANY_EGX_STOCK',
  });

  assert.equal(horizon.horizon, '1D_DAY2_CONTINUATION');
  assert.equal(horizon.setupType, 'DAY2_CONTINUATION');
  assert.ok(horizon.targetDefaultPct >= 5.0, `Target (+${horizon.targetDefaultPct}%) must be >= 5.0%`);
  assert.ok(horizon.stopLossPct <= 2.5, `Stop loss (-${horizon.stopLossPct}%) must be tight <= 2.5%`);
  assert.match(horizon.executionRule, /15-min ORB/i);
});

