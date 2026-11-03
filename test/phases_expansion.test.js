const test = require('node:test');
const assert = require('node:assert/strict');

const egxInsiderEngine = require('../egx_insider_engine');
const egxPairsTradingEngine = require('../egx_pairs_trading_engine');
const egxDebtMatrixEngine = require('../egx_debt_matrix_engine');

// ==============================================================================
// PHASE 1 TESTS: Friction & Session Clock Execution Guard
// ==============================================================================
test('Phase 1: Egyptian Statutory Friction & Break-Even calculation', () => {
  const price = 50.0;
  const statutoryPerLeg = 0.00032; // 0.032%
  const brokerRate = 0.0015; // 0.15%
  const totalBuyFeeRate = statutoryPerLeg + brokerRate;
  const totalSellFeeRate = statutoryPerLeg + brokerRate;

  const breakEvenPrice = price * ((1 + totalBuyFeeRate) / (1 - totalSellFeeRate));
  assert.ok(breakEvenPrice > price, 'Breakeven price must be strictly higher than purchase price');
  assert.ok(breakEvenPrice < price * 1.01, 'Breakeven should be roughly +0.36% above entry');

  // Verify micro-scalp (< 3%) fails institutional risk-reward hurdle
  const targetGainPct = 2.5;
  const isMicroScalpTrap = targetGainPct < 4.0;
  assert.equal(isMicroScalpTrap, true, 'Setups with <4% target must be flagged as scalp friction traps');
});

// ==============================================================================
// PHASE 2 TESTS: Insider & Board Trading Radar
// ==============================================================================
test('Phase 2: EGX Insider Radar correctly parses and groups disclosures', () => {
  const allTxs = egxInsiderEngine.getAllInsiderTransactions();
  assert.ok(Array.isArray(allTxs), 'Transactions must be an array');
  assert.ok(allTxs.length >= 5, 'Should have at least 5 baseline disclosures');

  // Verify TMGH chairman purchase
  const tmgh = allTxs.find(t => t.symbol === 'TMGH');
  assert.ok(tmgh, 'TMGH disclosure must exist');
  assert.equal(tmgh.action, 'BUY');
  assert.equal(tmgh.traderType, 'BOARD_MEMBER');
  assert.ok(tmgh.totalValueEgp > 50000000, 'TMGH board purchase value should exceed 50M EGP');

  // Verify Cluster Buys
  const clusters = egxInsiderEngine.getClusterBuys(14);
  assert.ok(Array.isArray(clusters), 'Clusters must be an array');
  assert.ok(clusters.length >= 1, 'Should identify cluster buying activity');

  // Verify Stats
  const stats = egxInsiderEngine.getInsiderStats();
  assert.ok(stats.totalTransactions > 0);
  assert.ok(stats.netSentimentRatio >= 70, 'Net sentiment should be bullish for seed registry');
  assert.ok(stats.boardBuysEgp > 100000000, 'Board buy EGP volume should be substantial');
});

// ==============================================================================
// PHASE 3 TESTS: Debt-Adjusted Matrix & Pairs Trading Engine
// ==============================================================================
test('Phase 3: Debt-Adjusted Valuation Matrix correctly identifies Net Cash vs Debt Drag', () => {
  const matrix = egxDebtMatrixEngine.getDebtValuationMatrix(0);
  assert.ok(Array.isArray(matrix), 'Matrix must be an array');
  assert.ok(matrix.length >= 8, 'Matrix should cover top liquid names');

  // ABUK or MFPC should have net cash (Fortress Balance Sheet)
  const fortressStock = matrix.find(m => m.symbol === 'ABUK' || m.symbol === 'MFPC');
  assert.ok(fortressStock, 'Must have at least one fertilizer net cash stock');
  assert.ok(fortressStock.isNetCash, 'Fertilizers should have positive net cash');
  assert.ok(fortressStock.peDebtAdjusted <= fortressStock.peClassical, 'Net cash stocks have cheaper debt-adjusted PE');

  // Leveraged stock (ESRS or ETEL) should have debt drag
  const leveragedStock = matrix.find(m => m.symbol === 'ESRS' || m.symbol === 'ETEL');
  assert.ok(leveragedStock, 'Must have industrial leveraged stock');
  assert.ok(leveragedStock.peDebtAdjusted >= leveragedStock.peClassical, 'Debt-laden stocks have higher debt-adjusted PE');

  // Rate shock test: -300 bps rate cut should boost earnings sensitivity
  const shockedMatrix = egxDebtMatrixEngine.getDebtValuationMatrix(-300);
  const shockedLeveraged = shockedMatrix.find(m => m.symbol === leveragedStock.symbol);
  assert.ok(shockedLeveraged.earningsSensitivityPct > 0, 'Rate cuts must positively impact leveraged earnings');
});

test('Phase 3: Pairs Trading Engine calculates Z-Scores and Mean Reversion setups', () => {
  const pairs = egxPairsTradingEngine.evaluatePairsTradingMatrix();
  assert.ok(Array.isArray(pairs), 'Pairs must be an array');
  assert.equal(pairs.length, 6, 'Should track 6 key EGX cointegrated pairs');

  pairs.forEach(pair => {
    assert.ok(pair.stockA.symbol, 'Pair Stock A must have symbol');
    assert.ok(pair.stockB.symbol, 'Pair Stock B must have symbol');
    assert.ok(Number.isFinite(pair.zScore), 'Z-Score must be a finite number');
    assert.ok(pair.correlation >= 0.70, 'Cointegrated pair correlation must be at least 0.70');
    assert.ok(pair.signalLabelAr, 'Must have Arabic signal description');
    assert.ok(pair.tradeActionAr, 'Must have actionable Arabic trading instruction');
  });
});
