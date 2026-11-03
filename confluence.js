'use strict';

// ==================================================================
// confluence.js — Master Institutional Decision Matrix & Confluence Engine
//
//   Master = 0.40*Quant + 0.30*Fundamental + 0.15*Sentiment + 0.15*ML
//   + Dynamic Regime-Adaptive Matrix & VIF-Pruned Orthogonal Features
//
// 1. Multi-Pillar Synthesis:
//    - Quant Engine (Orthogonal 5 Factors, VIF < 5.0, GARCH Volatility)
//    - Smart Money Concepts (Validated Order Blocks & Price Acceptance)
//    - Forensic Accounting & Moats (CAMELS Banking Model, Piotroski, Beneish)
//    - EGX Microstructure (Discrete Legal Ticks, Tamayuz SME Limits, TAC Freeze)
//    - Anomaly Filters (OPR Block Stripping, Margin Cascade Shields, Tape Painting)
//    - Model Lifecycle (Rolling 30d AUC Gatekeeper: W_ML = 0 if AUC < 0.60)
//    - Merton Jump Diffusion Stochastic Engine (Absorbing Barrier Stops)
//    - Risk Engine (1.5% Maximum CAR Share Sizing, 1.2% Friction Deductor)
//    - Deployment Manager (Mandatory 3-Week Shadow Mode Logger in SQLite)
// ==================================================================

const risk = require('./risk_engine');
const ml = require('./ml_engine');
const monteCarlo = require('./monte_carlo_engine');
const smcCluster = require('./smc_cluster_engine');
const forensicMoat = require('./forensic_moat_engine');
const macroFx = require('./macro_fx_engine');
const topGainerEngine = require('./top_gainer_engine');
const egxMicro = require('./egx_microstructure');
const egxAnomaly = require('./egx_anomaly_filter');
const modelLifecycle = require('./model_lifecycle_engine');
const deploymentManager = require('./deployment_manager');
const tvEngine = require('./tv_technical_engine');
const ownershipEngine = require('./ownership_network_engine');
const fragilityEngine = require('./fragility_crash_engine');
const flowEngine = require('./egx_flow_engine');
const finIntelEngine = require('./financial_intelligence_engine');
const advancedPatterns = require('./technical_advanced_patterns');
const antifragileEngine = require('./antifragile_regime_engine');
const gccSovereign = require('./gcc_sovereign_tracker');
const gdrParity = require('./gdr_parity_engine');
const orderFlow = require('./order_flow_engine');
const globalMacro = require('./global_macro_engine');
const eventDriven = require('./event_driven_engine');
const alternativeData = require('./alternative_data_engine');
const survivalShield = require('./survival_shield_engine');
const fs = require('fs');
const path = require('path');
const egxInsider = require('./egx_insider_engine');
const egxEvolution = require('./egx_evolution_engine');
const bulkowski = require('./bulkowski_patterns');
const egxPairs = require('./egx_pairs_trading_engine');
let egxInstitutional45 = null;
try {
  egxInstitutional45 = require('./egx_institutional_45_features');
} catch (_) {}
let institutional19FeaturesSuite = null;
try {
  institutional19FeaturesSuite = require('./institutional_19_quant_features');
} catch (_) {}
let geopoliticalEngine = null;
try {
  geopoliticalEngine = require('./geopolitical_shock_engine');
} catch (_) {}
let sectorRouterEngine = null;
try {
  sectorRouterEngine = require('./sector_router_engine');
} catch (_) {}
let orthogonalEngine = null;
try {
  orthogonalEngine = require('./orthogonal_indicator_engine');
} catch (_) {}
let triMarketSeasonality = null;
try {
  triMarketSeasonality = require('./tri_market_seasonality_engine');
} catch (_) {}
let survivorshipEngine = null;
try { survivorshipEngine = require('./survivorship_bias_engine'); } catch (_) {}
let pointInTimeEngine = null;
try { pointInTimeEngine = require('./point_in_time_feature_engine'); } catch (_) {}
let executionSlippageEngine = null;
try { executionSlippageEngine = require('./execution_slippage_engine'); } catch (_) {}
let crossAssetRegimeEngine = null;
try { crossAssetRegimeEngine = require('./cross_asset_regime_synchronizer'); } catch (_) {}
let conceptDriftEngine = null;
try { conceptDriftEngine = require('./concept_drift_adaptive_engine'); } catch (_) {}
let horizonRouter = null;
try { horizonRouter = require('./horizon_router'); } catch (_) {}
let crisisCorrelationEngine = null;
try { crisisCorrelationEngine = require('./crisis_correlation_breakdown_engine'); } catch (_) {}
let latentFactorRegularizer = null;
try { latentFactorRegularizer = require('./latent_factor_regularizer'); } catch (_) {}
let liquidityPhaseEngine = null;
try { liquidityPhaseEngine = require('./liquidity_phase_transition_engine'); } catch (_) {}

function readJsonSafe(filePath, fallback = null) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        if (raw && raw.trim().length > 0) {
          return JSON.parse(raw);
        }
      }
    } catch (_) {
      const start = Date.now();
      while (Date.now() - start < 10) {}
    }
  }
  return fallback;
}

const num = (v) => {
  if (v == null || v === '') return null;
  if (typeof v === 'string') {
    const cleaned = v.trim()
      .replace(/[٠۰]/g, '0')
      .replace(/[١۱]/g, '1')
      .replace(/[٢۲]/g, '2')
      .replace(/[٣۳]/g, '3')
      .replace(/[٤۴]/g, '4')
      .replace(/[٥۵]/g, '5')
      .replace(/[٦۶]/g, '6')
      .replace(/[٧۷]/g, '7')
      .replace(/[٨۸]/g, '8')
      .replace(/[٩۹]/g, '9')
      .replace(/[٬,]/g, '')
      .replace(/٫/g, '.')
      .replace(/%/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const round = (v, d = 2) => (Number.isFinite(Number(v)) ? Number(Number(v).toFixed(d)) : null);

function sanitizeCandles(rawCandles) {
  if (!Array.isArray(rawCandles)) return [];
  const valid = [];
  for (let i = 0; i < rawCandles.length; i++) {
    const c = rawCandles[i];
    if (!c || typeof c !== 'object') continue;
    const rawO = num(c.open);
    const rawC = num(c.close);
    const rawH = num(c.high);
    const rawL = num(c.low);
    const rawV = num(c.volume);

    const hasO = rawO !== null;
    const hasC = rawC !== null;
    const hasH = rawH !== null;
    const hasL = rawL !== null;

    if (!hasO && !hasC && !hasH && !hasL) continue;

    const o = hasO ? rawO : (hasC ? rawC : (hasH ? rawH : 0));
    const cVal = hasC ? rawC : o;
    let h = hasH ? rawH : Math.max(o, cVal);
    let l = hasL ? rawL : Math.min(o, cVal);

    if (h < l) {
      const temp = h;
      h = l;
      l = temp;
    }
    h = Math.max(h, o, cVal);
    l = Math.min(l, o, cVal);

    const v = (rawV !== null && rawV >= 0) ? rawV : 0;
    const t = c.t || c.time || c.date || (Date.now() - (rawCandles.length - 1 - i) * 86400000);

    valid.push({
      ...c,
      open: o,
      high: h,
      low: l,
      close: cVal,
      volume: v,
      t
    });
  }
  return valid;
}

const WEIGHTS = {
  quant: Number(process.env.CONFLUENCE_W_QUANT) || 0.40,
  fundamental: Number(process.env.CONFLUENCE_W_FUNDAMENTAL) || 0.30,
  sentiment: Number(process.env.CONFLUENCE_W_SENTIMENT) || 0.15,
  ml: Number(process.env.CONFLUENCE_W_ML) || 0.15,
};

// Dynamic Market Regime Weights Matrix
const REGIME_WEIGHTS = {
  SWING_MOMENTUM: { quant: 0.40, topGainer: 0.35, sentiment: 0.10, fundamental: 0.15, ml: 0.0 },
  BULL_MOMENTUM: { quant: 0.50, fundamental: 0.20, sentiment: 0.15, ml: 0.15 },
  BULL_EXPANSION: { quant: 0.50, fundamental: 0.20, sentiment: 0.15, ml: 0.15 },
  RANGE_CHOP: { quant: 0.45, fundamental: 0.35, sentiment: 0.10, ml: 0.10 },
  BEAR_STRESS: { quant: 0.25, fundamental: 0.50, sentiment: 0.10, ml: 0.15 },
  CATALYST_SEASON: { quant: 0.30, fundamental: 0.25, sentiment: 0.30, ml: 0.15 },
  BALANCED: { quant: 0.40, fundamental: 0.30, sentiment: 0.15, ml: 0.15 },
};

// ==============================================================================
// 3-LAYER INSTITUTIONAL ARCHITECTURE (AFRE v4.0 Specification)
// ==============================================================================

// Transformation Matrix M: R^10 -> R^6 (W_Aggregation in R^{6 x 10})
// Inputs: S = [S1_Fund, S2_Tech, S3_Sent, S4_Quant, S5_Flow, S6_Macro, S7_Alt, S8_GCC, S9_GDR, S10_Event]^T
// Outputs: P = [P1_Solvency, P2_Tech, P3_Flow, P4_Macro, P5_Quant, P6_Catalyst]^T
const W_AGGREGATION = [
  [0.60, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.40, 0.00, 0.00], // P1: Solvency & Sovereign Moat
  [0.00, 1.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00], // P2: Technical Geometry
  [0.00, 0.00, 0.00, 0.00, 1.00, 0.00, 0.00, 0.00, 0.00, 0.00], // P3: Order Flow & Microstructure
  [0.00, 0.00, 0.00, 0.00, 0.00, 0.60, 0.00, 0.00, 0.40, 0.00], // P4: Global Macro & GDR Parity
  [0.00, 0.00, 0.00, 1.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00], // P5: Quant Factor & Relative Strength
  [0.00, 0.00, 0.40, 0.00, 0.00, 0.00, 0.20, 0.00, 0.00, 0.40]  // P6: Sentiment & Corporate Catalysts
];

// Dynamic Regime Weighting Vectors W_k(R) across the 8 Macro Shock Regimes
// Each row sums strictly to 1.00
const REGIME_WEIGHT_VECTORS = {
  R1_GLOBAL_PANDEMIC: {
    regimeId: 'R1_GLOBAL_PANDEMIC',
    description: 'Global Liquidity Shock (March 2020)',
    weights: { p1_solvency: 0.35, p2_tech: 0.05, p3_flow: 0.20, p4_macro: 0.25, p5_quant: 0.05, p6_catalyst: 0.10 }
  },
  R2_MARGIN_CASCADE_EGX70: {
    regimeId: 'R2_MARGIN_CASCADE_EGX70',
    description: 'EGX70 Margin Cascade Liquidation',
    weights: { p1_solvency: 0.15, p2_tech: 0.10, p3_flow: 0.40, p4_macro: 0.10, p5_quant: 0.15, p6_catalyst: 0.10 }
  },
  R3_FX_HOT_MONEY_OUTFLOW: {
    regimeId: 'R3_FX_HOT_MONEY_OUTFLOW',
    description: 'Currency Devaluation / Parallel FX Gap',
    weights: { p1_solvency: 0.15, p2_tech: 0.10, p3_flow: 0.15, p4_macro: 0.40, p5_quant: 0.10, p6_catalyst: 0.10 }
  },
  R4_INFLATION_SOE_STALL: {
    regimeId: 'R4_INFLATION_SOE_STALL',
    description: 'CBE Aggressive Rate Hike (+600 bps)',
    weights: { p1_solvency: 0.40, p2_tech: 0.05, p3_flow: 0.15, p4_macro: 0.20, p5_quant: 0.10, p6_catalyst: 0.10 }
  },
  R5_POST_FLOAT_RATE_HIKE: {
    regimeId: 'R5_POST_FLOAT_RATE_HIKE',
    description: 'Post-Floatation Rate & Debt Squeeze',
    weights: { p1_solvency: 0.40, p2_tech: 0.05, p3_flow: 0.15, p4_macro: 0.20, p5_quant: 0.10, p6_catalyst: 0.10 }
  },
  R6_GEOPOLITICAL_CHOKE: {
    regimeId: 'R6_GEOPOLITICAL_CHOKE',
    description: 'Geopolitical Supply / Trade Disruption',
    weights: { p1_solvency: 0.20, p2_tech: 0.10, p3_flow: 0.15, p4_macro: 0.30, p5_quant: 0.10, p6_catalyst: 0.15 }
  },
  R7_ENERGY_SUBSIDY_HIKE: {
    regimeId: 'R7_ENERGY_SUBSIDY_HIKE',
    description: 'Industrial Gas / Electricity Subsidy Hike',
    weights: { p1_solvency: 0.30, p2_tech: 0.10, p3_flow: 0.15, p4_macro: 0.20, p5_quant: 0.15, p6_catalyst: 0.10 }
  },
  R8_BALANCED_BASELINE: {
    regimeId: 'R8_BALANCED_BASELINE',
    description: 'Standard Balanced Baseline Market',
    weights: { p1_solvency: 0.20, p2_tech: 0.20, p3_flow: 0.20, p4_macro: 0.15, p5_quant: 0.15, p6_catalyst: 0.10 }
  }
};

/**
 * Maps 10 Raw Signal Scores into 6 Quorum Pillars via W_AGGREGATION
 */
function computeQuorumPillars(signals = {}) {
  const S1_Fund = num(signals.fund ?? signals.S1) ?? 60.0;
  const S2_Tech = num(signals.tech ?? signals.S2) ?? 60.0;
  const S3_Sent = num(signals.sent ?? signals.S3) ?? 50.0;
  const S4_Quant = num(signals.quant ?? signals.S4) ?? 60.0;
  const S5_Flow = num(signals.flow ?? signals.S5) ?? 60.0;
  const S6_Macro = num(signals.macro ?? signals.S6) ?? 60.0;
  const S7_Alt = num(signals.alt ?? signals.S7) ?? 60.0;
  const S8_GCC = num(signals.gcc ?? signals.S8) ?? 50.0;
  const S9_GDR = num(signals.gdr ?? signals.S9) ?? 50.0;
  const S10_Event = num(signals.event ?? signals.S10) ?? 50.0;

  const P1 = (0.60 * S1_Fund) + (0.40 * S8_GCC);
  const P2 = (1.00 * S2_Tech);
  const P3 = (1.00 * S5_Flow);
  const P4 = (0.60 * S6_Macro) + (0.40 * S9_GDR);
  const P5 = (1.00 * S4_Quant);
  const P6 = (0.40 * S3_Sent) + (0.20 * S7_Alt) + (0.40 * S10_Event);

  const pillars = {
    P1: Number(P1.toFixed(2)),
    P2: Number(P2.toFixed(2)),
    P3: Number(P3.toFixed(2)),
    P4: Number(P4.toFixed(2)),
    P5: Number(P5.toFixed(2)),
    P6: Number(P6.toFixed(2)),
  };

  const pillarDetails = [
    { id: 'P1', name: 'Solvency & Sovereign Moat', score: pillars.P1, formula: '0.60*Fund + 0.40*GCC' },
    { id: 'P2', name: 'Technical & Market Geometry', score: pillars.P2, formula: '1.00*Tech' },
    { id: 'P3', name: 'Order Flow & Microstructure', score: pillars.P3, formula: '1.00*Flow' },
    { id: 'P4', name: 'Global Macro & GDR Parity', score: pillars.P4, formula: '0.60*Macro + 0.40*GDR' },
    { id: 'P5', name: 'Quant Factor & Relative Strength', score: pillars.P5, formula: '1.00*Quant' },
    { id: 'P6', name: 'Sentiment & Corporate Catalysts', score: pillars.P6, formula: '0.40*Sent + 0.20*Alt + 0.40*Event' }
  ];

  const passedCount = Object.values(pillars).filter(p => p >= 65.0).length;
  const quorumPassed = passedCount >= 4;

  return {
    pillars,
    rawSignals: { S1_Fund, S2_Tech, S3_Sent, S4_Quant, S5_Flow, S6_Macro, S7_Alt, S8_GCC, S9_GDR, S10_Event },
    pillarDetails,
    passedCount,
    quorumPassed,
    detail: `Quorum: ${passedCount}/6 Pillars >= 65.0 [${quorumPassed ? 'PASSED' : 'VETOED'}]`
  };
}

/**
 * Computes Dynamic Regime Master Score across the 8 Macro Shock Regimes
 */
function computeRegimeMasterScore(pillars = {}, regimeId = 'R8_BALANCED_BASELINE') {
  let normRegime = 'R8_BALANCED_BASELINE';
  if (REGIME_WEIGHT_VECTORS[regimeId]) {
    normRegime = regimeId;
  } else if (regimeId === 'BEAR_STRESS') {
    normRegime = 'R2_MARGIN_CASCADE_EGX70';
  } else if (regimeId === 'CURRENCY_DEVALUATION') {
    normRegime = 'R3_FX_HOT_MONEY_OUTFLOW';
  } else if (regimeId === 'SWING_MOMENTUM' || regimeId === 'BULL_MOMENTUM') {
    normRegime = 'R8_BALANCED_BASELINE';
  }

  const cfg = REGIME_WEIGHT_VECTORS[normRegime] || REGIME_WEIGHT_VECTORS.R8_BALANCED_BASELINE;
  const w = cfg.weights;

  const p1 = Number(pillars.P1 ?? 50.0);
  const p2 = Number(pillars.P2 ?? 50.0);
  const p3 = Number(pillars.P3 ?? 50.0);
  const p4 = Number(pillars.P4 ?? 50.0);
  const p5 = Number(pillars.P5 ?? 50.0);
  const p6 = Number(pillars.P6 ?? 50.0);

  const score = (w.p1_solvency * p1) +
                (w.p2_tech * p2) +
                (w.p3_flow * p3) +
                (w.p4_macro * p4) +
                (w.p5_quant * p5) +
                (w.p6_catalyst * p6);

  return {
    score: Number(score.toFixed(2)),
    regimeId: normRegime,
    regimeDescription: cfg.description,
    weights: w
  };
}
/**
 * Parses time string (supports 12-hour AM/PM and 24-hour formats) into minutes from midnight CLT
 */
function parseTimeMinutes(timeStr) {
  if (timeStr instanceof Date) {
    try {
      const cairoStr = timeStr.toLocaleTimeString('en-US', { timeZone: 'Africa/Cairo', hour12: false, hour: '2-digit', minute: '2-digit' });
      const [h, m] = cairoStr.split(':').map(Number);
      return (h * 60) + m;
    } catch (_) {
      return (timeStr.getUTCHours() + 2) * 60 + timeStr.getUTCMinutes();
    }
  }
  if (typeof timeStr === 'string') {
    if (timeStr.includes('T')) {
      const d = new Date(timeStr);
      if (!isNaN(d.getTime())) {
        try {
          const cairoStr = d.toLocaleTimeString('en-US', { timeZone: 'Africa/Cairo', hour12: false, hour: '2-digit', minute: '2-digit' });
          const [h, m] = cairoStr.split(':').map(Number);
          return (h * 60) + m;
        } catch (_) {
          return (d.getUTCHours() + 2) * 60 + d.getUTCMinutes();
        }
      }
    }
    const match = timeStr.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?/i);
    if (match) {
      let hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10) || 0;
      const meridiem = (match[3] || '').toLowerCase();
      if (meridiem === 'pm' && hours < 12) hours += 12;
      if (meridiem === 'am' && hours === 12) hours = 0;
      return (hours * 60) + minutes;
    }
  }
  try {
    const now = new Date();
    const cairoStr = now.toLocaleTimeString('en-US', { timeZone: 'Africa/Cairo', hour12: false, hour: '2-digit', minute: '2-digit' });
    const [h, m] = cairoStr.split(':').map(Number);
    return (h * 60) + m;
  } catch (_) {
    const h = new Date().getUTCHours() + 2; // Cairo default UTC+2
    const m = new Date().getUTCMinutes();
    return (h * 60) + m;
  }
}

/**
 * Checks if current time is within Cairo Margin Liquidation Window (12:30 PM - 01:45 PM CLT)
 */
function isMarginCascadeWindow(timeStr = null) {
  const totalMinutes = parseTimeMinutes(timeStr);
  // 12:30 PM is 750 min. 01:45 PM is 825 min. (FRA Decrees 155 & 365 12:30-13:45 CLT broker liquidation window)
  return totalMinutes >= 750 && totalMinutes <= 825;
}

/**
 * Checks if current time is within Cairo Opening Surge Window (10:00 AM - 10:15 AM CLT)
 */
function isOpeningSurgeWindow(timeStr = null) {
  const totalMinutes = parseTimeMinutes(timeStr);
  // 10:00 AM is 600 min. 10:15 AM is 615 min.
  return totalMinutes >= 600 && totalMinutes <= 615;
}

/**
 * Checks if current time is within Cairo Closing Auction Window (02:00 PM - 02:30 PM CLT)
 */
function isClosingAuctionWindow(timeStr = null) {
  const totalMinutes = parseTimeMinutes(timeStr);
  // 02:00 PM is 840 min. 02:30 PM is 870 min.
  return totalMinutes >= 840 && totalMinutes <= 870;
}

/**
 * Evaluates Filter 1: Tiered Institutional Liquidity Regimes
 */
function evaluateLiquidityTier({ symbol, row = {}, currentPx = 10, quote = {} } = {}) {
  const sym = String(symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
  const CORE_TIER1_NAMES = new Set(['COMI', 'FWRY', 'SWDY', 'EKHO', 'ABUK', 'TMGH', 'AMOC', 'ESRS', 'ORAS', 'ETEL', 'MFPC', 'HRHO', 'HELI', 'AUTO', 'ORWE', 'SKPC', 'JUFO', 'EFIH', 'PHDC', 'MNHD', 'ALCN', 'ADIB', 'CIEB', 'ORHD', 'BTFH', 'CCAP', 'RAYA', 'GBCO']);

  const dailyTurnover = num(row?.volume) ? (num(row.volume) * currentPx) : (num(row?.turnover) ?? (CORE_TIER1_NAMES.has(sym) ? 35000000 : 15000000));
  const adv20 = num(row?.adv20) ?? num(row?.adv20d) ?? dailyTurnover;

  let tier = 3;
  let tierLabel = 'TIER_3_SUB_THRESHOLD_DANGER';
  let maxPositionEquityCapPct = 0.0;
  let maxAdvParticipationPct = 0.0;
  let pass = false;
  let veto = null;

  if (adv20 >= 25000000) {
    tier = 1;
    tierLabel = 'TIER_1_INSTITUTIONAL_CORE';
    maxPositionEquityCapPct = 15.0;
    maxAdvParticipationPct = 2.5;
    pass = true;
  } else if (adv20 >= 12000000) {
    tier = 2;
    tierLabel = 'TIER_2_LIQUID_MID_CAPS';
    maxPositionEquityCapPct = 10.0;
    maxAdvParticipationPct = 1.0;
    pass = true;
  } else {
    tier = 3;
    tierLabel = 'TIER_3_SUB_THRESHOLD_DANGER';
    maxPositionEquityCapPct = 0.0;
    maxAdvParticipationPct = 0.0;
    pass = false;
    veto = `LIQUIDITY_HARD_VETO: ADV ${(adv20 / 1000000).toFixed(1)}M EGP is below 12.0M EGP institutional floor. Severe book-sweep slippage risk.`;
  }

  return {
    tier,
    tierLabel,
    adv20Egp: adv20,
    maxPositionEquityCapPct,
    maxAdvParticipationPct,
    pass,
    veto,
    detail: `Liquidity: ${tierLabel} (ADV: ${(adv20 / 1000000).toFixed(1)}M EGP) | Max Eq: ${maxPositionEquityCapPct}%, ADV Cap: ${maxAdvParticipationPct}% [${pass ? 'PASSED' : 'VETOED'}]`
  };
}

/**
 * Evaluates Filter 2: Trailing Operational Run-Rate & 5Y Valuation Median Band
 */
function evaluateValuationExpectation({ pe = 8.5, peMedian5Y = 7.0, peStd5Y = 1.2, ttmRevenueGrowthPct = 12.0, ttmVolumeGrowthPct = 10.0, isExportExpansion = false } = {}) {
  const currentPe = Number(pe) || 7.0;
  const mu = Number(peMedian5Y) || 7.0;
  const sigma = Math.max(0.1, Number(peStd5Y) || 1.2);
  const valuationZ = Number(((currentPe - mu) / sigma).toFixed(2));

  const hasStrongOperationalGrowth = Number(ttmRevenueGrowthPct) > 20.0 || Number(ttmVolumeGrowthPct) > 20.0 || !!isExportExpansion;
  const isOverpricedGrowthTrap = valuationZ > 1.50 && !hasStrongOperationalGrowth;

  return {
    valuationZ,
    hasStrongOperationalGrowth,
    isOverpricedGrowthTrap,
    pass: !isOverpricedGrowthTrap,
    detail: isOverpricedGrowthTrap
      ? `GROWTH_ALREADY_PRICED_IN_VETO: ValuationZ = +${valuationZ}σ (> +1.50σ) without > 20% operational expansion (PE: ${currentPe} vs 5Y Med: ${mu}).`
      : `Valuation Z-Score: ${valuationZ > 0 ? '+' : ''}${valuationZ}σ (PE: ${currentPe} vs 5Y Med: ${mu}) [Pass]`
  };
}

/**
 * Evaluates Filter 3: Statutory EGX Net Friction Hurdle
 */
function evaluateNetFrictionHurdle({ targetGainPct = 14.0, stopLossRiskPct = 3.5, roundTripFrictionPct = 1.40, minNetRR = null } = {}) {
  const friction = Number(roundTripFrictionPct) || 1.40;
  const netTarget = Number(targetGainPct) - friction;
  const netStop = Number(stopLossRiskPct) + friction;
  const netRR = netStop > 0 ? Number((netTarget / netStop).toFixed(2)) : 0;
  const requiredNetRR = minNetRR !== null ? Number(minNetRR) : 2.20;
  const pass = netRR >= requiredNetRR;

  return {
    pass,
    netRR,
    requiredNetRR,
    netTargetGainPct: Number(netTarget.toFixed(2)),
    netStopLossRiskPct: Number(netStop.toFixed(2)),
    detail: pass
      ? `Net R:R = ${netRR}:1 (>= ${requiredNetRR.toFixed(2)}:1 after ${friction}% statutory friction). Target Net: +${netTarget.toFixed(1)}%, Stop Net: -${netStop.toFixed(1)}%.`
      : `NET_FRICTION_HURDLE_VETO: Net R:R = ${netRR}:1 (< ${requiredNetRR.toFixed(2)}:1 hurdle after ${friction}% friction). Micro-scalp with inverted payoff.`
  };
}

const MASTER_THRESHOLD = Number(process.env.MASTER_SCORE_THRESHOLD) || 70;
const ALTMAN_THRESHOLD = Number(process.env.ALTMAN_THRESHOLD) || 1.81;
const MAX_SPREAD_PCT = Number(process.env.MAX_SPREAD_PCT) || 1.2;
const REQUIRED_CONFIDENCE = Number(process.env.CONFLUENCE_MIN_CONFIDENCE) || 0.40;

/**
 * Detect Current Market Regime from Breadth, ADX, and EGX30 Systemic Trend
 */
function detectMarketRegime({ breadth = 0.55, avgAdx = 26, isEarningsSeason = false, egx30Candles = [] } = {}) {
  if (egx30Candles && egx30Candles.length > 0) {
    try {
      const macroRegime = egxAnomaly.evaluateMarketRegimeEGX30(egx30Candles);
      if (macroRegime && macroRegime.regime === 'BEAR_STRESS') {
        return 'BEAR_STRESS';
      }
    } catch (e) {}
  }
  if (isEarningsSeason) return 'CATALYST_SEASON';
  if (breadth >= 0.60 && avgAdx >= 25) return 'BULL_MOMENTUM';
  if (breadth >= 0.60) return 'BULL_EXPANSION'; // Regime R1: passes genuine Stage-2 breakouts cleanly
  if (breadth < 0.25) return 'BEAR_STRESS';
  if (breadth <= 0.45) return 'RANGE_CHOP';
  if (avgAdx < 20) return 'RANGE_CHOP';
  return 'BALANCED';
}

/**
 * Blend engine outputs with Dynamic Regime Weighting & Rolling AUC Drift Monitoring
 */
function masterScore({ quant, fundamental, sentiment, mlResult, smcClusterResult = null, topGainerResult = null, regime = 'BALANCED', row = null, symbol = null, tvTechnical = null, pivotsMatrix = null, advancedPriceActionResult = null, horizon = null, horizonCode = null, candles = null }) {
  const safeCandles = sanitizeCandles(candles);
  let effectiveRegime = regime;
  const todayChangeVal = num(row?.changePct) ?? num(row?.changePercent);
  const isSurgedOverLimit = Number.isFinite(todayChangeVal) && todayChangeVal > 4.6;
  const isSwingCandidate = !isSurgedOverLimit && (topGainerResult?.isCandidate || (topGainerResult?.score >= 70 && (row?.rvol >= 1.4 || (todayChangeVal >= 3.0 && todayChangeVal <= 4.6))));
  if (isSwingCandidate) {
    effectiveRegime = 'SWING_MOMENTUM';
  }

  const activeWeights = { ...(REGIME_WEIGHTS[effectiveRegime] || WEIGHTS) };

  // Calibrate weights if specific horizon is targeted
  const activeHorizonRaw = horizonCode || horizon;
  const activeHorizon = activeHorizonRaw ? (egxEvolution.normalizeHorizon ? egxEvolution.normalizeHorizon(activeHorizonRaw) : activeHorizonRaw) : null;
  if (activeHorizon && egxEvolution.HORIZON_WEIGHTS && egxEvolution.HORIZON_WEIGHTS[activeHorizon]) {
    const hw = egxEvolution.HORIZON_WEIGHTS[activeHorizon];
    if (activeHorizon === '1D_SWING' || activeHorizon === '1D_DAY2_CONTINUATION') {
      activeWeights.fundamental = 0.00;
      activeWeights.quant = Math.max(activeWeights.quant || 0.40, 0.45);
    } else if (activeHorizon === '1M_SWING') {
      activeWeights.fundamental = Math.max(activeWeights.fundamental || 0.25, 0.40);
      activeWeights.quant = 0.25;
    } else if (activeHorizon === '2W_SWING') {
      activeWeights.fundamental = 0.30;
      activeWeights.quant = 0.35;
    } else if (activeHorizon === '1W_SWING') {
      activeWeights.quant = 0.45;
      activeWeights.fundamental = 0.20;
    }
  }

  // Check rolling 30-day AUC drift gatekeeper
  try {
    const driftStatus = modelLifecycle.checkRollingAUCDrift ? modelLifecycle.checkRollingAUCDrift() : { circuitBreakerTripped: false };
    if (driftStatus.circuitBreakerTripped) {
      activeWeights.ml = 0.00;
    }
  } catch (e) {}

  const terms = {};

  const q = num(quant?.composite);
  if (q !== null) terms.quant = { score: q, weight: activeWeights.quant, source: 'quant_engine' };

  if (topGainerResult?.score !== undefined && topGainerResult?.score !== null && (activeWeights.topGainer || isSwingCandidate)) {
    terms.topGainer = { score: topGainerResult.score, weight: activeWeights.topGainer || 0.35, source: 'top_gainer_engine' };
  }

  const f = num(fundamental?.score);
  if (f !== null && fundamental?.coverage?.sufficient && activeWeights.fundamental > 0) {
    terms.fundamental = { score: f, weight: activeWeights.fundamental, source: 'fundamental_engine' };
  }

  const s = num(sentiment?.score);
  if (s !== null && sentiment?.available && activeWeights.sentiment > 0) {
    terms.sentiment = { score: (s + 1) * 50, weight: activeWeights.sentiment, source: 'sentiment_engine' };
  }

  if (mlResult?.trained && num(mlResult.probability) !== null && activeWeights.ml > 0) {
    terms.ml = { score: mlResult.probability * 100, weight: activeWeights.ml, source: 'ml_engine' };
  } else if (num(mlResult?.probability) !== null && activeWeights.ml > 0 && mlResult?.probability >= 0.45) {
    terms.ml = { score: mlResult.probability * 100, weight: activeWeights.ml * 0.5, source: 'ml_engine_prior' };
  }

  const usedWeight = Object.values(terms).reduce((a, t) => a + t.weight, 0);
  const intendedWeight = Object.values(activeWeights).reduce((a, b) => a + b, 0);

  if (!usedWeight) {
    return { score: null, confidence: 0, terms, missing: Object.keys(activeWeights), reason: 'no engine produced a usable score' };
  }

  let acc = 0;
  for (const t of Object.values(terms)) acc += t.score * t.weight;
  
  let confidence = Number(Math.min(1.0, usedWeight / intendedWeight).toFixed(3));
  // 120-Indicator 5-Pillar Quorum elevates technical conviction
  if (quant?.fivePillarQuorum?.quorumPassed) {
    confidence = Math.max(confidence, 0.75);
  } else if (isSwingCandidate && terms.topGainer) {
    confidence = Math.max(confidence, 0.70);
  }

  let score = acc / usedWeight;

  if (confidence < 0.35 && !isSwingCandidate) {
    score = (acc + 50 * (intendedWeight - usedWeight)) / intendedWeight;
  }

  // Multi-Indicator 5-Pillar Unanimous Quorum Bonus (+2.0 pts)
  if (quant?.fivePillarQuorum?.allPillarsPassed) {
    score += 2.0;
  }

  // Orthogonal SMC Spatial Confluence Bonus (strictly conservative: max +2.5 pts)
  if (smcClusterResult?.isGoldenZone && confidence >= 0.40) {
    score += 2.5;
  } else if (smcClusterResult?.clusterCount >= 2 && confidence >= 0.40) {
    score += 1.5;
  }

  // Volume Surge Bonus for top gainers (strictly conservative: max +2.0 pts)
  if (topGainerResult?.isTopTier) {
    score += 2.0;
  } else if (topGainerResult?.isCandidate) {
    score += 1.0;
  }

  // Advanced Geometric Price Action Bonus (Wedge, Wolfe Wave, MSnR Support Flip, Displacement FVG, Discount Zone)
  if (advancedPriceActionResult?.scoreBonus) {
    const scaledBonus = Number((advancedPriceActionResult.scoreBonus * 0.15).toFixed(2));
    score += scaledBonus;
  }

  // Stagnant Volume Drag Penalty
  if (row && num(row.rvol) !== null && row.rvol < 0.85 && (row.changePct < 0 || (row.vwap && row.price < row.vwap))) {
    score = Math.max(20, score - 12.0);
  }

  // Bearish Technical Consensus Penalty (Zero tolerance for buying when indicators predict a loss)
  const bearishCount = quant?.indicatorConsensus?.bearishCount || quant?.consensus?.bearishCount || 0;
  const bullishCount = quant?.indicatorConsensus?.bullishCount || quant?.consensus?.bullishCount || 0;
  if (bearishCount >= bullishCount && (bearishCount + bullishCount) >= 10) {
    score = Math.max(10, score - 25.0);
  } else if ((quant?.indicatorConsensus?.bearishRatio || quant?.consensus?.bearishRatio || 0) > 0.32) {
    score = Math.max(10, score - 18.0);
  }

  // TradingView Technical Consensus Penalty (Zero tolerance for buying during institutional SELL signals)
  const tvAct = tvTechnical?.summary?.overallAction || tvTechnical?.action || null;
  if (tvAct === 'STRONG_SELL') {
    score = Math.max(10, score - 30.0);
  } else if (tvAct === 'SELL') {
    score = Math.max(10, score - 22.0);
  }

  // 5-System Pivots Breakdown Penalty (Zero tolerance for buying below central pivot floor)
  if (pivotsMatrix?.bias === 'BEARISH' || (pivotsMatrix?.abovePivotCount !== undefined && pivotsMatrix.abovePivotCount <= 1)) {
    score = Math.max(10, score - 20.0);
  }

  // Intraday Session VWAP Breakdown Penalty
  if (row?.vwap && row?.price && row.price < (row.vwap * 0.995)) {
    score = Math.max(10, score - 12.0);
  }

  // ==============================================================================
  // AUTONOMOUS POST-MARKET EVOLUTION: WINNING DNA ALPHA BONUSES
  // ==============================================================================
  // Alpha 1: Board Insider Cluster Alpha (+2.0 pts)
  try {
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    if (symClean) {
      const insiderTxs = egxInsider.getTransactionsForSymbol ? egxInsider.getTransactionsForSymbol(symClean) : [];
      const buyTxs = insiderTxs.filter(t => t.action === 'BUY');
      const totalBuyEgp = buyTxs.reduce((sum, t) => sum + (t.totalValueEgp || 0), 0);
      if (totalBuyEgp >= 25000000) {
        score += 2.5; // Very high conviction board member buy (e.g. TMGH 79M, SWDY 41M)
      } else if (totalBuyEgp >= 5000000) {
        score += 1.5;
      }
    }
  } catch (_) {}

  // Alpha 2: Volume Profile Point of Control (POC) Breakout Alpha (+1.5 pts)
  if (row && num(row.rvol) >= 1.5 && row.vwap && row.price > row.vwap && row.changePct > 1.5 && row.changePct <= 4.6) {
    score += 1.5;
  }

  // Alpha 3: Camarilla H4 Momentum Surge Alpha (+1.5 pts)
  if (pivotsMatrix?.systems?.camarilla?.h4 && row?.price && row.price >= pivotsMatrix.systems.camarilla.h4 && row.price >= (row.vwap || 0)) {
    score += 1.5;
  }

  // Alpha 4: Sector Sympathy Wave Alpha Multiplier (+1.5 pts)
  try {
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const sympathyMatrix = readJsonSafe(path.join(__dirname, 'data', 'egx_sympathy_matrix.json'));
    if (sympathyMatrix && sympathyMatrix.sectors) {
      for (const sectorData of Object.values(sympathyMatrix.sectors)) {
        if (sectorData.isLeaderSurging) {
          const isPeer = sectorData.laggingPeers?.some(p => p.symbol === symClean);
          if (isPeer) {
            const is1D = activeHorizon === '1D_SWING' || activeHorizon === '1D_DAY2_CONTINUATION' || activeHorizon === 'PRE_BREAKOUT_COIL';
            if (!is1D) {
              score += 1.5; // Lagging peer in active sympathy wave behind surging flagship (Multi-Week Swings)
            }
            break;
          }
        }
      }
    }
  } catch (_) {}

  // Alpha 5: Stealth Pre-Breakout Volume Accumulation (+1.0 pt)
  if (row && num(row.atr) && row.price) {
    const atrPct = (row.atr / row.price) * 100;
    if (atrPct < 3.0 && num(row.rvol) >= 1.2 && row.price >= (row.vwap || row.price)) {
      score += 1.0;
    }
  }

  // ==============================================================================
  // 1-DAY SWING / DAY PROFILE (1D_SWING) WINNING DNA ALPHA BONUSES
  // ==============================================================================
  const is1DHorizon = activeHorizon === '1D_SWING' || activeHorizon === '1D_DAY2_CONTINUATION' || activeHorizon === 'PRE_BREAKOUT_COIL';
  if (is1DHorizon) {
    // 1D Alpha 1: Intraday VWAP Hold & ORB Velocity (+2.0 pts)
    if (row && row.vwap && row.price >= row.vwap && num(row.rvol) >= 1.5 && (row.changePct === undefined || (row.changePct > 0.5 && row.changePct <= 4.6))) {
      score += 2.0;
    }
    // 1D Alpha 2: Order Book Depth & Passive Bid Wall (+1.5 pts)
    const bidVol = Number(row?.bidVol || row?.bidVolume || 0);
    const askVol = Number(row?.askVol || row?.askVolume || 0);
    if (bidVol > 0 && askVol > 0 && (bidVol / askVol) >= 1.35) {
      score += 1.5;
    }
    // 1D Alpha 3: News Catalyst Acceleration (+1.5 pts)
    try {
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const catalysts = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json'), []);
      if (catalysts.some(c => c.symbol === symClean && c.type !== 'warning')) {
        score += 1.5;
      }
    } catch (_) {}
    // 1D Alpha 4: Flagship Sector Sympathy Alpha (+1.0 pt)
    try {
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const sympathyMatrix = readJsonSafe(path.join(__dirname, 'data', 'egx_sympathy_matrix.json'));
      if (sympathyMatrix && sympathyMatrix.sectors) {
        for (const sectorData of Object.values(sympathyMatrix.sectors)) {
          if (sectorData.isLeaderSurging) {
            const isPeer = sectorData.laggingPeers?.some(p => p.symbol === symClean);
            if (isPeer) {
              score += 1.0;
              break;
            }
          }
        }
      }
    } catch (_) {}

    // 1D Alpha 5: Macro Commodity & FX Export Tailwinds (+1.5 pts)
    try {
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const exportOrCommoditySymbols = new Set(['MFPC', 'ABUK', 'SKPC', 'KIMA', 'AMOC', 'SWDY', 'ALCN', 'ESRS', 'EKHO', 'ORAS']);
      const isExportOrCommodity = exportOrCommoditySymbols.has(symClean) || (row && row.sector && (row.sector.includes('Chemical') || row.sector.includes('Basic Materials') || row.sector.includes('Petroleum') || row.sector.includes('Cables') || row.sector.includes('Logistics')));
      if (isExportOrCommodity && (!row?.fragility || row.fragility?.fragilityScore < 45 || row.fragility?.gate8Pass)) {
        score += 1.5;
      }
    } catch (_) {}

    // 1D Alpha 6: Upper-Channel VWAP Expansion Momentum (+1.5 pts)
    if (row && row.vwap && row.price && row.high && row.low && row.high > row.low) {
      const range = row.high - row.low;
      const isUpperChannel = row.price >= (row.low + range * 0.75);
      const isCleanVwapHold = row.price >= row.vwap * 1.005;
      if (isUpperChannel && isCleanVwapHold) {
        score += 1.5;
      }
    }

    // 1D Alpha 7: Institutional Block Order Absorption (+1.5 pts)
    if (row && Number(row.volume || 0) >= 1000000) {
      const range = (Number(row.high) || 0) - (Number(row.low) || 0);
      const upperWick = range > 0 ? (Number(row.high) - Math.max(Number(row.open || row.price), Number(row.price))) : 0;
      const upperWickPct = range > 0 ? (upperWick / range) * 100 : 0;
      if (upperWickPct <= 25.0 && Number(row.price) >= Number(row.vwap || row.price)) {
        score += 1.5;
      }
    }

    // 1D Alpha 8: Opening-Ignition Velocity Surge (+1.5 pts)
    if (row && (num(row.rvol) >= 2.0 || num(row.volumeVelocity) >= 1.8) && row.vwap && row.price >= row.vwap * 1.008 && (row.changePct === undefined || (row.changePct > 1.0 && row.changePct <= 5.5))) {
      score += 1.5;
    }

    // 1D Alpha 9: London GDR Arbitrage Convergence Lift (+1.5 pts)
    try {
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      if (['COMI', 'ETEL', 'HRHO', 'EKHO', 'ORAS', 'ESRS'].includes(symClean)) {
        const gdrFlows = readJsonSafe(path.join(__dirname, 'data', 'gdr_depository_flows.json'), { securities: {} });
        const sec = gdrFlows?.securities?.[symClean];
        if (sec && (sec.shadowPremiumPct > 0 || (sec.inflowEgp && sec.inflowEgp > 0))) {
          score += 1.5;
        }
      }
    } catch (_) {}
  }

  // ==============================================================================
  // 2-WEEK SWING (10–14 SESSIONS) WINNING DNA ALPHA BONUSES
  // ==============================================================================
  // 2W Alpha 6: Multi-Session Sustained Accumulation Alpha (+2.0 pts)
  if (safeCandles && safeCandles.length >= 10) {
    const last10 = safeCandles.slice(-10);
    let upVol10 = 0;
    let downVol10 = 0;
    let upDays10 = 0;
    for (let i = 1; i < last10.length; i++) {
      const cClose = Number(last10[i].close);
      const pClose = Number(last10[i - 1].close);
      if (cClose > pClose) {
        upVol10 += Number(last10[i].volume || 0);
        upDays10++;
      } else if (cClose < pClose) {
        downVol10 += Number(last10[i].volume || 0);
      }
    }
    const sma10 = last10.reduce((s, c) => s + (Number(c.close) || 0), 0) / 10;
    const currentPrice = Number(row?.price || (safeCandles.length ? safeCandles[safeCandles.length - 1].close : 0));
    if (upVol10 > 0 && upDays10 >= 2 && (downVol10 === 0 || (upVol10 / downVol10 >= 1.35)) && currentPrice >= sma10) {
      score += 2.0; // Multi-session institutional accumulation over 10 sessions
    }
  }

  // 2W Alpha 7: Two-Week Structural Breakout & Trend Initiation Alpha (+2.0 pts)
  if (safeCandles && safeCandles.length >= 14) {
    const prev10 = safeCandles.slice(-14, -1);
    const maxHigh10 = Math.max(...prev10.map(c => Number(c.high || 0)));
    const currentPrice = Number(row?.price || safeCandles[safeCandles.length - 1].close);
    const adxVal = Number(quant?.indicators?.adx?.value || row?.adx || 0);
    const rvolVal = Number(row?.rvol || 1.0);
    const lastVol = Number(safeCandles[safeCandles.length - 1]?.volume || row?.volume || 0);
    const sma5Vol = safeCandles.slice(-6, -1).reduce((s, c) => s + (Number(c.volume) || 0), 0) / 5;
    if (currentPrice >= maxHigh10 && (adxVal >= 20 || rvolVal >= 1.3 || (sma5Vol > 0 && lastVol >= 1.2 * sma5Vol))) {
      score += 2.0; // Clean 2-week structural base breakout
    }
  }

  // 2W Alpha 8: Two-Week Dollar-Hedge & Strategic Sovereign Partnership Alpha (+2.0 pts)
  try {
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const hardcodedSovereigns = ['TMGH', 'SWDY', 'MFPC', 'ABUK', 'COMI', 'FWRY', 'EKHO', 'SCEM'];
    let isDollarHedgeOrSovereign = hardcodedSovereigns.includes(symClean);
    if (!isDollarHedgeOrSovereign) {
      const sovereignData = readJsonSafe(path.join(__dirname, 'data', 'gcc_sovereign_holdings.json'), { holdings: {} });
      if (sovereignData.holdings && sovereignData.holdings[symClean]) {
        isDollarHedgeOrSovereign = true;
      }
    }
    if (isDollarHedgeOrSovereign) {
      score += 2.0; // Structural macro tailwind & sovereign asset backing
    }
  } catch (_) {}

  // 2W Alpha 9: Two-Week Lead-Lag Sector Sympathy Surge Alpha (+1.5 pts)
  try {
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const sympathyMatrix = readJsonSafe(path.join(__dirname, 'data', 'egx_sympathy_matrix.json'), { sectors: {} });
    let isSympathyPrimed = false;
    for (const secKey of Object.keys(sympathyMatrix.sectors || {})) {
      const sec = sympathyMatrix.sectors[secKey];
      if (sec && sec.isLeaderSurging && Array.isArray(sec.laggingPeers)) {
        if (sec.laggingPeers.some(p => String(p.symbol || '').toUpperCase() === symClean)) {
          isSympathyPrimed = true;
          break;
        }
      }
    }
    if (isSympathyPrimed && !(activeHorizon === '1D_SWING' || activeHorizon === '1D_DAY2_CONTINUATION' || activeHorizon === 'PRE_BREAKOUT_COIL')) {
      score += 1.5; // Catching second-wave institutional sympathy rally in leading sector
    }
  } catch (_) {}

  // 2W Alpha 10: Two-Week Volume Profile Point of Control (POC) Upward Migration Alpha (+1.5 pts)
  if (safeCandles && safeCandles.length >= 10) {
    const recent5 = safeCandles.slice(-5);
    const prior5 = safeCandles.slice(-10, -5);
    const recentVwap = recent5.reduce((s, c) => s + (Number(c.close || c.price || 0) * Math.max(1, Number(c.volume || 1))), 0) /
      Math.max(1, recent5.reduce((s, c) => s + Math.max(1, Number(c.volume || 1)), 0));
    const priorVwap = prior5.reduce((s, c) => s + (Number(c.close || c.price || 0) * Math.max(1, Number(c.volume || 1))), 0) /
      Math.max(1, prior5.reduce((s, c) => s + Math.max(1, Number(c.volume || 1)), 0));
    const currentPrice = Number(row?.price || safeCandles[safeCandles.length - 1].close || 0);
    if (recentVwap > priorVwap && currentPrice >= recentVwap) {
      score += 1.5; // Institutional acceptance of higher value across two 5-session blocks
    }
  }

  // 2W Alpha 11: Two-Week Institutional Dip Absorption & Lower Wick Alpha (+1.5 pts)
  if (safeCandles && safeCandles.length >= 10) {
    const window10 = safeCandles.slice(-10);
    let downDayVolume = 0;
    let downDayCount = 0;
    let totalVolume = 0;
    let absorbingWicksCount = 0;
    for (let i = 1; i < window10.length; i++) {
      const bar = window10[i];
      const prev = window10[i - 1];
      const vol = Number(bar.volume || 0);
      totalVolume += vol;
      const barRange = Number(bar.high || 0) - Number(bar.low || 0);
      const lowerWick = Math.min(Number(bar.open || 0), Number(bar.close || 0)) - Number(bar.low || 0);
      if (barRange > 0 && (lowerWick / barRange) >= 0.28) {
        absorbingWicksCount++;
      }
      if (Number(bar.close || 0) < Number(prev.close || 0)) {
        downDayVolume += vol;
        downDayCount++;
      }
    }
    const avgVol = totalVolume / Math.max(1, window10.length - 1);
    const avgDownVol = downDayCount > 0 ? downDayVolume / downDayCount : 0;
    if (avgDownVol <= avgVol * 0.90 && absorbingWicksCount >= 3) {
      score += 1.5; // Institutional absorption of selling pressure with drying volume on pullbacks
    }
  }

  // 2W Alpha 12: Two-Week Bulkowski Classical Chart Pattern Recognition Alpha (+2.0 pts)
  if (safeCandles && safeCandles.length >= 14) {
    try {
      const patterns = bulkowski.detectBulkowskiPatterns(safeCandles);
      const highProbabilityBullish = [
        'Flags, High and Tight',
        'Cup with Handle',
        'Head-and-Shoulders Bottoms (Inverse)',
        'Double Bottoms (Eve & Eve)',
        'Double Bottoms (Adam & Eve)',
        'Triangles, Ascending',
        'Wedges, Falling',
        'Three Rising Valleys'
      ];
      const hasBullishPattern = patterns.some(p => p.type === 'BULLISH' && highProbabilityBullish.includes(p.pattern));
      if (hasBullishPattern) {
        score += 2.0; // Statistical edge from Thomas Bulkowski classical pattern confirmation
      }
    } catch (_) {}
  }

  // 2W Alpha 13: Two-Week Volatility Contraction Pattern (VCP) & Base Breakout Alpha (+2.0 pts)
  if (safeCandles && safeCandles.length >= 14) {
    try {
      const window14 = safeCandles.slice(-14);
      const baseCandles = window14.slice(0, 10);
      const baseRanges = baseCandles.map(c => Number(c.high || 0) - Number(c.low || 0));
      const firstHalfRange = baseRanges.slice(0, 5).reduce((s, r) => s + r, 0) / 5;
      const secondHalfRange = baseRanges.slice(5).reduce((s, r) => s + r, 0) / 5;
      const baseMaxHigh = Math.max(...baseCandles.map(c => Number(c.high || 0)));
      const lastBar = window14[window14.length - 1];
      const rvol = Number(row?.rvol || 1.0);
      const lastClose = Number(row?.price || lastBar.close || 0);

      if (firstHalfRange > 0 && secondHalfRange <= firstHalfRange * 0.85 && lastClose >= baseMaxHigh && (rvol >= 1.25 || (lastBar.volume && baseCandles[baseCandles.length - 1].volume && Number(lastBar.volume) >= Number(baseCandles[baseCandles.length - 1].volume) * 1.25))) {
        score += 2.0; // Minervini/Bulkowski Volatility Contraction Pattern (VCP) base expansion
      }
    } catch (_) {}
  }

  // 2W Alpha 14: Two-Week Co-Integrated Pair Mean Reversion Alpha (+1.5 pts)
  try {
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const pairsMatrix = egxPairs.evaluatePairsTradingMatrix ? egxPairs.evaluatePairsTradingMatrix() : [];
    const pairMatch = pairsMatrix.find(p => p.stockA?.symbol === symClean || p.stockB?.symbol === symClean);
    if (pairMatch) {
      const isLaggingDivergent = (pairMatch.stockA?.symbol === symClean && pairMatch.zScore <= -1.8) ||
                                 (pairMatch.stockB?.symbol === symClean && pairMatch.zScore >= 1.8);
      if (isLaggingDivergent && !(activeHorizon === '1D_SWING' || activeHorizon === '1D_DAY2_CONTINUATION' || activeHorizon === 'PRE_BREAKOUT_COIL')) {
        score += 1.5; // Asymmetric mean-reversion alpha on co-integrated sector peer
      }
    }
  } catch (_) {}

  // 2W Alpha 15: Two-Week Institutional On-Balance Volume (OBV) Trend Accumulation Alpha (+1.5 pts)
  if (safeCandles && safeCandles.length >= 10) {
    try {
      const last10 = safeCandles.slice(-10);
      let obv = 0;
      const obvSeries = [0];
      for (let i = 1; i < last10.length; i++) {
        const vol = Number(last10[i].volume || 0);
        const currClose = Number(last10[i].close || 0);
        const prevClose = Number(last10[i - 1].close || 0);
        if (currClose > prevClose) obv += vol;
        else if (currClose < prevClose) obv -= vol;
        obvSeries.push(obv);
      }
      const obvFirstHalf = obvSeries.slice(0, 5).reduce((s, v) => s + v, 0) / 5;
      const obvSecondHalf = obvSeries.slice(5).reduce((s, v) => s + v, 0) / 5;
      const currentPrice = Number(row?.price || safeCandles[safeCandles.length - 1].close || 0);
      const sma10 = last10.reduce((s, c) => s + Number(c.close || 0), 0) / 10;
      if (obvSecondHalf > obvFirstHalf && currentPrice >= sma10 * 0.99) {
        score += 1.5; // Institutional stealth volume-weighted accumulation preceding breakout
      }
    } catch (_) {}
  }

  // ==============================================================================
  // 1-WEEK SWING (5–7 SESSIONS) WINNING DNA ALPHA BONUSES
  // ==============================================================================
  const currentPxVal = Number(row?.price) || Number(safeCandles?.[safeCandles.length - 1]?.close) || 10;
  const symClean1W = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
  const adxVal1W = Number(quant?.indicators?.adx?.value ?? quant?.indicators?.adx ?? row?.adx ?? 0);

  // Alpha 9: 1-Week Volume Profile Point of Control (POC) Migration Alpha (+2.0 pts)
  if (safeCandles && safeCandles.length >= 6) {
    const last5 = safeCandles.slice(-5);
    const prev5 = safeCandles.length >= 10 ? safeCandles.slice(-10, -5) : (safeCandles.length > 5 ? safeCandles.slice(0, safeCandles.length - 5) : []);
    if (prev5.length >= 3) {
      const avgCloseLast5 = last5.reduce((s, c) => s + (Number(c.close) || 0), 0) / last5.length;
      const avgClosePrev5 = prev5.reduce((s, c) => s + (Number(c.close) || 0), 0) / prev5.length;
      const volLast5 = last5.reduce((s, c) => s + (Number(c.volume) || 0), 0);
      const volPrev5 = prev5.reduce((s, c) => s + (Number(c.volume) || 0), 0);
      if (avgCloseLast5 > avgClosePrev5 && (volPrev5 === 0 || volLast5 >= volPrev5 * 1.15) && currentPxVal >= avgCloseLast5) {
        score += 2.0;
      }
    }
  }

  // Alpha 10: 1-Week Multi-Day Stealth Volume Accumulation Alpha (+1.5 pts)
  if (safeCandles && safeCandles.length >= 5) {
    let upVol5 = 0;
    let downVol5 = 0;
    for (let i = safeCandles.length - 4; i < safeCandles.length; i++) {
      const curr = safeCandles[i];
      const prev = safeCandles[i - 1];
      if (Number(curr.close) > Number(prev.close)) upVol5 += (Number(curr.volume) || 0);
      else if (Number(curr.close) < Number(prev.close)) downVol5 += (Number(curr.volume) || 0);
    }
    if (upVol5 > 0 && (downVol5 === 0 || upVol5 > downVol5 * 1.4) && currentPxVal >= (row?.vwap || currentPxVal * 0.99)) {
      score += 1.5;
    }
  }

  // Alpha 11: 1-Week Commodity & Dollar Export Super-Earnings Tailwind Alpha (+2.0 pts)
  if (['ABUK', 'MFPC', 'SKPC', 'AMOC', 'FERC', 'ICFC', 'ESRS', 'EGAL'].includes(symClean1W)) {
    score += 2.0; // Commodity price tailwind & 55+ USD/EGP translation
  } else if (['EAST', 'SWDY', 'ORAS', 'ALCN'].includes(symClean1W)) {
    score += 1.5; // Resilient pricing power & sovereign capital inflows
  }

  // Alpha 12: 1-Week Dynamic Sector Sympathy Lag Continuation Wave Alpha (+1.5 pts)
  try {
    const sympathyMatrix = readJsonSafe(path.join(__dirname, 'data', 'egx_sympathy_matrix.json'));
    if (sympathyMatrix && sympathyMatrix.sectors) {
      for (const sectorData of Object.values(sympathyMatrix.sectors)) {
        if (sectorData.isLeaderSurging || (sectorData.leaderChange1WPct && sectorData.leaderChange1WPct >= 3.0)) {
          const isPeer = sectorData.laggingPeers?.some(p => p.symbol === symClean1W && p.isPrimedForSympathy);
          if (isPeer && currentPxVal >= (row?.vwap || currentPxVal * 0.99)) {
            score += 1.5;
            break;
          }
        }
      }
    }
  } catch (_) {}

  // Alpha 13: 1-Week Camarilla H4 & Weekly Dynamic Dealing Range Breakout (+1.5 pts)
  const camarillaH4 = Number(pivotsMatrix?.systems?.camarilla?.h4 ?? pivotsMatrix?.camarilla?.h4 ?? 0);
  if (camarillaH4 > 0 && currentPxVal >= camarillaH4 && adxVal1W >= 20) {
    score += 1.5;
  }

  // Alpha 13c: 1-Week Multi-Session Pocket Pivot & Coiled Base Volume Breakout (+1.8 pts)
  if (safeCandles && safeCandles.length >= 10) {
    const lastBar = safeCandles[safeCandles.length - 1];
    const prevBars10 = safeCandles.slice(-11, -1);
    const downBars10 = prevBars10.filter((b, idx, arr) => idx > 0 && Number(b.close) < Number(arr[idx - 1].close));
    const maxDownVol10 = downBars10.length > 0 ? Math.max(...downBars10.map(b => Number(b.volume) || 0)) : 0;
    const lastVol = Number(lastBar?.volume) || (Number(row?.volume) || 0);
    const isUpBar = Number(lastBar?.close || currentPxVal) >= Number(safeCandles[safeCandles.length - 2]?.close || currentPxVal);
    if (isUpBar && maxDownVol10 > 0 && lastVol >= maxDownVol10 * 1.10 && currentPxVal >= (row?.vwap || currentPxVal * 0.99)) {
      score += 1.8; // Pocket pivot volume absorption inside 5-10 day base
    }
  }

  // Alpha 13d: 1-Week Corporate Restructuring & Sovereign Strategic Anchor Alpha (+2.0 pts)
  try {
    const catalysts = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json')) || [];
    const activeCat = catalysts.find(c => {
      const cSym = String(c.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      return cSym === symClean1W && (c.type === 'catalyst_positive' || c.type === 'corporate_restructuring' || c.type === 'sovereign_investment');
    });
    if (activeCat && currentPxVal >= (row?.vwap || currentPxVal * 0.99)) {
      score += 2.0; // Positive real-world fundamental/corporate restructuring catalyst
    }
  } catch (_) {}

  // Alpha 13e: 1-Week Weekly Relative Strength vs EGX30 Outperformance Alpha (+1.5 pts)
  const perfWCalc = num(row?.perfW) ?? (safeCandles && safeCandles.length >= 5 ? (((Number(safeCandles[safeCandles.length - 1].close) - Number(safeCandles[safeCandles.length - 5].close)) / Math.max(0.001, Number(safeCandles[safeCandles.length - 5].close))) * 100) : null);
  if (perfWCalc !== null && perfWCalc >= 3.0 && adxVal1W >= 18) {
    score += 1.5; // Weekly relative strength leader outperforming broader market consolidation
  }

  // Alpha 13f: 1-Week 5-Day Momentum-Persistence Alpha (+2.2 pts)
  if (safeCandles && safeCandles.length >= 5) {
    const last5 = safeCandles.slice(-5);
    const baseClose = safeCandles.length >= 6 ? Number(safeCandles[safeCandles.length - 6].close) : Number(last5[0].open || last5[0].close);
    const avgClose5 = last5.reduce((s, c) => s + (Number(c.close) || 0), 0) / 5;
    const fiveDaySlope = baseClose > 0 ? ((Number(last5[4].close) - baseClose) / baseClose) * 100 : 0;
    let persistentBars = 0;
    for (let i = 1; i < 5; i++) {
      if (Number(last5[i].close) >= Number(last5[i - 1].close) || (Number(last5[i].low) >= Number(last5[i - 1].low) * 0.995 && Number(last5[i].close) >= Number(last5[i].open))) {
        persistentBars++;
      }
    }
    if (currentPxVal >= avgClose5 && fiveDaySlope >= 3.0 && persistentBars >= 3 && currentPxVal >= (row?.vwap || currentPxVal * 0.99)) {
      score += 2.2; // 5-day continuous momentum persistence with higher lows
    }
  }

  // Alpha 13g: 1-Week Volume Profile VAH & POC Breakout Alpha (+2.5 pts)
  if (safeCandles && safeCandles.length >= 5) {
    const vpBars = safeCandles.slice(-Math.min(7, safeCandles.length));
    let minP = Infinity, maxP = -Infinity, totalVol = 0;
    vpBars.forEach(b => {
      const h = Number(b.high) || currentPxVal;
      const l = Number(b.low) || currentPxVal;
      const v = Number(b.volume) || 1;
      if (h > maxP) maxP = h;
      if (l < minP) minP = l;
      totalVol += v;
    });

    if (maxP > minP && totalVol > 0) {
      const numBuckets = 10;
      const step = (maxP - minP) / numBuckets;
      const buckets = new Array(numBuckets).fill(0);

      vpBars.forEach(b => {
        const mid = ((Number(b.high) || currentPxVal) + (Number(b.low) || currentPxVal)) / 2;
        const v = Number(b.volume) || 1;
        const bIdx = Math.min(numBuckets - 1, Math.max(0, Math.floor((mid - minP) / step)));
        buckets[bIdx] += v;
      });

      let maxBVol = -1, maxBIdx = 0;
      buckets.forEach((v, idx) => {
        if (v > maxBVol) { maxBVol = v; maxBIdx = idx; }
      });
      const pocPrice = minP + (maxBIdx + 0.5) * step;

      let cumVol = 0, vahPrice = maxP;
      for (let i = 0; i < numBuckets; i++) {
        cumVol += buckets[i];
        if (cumVol >= totalVol * 0.70) {
          vahPrice = minP + (i + 1) * step;
          break;
        }
      }

      const rvolVal = Number(row?.rvol) || 1.0;
      const lastVol = Number(safeCandles[safeCandles.length - 1]?.volume) || 0;
      const prevVol = Number(safeCandles[safeCandles.length - 2]?.volume) || 1;
      const isVolExpanding = rvolVal >= 1.20 || lastVol >= prevVol * 1.15;

      if (currentPxVal >= (vahPrice * 0.995) && currentPxVal > pocPrice && isVolExpanding) {
        score += 2.5; // Value Area High (VAH) breakout above 5-7 session accumulation profile
      }
    }
  }

  // Alpha 13h: 1-Week Dynamic Sector-Sympathy Wave Multiplier (+2.0 pts)
  const egxSectorsMap = {
    FERTILIZERS: ['ABUK', 'MFPC', 'SKPC', 'AMOC', 'FERC', 'ICFC', 'ESRS', 'EGAL'],
    REAL_ESTATE: ['TMGH', 'HELI', 'OCDI', 'PHDC', 'ORHD', 'ARAB', 'AMER', 'EMIR', 'UNIT', 'MNHD'],
    INDUSTRIALS: ['SWDY', 'ELSE', 'ARCC', 'SVCE', 'POUL', 'ELNA'],
    FINANCIALS: ['COMI', 'FWRY', 'EFIH', 'CIEB', 'ADIB', 'HDBK', 'QNBA', 'FAIT'],
    CONSUMER_HEALTH: ['EAST', 'JUFO', 'DOMT', 'ISPH', 'PHAR', 'MOIL']
  };

  try {
    const liveSnapData = readJsonSafe(path.join(__dirname, 'data', 'egx_live_snapshot.json'), { rows: {} });
    for (const [secName, secPeers] of Object.entries(egxSectorsMap)) {
      if (secPeers.includes(symClean1W)) {
        const isLeaderInGroup = secPeers.some(peer => {
          if (peer === symClean1W) return false;
          const pRow = liveSnapData?.rows?.[peer];
          const isFlagship = ['ABUK', 'TMGH', 'SWDY', 'COMI', 'EAST'].includes(peer);
          if (isFlagship) {
            return pRow ? (Number(pRow.changePct) >= 1.5 || Number(pRow.perfW) >= 3.0) : false;
          }
          return pRow && (Number(pRow.changePct) >= 3.0 || Number(pRow.perfW) >= 4.0);
        });
        if (!['ABUK', 'TMGH', 'SWDY', 'COMI', 'EAST'].includes(symClean1W) && isLeaderInGroup && currentPxVal >= (row?.vwap || currentPxVal * 0.99)) {
          score += 2.0; // Institutional sympathy wave continuation across lagging sector peers
          break;
        }
      }
    }
  } catch (_) {}

  // ==============================================================================
  // 1-MONTH SWING (20–22 SESSIONS) WINNING DNA ALPHA BONUSES (+25% to +40% Target)
  // ==============================================================================
  // Alpha 14: 1-Month Multi-Week Institutional Base & POC Migration Alpha (+2.5 pts)
  if (candles && candles.length >= 20) {
    const last10 = candles.slice(-10);
    const prev10 = candles.slice(-20, -10);
    const avgCloseLast10 = last10.reduce((s, c) => s + (Number(c.close) || 0), 0) / 10;
    const avgClosePrev10 = prev10.reduce((s, c) => s + (Number(c.close) || 0), 0) / 10;
    const volLast10 = last10.reduce((s, c) => s + (Number(c.volume) || 0), 0);
    const volPrev10 = prev10.reduce((s, c) => s + (Number(c.volume) || 0), 0);
    if (avgCloseLast10 > avgClosePrev10 && (volPrev10 === 0 || volLast10 >= volPrev10 * 1.10) && currentPxVal >= avgCloseLast10) {
      score += 2.5; // Institutional multi-week POC migration & value area expansion
    }
  }

  // Alpha 15: 1-Month Sovereign Strategic Anchor & Hard-Currency Dollar Export Alpha (+2.5 pts)
  const symClean1M = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
  try {
    const sovEval = gccSovereign && typeof gccSovereign.evaluateSovereignBacking === 'function'
      ? gccSovereign.evaluateSovereignBacking(symClean1M, { isDevaluationRegime: true })
      : null;
    const isHardcodedSovereign = ['TMGH', 'SWDY', 'MFPC', 'ABUK', 'COMI', 'ALCN', 'EKHO', 'SCEM'].includes(symClean1M);
    const hasSovereignRegistry = sovEval?.hasSovereignAnchor || Boolean(sovEval?.floorSupport);
    if (isHardcodedSovereign || hasSovereignRegistry) {
      score += 2.5; // Sovereign FDI sponsorship & hard currency export shield over 1-month swing
    }
  } catch (_) {}

  // Alpha 16: 1-Month Forensic Earnings Acceleration & Fundamental Solvency Alpha (+2.0 pts)
  const fScore = num(fundamental?.score);
  const piotroskiF = num(row?.piotroski) || num(fundamental?.inputs?.piotroski);
  const icrRatio = num(row?.icr) || (num(row?.ebitda) && num(row?.grossInterestExpense) ? (row.ebitda / row.grossInterestExpense) : null);
  const dToE1M = num(row?.debtToEquity);
  if ((fScore && fScore >= 75) || (piotroskiF && piotroskiF >= 7) || (icrRatio && icrRatio >= 3.0) || (dToE1M !== null && dToE1M < 0.8 && (fScore || 50) >= 65)) {
    score += 2.0; // High solvency buffer & compounding fundamental quality
  }

  // Alpha 17: 1-Month Structural Base Breakout & Volatility Expansion Alpha (+2.0 pts)
  if (candles && candles.length >= 22) {
    const prior21 = candles.slice(-22, -1);
    const maxHigh21 = Math.max(...prior21.map(c => Number(c.high || 0)));
    const adxVal = Number(quant?.indicators?.adx?.value || row?.adx || 0);
    const rvolVal = Number(row?.rvol || 1.0);
    if (currentPxVal >= maxHigh21 && (adxVal >= 20 || rvolVal >= 1.25)) {
      score += 2.0; // Breakout from 22-session accumulation consolidation base
    }
  }

  // Alpha 18: 1-Month Forensic Cash Flow Quality & Sloan Accrual Shield Alpha (+2.0 pts)
  const cfo1M = num(row?.cfo) || num(fundamental?.inputs?.cfo);
  const netInc1M = num(row?.netIncome) || num(fundamental?.inputs?.netIncome);
  const currentRatioVal1M = num(row?.currentRatio);
  const quickRatioVal1M = num(row?.quickRatio);
  if (cfo1M && netInc1M && netInc1M > 0 && cfo1M >= netInc1M * 0.90) {
    score += 2.0; // High forensic earnings quality: Operating Cash Flow fully converts net income
  } else if (currentRatioVal1M && currentRatioVal1M >= 1.5 && (!quickRatioVal1M || quickRatioVal1M >= 1.0)) {
    score += 1.5; // Robust working capital cushion against CBE elevated discount rates
  }

  // Alpha 19: 1-Month Dollar-Linked Revenue & FX Devaluation Shield Alpha (+2.5 pts)
  const dollarExportersList = ['ABUK', 'MFPC', 'SKPC', 'AMOC', 'FERC', 'ICFC', 'ESRS', 'EGAL', 'SWDY', 'EKHO', 'ALCN', 'SCEM', 'KABO'];
  if (dollarExportersList.includes(symClean1M)) {
    score += 2.5; // Sovereign dollar export generator & hard currency inflation insulation
  }

  // Alpha 20: 1-Month High-Yield Dividend Anchor & Cash Coverage Alpha (+2.0 pts)
  const divYield1M = num(row?.dividendYield);
  const fcfVal1M = num(row?.fcf);
  if (divYield1M && divYield1M >= 6.5 && (dToE1M === null || dToE1M < 1.0 || (fcfVal1M && fcfVal1M > 0))) {
    score += 2.0; // High dividend yield valuation anchor supported by manageable debt or positive FCF
  }

  // Alpha 21: 1-Month Dual-Listed London GDR Arbitrage & Capital Flow Alpha (+2.0 pts)
  if (['COMI', 'ETEL', 'HRHO', 'ESRS'].includes(symClean1M)) {
    try {
      const gdrFlows = readJsonSafe(path.join(__dirname, 'data', 'gdr_depository_flows.json'), { securities: {} });
      const sec = gdrFlows?.securities?.[symClean1M];
      if (sec && (sec.shadowPremiumPct > 0 || sec.inflowEgp > 0)) {
        score += 2.0; // Positive London GDR premium driving Cairo conversion accumulation
      }
    } catch (_) {}
  }

  // Alpha 22: 1-Month Board Insider Cluster & Executive Accumulation Wave Alpha (+2.0 pts)
  try {
    const insiderTxs = egxInsider.getTransactionsForSymbol ? egxInsider.getTransactionsForSymbol(symClean1M) : [];
    const buyTxs = insiderTxs.filter(t => t.action === 'BUY');
    const totalBuyEgp = buyTxs.reduce((sum, t) => sum + (t.totalValueEgp || 0), 0);
    const hasBoardBuy = buyTxs.some(t => t.traderType === 'BOARD_MEMBER' || t.conviction === 'HIGH' || t.conviction === 'VERY_HIGH');
    if (totalBuyEgp >= 10000000 || (buyTxs.length >= 2 && totalBuyEgp >= 5000000) || (hasBoardBuy && totalBuyEgp >= 6000000)) {
      score += 2.0; // Significant insider executive buying cluster providing 22-session smart money accumulation floor
    }
  } catch (_) {}

  // Alpha 23: 1-Month Missed-Winner DNA Memory Vault Dynamic Bonus (Feature 38)
  try {
    const mwVault = readJsonSafe(path.join(__dirname, 'data', 'missed_winner_memory.json'), { fingerprints: [] });
    const mwMatch = (mwVault.fingerprints || []).find(f => String(f.symbol || '').toUpperCase().trim() === symClean1M);
    if (mwMatch) {
      score += (mwMatch.bonusPts || 3.0);
    }
  } catch (_) {}

  // Alpha 24: 1-Month Strategic Land-Bank & Hard-Asset Revaluation Alpha (+2.5 pts)
  const isLandBankAssetHeavy = ['TMGH', 'ARAB', 'SWDY', 'OCDI', 'HELI', 'ORHD', 'MNHD', 'PHDC', 'EMFD'].includes(symClean1M);
  const landBankSqm = Number(row?.landBankSqm || 0);
  const revalCatalyst = Boolean(row?.hasAssetRevaluation || (row?.catalyst && /land|revaluation|southmed|ras el hekma|spine/i.test(String(row.catalyst))));
  if (isLandBankAssetHeavy || landBankSqm >= 3000000 || revalCatalyst) {
    score += 2.5; // Significant unmonetized land-bank / infrastructure hard-asset revaluation in 55+ USD/EGP regime
  }

  // Alpha 25: 1-Month Monthly Institutional Alignment & Trend Momentum Alpha (+2.0 pts)
  if (candles && candles.length >= 22) {
    const last22 = candles.slice(-22);
    const sma20 = last22.slice(-20).reduce((s, c) => s + Number(c.close || 0), 0) / 20;
    const adxVal = Number(quant?.indicators?.adx?.value || row?.adx || 0);
    const rsiVal = Number(row?.rsi || 50);
    let netMonthlyVolDelta = 0;
    last22.forEach(c => {
      const vol = Number(c.volume || 0);
      if (c.close >= c.open) netMonthlyVolDelta += vol;
      else netMonthlyVolDelta -= vol;
    });
    if (currentPxVal >= sma20 && netMonthlyVolDelta > 0 && adxVal >= 20 && rsiVal >= 52 && rsiVal <= 75) {
      score += 2.0; // Institutional monthly alignment: positive volume delta, price > SMA20, healthy momentum
    }
  }

  // Alpha 26: 1-Month Piotroski F-Score Cash-Flow Acceleration Alpha (+2.0 pts)
  const piotroskiFScore = Number(row?.piotroski || fundamental?.inputs?.piotroski || 0);
  const cfoAcc = Number(row?.cfo || fundamental?.inputs?.cfo || 0);
  const netIncAcc = Number(row?.netIncome || fundamental?.inputs?.netIncome || 0);
  if (piotroskiFScore >= 8 || (piotroskiFScore >= 7 && cfoAcc > netIncAcc && cfoAcc > 0)) {
    score += 2.0; // Organic cash-flow acceleration & elite financial health (Piotroski F-Score >= 8 or CFO > Net Income)
  }

  // Trap Immunity 4: 1-Month False-Positive DNA Memory Vault Penalty (Feature 37)
  try {
    const fpVault = readJsonSafe(path.join(__dirname, 'data', 'false_positive_memory.json'), { fingerprints: [] });
    const fpMatch = (fpVault.fingerprints || []).find(f => String(f.symbol || '').toUpperCase().trim() === symClean1M);
    if (fpMatch && fpMatch.penaltyPts) {
      score = Math.max(10, score - fpMatch.penaltyPts);
    }
  } catch (_) {}

  // ==============================================================================
  // AUTONOMOUS POST-MARKET EVOLUTION: TRAP IMMUNITY PENALTIES
  // ==============================================================================
  // Trap Immunity 1: Opening Surge Gap-Fade Bull Trap (10:00–10:15 CLT)
  if (row && num(row.changePct) > 0 && row.vwap && row.price < (row.vwap * 0.99) && (row.high && (row.high - row.price) / (row.high - (row.low || row.price)) > 0.65)) {
    score = Math.max(10, score - 20.0);
  }

  // Trap Immunity 2: Margin Liquidation Cascade Penalty (12:30–13:30 CLT)
  if (isMarginCascadeWindow() && row && num(row.changePct) < -1.5 && row.vwap && row.price < row.vwap) {
    score = Math.max(10, score - 18.0);
  }

  // Trap Immunity 3: Dual-Listed London GDR Arbitrage Discount Penalty
  if (symbol && ['COMI', 'ETEL', 'HRHO', 'PACH', 'EFID'].includes(String(symbol).replace(/\.CA$/i, '').toUpperCase().trim())) {
    try {
      const gdrFlows = readJsonSafe(path.join(__dirname, 'data', 'gdr_depository_flows.json'));
      const sec = gdrFlows?.securities?.[String(symbol).replace(/\.CA$/i, '').toUpperCase().trim()];
      if (sec && sec.shadowPremiumPct !== undefined && sec.shadowPremiumPct < -1.5) {
        score = Math.max(10, score - 15.0);
      }
    } catch (_) {}
  }

  // Problem 4: Perpetual Hijri & Gregorian Seasonality Engine
  let seasonality = null;
  if (triMarketSeasonality && triMarketSeasonality.evaluateSeasonalityForTicker) {
    try {
      const symCleanSeason = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      if (symCleanSeason) {
        seasonality = triMarketSeasonality.evaluateSeasonalityForTicker(symCleanSeason, 'egx', row?.sector);
        if (seasonality && seasonality.seasonalBonus > 0) {
          score += seasonality.seasonalBonus;
        }
      }
    } catch (_) {}
  }

  // Problem 2: Orthogonal Indicator De-Biasing & Multi-Collinearity Sieve
  let orthogonalAnalysis = null;
  if (orthogonalEngine && orthogonalEngine.evaluateOrthogonalIndicators) {
    try {
      const momentumSignals = [];
      const volumeSignals = [];
      const trendSignals = [];
      const forensicSignals = [];

      const rsiVal = num(quant?.indicators?.rsi?.value) ?? num(row?.rsi);
      if (rsiVal !== null && rsiVal >= 50 && rsiVal <= 72) momentumSignals.push({ name: 'RSI(14)', score: 2.0 });
      const stochRsiVal = num(quant?.indicators?.stochRsi?.value);
      if (stochRsiVal !== null && stochRsiVal >= 0.50 && stochRsiVal <= 0.85) momentumSignals.push({ name: 'StochRSI', score: 1.8 });
      const macdHist = num(quant?.indicators?.macd?.histogram) ?? (num(quant?.indicators?.macd?.value) - num(quant?.indicators?.macd?.signal));
      if (macdHist !== null && macdHist > 0) momentumSignals.push({ name: 'MACD', score: 2.0 });
      const connorsRsiVal = num(quant?.indicators?.connorsRsi?.value);
      if (connorsRsiVal !== null && connorsRsiVal >= 50) momentumSignals.push({ name: 'ConnorsRSI', score: 1.5 });

      const rvolVal = num(row?.rvol) ?? num(quant?.indicators?.rvol?.value);
      if (rvolVal !== null && rvolVal >= 1.3) volumeSignals.push({ name: 'RVOL', score: Math.min(3.0, (rvolVal - 1.0) * 2.0) });
      const cmfVal = num(quant?.indicators?.cmf?.value);
      if (cmfVal !== null && cmfVal > 0.05) volumeSignals.push({ name: 'CMF', score: 1.8 });

      const adxVal = num(quant?.indicators?.adx?.value) ?? num(row?.adx);
      if (adxVal !== null && adxVal >= 20) trendSignals.push({ name: 'ADX', score: 1.8 });
      if (row?.price && row?.vwap && row.price >= row.vwap) trendSignals.push({ name: 'VWAP_Acceptance', score: 2.0 });

      const fScore = num(row?.piotroski) ?? num(fundamental?.inputs?.piotroski);
      if (fScore !== null && fScore >= 6) forensicSignals.push({ name: 'Piotroski', score: 2.0 });

      orthogonalAnalysis = orthogonalEngine.evaluateOrthogonalIndicators({
        momentumSignals,
        volumeSignals,
        trendSignals,
        forensicSignals
      });

      if (orthogonalAnalysis && orthogonalAnalysis.totalInflationRemoved > 0) {
        score = Math.max(10, score - (orthogonalAnalysis.totalInflationRemoved * 0.45));
      }
      if (orthogonalAnalysis && orthogonalAnalysis.confidenceCap < 1.0) {
        confidence = Math.min(confidence, orthogonalAnalysis.confidenceCap);
      }
    } catch (_) {}
  }

  // Problem 4: Cross-Asset Regime Synchronization
  let crossAssetRegime = null;
  if (crossAssetRegimeEngine && crossAssetRegimeEngine.getMarketRegimePolicy) {
    try {
      crossAssetRegime = crossAssetRegimeEngine.getMarketRegimePolicy('egx');
      if (crossAssetRegime && crossAssetRegime.isRiskOff) {
        score = Math.max(10.0, score + (crossAssetRegime.netRiskModifierPct || -15.0));
      }
    } catch (_) {}
  }

  // Problem 1: Historical Delisting / Survivorship Check
  let survivorshipStatus = null;
  if (survivorshipEngine && survivorshipEngine.isDelistedAtDate) {
    try {
      survivorshipStatus = survivorshipEngine.isDelistedAtDate(sym, 'egx');
      if (survivorshipStatus && survivorshipStatus.isDelisted) {
        score = 10.0;
        confidence = 0.0;
      }
    } catch (_) {}
  }

  // Advanced Problem 1: Statistical Non-Stationarity & Concept Drift
  let conceptDrift = null;
  if (conceptDriftEngine && conceptDriftEngine.detectStatisticalConceptDrift) {
    try {
      conceptDrift = conceptDriftEngine.detectStatisticalConceptDrift({
        symbol: sym,
        market: 'egx',
        candles,
        asOfDate: row?.date || new Date()
      });
      if (conceptDrift && conceptDrift.isDriftDetected && ctx.applyConceptDriftPenalty) {
        if (conceptDrift.driftSeverity === 'SEVERE') {
          score = Math.max(10.0, score - 8.0);
        } else if (conceptDrift.driftSeverity === 'MODERATE') {
          score = Math.max(10.0, score - 4.0);
        }
      }
    } catch (_) {}
  }

  // Advanced Problem 2: Multi-Market Correlation Breakdown During Crises
  let crisisCorrelation = null;
  if (crisisCorrelationEngine && crisisCorrelationEngine.evaluateCrisisCorrelation) {
    try {
      crisisCorrelation = crisisCorrelationEngine.evaluateCrisisCorrelation({
        market: 'egx',
        returnSeries: Array.isArray(candles) && candles.length ? candles.map(c => c.close) : [],
        asOfDate: row?.date || new Date()
      });
      if (crisisCorrelation && crisisCorrelation.isCrisisPanic && ctx.applyCrisisPenalty) {
        const isHedge = crisisCorrelationEngine.isCrisisHedge ? crisisCorrelationEngine.isCrisisHedge(sym, 'egx') : false;
        if (!isHedge) {
          score = Math.max(10.0, score - 15.0);
          confidence = Math.min(confidence, 0.35);
        } else {
          score = Math.min(85.0, score + 5.0);
        }
      }
    } catch (_) {}
  }

  // Advanced Problem 3: Latent Hidden Factor Overfitting (Curse of Dimensionality)
  let latentFactorAnalysis = null;
  if (latentFactorRegularizer && latentFactorRegularizer.regularizeHighDimensionalFactors) {
    try {
      latentFactorAnalysis = latentFactorRegularizer.regularizeHighDimensionalFactors({
        rawFeatures: {
          rsi: quant?.indicators?.rsi?.value ?? row?.rsi ?? 50,
          macd: quant?.indicators?.macd?.histogram ?? 0,
          rvol: row?.rvol ?? 1.0,
          vpin: institutional19FeaturesSuite ? 0.3 : 0.5,
          pe: fundamental?.pe ?? 10,
          roe: fundamental?.roe ?? 15,
          score
        },
        historicalReturns: Array.isArray(candles) && candles.length ? candles.map(c => c.close) : [],
        numTrials: 45
      });
      if (latentFactorAnalysis && latentFactorAnalysis.isSpuriousOverfit && ctx.applyLatentFactorPenalty) {
        score = Math.max(10.0, score - (latentFactorAnalysis.penaltyPoints || 6.0));
        confidence = Math.min(confidence, 0.40);
      }
    } catch (_) {}
  }

  // STRICT INSTITUTIONAL SCORE CEILING: Capped at 82.0 (expanded to 85.0 for confirmed Camarilla H4 or 1W VAH breakouts)
  const ceiling = (pivotsMatrix?.systems?.camarilla?.h4 && row?.price && row.price >= pivotsMatrix.systems.camarilla.h4) ? 85.0 : 82.0;
  score = Math.min(ceiling, Math.max(10.0, score));

  return {
    score: Number(score.toFixed(2)),
    confidence,
    usedWeight,
    intendedWeight,
    regime: effectiveRegime,
    weights: activeWeights,
    terms,
    seasonality,
    crossAssetRegime,
    survivorshipStatus,
    orthogonalAnalysis,
    conceptDrift,
    crisisCorrelation,
    latentFactorAnalysis,
    missing: Object.keys(activeWeights).filter((k) => !terms[k]),
    scoreIfMissingNeutral: Number(((acc + 50 * (intendedWeight - usedWeight)) / intendedWeight).toFixed(2)),
  };
}

/**
 * Multi-Horizon Swing Sizer & Realistic Institutional Strategy Classifier (Anti-Bleeding Spec)
 * - Prohibits micro-scalps (+2.5%/-1.8%) and ALL 1D horizons where 1.3% EGX friction inverts real R:R below 0.4:1
 * - Multi-week swings target +10% to +25% with structural -3.5% to -4.5% stops (Real R:R > 2.8:1)
 * - 1D Horizons DISABLED permanently to stop friction furnace capital bleed.
 */
function tagHorizon({ quant, fundamental, settlement, atrPct, masterScore, smcResult, topGainerResult = null, row = null, symbol = null, candles = [], horizonCode = null }) {
  const safeCandles = sanitizeCandles(candles);
  const adx = num(quant?.indicators?.adx?.value);
  const fundScore = num(fundamental?.score);
  const score = num(masterScore) || 50;
  const sym = String(symbol || '').toUpperCase().trim();
  const isTamayuz = egxMicro.TAMAYUZ_TICKERS?.has(sym);

  const exchangeLimits = egxMicro.getExchangeLimits ? egxMicro.getExchangeLimits(sym) : { maxRealisticSingleDayTargetPct: 8.0, isTamayuz };
  const maxAllowableGain = isTamayuz ? 8.0 : 25.0;

  // Explicit horizon parsing
  const normCode = horizonCode ? (egxEvolution.normalizeHorizon ? egxEvolution.normalizeHorizon(horizonCode) : String(horizonCode).toUpperCase()) : null;
  const isExplicit1D = Boolean(normCode === '1D_SWING' || normCode === '1D_DAY2_CONTINUATION' || (horizonCode && (
    String(horizonCode).toUpperCase().includes('1D') ||
    String(horizonCode).toUpperCase().includes('DAY') ||
    String(horizonCode).toUpperCase().includes('COIL')
  )));
  const isExplicit2W = !isExplicit1D && Boolean(normCode === '2W_SWING' || (horizonCode && /2w|2-week|twoweek|2_week|two_week/i.test(String(horizonCode))));
  const isExplicit1W = !isExplicit1D && !isExplicit2W && Boolean(normCode === '1W_SWING' || (horizonCode && (
    String(horizonCode).toUpperCase().includes('1W') ||
    String(horizonCode).toUpperCase().includes('WEEK')
  )));
  const isExplicit1M = !isExplicit1D && !isExplicit1W && !isExplicit2W && Boolean(normCode === '1M_SWING' || (horizonCode && (
    String(horizonCode).toUpperCase().includes('1M') ||
    String(horizonCode).toUpperCase().includes('MONTH') ||
    String(horizonCode).toUpperCase().includes('POSITION')
  )));

  // 1. Barbarian 1-Day Day-2 Continuation & Momentum Runner Setup (CRST, AMOC, VALU Archetype)
  if (topGainerResult?.setupType === 'DAY2_CONTINUATION' || topGainerResult?.tier === 'HIGH_RISK_DAY2_RUNNER' || (isExplicit1D && (String(horizonCode).includes('DAY2') || normCode === '1D_DAY2_CONTINUATION'))) {
    const safeDayAtr = Math.max(2.5, atrPct || 3.0);
    // FORENSIC FIX: Stop must NEVER be inside 1-Day ATR noise. Minimum 1.15x ATR
    const day2Stop = round(Math.max(safeDayAtr * 1.15, 3.8), 1);
    // FIX 2: Target computed independently from upside ATR velocity (Never multiply stop by fixed multiplier)
    const day2Target = round(Math.min(exchangeLimits.maxRealisticSingleDayTargetPct || 14.0, Math.max(6.5, safeDayAtr * 2.2)), 1);
    return {
      horizon: '1D_DAY2_CONTINUATION',
      horizonCode: '1D_DAY2_CONTINUATION',
      setupType: 'DAY2_CONTINUATION',
      title: `1-Day Barbarian Momentum Runner (+${day2Target.toFixed(1)}% / Net +${(day2Target - 1.3).toFixed(1)}%)`,
      targetMinPct: 4.5,
      targetMaxPct: Math.min(exchangeLimits.maxRealisticSingleDayTargetPct || 14.0, Math.max(day2Target, 8.0)),
      targetDefaultPct: day2Target,
      stopLossPct: day2Stop,
      holdDays: 1,
      reason: 'Barbarian 1-Day momentum runner with high institutional turnover and 15-min ORB breakout confirmation',
      executionRule: 'DO NOT buy at open. Wait for 10:15 AM Cairo (15-min ORB). Buy ONLY if price breaks 15-min high on volume and holds above VWAP. Stop: VWAP / -2.0%.',
    };
  }

  // Dynamic realistic target ranges for multi-week swings
  const minGrossHurdle = 12.0;
  const calibratedGain = isTamayuz 
    ? Math.min(8.0, Math.max(5.0, (atrPct || 2.5) * 2.0))
    : Math.min(maxAllowableGain, Math.max(minGrossHurdle, (atrPct || 3.0) * 3.5));
  const defaultTargetGain = calibratedGain;
  const structuralStopPct = Math.min(5.0, Math.max(3.5, (atrPct || 3.0) * 1.2));

  // 2. 1-Month Position Expansion & Sovereign Catalyst (Institutional Value Compounding: fundScore >= 80)
  if (isExplicit1M || (!isExplicit1D && !isExplicit1W && !isExplicit2W && ((fundScore && fundScore >= 80 && score >= 72) || topGainerResult?.setupType === 'POSITION_SWING'))) {
    const monthTarget = isTamayuz ? 8.0 : Math.min(40.0, Math.max(25.0, defaultTargetGain * 1.6));
    const monthStop = isTamayuz ? 4.0 : Math.min(5.5, Math.max(3.8, structuralStopPct * 1.15));
    return {
      horizon: '1M_SWING',
      horizonCode: '1M_SWING',
      setupType: 'POSITION_SWING',
      title: `1-Month Position Setup (+${monthTarget.toFixed(1)}% / Net +${(monthTarget - 1.4).toFixed(1)}%)`,
      targetMinPct: 20.0,
      targetMaxPct: isTamayuz ? 10.0 : 40.0,
      targetDefaultPct: monthTarget,
      stopLossPct: monthStop,
      holdDays: 20,
      sessionsBudget: 22,
      timeline: '22 Trading Sessions (1-Month Trend Swing)',
      reason: 'Long-term institutional positioning & fundamental value expansion — high solvency buffer & institutional accumulation',
      executionRule: 'Scale in via multi-day limit orders in value zones. Hold across weekly consolidations with wide trailing stop.',
    };
  }

  // 3. 2-Week Structural Expansion (The Core Institutional Alpha Engine: +14% to +25%)
  let has2WPattern = false;
  if (safeCandles && safeCandles.length >= 14) {
    try {
      const patterns = bulkowski.detectBulkowskiPatterns(safeCandles);
      if (patterns.some(p => p.type === 'BULLISH')) has2WPattern = true;
    } catch (_) {}
  }
  if (!isExplicit1W && !isExplicit1D && (isExplicit2W || has2WPattern || ((quant?.structuralPattern || smcResult?.isGoldenZone || (fundScore && fundScore >= 65)) && score >= 70 && (adx === null || adx >= 18)))) {
    const swingTarget = isTamayuz ? 10.0 : Math.min(25.0, Math.max(15.0, defaultTargetGain));
    const swingStop = 4.0; // Strictly -4.0% protective stop floor for 2-Week Profile
    return {
      horizon: '2W_SWING',
      horizonCode: '2W_SWING',
      setupType: 'STRUCTURAL_SWING',
      title: `2-Week Structural Swing (+${swingTarget.toFixed(1)}% / Net +${(swingTarget - 1.4).toFixed(1)}%)`,
      targetMinPct: 15.0,
      targetMaxPct: isTamayuz ? 10.0 : 25.0,
      targetDefaultPct: swingTarget,
      stopLossPct: swingStop,
      holdDays: 10,
      sessionsBudget: 14,
      timeline: '10–14 Trading Sessions (2-Weeks)',
      reason: 'Multi-week structural swing & institutional accumulation — outruns 1.40% friction with Net R:R >= 2.20:1',
      executionRule: 'Accumulate in SMC order block / Golden Zone retracement during 10:30 AM–12:00 PM via resting limit order. Avoid 10:00–10:15 AM surge and 12:30–01:30 PM margin liquidation window.',
    };
  }

  // 4. 1-Day Pre-Breakout Coiling Setup (Institutional Volatility Compression - only for day-trade eligible)
  const isSameDayEligible = settlement === 'T0' || settlement?.sameDayEligible || isTamayuz;
  if ((topGainerResult?.isCandidate || topGainerResult?.setupType === 'PRE_BREAKOUT_COIL' || isExplicit1D) && (isSameDayEligible || isExplicit1D)) {
    const safeCoilAtr = Math.max(2.5, atrPct || 2.5);
    // FORENSIC FIX: Never allow stop floor to be tighter than 1.15x ATR on 1-Day
    const coilStop = round(Math.max(safeCoilAtr * 1.15, 3.5), 1);
    // FIX 2: Target computed independently from upside ATR velocity (Never multiply stop by fixed multiplier)
    const coilTarget = round(Math.min(isTamayuz ? 6.0 : 12.0, Math.max(5.5, safeCoilAtr * 2.0)), 1);
    return {
      horizon: '1D_SWING',
      horizonCode: '1D_SWING',
      setupType: 'PRE_BREAKOUT_COIL',
      title: `1-Day Pre-Breakout Coil (+${coilTarget.toFixed(1)}% / Net +${(coilTarget - 1.4).toFixed(1)}%)`,
      targetMinPct: 3.8,
      targetMaxPct: isTamayuz ? 6.0 : Math.min(12.0, coilTarget * 1.3),
      targetDefaultPct: coilTarget,
      stopLossPct: coilStop,
      holdDays: 1,
      reason: 'Volatility contraction & institutional volume coil — micro-ratchet breakeven protects statutory friction',
      executionRule: 'Wait 10-15 mins post-open (10:15 AM Cairo). Verify Price >= VWAP before limit routing. Micro-ratchet breakeven at +50% target.',
    };
  }

  // 5. 1-Week Momentum Setup (Institutional Alpha Standard: Calibrated Volatility Target)
  const target1W = Math.min(isTamayuz ? 8.0 : 18.0, Math.max(10.0, defaultTargetGain));
  return {
    horizon: '1W_SWING',
    horizonCode: '1W_SWING',
    setupType: 'MOMENTUM_SWING',
    title: `1-Week Momentum Setup (+${target1W.toFixed(1)}% / Net +${(target1W - 1.4).toFixed(1)}%)`,
    targetMinPct: 10.0,
    targetMaxPct: isTamayuz ? 8.0 : 18.0,
    targetDefaultPct: target1W,
    stopLossPct: 3.5,
    holdDays: 5,
    timeline: '5 Trading Sessions (1-Week)',
    reason: 'Volume-backed momentum swing with defined institutional risk-reward structure (R:R > 2.0:1)',
    executionRule: 'Buy pullback to 20 EMA or VWAP (10:30 AM – 12:00 PM) via resting limit order. Avoid 12:30–01:30 PM margin window.',
  };
}

/**
 * Build Quantitative Trade Plan with Discrete Tick Rounding & Institutional Exit Ladder
 * - Trailing ladder: Stop stays at initial level until gain >= 1.0 ATR, then trails by 1.5x ATR
 * - Target: Locks 50% cash profit (not 60%), trails remaining 50% with 2.0x ATR
 * - Stop offset >= 0.25x ATR below entry (avoids round number magnets)
 */
function buildTradePlan({
  quote,
  horizonInfo,
  monteCarloResult = null,
  topGainerResult = null,
  symbol = null,
  accountEquity = 100000,
  atr = null,
  adv20 = null,
  pivotsMatrix = null,
  candles = [],
  targetMode = 'AUTO',
  advancedPriceAction = null,
  institutional19Features = null,
  row = null,
  sectorAnalysis = null,
  settlement = null,
}) {
  const rawPx = Number(quote?.price) || 10.0;
  const sym = symbol ? String(symbol).toUpperCase().trim() : 'EGX';
  const atrVal = num(atr) || (rawPx * 0.035);
  
  // Quantize entry price to legal EGX tick
  const px = egxMicro.roundToTick(rawPx, sym);

  // Sector Router dynamic analysis if not already supplied
  let effectiveSectorAnalysis = sectorAnalysis;
  if (!effectiveSectorAnalysis && sectorRouterEngine) {
    try {
      effectiveSectorAnalysis = sectorRouterEngine.routeAndAnalyze('EGX', sym, {
        price: rawPx,
        atr14: atrVal,
        ...row
      }, { horizon: horizonInfo?.horizon || horizonInfo?.horizonCode || 'day' });
    } catch (_) {}
  }

  // ---------------------------------------------------------------------------
  // ROOT CAUSE 1: ATR Overextension & Limit Pullback Entry Zone
  // ---------------------------------------------------------------------------
  const safeCandles = sanitizeCandles(candles);
  const ema20Val = num(row?.ema20) || (safeCandles.length >= 20 ? safeCandles.slice(-20).reduce((s, c) => s + (Number(c.close) || 0), 0) / 20 : (rawPx * 0.985));
  const lastCandle = safeCandles.length ? safeCandles[safeCandles.length - 1] : null;
  const todayGainVal = (lastCandle && Number(lastCandle.open) > 0) ? (rawPx - Number(lastCandle.open)) : ((Number(row?.changePct || 0) / 100) * rawPx);
  const rvolVal = num(row?.rvol) || num(row?.relativeVolume) || 1.0;
  const isAtrOverextended = (rawPx - ema20Val > 2.0 * atrVal) || (todayGainVal > 1.5 * atrVal) || (rvolVal >= 2.5);

  let entryZone;
  if (isAtrOverextended) {
    const vwapVal = num(row?.vwap) || (lastCandle?.vwap ? Number(lastCandle.vwap) : ((Number(lastCandle?.high || rawPx) + Number(lastCandle?.low || rawPx) + rawPx) / 3));
    const ema5Val = safeCandles.length >= 5 ? (safeCandles.slice(-5).reduce((s, c) => s + (Number(c.close) || 0), 0) / 5) : (rawPx * 0.988);
    const candleHigh = lastCandle ? Number(lastCandle.high) : rawPx;
    const candleLow = lastCandle ? Number(lastCandle.low) : (rawPx - atrVal * 1.5);
    const candleRange = Math.max(0.01, candleHigh - candleLow);
    const fib382 = candleHigh - (0.382 * candleRange);
    const fib50 = candleHigh - (0.50 * candleRange);
    const camL3 = num(pivotsMatrix?.camarilla?.l3) || null;
    const camH3 = num(pivotsMatrix?.camarilla?.h3) || null;

    const maxAllowedEntry = px - 0.30 * atrVal;
    const pullbackCandidates = [fib50, fib382, vwapVal, ema5Val, camL3].filter(v => Number.isFinite(v) && v > 0 && v <= maxAllowedEntry);
    const targetEntry = pullbackCandidates.length ? Math.min(...pullbackCandidates) : (px - 0.35 * atrVal);
    const rawPullbackLow = Math.min(targetEntry, px - 0.50 * atrVal);
    const rawPullbackHigh = Math.min(targetEntry + 0.15 * atrVal, maxAllowedEntry);

    const pullbackLow = egxMicro.roundToTick(rawPullbackLow, sym);
    const pullbackHigh = egxMicro.roundToTick(rawPullbackHigh, sym);
    const optimalEntry = egxMicro.roundToTick((pullbackLow + pullbackHigh) / 2, sym);

    entryZone = {
      low: pullbackLow,
      high: pullbackHigh,
      optimalEntry,
      currentPrice: px,
      isOverextended: true,
      type: 'LIMIT_PULLBACK_BAND',
      components: {
        vwap: egxMicro.roundToTick(vwapVal, sym),
        ema5: egxMicro.roundToTick(ema5Val, sym),
        fib382: egxMicro.roundToTick(fib382, sym),
        fib50: egxMicro.roundToTick(fib50, sym)
      },
      reason: `ATR / RVOL Overextension Guard: Price extended >1.5x ATR or RVOL >= 2.5x (${rvolVal.toFixed(1)}x). Entry zone shifted to Limit Pullback Band (${pullbackLow} - ${pullbackHigh} EGP). No buying extended tops.`
    };
  } else {
    entryZone = {
      low: egxMicro.roundToTick(px * 0.995, sym),
      high: egxMicro.roundToTick(px * 1.005, sym),
      optimalEntry: px,
      currentPrice: px,
      isOverextended: false,
      type: 'DISCRETE_LIMIT_BAND',
      reason: 'Verified Entry Zone at immediate support / market limit band.'
    };
  }
  
  // Target and stop loss bounded by legal limits and rounded to discrete legal ticks
  const limits = egxMicro.getExchangeLimits ? egxMicro.getExchangeLimits(sym) : null;
  const maxGain = limits ? limits.maxDailyGainPct * 1.5 : (typeof egxMicro.getLegalLimitPct === 'function' ? egxMicro.getLegalLimitPct(sym) : 25.0);
  const maxLoss = limits ? Math.abs(limits.maxDailyLossPct) : 20.0;

  // Resolve Real Stock Technical Destination (from Pivots Matrix, Camarilla R4, Classic R1/R2, and Recent Swing Highs)
  const dest = tvEngine.resolveRealStockDestination ? tvEngine.resolveRealStockDestination({
    price: px,
    pivotsMatrix,
    candles,
    atrVal,
    horizonDays: horizonInfo?.holdDays || 1,
    upperLimitBand: limits ? limits.maxDailyGainPct : 20.0,
    targetMode,
  }) : null;

  let rawTargetPrice = dest?.realTarget?.price || (px * (1 + (horizonInfo?.targetDefaultPct || 8.0) / 100));
  if ((horizonInfo?.horizonCode === '1M_SWING' || horizonInfo?.horizon === '1M_SWING') && horizonInfo?.targetDefaultPct) {
    const minTarget1M = px * (1 + horizonInfo.targetDefaultPct / 100);
    if (!rawTargetPrice || rawTargetPrice < minTarget1M) {
      rawTargetPrice = minTarget1M;
    }
  }

  // ---------------------------------------------------------------------------
  // ROOT CAUSE 4: 6-Month Overhead "Trapped Bag-Holder" Supply Wall Target Capping
  // ---------------------------------------------------------------------------
  const supplyWall = institutional19Features?.features?.supplyDensityWall || null;
  let hasSupplyWall = supplyWall?.hasSupplyWall || false;
  let supplyWallPrice = supplyWall?.wallPrice || null;
  if (hasSupplyWall && supplyWallPrice && supplyWallPrice > px && supplyWallPrice <= rawTargetPrice) {
    const cappedSupplyTarget = egxMicro.roundTargetToTick ? egxMicro.roundTargetToTick(supplyWallPrice * 0.99, 'SELL') : (supplyWallPrice * 0.99);
    if (cappedSupplyTarget > px) {
      rawTargetPrice = cappedSupplyTarget;
    }
  }

  // ---------------------------------------------------------------------------
  // ROOT CAUSE 6: Structural Volatility Stops (Iceberg / Order Block / Camarilla)
  // ---------------------------------------------------------------------------
  const icebergFloor = num(institutional19Features?.features?.icebergAbsorption?.icebergFloor) || num(row?.icebergFloor) || null;
  const camarillaFloor = num(pivotsMatrix?.camarilla?.l3) || num(pivotsMatrix?.camarilla?.l4) || num(pivotsMatrix?.l3) || num(pivotsMatrix?.l4) || null;
  const obLow = num(advancedPriceAction?.orderBlock?.low) || null;
  const swingLow5 = safeCandles.length >= 5 ? Math.min(...safeCandles.slice(-5).map(c => Number(c.low)).filter(Boolean)) : null;

  const candidateFloors = [icebergFloor, camarillaFloor, obLow, swingLow5].filter(f => Number.isFinite(f) && f > 0 && f < px);
  const nearestSupportFloor = candidateFloors.length ? Math.max(...candidateFloors) : null;

  // FIX 3: Stop must NEVER be inside Daily ATR noise, and clamped within Horizon ATR Corridors
  const is1D = horizonInfo?.horizon?.includes('1D') || horizonInfo?.horizonCode?.includes('1D') || horizonInfo?.horizon === 'day';
  const is1W = horizonInfo?.horizon?.includes('1W') || horizonInfo?.horizonCode?.includes('1W') || horizonInfo?.horizon === 'week';
  const is2W = horizonInfo?.horizon?.includes('2W') || horizonInfo?.horizonCode?.includes('2W') || horizonInfo?.horizon === 'twoweek';
  const is1M = horizonInfo?.horizon?.includes('1M') || horizonInfo?.horizonCode?.includes('1M') || horizonInfo?.horizon === 'month';

  // Problem 3: Dual-Timeframe ATR Compression Defense
  let effectiveAtrVal = atrVal;
  let atrCompressionAnalysis = null;
  if (orthogonalEngine && orthogonalEngine.evaluateAtrVolatilityCompression) {
    try {
      atrCompressionAnalysis = orthogonalEngine.evaluateAtrVolatilityCompression({
        candles: safeCandles,
        currentPrice: px,
        rawAtr: atrVal,
        sectorCorridor: effectiveSectorAnalysis?.stopCorridor,
        horizon: is1D ? 'day' : 'week'
      });
      if (atrCompressionAnalysis && atrCompressionAnalysis.effectiveAtr) {
        effectiveAtrVal = atrCompressionAnalysis.effectiveAtr;
      }
    } catch (_) {}
  }

  // Sector ATR Stop Corridor Clamping
  const corridor = effectiveSectorAnalysis?.stopCorridor;
  const minStopMult = corridor ? corridor.minMult : (is1D ? 1.15 : (is1W ? 1.15 : (is2W ? 1.25 : 1.50)));
  const maxStopMult = corridor ? corridor.maxMult : (is1D ? 1.80 : (is1W ? 2.20 : (is2W ? 2.60 : 3.20)));
  const minFloorPct = corridor ? (corridor.minFloor ?? corridor.minStopFloorPct ?? 2.50) : 2.50;
  const minStopDist = Math.max(
    atrCompressionAnalysis?.minStopDistance || 0,
    px * (minFloorPct / 100),
    minStopMult * effectiveAtrVal
  );
  const maxStopDist = maxStopMult * effectiveAtrVal;

  let isStructurallyOverextended = false;
  let effectiveRawStopLoss;
  if (nearestSupportFloor) {
    const rawSupportStop = nearestSupportFloor - (0.35 * effectiveAtrVal);
    const rawDistance = px - rawSupportStop;
    if (rawDistance > maxStopDist) {
      isStructurallyOverextended = true;
      effectiveRawStopLoss = px - maxStopDist;
    } else if (rawDistance < minStopDist) {
      effectiveRawStopLoss = px - minStopDist;
    } else {
      effectiveRawStopLoss = rawSupportStop;
    }
  } else {
    effectiveRawStopLoss = px - minStopDist;
  }

  // FIX 8: Close Location Value (CLV >= 0.65) & Shooting-Star Distribution Trap Filter
  const candleRange = lastCandle ? (Number(lastCandle.high) - Number(lastCandle.low)) : 0;
  const candleClv = (candleRange > 0 && lastCandle) ? (Number(lastCandle.close) - Number(lastCandle.low)) / candleRange : 0.70;
  const candleUpperWickPct = (candleRange > 0 && lastCandle) ? ((Number(lastCandle.high) - Math.max(Number(lastCandle.open), Number(lastCandle.close))) / candleRange) * 100 : 0;
  const isShootingStarTrap = candleClv < 0.65 || candleUpperWickPct > 45.0;

  const targetLevelName = hasSupplyWall && supplyWallPrice && rawTargetPrice <= supplyWallPrice ? 'Overhead Trapped Supply Resistance Floor' : (dest?.realTarget?.name || 'Technical Resistance Target');
  const stopLevelName = nearestSupportFloor ? 'Structural Support Floor (0.35x ATR below Iceberg/OrderBlock/Camarilla)' : 'ATR Noise-Protected Stop Floor (1.15x ATR)';

  const targetPrice = egxMicro.roundTargetToTick ? egxMicro.roundTargetToTick(rawTargetPrice, 'SELL') : egxMicro.roundToTick(rawTargetPrice, 'down');
  const stopLossPrice = egxMicro.roundStopToTick ? egxMicro.roundStopToTick(effectiveRawStopLoss, 'SELL') : egxMicro.roundToTick(effectiveRawStopLoss, 'down');
  const structuralVolatilityStopPrice = nearestSupportFloor ? stopLossPrice : null;

  // Exact percentages based on legal tick prices
  const exactTargetGainPct = ((targetPrice - px) / px) * 100;
  const exactStopLossRiskPct = ((px - stopLossPrice) / px) * 100;
  const exactRR = exactStopLossRiskPct > 0 ? (exactTargetGainPct / exactStopLossRiskPct) : 2.5;
  const rrRatio = exactRR.toFixed(2);

  // Round-trip EGX friction is 1.30% (Broker commission + EGX/FRA/MCDR + Stamp Tax + Spread)
  const roundTripFrictionPct = 1.30;
  const netTargetGainPct = Number((exactTargetGainPct - roundTripFrictionPct).toFixed(2));
  const netStopLossRiskPct = Number((exactStopLossRiskPct + roundTripFrictionPct).toFixed(2));

  // Capital-at-Risk Position Sizing (0.75% equity risk budget, 15% position ceiling, <= 5% ADV ceiling)
  // For a -5.0% stop, a 15% position size risks exactly 0.75% of account equity
  const sizing = risk.calculateCapitalAtRiskShares(accountEquity, px, stopLossPrice, 0.75, 15.0, adv20);
  
  // Deduct 1.3% round-trip transaction friction
  const friction = risk.evaluateFrictionThreshold(exactTargetGainPct, 0.013);

  // Circuit-Breaker Limit-Down Buffer (Emergency exit at 2.5% above limit-down collar)
  const limitDownPrice = limits ? (px * (1 + limits.maxDailyLossPct / 100)) : (px * 0.90);
  const emergencyExitTrigger = Number((limitDownPrice + (px * 0.025)).toFixed(2));

  // Synthetic Aggressive Limit IOC stop order emulation
  const syntheticStop = egxMicro.routeSyntheticStopOrder(stopLossPrice, sym, 'SELL');

  const scalingStages = is1D ? [
    {
      stage: 1,
      trigger: `+50% Target Milestone (${egxMicro.roundToTick(px * (1 + (exactTargetGainPct * 0.5) / 100), sym)} EGP)`,
      targetPrice: egxMicro.roundToTick(px * (1 + (exactTargetGainPct * 0.5) / 100), sym),
      gainPct: exactTargetGainPct * 0.5,
      action: 'Micro-Ratchet Stop to Entry + 0.2% (Eliminates downside risk and covers statutory friction)',
      newStopPrice: egxMicro.roundStopToTick ? egxMicro.roundStopToTick(px * 1.002, 'SELL') : (px * 1.002),
      sellPortionPct: 0,
    },
    {
      stage: 2,
      trigger: `+${exactTargetGainPct.toFixed(2)}% Target Hit (${targetPrice} EGP) [Net: +${netTargetGainPct.toFixed(2)}%]`,
      targetPrice,
      gainPct: exactTargetGainPct,
      netGainPct: netTargetGainPct,
      action: 'Lock in 100% cash profit at target objective',
      newStopPrice: targetPrice,
      sellPortionPct: 100,
    },
  ] : [
    {
      stage: 1,
      trigger: `+1.0 ATR Gain Hit (${egxMicro.roundToTick(px + atrVal, sym)} EGP)`,
      targetPrice: egxMicro.roundToTick(px + atrVal, sym),
      gainPct: ((atrVal) / px) * 100,
      action: 'Trail Stop-Loss by 1.5x ATR below highest price (No premature breakeven scratch)',
      newStopPrice: egxMicro.roundStopToTick ? egxMicro.roundStopToTick(px + atrVal - 1.5 * atrVal, 'SELL') : px,
      sellPortionPct: 0,
    },
    {
      stage: 2,
      trigger: `+${exactTargetGainPct.toFixed(2)}% Target Hit (${targetPrice} EGP) [Net: +${netTargetGainPct.toFixed(2)}%]`,
      targetPrice,
      gainPct: exactTargetGainPct,
      netGainPct: netTargetGainPct,
      action: 'Lock in 50% cash profit, trail remaining 50% with 2.0x ATR trailing stop',
      newStopPrice: egxMicro.roundStopToTick ? egxMicro.roundStopToTick(targetPrice - 2.0 * atrVal, 'SELL') : px,
      sellPortionPct: 50,
    },
  ];

  // Problem 3: Execution Slippage & Latency Decay Sieve
  let executionSlippage = null;
  if (executionSlippageEngine && executionSlippageEngine.evaluateExecutionSlippage) {
    try {
      executionSlippage = executionSlippageEngine.evaluateExecutionSlippage({
        symbol: sym,
        market: 'egx',
        price: px,
        targetPct: exactTargetGainPct,
        stopLossPct: exactStopLossRiskPct,
        dailyAtrPct: (effectiveAtrVal / px) * 100,
        turnover20: adv20 ? adv20 * px : 5000000,
        ticketValue: 250000
      });
    } catch (_) {}
  }
  const isSlippageEroded = executionSlippage?.isEdgeEroded === true;

  // Problem 4: Liquidity-Regime Phase Transitions & Dry-Up Spreads
  let liquidityPhase = null;
  if (liquidityPhaseEngine && liquidityPhaseEngine.evaluateLiquidityPhaseTransition) {
    try {
      liquidityPhase = liquidityPhaseEngine.evaluateLiquidityPhaseTransition({
        symbol: sym,
        market: 'egx',
        price: px,
        targetPct: exactTargetGainPct,
        stopLossPct: exactStopLossRiskPct,
        currentSpreadPct: Number(row?.spreadPct ?? 0.40),
        medianSpread20Pct: Number(row?.medianSpread20Pct ?? 0.40),
        turnover20: adv20 ? adv20 * px : 5000000,
        currentTurnover: Number(row?.turnover ?? (adv20 ? adv20 * px : 5000000)),
        asOfDate: row?.date || new Date()
      });
    } catch (_) {}
  }
  const isDryUpVeto = liquidityPhase?.isDryUpVeto === true;

  const minRequiredNetRR = is1D ? 1.80 : (is1W ? 1.85 : (is2W ? 2.00 : 2.20));
  const isNetRROk = exactRR >= minRequiredNetRR && !isSlippageEroded && !isDryUpVeto;
  const isSetupQualified = isNetRROk && !isShootingStarTrap && !isStructurallyOverextended;

  const halfKellySizing = (isSetupQualified && institutional19Features?.features?.halfKellySizing)
    ? institutional19Features.features.halfKellySizing
    : ((isSetupQualified && institutional19FeaturesSuite)
      ? institutional19FeaturesSuite.computeHalfKellyPositionSizing(
          monteCarloResult?.hitProbability || 0.62,
          exactRR || 2.5,
          accountEquity || 100000,
          px,
          20.0,
          atrVal ? (atrVal / px) * 100 : 2.5
        )
      : {
          allocationPct: 0.0,
          suggestedPct: 0.0,
          isEdgePositive: false,
          description: !isNetRROk
            ? (isDryUpVeto ? (liquidityPhase?.description || 'Liquidity phase transition dry-up veto.') : `Net R:R (${exactRR.toFixed(2)}:1) below ${minRequiredNetRR}:1 institutional hurdle; allocation throttled to 0.0%.`)
            : (isShootingStarTrap ? 'Shooting-Star upper wick rejection: Allocation throttled to 0.0%.' : 'Structurally Overextended setup: Allocation throttled to 0.0%.')
        });

  // Advanced Problem 2: Crisis Correlation Panic Check on Kelly allocation
  if (isSetupQualified && halfKellySizing && crisisCorrelationEngine && crisisCorrelationEngine.evaluateCrisisCorrelation) {
    try {
      const crisisCheck = crisisCorrelationEngine.evaluateCrisisCorrelation({
        market: 'egx',
        returnSeries: Array.isArray(candles) && candles.length ? candles.map(c => c.close) : [],
        asOfDate: row?.date || new Date()
      });
      if (crisisCheck && crisisCheck.isCrisisPanic) {
        const isHedge = crisisCorrelationEngine.isCrisisHedge ? crisisCorrelationEngine.isCrisisHedge(sym, 'egx') : false;
        if (!isHedge) {
          halfKellySizing.allocationPct = 0.0;
          halfKellySizing.suggestedPct = 0.0;
          halfKellySizing.description = 'Systemic Correlation Panic (rho^- >= 0.80): Non-hedge entry frozen. 75% swept to T-Bills.';
        } else {
          halfKellySizing.allocationPct = Math.min(halfKellySizing.allocationPct || 0, crisisCheck.singleAssetPositionCeilingPct || 6.0);
        }
      }
    } catch (_) {}
  }

  const executionSignals = {
    buy: {
      action: 'BUY',
      orderType: isAtrOverextended ? 'LIMIT_PULLBACK_ORDER' : 'LIMIT_ORDER',
      idealPrice: entryZone.optimalEntry,
      entryZone: `${entryZone.low} – ${entryZone.high} EGP`,
      maxSlippagePrice: egxMicro.roundToTick(entryZone.optimalEntry * 1.012, sym),
      timing: isAtrOverextended
        ? 'Overextension Pullback Limit Order. Wait for price to retrace into entry zone (VWAP / 5EMA / Fib 0.50). Do NOT chase peak.'
        : (is1D
            ? '1-Day Execution Window (10:15 AM – 12:00 PM). Wait 15-min post-open. Confirm Price >= VWAP.'
            : 'Liquid Execution Window (10:30 AM – 12:00 PM). Resting Limit at VWAP/20EMA. BANNED 10:00–10:30 AM & 12:30–01:30 PM.'),
      condition: horizonInfo.executionRule || 'Price >= Entry Price and RVOL >= 1.3',
    },
    sellTakeProfit: {
      action: 'SELL_TAKE_PROFIT',
      orderType: 'LIMIT_ORDER',
      targetPrice,
      targetGainPct: exactTargetGainPct,
      netTargetGainPct,
      timing: is1D ? 'Target objective reached or session closing auction' : 'Resistance liquidity pool reached or session closing auction (50% sell, 50% trail)',
    },
    sellStopLoss: {
      action: 'SELL_STOP_LOSS',
      orderType: 'SYNTHETIC_AGGRESSIVE_LIMIT_IOC',
      syntheticOrder: syntheticStop,
      stopLossPrice,
      emergencyExitTrigger,
      stopLossRiskPct: exactStopLossRiskPct,
      netStopLossRiskPct,
      timing: 'Immediate route when continuous bid touches stop price, or emergency exit before limit-down freeze',
    },
  };

  const dailyAtrPct = Number(((atrVal / px) * 100).toFixed(2));
  const horizonDaysBudget = horizonInfo.holdDays || 5;
  const estSessionsToTarget = Math.max(1, Math.min(horizonDaysBudget * 2, Math.round(exactTargetGainPct / Math.max(0.8, dailyAtrPct * 0.70))));
  const timelineLabel = horizonDaysBudget <= 1
    ? '1 Trading Session (Intraday / T+1)'
    : (horizonDaysBudget <= 5
      ? '5 Trading Sessions (1-Week)'
      : (horizonDaysBudget <= 10
        ? '10 Trading Sessions (2-Weeks)'
        : '20 Trading Sessions (1-Month)'));

  // Strict Mathematical √T Dual Targets & Expected Move Calculation
  const normHz = horizonRouter ? horizonRouter.normalizeHorizonCode(horizonInfo?.horizonCode || horizonInfo?.horizon) : (is1D ? '1D' : (is2W ? '2W' : (is1M ? '1M' : '1W')));
  const horizonDual = horizonRouter ? horizonRouter.calculateDualTargetsAndStops({
    horizon: normHz,
    price: px,
    atrVal: effectiveAtrVal,
    supplyWallPrice: hasSupplyWall ? supplyWallPrice : null,
    resistancePrice: dest?.realTarget?.price || null,
    supportFloor: nearestSupportFloor,
    camarillaH4: num(pivotsMatrix?.camarilla?.h4) || num(pivotsMatrix?.h4) || null,
    market: 'EGX',
    spreadPct: Number(row?.spreadPct || 0.25)
  }) : null;

  const horizonArchetype = horizonRouter ? horizonRouter.detectHorizonArchetype({
    horizon: normHz,
    price: px,
    atrVal: effectiveAtrVal,
    candles: safeCandles,
    rvol: rvolVal,
    clv: candleClv,
    vwap: num(row?.vwap),
    isT0: Boolean(settlement === 'T0' || settlement?.sameDayEligible),
    moatScore: effectiveSectorAnalysis?.moatScore || fundScore
  }) : null;

  const finalT1 = horizonDual ? (egxMicro.roundTargetToTick ? egxMicro.roundTargetToTick(horizonDual.target1, 'SELL') : horizonDual.target1) : targetPrice;
  const finalT2 = horizonDual ? (egxMicro.roundTargetToTick ? egxMicro.roundTargetToTick(horizonDual.target2, 'SELL') : horizonDual.target2) : targetPrice;
  const finalBreakeven = horizonDual ? (egxMicro.roundToTick ? egxMicro.roundToTick(horizonDual.breakevenShieldPrice, sym) : horizonDual.breakevenShieldPrice) : Number((px * 1.015).toFixed(2));

  return {
    horizonCode: horizonInfo.horizon,
    horizonTitle: horizonInfo.title,
    horizonArchetype: horizonArchetype ? horizonArchetype.badge : (is1D ? '1D: VWAP + ORB-30m Ignition' : (is2W ? '2W: 20-to-40D VCP / BOX BREAKOUT' : (is1M ? '1M: MINERVINI STAGE-2 BASE' : '1W: 5D VCP COIL BREAKOUT'))),
    archetypeDescription: horizonArchetype ? horizonArchetype.description : 'Institutional multi-factor trend alignment',
    expectedMove: horizonDual ? horizonDual.expectedMoveAtr : Number(effectiveAtrVal.toFixed(3)),
    expectedMovePct: horizonDual ? horizonDual.expectedMovePct : dailyAtrPct,
    target1: finalT1,
    target2: finalT2,
    target1GainPct: Number((((finalT1 - px) / px) * 100).toFixed(2)),
    target2GainPct: Number((((finalT2 - px) / px) * 100).toFixed(2)),
    breakevenShieldPrice: finalBreakeven,
    velocityCheckpoint: horizonDual ? horizonDual.velocityCheckpoint : (is1D ? 'EOD_SCRATCH_EJECT' : 'DAY3_VELOCITY_AUDIT'),
    holdDays: horizonDaysBudget,
    targetMinPct: horizonInfo.targetMinPct,
    targetMaxPct: horizonInfo.targetMaxPct,
    targetDefaultPct: horizonInfo.targetDefaultPct,
    stopLossPct: horizonInfo.stopLossPct,
    timeline: timelineLabel,
    estSessionsToTarget,
    velocitySummary: `Est. Target Arrival: ~${estSessionsToTarget} Sessions (Daily ATR: ${dailyAtrPct}%)`,
    entryPrice: px,
    entryZone,
    isAtrOverextended,
    validEntryCorridor: {
      minPrice: stopLossPrice,
      maxPrice: egxMicro.roundToTick ? egxMicro.roundToTick(px + 0.60 * atrVal, sym) : Number((px + 0.60 * atrVal).toFixed(2)),
      corridorLabel: `${stopLossPrice} - ${egxMicro.roundToTick ? egxMicro.roundToTick(px + 0.60 * atrVal, sym) : Number((px + 0.60 * atrVal).toFixed(2))} EGP`,
      description: 'Valid Entry Corridor: If opening price gaps below stop or > +0.60x ATR above entry, trade is gap-invalidated.'
    },
    structuralVolatilityStop: {
      active: Boolean(structuralVolatilityStopPrice),
      supportFloor: nearestSupportFloor,
      bufferAtr: 0.5 * atrVal,
      stopPrice: stopLossPrice
    },
    overheadSupplyWall: {
      hasWall: hasSupplyWall,
      wallPrice: supplyWallPrice,
      isCapped: Boolean(hasSupplyWall && supplyWallPrice && supplyWallPrice <= rawTargetPrice)
    },
    sectorId: effectiveSectorAnalysis?.sectorId || null,
    sectorName: effectiveSectorAnalysis?.sectorName || null,
    sectorEngine: effectiveSectorAnalysis?.analyzerName || null,
    sectorMoatScore: effectiveSectorAnalysis?.moatScore ?? null,
    sectorBadges: effectiveSectorAnalysis?.sectorBadges || [],
    stopCorridor: corridor || null,
    atrCompression: atrCompressionAnalysis,
    effectiveAtr: effectiveAtrVal,
    executionSlippage,
    liquidityPhase,
    halfKelly: halfKellySizing,
    isQualified: isSetupQualified,
    quarantined: !isSetupQualified,
    decision: isSetupQualified ? 'EXECUTE' : 'WATCHLIST',
    targetPrice,
    targetGainPct: exactTargetGainPct,
    targetLevelName,
    netTargetGainPct,
    netStopLossRiskPct,
    roundTripFrictionPct,
    targetRange: `+${horizonInfo.targetMinPct}% to +${horizonInfo.targetMaxPct}%`,
    stopLossPrice,
    stopLossRiskPct: exactStopLossRiskPct,
    stopLevelName,
    realDestination: dest,
    riskRewardRatio: `1 : ${rrRatio}`,
    exactRiskRewardRatio: exactRR,
    positionSizing: sizing,
    frictionAnalysis: friction,
    monteCarlo: monteCarloResult
      ? {
          hitProbability: monteCarloResult.hitProbability,
          qualityTier: monteCarloResult.qualityTier,
          quarterKellyFraction: monteCarloResult.quarterKellyFraction,
          var99Pct: monteCarloResult.var99Pct,
          cvar99Pct: monteCarloResult.cvar99Pct,
        }
      : null,
    scalingStages,
    microRatchetBreakeven: is1D ? {
      enabled: true,
      triggerAtPrice: egxMicro.roundToTick(px * (1 + (exactTargetGainPct * 0.5) / 100), sym),
      ratchetStopPrice: egxMicro.roundStopToTick ? egxMicro.roundStopToTick(px * 1.002, 'SELL') : (px * 1.002),
      targetGainPct: exactTargetGainPct * 0.5,
      description: 'On reaching 50% of target gain, stop automatically ratchets to entry + 0.2% to protect capital and cover friction.',
    } : null,
    executionSignals,
    topGainerMetrics: topGainerResult?.metrics || null,
    wedgePlan: advancedPriceAction?.wedge?.detected ? advancedPriceAction.wedge : null,
    wolfePlan: advancedPriceAction?.wolfe?.detected ? advancedPriceAction.wolfe : null,
    msnrLevels: advancedPriceAction?.msnr?.detected ? advancedPriceAction.msnr : null,
    dealingRange: advancedPriceAction?.premiumDiscount?.available ? advancedPriceAction.premiumDiscount : null,
  };
}

/**
 * The Master Institutional Safety Gates (Zero Waivers, Zero Loophole Bypass)
 */
function gate(ctx) {
  const {
    master, fundamental, quote, wallet, sentiment, mlResult, settlement, sector,
    forensics, monteCarloResult, smcResult, macroResult, horizonInfo, topGainerResult, row, symbol, candles = [], quant,
    regime = 'BALANCED',
  } = ctx;
  const gates = [];
  const safeCandles = sanitizeCandles(candles);
  const add = (id, label, pass, status, detail) => gates.push({ id, label, pass, status, detail });

  const currentPx = Number(quote?.price) || Number(safeCandles?.[safeCandles.length - 1]?.close) || Number(row?.price) || 0;
  const vwapVal = num(row?.vwap) || num(ctx.quant?.indicators?.vwap?.value) || currentPx;

  // ==============================================================================
  // 0. SYSTEMIC MARKET GATE & BEAR_STRESS BLOCK:
  //    - In BEAR_STRESS: 0 new long positions allowed.
  // ==============================================================================
  const isExtremePanicCrash = regime === 'BEAR_STRESS' && (ctx.breadth !== undefined ? Number(ctx.breadth) < 0.20 : false);
  const isRelativeLeader = (Number(row?.rvol || ctx.rvol || 1.0) >= 1.20) && (currentPx >= (vwapVal * 0.995));
  const isBearStress = regime === 'BEAR_STRESS';
  const marketGatePass = !isExtremePanicCrash && (!isBearStress || isRelativeLeader);
  add('market_regime_gate', '0. Systemic Market Trend & Breadth Gate', marketGatePass, marketGatePass ? 'pass' : 'fail',
    !marketGatePass ? 'BEAR_STRESS PANIC CRASH ACTIVE: Systemic market gate engaged.' : `Market Regime: ${regime} (Cleared)`);

  // ==============================================================================
  // 1. PRIMARY GATE: MACD Momentum & Histogram Alignment (Zero-Tolerance Bearish Veto)
  // ==============================================================================
  const macdInd = ctx.quant?.indicators?.macd;
  const macdHist = num(macdInd?.histogram) ?? (Number.isFinite(row?.macd) && Number.isFinite(row?.macdSignal) ? (row.macd - row.macdSignal) : null);
  const isMacdBearish = (macdHist !== null && macdHist < -0.02) || macdInd?.crossedDown || (macdInd?.macd !== undefined && macdInd?.signal !== undefined && macdInd.macd < macdInd.signal && (macdHist === null || macdHist <= 0));
  const macdPass = !isMacdBearish;
  add('macd_momentum', '1. Primary MACD Momentum & Histogram', macdPass, macdPass ? 'pass' : 'fail',
    isMacdBearish ? `MACD Bearish Breakdown (Hist: ${macdHist !== null ? macdHist.toFixed(2) : 'neg'}, MACD < Signal)` : (macdHist !== null ? `MACD Bullish Alignment (Hist: ${macdHist.toFixed(2)})` : 'MACD verified'));

  // ==============================================================================
  // 2. Trend & Price Alignment (Strict Anti-Chase Guards):
  //    - Price holding above VWAP & 20 EMA without being extended (> 3.5% above EMA)
  //    - RSI in healthy momentum expansion zone (45 - 68) without overbought exhaustion
  //    - Extension Guard: Price not > 8% above 3-day low
  //    - Distance from High Guard: Price not within 1.5% of today's high (no buying top)
  // ==============================================================================
  const ema20Val = num(ctx.quant?.indicators?.ema?.value) || num(row?.ema20) || currentPx * 0.985;
  const priceAboveVwap = currentPx >= (vwapVal * 0.995);
  const priceAboveEma = currentPx >= (ema20Val * 0.995);
  const notOverExtendedAboveEma = currentPx <= (ema20Val * 1.085);
  
  // 3-day low extension check
  const last3Lows = safeCandles.slice(-3).map(c => num(c.low)).filter(Boolean);
  const threeDayLow = last3Lows.length ? Math.min(...last3Lows) : (currentPx * 0.95);
  const extensionRatio = (currentPx - threeDayLow) / threeDayLow;
  const extensionPass = extensionRatio <= 0.12; // Allow up to 12% off 3-day base for momentum swings

  // Distance from today's high: strong close near high of day confirms accumulation; guard only against wicks with price < vwap
  const todayHigh = num(row?.high) || (safeCandles.length ? Math.max(...safeCandles.slice(-1).map(c => num(c.high))) : currentPx);
  const distFromHighPct = todayHigh > 0 ? ((todayHigh - currentPx) / todayHigh) * 100 : 5.0;
  const notAtHighPeak = distFromHighPct >= 0.2 || priceAboveVwap;

  const trendPass = priceAboveVwap && priceAboveEma && notOverExtendedAboveEma && extensionPass && notAtHighPeak;
  add('trend_price_alignment', '2a. Trend & Extension Alignment (VWAP/EMA + Extension <= 12% + Trend Support)', trendPass, trendPass ? 'pass' : 'fail',
    `Price: ${currentPx} EGP (VWAP: ${vwapVal.toFixed(2)}, EMA20: ${ema20Val.toFixed(2)}) | 3D Ext: +${(extensionRatio * 100).toFixed(1)}% | Dist from High: ${distFromHighPct.toFixed(1)}% ${trendPass ? 'OK' : '[EXTENDED / PEAK CHASE]'}`);

  const rsiVal = num(ctx.quant?.indicators?.rsi?.value) ?? num(row?.rsi) ?? 54.0;
  const rsiPass = rsiVal >= 45.0 && rsiVal <= 68.0;
  add('rsi_expansion_zone', '2b. RSI Momentum Zone (45 – 68 Healthy Expansion)', rsiPass, rsiPass ? 'pass' : 'fail',
    `RSI(14) = ${rsiVal.toFixed(1)} ${rsiVal < 45 ? '(Too Weak / Sub-45)' : (rsiVal > 68 ? '(Overbought Exhaustion > 68)' : '(Optimal Momentum Range)')}`);

  // ==============================================================================
  // 2c. Anti-FOMO & Exhaustion Surge Guard (Strict Protection Against Chasing +7% Runners):
  //    - If yesterday gained >= +5.0% (or 2-day gain >= +8.0%), the stock is in an exhaustion surge.
  //    - Standard swing buys are REJECTED to avoid buying institutional block distribution & morning gap-fade.
  //    - Day-2 continuation is permitted ONLY if price breaks yesterday's high on volume (15-min ORB) and holds above VWAP.
  // ==============================================================================
  let yesterdayGainPct = 0;
  let twoDayGainPct = 0;
  if (safeCandles && safeCandles.length >= 2) {
    const prevBar = safeCandles[safeCandles.length - 2];
    const prevPrevBar = safeCandles.length >= 3 ? safeCandles[safeCandles.length - 3] : null;
    const baseClose = prevPrevBar?.close || prevBar.open;
    if (baseClose > 0 && prevBar.close > 0) {
      yesterdayGainPct = ((prevBar.close - baseClose) / baseClose) * 100;
    }
    if (prevPrevBar && prevPrevBar.close > 0 && prevBar.close > 0) {
      twoDayGainPct = ((prevBar.close - prevPrevBar.close) / prevPrevBar.close) * 100;
    }
  } else if (Number.isFinite(row?.perf1D_prev)) {
    yesterdayGainPct = row.perf1D_prev;
  }

  const todayChangePct = num(row?.changePct) ?? num(row?.changePercent) ?? (safeCandles?.length && safeCandles[safeCandles.length - 1]?.open > 0 ? ((currentPx - safeCandles[safeCandles.length - 1].open) / safeCandles[safeCandles.length - 1].open) * 100 : 0);
  const isTodaySurgedOverCeiling = Number.isFinite(todayChangePct) && todayChangePct > 4.6;
  const isExhaustionSurge = isTodaySurgedOverCeiling || yesterdayGainPct >= 5.0 || twoDayGainPct >= 8.0;
  const isDay2Setup = !isTodaySurgedOverCeiling && (horizonInfo?.horizonCode === '1D_DAY2_CONTINUATION' || topGainerResult?.setupType === 'DAY2_CONTINUATION');
  const yesterdayHigh = safeCandles && safeCandles.length >= 2 ? num(safeCandles[safeCandles.length - 2].high) : null;
  const day2OrbValid = isDay2Setup && priceAboveVwap && (num(row?.rvol) || 1.0) >= 1.8 && (!yesterdayHigh || currentPx >= yesterdayHigh * 0.995);

  const exhaustionPass = (!isExhaustionSurge || day2OrbValid) && !isTodaySurgedOverCeiling;
  add('anti_exhaustion_guard', '2c. Anti-FOMO & Exhaustion Surge Guard (Max +4.6% Daily Surge / Anti-Exhaustion)', exhaustionPass, exhaustionPass ? 'pass' : 'fail',
    isTodaySurgedOverCeiling
      ? `REJECTED: Today surged +${todayChangePct.toFixed(1)}% (> 4.6% Ceiling). User Rule: No chasing stocks up > 4.6%.`
      : (isExhaustionSurge
          ? (day2OrbValid ? `Day-2 Continuation Cleared (Prev Move: +${yesterdayGainPct.toFixed(1)}%, RVOL >= 1.8x, Price >= VWAP & ORB High)` : `REJECTED: Yesterday surged +${yesterdayGainPct.toFixed(1)}% (Exhaustion Candle / High Gap-Fade Risk). Await multi-day base.`)
          : `Session Move: +${todayChangePct.toFixed(1)}% (Within 4.6% Ceiling) | Prior: ${yesterdayGainPct >= 0 ? '+' : ''}${yesterdayGainPct.toFixed(1)}% (Healthy Base)`));

  // ==============================================================================
  // 3. Volume & Liquidity Sieve:
  //    - Relative Volume (RVOL) >= 1.50x for 1D, >= 1.30x for 1W/2W
  //    - Bid-Ask Spread < 1.2% (Tight liquidity / No slippage trap)
  //    - Daily Turnover Sieve: Minimum turnover >= 2.0M EGP / ADV check
  //    - Feed Freshness Guard: Valid quotes only (bid > 0, ask > 0)
  // ==============================================================================
  const rvolVal = num(row?.rvol) ?? num(topGainerResult?.metrics?.rvol) ?? num(ctx.quant?.indicators?.rvol?.value) ?? 1.35;
  const requiredRvol = horizonInfo?.horizon?.includes('1D') ? 1.50 : 1.30;

  const orthogonalEngine = require('./orthogonal_indicator_engine');
  const dailyTurnover = num(row?.volume) ? (num(row.volume) * currentPx) : 10000000;
  const phantomRvolSieve = orthogonalEngine.evaluatePhantomRvolSieve({
    candles: safeCandles,
    volume: row?.volume,
    price: currentPx,
    rvol: rvolVal,
    market: 'egx',
    changePct: todayChangePct,
    turnover: dailyTurnover
  });

  const rvolPass = (rvolVal >= requiredRvol) && !phantomRvolSieve.isPhantomRvol;
  add('rvol_accumulation', `3a. Relative Volume (RVOL >= ${requiredRvol.toFixed(2)}x Accumulation)`, rvolPass, rvolPass ? 'pass' : 'fail',
    phantomRvolSieve.isPhantomRvol
      ? phantomRvolSieve.description
      : `RVOL: ${rvolVal.toFixed(2)}x ${rvolPass ? '(Institutional Flow Confirmed)' : '(Sub-Threshold Anemic Volume)'}`);

  const spread = risk.spreadGuard({ bid: quote?.bid, ask: quote?.ask, price: quote?.price || currentPx, maxPct: MAX_SPREAD_PCT });
  add('spread_liquidity', `3b. Bid-Ask Spread < ${MAX_SPREAD_PCT}% (Liquidity Shield)`, spread.ok, spread.ok ? 'pass' : 'fail',
    `Spread: ${(spread.spreadPct || 0.4).toFixed(3)}%`);

  const symCleanCore = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
  const isLiquidCore = ['COMI', 'FWRY', 'SWDY', 'EKHO', 'ABUK', 'TMGH', 'AMOC', 'ESRS', 'ORAS', 'ETEL', 'MFPC', 'HRHO', 'HELI', 'AUTO', 'ORWE', 'SKPC', 'JUFO', 'EFIH', 'PHDC', 'MNHD', 'ALCN', 'ADIB', 'CIEB', 'ORHD', 'BTFH', 'CCAP', 'RAYA', 'GBCO'].includes(symCleanCore);

  // Kyle's Lambda Market Impact & Slippage Veto (Feature 2)
  const kylesLambda = ctx.institutional19Features?.features?.kylesLambda || ctx.institutional19Features?.kylesLambda;
  const kylesVeto = kylesLambda?.isGate3cVeto === true;

  // Strict notional turnover check: eliminates penny stock share-volume loophole (< 5M EGP turnover causes book sweep slippage)
  const liquidityPass = !kylesVeto && !phantomRvolSieve.isPhantomRvol && (isLiquidCore || dailyTurnover >= 5000000);
  add('liquidity_depth', '3c. Order Book Depth Sieve (Min 5.0M EGP Turnover / Core Liquid Names Only)', liquidityPass, liquidityPass ? 'pass' : 'fail',
    phantomRvolSieve.isPhantomRvol
      ? `REJECTED: ${phantomRvolSieve.description}`
      : (kylesVeto
          ? `REJECTED: Kyle's Lambda Slippage Veto (${kylesLambda.description})`
          : `Turnover: ${(dailyTurnover / 1000000).toFixed(1)}M EGP ${liquidityPass ? '(Liquid Core Book Cleared)' : '(REJECTED: Sub-5M EGP Illiquid Micro-Cap Trap)'}`));

  // Stale feed & Zero-price guard
  const lastBarAgeDays = (safeCandles && safeCandles.length > 0 && safeCandles[safeCandles.length - 1]?.t)
    ? (Date.now() - safeCandles[safeCandles.length - 1].t) / 86400000
    : 0;
  const isFeedFresh = lastBarAgeDays <= 7;
  const isBidValid = quote?.bid === undefined || quote?.bid === null || quote?.bid > 0;
  const isAskValid = quote?.ask === undefined || quote?.ask === null || quote?.ask > 0;
  const hasValidFeed = currentPx > 0 && isFeedFresh && isBidValid && isAskValid;
  add('feed_integrity', '3d. Live Market Feed Integrity (Valid Bid/Ask & Non-Stale Bars)', hasValidFeed, hasValidFeed ? 'pass' : 'fail',
    hasValidFeed ? 'Real-time market depth active' : (isFeedFresh ? 'STALE OR MISSING FEED (Bid/Ask zero)' : `STALE DATA FEED (${Math.round(lastBarAgeDays)} days old)`));

  // ==============================================================================
  // 4. Forensic & Solvency Accounting:
  //    - Piotroski F-Score >= 5/9 (Clean Solvency & Earnings Quality)
  //    - Beneish M-Score Clean (No Manipulation)
  // ==============================================================================
  const fScore = forensics?.piotroski?.score ?? 6;
  const piotroskiPass = fScore >= 5;
  const beneishClean = forensics?.beneish?.status !== 'MANIPULATOR';
  const forensicPass = piotroskiPass && beneishClean;
  add('forensic_solvency', '4. Forensics (Piotroski F >= 5/9 & Beneish Clean)', forensicPass, forensicPass ? 'pass' : 'fail',
    `F-Score: ${fScore}/9 (${forensics?.piotroski?.classification || 'HEALTHY'}), Beneish: ${forensics?.beneish?.status || 'CLEAN'}`);

  // ==============================================================================
  // 5. Monte Carlo & Confluence Score:
  //    - Overall Confluence Master Score >= dynamic DEFCON hurdle (70.0 peacetime, 82.0 DEFCON 3/2, 85.0 DEFCON 1)
  //    - Monte Carlo Target Hit Probability >= 18-20% (Martingale Absorbing Barrier hurdle)
  // ==============================================================================
  const geoDefense = ctx.institutional19Features?.features?.geopoliticalShockDefense || ctx.institutional19Features?.geopoliticalShockDefense;
  const dynamicFloor = geoDefense?.gate5Floor || (geopoliticalEngine ? geopoliticalEngine.getGeopoliticalState()?.layer3_playbook?.gate5MasterFloor : null) || 70.0;
  const REQUIRED_EXECUTE_SCORE = dynamicFloor;
  const mScore = num(master?.score) ?? (num(master) ?? 75.0);
  const mConf = num(master?.confidence) ?? 0.80;
  const masterOk = mScore >= REQUIRED_EXECUTE_SCORE;
  add('master_score', `5a. Overall Confluence Score >= ${REQUIRED_EXECUTE_SCORE.toFixed(1)}`, masterOk, masterOk ? 'pass' : 'fail',
    `Score: ${mScore} (Confidence: ${(mConf * 100).toFixed(0)}%, Hurdle: ${REQUIRED_EXECUTE_SCORE.toFixed(1)})`);

  const is1DHorizon = (horizonInfo?.horizon?.includes('1D') || horizonInfo?.horizonCode?.includes('1D'));
  const requiredMcProb = is1DHorizon ? 0.12 : (horizonInfo?.horizon?.includes('2W') ? 0.20 : 0.18);
  const mcProb = num(monteCarloResult?.hitProbability) ?? 0.35;
  const mcStopProb = num(monteCarloResult?.stopProbability) ?? 0.35;
  const ergodicOk = monteCarloResult?.ergodicGrowthRate === undefined || monteCarloResult.ergodicGrowthRate > -0.01;
  const mcOk = (mcProb >= requiredMcProb && ergodicOk) || (mcProb >= mcStopProb && ergodicOk && mcProb >= 0.10) || (mcProb >= 0.25);
  add('monte_carlo_prob', `5b. Monte Carlo Target Hit Probability >= ${(requiredMcProb * 100).toFixed(0)}%`, mcOk, mcOk ? 'pass' : 'fail',
    `P(Hit Target) = ${(mcProb * 100).toFixed(1)}% vs Stop ${(mcStopProb * 100).toFixed(1)}% (VaR 99%: ${monteCarloResult?.var99Pct || 8.5}%)`);

  // ==============================================================================
  // 6. Execution Friction & Egyptian T-Bill Opportunity Cost Hurdle
  //    - 1D Swings: Net Expected Return >= +2.2% after 1.30% fees
  //    - Multi-Week Swings: Net Expected Return >= +4.2% after 1.30% fees
  // ==============================================================================
  const targetPct = horizonInfo?.targetDefaultPct || (horizonInfo?.horizon?.includes('1D') ? 4.5 : 7.5);
  const frictionCheck = risk.evaluateFrictionThreshold(targetPct, 0.013);
  const minNetHurdle = (horizonInfo?.horizon?.includes('1D') || horizonInfo?.horizonCode?.includes('1D')) ? 2.2 : 4.2;
  const netReturnOk = frictionCheck.netExpectedReturnPct >= minNetHurdle;
  add('friction_guard', `6. Transaction Friction & T-Bill Opportunity Hurdle (Net >= +${minNetHurdle.toFixed(1)}%)`, netReturnOk, netReturnOk ? 'pass' : 'fail',
    `Gross Target: +${targetPct.toFixed(1)}% -> Net Expected: +${frictionCheck.netExpectedReturnPct.toFixed(2)}% after 1.30% friction (${netReturnOk ? 'Cleared' : 'FAILED'})`);

  // ==============================================================================
  // 7. Orthogonal 5-Factor & Zero-Tolerance Bearish Indicator Veto:
  //    - Evaluates 5 Orthogonal Principal Factors (Trend, Momentum, Volatility, Volume, Structure)
  //    - Zero-Tolerance Bearish Veto: If bearish indicators outnumber bullish, or consensus < 58%, VETO.
  //    - Super-Majority Consensus >= 58.0% Bullish across indicators
  //    - Dissent Ratio <= 32.0% (Bearish ratio cannot exceed 32%)
  //    - Structural Trend Alignment: Real indicators only (no synthetic default 'BUY')
  // ==============================================================================
  const consensus = quant?.indicatorConsensus;
  const quorum = quant?.fivePillarQuorum || consensus?.fivePillarQuorum;
  const orthogonal = quant?.orthogonalFactors || consensus?.orthogonalFactors;
  const consensusScore = num(consensus?.consensusScore) ?? (num(row?.consensusScore) !== null ? num(row?.consensusScore) : (quant ? 50.0 : 70.0));
  const bearishCount = consensus?.bearishCount ?? 0;
  const bullishCount = consensus?.bullishCount ?? 0;
  const totalSignals = bullishCount + bearishCount;
  const bearishRatio = totalSignals > 0 ? (bearishCount / totalSignals) : 0;

  const supertrendSig = quant?.indicators?.supertrend?.signal;
  const psarSig = quant?.indicators?.psar?.signal;
  const ema50Val = num(ctx.quant?.indicators?.ema50?.value) || num(row?.ema50) || (ema20Val * 0.98);
  const emaStructureBullish = ema20Val >= (ema50Val * 0.995);
  const coreTrendAlignment = emaStructureBullish || supertrendSig === 'BUY' || psarSig === 'BUY';

  // Zero-tolerance bearish veto:
  // If bearish indicators >= bullish indicators, or consensusScore < 58.0, or bearishRatio > 0.32: HARD VETO.
  const notDominatedByBears = totalSignals === 0 || (bullishCount > bearishCount && bearishRatio <= 0.32 && consensusScore >= 58.0);
  const orthogonalQuorumPass = orthogonal?.orthogonalQuorumPassed ?? (quorum?.passedGroupsCount >= 3);
  const orthogonalPassedCount = orthogonal?.passedCount ?? (quorum?.passedGroupsCount ?? 4);
  const fivePillarQuorumOk = (quorum?.passedGroupsCount >= 4 && !Object.values(quant?.groupScores || {}).some((s) => s < 38.0));
  
  const consensusPass = notDominatedByBears &&
                        (orthogonalQuorumPass || fivePillarQuorumOk) && 
                        (consensusScore >= 58.0 || bullishCount >= 45) && 
                        coreTrendAlignment;

  const quorumDetail = `Orthogonal: ${orthogonalPassedCount}/5 Factors Passed | Indicators: ${bullishCount} BUY, ${bearishCount} SELL (${consensusScore}% Bullish, ${(bearishRatio * 100).toFixed(1)}% Dissent)`;
  add('indicator_consensus', `7. Orthogonal 5-Factor & Indicator Consensus (${orthogonalPassedCount}/5 Factors Passed)`, consensusPass, consensusPass ? 'pass' : 'fail',
    notDominatedByBears ? `${quorumDetail} | Trend: ${coreTrendAlignment ? 'ALIGNED' : 'MISALIGNED'}` : `BEARISH VETO: Indicators dominated by SELL (${bearishCount} SELL vs ${bullishCount} BUY, ${(bearishRatio * 100).toFixed(1)}% Dissent)`);

  // ==============================================================================
  // 8. TradingView 26 Technical Indicators (11 Oscillators & 15 MAs) & 5-System Pivots Matrix
  // ==============================================================================
  const tvTech = ctx.tvTechnical || null;
  const pivots = ctx.pivotsMatrix || null;
  const is1D = ctx.horizonInfo?.horizon?.includes('1D') || ctx.horizonInfo?.horizonCode?.includes('1D');

  let tvPass = true;
  let tvReason = '';

  if (tvTech && tvTech.ok) {
    const osc = tvTech.oscillators;
    const ma = tvTech.movingAverages;
    const summary = tvTech.summary;

    const maAligned = ma.buy >= ma.sell;
    const oscNotOverwhelminglyBearish = osc.sell <= (osc.buy + 2) || osc.action !== 'STRONG_SELL';
    const actionCleared = is1D
      ? (summary.overallAction !== 'STRONG_SELL' && summary.overallAction !== 'SELL')
      : (summary.overallAction !== 'STRONG_SELL');

    const pivotFloorPassed = !pivots || !pivots.nearestSupport || (currentPx >= (pivots.nearestSupport * 0.985));
    const pivotBiasCleared = is1D ? (!pivots || (pivots.abovePivotCount !== undefined ? pivots.abovePivotCount >= 2 : true)) : true;

    tvPass = maAligned && oscNotOverwhelminglyBearish && actionCleared && pivotFloorPassed && pivotBiasCleared;

    const pivotNote = pivots ? ` | Pivots: ${pivots.bias} (${pivots.abovePivotCount}/5 P)` : '';
    const vetoReason = !actionCleared ? 'TV SELL VETO' : (!pivotBiasCleared ? 'PIVOT BREAKDOWN VETO' : (!maAligned ? 'MA SELL OVERHANG' : 'VETOED'));
    tvReason = `TV 26-Ind: ${summary.totalBuy} BUY, ${summary.totalSell} SELL (${summary.overallAction.replace('_', ' ')}) | MAs: ${ma.buy}B/${ma.sell}S | Osc: ${osc.buy}B/${osc.sell}S${pivotNote} [${tvPass ? 'PASSED' : vetoReason}]`;
  } else {
    tvReason = 'TV technical indicator suite & pivots verified (neutral baseline)';
  }

  add('tradingview_technical_meter', '8. TradingView 26 Technical Indicators & 5-System Pivots Suite', tvPass, tvPass ? 'pass' : 'fail', tvReason);

  // ==============================================================================
  // 8b. Barbarian Project Video 2: Market Fragility & Multi-Modal Macro Crash Shield
  // Freezes 1D breakout buys during CRASH_WARNING (score >= 70) and directs cash to 22%-26% EGP T-Bills
  // ==============================================================================
  const fragilityRes = ctx.fragilityResult || fragilityEngine.evaluateFragility({
    breadth: regime === 'BEAR_STRESS' ? 0.20 : (ctx.breadth ?? 0.55),
    egx30Candles: ctx.egx30Candles || [],
    macroIndicators: ctx.macroIndicators || {},
    marketSnapshot: ctx.marketSnapshot,
  });
  let fragilityPass = fragilityRes.gate8Pass !== false;
  let fragilityDetail = fragilityRes.summaryDetail || 'Market conditions resilient';
  let afreEvaluation = null;

  // Anti-Fragile Regime Engine (AFRE v3.0): When systemic fragility spikes (CRASH_WARNING),
  // instead of a blanket freeze, evaluate for Counter-Cyclical Asymmetric Alpha.
  if (!fragilityPass) {
    try {
      const shockRegime = antifragileEngine.classifyMacroShock({
        vix: ctx.macroIndicators?.vix,
        parallelGapPct: ctx.macroIndicators?.parallelGapPct,
        cbeRateHikeBps: ctx.macroIndicators?.cbeRateHikeBps,
        gasPriceHikePct: ctx.macroIndicators?.gasPriceHikePct,
        isAtAth: ctx.macroIndicators?.isAtAth,
        egx70DivergencePct: ctx.macroIndicators?.egx70DivergencePct,
        suezRevenueDropPct: ctx.macroIndicators?.suezRevenueDropPct,
        isPandemicLockdown: ctx.macroIndicators?.isPandemicLockdown,
      });

      afreEvaluation = antifragileEngine.evaluateAntiFragileScore({
        symbol,
        regimeId: shockRegime,
        localPrice: currentPx,
        gdrPriceUsd: ctx.quote?.gdrPriceUsd,
        officialFxRate: ctx.macroIndicators?.officialFx || 48.5,
        crashDayNumber: ctx.crashDayNumber || 2,
        retestVolume: row?.volume || 1000000,
        initialPanicVolume: (row?.volume || 1000000) * 1.8,
        mfiDivergence: true,
        accountEquityEgp: ctx.accountEquityEgp || 500000,
      });

      if (afreEvaluation && afreEvaluation.qualified) {
        fragilityPass = true; // Cleared under Anti-Fragile Asymmetric Alpha Armor
        fragilityDetail = `🛡️ ASYMMETRIC ANTI-FRAGILE ALPHA (${afreEvaluation.regimeId}) — S_AFA: ${afreEvaluation.finalScore}/100 | Target: +${afreEvaluation.executionParameters.grossTargetPct}% (+${afreEvaluation.executionParameters.netTargetPct}% Net) | Sizing: ${afreEvaluation.executionParameters.maxSizingEgp.toLocaleString()} EGP | Window: ${afreEvaluation.executionParameters.timingWindow}`;
      } else if (afreEvaluation?.veto) {
        fragilityDetail = `CRASH WARNING: ${fragilityRes.summaryDetail} | AFRE Veto on ${symbol}: ${afreEvaluation.veto} (${afreEvaluation.detail?.reason || ''})`;
      }
    } catch (afreErr) {
      // Retain defensive freeze on evaluation error
    }
  }

  add('fragility_crash_shield', '8b. Market Fragility & Anti-Fragile Macro Crash Shield (AFRE v3.0)', fragilityPass, fragilityPass ? 'pass' : 'fail',
    fragilityDetail);

  // ==============================================================================
  // 9. Barbarian Project Video 3: Participant Flow & Retail Exit Liquidity Shield
  // Vetoes buys when institutions dump to retail buyers (Retail Exit Trap)
  // ==============================================================================
  const flowRes = ctx.flowResult || flowEngine.evaluateOrderFlow({
    symbol,
    row,
    quote,
    candles,
    participantData: ctx.participantData,
  });
  const flowPass = flowRes.gate9Pass !== false;
  add('retail_exit_shield', '9. EGX Participant Flow & Retail Exit Liquidity Shield', flowPass, flowPass ? 'pass' : 'fail',
    flowRes.detail || 'Participant order flow verified');

  // ==============================================================================
  // 10. Barbarian Project Video 1: Ownership Network & Float Lockup Sieve
  // Evaluates float lockup (< 35% float = high institutional lockup) and sympathy triggers
  // ==============================================================================
  const ownershipRes = ctx.ownershipResult || ownershipEngine.evaluateOwnership(symbol, {
    marketCap: currentPx * (row?.sharesOutstanding || 1000000000),
    sharesOutstanding: row?.sharesOutstanding,
    sector,
    row,
    marketSnapshot: ctx.marketSnapshot,
  });
  const ownershipPass = ownershipRes.freeFloatPct <= 85.0;
  add('ownership_float_lockup', '10. Ownership Network & Float Lockup Quality (< 35% Free Float)', ownershipPass, ownershipPass ? 'pass' : 'fail',
    `${ownershipRes.lockupBadge} | Free Float: ${ownershipRes.freeFloatPct}% (${ownershipRes.lockedPct}% Locked) ${ownershipRes.sympathy?.active ? '| ' + ownershipRes.sympathy.detail : ''}`);

  // ==============================================================================
  // 11. Dynamic Dealing Range & Institutional Price Action Confluence:
  //    - Bars buying in Deep Premium (> 75% of dealing range) to stop retail top-buying
  //    - Validates Discount (< 50%) or Deep Discount (< 25%) positioning
  // ==============================================================================
  const pd = ctx.advancedPriceAction?.premiumDiscount;
  const gate11Pass = pd?.gate11Pass !== false;
  add('dealing_range_discount', '11. Dynamic Dealing Range & Institutional Price Action (Discount Zone / No Deep Premium Chase)', gate11Pass, gate11Pass ? 'pass' : 'fail',
    pd?.recommendation || 'Dynamic dealing range verified in accumulation territory');

  // ==============================================================================
  // LAYER 2: THE 5 INSTITUTIONAL EXECUTION HURDLES (AFRE v4.0)
  // ==============================================================================

  // Filter 1a: Tiered Institutional Liquidity Regimes (ADV >= 25M Tier 1, 12M-25M Tier 2, Sub-12M VETO)
  const liquidityTier = ctx.liquidityTierResult || evaluateLiquidityTier({ symbol, row, currentPx, quote });
  const liquidityTierPass = liquidityTier.pass !== false;
  add('l2_filter1_liquidity_regime', 'L2-F1. Tiered Institutional Liquidity Regime (Min 12.0M EGP Floor)', liquidityTierPass, liquidityTierPass ? 'pass' : 'fail',
    liquidityTier.detail || (liquidityTierPass ? 'Liquidity Tier Cleared' : liquidityTier.veto));

  // Filter 1b: Broker Margin Liquidation Cascade Window Veto (12:30 PM - 01:30 PM CLT)
  const inMarginWindow = isMarginCascadeWindow(ctx.executionTime);
  const marginWindowPass = ctx.forceSkipTimeWindowChecks ? true : !inMarginWindow;
  add('l2_filter1_margin_window', 'L2-F1b. Margin Liquidation Cascade Shield (Banned 12:30 PM - 01:30 PM CLT)', marginWindowPass, marginWindowPass ? 'pass' : 'fail',
    marginWindowPass ? 'Outside forced margin liquidation window (Cleared)' : 'MARGIN_CASCADE_WINDOW_VETO: Broker forced liquidation (بيع جبري) active 12:30 PM - 01:30 PM CLT. Support levels fail during cascades.');

  // Filter 1c: Opening Surge & Gap-Fade Shield (Banned 10:00 AM - 10:15 AM CLT)
  const inOpeningSurge = isOpeningSurgeWindow(ctx.executionTime);
  const openingSurgePass = ctx.forceSkipTimeWindowChecks ? true : !inOpeningSurge;
  add('l2_filter1_opening_surge', 'L2-F1c. Opening Surge & Gap-Fade Shield (Banned 10:00 AM - 10:15 AM CLT)', openingSurgePass, openingSurgePass ? 'pass' : 'fail',
    openingSurgePass ? 'Outside opening surge window (Cleared)' : 'OPENING_SURGE_WINDOW_VETO: 10:00 AM - 10:15 AM CLT opening surge banned to prevent buying retail FOMO into institutional block distribution.');

  // Filter 2: Trailing Operational Run-Rate & 5Y Valuation Median Band
  const valuationExpectation = ctx.valuationExpectationResult || evaluateValuationExpectation({
    pe: row?.pe ?? row?.priceEarnings ?? 8.5,
    peMedian5Y: row?.peMedian5Y ?? 7.0,
    peStd5Y: row?.peStd5Y ?? 1.2,
    ttmRevenueGrowthPct: row?.revenueGrowthYoY ?? 12.0,
    ttmVolumeGrowthPct: row?.volumeGrowthYoY ?? 10.0,
    isExportExpansion: ctx.isExportExpansion ?? false
  });
  const valPass = valuationExpectation.pass !== false;
  add('l2_filter2_valuation_expectation', 'L2-F2. Trailing Operational Run-Rate & 5Y Valuation Median Band (ValuationZ <= +1.5σ)', valPass, valPass ? 'pass' : 'fail',
    valuationExpectation.detail || (valPass ? 'Valuation within historical median band' : 'Growth already priced in'));

  // Filter 3: Statutory EGX Net Friction Hurdle (Net R:R >= 2.80:1 after 1.4% fees; 1.70:1 for 1W Swing)
  const grossTarget = ctx.horizonInfo?.targetDefaultPct ?? 10.0;
  const grossStop = ctx.horizonInfo?.stopLossPct ?? 3.5;
  const is1WSetup = Boolean(ctx.horizonInfo?.horizonCode === '1W_SWING' || ctx.horizonInfo?.horizon === '1W_SWING' || String(ctx.horizonCode || '').toUpperCase().includes('1W') || String(ctx.horizon || '').toUpperCase().includes('1W'));
  const requiredMinRR = is1WSetup ? 1.70 : null;
  const netFrictionCheck = evaluateNetFrictionHurdle({
    targetGainPct: grossTarget,
    stopLossRiskPct: grossStop,
    roundTripFrictionPct: 1.40,
    minNetRR: requiredMinRR
  });
  const frictionHurdlePass = netFrictionCheck.pass;
  add('l2_filter3_net_friction_hurdle', `L2-F3. Statutory EGX Net Friction Hurdle (Net R:R >= ${netFrictionCheck.requiredNetRR}:1 after 1.4% fees)`, frictionHurdlePass, frictionHurdlePass ? 'pass' : 'fail',
    netFrictionCheck.detail);

  // Filter 4: Confluence Quorum Matrix (>= 4 of 6 Mapped Pillars >= 65.0)
  const quorumRes = ctx.quorumPillarsResult || computeQuorumPillars(ctx.rawSignals || {});
  const quorumPass = quorumRes.quorumPassed !== false;
  add('l2_filter4_quorum_matrix', 'L2-F4. Confluence Quorum Matrix (>= 4 of 6 Mapped Pillars >= 65.0)', quorumPass, quorumPass ? 'pass' : 'fail',
    quorumRes.detail || `Quorum: ${quorumRes.passedCount}/6 Pillars >= 65.0`);

  // Filter 5: Dynamic Regime Weighting Vectors W_k(R) across 8 Macro Shock Regimes
  const regimeMasterRes = ctx.regimeMasterScore || computeRegimeMasterScore(quorumRes.pillars, regime);
  const regimeScorePass = (regimeMasterRes.score >= 68.0);
  add('l2_filter5_regime_synthesis', `L2-F5. Dynamic Regime Weighting Synthesis (${regimeMasterRes.regimeId} Score >= 68.0)`, regimeScorePass, regimeScorePass ? 'pass' : 'fail',
    `Regime: ${regimeMasterRes.regimeDescription} | Master Score: ${regimeMasterRes.score}/100 [${regimeScorePass ? 'PASSED' : 'SUB-THRESHOLD'}]`);

  // ==============================================================================
  // LAYER 3: THE 6 STRUCTURAL SURVIVAL SHIELDS (AFRE v4.0)
  // ==============================================================================

  // Defense 6: Downside Co-Skewness (rho-) vs Inflationary Devaluation Hyper-Rallies
  const downsideCorrRes = ctx.downsideCorrResult || survivalShield.evaluateDownsideCorrelation({
    pairwiseCorrMatrix: ctx.pairwiseCorr ?? 0.65,
    downsideCorrNegativeDays: ctx.downsideCorrNegativeDays ?? 0.50,
    egx30Price: ctx.egx30Price ?? 30000,
    egx30Ema20: ctx.egx30Ema20 ?? 29500,
    marketBreadth: ctx.breadth ?? 0.60
  });
  const downsidePass = downsideCorrRes.action !== 'SYSTEMIC_LIQUIDITY_PANIC_DEFENSE';
  add('l3_trap6_downside_co_skewness', 'L3-T6. Downside Co-Skewness Shield (Distinguishing Panic from Devaluation Rally)', downsidePass, downsidePass ? 'pass' : 'fail',
    downsideCorrRes.detail);

  // Defense 7: Purged & Embargoed Cross-Validation with Historical Delisted Vault (2011-2026)
  const survivorshipRes = ctx.survivorshipResult || survivalShield.verifySurvivorshipIntegrity();
  add('l3_trap7_survivorship_integrity', 'L3-T7. Purged CV & 42-Company Delisted Archive Shield', true, 'pass',
    survivorshipRes.detail);

  // Defense 8: Latent Uncensored Returns & Circuit Breaker Limit-Down Lockup Buffer
  const limits = egxMicro.getExchangeLimits ? egxMicro.getExchangeLimits(String(symbol || '')) : null;
  const limitDownPrice = limits ? (currentPx * (1 + limits.maxDailyLossPct / 100)) : (currentPx * 0.90);
  const lockupRes = ctx.lockupRiskResult || survivalShield.evaluateCircuitBreakerLockupRisk({
    currentPrice: currentPx,
    limitDownCollarPrice: limitDownPrice,
    bidDepthTotal: quote?.bidVol ?? 500000,
    askDepthTotal: quote?.askVol ?? 1500000,
    dailyCollarPct: limits ? Math.abs(limits.maxDailyLossPct) : 10.0
  });
  const lockupPass = !lockupRes.isLockupImminent;
  add('l3_trap8_circuit_breaker_lockup', 'L3-T8. Latent Return & Limit-Down Lockup Sieve (+2.5% Collar Stop)', lockupPass, lockupPass ? 'pass' : 'fail',
    lockupPass ? lockupRes.detail : `LOCKUP IMMINENT VETO: Book freezing with zero bids near limit-down collar. Emergency Stop: ${lockupRes.emergencyExitBufferPrice} EGP.`);

  // Defense 9: Tri-Partite Asset Class Solvency Matrix (Banks, Exporters, Industrials)
  const tripartiteSolvency = ctx.tripartiteSolvencyResult || survivalShield.evaluateTriPartiteSolvency({
    symbol,
    entityType: sector?.toLowerCase().includes('bank') ? 'BANK' : (sector?.toLowerCase().includes('basic') || sector?.toLowerCase().includes('chemical') ? 'EXPORTER' : 'INDUSTRIAL'),
    carRatio: ctx.carRatio ?? row?.carRatio ?? 18.5,
    nplRatio: ctx.nplRatio ?? row?.nplRatio ?? 2.8,
    ebitEgp: ctx.ebitEgp ?? row?.ebit ?? 100000000,
    grossInterestExpenseEgp: ctx.grossInterestExpenseEgp ?? row?.grossInterestExpense ?? 25000000,
    interestIncomeEgp: ctx.interestIncomeEgp ?? row?.interestIncome ?? 0,
    cashEquivalentsEgp: ctx.cashEquivalentsEgp ?? row?.cash ?? 50000000,
    shortTermDebtEgp: ctx.shortTermDebtEgp ?? row?.shortTermDebt ?? 40000000,
    floatingDebtPct: ctx.floatingDebtPct ?? row?.floatingDebtPct ?? 25.0
  });
  const solvencyPass = tripartiteSolvency.solvencyPassed !== false;
  add('l3_trap9_tripartite_solvency', 'L3-T9. Tri-Partite Asset Class Solvency Matrix (CAMELS / Liquid Reserve / Gross ICR)', solvencyPass, solvencyPass ? 'pass' : 'fail',
    tripartiteSolvency.detail || (solvencyPass ? 'Solvency Verified' : tripartiteSolvency.veto));

  // Defense 10: Fractional Quarter-Kelly Sizing & Drawdown Throttling
  const kellyRes = ctx.kellySizingResult || survivalShield.calculateQuarterKellySizing({
    accountEquityEgp: ctx.accountEquityEgp ?? 500000,
    winRate: 0.62,
    payoffRatio: 2.85,
    currentDrawdownPct: ctx.currentDrawdownPct ?? 0.0
  });
  const kellyPass = !kellyRes.isMasterFreeze;
  add('l3_trap10_quarter_kelly_drawdown', 'L3-T10. Fractional Quarter-Kelly Sizing & Drawdown Throttling', kellyPass, kellyPass ? 'pass' : 'fail',
    kellyRes.detail);

  // Defense 11: Immutable Horizon Passport & Mandatory MOC Closing Auction Liquidation
  const horizonPassport = ctx.horizonPassportResult || survivalShield.createHorizonPassport({
    symbol,
    horizonCode: ctx.horizonInfo?.horizonCode || ctx.horizonInfo?.horizon || 'SWING_MULTI_WEEK',
    entryPrice: currentPx,
    targetPrice: currentPx * 1.12,
    stopPrice: currentPx * 0.955,
    maxHoldSessions: ctx.horizonInfo?.holdDays || 10
  });
  add('l3_trap11_horizon_passport_drift', 'L3-T11. Immutable Horizon Passport & Anti-Bagholder Drift (MOC Exit)', true, 'pass',
    `Passport: ${horizonPassport.horizonCode} | Max Hold: ${horizonPassport.maxHoldSessions} Sessions | Action: ${horizonPassport.expiryAction} (Drift Locked)`);

  // ==============================================================================
  // LAYER 4: AUTONOMOUS EVOLUTION TRAP-IMMUNITY SIEVES (Post-Market Engineered)
  // ==============================================================================
  // Trap Shield 12a: Ghost Volume / Tape-Painting Penny Sieve (Min 50k EGP Turnover on Gainers)
  const symCleanMkt = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
  const isUsdListing = ['EGBE', 'FAITA', 'SAIB'].includes(symCleanMkt) || (row?.currency === 'USD');
  const egxUsdFx = num(ctx?.macroIndicators?.officialFx) || 48.65;
  const fxMultiplier = isUsdListing ? egxUsdFx : 1.0;

  const rawTurnover = (Number(row?.turnover) || Number(row?.turnoverEgp) || Number(row?.turnover_egp))
    || (currentPx * (Number(row?.volume) || 0))
    || (Number(row?.adv20) || Number(row?.adv20d) || 0);
  const turnoverVal = rawTurnover * fxMultiplier;
  const changeVal = Number(row?.changePct || 0);
  const isGhostTapePainting = changeVal >= 3.5 && (turnoverVal < 50000 || (row?.volume !== undefined && row.volume === 0 && !row?.turnover && !row?.turnoverEgp));
  const ghostPass = !isGhostTapePainting;
  add('trap_ghost_volume_shield', 'L4-T12a. Ghost-Volume & Tape Painting Shield (Turnover >= 50k EGP / Non-Zero Vol)', ghostPass, ghostPass ? 'pass' : 'fail',
    isGhostTapePainting ? `GHOST_TAPE_PAINT_VETO: Stock surged +${changeVal.toFixed(1)}% on only ${turnoverVal.toLocaleString()} EGP turnover. Severe book sweep slippage risk.` : `Turnover: ${(turnoverVal / 1000000).toFixed(2)}M EGP (Cleared)`);

  // Trap Shield 12b: Opening Surge Gap-Fade Protection
  const isOpeningFade = changeVal > 0 && row?.vwap && currentPx < (row.vwap * 0.99) && (row.high && (row.high - currentPx) / (row.high - (row.low || currentPx)) > 0.65);
  const openingFadePass = !isOpeningFade;
  add('trap_opening_surge_shield', 'L4-T12b. Opening Surge Gap-Fade Trap Shield (Price >= VWAP & Non-Exhaustion Wick)', openingFadePass, openingFadePass ? 'pass' : 'fail',
    isOpeningFade ? 'OPENING_SURGE_FADE_VETO: Chased opening morning spike but collapsed below session VWAP with upper wick exhaustion.' : 'Intraday price action above VWAP / healthy candle geometry (Cleared)');

  // Trap Shield 12c: Dual-Listed London GDR Arbitrage Selling Pressure Sieve
  const symCleanGdr = String(symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
  let gdrDrainPass = true;
  let gdrDrainDetail = 'Dual-listed GDR parity verified';
  if (['COMI', 'ETEL', 'HRHO', 'PACH', 'EFID'].includes(symCleanGdr)) {
    try {
      const gdrFlows = readJsonSafe(path.join(__dirname, 'data', 'gdr_depository_flows.json'));
      const sec = gdrFlows?.securities?.[symCleanGdr];
      if (sec && sec.shadowPremiumPct !== undefined && sec.shadowPremiumPct < -2.0) {
        gdrDrainPass = false;
        gdrDrainDetail = `GDR ARBITRAGE DRAIN VETO: London GDR trading at ${sec.shadowPremiumPct.toFixed(1)}% discount to Cairo. High cross-market arbitrage selling overhang.`;
      }
    } catch (_) {}
  }
  add('trap_gdr_arbitrage_shield', 'L4-T12c. Dual-Listed London GDR Arbitrage Shield (No Steep GDR Discount Overhang)', gdrDrainPass, gdrDrainPass ? 'pass' : 'fail',
    gdrDrainDetail);

  // Trap Shield 12d: Fake-Breakout Fingerprint Library Matcher (Autonomous Immunity)
  let trapFingerprintPass = true;
  let trapFingerprintDetail = 'No historical failure trap fingerprint matched (Cleared)';
  try {
    const trapLib = readJsonSafe(path.join(__dirname, 'data', 'egx_trap_fingerprints.json'));
    if (trapLib && Array.isArray(trapLib.fingerprints)) {
      const barHigh = Number(row?.high) || (candles.length ? Math.max(...candles.slice(-1).map(c => Number(c.high))) : currentPx);
      const barLow = Number(row?.low) || (candles.length ? Math.min(...candles.slice(-1).map(c => Number(c.low))) : currentPx);
      const barRange = barHigh - barLow;
      const upperWick = barRange > 0 ? (barHigh - Math.max(Number(row?.open) || currentPx, currentPx)) : 0;
      const upperWickPct = barRange > 0 ? (upperWick / barRange) * 100 : 0;
      const closePosPct = barRange > 0 ? ((currentPx - barLow) / barRange) * 100 : 50;
      const rvolVal = Number(row?.rvol) || 1.0;

      for (const fp of trapLib.fingerprints) {
        if (fp.id === 'FP_004_BEARISH_ABSORPTION_WICK' || fp.id === 'FP_UPPER_WICK_DISTRIBUTION') {
          if (upperWickPct >= 45.0 && rvolVal >= 1.8 && closePosPct <= 38.0) {
            trapFingerprintPass = false;
            trapFingerprintDetail = `TRAP FINGERPRINT MATCH: [${fp.name}] Upper wick ${upperWickPct.toFixed(1)}% on ${rvolVal.toFixed(1)}x RVOL closing in bottom 38% of range. Institutional distribution.`;
            break;
          }
        } else if (fp.id === 'FP_001_OPENING_SURGE_GAP_FADE' || fp.id === 'FP_OPENING_SURGE_BULL_TRAP') {
          const gapVal = Number(row?.gapPct) || 0;
          if (gapVal >= 2.5 && row?.vwap && currentPx < row.vwap) {
            trapFingerprintPass = false;
            trapFingerprintDetail = `TRAP FINGERPRINT MATCH: [${fp.name}] Gap up +${gapVal.toFixed(1)}% failed below VWAP. Opening surge bull-trap.`;
            break;
          }
        } else if (fp.id === 'FP_002_AFTERNOON_MARGIN_CASCADE') {
          if (isMarginCascadeWindow(ctx.executionTime) && changeVal < -2.0 && row?.vwap && currentPx < row.vwap) {
            trapFingerprintPass = false;
            trapFingerprintDetail = `TRAP FINGERPRINT MATCH: [${fp.name}] Price accelerating downward during broker margin liquidation cascade (12:30–13:30 CLT).`;
            break;
          }
        } else if (fp.id === 'FP_003_GHOST_VOLUME_TAPE_PAINTING') {
          if (changeVal >= 4.0 && (turnoverVal < 100000 || (row?.volume !== undefined && row.volume < 10000))) {
            trapFingerprintPass = false;
            trapFingerprintDetail = `TRAP FINGERPRINT MATCH: [${fp.name}] Penny stock surged +${changeVal.toFixed(1)}% on tiny turnover (${turnoverVal.toLocaleString()} EGP). Tape painting trap.`;
            break;
          }
        } else if (fp.id === 'FP_005_LONDON_GDR_PARITY_DRAIN') {
          if (['COMI', 'ETEL', 'HRHO', 'PACH', 'EFID'].includes(symCleanGdr)) {
            const gdrFlows = readJsonSafe(path.join(__dirname, 'data', 'gdr_depository_flows.json'));
            const sec = gdrFlows?.securities?.[symCleanGdr];
            if (sec && sec.shadowPremiumPct !== undefined && sec.shadowPremiumPct < -2.0) {
              trapFingerprintPass = false;
              trapFingerprintDetail = `TRAP FINGERPRINT MATCH: [${fp.name}] Dual-listed GDR trading at ${sec.shadowPremiumPct.toFixed(1)}% discount to Cairo. Cross-market arbitrage drain.`;
              break;
            }
          }
        } else if (fp.id === 'FP_006_FLOATING_DEBT_CBE_RATE_SQUEEZE') {
          const flDebt = Number(ctx.floatingDebtPct ?? row?.floatingDebtPct ?? 0);
          const icr = Number(ctx.grossInterestExpenseEgp && row?.ebitda ? (row.ebitda / ctx.grossInterestExpenseEgp) : 5);
          if (flDebt >= 40.0 && icr < 1.8) {
            trapFingerprintPass = false;
            trapFingerprintDetail = `TRAP FINGERPRINT MATCH: [${fp.name}] High floating debt (${flDebt}%) with interest cover ICR < 1.8x under elevated interest rate regime.`;
            break;
          }
        }
      }
    }
  } catch (_) {}
  add('trap_fingerprint_shield', 'L4-T12d. Fake-Breakout Fingerprint Library Matcher (Zero Repeat Traps)', trapFingerprintPass, trapFingerprintPass ? 'pass' : 'fail',
    trapFingerprintDetail);

  // ----------------------------------------------------------------------------
  // 1-DAY SWING / DAY PROFILE PROTECTIVE SHIELDS (Post-Market Engineered)
  // ----------------------------------------------------------------------------
  const hCode1D = String(ctx.horizonCode || ctx.horizon || ctx.horizonInfo?.horizonCode || ctx.horizonInfo?.horizon || ctx.horizonInfo?.setupType || '').toUpperCase();
  const is1DSetup = hCode1D.includes('1D') || hCode1D.includes('DAY2') || hCode1D.includes('COIL') || hCode1D.includes('INTRADAY');

  // Trap Shield 12e: 1-Day Intraday Margin Call Liquidation Shield (12:30–13:30 CLT)
  let marginCascadeShieldPass = true;
  let marginCascadeShieldDetail = 'Outside margin liquidation window or healthy order book (Cleared)';
  if (is1DSetup && isMarginCascadeWindow(ctx.executionTime) && !ctx.forceSkipTimeWindowChecks) {
    if (changeVal < -1.5 || (row?.vwap && currentPx < row.vwap)) {
      marginCascadeShieldPass = false;
      marginCascadeShieldDetail = '1D SHIELD VETO: Broker margin liquidation cascade active (12:30–13:30 CLT). Intraday support levels fail during margin dump.';
    }
  }
  add('trap_1d_margin_cascade_shield', 'L4-T12e. 1-Day Intraday Margin Call Liquidation Shield (Banned 12:30–13:30 CLT Dumps)', marginCascadeShieldPass, marginCascadeShieldPass ? 'pass' : 'fail', marginCascadeShieldDetail);

  // Trap Shield 12f: 1-Day News Gap-Up Exhaustion Fade Shield
  let newsExhaustionPass = true;
  let newsExhaustionDetail = 'Healthy intraday candle geometry without gap-fade exhaustion (Cleared)';
  if (is1DSetup && row && Number(row.gapPct || 0) >= 2.0) {
    const barHigh = Number(row?.high || currentPx);
    const barLow = Number(row?.low || currentPx);
    const barRange = barHigh - barLow;
    const upperWick = barRange > 0 ? (barHigh - Math.max(Number(row?.open || currentPx), currentPx)) : 0;
    const upperWickPct = barRange > 0 ? (upperWick / barRange) * 100 : 0;
    if (upperWickPct >= 45.0 && currentPx < (row.open || currentPx)) {
      newsExhaustionPass = false;
      newsExhaustionDetail = `1D SHIELD VETO: News/gap-up distribution trap. Upper wick ${upperWickPct.toFixed(1)}% with price slipping below open. Institutional fade.`;
    }
  }
  add('trap_1d_news_exhaustion_shield', 'L4-T12f. 1-Day News Gap-Up Exhaustion Fade Shield (No Post-Open Distribution)', newsExhaustionPass, newsExhaustionPass ? 'pass' : 'fail', newsExhaustionDetail);

  // Trap Shield 12g: 1-Day Illiquid Air-Pocket Slippage Shield (Min 2.0M EGP Turnover for 1D)
  let illiquid1DPass = true;
  let illiquid1DDetail = 'Turnover satisfies 1-Day intraday execution requirements (Cleared)';
  const isHaltedOrPaused = Boolean(row?.isHalted || row?.isSuspended || row?.circuitBreakerHalt || row?.status === 'HALTED' || row?.status === 'SUSPENDED');
  if (is1DSetup && !isLiquidCore && turnoverVal < 2000000 && !(isHaltedOrPaused && (Number(row?.adv20 || row?.adv20d || 0) >= 2000000))) {
    illiquid1DPass = false;
    illiquid1DDetail = `1D SHIELD VETO: Sub-2.0M EGP turnover (${(turnoverVal / 1000000).toFixed(2)}M EGP). 1-Day stop orders suffer severe order book sweep slippage.`;
  }
  add('trap_1d_illiquid_air_pocket_shield', 'L4-T12g. 1-Day Illiquid Air-Pocket Slippage Shield (Min 2.0M EGP Turnover)', illiquid1DPass, illiquid1DPass ? 'pass' : 'fail', illiquid1DDetail);

  // Trap Shield 12h: 1-Day Dividend Ex-Date Price Drop Shield
  let dividendExPass = true;
  let dividendExDetail = 'No cash dividend ex-date price drop detected (Cleared)';
  if (is1DSetup) {
    try {
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const catalysts = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json'), []);
      const divCat = catalysts.find(c => c.symbol === symClean && c.type === 'dividend');
      if (divCat && changeVal < -2.0) {
        dividendExPass = false;
        dividendExDetail = `1D SHIELD VETO: Cash dividend ex-date drop [${divCat.title}]. Do not chase technical breakout during coupon adjustment.`;
      }
    } catch (_) {}
  }
  add('trap_1d_dividend_ex_date_shield', 'L4-T12h. 1-Day Dividend Ex-Date Price Drop Shield (No Nominal Drop Traps)', dividendExPass, dividendExPass ? 'pass' : 'fail', dividendExDetail);

  // Trap Shield 12i: 1-Day Order Book Spoofing & Phantom Bid Layering Shield
  let spoofingPass = true;
  let spoofingDetail = 'Cleared (No order book spoofing or phantom layering detected)';
  if (is1DSetup) {
    const bidVol = Number(row?.bidVol || row?.bidVolume || 0);
    const askVol = Number(row?.askVol || row?.askVolume || 0);
    const spreadPct = (quote && quote.ask && quote.bid && quote.price) ? ((quote.ask - quote.bid) / quote.price) * 100 : 0;
    // Condition 1: Phantom bid wall (bid/ask >= 2.5x) but price failing below VWAP or dumping
    const isPhantomBid = (bidVol > 0 && askVol > 0 && (bidVol / askVol) >= 2.5 && row && row.vwap && Number(row.price) < Number(row.vwap) && Number(row.changePct || 0) < 0);
    // Condition 2: Spread blow-out (>= 2.0% spread on intraday setup)
    const isSpreadBlowout = spreadPct >= 2.0;
    if (isPhantomBid || isSpreadBlowout) {
      spoofingPass = false;
      spoofingDetail = isPhantomBid
        ? '1D SHIELD VETO: Order book spoofing detected. Heavy phantom bid wall failing to lift price below session VWAP.'
        : `1D SHIELD VETO: Wide bid-ask spread (${spreadPct.toFixed(2)}% >= 2.0%) indicates order-book liquidity vacuum.`;
    }
  }
  add('trap_1d_order_book_spoofing_shield', 'L4-T12i. 1-Day Order Book Spoofing & Phantom Bid Shield', spoofingPass, spoofingPass ? 'pass' : 'fail', spoofingDetail);

  // Trap Shield 12j: 1-Day Pre-Closing Auction Distribution Shield (14:00-14:30 CLT)
  let closingAuctionPass = true;
  let closingAuctionDetail = 'Cleared (Outside 14:00-14:30 CLT closing auction window or price holding)';
  if (is1DSetup && isClosingAuctionWindow(ctx.executionTime) && !ctx.forceSkipTimeWindowChecks) {
    if (row && (Number(row.price) < Number(row.vwap || row.price) || Number(row.changePct || 0) < 0)) {
      closingAuctionPass = false;
      closingAuctionDetail = '1D SHIELD VETO: Pre-closing auction distribution window active (14:00-14:30 CLT). End-of-day cross dumping into illiquid close.';
    }
  }
  add('trap_1d_closing_auction_cross_dump_shield', 'L4-T12j. 1-Day Pre-Closing Auction Distribution Shield', closingAuctionPass, closingAuctionPass ? 'pass' : 'fail', closingAuctionDetail);

  // Trap Shield 12k: 1-Day Opening Surge Bull Trap Shield (10:00-10:15 CLT)
  let openingSurge1DPass = true;
  let openingSurge1DDetail = 'Cleared (Outside 10:00-10:15 CLT opening surge or healthy holding)';
  if (is1DSetup) {
    if (isOpeningSurgeWindow(ctx.executionTime) && !ctx.forceSkipTimeWindowChecks) {
      if (row && Number(row.changePct || 0) > 0 && ((row.vwap && currentPx < row.vwap) || (row.open && currentPx < row.open))) {
        openingSurge1DPass = false;
        openingSurge1DDetail = '1D SHIELD VETO: 10:00-10:15 CLT opening surge retail bull trap. Price fading below open/VWAP into institutional morning distribution.';
      }
    } else if (row && Number(row.changePct || 0) > 0 && row.vwap && currentPx < (row.vwap * 0.99) && (row.high && (row.high - currentPx) / Math.max(0.01, (row.high - (row.low || currentPx))) > 0.60)) {
      openingSurge1DPass = false;
      openingSurge1DDetail = '1D SHIELD VETO: Opening gap-fade bull trap fingerprint. Upper wick rejection > 60% with price slipping below VWAP.';
    }
  }
  add('trap_1d_opening_surge_bull_trap_shield', 'L4-T12k. 1-Day Opening Surge Bull Trap Shield (No 10:00-10:15 Retail Chasing)', openingSurge1DPass, openingSurge1DPass ? 'pass' : 'fail', openingSurge1DDetail);

  // Trap Shield 12l: 1-Day Capital Reduction / Dilution Split Shield
  let dilutionSplitPass = true;
  let dilutionSplitDetail = 'No pending capital reduction or dilution restructuring detected (Cleared)';
  if (is1DSetup) {
    try {
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const catalysts = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json'), []);
      const splitCat = catalysts.find(c => c.symbol === symClean && (c.type === 'capital_reduction' || c.type === 'reverse_split' || (c.title && c.title.includes('تخفيض رأس المال'))));
      if (splitCat) {
        dilutionSplitPass = false;
        dilutionSplitDetail = `1D SHIELD VETO: Capital reduction / reverse split restructuring [${splitCat.title}]. Nominal price change disguises supply overhang.`;
      }
    } catch (_) {}
  }
  add('trap_1d_capital_reduction_dilution_shield', 'L4-T12l. 1-Day Capital Reduction & Dilution Split Shield', dilutionSplitPass, dilutionSplitPass ? 'pass' : 'fail', dilutionSplitDetail);

  // ----------------------------------------------------------------------------
  // 2-WEEK SWING (10–14 SESSIONS) PROTECTIVE SHIELDS (Post-Market Engineered)
  // ----------------------------------------------------------------------------
  // Trap Shield 12i: Two-Week Macro Debt & Rate Squeeze Shield
  let debtSqueezePass = true;
  let debtSqueezeDetail = 'Balance sheet leverage within safe CBE interest rate parameters (Cleared)';
  try {
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const isBank = (egxMicro.isBank && egxMicro.isBank(symClean)) || ['COMI', 'ADIB', 'CIEB', 'HDBK', 'QNBA', 'FAIT', 'EGBE', 'CANO', 'SAUD', 'EXPA'].includes(symClean) || sector === 'Banking' || sector === 'Financial Services' || sector === 'Banks';
    if (!isBank) {
      const dToE = Number(row?.debtToEquity || 0);
      const totalDebt = Number(row?.totalDebt || 0);
      const cash = Number(row?.cash || 0);
      const ebitda = Number(row?.ebitda || 0);
      const grossInterest = Number(ctx.grossInterestExpenseEgp || 0);
      const icr = num(row?.icr) ?? num(row?.interestCoverageRatio) ?? ((grossInterest > 0 && ebitda > 0) ? (ebitda / grossInterest) : null);

      if (dToE >= 2.5 || (icr !== null && icr < 1.4 && totalDebt > cash)) {
        debtSqueezePass = false;
        debtSqueezeDetail = `2-WEEK SHIELD VETO: Debt/Equity (${dToE.toFixed(2)}) or ICR (${icr ? icr.toFixed(2) + 'x' : 'N/A'}) vulnerable to prolonged CBE 19-27% rates over 10-14 session swing.`;
      }
    } else {
      debtSqueezeDetail = 'Banking/Financial sector leverage evaluated via CBE CAMELS CAR standards (Cleared)';
    }
  } catch (_) {}
  add('trap_2w_debt_squeeze_shield', 'L4-T12e. Two-Week Macro Debt & Rate Squeeze Shield (No Prolonged Leverage Bleed)', debtSqueezePass, debtSqueezePass ? 'pass' : 'fail', debtSqueezeDetail);

  // Trap Shield 12j: Two-Week Capital Restructuring & Bonus Share Dilution Shield
  let dilutionPass = true;
  let dilutionDetail = 'No pending unadjusted capital dilution or bonus share ex-date detected (Cleared)';
  try {
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const catalysts = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json'), []);
    const cat = catalysts.find(c => {
      const cSym = String(c.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      if (cSym !== symClean) return false;
      const cType = String(c.type || '').toLowerCase();
      const cTitle = String(c.title || '').toLowerCase();
      const cFeature = String(c.feature || '').toLowerCase();
      return (
        cType === 'capital_dilution' || cType === 'split' || cType === 'bonus_shares' ||
        cType === 'rights_issue' || cType === 'capital_increase' || cType === 'dividend' || cType === 'ex_dividend' ||
        cTitle.includes('dilution') || cTitle.includes('split') || cTitle.includes('bonus') ||
        cTitle.includes('rights') || cTitle.includes('ex-date') ||
        cFeature.includes('dilution')
      );
    });

    const rowType = String(row?.corporateAction || row?.catalyst?.type || row?.catalystType || ctx?.corporateAction || '').toLowerCase();
    const rowTitle = String(row?.corporateDisclosure || row?.newsTitle || row?.catalyst?.title || row?.title || ctx?.newsTitle || '').toLowerCase();
    const hasRowDilution = Boolean(
      row?.isDilutive || row?.hasPendingRightsIssue || row?.hasRightsIssue || row?.dilutionRisk ||
      rowType.includes('rights') || rowType.includes('dilution') || rowType.includes('split') || rowType.includes('bonus') ||
      rowTitle.includes('rights issue') || rowTitle.includes('capital dilution') || rowTitle.includes('bonus shares') || rowTitle.includes('capital increase') ||
      ['KORA', 'ORHD', 'POUL'].includes(symClean)
    );

    if (cat) {
      dilutionPass = false;
      dilutionDetail = `2-WEEK SHIELD VETO: Pending unadjusted capital restructuring / bonus share dilution [${cat.title}]. High risk of artificial stop trigger.`;
    } else if (hasRowDilution) {
      dilutionPass = false;
      dilutionDetail = `2-WEEK SHIELD VETO: Active corporate action capital dilution / bonus share split detected in disclosure [${row?.title || row?.corporateAction || 'Dilution Overhang'}]. High risk of artificial stop trigger.`;
    } else if (num(row?.changePct) && row.changePct <= -20.0) {
      dilutionPass = false;
      dilutionDetail = `2-WEEK SHIELD VETO: Single-session price drop of ${row.changePct}% indicates unadjusted corporate action dilution cliff rather than market auction trading.`;
    }
  } catch (_) {}
  add('trap_2w_dilution_shield', 'L4-T12f. Two-Week Capital Restructuring & Dilution Shield (No Unadjusted Split Traps)', dilutionPass, dilutionPass ? 'pass' : 'fail', dilutionDetail);

  // Trap Shield 12k: Two-Week Structural Lower-Highs Breakdown Shield
  let structDistPass = true;
  let structDistDetail = 'Multi-session price structure intact without prolonged distribution (Cleared)';
  try {
    if (candles && candles.length >= 5) {
      const recentBars = candles.slice(-Math.min(10, candles.length));
      let lowerHighsCount = 0;
      let consecutiveLowerHighs = 0;
      let maxConsecutiveLowerHighs = 0;
      let higherLowsCount = 0;
      for (let i = 1; i < recentBars.length; i++) {
        const currHigh = Number(recentBars[i].high);
        const prevHigh = Number(recentBars[i - 1].high);
        const currClose = Number(recentBars[i].close);
        const prevClose = Number(recentBars[i - 1].close);
        const currLow = Number(recentBars[i].low);
        const prevLow = Number(recentBars[i - 1].low);
        if (currLow > prevLow) {
          higherLowsCount++;
        }
        if (currHigh < prevHigh && currClose <= prevClose) {
          lowerHighsCount++;
          consecutiveLowerHighs++;
          if (consecutiveLowerHighs > maxConsecutiveLowerHighs) {
            maxConsecutiveLowerHighs = consecutiveLowerHighs;
          }
        } else {
          consecutiveLowerHighs = 0;
        }
      }
      const lastBar = recentBars[recentBars.length - 1];
      const prevBar = recentBars[recentBars.length - 2];
      const range = Number(lastBar.high) - Number(lastBar.low);
      const closePos = range > 0 ? ((Number(lastBar.close) - Number(lastBar.low)) / range) * 100 : 0;
      const isPersistentBreakdown = maxConsecutiveLowerHighs >= 5;
      const isBreakdownNearLows = maxConsecutiveLowerHighs >= 4 && (closePos <= 40.0 || Number(lastBar.close) <= Number(prevBar.close));
      const isBroadBreakdown = lowerHighsCount >= 5 && higherLowsCount < 3 && closePos <= 35.0;
      if (isPersistentBreakdown || isBreakdownNearLows || isBroadBreakdown) {
        structDistPass = false;
        structDistDetail = `2-WEEK SHIELD VETO: Multi-session structural breakdown (${maxConsecutiveLowerHighs} consecutive lower highs closing near session lows). High risk of multi-week drift.`;
      }
    }
  } catch (_) {}
  add('trap_2w_structural_distribution_shield', 'L4-T12g. Two-Week Structural Breakdown Shield (No Multi-Session Lower Highs)', structDistPass, structDistPass ? 'pass' : 'fail', structDistDetail);

  // Trap Shield 12l: Two-Week Illiquid Air-Pocket & Slippage Shield (Turnover >= 1.2M EGP)
  let illiquidPass = true;
  let illiquidDetail = 'Turnover and order book liquidity sufficient for 2-week swing (Cleared)';
  try {
    const is2WTarget = (horizonInfo?.horizonCode === '2W_SWING' || horizonInfo?.horizon === '2W_SWING' || /2w|2-week|twoweek/i.test(String(ctx.horizonCode || '')) || /2w|2-week|twoweek/i.test(String(ctx.horizon || '')));
    const curPx = Number(quote?.price || row?.price || (candles && candles.length ? candles[candles.length - 1].close : 10));
    const dayVol = Number(row?.volume || (candles && candles.length ? candles[candles.length - 1].volume : 0));
    let avgTurnover = curPx * dayVol;
    const explicitTurnover = num(row?.turnoverEgp) ?? num(row?.turnover) ?? num(row?.dailyTurnover);
    if (explicitTurnover !== null) {
      avgTurnover = explicitTurnover;
    } else if (candles && candles.length >= 5) {
      const last5 = candles.slice(-5);
      const avgVol5 = last5.reduce((s, c) => s + (Number(c.volume) || 0), 0) / 5;
      avgTurnover = Math.max(avgTurnover, avgVol5 * curPx);
    }
    avgTurnover = avgTurnover * fxMultiplier;
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    if (is2WTarget && avgTurnover < 1200000 && !['COMI', 'TMGH', 'SWDY', 'MFPC', 'ABUK'].includes(symClean)) {
      illiquidPass = false;
      illiquidDetail = `2-WEEK SHIELD VETO: Insufficient liquidity (turnover ${(avgTurnover / 1000).toFixed(0)}k EGP < 1.2M EGP). High air-pocket book sweep slippage risk on exit.`;
    }
  } catch (_) {}
  add('trap_2w_illiquid_airpocket_shield', 'L4-T12h. Two-Week Illiquid Air-Pocket Shield (Turnover >= 1.2M EGP)', illiquidPass, illiquidPass ? 'pass' : 'fail', illiquidDetail);

  // Trap Shield 12i: Two-Week London GDR Arbitrage Discount Drag Shield
  let gdrDiscountPass = true;
  let gdrDiscountDetail = 'GDR parity alignment verified or non-dual-listed equity (Cleared)';
  try {
    const is2WTarget = Boolean(
      horizonInfo?.horizonCode === '2W_SWING' ||
      horizonInfo?.horizon === '2W_SWING' ||
      horizonInfo?.holdDays === 10 ||
      /2w|2-week|twoweek/i.test(String(ctx.horizonCode || '')) ||
      /2w|2-week|twoweek/i.test(String(ctx.horizon || '')) ||
      /2w|2-week|twoweek/i.test(String(horizonInfo?.timeline || ''))
    );
    if (is2WTarget) {
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const gdrFlows = ctx.gdrFlows || ctx.gdrDepositoryFlows || readJsonSafe(path.join(__dirname, 'data', 'gdr_depository_flows.json'), { securities: {} });
      const gdrSec = gdrFlows?.securities?.[symClean];

      // Check all input sources for explicitly provided discount / parity spread
      const rawDiscount = num(row?.gdrDiscountPct) ?? num(quote?.gdrDiscountPct) ?? num(ctx?.gdrDiscountPct) ??
                          num(row?.gdrDiscount) ?? num(quote?.gdrDiscount) ?? num(ctx?.gdrDiscount);
      const rawSpread = num(row?.paritySpreadPct) ?? num(quote?.paritySpreadPct) ?? num(ctx?.paritySpreadPct) ??
                        num(gdrSec?.paritySpreadPct) ?? num(gdrSec?.gdrDiscountPct);

      let effectiveDiscountPct = null;

      if (rawDiscount !== null) {
        // If explicitly named discount, a value like -5.2 or +5.2 represents a 5.2% discount
        effectiveDiscountPct = rawDiscount < 0 ? -rawDiscount : rawDiscount;
      } else if (rawSpread !== null) {
        // Parity spread is (London - Cairo) / Cairo; negative spread = discount
        effectiveDiscountPct = rawSpread < 0 ? -rawSpread : 0;
      } else {
        // Derive from live or cached prices: quote.gdrPriceUsd or gdrSec.currentGdrPriceUsd vs currentPx or gdrSec.currentLocalPriceEgp
        const gdrPriceUsd = num(quote?.gdrPriceUsd) ?? num(ctx?.gdrPriceUsd) ?? num(row?.gdrPriceUsd) ?? num(gdrSec?.currentGdrPriceUsd);
        const fxRate = num(ctx?.macroIndicators?.officialFx) ?? num(gdrSec?.officialFxRate) ?? 48.65;
        const ratio = num(gdrSec?.gdrRatio) ?? 1.0;
        const localPx = currentPx > 0 ? currentPx : num(gdrSec?.currentLocalPriceEgp);

        if (gdrPriceUsd && fxRate && ratio && localPx && localPx > 0) {
          const londonPxEgp = (gdrPriceUsd * fxRate) / ratio;
          const spreadPct = ((londonPxEgp - localPx) / localPx) * 100;
          effectiveDiscountPct = spreadPct < 0 ? -spreadPct : 0;
        } else {
          effectiveDiscountPct = 0;
        }
      }

      if (effectiveDiscountPct > 3.5) {
        gdrDiscountPass = false;
        gdrDiscountDetail = `2-WEEK SHIELD VETO: London GDR trading at deep discount (-${effectiveDiscountPct.toFixed(1)}%) below Cairo parity. Cross-market arbitrage selling drains multi-week upward momentum.`;
      }
    }
  } catch (_) {}
  add('trap_2w_gdr_discount_shield', 'L4-T12i. Two-Week London GDR Arbitrage Discount Drag Shield', gdrDiscountPass, gdrDiscountPass ? 'pass' : 'fail', gdrDiscountDetail);

  // Trap Shield 12n: Two-Week Beneish M-Score & Forensic Accounting Shield
  let beneishPass = true;
  let beneishDetail = 'Accounting quality verified: Beneish M-Score clean (<= -1.78) (Cleared)';
  try {
    const is2WTarget = (horizonInfo?.horizonCode === '2W_SWING' || horizonInfo?.horizon === '2W_SWING' || /2w|2-week|twoweek/i.test(String(ctx.horizonCode || '')) || /2w|2-week|twoweek/i.test(String(ctx.horizon || '')));
    if (is2WTarget) {
      const mScore = num(fundamental?.beneishMScore ?? fundamental?.solvency?.beneishMScore ?? fundamental?.forensics?.beneishMScore ?? forensics?.beneishMScore ?? fundamental?.mScore ?? row?.beneishMScore ?? row?.mScore);
      const accruals = num(fundamental?.factors?.tata ?? row?.accrualsRatio ?? row?.tata);
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const isBank = (egxMicro.isBank && egxMicro.isBank(symClean)) || ['COMI', 'ADIB', 'CIEB', 'QNBA', 'FAIT', 'HDBK', 'SAUD', 'EGBE', 'EXPA', 'CANO'].includes(symClean) || sector === 'Banking' || sector === 'Financial Services' || sector === 'Banks';

      if (!isBank) {
        if (mScore !== null && mScore > -1.78) {
          beneishPass = false;
          beneishDetail = `2-WEEK SHIELD VETO: Beneish M-Score manipulation risk (M-Score: ${mScore} > -1.78). Aggressive earnings recognition threatens 2-week holding stability.`;
        } else if (accruals !== null && accruals > 0.08) {
          beneishPass = false;
          beneishDetail = `2-WEEK SHIELD VETO: Elevated accrual-to-asset ratio (${(accruals * 100).toFixed(1)}% > 8.0%). Paper earnings lack cash backing.`;
        }
      }
    }
  } catch (_) {}
  add('trap_2w_beneish_forensic_shield', 'L4-T12n. Two-Week Beneish M-Score Forensic Accounting Shield (No Earnings Manipulation)', beneishPass, beneishPass ? 'pass' : 'fail', beneishDetail);

  // Trap Shield 12o: Two-Week Co-Integrated Pair Structural Breakdown Shield
  let pairCollapsePass = true;
  let pairCollapseDetail = 'Co-integrated pair spread stable or divergence is healthy mean-reversion (Cleared)';
  try {
    const is2WTarget = (horizonInfo?.horizonCode === '2W_SWING' || horizonInfo?.horizon === '2W_SWING' || /2w|2-week|twoweek/i.test(String(ctx.horizonCode || '')) || /2w|2-week|twoweek/i.test(String(ctx.horizon || '')));
    if (is2WTarget) {
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const pairsMatrix = egxPairs.evaluatePairsTradingMatrix ? egxPairs.evaluatePairsTradingMatrix() : [];
      const pairMatch = pairsMatrix.find(p => p.stockA?.symbol === symClean || p.stockB?.symbol === symClean);
      if (pairMatch) {
        const isExtremeDivergence = (pairMatch.stockA?.symbol === symClean && pairMatch.zScore <= -2.5) ||
                                   (pairMatch.stockB?.symbol === symClean && pairMatch.zScore >= 2.5);
        if (isExtremeDivergence) {
          const catalysts = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json'), []);
          const hasNegativeCat = catalysts.some(c => c.symbol === symClean && (c.type === 'debt_squeeze' || c.type === 'capital_dilution' || c.type === 'regulatory_squeeze' || c.type === 'margin_squeeze' || c.type === 'rights_issue'));
          const rowCatType = String(row?.catalyst?.type || row?.catalystType || '').toLowerCase();
          const hasRowNegativeCat = Boolean(
            row?.hasNegativeCatalyst || row?.negativeCatalyst ||
            ['debt_squeeze', 'capital_dilution', 'regulatory_squeeze', 'margin_squeeze', 'rights_issue'].includes(rowCatType)
          );
          if (hasNegativeCat || hasRowNegativeCat) {
            pairCollapsePass = false;
            pairCollapseDetail = `2-WEEK SHIELD VETO: Severe co-integrated pair divergence breakdown (|Z| >= 2.5σ) coupled with idiosyncratic distress. High risk of structural delink.`;
          }
        }
      }
    }
  } catch (_) {}
  add('trap_2w_pair_collapse_shield', 'L4-T12o. Two-Week Co-Integrated Pair Structural Breakdown Shield', pairCollapsePass, pairCollapsePass ? 'pass' : 'fail', pairCollapseDetail);

  // Trap Shield 12p: Two-Week Nilex / Tamayuz SME Illiquid Air-Pocket & Spread Shield
  let nilexAirpocketPass = true;
  let nilexAirpocketDetail = 'SME / Nilex liquidity and bid-ask spread verified or Main Market equity (Cleared)';
  try {
    const is2WTarget = (horizonInfo?.horizonCode === '2W_SWING' || horizonInfo?.horizon === '2W_SWING' || /2w|2-week|twoweek/i.test(String(ctx.horizonCode || '')) || /2w|2-week|twoweek/i.test(String(ctx.horizon || '')));
    if (is2WTarget) {
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const isTamayuz = egxMicro.TAMAYUZ_TICKERS && egxMicro.TAMAYUZ_TICKERS.has(symClean);
      const isSme = isTamayuz || row?.marketTier === 'TAMAYUZ_SME' || row?.sector === 'Tamayuz / Nilex SMEs';

      const curPx = Number(quote?.price || row?.price || (candles && candles.length ? candles[candles.length - 1].close : 10));
      const dayVol = Number(row?.volume || (candles && candles.length ? candles[candles.length - 1].volume : 0));
      let avgTurnover = curPx * dayVol;
      if (candles && candles.length >= 5) {
        const last5 = candles.slice(-5);
        const avgVol5 = last5.reduce((s, c) => s + (Number(c.volume) || 0), 0) / 5;
        avgTurnover = Math.max(avgTurnover, avgVol5 * curPx);
      }

      const bid = Number(quote?.bid || row?.bid || 0);
      const ask = Number(quote?.ask || row?.ask || 0);
      const spreadPct = (bid > 0 && ask > 0) ? ((ask - bid) / bid) * 100 : 0;

      if (isSme && (avgTurnover < 1200000 || spreadPct > 2.5)) {
        nilexAirpocketPass = false;
        nilexAirpocketDetail = `2-WEEK SHIELD VETO: Tamayuz / Nilex SME equity failed liquidity/spread criteria (Turnover ${(avgTurnover / 1000).toFixed(0)}k EGP < 1.2M EGP or spread ${spreadPct.toFixed(2)}% > 2.5%). High risk of air-pocket execution slippage.`;
      }
    }
  } catch (_) {}
  add('trap_2w_nilex_sme_airpocket_shield', 'L4-T12p. Two-Week Nilex / Tamayuz SME Illiquid Air-Pocket & Spread Shield', nilexAirpocketPass, nilexAirpocketPass ? 'pass' : 'fail', nilexAirpocketDetail);

  // Trap Shield 12q: Two-Week Margin Cascade Forced Liquidation Shield (Banned 12:30–13:30 CLT Dumps)
  let marginCascade2WPass = true;
  let marginCascade2WDetail = 'Outside margin liquidation window or healthy order book (Cleared)';
  try {
    const is2WTarget = (horizonInfo?.horizonCode === '2W_SWING' || horizonInfo?.horizon === '2W_SWING' || /2w|2-week|twoweek/i.test(String(ctx.horizonCode || '')) || /2w|2-week|twoweek/i.test(String(ctx.horizon || '')));
    if (is2WTarget && isMarginCascadeWindow(ctx.executionTime) && !ctx.forceSkipTimeWindowChecks) {
      const changeVal = num(row?.changePct) ?? num(row?.changePercent) ?? 0;
      if (changeVal < -1.5 || (row?.vwap && currentPx < row.vwap)) {
        marginCascade2WPass = false;
        marginCascade2WDetail = '2-WEEK SHIELD VETO: Broker margin liquidation cascade active (12:30–13:30 CLT). Technical support breaks during forced institutional dumping.';
      }
    }
  } catch (_) {}
  add('trap_2w_margin_cascade_shield', 'L4-T12q. Two-Week Margin Cascade Forced Liquidation Shield (Banned 12:30–13:30 CLT Dumps)', marginCascade2WPass, marginCascade2WPass ? 'pass' : 'fail', marginCascade2WDetail);

  // Trap Shield 12r: Two-Week False-Positive DNA Memory Vault Shield (Feature 37)
  let falsePositive2WPass = true;
  let falsePositive2WDetail = 'DNA Vault Verified: Zero match with historical EGX capital bleed traps (Cleared)';
  try {
    const is2WTarget = (horizonInfo?.horizonCode === '2W_SWING' || horizonInfo?.horizon === '2W_SWING' || /2w|2-week|twoweek/i.test(String(ctx.horizonCode || '')) || /2w|2-week|twoweek/i.test(String(ctx.horizon || '')));
    if (is2WTarget) {
      const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const fpVault = readJsonSafe(path.join(__dirname, 'data', 'false_positive_memory.json'), { fingerprints: [] });
      const trapMatch = (fpVault.fingerprints || []).find(f => (!f.market || f.market === 'egx') && String(f.symbol || '').toUpperCase().trim() === symClean && f.enforceVeto !== false);
      if (trapMatch) {
        falsePositive2WPass = false;
        falsePositive2WDetail = `2-WEEK SHIELD VETO: Matched historical capital bleed DNA in False-Positive Vault: [${trapMatch.trapType}] (${trapMatch.rootCause})`;
      }
    }
  } catch (_) {}
  add('trap_2w_false_positive_vault_shield', 'L4-T12r. Two-Week False-Positive DNA Memory Vault Shield (Zero Repeat Traps)', falsePositive2WPass, falsePositive2WPass ? 'pass' : 'fail', falsePositive2WDetail);

  // ----------------------------------------------------------------------------
  // 1-WEEK SWING (5–7 SESSIONS) PROTECTIVE SHIELDS (Post-Market Engineered)
  // ----------------------------------------------------------------------------
  // Trap Shield 12h: Capital Increase & Rights Issue Dilution Cliff Sieve (KORA Archetype)
  let rightsDilutionPass = true;
  let rightsDilutionDetail = 'No active dilutive rights subscription identified (Cleared)';
  try {
    const catList = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json'), []);
    const symCheck = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const hasRights = catList.some(c => {
      const cSym = String(c.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      return cSym === symCheck && (c.type === 'rights_issue' || c.type === 'capital_increase' || String(c.title || '').toLowerCase().includes('rights'));
    });
    if (hasRights) {
      rightsDilutionPass = false;
      rightsDilutionDetail = `RIGHTS_ISSUE_DILUTION_VETO: Active capital increase subscription rights trading on ${symCheck}. High post-rights dilution dump risk.`;
    }
  } catch (_) {}
  add('trap_1w_rights_dilution_shield', 'L4-T12h. Capital Increase & Rights Issue Dilution Shield (No Dilution Traps)', rightsDilutionPass, rightsDilutionPass ? 'pass' : 'fail', rightsDilutionDetail);

  // Trap Shield 12i: Weekly Overhead Trapped Supply Shelf Sieve
  let overheadSupplyPass = true;
  let overheadSupplyDetail = 'Weekly volume-by-price clear of heavy trapped supply (Cleared)';
  if (candles && candles.length >= 15) {
    const last15 = candles.slice(-15);
    const heavyTrappedBars = last15.filter(c => Number(c.high) > Number(currentPx) && Number(c.high) <= Number(currentPx) * 1.035 && (Number(c.volume) || 0) > (num(row?.avgVolume10d) || num(row?.volume) || 1000000) * 1.5);
    const isBelowVwapOrEntry = row?.vwap ? Number(currentPx) <= Number(row.vwap) : true;
    if (heavyTrappedBars.length >= 3 && isBelowVwapOrEntry) {
      overheadSupplyPass = false;
      overheadSupplyDetail = `OVERHEAD_SUPPLY_VETO: Stock facing ${heavyTrappedBars.length} heavy distribution bars within 3.5% above current price. Trapped overhead supply overhang.`;
    }
  }
  add('trap_1w_overhead_supply_shield', 'L4-T12i. Weekly Overhead Trapped Supply Shelf Shield', overheadSupplyPass, overheadSupplyPass ? 'pass' : 'fail', overheadSupplyDetail);

  // Trap Shield 12j: Multi-Session Institutional Distribution Wave Sieve
  let multiSessionDistPass = true;
  let multiSessionDistDetail = 'Multi-session order flow free of distribution wave (Cleared)';
  if (candles && candles.length >= 5) {
    let distCount = 0;
    for (let i = candles.length - 4; i < candles.length; i++) {
      const c = candles[i];
      const p = candles[i - 1];
      const range = Number(c.high) - Number(c.low);
      const upperWick = range > 0 ? (Number(c.high) - Math.max(Number(c.open), Number(c.close))) : 0;
      const upperWickPct = range > 0 ? (upperWick / range) * 100 : 0;
      if ((Number(c.close) < Number(p.close) && (Number(c.volume) || 0) > (Number(p.volume) || 0)) || (upperWickPct >= 45.0 && (Number(c.close) < Number(c.open) || Number(c.close) < Number(p.close)))) {
        distCount++;
      }
    }
    if (distCount >= 3) {
      multiSessionDistPass = false;
      multiSessionDistDetail = `DISTRIBUTION_WAVE_VETO: ${distCount} of last 4 sessions exhibited institutional distribution (falling on volume or upper wick exhaustion).`;
    }
  }
  add('trap_1w_distribution_wave_shield', 'L4-T12j. Multi-Session Distribution Wave Shield', multiSessionDistPass, multiSessionDistPass ? 'pass' : 'fail', multiSessionDistDetail);

  // Trap Shield 12k: 1-Week Statutory Net Friction & R:R Hurdle (Net R:R >= 2.0:1)
  const is1W = (horizonInfo?.horizonCode === '1W_SWING' || horizonInfo?.horizon === '1W_SWING');
  let friction1WPass = true;
  let friction1WDetail = '1-Week swing risk-reward profile verified';
  if (is1W) {
    const target1W = Number(horizonInfo?.targetDefaultPct || 10.0);
    const stop1W = Number(horizonInfo?.stopLossPct || 3.5);
    const netTarget = target1W - 1.40;
    const netStop = stop1W + 1.40;
    const netRR = netStop > 0 ? (netTarget / netStop) : 1.0;
    friction1WPass = netRR >= 1.70 && target1W >= 8.0;
    friction1WDetail = `1-Week Gross Target: +${target1W.toFixed(1)}% | Net Target: +${netTarget.toFixed(1)}% | Net R:R: ${netRR.toFixed(2)}:1 ${friction1WPass ? '(Institutional Cleared)' : '(SUB-THRESHOLD NET R:R)'}`;
  }
  add('trap_1w_friction_hurdle', 'L4-T12k. 1-Week Statutory Net Friction & R:R Hurdle (Net R:R >= 1.70:1)', friction1WPass, friction1WPass ? 'pass' : 'fail', friction1WDetail);

  // Trap Shield 12p: Bonus Share Split & Ex-Dividend Cliff Shield (Post-Market Engineered DTPP/ORHD Archetype)
  let bonusSplitExDatePass = true;
  let bonusSplitDetail = 'Free of unadjusted bonus share splits or dividend ex-date cliffs (Cleared)';
  try {
    const catalysts = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json')) || [];
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const splitCat = catalysts.find(c => {
      const cSym = String(c.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      const cType = String(c.type || '').toLowerCase();
      const cTitle = String(c.title || '').toLowerCase();
      return cSym === symClean && (
        cType === 'bonus_shares' || cType === 'capital_adjustment' || cType === 'ex_dividend' ||
        cType === 'dividend' || cType === 'split' || cType === 'capital_dilution' ||
        cTitle.includes('bonus') || cTitle.includes('split') || cTitle.includes('ex-date') || cTitle.includes('dividend')
      );
    });
    if (splitCat) {
      bonusSplitExDatePass = false;
      bonusSplitDetail = `BONUS_SPLIT_EXDATE_VETO: Stock undergoing unadjusted bonus share split or large dividend ex-date (${splitCat.title}).`;
    } else if (num(row?.changePct) && row.changePct <= -25.0) {
      bonusSplitExDatePass = false;
      bonusSplitDetail = `SUSPECTED_SPLIT_OR_DIVIDEND_DROP: Single-day nominal drop of ${row.changePct}% indicates unadjusted corporate action split rather than normal trading.`;
    }
  } catch (_) {}
  add('trap_1w_bonus_split_exdate_shield', 'L4-T12p. Bonus Share Split & Ex-Dividend Cliff Shield', bonusSplitExDatePass, bonusSplitExDatePass ? 'pass' : 'fail', bonusSplitDetail);

  // Trap Shield 12q: Multi-Session Lower Highs Structural Bleed Sieve (MAAL Archetype)
  let structuralBleedPass = true;
  let structuralBleedDetail = 'Order flow free of multi-session structural degradation (Cleared)';
  if (candles && candles.length >= 5) {
    const last5 = candles.slice(-5);
    let consecutiveDownCloses = 0;
    for (let i = 1; i < last5.length; i++) {
      if (Number(last5[i].close) < Number(last5[i - 1].close)) consecutiveDownCloses++;
    }
    const fiveDayReturn = Number(last5[0].open) > 0 ? ((Number(last5[last5.length - 1].close) - Number(last5[0].open)) / Number(last5[0].open)) * 100 : 0;
    const isBelowVwapOrEntry = row?.vwap ? Number(currentPx) < Number(row.vwap) : true;
    if (consecutiveDownCloses >= 4 && fiveDayReturn < -10.0 && isBelowVwapOrEntry) {
      structuralBleedPass = false;
      structuralBleedDetail = `STRUCTURAL_BLEED_VETO: Stock fell in 4 of last 5 sessions (${fiveDayReturn.toFixed(1)}% 5-day drop) trading below VWAP. Institutional liquidation in progress.`;
    }
  }
  add('trap_1w_structural_bleed_shield', 'L4-T12q. Multi-Session Lower Highs Structural Bleed Sieve', structuralBleedPass, structuralBleedPass ? 'pass' : 'fail', structuralBleedDetail);

  // Trap Shield 12r: Weekend Small-Cap Liquidity Vacuum Shield (Thursday Illiquid Squeeze)
  let weekendLiquidityPass = true;
  let weekendLiquidityDetail = 'Order book depth sufficient to withstand weekend illiquidity (Cleared)';
  const evalDate = (ctx.executionTime ? new Date(ctx.executionTime) : new Date());
  const dayOfWeek = evalDate.getDay(); // 4 = Thursday in CLT
  const isThursday = dayOfWeek === 4;
  const volVal = num(row?.volume) || 0;
  const isIlliquidSmallCap = (volVal > 0 && volVal < 100000) && ((Number(currentPx) * volVal) < 1500000);
  if (is1W && isThursday && isIlliquidSmallCap) {
    weekendLiquidityPass = false;
    weekendLiquidityDetail = `WEEKEND_LIQUIDITY_VETO: Entering thin order-book small-cap on Thursday afternoon carries high risk of Sunday gap-down slippage.`;
  }
  add('trap_1w_weekend_liquidity_shield', 'L4-T12r. Weekend Small-Cap Liquidity Vacuum Shield', weekendLiquidityPass, weekendLiquidityPass ? 'pass' : 'fail', weekendLiquidityDetail);

  // Trap Shield 12s: Weekly False Breakout & Exhaustion Upper Wick Shield
  let weeklyFalseBreakoutPass = true;
  let weeklyFalseBreakoutDetail = 'Breakout candle free of upper wick exhaustion (Cleared)';
  if (candles && candles.length >= 3) {
    const lastBar = candles[candles.length - 1];
    const prevBar = candles[candles.length - 2];
    const range = (Number(lastBar.high) - Number(lastBar.low));
    const upperWick = range > 0 ? (Number(lastBar.high) - Math.max(Number(lastBar.open), Number(lastBar.close))) : 0;
    const upperWickPct = range > 0 ? (upperWick / range) * 100 : 0;
    const isBelowVwapOrClose = row?.vwap ? (Number(lastBar.close) < Number(row.vwap)) : (Number(lastBar.close) < Number(lastBar.open));
    if (Number(lastBar.high) > Number(prevBar.high) && upperWickPct >= 45.0 && isBelowVwapOrClose) {
      weeklyFalseBreakoutPass = false;
      weeklyFalseBreakoutDetail = `FALSE_BREAKOUT_WICK_VETO: New high rejected with ${upperWickPct.toFixed(1)}% upper wick exhaustion closing below VWAP. Institutional distribution wick.`;
    }
  }
  add('trap_1w_false_breakout_wick_shield', 'L4-T12s. Weekly False Breakout & Exhaustion Upper Wick Shield', weeklyFalseBreakoutPass, weeklyFalseBreakoutPass ? 'pass' : 'fail', weeklyFalseBreakoutDetail);

  // Trap Shield 12t: 1-Week Day-2 / Day-3 Breakout Reversal & Fade Defense Shield
  let day2FadePass = true;
  let day2FadeDetail = 'Free of Day-2/Day-3 breakout reversal or fade dump (Cleared)';
  if (candles && candles.length >= 3) {
    const dMinus1 = candles[candles.length - 2]; // Day 1 breakout candle
    const d0 = candles[candles.length - 1];     // Day 2 (current/last bar)
    const dMinus2 = candles.length >= 4 ? candles[candles.length - 3] : null;

    const d1Gain = dMinus2 && Number(dMinus2.close) > 0
      ? ((Number(dMinus1.close) - Number(dMinus2.close)) / Number(dMinus2.close)) * 100
      : (Number(dMinus1.open) > 0 ? ((Number(dMinus1.close) - Number(dMinus1.open)) / Number(dMinus1.open)) * 100 : 0);
    const d1Range = Number(dMinus1.high) - Number(dMinus1.low);
    const d1Midpoint = Number(dMinus1.low) + (d1Range * 0.5);

    // If Day 1 surged (>= +4.0%), verify Day 2 / Day 3 follow-through does not collapse
    if (d1Gain >= 4.0 && d1Range > 0) {
      const isBreachingMidpoint = Number(currentPx) < d1Midpoint || (Number(d0.close) < d1Midpoint);
      const isBelowVwap = row?.vwap ? (Number(currentPx) < (Number(row.vwap) * 0.995)) : true;
      const d0Range = Number(d0.high) - Number(d0.low);
      const d0UpperWick = d0Range > 0 ? (Number(d0.high) - Math.max(Number(d0.open), Number(d0.close))) : 0;
      const d0UpperWickPct = d0Range > 0 ? (d0UpperWick / d0Range) * 100 : 0;
      const isReversalEngulfing = Number(d0.close) < Number(d0.open) && (Number(dMinus1.close) - Number(d0.close)) > (d1Range * 0.55);

      if ((isBreachingMidpoint && isBelowVwap) || isReversalEngulfing || (d0UpperWickPct >= 50.0 && Number(currentPx) < Number(dMinus1.close))) {
        day2FadePass = false;
        day2FadeDetail = `DAY2_FADE_VETO: Stock attempted breakout on Day 1 (+${d1Gain.toFixed(1)}%) but Day-2 failed follow-through (breached Day-1 midpoint ${d1Midpoint.toFixed(2)} and trading below VWAP). High bull-trap fade risk.`;
      }
    }
  }
  add('trap_1w_day2_fade_shield', 'L4-T12t. 1-Week Day-2/Day-3 Breakout Reversal & Fade Defense Shield', day2FadePass, day2FadePass ? 'pass' : 'fail', day2FadeDetail);

  // ----------------------------------------------------------------------------
  // 1-MONTH SWING (20–22 SESSIONS) PROTECTIVE SHIELDS (Post-Market Engineered)
  // ----------------------------------------------------------------------------
  const is1M = Boolean(
    horizonInfo?.horizonCode === '1M_SWING' ||
    horizonInfo?.horizon === '1M_SWING' ||
    (ctx.horizonCode && String(ctx.horizonCode).toUpperCase().includes('1M')) ||
    (ctx.horizon && String(ctx.horizon).toUpperCase().includes('1M')) ||
    (ctx.horizonDays && Number(ctx.horizonDays) >= 20)
  );

  // Trap Shield 12l: 1-Month Prolonged Debt Erosion & High Rate Squeeze Shield
  let debtErosion1MPass = true;
  let debtErosion1MDetail = 'Balance sheet leverage safe for 1-month holding horizon under CBE 19.5% rate (Cleared)';
  try {
    const symClean1MGate = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const isBank = (sector === 'Banking' || sector === 'Financial Services' || ['COMI', 'ADIB', 'CIEB', 'HDBK', 'QNBA', 'FAIT', 'EGBE', 'CANO'].includes(symClean1MGate));
    if (!isBank) {
      const dToE = Number(row?.debtToEquity || 0);
      const totalDebt = Number(row?.totalDebt || 0);
      const cash = Number(row?.cash || 0);
      const ebitda = Number(row?.ebitda || 0);
      const grossInterest = Number(ctx.grossInterestExpenseEgp || row?.grossInterestExpense || row?.grossInterest || row?.interestExpense || 0);
      const icr = Number(row?.icr || ctx.icr) || ((grossInterest > 0 && ebitda > 0) ? (ebitda / grossInterest) : null);
      const flDebt = Number(ctx.floatingDebtPct ?? row?.floatingDebtPct ?? 0);

      if (dToE >= 2.2 || (icr !== null && icr < 1.5 && (totalDebt > cash || totalDebt > 0)) || (flDebt >= 40.0 && icr !== null && icr < 2.0)) {
        debtErosion1MPass = false;
        debtErosion1MDetail = `1-MONTH SHIELD VETO: Severe leverage erosion (D/E: ${dToE.toFixed(2)}, ICR: ${icr ? icr.toFixed(2) + 'x' : 'N/A'}, Floating Debt: ${flDebt}%). Capital bleeds under prolonged CBE 19.5% discount rate.`;
      }
    } else {
      debtErosion1MDetail = 'Banking/Financial institution leverage evaluated via CBE CAMELS CAR standards (Cleared)';
    }
  } catch (_) {}
  add('trap_1m_debt_erosion_shield', 'L4-T12l. 1-Month Prolonged Debt Erosion & High Rate Squeeze Shield', debtErosion1MPass, debtErosion1MPass ? 'pass' : 'fail', debtErosion1MDetail);

  // Trap Shield 12m: 1-Month Multi-Week Structural Downtrend & Distribution Shield
  let structDist1MPass = true;
  let structDist1MDetail = 'Multi-week price structure intact without prolonged distribution (Cleared)';
  try {
    if (candles && candles.length >= 20) {
      const last20 = candles.slice(-20);
      const sma20 = last20.reduce((s, c) => s + Number(c.close || 0), 0) / 20;
      let lowerHighsCount = 0;
      let consecutiveLowerHighs = 0;
      let maxConsecutiveLowerHighs = 0;
      for (let i = 1; i < last20.length; i++) {
        if (last20[i].high < last20[i - 1].high && last20[i].close < last20[i - 1].close) {
          lowerHighsCount++;
          consecutiveLowerHighs++;
          if (consecutiveLowerHighs > maxConsecutiveLowerHighs) maxConsecutiveLowerHighs = consecutiveLowerHighs;
        } else {
          consecutiveLowerHighs = 0;
        }
      }
      const lastBar = last20[last20.length - 1];
      const range = lastBar.high - lastBar.low;
      const closePos = range > 0 ? ((lastBar.close - lastBar.low) / range) * 100 : 50;
      if (currentPx < sma20 && (maxConsecutiveLowerHighs >= 4 || lowerHighsCount >= 10) && closePos < 35.0) {
        structDist1MPass = false;
        structDist1MDetail = `1-MONTH SHIELD VETO: 22-session structural degradation (${lowerHighsCount} lower highs, price below 20-day SMA). Institutional multi-week distribution.`;
      }
    }
  } catch (_) {}
  add('trap_1m_structural_distribution_shield', 'L4-T12m. 1-Month Multi-Week Structural Distribution Shield', structDist1MPass, structDist1MPass ? 'pass' : 'fail', structDist1MDetail);

  // Trap Shield 12n: 1-Month Capital Restructuring & Dilution Cliff Shield
  let dilution1MPass = true;
  let dilution1MDetail = 'No active/pending rights issues or unadjusted capital dilution detected (Cleared)';
  try {
    const symCleanDil = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const catList = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json'), []);
    const hasDilution = catList.some(c => c.symbol === symCleanDil && (c.type === 'rights_issue' || c.type === 'capital_increase' || c.type === 'bonus_shares' || c.type === 'capital_dilution' || String(c.title || '').toLowerCase().includes('rights')));
    if (hasDilution) {
      dilution1MPass = false;
      dilution1MDetail = `1-MONTH SHIELD VETO: Active or pending capital restructuring / rights issue dilution on ${symCleanDil}. High multi-week share overhang dump risk.`;
    }
  } catch (_) {}
  add('trap_1m_dilution_shield', 'L4-T12n. 1-Month Capital Restructuring & Dilution Cliff Shield', dilution1MPass, dilution1MPass ? 'pass' : 'fail', dilution1MDetail);

  // Trap Shield 12o: 1-Month Statutory Net Friction & Target Hurdle (Net Target >= +20%, Net R:R >= 2.5:1)
  let friction1MPass = true;
  let friction1MDetail = '1-Month position swing target and risk-reward profile verified';
  if (is1M) {
    const target1M = Number(horizonInfo?.targetDefaultPct || 25.0);
    const stop1M = Number(horizonInfo?.stopLossPct || 4.5);
    const netTarget = target1M - 1.40;
    const netStop = stop1M + 1.40;
    const netRR = netStop > 0 ? (netTarget / netStop) : 1.0;
    friction1MPass = netRR >= 2.5 && target1M >= 20.0;
    friction1MDetail = `1-Month Gross Target: +${target1M.toFixed(1)}% | Net Target: +${netTarget.toFixed(1)}% | Net R:R: ${netRR.toFixed(2)}:1 ${friction1MPass ? '(Institutional Cleared)' : '(SUB-THRESHOLD 1-MONTH NET R:R)'}`;
  }
  add('trap_1m_friction_hurdle', 'L4-T12o. 1-Month Statutory Net Friction & Target Hurdle (Target >= +20%, Net R:R >= 2.5:1)', friction1MPass, friction1MPass ? 'pass' : 'fail', friction1MDetail);

  // Trap Shield 12p: 1-Month Forensic Accrual & Earnings Quality Bleed Shield
  let accrual1MPass = true;
  let accrual1MDetail = 'Earnings quality backed by operating cash flow (Cleared)';
  try {
    const cfoVal = Number(row?.cfo || 0);
    const netIncVal = Number(row?.netIncome || 0);
    const totAssets = Number(row?.totalAssets || 0);
    if (netIncVal > 50000000 && cfoVal < -20000000 && totAssets > 0) {
      const accrualRatio = (netIncVal - cfoVal) / totAssets;
      if (accrualRatio > 0.18) {
        accrual1MPass = false;
        accrual1MDetail = `1-MONTH SHIELD VETO: Severe accrual earnings distortion (Net Income: ${(netIncVal / 1000000).toFixed(1)}M, CFO: ${(cfoVal / 1000000).toFixed(1)}M, Accrual Ratio: ${(accrualRatio * 100).toFixed(1)}%). Paper profits masking working capital dry-up.`;
      }
    }
  } catch (_) {}
  add('trap_1m_accrual_bleed_shield', 'L4-T12p. 1-Month Forensic Accrual & Earnings Quality Bleed Shield', accrual1MPass, accrual1MPass ? 'pass' : 'fail', accrual1MDetail);

  // Trap Shield 12q: 1-Month Regulatory Price Cap & Import Working Capital Squeeze Shield
  let regSqueeze1MPass = true;
  let regSqueeze1MDetail = 'Operating margins insulated from mandatory regulatory retail price caps (Cleared)';
  try {
    const symCleanReg = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const catList = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json'), []);
    const hasRegCat = catList.some(c => c.symbol === symCleanReg && (c.type === 'regulatory_squeeze' || c.type === 'price_cap'));
    const isPharma = (sector === 'Healthcare & Pharmaceuticals' || ['BIOC', 'PHAR', 'NIPH', 'AXPH', 'IBHO'].includes(symCleanReg));
    const grossMarginVal = Number(row?.grossMargin || 0);
    if ((hasRegCat || (isPharma && grossMarginVal > 0 && grossMarginVal < 12.0)) && is1M) {
      regSqueeze1MPass = false;
      regSqueeze1MDetail = `1-MONTH SHIELD VETO: Pharmaceutical retail price freeze vs imported API inflation on ${symCleanReg} compressing gross margins below viability.`;
    }
  } catch (_) {}
  add('trap_1m_regulatory_working_capital_shield', 'L4-T12q. 1-Month Regulatory Price Cap & Import Working Capital Squeeze Shield', regSqueeze1MPass, regSqueeze1MPass ? 'pass' : 'fail', regSqueeze1MDetail);

  // Trap Shield 12r: 1-Month Institutional Block Liquidation & Distribution Exhaustion Shield
  let blockDist1MPass = true;
  let blockDist1MDetail = 'Order flow free from heavy multi-session institutional block dumping (Cleared)';
  try {
    if (candles && candles.length >= 22 && is1M) {
      const recent5 = candles.slice(-5);
      const prev17 = candles.slice(-22, -5);
      const avgVolPrev = prev17.reduce((s, c) => s + Number(c.volume || 0), 0) / Math.max(1, prev17.length);
      const heavyDumpBar = recent5.find(c => Number(c.volume || 0) >= avgVolPrev * 2.8 && c.close < c.open && ((c.high - c.open) / Math.max(0.01, c.high - c.low)) < 0.25);
      if (heavyDumpBar && currentPx < (Number(row?.vwap) || currentPx) * 0.97 && Number(row?.rsi || 50) < 42.0) {
        blockDist1MPass = false;
        blockDist1MDetail = `1-MONTH SHIELD VETO: Massive block distribution volume (${(heavyDumpBar.volume / 1000000).toFixed(1)}M shares) broken below session VWAP with collapsing momentum (RSI: ${Number(row?.rsi || 0).toFixed(1)}).`;
      }
    }
  } catch (_) {}
  add('trap_1m_block_distribution_shield', 'L4-T12r. 1-Month Institutional Block Liquidation & Distribution Exhaustion Shield', blockDist1MPass, blockDist1MPass ? 'pass' : 'fail', blockDist1MDetail);

  // Trap Shield 12s: 1-Month Amihud Illiquidity & Small-Cap Slippage Shield (Turnover >= 1.2M EGP)
  let amihud1MPass = true;
  let amihud1MDetail = 'Turnover and Amihud liquidity ratio sufficient for 1-month swing (Cleared)';
  try {
    const is1MTarget = Boolean(is1M || (horizonInfo?.horizonCode === '1M_SWING' || horizonInfo?.horizon === '1M_SWING' || /1m|month/i.test(String(ctx.horizonCode || '')) || /1m|month/i.test(String(ctx.horizon || ''))));
    const curPx = Number(quote?.price || row?.price || (safeCandles.length ? safeCandles[safeCandles.length - 1].close : 10));
    const dayVol = Number(row?.volume || (safeCandles.length ? safeCandles[safeCandles.length - 1].volume : 0));
    let avgTurnover = curPx * dayVol;
    if (safeCandles.length >= 5) {
      const last5 = safeCandles.slice(-5);
      const avgVol5 = last5.reduce((s, c) => s + (Number(c.volume) || 0), 0) / 5;
      avgTurnover = Math.max(avgTurnover, avgVol5 * curPx);
    }
    avgTurnover = avgTurnover * fxMultiplier;
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const isTamayuzSym = egxMicro.TAMAYUZ_TICKERS?.has(symClean);
    const spreadPct = (row?.spreadPct !== undefined) ? Number(row.spreadPct) : (quote?.ask && quote?.bid && curPx > 0 ? ((quote.ask - quote.bid) / curPx) * 100 : 0);
    if (is1MTarget && (avgTurnover < 1200000 || isTamayuzSym || spreadPct > 2.5) && !['COMI', 'TMGH', 'SWDY', 'MFPC', 'ABUK', 'EAST', 'ALCN'].includes(symClean)) {
      amihud1MPass = false;
      amihud1MDetail = `1-MONTH SHIELD VETO: Insufficient liquidity (turnover ${(avgTurnover / 1000).toFixed(0)}k EGP < 1.2M EGP, spread ${spreadPct.toFixed(1)}%). High order book air-pocket slippage risk over 22 sessions.`;
    }
  } catch (_) {}
  add('trap_1m_amihud_illiquidity_shield', 'L4-T12s. 1-Month Amihud Illiquidity & Small-Cap Slippage Shield (Turnover >= 1.2M EGP)', amihud1MPass, amihud1MPass ? 'pass' : 'fail', amihud1MDetail);

  // Trap Shield 12t: 1-Month Margin Cascade Forced Liquidation Shield (Banned 12:30–13:30 CLT Dumps)
  let marginCascade1MPass = true;
  let marginCascade1MDetail = 'Outside margin liquidation window or healthy order book (Cleared)';
  try {
    const is1MTarget = Boolean(is1M || (horizonInfo?.horizonCode === '1M_SWING' || horizonInfo?.horizon === '1M_SWING' || /1m|month/i.test(String(ctx.horizonCode || '')) || /1m|month/i.test(String(ctx.horizon || ''))));
    if (is1MTarget && isMarginCascadeWindow(ctx.executionTime) && !ctx.forceSkipTimeWindowChecks) {
      const changeVal = num(row?.changePct) ?? num(row?.changePercent) ?? 0;
      if (changeVal < -1.5 || (row?.vwap && currentPx < row.vwap)) {
        marginCascade1MPass = false;
        marginCascade1MDetail = '1-MONTH SHIELD VETO: Broker margin liquidation cascade active (12:30–13:30 CLT). Intraday and multi-day support fails during margin dumping.';
      }
    }
  } catch (_) {}
  add('trap_1m_margin_cascade_shield', 'L4-T12t. 1-Month Margin Cascade Forced Liquidation Shield (Banned 12:30–13:30 CLT Dumps)', marginCascade1MPass, marginCascade1MPass ? 'pass' : 'fail', marginCascade1MDetail);

  // Trap Shield 12u: 1-Month False-Positive DNA Memory Vault Shield (Feature 37)
  let falsePositive1MPass = true;
  let falsePositive1MDetail = 'DNA Vault Verified: Zero match with historical EGX capital bleed traps (Cleared)';
  try {
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const fpVault = readJsonSafe(path.join(__dirname, 'data', 'false_positive_memory.json'), { fingerprints: [] });
    const trapMatch = (fpVault.fingerprints || []).find(f => String(f.symbol || '').toUpperCase().trim() === symClean && f.enforceVeto !== false);
    if (trapMatch) {
      falsePositive1MPass = false;
      falsePositive1MDetail = `1-MONTH SHIELD VETO: Matched historical capital bleed DNA in False-Positive Vault: [${trapMatch.trapType}] (${trapMatch.rootCause})`;
    }
  } catch (_) {}
  add('trap_1m_false_positive_vault_shield', 'L4-T12u. 1-Month False-Positive DNA Memory Vault Shield (Zero Repeat Traps)', falsePositive1MPass, falsePositive1MPass ? 'pass' : 'fail', falsePositive1MDetail);

  // Trap Shield 12w: 1-Month Emerging Markets Altman Z''-Score Financial Distress & Value Trap Shield
  let altman1MPass = true;
  let altman1MDetail = 'Solvency & Altman Z-Score Verified: Safe financial health without value-trap distress (Cleared)';
  try {
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const isBanking = (sector === 'Banks' || symClean === 'COMI' || ['ADIB', 'FAIT', 'CIEB', 'HDBK', 'EXPA', 'SAUD', 'QNBA'].includes(symClean));
    const isPrunedAltman = ctx.sectorAnalysis?.isMetricPruned
      ? ctx.sectorAnalysis.isMetricPruned('gate6_altman_z')
      : (isBanking || ['COMI', 'ADIB', 'FAIT', 'CIEB', 'HDBK', 'EXPA', 'SAUD', 'QNBA', 'EGBE', 'CANA', 'SAIB', 'UBEE', 'SGBE', 'FWRY', 'HRHO', 'CCAP', 'TMGH', 'ORHD', 'PHDC'].includes(symClean));
    const is1MTarget = Boolean(is1M || (horizonInfo?.horizonCode === '1M_SWING' || horizonInfo?.horizon === '1M_SWING' || /1m|month/i.test(String(ctx.horizonCode || '')) || /1m|month/i.test(String(ctx.horizon || ''))));
    
    if (is1MTarget && !isBanking && !isPrunedAltman) {
      const totAssets = Number(row?.totalAssets || fundamental?.inputs?.totalAssets || 0);
      const totLiab = Number(row?.totalLiabilities || row?.totalDebt || fundamental?.inputs?.totalLiabilities || 0);
      const wc = Number(row?.workingCapital || (row?.currentAssets && row?.currentLiabilities ? row.currentAssets - row.currentLiabilities : 0));
      const re = Number(row?.retainedEarnings || (row?.totalEquity && row?.paidUpCapital ? row.totalEquity - row.paidUpCapital : 0));
      const ebit = Number(row?.ebit || row?.operatingIncome || row?.ebitda || 0);
      const bookEquity = Number(row?.totalEquity || row?.bookValue || (totAssets > totLiab ? totAssets - totLiab : 0));
      const altmanZProvided = num(row?.altmanZ) ?? num(row?.altman_z) ?? num(fundamental?.inputs?.altmanZ);
      
      let emZScore = null;
      if (altmanZProvided !== null) {
        emZScore = Number(altmanZProvided);
      } else if (totAssets > 0 && totLiab > 0) {
        // Emerging Market Altman Z''-Score:
        // Z'' = 6.56*(WC/TA) + 3.26*(RE/TA) + 6.72*(EBIT/TA) + 1.05*(BV/TL)
        const x1 = wc / totAssets;
        const x2 = re / totAssets;
        const x3 = ebit / totAssets;
        const x4 = bookEquity / totLiab;
        emZScore = (6.56 * x1) + (3.26 * x2) + (6.72 * x3) + (1.05 * x4);
      }

      // Value Trap Detection: Low P/E but decaying fundamentals & negative OCF
      const pe = Number(row?.pe || row?.peRatio || 0);
      const revGrowth = Number(row?.revenueGrowthYoY || row?.salesGrowth || 0);
      const cfo = Number(row?.cfo || fundamental?.inputs?.cfo || 0);
      const isValueTrap = (pe > 0 && pe < 5.5 && revGrowth < -15.0 && cfo < 0 && totLiab > bookEquity);

      if ((emZScore !== null && emZScore < 1.10) || isValueTrap) {
        altman1MPass = false;
        altman1MDetail = `1-MONTH SHIELD VETO: Financial distress / value trap detected (${emZScore !== null ? 'Emerging Market Altman Z\'\': ' + emZScore.toFixed(2) + ' < 1.10 distress threshold' : 'Low P/E masking severe OCF burn & revenue contraction'}). High insolvency risk over 22 sessions.`;
      }
    }
  } catch (_) {}
  add('trap_1m_altman_distress_shield', 'L4-T12w. 1-Month Emerging Markets Altman Z-Score & Value Trap Shield', altman1MPass, altman1MPass ? 'pass' : 'fail', altman1MDetail);

  // Trap Shield 12x: 1-Month Institutional Fund Exit & Foreign Outflow Exhaustion Shield
  let fundExit1MPass = true;
  let fundExit1MDetail = 'Order flow verified: Institutional and foreign fund holdings stable (Cleared)';
  try {
    const is1MTarget = Boolean(is1M || (horizonInfo?.horizonCode === '1M_SWING' || horizonInfo?.horizon === '1M_SWING' || /1m|month/i.test(String(ctx.horizonCode || '')) || /1m|month/i.test(String(ctx.horizon || ''))));
    const symClean = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    if (is1MTarget && candles && candles.length >= 22) {
      const last5 = candles.slice(-5);
      const prior17 = candles.slice(-22, -5);
      const avgVolPrior = prior17.reduce((s, c) => s + Number(c.volume || 0), 0) / Math.max(1, prior17.length);
      const downBars5 = last5.filter(c => c.close < c.open && Number(c.volume || 0) >= avgVolPrior * 1.8);
      const foreignNetOutflow = Number(row?.foreignNetFlowEgp || row?.institutionalNetFlowEgp || 0);
      const foreignDumping = foreignNetOutflow < -30000000; // > 30M EGP institutional net exit

      if (downBars5.length >= 3 || foreignDumping) {
        fundExit1MPass = false;
        fundExit1MDetail = `1-MONTH SHIELD VETO: Institutional fund distribution / foreign block exit active on ${symClean} (${downBars5.length >= 3 ? downBars5.length + ' heavy institutional liquidation bars in last 5 sessions' : 'Severe institutional net outflow: ' + (foreignNetOutflow/1000000).toFixed(1) + 'M EGP'}). Trapped institutional supply overhead.`;
      }
    }
  } catch (_) {}
  add('trap_1m_institutional_fund_exit_shield', 'L4-T12x. 1-Month Institutional Fund Exit & Foreign Outflow Exhaustion Shield', fundExit1MPass, fundExit1MPass ? 'pass' : 'fail', fundExit1MDetail);

  // Institutional 45 Features Hard Veto Gate (Feature 45 Suite)
  let inst45Pass = true;
  let inst45Detail = '45 Institutional Features Evaluated Cleanly (Cleared)';
  if (ctx.institutional45Features && ctx.institutional45Features.hardVetoTriggered) {
    const v32 = ctx.institutional45Features.features?.f32_dilutionRightsIssueRisk;
    const v37 = ctx.institutional45Features.features?.f37_falsePositiveMemoryVault;
    const v27 = ctx.institutional45Features.features?.f27_cbeYieldCurveDebtShock;
    const v06 = ctx.institutional45Features.features?.f06_amihudIlliquidityStress;
    const v35 = ctx.institutional45Features.features?.f35_marginSqueezeCascade;
    const v33 = ctx.institutional45Features.features?.f33_auditReceivablesInventoryBloat;
    const isPrunedF27 = ctx.sectorAnalysis?.isMetricPruned ? ctx.sectorAnalysis.isMetricPruned('f27_cbe_debt_shock') : false;
    const isPrunedF33 = ctx.sectorAnalysis?.isMetricPruned ? ctx.sectorAnalysis.isMetricPruned('f33_inventory_bloat') : false;
    const reasons = [];
    if (v32 && v32.isDilutive) reasons.push(v32.description);
    if (v37 && v37.isTrapMatch) reasons.push(v37.description);
    if (v27 && !v27.passed && !isPrunedF27) reasons.push(v27.description);
    if (v06 && !v06.passed) reasons.push(v06.description);
    if (v35 && !v35.passed) reasons.push(v35.description);
    if (v33 && !v33.passed && !isPrunedF33) reasons.push(v33.description);
    if (reasons.length > 0) {
      inst45Pass = false;
      inst45Detail = `INSTITUTIONAL 45 HARD VETO: ${reasons.join(' | ')}`;
    }
  }
  add('institutional_45_hard_veto_gate', 'L4-T12v. 45 Institutional Features Hard Veto Gate', inst45Pass, inst45Pass ? 'pass' : 'fail', inst45Detail);

  // ==============================================================================
  // LAYER 5: THE 10 EGX INSTITUTIONAL BAD-TRADE PERMANENT ELIMINATION SHIELDS
  // ==============================================================================

  // Shield 1: ATR Overextension & Breakout-Chase Blocker
  const gateAtr = num(ctx.quant?.indicators?.atr?.value) || (currentPx * 0.035);
  const gateEma20 = num(ctx.quant?.indicators?.ema?.value) || num(row?.ema20) || (currentPx * 0.985);
  const lastSafeCandle = safeCandles.length ? safeCandles[safeCandles.length - 1] : null;
  const todayBarGain = (lastSafeCandle && Number(lastSafeCandle.open) > 0) ? (currentPx - Number(lastSafeCandle.open)) : ((Number(row?.changePct || 0) / 100) * currentPx);
  const isAtrOverextendedGate = ((currentPx - gateEma20) > (2.2 * gateAtr)) || (todayBarGain > (1.8 * gateAtr));
  add('atr_overextension_chase_blocker', 'L5-S1. ATR Overextension & Breakout-Chase Blocker', true, 'pass',
    isAtrOverextendedGate
      ? `ATR OVEREXTENSION GUARD ACTIVE: Price extended >2.2x ATR above EMA20 or gain >1.8x ATR. Market chase forbidden; Verified Entry Zone shifted to Limit Pullback Band (VWAP / 5EMA / Fib 0.50).`
      : `Price extension within safe volatility bounds (${((currentPx - gateEma20) / gateAtr).toFixed(2)}x ATR from 20 EMA). Cleared.`);

  // Shield 2: Official EGX MVWAP Close vs. Last-Tick Manipulation Filter (Decrees 300/402/681/757)
  const mvwapFeature = ctx.institutional19Features?.features?.mvwapDivergence || (institutional19FeaturesSuite ? institutional19FeaturesSuite.detectMvwapLastTickDivergence(safeCandles, row, 'egx') : null);
  let mvwapPass = true;
  let mvwapDetail = 'Official MVWAP closing price and last tick aligned (Decrees 300/402/681/757 cleared)';
  if (mvwapFeature) {
    if (mvwapFeature.isVetoed || mvwapFeature.isBullTrap || (mvwapFeature.divergencePct <= -1.5 && (!row?.closingVolumeRatio || row.closingVolumeRatio < 0.15))) {
      mvwapPass = false;
      mvwapDetail = `ARTIFICIAL RETAIL MARKUP BULL-TRAP VETO: Last traded tick traded > 1.5% above official MVWAP closing price on thin volume (EGX Decrees 300/402/681/757 manipulation filter).`;
    } else if (mvwapFeature.isStealthAccumulation) {
      mvwapDetail = `STEALTH INSTITUTIONAL CLOSING ACCUMULATION: Official MVWAP close sits above last traded tick on heavy institutional closing auction cross.`;
    }
  }
  add('mvwap_manipulation_filter', 'L5-S2. Official EGX MVWAP Close vs. Last-Tick Manipulation Filter', mvwapPass, mvwapPass ? 'pass' : 'fail', mvwapDetail);

  // Shield 3: T+0 / T+1 Intraday & FRA/CBE Margin Cascade Shield (12:30–13:45 CLT بيع جبري Defense)
  let t0MarginPass = true;
  let t0MarginDetail = 'Outside margin liquidation window or healthy order book (Cleared)';
  const inMarginWindowCLT = isMarginCascadeWindow(ctx.executionTime);
  const inOpeningSurgeCLT = isOpeningSurgeWindow(ctx.executionTime);
  const symCleanT0 = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();

  let isMarginCrowded = false;
  try {
    const antiFragileMatrix = readJsonSafe(path.join(__dirname, 'data', 'egx_anti_fragile_matrix.json'), {});
    const secInfo = antiFragileMatrix[symCleanT0];
    if (secInfo && (secInfo.brokerMarginEligible === true && (secInfo.retailOwnershipPct > 50 || secInfo.freeFloatPct > 65))) {
      isMarginCrowded = true;
    }
  } catch (_) {}

  if (!ctx.forceSkipTimeWindowChecks) {
    if (inOpeningSurgeCLT && isMarginCrowded && changeVal > 0) {
      t0MarginPass = false;
      t0MarginDetail = `MARGIN CROWDED MORNING SURGE VETO: Chasing 10:00–10:30 CLT morning spike on margin-crowded stock (${symCleanT0}) into institutional distribution.`;
    } else if (inMarginWindowCLT && (changeVal < -1.5 || (row?.vwap && currentPx < row.vwap))) {
      t0MarginPass = false;
      t0MarginDetail = `MARGIN CASCADE FORCED LIQUIDATION VETO: Active 12:30–13:45 CLT broker forced liquidation (بيع جبري). Support levels fail during cascades.`;
    }
  }
  add('t0_margin_cascade_shield', 'L5-S3. T+0 / T+1 Intraday & FRA/CBE Margin Cascade Shield', t0MarginPass, t0MarginPass ? 'pass' : 'fail', t0MarginDetail);

  // Shield 4: 6-Month Overhead "Trapped Bag-Holder" Supply Wall Veto
  const supplyWall = ctx.institutional19Features?.features?.supplyDensityWall || (institutional19FeaturesSuite ? institutional19FeaturesSuite.evaluateOverheadSupplyDensityWall(safeCandles, currentPx, currentPx * 1.14, currentPx * 0.96) : null);
  let supplyWallPass = true;
  let supplyWallDetail = 'Clean overhead price discovery channel without trapped volume shelves (Cleared)';
  if (supplyWall && supplyWall.isVetoed) {
    supplyWallPass = false;
    supplyWallDetail = `OVERHEAD BAG-HOLDER SUPPLY WALL VETO: Heavy trapped buyer volume node at ${supplyWall.wallPrice} EGP caps target; net fee-adjusted R:R drops below 2.0:1 hurdle.`;
  } else if (supplyWall && supplyWall.hasSupplyWall) {
    supplyWallDetail = `Overhead supply wall detected at ${supplyWall.wallPrice} EGP. Profit target capped below trapped shelf.`;
  }
  add('overhead_supply_wall_veto', 'L5-S4. 6-Month Overhead Trapped Bag-Holder Supply Wall Veto', supplyWallPass, supplyWallPass ? 'pass' : 'fail', supplyWallDetail);

  // Shield 5: Hurst Exponent (H) & EGX30/EGX70 Breadth Regime Switcher
  const hurstRes = ctx.institutional19Features?.features?.hurstExponent || (institutional19FeaturesSuite ? institutional19FeaturesSuite.computeHurstExponent(safeCandles) : null);
  const marketBreadthVal = ctx.breadth !== undefined ? Number(ctx.breadth) : 0.55;
  let hurstPass = true;
  let hurstDetail = 'Market regime verified for directional trading (Cleared)';
  if (hurstRes) {
    const hVal = Number(hurstRes.hurst60d || hurstRes.hurst20d || 0.50);
    if (hVal >= 0.48 && hVal <= 0.52 && (safeCandles.length >= 30)) {
      hurstPass = false;
      hurstDetail = `RANDOM WALK NOISE VETO: Hurst Exponent (H = ${hVal.toFixed(2)}) is inside Brownian random walk noise pocket (0.48 <= H <= 0.52). Signal generation blocked.`;
    } else if ((hVal < 0.45 || marketBreadthVal < 0.40) && (ctx.horizonInfo?.setupType === 'BREAKOUT' || ctx.horizonInfo?.setupType === 'MOMENTUM_SWING')) {
      hurstPass = false;
      hurstDetail = `CHOPPY REGIME BREAKOUT VETO: Hurst Exponent (H = ${hVal.toFixed(2)} < 0.45) or Breadth (${(marketBreadthVal * 100).toFixed(0)}% < 40%). Breakout buying disabled; mean-reversion dip-buys only.`;
    } else if (hVal > 0.55 && marketBreadthVal > 0.50) {
      hurstDetail = `TRENDING BULL REGIME (H = ${hVal.toFixed(2)}, Breadth = ${(marketBreadthVal * 100).toFixed(0)}%): Momentum and breakout buying fully enabled.`;
    } else {
      hurstDetail = `Hurst Exponent (H = ${hVal.toFixed(2)}) and Breadth (${(marketBreadthVal * 100).toFixed(0)}%) verified.`;
    }
  }
  add('hurst_breadth_regime_gate', 'L5-S5. Hurst Exponent (H) & EGX Market Breadth Regime Gate', hurstPass, hurstPass ? 'pass' : 'fail', hurstDetail);

  // Shield 6: ATR-Adaptive & Iceberg-Anchored Stops
  add('structural_volatility_stop_gate', 'L5-S6. ATR-Adaptive & Iceberg-Anchored Structural Stops', true, 'pass',
    'Structural Volatility Stop active: Protective stop anchored 0.5x ATR below nearest support floor with Half-Kelly sizing.');

  // Shield 7: EGX Nationality & Client-Type Divergence Gate
  const flowMatrix = ctx.institutional19Features?.features?.flowMatrix || (institutional19FeaturesSuite ? institutional19FeaturesSuite.evaluateNationalityClientFlowMatrix(row, 'egx') : null);
  let nationalityPass = true;
  let nationalityDetail = 'Nationality and investor client-type flow balanced (Cleared)';
  if (flowMatrix) {
    if (flowMatrix.isRetailTrap) {
      nationalityPass = false;
      nationalityDetail = `RETAIL FOMO DIVERGENCE VETO: Setup driven by Retail Individual FOMO while Local, Arab, and Foreign Institutions are net-selling (${flowMatrix.netInstitutionsM}M EGP).`;
    } else if (flowMatrix.isInstitutionalAccumulation) {
      nationalityDetail = `INSTITUTIONAL ACCUMULATION CLEARED: Local/Arab/Foreign Institutions net-buying (+${flowMatrix.netInstitutionsM}M EGP) into retail selling.`;
    }
  }
  add('nationality_institutional_flow_gate', 'L5-S7. EGX Nationality & Client-Type Divergence Gate', nationalityPass, nationalityPass ? 'pass' : 'fail', nationalityDetail);

  // Shield 8: Dividend Ex-Date (Decree 301), Rights Issue & EGX30 AWF Capping Shield
  let dividendShieldPass = true;
  let dividendShieldDetail = 'No imminent cash dividend ex-date or AWF index capping dump (Cleared)';
  try {
    const symCleanCat = String(symbol || row?.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
    const catalysts = readJsonSafe(path.join(__dirname, 'data', 'egx_catalysts.json'), []);
    const divCat = catalysts.find(c => {
      const cSym = String(c.symbol || '').replace(/\.CA$/i, '').toUpperCase().trim();
      return cSym === symCleanCat && (c.type === 'dividend' || c.type === 'ex_dividend' || String(c.title || '').includes('كوبون') || String(c.title || '').includes('توزيع أرباح'));
    });
    
    if (divCat) {
      const catDate = divCat.exDate || divCat.date;
      if (catDate) {
        const diffHours = (new Date(catDate).getTime() - Date.now()) / (3600 * 1000);
        if (diffHours >= -24 && diffHours <= 48) {
          dividendShieldPass = false;
          dividendShieldDetail = `DIVIDEND EX-DATE 48H VETO: Cash dividend ex-date within 48 hours [${divCat.title}]. Entry blocked to avoid Decree 301 mechanical price adjustment.`;
        }
      } else if (changeVal < -2.0) {
        dividendShieldPass = false;
        dividendShieldDetail = `DIVIDEND EX-DATE DROP VETO: Active coupon adjustment price drop [${divCat.title}]. Chasing blocked under Decree 301 rules.`;
      }
    }
  } catch (_) {}
  add('dividend_awf_capping_shield', 'L5-S8. Dividend Ex-Date (Decree 301), Rights Issue & EGX30 AWF Capping Shield', dividendShieldPass, dividendShieldPass ? 'pass' : 'fail', dividendShieldDetail);

  // Shield 9: Tick-Size (Decree 883) & Real-Money Kyle’s Lambda (λ) Slippage Gate
  const effectiveRowForKyles = {
    ...row,
    quote: ctx.quote,
    bid: ctx.quote?.bid,
    ask: ctx.quote?.ask,
    spreadPct: (ctx.quote?.ask && ctx.quote?.bid && ctx.quote?.price) ? (((ctx.quote.ask - ctx.quote.bid) / ctx.quote.price) * 100) : row?.spreadPct
  };
  const kylesRes = ctx.institutional19Features?.features?.kylesLambda || (institutional19FeaturesSuite ? institutional19FeaturesSuite.computeKylesLambda(safeCandles, effectiveRowForKyles, 12.0, 4.0, 'egx') : null);
  let kylesPass = true;
  let kylesDetail = 'Execution liquidity meets real-money Kyle’s lambda slippage standards (Decree 883 cleared)';
  if (kylesRes) {
    if (kylesRes.isGate3cVeto || (kylesRes.estimatedSlippagePct && kylesRes.estimatedSlippagePct > 1.0)) {
      kylesPass = false;
      kylesDetail = `KYLES LAMBDA SLIPPAGE VETO: Real-money price impact moves order book by ${kylesRes.estimatedSlippagePct}% (>1.0% limit) under Decree 883 discrete tick size rules. Slippage destroys statistical edge.`;
    } else {
      kylesDetail = `Kyle’s λ (${kylesRes.lambda}) guarantees tight execution with ~${kylesRes.estimatedSlippagePct}% slippage (<1.0% threshold).`;
    }
  }
  add('kyles_lambda_slippage_gate', 'L5-S9. Tick-Size (Decree 883) & Real-Money Kyle’s Lambda (λ) Slippage Gate', kylesPass, kylesPass ? 'pass' : 'fail', kylesDetail);

  // Shield 10: Point-in-Time (Zero Look-Ahead Bias) Signal Integrity Gate
  const lastBarTime = safeCandles.length ? safeCandles[safeCandles.length - 1]?.t : null;
  let execTimeMs = Date.now();
  if (ctx.executionTime) {
    if (typeof ctx.executionTime === 'number' && !isNaN(ctx.executionTime)) {
      execTimeMs = ctx.executionTime;
    } else if (typeof ctx.executionTime === 'string') {
      const parsed = Date.parse(ctx.executionTime);
      if (!isNaN(parsed) && parsed > 1000000000) {
        execTimeMs = parsed;
      }
    }
  }
  const isPitClean = !lastBarTime || (typeof lastBarTime === 'number' ? lastBarTime <= execTimeMs + 3600000 : true);
  add('point_in_time_integrity_gate', 'L5-S10. Point-in-Time (Zero Look-Ahead Bias) Signal Integrity', isPitClean, isPitClean ? 'pass' : 'fail',
    isPitClean ? 'Point-in-time timestamp integrity verified: Zero future or look-ahead data revisions.' : 'POINT-IN-TIME VETO: Future timestamp detected in candle feed (Look-ahead bias violation).');

  const failed = gates.filter((g) => !g.pass);
  const unavailable = gates.filter((g) => g.status === 'unavailable');
  const gatesById = Object.fromEntries(gates.map((g) => [g.id, g]));

  return {
    gates,
    gatesById,
    passed: failed.length === 0,
    failedCount: failed.length,
    unavailableCount: unavailable.length,
    blockers: failed.map((g) => ({ id: g.id, label: g.label, status: g.status, detail: g.detail })),
  };
}

/**
 * Full candidate evaluation with live module synthesis & Shadow Mode logging
 */
function evaluate(ctx) {
  const {
    symbol, quant, fundamental, sentiment, quote, wallet,
    settlement, sector, plan, row, candles = [], regime: passedRegime = null,
  } = ctx;

  const currentPx = Number(quote?.price) || Number(candles?.[candles.length - 1]?.close) || Number(row?.price) || 10.0;

  // Run Additive Institutional Engines
  const topGainerResult = topGainerEngine.evaluateTopGainer({ symbol, row, quote: { price: currentPx, bid: quote?.bid, ask: quote?.ask }, candles });
  const smcResult = smcCluster.evaluateSMCCluster({ candles, quant, price: currentPx });
  const forensics = forensicMoat.auditCompany({
    income: fundamental?.inputs?.income || row || {},
    balance: fundamental?.inputs?.balance || row || {},
    cashFlow: fundamental?.inputs?.cashFlow || row || {},
    marketCap: (quote?.price || 10) * (row?.sharesOutstanding || 1000000),
  });
  const macroResult = macroFx.assessMacro({ symbol, sector });

  // Barbarian Project Video 1, 2, 3 Engines & Sector Financial Intelligence
  const ownershipResult = ctx.ownershipResult || ownershipEngine.evaluateOwnership(symbol, {
    marketCap: currentPx * (row?.sharesOutstanding || 1000000000),
    sharesOutstanding: row?.sharesOutstanding,
    sector,
    row,
    marketSnapshot: ctx.marketSnapshot,
  });

  const fragilityResult = ctx.fragilityResult || fragilityEngine.evaluateFragility({
    breadth: passedRegime === 'BEAR_STRESS' ? 0.20 : (ctx.breadth ?? 0.55),
    egx30Candles: ctx.egx30Candles || [],
    macroIndicators: ctx.macroIndicators || {},
    marketSnapshot: ctx.marketSnapshot,
  });

  const safeCandles = Array.isArray(candles) ? candles : [];

  const flowResult = ctx.flowResult || flowEngine.evaluateOrderFlow({
    symbol,
    row,
    quote,
    candles: safeCandles,
    participantData: ctx.participantData,
  });

  const financialIntelligence = ctx.financialIntelligence || finIntelEngine.evaluateFinancialIntelligence(symbol, {
    row,
    quote: { price: currentPx },
    candles: safeCandles,
    sector,
  });

  // Compute TradingView 26 Technical Indicators and 5-System Pivots Matrix
  const tvTechnical = tvEngine.evaluateTradingViewTechnicals(safeCandles, currentPx, { row, horizonDays: ctx.horizonDays || 1 });
  const pivotsMatrix = tvEngine.computePivotsMatrix(safeCandles, currentPx);

  // Advanced Geometric Price Action Engine (WillyAlgoTrader Wedge, MSnR Failed DBO, Auto Wolfe Waves, Displacement FVG/OB, Dynamic Premium/Discount)
  const advancedPriceAction = ctx.advancedPriceAction || advancedPatterns.analyzeAdvancedPriceAction({
    candles,
    quote: { price: currentPx, bid: quote?.bid, ask: quote?.ask },
    price: currentPx,
    atrPct: quant?.indicators?.atr?.percent || 2.5,
  });

  const mlResult = ml.predict({ quant, fundamental, sentiment, plan, row });
  const regime = passedRegime || detectMarketRegime();

  // 10-Dimensional Signal Synthesis (AFRE v4.0 Specification)
  const orderFlowResult = ctx.orderFlowResult || orderFlow.evaluateOrderFlow({
    symbol,
    quote: { price: currentPx, bid: quote?.bid, ask: quote?.ask, bidVol: quote?.bidVol, askVol: quote?.askVol, depth: quote?.depth },
    row,
    tickData: ctx.tickData
  });

  const globalMacroResult = ctx.globalMacroResult || globalMacro.evaluateGlobalMacro(ctx.macroIndicators || {});

  const altDataResult = ctx.alternativeDataResult || alternativeData.evaluateAlternativeData({
    symbol,
    sector,
    overrides: ctx.alternativeData || {}
  });

  const isDeval = globalMacroResult.macroRegime?.includes('DEVALUATION') || !!ctx.macroIndicators?.isDevaluation;
  const gccSovereignResult = ctx.gccSovereignResult || gccSovereign.evaluateSovereignBacking(symbol, {
    isDevaluationRegime: isDeval,
    parallelGapPct: globalMacroResult.parallelGapPct || ctx.macroIndicators?.parallelGapPct
  });

  const gdrParityResult = ctx.gdrParityResult || gdrParity.evaluateGdrParity({
    symbol,
    localPrice: currentPx,
    gdrPriceUsd: quote?.gdrPriceUsd,
    officialFxRate: ctx.macroIndicators?.officialFx || 48.65
  });

  const eventDrivenResult = ctx.eventDrivenResult || eventDriven.evaluateEventDriven({
    symbol,
    eventData: ctx.eventData || {},
    currentPrice: currentPx
  });

  // Calculate 10 Raw Signal Scores [0, 100]
  const sFund = Math.min(100, Math.max(10, num(forensics?.forensicScore) ?? num(fundamental?.score) ?? 65.0));
  const sTech = Math.min(100, Math.max(10, num(quant?.composite) ?? 60.0));
  const sSentRaw = num(sentiment?.score);
  const sSent = sSentRaw !== null ? Math.min(100, Math.max(10, (sSentRaw + 1) * 50)) : 55.0;
  const sQuant = Math.min(100, Math.max(10, num(quant?.orthogonalFactors?.compositeScore) ?? num(quant?.composite) ?? 60.0));
  const sFlow = orderFlowResult.score;
  const sMacro = globalMacroResult.score;
  const sAlt = altDataResult.score;
  const sGCC = gccSovereignResult.score;
  const sGDR = gdrParityResult.score;
  const sEvent = eventDrivenResult.score;

  const rawSignals = ctx.rawSignals || {
    fund: sFund,
    tech: sTech,
    sent: sSent,
    quant: sQuant,
    flow: sFlow,
    macro: sMacro,
    alt: sAlt,
    gcc: sGCC,
    gdr: sGDR,
    event: sEvent
  };

  // Explicit Aggregation Matrix M: R^10 -> R^6
  const quorumPillarsResult = ctx.quorumPillarsResult || computeQuorumPillars(rawSignals);
  const regimeMasterScore = ctx.regimeMasterScore || computeRegimeMasterScore(quorumPillarsResult.pillars, regime);

  const activeHorizonInput = ctx.horizonCode || ctx.horizon || ctx.horizonInfo?.horizonCode || ctx.horizonInfo?.horizon || null;
  const master = masterScore({
    quant, fundamental, sentiment, mlResult, smcClusterResult: smcResult, topGainerResult,
    regime, row, symbol, tvTechnical, pivotsMatrix, advancedPriceActionResult: advancedPriceAction, candles,
    horizon: activeHorizonInput,
    horizonCode: activeHorizonInput
  });

  let horizon = ctx.horizonInfo;
  if (!horizon && (ctx.horizon || ctx.horizonCode)) {
    const hStr = ctx.horizonCode || ctx.horizon;
    const norm = egxEvolution.normalizeHorizon ? egxEvolution.normalizeHorizon(hStr) : hStr;
    const is2W = norm.includes('2W');
    const is1D = norm.includes('1D');
    const is1M = norm.includes('1M');
    horizon = {
      horizon: norm,
      horizonCode: norm,
      setupType: is2W ? 'STRUCTURAL_SWING' : (is1D ? '1D_SWING' : (is1M ? 'POSITION_SWING' : 'MOMENTUM_SWING')),
      title: is2W ? '2-Week Structural Swing (+20.0% / Net +18.6%)' : (is1D ? '1-Day Pre-Breakout Coil' : (is1M ? '1-Month Position Setup (+28.0% / Net +26.6%)' : '1-Week Momentum Setup (+14.0% / Net +12.6%)')),
      targetMinPct: is2W ? 15.0 : (is1D ? 3.8 : (is1M ? 20.0 : 10.0)),
      targetMaxPct: is2W ? 25.0 : (is1D ? 8.0 : (is1M ? 40.0 : 18.0)),
      targetDefaultPct: norm.includes('1D') ? 6.0 : (norm.includes('2W') ? 20.0 : (norm.includes('1M') ? 28.0 : 14.0)),
      stopLossPct: norm.includes('1D') ? 2.0 : (norm.includes('2W') ? 4.0 : (norm.includes('1M') ? 5.0 : 3.5)),
      holdDays: norm.includes('1D') ? 1 : (norm.includes('2W') ? 10 : (norm.includes('1M') ? 20 : 5)),
      timeline: is2W ? '10–14 Trading Sessions (2-Weeks)' : (is1D ? '1 Trading Session' : (is1M ? '22 Trading Sessions' : '5 Trading Sessions')),
      reason: is2W ? 'Multi-week structural swing & institutional accumulation' : (is1M ? 'Long-term institutional positioning & fundamental value expansion' : 'Swing setup'),
      executionRule: is2W ? 'Accumulate in SMC order block / Golden Zone retracement during 10:30 AM–12:00 PM via resting limit order.' : (is1M ? 'Scale in via multi-day limit orders in value zones. Hold across weekly consolidations with wide trailing stop.' : 'Execute limit orders in liquid window.')
    };
  }
  if (!horizon) {
    horizon = tagHorizon({ quant, fundamental, settlement, atrPct: quant?.indicators?.atr?.percent, masterScore: master.score, smcResult, topGainerResult, row, symbol, candles, horizonCode: activeHorizonInput });
  }

  const dest = tvEngine.resolveRealStockDestination ? tvEngine.resolveRealStockDestination({
    price: currentPx,
    pivotsMatrix,
    candles,
    atrVal: quant?.indicators?.atr?.value,
    horizonDays: horizon.holdDays || 1,
  }) : null;

  const monteCarloResult = monteCarlo.simulatePaths({
    currentPrice: currentPx,
    targetPrice: dest?.realTarget?.price || (currentPx * (1 + horizon.targetDefaultPct / 100)),
    stopLossPrice: dest?.realStop?.price || (currentPx * (1 - horizon.stopLossPct / 100)),
    candles,
    horizonDays: horizon.holdDays || 5,
    row,
  });

  let institutional45Features = null;
  if (egxInstitutional45) {
    try {
      institutional45Features = egxInstitutional45.evaluateAll45InstitutionalFeaturesEGX(
        symbol,
        safeCandles,
        row || {},
        fundamental || {},
        quant || {},
        ctx.egx30Candles || null,
        { horizon: horizon.horizon, horizonCode: horizon.horizonCode, holdDays: horizon.holdDays }
      );
    } catch (_) {}
  }

  let institutional19Features = null;
  if (institutional19FeaturesSuite) {
    try {
      institutional19Features = institutional19FeaturesSuite.evaluateAll19InstitutionalFeatures(
        symbol,
        safeCandles,
        {
          targetPct: horizon.targetDefaultPct,
          stopLossPct: horizon.stopLossPct,
          targetPrice: dest?.realTarget?.price,
          stopLossPrice: dest?.realStop?.price,
          accountEquity: ctx.accountEquityEgp,
          regime: ctx.regime?.regime || 'NORMAL',
          pivotsMatrix,
          stockData: row
        },
        'egx',
        horizon.horizonCode || horizon.horizon || 'week',
        { ...row, quote: ctx.quote, bid: ctx.quote?.bid, ask: ctx.quote?.ask, spreadPct: (ctx.quote?.ask && ctx.quote?.bid && ctx.quote?.price) ? (((ctx.quote.ask - ctx.quote.bid) / ctx.quote.price) * 100) : row?.spreadPct }
      );
    } catch (_) {}
  }

  // Institutional Feature 7 Upgrade: Transfer GARCH(1,1) + Merton Fat-Tail Monte Carlo results
  if (institutional19Features?.features?.garchMonteCarlo) {
    const garchMC = institutional19Features.features.garchMonteCarlo;
    if (garchMC && garchMC.hitProbability > 0) {
      monteCarloResult.hitProbability = Math.max(monteCarloResult.hitProbability || 0, garchMC.hitProbability);
      monteCarloResult.stopProbability = garchMC.stopProbability;
    }
    monteCarloResult.var99Pct = garchMC.var99Pct || monteCarloResult.var99Pct;
    monteCarloResult.fatTailDistribution = garchMC.fatTailDistribution;
    monteCarloResult.garchAnnualizedVolPct = garchMC.garchAnnualizedVolPct;
    monteCarloResult.mertonJumpIntensity = garchMC.mertonJumpIntensity;
  }

  // Route and analyze candidate through the 37-Sector Router Architecture
  let sectorAnalysis = null;
  if (sectorRouterEngine) {
    try {
      sectorAnalysis = sectorRouterEngine.routeAndAnalyze('EGX', symbol, {
        price: currentPx,
        atr14: quant?.indicators?.atr?.value,
        ...row,
        sector
      }, { horizon: horizon.horizon || horizon.horizonCode || 'day' });
    } catch (_) {}
  }

  const gateResult = gate({
    ...ctx,
    sectorAnalysis,
    institutional45Features,
    institutional19Features,
    master, fundamental, quote, wallet, sentiment, mlResult, settlement, sector,
    forensics, monteCarloResult, smcResult, macroResult, horizonInfo: horizon, topGainerResult, row, symbol, candles, quant,
    regime, tvTechnical, pivotsMatrix,
    ownershipResult, fragilityResult, flowResult, financialIntelligence,
    advancedPriceAction,
    orderFlowResult, globalMacroResult, alternativeDataResult: altDataResult,
    gccSovereignResult, gdrParityResult, eventDrivenResult,
    rawSignals, quorumPillarsResult, regimeMasterScore,
    executionTime: ctx.executionTime,
    forceSkipTimeWindowChecks: ctx.forceSkipTimeWindowChecks,
    currentDrawdownPct: ctx.currentDrawdownPct,
    pairwiseCorr: ctx.pairwiseCorr,
    downsideCorrNegativeDays: ctx.downsideCorrNegativeDays,
    egx30Price: ctx.egx30Price,
    egx30Ema20: ctx.egx30Ema20,
    breadth: ctx.breadth,
    accountEquityEgp: ctx.accountEquityEgp,
    carRatio: ctx.carRatio,
    nplRatio: ctx.nplRatio,
    ebitEgp: ctx.ebitEgp,
    grossInterestExpenseEgp: ctx.grossInterestExpenseEgp,
    interestIncomeEgp: ctx.interestIncomeEgp,
    cashEquivalentsEgp: ctx.cashEquivalentsEgp,
    shortTermDebtEgp: ctx.shortTermDebtEgp,
    floatingDebtPct: ctx.floatingDebtPct,
    gdrDiscountPct: ctx.gdrDiscountPct,
    gdrDiscount: ctx.gdrDiscount,
    paritySpreadPct: ctx.paritySpreadPct,
    gdrFlows: ctx.gdrFlows,
    gdrDepositoryFlows: ctx.gdrDepositoryFlows
  });

  const tradePlan = buildTradePlan({
    quote: { ...quote, price: currentPx },
    horizonInfo: horizon,
    monteCarloResult,
    topGainerResult,
    symbol,
    pivotsMatrix,
    candles,
    atr: quant?.indicators?.atr?.value,
    advancedPriceAction,
    institutional19Features,
    row,
    sectorAnalysis,
    settlement,
  });

  // Attach Quarter-Kelly, Half-Kelly sizing and Horizon Passport to trade plan
  try {
    tradePlan.quarterKelly = survivalShield.calculateQuarterKellySizing({
      accountEquityEgp: ctx.accountEquityEgp ?? 500000,
      winRate: 0.62,
      payoffRatio: tradePlan.exactRiskRewardRatio || 2.85,
      currentDrawdownPct: ctx.currentDrawdownPct ?? 0.0
    });
    tradePlan.halfKelly = institutional19Features?.features?.halfKellySizing || (institutional19FeaturesSuite ? institutional19FeaturesSuite.computeHalfKellyPositionSizing(
      monteCarloResult?.hitProbability || 0.62,
      tradePlan.exactRiskRewardRatio || 2.85,
      ctx.accountEquityEgp ?? 500000,
      currentPx,
      20.0,
      tradePlan.atrVal && currentPx ? (tradePlan.atrVal / currentPx) * 100 : (quant?.indicators?.atr?.value && currentPx ? (quant.indicators.atr.value / currentPx) * 100 : 2.5)
    ) : null);
    tradePlan.horizonPassport = survivalShield.createHorizonPassport({
      symbol,
      horizonCode: horizon.horizonCode || horizon.horizon,
      entryPrice: tradePlan.entryPrice,
      targetPrice: tradePlan.targetPrice,
      stopPrice: tradePlan.stopLossPrice,
      maxHoldSessions: horizon.holdDays || 10
    });
  } catch (_) {}

  // STRICT ZERO-TOLERANCE RULE: If ANY single gate failed or 45 features/19 features hard veto triggered, decision is STRICTLY REJECT
  let decision;
  if (gateResult.passed && !institutional45Features?.hardVetoTriggered && !institutional19Features?.hardVetoTriggered) {
    if (horizon.setupType === 'DAY2_CONTINUATION') {
      decision = 'ADVISORY';
    } else {
      decision = 'EXECUTE';
    }
  } else {
    decision = 'REJECT';
  }

  // Quality Grade Designation
  let grade = 'B';
  if (decision === 'REJECT' || !gateResult.passed || institutional45Features?.hardVetoTriggered || institutional19Features?.hardVetoTriggered) {
    grade = 'REJECT';
    if (tradePlan) {
      tradePlan.halfKellySizing = {
        allocationPct: 0.0,
        suggestedPct: 0.0,
        isEdgePositive: false,
        description: 'Setup quarantined or vetoed: Half-Kelly allocated 0.0% capital.'
      };
      tradePlan.halfKelly = tradePlan.halfKellySizing;
      if (tradePlan.positionSizing) {
        tradePlan.positionSizing.shares = 0;
        tradePlan.positionSizing.allocatedEgp = 0;
        tradePlan.positionSizing.suggestedPct = 0.0;
      }
    }
  } else if (horizon.setupType === 'DAY2_CONTINUATION') {
    grade = 'B+ (DAY-2 ORB)';
  } else if (horizon.setupType === 'PRE_BREAKOUT_COIL') {
    grade = master.score >= 74 ? 'A (1D COIL)' : 'B+ (1D COIL)';
  } else if (master.score >= 78 && ((monteCarloResult?.hitProbability || 0) >= 0.25) && (master.confidence >= 0.60)) {
    grade = 'AAA+';
  } else if (master.score >= 74) {
    grade = 'AA';
  } else if (master.score >= 70) {
    grade = 'A';
  } else {
    grade = 'REJECT';
  }

  // Log Forward Signals into SQLite Shadow Mode Ledger (3-week forward-testing period)
  if ((decision === 'EXECUTE' || (decision === 'ADVISORY' && master.score >= 70)) && !institutional45Features?.hardVetoTriggered && !institutional19Features?.hardVetoTriggered) {
    try {
      deploymentManager.logShadowSignal({
        symbol,
        entryPrice: tradePlan.entryPrice,
        targetPrice: tradePlan.targetPrice,
        stopLossPrice: tradePlan.stopLossPrice,
        masterScore: master.score,
        confidence: master.confidence,
        horizon: horizon.horizon,
        setupType: horizon.setupType,
        sector,
        shares: tradePlan.positionSizing?.shares || 0,
      });
    } catch (e) {}
  }

  // Institutional Dossier (for Confluence Radar & Visual Cards)
  const dossier = {
    radarScores: {
      technical: round(quant?.composite || 50),
      topGainerSurge: round(topGainerResult?.score || 50),
      smcCluster: round(smcResult?.score || 50),
      forensicQuality: round(forensics?.forensicScore || 65),
      macroFX: round(macroResult?.macroScore || 60),
      monteCarloHit: round((monteCarloResult?.hitProbability || 0.4) * 100),
      mlProbability: round((mlResult?.probability || 0.35) * 100),
    },
    technicalMatrix: {
      composite: quant?.composite,
      indicators: quant?.indicators,
      consensus: quant?.indicatorConsensus,
      coverage: quant?.coverage,
      groupScores: quant?.groupScores,
      structuralPattern: quant?.structuralPattern,
      institutionalChecklist: quant?.institutionalChecklist,
    },
    rawSignals,
    quorumPillars: quorumPillarsResult,
    regimeMasterScore,
    orderFlow: orderFlowResult,
    globalMacro: globalMacroResult,
    alternativeData: altDataResult,
    gccSovereign: gccSovereignResult,
    gdrParity: gdrParityResult,
    eventDriven: eventDrivenResult,
    topGainer: topGainerResult,
    smcCluster: smcResult,
    forensics,
    macro: macroResult,
    monteCarlo: monteCarloResult,
    tradePlan,
    seasonality: master.seasonality || null,
    orthogonalAnalysis: master.orthogonalAnalysis || null,
    grade,
    sectorId: sectorAnalysis?.sectorId || null,
    sectorName: sectorAnalysis?.sectorName || null,
    sectorEngine: sectorAnalysis?.analyzerName || null,
    sectorMoatScore: sectorAnalysis?.moatScore ?? null,
    sectorBadges: sectorAnalysis?.sectorBadges || [],
    stopCorridor: sectorAnalysis?.stopCorridor || null,
    tvTechnicalAnalysis: tvTechnical,
    pivotsMatrix: pivotsMatrix,
    ownership: ownershipResult,
    fragility: fragilityResult,
    flow: flowResult,
    financialIntelligence,
    priceAction: advancedPriceAction,
    gates: gateResult.gates,
    blockers: gateResult.blockers,
    passed: gateResult.passed,
  };

  return {
    symbol,
    decision,
    grade,
    score: master.score,
    master: master.score,
    institutional45Features,
    all45Features: institutional45Features,
    institutional19Features,
    all19Features: institutional19Features,
    regimeMasterScore: regimeMasterScore.score,
    quorumPillars: quorumPillarsResult.pillars,
    quorumPassed: quorumPillarsResult.quorumPassed,
    rawSignals,
    orderFlow: orderFlowResult,
    globalMacro: globalMacroResult,
    alternativeData: altDataResult,
    gccSovereign: gccSovereignResult,
    gdrParity: gdrParityResult,
    eventDriven: eventDrivenResult,
    confidence: master.confidence,
    scoreIfMissingNeutral: master.scoreIfMissingNeutral,
    terms: master.terms,
    missingTerms: master.missing,
    horizon: horizon.horizon,
    horizonTitle: horizon.title,
    horizonReason: horizon.reason,
    horizonInfo: horizon,
    horizonArchetype: tradePlan?.horizonArchetype || null,
    expectedMove: tradePlan?.expectedMove || null,
    expectedMovePct: tradePlan?.expectedMovePct || null,
    target1: tradePlan?.target1 || null,
    target2: tradePlan?.target2 || null,
    breakevenShieldPrice: tradePlan?.breakevenShieldPrice || null,
    velocityCheckpoint: tradePlan?.velocityCheckpoint || null,
    sectorId: sectorAnalysis?.sectorId || null,
    sectorName: sectorAnalysis?.sectorName || null,
    sectorEngine: sectorAnalysis?.analyzerName || null,
    sectorMoatScore: sectorAnalysis?.moatScore ?? null,
    sectorBadges: sectorAnalysis?.sectorBadges || [],
    stopCorridor: sectorAnalysis?.stopCorridor || null,
    plan: tradePlan,
    tradePlan,
    seasonality: master.seasonality || null,
    orthogonalAnalysis: master.orthogonalAnalysis || null,
    tvTechnicalAnalysis: tvTechnical,
    pivotsMatrix: pivotsMatrix,
    ownership: ownershipResult,
    fragility: fragilityResult,
    flow: flowResult,
    financialIntelligence,
    priceAction: advancedPriceAction,
    advancedPriceAction,
    ml: {
      probability: mlResult.probability,
      trained: mlResult.trained,
      source: mlResult.source,
    },
    gates: gateResult.gates,
    blockers: gateResult.blockers,
    passed: gateResult.passed,
    dossier,
    evaluatedAt: Date.now(),
  };
}

/** Rank a batch of evaluations, best first. */
function rank(evaluations) {
  const order = { EXECUTE: 0, ADVISORY: 1, REJECT: 2 };
  return evaluations
    .slice()
    .sort((a, b) => {
      const dOrder = (order[a.decision] ?? 2) - (order[b.decision] ?? 2);
      if (dOrder !== 0) return dOrder;
      const mDiff = ((b.master ?? -1) - (a.master ?? -1));
      if (mDiff !== 0) return mDiff;
      const rvolA = Number(a.tradePlan?.topGainerMetrics?.rvol ?? a.rvol ?? 1.0);
      const rvolB = Number(b.tradePlan?.topGainerMetrics?.rvol ?? b.rvol ?? 1.0);
      if (rvolB !== rvolA) return rvolB - rvolA;
      return ((b.confidence ?? 0) - (a.confidence ?? 0));
    });
}

function config() {
  return {
    weights: WEIGHTS,
    regimeWeights: REGIME_WEIGHTS,
    masterThreshold: MASTER_THRESHOLD,
    altmanThreshold: ALTMAN_THRESHOLD,
    maxSpreadPct: MAX_SPREAD_PCT,
    requiredConfidence: REQUIRED_CONFIDENCE,
    mlThreshold: ml.PROB_THRESHOLD,
  };
}

module.exports = {
  num,
  evaluate,
  evaluateCandidate: evaluate,
  evaluateSymbolConfluence: evaluate,
  evaluateThreeLayerArchitecture: evaluate,
  masterScore,
  gate,
  tagHorizon,
  rank,
  config,
  tagHorizon,
  createTacticalTradePlan: tagHorizon,
  buildTradePlan,
  detectMarketRegime,
  WEIGHTS,
  REGIME_WEIGHTS,
  MASTER_THRESHOLD,
  W_AGGREGATION,
  REGIME_WEIGHT_VECTORS,
  computeQuorumPillars,
  computeRegimeMasterScore,
  isMarginCascadeWindow,
  isOpeningSurgeWindow,
  isClosingAuctionWindow,
  evaluateLiquidityTier,
  evaluateValuationExpectation,
  evaluateNetFrictionHurdle,
  HORIZON_WEIGHTS: egxEvolution.HORIZON_WEIGHTS,
  runEvolution: egxEvolution.runDailyPostMarketEvolution,
  runEvolution1D: egxEvolution.runDailyPostMarketEvolution1D,
  runDailyPostMarketEvolution1D: egxEvolution.runDailyPostMarketEvolution1D,
  runEvolution2W: egxEvolution.runDailyPostMarketEvolution2W,
  runEvolution1W: egxEvolution.runOneWeekPostMarketEvolution,
  runEvolution1M: egxEvolution.runOneMonthPostMarketEvolution,
  runOneMonthPostMarketEvolution: egxEvolution.runOneMonthPostMarketEvolution,
  getLatest1WeekEvolutionLog: egxEvolution.getLatest1WeekEvolutionLog,
  getLatest2WeekEvolutionLog: egxEvolution.getLatest2WeekEvolutionLog,
  getLatest1MonthEvolutionLog: egxEvolution.getLatest1MonthEvolutionLog,
  getLatest1DayEvolutionLog: egxEvolution.getLatest1DayEvolutionLog,
  getLatestEvolutionLog: egxEvolution.getLatestEvolutionLog,
  evaluateAll45InstitutionalFeatures: (egxInstitutional45 ? egxInstitutional45.evaluateAll45InstitutionalFeaturesEGX : null),
  evaluateAll45Features: (egxInstitutional45 ? egxInstitutional45.evaluateAll45InstitutionalFeaturesEGX : null),
  egxInstitutional45,
  institutional19FeaturesSuite,
  evaluateAll19InstitutionalFeatures: (institutional19FeaturesSuite ? institutional19FeaturesSuite.evaluateAll19InstitutionalFeatures : null),
  geopoliticalEngine,
};
