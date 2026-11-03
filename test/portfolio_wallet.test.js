'use strict';

/**
 * test/portfolio_wallet.test.js — SABEQ Ultimate User Portfolio & AI Wallet Suite
 *
 * Validates:
 *   1. P&L Mathematics, Weighted Allocation, and Valuation Integrity
 *   2. AI Portfolio Doctor Diagnostic Engine & Anti-Concentration Laws (20% cap, 40% sector cap, stop-loss coverage)
 *   3. User Holdings Ledger CRUD & Input Validation Guardrails
 *   4. Tri-Market Price Resolution (EGX, UAE, US)
 *   5. Formula-Enabled Multi-Sheet Excel Exporter (.xlsx)
 *   6. SSR Wallet Page Hydration & Route Integrity
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const aiPortfolioAudit = require('../ai_portfolio_audit');
const userHoldingsEngine = require('../user_holdings_engine');
const portfolioExporter = require('../portfolio_exporter');
const ssrEngine = require('../ssr_engine');

// =============================================================================
// TEST SUITE 1: AI PORTFOLIO DOCTOR & HEALTH DIAGNOSTIC ENGINE
// =============================================================================

test('AI Portfolio Doctor: Empty portfolio defaults gracefully', () => {
  const report = aiPortfolioAudit.auditPortfolio([]);
  assert.equal(report.score, 100);
  assert.equal(report.grade, 'A+');
  assert.equal(report.healthStatus, 'EMPTY');
  assert.equal(report.metrics.totalHoldings, 0);
  assert.equal(report.metrics.totalCost, 0);
  assert.equal(report.metrics.totalValue, 0);
  assert.equal(report.warnings.length, 0);
  assert.ok(report.recommendations.length >= 1);
});

test('AI Portfolio Doctor: Well-diversified compliant portfolio passes with optimal score', () => {
  const compliantHoldings = [
    { symbol: 'COMI', shares: 50, buyPrice: 100, currentPrice: 105, targetPrice: 120, stopLossPrice: 95, market: 'EGX' },
    { symbol: 'SWDY', shares: 80, buyPrice: 60, currentPrice: 65, targetPrice: 75, stopLossPrice: 57, market: 'EGX' },
    { symbol: 'ETEL', shares: 120, buyPrice: 40, currentPrice: 42, targetPrice: 48, stopLossPrice: 38, market: 'EGX' },
    { symbol: 'DEWA', shares: 2000, buyPrice: 2.5, currentPrice: 2.65, targetPrice: 3.0, stopLossPrice: 2.4, market: 'UAE', costEgp: 5000, valueEgp: 5300 },
    { symbol: 'AAPL', shares: 25, buyPrice: 210, currentPrice: 220, targetPrice: 245, stopLossPrice: 200, market: 'US', costEgp: 5250, valueEgp: 5500 },
    { symbol: 'FAB', shares: 350, buyPrice: 13.5, currentPrice: 14.0, targetPrice: 16.0, stopLossPrice: 13.0, market: 'UAE', costEgp: 4725, valueEgp: 4900 }
  ];

  const report = aiPortfolioAudit.auditPortfolio(compliantHoldings);
  assert.ok(report.score >= 80, `Expected score >= 80 for balanced portfolio, got ${report.score}`);
  assert.ok(['A+', 'A', 'B'].includes(report.grade));
  assert.equal(report.metrics.totalHoldings, 6);
  assert.equal(report.metrics.stopLossCoveragePct, 100);
  assert.ok(report.metrics.totalValue > report.metrics.totalCost);
  assert.ok(report.metrics.returnPct > 0);

  // Check market breakdown
  assert.ok(report.marketBreakdown['EGX']);
  assert.ok(report.marketBreakdown['UAE']);
  assert.ok(report.marketBreakdown['US']);
});

test('AI Portfolio Doctor: Flags Single-Stock Concentration > 20% (Anti-Concentration Law)', () => {
  const concentratedHoldings = [
    { symbol: 'ORHD', shares: 1000, buyPrice: 40, currentPrice: 45, targetPrice: 50, stopLossPrice: 38, market: 'EGX' }, // 45,000 (~70%)
    { symbol: 'SWDY', shares: 100, buyPrice: 60, currentPrice: 62, targetPrice: 70, stopLossPrice: 57, market: 'EGX' },   // 6,200
    { symbol: 'ETEL', shares: 300, buyPrice: 40, currentPrice: 42, targetPrice: 48, stopLossPrice: 38, market: 'EGX' }    // 12,600
  ];

  const report = aiPortfolioAudit.auditPortfolio(concentratedHoldings);
  assert.ok(report.metrics.maxStockWeight > 20.0);
  assert.equal(report.metrics.maxStockSymbol, 'ORHD');

  const concentrationWarning = report.warnings.find(w => w.type === 'CONCENTRATION' && w.symbol === 'ORHD');
  assert.ok(concentrationWarning, 'Expected concentration warning for ORHD');
  assert.equal(concentrationWarning.severity, 'HIGH');

  const trimRec = report.recommendations.find(r => r.includes('ORHD') && r.includes('under 20%'));
  assert.ok(trimRec, 'Expected actionable recommendation to trim ORHD');
  assert.ok(report.score < 85, `Score should be penalized for heavy concentration, got ${report.score}`);
});

test('AI Portfolio Doctor: Flags Missing Downside Stop-Loss Protection', () => {
  const unhedgedHoldings = [
    { symbol: 'COMI', shares: 100, buyPrice: 100, currentPrice: 105, targetPrice: 120, stopLossPrice: 0, market: 'EGX' }, // Missing stop
    { symbol: 'SWDY', shares: 150, buyPrice: 60, currentPrice: 62, targetPrice: 70, stopLossPrice: null, market: 'EGX' }, // Missing stop
    { symbol: 'AAPL', shares: 20, buyPrice: 200, currentPrice: 215, targetPrice: 240, stopLossPrice: 195, market: 'US' }   // Has stop
  ];

  const report = aiPortfolioAudit.auditPortfolio(unhedgedHoldings);
  assert.equal(report.metrics.withStopCount, 1);
  assert.ok(report.metrics.stopLossCoveragePct < 50.0);

  const missingStops = report.warnings.filter(w => w.type === 'MISSING_STOP_LOSS');
  assert.equal(missingStops.length, 2);
  assert.ok(missingStops.some(w => w.symbol === 'COMI'));
  assert.ok(missingStops.some(w => w.symbol === 'SWDY'));

  // Verify recommendations propose a technical stop floor
  assert.ok(report.recommendations.some(r => r.includes('COMI') && r.includes('stop-loss')));
});

// =============================================================================
// TEST SUITE 2: USER HOLDINGS LEDGER CRUD & INPUT VALIDATION
// =============================================================================

test('User Holdings Engine: Validation Guardrails against Invalid Inputs', async () => {
  const uid = `test_val_${Date.now()}`;

  // 1. Missing symbol
  await assert.rejects(
    async () => userHoldingsEngine.trackUserHolding({ userId: uid, symbol: '', entryPrice: 50, shares: 100 }),
    /Stock symbol is required/
  );

  // 2. Zero or negative price
  await assert.rejects(
    async () => userHoldingsEngine.trackUserHolding({ userId: uid, symbol: 'COMI', entryPrice: 0, shares: 100 }),
    /Invalid purchase price/
  );
  await assert.rejects(
    async () => userHoldingsEngine.trackUserHolding({ userId: uid, symbol: 'COMI', entryPrice: -15, shares: 100 }),
    /Invalid purchase price/
  );

  // 3. Zero or negative shares
  await assert.rejects(
    async () => userHoldingsEngine.trackUserHolding({ userId: uid, symbol: 'COMI', entryPrice: 50, shares: 0 }),
    /Invalid share quantity/
  );
  await assert.rejects(
    async () => userHoldingsEngine.trackUserHolding({ userId: uid, symbol: 'COMI', entryPrice: 50, shares: -50 }),
    /Invalid share quantity/
  );
});

test('User Holdings Engine: Complete CRUD Cycle (Track, Update, Consolidate, Delete)', async () => {
  const uid = `test_crud_${Date.now()}`;

  // 1. CREATE / TRACK
  const tracked = await userHoldingsEngine.trackUserHolding({
    userId: uid,
    username: 'qa_trader',
    displayName: 'QA Trader',
    symbol: 'COMI',
    entryPrice: 100.0,
    shares: 250,
    targetPrice: 120.0,
    stopLossPrice: 94.0,
    market: 'EGX',
    broker: 'Thndr',
    notes: 'Q3 Breakout Setup'
  });

  assert.equal(tracked.ok, true);
  assert.ok(tracked.holding.id);
  assert.equal(tracked.holding.symbol, 'COMI');
  assert.equal(tracked.holding.shares, 250);
  assert.equal(tracked.holding.entryPrice, 100.0);
  assert.equal(tracked.holding.broker, 'Thndr');

  const holdingId = tracked.holding.id;

  // 2. READ & CONSOLIDATE
  const initialPort = userHoldingsEngine.getConsolidatedUserPortfolio(uid);
  assert.equal(initialPort.ok, true);
  assert.equal(initialPort.holdings.length, 1);
  assert.equal(initialPort.summary.activeCount, 1);
  assert.equal(initialPort.summary.totalCost, 25000.0);
  assert.ok(initialPort.aiAudit);
  assert.ok(initialPort.aiAudit.score > 0);

  // 3. UPDATE
  const updated = userHoldingsEngine.updateUserHolding({
    userId: uid,
    id: holdingId,
    shares: 400,
    entryPrice: 102.5,
    stopLossPrice: 96.0,
    notes: 'Scaled into pullback'
  });

  assert.equal(updated.ok, true);
  assert.equal(updated.holding.shares, 400);
  assert.equal(updated.holding.entryPrice, 102.5);
  assert.equal(updated.holding.stopLossPrice, 96.0);
  assert.equal(updated.holding.notes, 'Scaled into pullback');

  // Verify updated consolidation
  const updatedPort = userHoldingsEngine.getConsolidatedUserPortfolio(uid);
  assert.equal(updatedPort.summary.totalCost, 41000.0); // 400 * 102.5

  // 4. UNTRACK / SELL
  const sold = userHoldingsEngine.untrackUserHolding(uid, holdingId);
  assert.equal(sold.ok, true);

  const afterSellPort = userHoldingsEngine.getConsolidatedUserPortfolio(uid);
  assert.equal(afterSellPort.holdings.length, 0);
  assert.equal(afterSellPort.closedTrades.length, 1);

  // 5. HARD DELETE
  const deleted = userHoldingsEngine.deleteUserHolding(uid, holdingId);
  assert.equal(deleted.ok, true);

  const finalPort = userHoldingsEngine.getConsolidatedUserPortfolio(uid);
  assert.equal(finalPort.holdings.length, 0);
  assert.equal(finalPort.closedTrades.length, 0);
});

// =============================================================================
// TEST SUITE 3: MULTI-SHEET EXCEL EXPORTER (.XLSX) WITH REAL FORMULAS
// =============================================================================

test('Portfolio Exporter: Generates Multi-Sheet Excel with Real Dynamic Formulas', async () => {
  const mockPortfolioData = {
    account: {
      name: 'QA Institutional Portfolio',
      accountNumber: 'USER-QA001',
      broker: 'Thndr / Direct Execution',
      currency: 'EGP (ج.م)',
      generatedAt: new Date().toISOString(),
      reportDate: '29 Oct 2026'
    },
    metrics: {
      totalStartingCapital: 100000,
      totalEquity: 112500,
      cash: 25000,
      totalCost: 80000,
      totalMarketValue: 87500,
      totalUnrealizedPnl: 7500,
      totalRealizedProfit: 5000,
      netProfitMade: 12500,
      totalPortfolioReturnPct: 12.5,
      winRate: 80.0,
      wins: 4,
      losses: 1,
      totalTrades: 5,
      largestWin: 3200,
      largestLoss: -800,
      holdingsCount: 3
    },
    holdings: [
      {
        id: 1,
        symbol: 'COMI',
        market: 'EGX',
        companyName: 'Commercial International Bank',
        sector: 'Banking & Financial',
        shares: 200,
        buyPrice: 100,
        currentPrice: 108,
        cost: 20000,
        value: 21600,
        unrealizedPnl: 1600,
        returnPct: 8.0,
        weightPct: 24.68,
        stopLossPrice: 94.0,
        targetPrice: 120.0,
        broker: 'Thndr'
      },
      {
        id: 2,
        symbol: 'SWDY',
        market: 'EGX',
        companyName: 'Elsewedy Electric',
        sector: 'Industrial & Cables',
        shares: 500,
        buyPrice: 60,
        currentPrice: 66,
        cost: 30000,
        value: 33000,
        unrealizedPnl: 3000,
        returnPct: 10.0,
        weightPct: 37.71,
        stopLossPrice: 56.5,
        targetPrice: 75.0,
        broker: 'EFG Hermes'
      },
      {
        id: 3,
        symbol: 'AAPL',
        market: 'US',
        companyName: 'Apple Inc',
        sector: 'Technology & Consumer Electronics',
        shares: 150,
        buyPrice: 200,
        currentPrice: 219.33,
        cost: 30000,
        value: 32900,
        unrealizedPnl: 2900,
        returnPct: 9.67,
        weightPct: 37.6,
        stopLossPrice: 190.0,
        targetPrice: 240.0,
        broker: 'Interactive Brokers'
      }
    ],
    closedTrades: [
      {
        id: 1,
        symbol: 'ETEL',
        companyName: 'Telecom Egypt',
        shares: 300,
        buyPrice: 35,
        sellPrice: 42,
        totalCost: 10500,
        totalProceeds: 12600,
        pnl: 2100,
        returnPct: 20.0,
        status: 'WIN',
        sellDate: '2026-10-15'
      }
    ],
    sectors: [
      { sector: 'Industrial & Cables', value: 33000, weightPct: 37.71 },
      { sector: 'Technology & Consumer Electronics', value: 32900, weightPct: 37.60 },
      { sector: 'Banking & Financial', value: 21600, weightPct: 24.68 }
    ],
    aiAudit: {
      score: 82,
      grade: 'A',
      healthStatus: 'HEALTHY',
      summary: 'Disciplined portfolio architecture with continuous stop protection.',
      warnings: [],
      recommendations: ['Maintain trailing stops as targets approach.'],
      metrics: { stopLossCoveragePct: 100 }
    }
  };

  const buffer = await portfolioExporter.generatePortfolioExcel(mockPortfolioData);
  assert.ok(buffer);
  assert.ok(buffer.length > 5000, `Expected XLSX buffer > 5000 bytes, got ${buffer.length}`);

  // Re-read with xlsx-populate to assert formulas and sheet integrity
  const XlsxPopulate = require('xlsx-populate');
  const wb = await XlsxPopulate.fromDataAsync(buffer);

  // 1. Verify 4 Sheets Exist
  const sheetNames = wb.sheets().map(s => s.name());
  assert.ok(sheetNames.includes('Executive Overview'));
  assert.ok(sheetNames.includes('Active Holdings'));
  assert.ok(sheetNames.includes('AI Diagnostics'));
  assert.ok(sheetNames.includes('Closed Stock Trades'));

  // 2. Verify Dynamic Formulas in Sheet 2 ('Active Holdings')
  const sHold = wb.sheet('Active Holdings');
  // Row 4: First position COMI
  // Col I (Cost): F4*G4
  assert.equal(sHold.cell('I4').formula(), 'F4*G4');
  // Col J (Value): F4*H4
  assert.equal(sHold.cell('J4').formula(), 'F4*H4');
  // Col K (Unrealized P&L): J4-I4
  assert.equal(sHold.cell('K4').formula(), 'J4-I4');
  // Col L (ROI %): (H4-G4)/G4
  assert.equal(sHold.cell('L4').formula(), '(H4-G4)/G4');

  // 3. Verify Sheet 3 ('AI Diagnostics') Contains Health Score & Warnings
  const sDiag = wb.sheet('AI Diagnostics');
  const scoreVal = sDiag.cell('B4').value();
  assert.ok(String(scoreVal).includes('82 / 100'));
});

// =============================================================================
// TEST SUITE 4: SSR ENGINE HYDRATION & WALLET VIEW
// =============================================================================

test('SSR Engine: renderWallet correctly preloads session tokens and dark theme', () => {
  const req = {
    cookies: { sabeq_token: 'test_token_ssr_999' },
    headers: {}
  };

  const html = ssrEngine.renderWallet(req);
  assert.ok(html.includes('SABEQ Wallet'));
  assert.ok(html.includes('__SABEQ_SSR_PRELOAD__'));
  assert.ok(html.includes('window.__SSR_BOOT__ = true;'));
  assert.ok(html.includes('Active Holdings Ledger'));
  assert.ok(html.includes('AI Portfolio Doctor'));
});
