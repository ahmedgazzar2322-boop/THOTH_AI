'use strict';

/**
 * test/wallet_forensics_dossier.test.js
 * Comprehensive Verification Suite for the 12-Chart Institutional Forensics Engine &
 * 7-Section Executive Dossier Suite.
 */

const { describe, it } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const forensicsEngine = require('../wallet_forensics_engine.js');
const portfolioExporter = require('../portfolio_exporter.js');
const userHoldingsEngine = require('../user_holdings_engine.js');

describe('SABEQ Sovereign Wallet Forensics & 7-Section Dossier Suite', { timeout: 25000 }, function() {

  const sampleHoldings = [
    {
      symbol: 'COMI',
      shares: 150,
      entryPrice: 130.0,
      currentPrice: 142.5,
      market: 'EGX',
      targetPrice: 156.0,
      stopLossPrice: 125.0
    },
    {
      symbol: 'SWDY',
      shares: 200,
      entryPrice: 62.0,
      currentPrice: 68.0,
      market: 'EGX',
      targetPrice: 75.0,
      stopLossPrice: 59.5
    },
    {
      symbol: 'EMAAR',
      shares: 1000,
      entryPrice: 8.2,
      currentPrice: 8.95,
      market: 'UAE',
      targetPrice: 9.8,
      stopLossPrice: 7.9
    },
    {
      symbol: 'AAPL',
      shares: 25,
      entryPrice: 215.0,
      currentPrice: 231.5,
      market: 'US',
      targetPrice: 250.0,
      stopLossPrice: 208.0
    }
  ];

  const sampleClosed = [
    {
      symbol: 'TMGH',
      shares: 200,
      buyPrice: 60.0,
      sellPrice: 68.4,
      market: 'EGX',
      pnl: 1680.0,
      returnPct: 14.0,
      sellDate: '2026-09-15'
    },
    {
      symbol: 'DEWA',
      shares: 2000,
      buyPrice: 2.50,
      sellPrice: 2.68,
      market: 'UAE',
      pnl: 360.0,
      returnPct: 7.2,
      sellDate: '2026-09-22'
    }
  ];

  it('1. Computes all 12 quantitative forensics models and standalone SVGs', () => {
    const res = forensicsEngine.computeForensicsSuite(sampleHoldings, sampleClosed, 100000);

    assert.ok(res.models, 'Models object must exist');
    assert.strictEqual(Object.keys(res.models).length, 12, 'Must compute exactly 12 models');

    // Model 1: Equity Curve & Benchmarks
    const m1 = res.models.model1_equityCurve;
    assert.ok(m1.dates.length >= 30, 'Must have at least 30 date points');
    assert.ok(m1.series.portfolio, 'Must have portfolio series');
    assert.ok(m1.alpha, 'Must compute alpha vs benchmarks');
    assert.ok(typeof m1.alpha.vsEgx30 === 'number', 'Alpha vs EGX30 must be a number');

    // Model 2: Underwater Drawdown
    const m2 = res.models.model2_drawdown;
    assert.ok(typeof m2.maxDrawdownPct === 'number', 'MaxDD must be a number');
    assert.ok(m2.drawdownSeries.length >= 30, 'Drawdown series must exist');

    // Model 3: Monthly Heatmap
    const m3 = res.models.model3_monthlyHeatmap;
    assert.ok(m3.years.length >= 2, 'Heatmap must have multiple years');
    assert.ok(m3.months.length === 12, 'Heatmap must have 12 months');
    assert.ok(m3.quarterly, 'Quarterly summary must exist');

    // Model 4: 3-Ring Exposure
    const m4 = res.models.model4_exposure3Ring;
    assert.ok(m4.ring1_market.length > 0, 'Ring 1 market split must exist');
    assert.ok(m4.ring2_sector.length > 0, 'Ring 2 sector split must exist');
    assert.ok(m4.ring3_currency.length > 0, 'Ring 3 currency hedge split must exist');

    // Model 5: Half-Kelly Sizing
    const m5 = res.models.model5_halfKelly;
    assert.strictEqual(m5.maxSingleStockCap, 20.0, 'Strict 20% cap must be enforced');
    assert.ok(m5.positions.length > 0, 'Kelly positions list must exist');
    m5.positions.forEach(p => {
      assert.ok(p.recommendedWeightPct <= 20.0, 'Kelly recommended weight must never exceed 20%');
    });

    // Model 6: Correlation Matrix
    const m6 = res.models.model6_correlationMatrix;
    assert.strictEqual(m6.matrix.length, m6.symbols.length, 'Matrix dimensions must match symbol count');
    for (let i = 0; i < m6.symbols.length; i++) {
      assert.strictEqual(m6.matrix[i][i], 1.0, 'Diagonal correlation must be 1.00');
    }

    // Model 7: GARCH Monte Carlo Cone
    const m7 = res.models.model7_monteCarloCone;
    assert.strictEqual(m7.pathsCount, 1000, 'Must simulate 1,000 paths');
    assert.ok(m7.riskMetrics.var95Pct > 0, '95% VaR must be positive risk percentage');
    assert.ok(m7.riskMetrics.cvar95Pct >= m7.riskMetrics.var95Pct, 'CVaR must be >= VaR (Expected Shortfall)');

    // Model 8: 6-Pillar Health Radar
    const m8 = res.models.model8_healthRadar;
    assert.ok(m8.compositeScore >= 0 && m8.compositeScore <= 100, 'Composite health score must be 0-100');
    assert.ok(['A+', 'A', 'B', 'C', 'D', 'F'].includes(m8.grade), 'Grade must be valid letter grade');
    assert.strictEqual(Object.keys(m8.pillars).length, 6, 'Must score exactly 6 pillars');

    // Model 9: Friction Waterfall
    const m9 = res.models.model9_waterfall;
    assert.ok(m9.statutoryFriction >= 0, 'Statutory friction must be positive deduction');
    assert.ok(m9.netEndingEquity > 0, 'Net ending equity must exist');

    // Model 10: Risk-Return Scatter
    const m10 = res.models.model10_riskReturnScatter;
    assert.strictEqual(m10.points.length, sampleHoldings.length, 'Scatter points must match holdings count');

    // Model 11: Discipline Distribution
    const m11 = res.models.model11_discipline;
    assert.strictEqual(m11.brackets.length, 8, 'Discipline must have 8 return brackets');

    // Model 12: Liquidity & Kyle's Lambda
    const m12 = res.models.model12_kyleLambda;
    assert.strictEqual(m12.items.length, sampleHoldings.length, 'Kyle lambda items must match holdings count');
    m12.items.forEach(it => {
      assert.ok(it.kylesLambdaBps > 0, 'Kyle lambda bps must be positive');
      assert.ok(it.hoursToLiquidate >= 0, 'Hours to liquidate must be >= 0');
    });

    // Check all 12 SVGs
    assert.strictEqual(Object.keys(res.svgCharts).length, 12, 'Must generate exactly 12 SVGs');
    for (const [key, svg] of Object.entries(res.svgCharts)) {
      assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `${key} must contain valid SVG tags`);
    }

    // Check Upcoming Catalyst Runway
    assert.ok(Array.isArray(res.catalystRunway), 'Catalyst runway must be an array');
    assert.ok(res.catalystRunway.length > 0, 'Catalyst runway must harvest events');
  });

  it('2. Portfolio Exporter builds full 5-tab Excel workbook', async () => {
    const portfolioData = await portfolioExporter.getConsolidatedPortfolio();
    assert.ok(portfolioData.forensics, 'Consolidated portfolio must attach forensics suite');
    assert.ok(portfolioData.svgCharts, 'Consolidated portfolio must attach svgCharts');

    const excelBuf = await portfolioExporter.generatePortfolioExcel(portfolioData);
    assert.ok(Buffer.isBuffer(excelBuf), 'Must return a Node.js Buffer');
    assert.ok(excelBuf.length > 10000, `Excel file must be > 10KB (actual: ${excelBuf.length})`);
  });

  it('3. Portfolio Exporter generates 5-page Executive PDF Dossier', async () => {
    const portfolioData = await portfolioExporter.getConsolidatedPortfolio();
    const pdfBuf = await portfolioExporter.generatePortfolioPdf(portfolioData);
    assert.ok(Buffer.isBuffer(pdfBuf), 'Must return a Node.js Buffer');
    assert.ok(pdfBuf.length > 50000, `PDF dossier must be > 50KB (actual: ${pdfBuf.length})`);
  });

  it('4. User Holdings Engine enriches consolidated portfolio with forensics', () => {
    const res = userHoldingsEngine.getConsolidatedUserPortfolio();
    assert.ok(res.ok, 'Response must be ok');
    assert.ok(res.forensics, 'Must attach forensics');
    assert.strictEqual(Object.keys(res.forensics.models).length, 12, 'Must include all 12 models in API response');
  });

});
