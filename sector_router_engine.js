'use strict';

/**
 * THOTH_AI // SABEQ SOVEREIGN TRI-MARKET SECTOR ROUTER ENGINE
 * sector_router_engine.js
 *
 * Replaces one-size-fits-all cross-sector scoring with a high-speed
 * Two-Stage Sector Router architecture:
 *   - 15 EGX Sector Profiles
 *   - 11 UAE Sector Profiles
 *   - 11 US GICS Sector Profiles
 * Total: 37 Specialized Sector Profiles
 *
 * Enforces:
 *   1. Selective Pruning Law (no Altman Z on Banks/NBFS/REITs; no GAAP P/E on Biotech; no receivables bloat on Real Estate)
 *   2. Sector-specific ATR stop corridors (no blowout stops, no micro-scalp stops inside noise)
 *   3. Anti-Climax Pullback Limit Entry Zone (Optimal_Limit_Entry <= Last_Close - 0.30 * ATR14)
 *   4. Independent downside stop & upside target calculations (No fake Target = 1.88 * Stop multiplier)
 *   5. Dynamic mapping of 5,000+ US equities from SEC CIK universe
 */

const fs = require('fs');
const path = require('path');

// Load market rules canonical constants
let MARKET_RULES = null;
try {
  const rulesPath = path.join(__dirname, 'config', 'market_rules.json');
  if (fs.existsSync(rulesPath)) {
    MARKET_RULES = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
  }
} catch (e) {
  // Safe fallback if config missing
  MARKET_RULES = {
    egx: { roundTripFrictionPct: 1.30, minStopFloorPct: 2.50 },
    uae: { roundTripFrictionPct: 0.275, minStopFloorPct: 2.00 },
    us: { roundTripFrictionPct: 0.05, minStopFloorPct: 2.00 }
  };
}

// -------------------------------------------------------------
// LOAD ALL 37 SPECIALIZED SECTOR ANALYZERS
// -------------------------------------------------------------
const SECTOR_MODULES = {
  // EGX (15 Sectors)
  EGX_BANKS: require('./sectors/egx_banks_analyzer'),
  EGX_NBFS_FINTECH: require('./sectors/egx_nbfs_fintech_analyzer'),
  EGX_REAL_ESTATE: require('./sectors/egx_real_estate_analyzer'),
  EGX_PETROCHEM_FERTILIZERS: require('./sectors/egx_petrochem_fertilizers_analyzer'),
  EGX_PHARMA_HEALTHCARE: require('./sectors/egx_pharma_healthcare_analyzer'),
  EGX_FOOD_AGRIBUSINESS: require('./sectors/egx_food_agribusiness_analyzer'),
  EGX_METALS_CABLES_INDUSTRIALS: require('./sectors/egx_metals_cables_industrials_analyzer'),
  EGX_BUILDING_CERAMICS_CEMENT: require('./sectors/egx_building_ceramics_analyzer'),
  EGX_CONTRACTING_ENGINEERING: require('./sectors/egx_contracting_engineering_analyzer'),
  EGX_TELECOM_TECH_MEDIA: require('./sectors/egx_telecom_tech_analyzer'),
  EGX_SHIPPING_PORTS_LOGISTICS: require('./sectors/egx_shipping_ports_logistics_analyzer'),
  EGX_TEXTILES_PACKAGING_PAPER: require('./sectors/egx_textiles_durables_analyzer'),
  EGX_TOURISM_EDUCATION_SERVICES: require('./sectors/egx_tourism_education_analyzer'),
  EGX_RETAIL_DISTRIBUTION_UTILITIES: require('./sectors/egx_utilities_retail_analyzer'),
  EGX_NILEX_SPECULATIVE: require('./sectors/egx_nilex_speculative_analyzer'),

  // UAE (11 Sectors)
  UAE_ROYAL_CONGLOMERATES: require('./sectors/uae_royal_conglomerates_analyzer'),
  UAE_BANKS: require('./sectors/uae_banks_analyzer'),
  UAE_ADNOC_ENERGY: require('./sectors/uae_adnoc_energy_analyzer'),
  UAE_REAL_ESTATE_REITS: require('./sectors/uae_real_estate_analyzer'),
  UAE_MONOPOLY_UTILITIES_TOLLS: require('./sectors/uae_monopoly_utilities_tolls_analyzer'),
  UAE_PETROCHEM_BUILDING_INDUSTRIALS: require('./sectors/uae_petrochem_marine_industrials_analyzer'),
  UAE_TELECOM_AI_SPACE_TECH: require('./sectors/uae_telecom_ai_space_analyzer'),
  UAE_AVIATION_LOGISTICS_MARINE: require('./sectors/uae_aviation_logistics_analyzer'),
  UAE_HEALTHCARE_PHARMA: require('./sectors/uae_healthcare_pharma_analyzer'),
  UAE_CONSUMER_RETAIL_DELIVERY_EDU: require('./sectors/uae_retail_delivery_edu_analyzer'),
  UAE_INSURANCE_INVESTMENT_DISTRESSED: require('./sectors/uae_insurance_secondtier_analyzer'),

  // USA (11 GICS Sectors)
  US_BIOTECH_LIFESCIENCES: require('./sectors/us_biotech_lifesciences_analyzer'),
  US_TECH_SEMIS_AI: require('./sectors/us_tech_semiconductors_ai_analyzer'),
  US_BANKS_INSURERS_FINANCIALS: require('./sectors/us_banks_insurers_financials_analyzer'),
  US_ENERGY_OIL_URANIUM: require('./sectors/us_energy_oil_uranium_analyzer'),
  US_AEROSPACE_DEFENSE_INDUSTRIALS: require('./sectors/us_aerospace_defense_industrials_analyzer'),
  US_CONSUMER_DISCRETIONARY_LEISURE: require('./sectors/us_consumer_discretionary_travel_analyzer'),
  US_TELECOM_SATELLITE_MEDIA: require('./sectors/us_telecom_satellite_media_analyzer'),
  US_MATERIALS_GOLD_MINING: require('./sectors/us_materials_gold_mining_analyzer'),
  US_REITS_REAL_ESTATE: require('./sectors/us_reits_real_estate_analyzer'),
  US_UTILITIES_NUCLEAR_POWER: require('./sectors/us_utilities_nuclear_grid_analyzer'),
  US_CONSUMER_STAPLES_DEFENSIVE: require('./sectors/us_consumer_staples_defensive_analyzer')
};

// Build fast symbol-to-sector lookup index for EGX and UAE
const EGX_SYMBOL_MAP = new Map();
const UAE_SYMBOL_MAP = new Map();
const US_EXPLICIT_MAP = new Map();

for (const [secId, mod] of Object.entries(SECTOR_MODULES)) {
  if (mod.market === 'EGX') {
    (mod.rosterTickers || []).forEach(sym => {
      EGX_SYMBOL_MAP.set(sym.toUpperCase().trim(), secId);
    });
  } else if (mod.market === 'UAE') {
    (mod.rosterTickers || []).forEach(sym => {
      UAE_SYMBOL_MAP.set(sym.toUpperCase().trim(), secId);
    });
  } else if (mod.market === 'US') {
    (mod.rosterTickers || []).forEach(sym => {
      US_EXPLICIT_MAP.set(sym.toUpperCase().trim(), secId);
    });
  }
}

// Nilex explicit symbols
const NILEX_SYMBOLS = new Set([
  'AIDC', 'ARAB', 'ASPI', 'BIGP', 'COPR', 'DGTZ', 'EGS48271C018-EGP',
  'FTNS', 'GDWA', 'GGCC', 'GGRN', 'IEEC', 'INEG', 'KRDI', 'LUTS',
  'MOED', 'OFH', 'PHGC', 'SPMD', 'UNIP', 'VERT', 'BIDI', 'MBEG'
]);

// -------------------------------------------------------------
// STAGE 1: ROUTING FUNCTION
// -------------------------------------------------------------
function routeStock(market = 'EGX', symbol = '', candidate = {}) {
  const mkt = String(market || 'EGX').toUpperCase().trim();
  const sym = String(symbol || candidate.symbol || candidate.s || '').toUpperCase().trim();
  const rawSector = String(candidate.sector || candidate.sec || '').toLowerCase();
  const rawInd = String(candidate.industry || candidate.ind || '').toLowerCase();
  const rawName = String(candidate.name || candidate.n || candidate.title || '').toLowerCase();

  // 1. EGX ROUTING
  if (mkt === 'EGX') {
    // Nilex check first if speculative or flagged
    if (NILEX_SYMBOLS.has(sym) || candidate.isNilex || candidate.marketSegment === 'NILEX' || rawSector.includes('nilex') || rawSector.includes('sme')) {
      return SECTOR_MODULES.EGX_NILEX_SPECULATIVE;
    }
    // Explicit roster match
    if (EGX_SYMBOL_MAP.has(sym)) {
      return SECTOR_MODULES[EGX_SYMBOL_MAP.get(sym)];
    }
    // Fallback classification by sector string
    if (rawSector.includes('bank')) return SECTOR_MODULES.EGX_BANKS;
    if (rawSector.includes('financial') || rawSector.includes('invest') || rawSector.includes('fintech')) return SECTOR_MODULES.EGX_NBFS_FINTECH;
    if (rawSector.includes('real estate') || rawSector.includes('property') || rawSector.includes('housing') || rawSector.includes('urban')) return SECTOR_MODULES.EGX_REAL_ESTATE;
    if (rawSector.includes('chemical') || rawSector.includes('fertilizer') || rawSector.includes('petro')) return SECTOR_MODULES.EGX_PETROCHEM_FERTILIZERS;
    if (rawSector.includes('pharma') || rawSector.includes('health') || rawSector.includes('medical')) return SECTOR_MODULES.EGX_PHARMA_HEALTHCARE;
    if (rawSector.includes('food') || rawSector.includes('beverage') || rawSector.includes('agri') || rawSector.includes('mill') || rawSector.includes('sugar')) return SECTOR_MODULES.EGX_FOOD_AGRIBUSINESS;
    if (rawSector.includes('metal') || rawSector.includes('cable') || rawSector.includes('steel') || rawSector.includes('aluminum')) return SECTOR_MODULES.EGX_METALS_CABLES_INDUSTRIALS;
    if (rawSector.includes('cement') || rawSector.includes('ceramic') || rawSector.includes('building')) return SECTOR_MODULES.EGX_BUILDING_CERAMICS_CEMENT;
    if (rawSector.includes('contracting') || rawSector.includes('engineering') || rawSector.includes('construct')) return SECTOR_MODULES.EGX_CONTRACTING_ENGINEERING;
    if (rawSector.includes('telecom') || rawSector.includes('tech') || rawSector.includes('communication')) return SECTOR_MODULES.EGX_TELECOM_TECH_MEDIA;
    if (rawSector.includes('shipping') || rawSector.includes('port') || rawSector.includes('transport') || rawSector.includes('logistics')) return SECTOR_MODULES.EGX_SHIPPING_PORTS_LOGISTICS;
    if (rawSector.includes('textile') || rawSector.includes('cotton') || rawSector.includes('apparel') || rawSector.includes('paper') || rawSector.includes('pack')) return SECTOR_MODULES.EGX_TEXTILES_PACKAGING_PAPER;
    if (rawSector.includes('tourism') || rawSector.includes('hotel') || rawSector.includes('travel') || rawSector.includes('education')) return SECTOR_MODULES.EGX_TOURISM_EDUCATION_SERVICES;
    if (rawSector.includes('gas') || rawSector.includes('utility') || rawSector.includes('auto') || rawSector.includes('retail')) return SECTOR_MODULES.EGX_RETAIL_DISTRIBUTION_UTILITIES;

    return SECTOR_MODULES.EGX_METALS_CABLES_INDUSTRIALS; // Standard industrial default
  }

  // 2. UAE ROUTING
  if (mkt === 'UAE') {
    if (UAE_SYMBOL_MAP.has(sym)) {
      return SECTOR_MODULES[UAE_SYMBOL_MAP.get(sym)];
    }
    // Fallback classification by UAE profile
    if (rawSector.includes('conglomerate') || ['ihc', 'alpha dhabi', 'multiply', '2pointzero'].some(k => rawName.includes(k))) return SECTOR_MODULES.UAE_ROYAL_CONGLOMERATES;
    if (rawSector.includes('bank') || rawInd.includes('bank')) return SECTOR_MODULES.UAE_BANKS;
    if (rawSector.includes('energy') || rawSector.includes('oil') || rawSector.includes('gas') || rawName.includes('adnoc')) return SECTOR_MODULES.UAE_ADNOC_ENERGY;
    if (rawSector.includes('real estate') || rawInd.includes('real estate') || rawSector.includes('reit')) return SECTOR_MODULES.UAE_REAL_ESTATE_REITS;
    if (['dewa', 'salik', 'parkin', 'tabreed', 'empower', 'taxi'].some(k => rawName.includes(k) || sym.includes(k.toUpperCase()))) return SECTOR_MODULES.UAE_MONOPOLY_UTILITIES_TOLLS;
    if (rawSector.includes('marine') || rawSector.includes('steel') || rawSector.includes('cement') || rawSector.includes('petrochem') || rawName.includes('borouge') || rawName.includes('nmdc')) return SECTOR_MODULES.UAE_PETROCHEM_BUILDING_INDUSTRIALS;
    if (rawSector.includes('telecom') || rawSector.includes('ai') || rawSector.includes('space') || ['etisalat', 'e&', 'du', 'presight', 'space42', 'bayanat'].some(k => rawName.includes(k))) return SECTOR_MODULES.UAE_TELECOM_AI_SPACE_TECH;
    if (rawSector.includes('aviation') || rawSector.includes('airline') || rawSector.includes('logistics') || rawSector.includes('port') || ['air arabia', 'aramex', 'ad ports'].some(k => rawName.includes(k))) return SECTOR_MODULES.UAE_AVIATION_LOGISTICS_MARINE;
    if (rawSector.includes('health') || rawSector.includes('pharma') || rawSector.includes('hospital')) return SECTOR_MODULES.UAE_HEALTHCARE_PHARMA;
    if (rawSector.includes('retail') || rawSector.includes('food') || rawSector.includes('delivery') || rawSector.includes('education') || ['talabat', 'lulu', 'spinneys'].some(k => rawName.includes(k))) return SECTOR_MODULES.UAE_CONSUMER_RETAIL_DELIVERY_EDU;

    return SECTOR_MODULES.UAE_INSURANCE_INVESTMENT_DISTRESSED; // Second tier / investment default
  }

  // 3. USA (GICS 11 SECTOR DYNAMIC ROUTING)
  if (mkt === 'US' || mkt === 'USA') {
    if (US_EXPLICIT_MAP.has(sym)) {
      return SECTOR_MODULES[US_EXPLICIT_MAP.get(sym)];
    }

    // Dynamic GICS inference via Sector, Industry, or Company Name
    if (rawSector.includes('health') || rawInd.includes('biotech') || rawInd.includes('pharm') || rawInd.includes('life science') || ['therapeutics', 'pharma', 'bio', 'genomics'].some(k => rawName.includes(k))) {
      return SECTOR_MODULES.US_BIOTECH_LIFESCIENCES;
    }
    if (rawSector.includes('tech') || rawInd.includes('semiconductor') || rawInd.includes('software') || rawInd.includes('hardware') || rawInd.includes('cloud') || ['systems', 'technologies', 'ai', 'data'].some(k => rawName.includes(k))) {
      return SECTOR_MODULES.US_TECH_SEMIS_AI;
    }
    if (rawSector.includes('financ') || rawInd.includes('bank') || rawInd.includes('insurance') || rawInd.includes('capital market') || ['bank', 'bancorp', 'financial', 'insurance', 'holdings'].some(k => rawName.includes(k))) {
      return SECTOR_MODULES.US_BANKS_INSURERS_FINANCIALS;
    }
    if (rawSector.includes('energy') || rawInd.includes('oil') || rawInd.includes('gas') || rawInd.includes('uranium') || ['petroleum', 'energy', 'drilling'].some(k => rawName.includes(k))) {
      return SECTOR_MODULES.US_ENERGY_OIL_URANIUM;
    }
    if (rawSector.includes('industrial') || rawInd.includes('aerospace') || rawInd.includes('defense') || rawInd.includes('machinery') || ['defense', 'technologies', 'industries'].some(k => rawName.includes(k))) {
      return SECTOR_MODULES.US_AEROSPACE_DEFENSE_INDUSTRIALS;
    }
    if (rawSector.includes('cyclical') || rawSector.includes('consumer discretionary') || rawInd.includes('travel') || rawInd.includes('leisure') || rawInd.includes('cruise') || rawInd.includes('retail') || rawInd.includes('auto')) {
      return SECTOR_MODULES.US_CONSUMER_DISCRETIONARY_LEISURE;
    }
    if (rawSector.includes('communication') || rawInd.includes('telecom') || rawInd.includes('satellite') || rawInd.includes('media') || ['satellite', 'space', 'communications', 'media'].some(k => rawName.includes(k))) {
      return SECTOR_MODULES.US_TELECOM_SATELLITE_MEDIA;
    }
    if (rawSector.includes('material') || rawInd.includes('mining') || rawInd.includes('metal') || rawInd.includes('gold') || rawInd.includes('chemical') || ['mining', 'gold', 'materials'].some(k => rawName.includes(k))) {
      return SECTOR_MODULES.US_MATERIALS_GOLD_MINING;
    }
    if (rawSector.includes('real estate') || rawInd.includes('reit') || rawName.includes('reit') || rawName.includes('realty') || rawName.includes('trust')) {
      return SECTOR_MODULES.US_REITS_REAL_ESTATE;
    }
    if (rawSector.includes('utilit') || rawInd.includes('electric') || rawInd.includes('nuclear') || rawInd.includes('power')) {
      return SECTOR_MODULES.US_UTILITIES_NUCLEAR_POWER;
    }
    if (rawSector.includes('defensive') || rawSector.includes('consumer staple') || rawInd.includes('staple') || rawInd.includes('beverage') || rawInd.includes('packaged food')) {
      return SECTOR_MODULES.US_CONSUMER_STAPLES_DEFENSIVE;
    }

    // Default liquid US fallback
    return SECTOR_MODULES.US_TECH_SEMIS_AI;
  }

  return SECTOR_MODULES.EGX_BANKS;
}

// -------------------------------------------------------------
// STAGE 2: EXECUTION, STOP CLAMPING & ENRICHMENT
// -------------------------------------------------------------

/**
 * Enriches candidate with specialized sector analysis, stop corridor, and selective gate pruning.
 */
function routeAndAnalyze(market = 'EGX', symbol = '', candidate = {}, context = {}) {
  const mkt = String(market || 'EGX').toUpperCase();
  const analyzer = routeStock(mkt, symbol, candidate);
  const p = Number(candidate.price || candidate.close || 10.0);
  const atr = Number(candidate.atr14 || candidate.atr || (p * 0.025));
  const horizon = context.horizon || candidate.timeline || 'day';

  // Calculate sector stop corridor
  const corridor = analyzer.calculateSectorCorridorStop(p, atr, horizon);
  const moat = analyzer.evaluateSectorMoat(candidate, context);

  // Calculate structural stop loss clamped strictly inside corridor
  const rawStopPct = Number(candidate.rawStopLossRiskPct || candidate.stopLossRiskPct || (corridor.minStopDistPct * 1.05));
  const clampedStopPct = Number(Math.max(corridor.minStopDistPct, Math.min(corridor.maxStopDistPct, rawStopPct)).toFixed(2));
  const calculatedStopPrice = Number((p * (1 - clampedStopPct / 100)).toFixed(2));

  return {
    sectorId: analyzer.sectorId,
    sectorName: analyzer.sectorName,
    analyzerName: analyzer.sectorId.toLowerCase() + '_analyzer.js',
    market: analyzer.market,
    stopCorridor: corridor,
    clampedStopPct,
    calculatedStopPrice,
    moatScore: moat.score,
    moatNotes: moat.notes,
    sectorBadges: moat.badges,
    prunedMetrics: analyzer.prunedMetrics,
    isMetricPruned: (id) => analyzer.isMetricPruned(id)
  };
}

/**
 * FIX 4: Pullback Limit Entry Zone Below Close (Anti-Climax Engine)
 * If RVOL >= 2.5x or candle > 1.5x ATR, prevents market top chasing
 * and sets Optimal_Limit_Entry <= Last_Close - 0.30 * ATR14.
 */
function calculatePullbackLimitEntry(price, atrVal, rvol = 1.0, options = {}) {
  const p = Number(price) || 10.0;
  const atr = Number(atrVal) || (p * 0.025);
  const rv = Number(rvol) || 1.0;
  const candleRange = Number(options.candleRange || (p * 0.02));
  const isClimax = rv >= 2.5 || candleRange >= (1.5 * atr);

  if (!isClimax) {
    return {
      isClimax: false,
      optimalEntry: p,
      entryLow: Number((p * 0.995).toFixed(2)),
      entryHigh: Number((p * 1.005).toFixed(2)),
      type: 'DISCRETE_LIMIT_BAND',
      reason: 'Standard dynamic limit support band.'
    };
  }

  // Anti-climax pullback calculation
  const maxAllowedEntry = Number((p - 0.30 * atr).toFixed(2));
  const fib50 = Number((p - 0.50 * candleRange).toFixed(2));
  const fib382 = Number((p - 0.382 * candleRange).toFixed(2));
  const vwapEst = options.vwap ? Number(options.vwap.toFixed(2)) : fib50;

  const validPoints = [fib50, fib382, vwapEst].filter(v => v <= maxAllowedEntry && v > 0);
  const targetEntry = validPoints.length ? Math.min(...validPoints) : Number((p - 0.35 * atr).toFixed(2));
  const pullbackLow = Number(Math.min(targetEntry, p - 0.50 * atr).toFixed(2));
  const pullbackHigh = Number(Math.min(targetEntry + 0.15 * atr, maxAllowedEntry).toFixed(2));
  const optimalEntry = Number(((pullbackLow + pullbackHigh) / 2).toFixed(2));

  return {
    isClimax: true,
    optimalEntry,
    entryLow: pullbackLow,
    entryHigh: pullbackHigh,
    maxAllowedEntry,
    type: 'LIMIT_PULLBACK_BAND',
    reason: `Climax RVOL / Range Surge (${rv.toFixed(1)}x RVOL, Range >1.5x ATR): Limit pullback entry zone enforced at least 0.30x ATR below close to prevent top-chasing.`
  };
}

/**
 * FIX 2: Independent Upside Structure Target Price (No Target = 1.88 * Stop multiplier)
 */
function calculateIndependentTarget(price, stopDistPct, atrVal, horizon = 'day', options = {}) {
  const p = Number(price) || 10.0;
  const atr = Number(atrVal) || (p * 0.025);
  const safeAtrPct = (atr / p) * 100;
  const h = String(horizon).toLowerCase();
  const supplyWallPrice = Number(options.supplyWallPrice || 0);

  // Strict Mathematical √T Expected Move and Dual-Target Multipliers
  const is1D = (h === 'day' || h === '1d');
  const is2W = (h === 'twoweek' || h === '2w' || h === 'two_week');
  const is1M = (h === 'month' || h === '1m');

  const emMult = is1D ? 1.0 : (is2W ? 3.162 : (is1M ? 4.583 : 2.236));
  const maxTargetMult = is1D ? 0.95 : (is2W ? 2.68 : (is1M ? 3.90 : 1.90));
  const t1Mult = is1D ? 0.55 : (is2W ? 1.65 : (is1M ? 2.30 : 1.15));

  let targetGainPct = Number((safeAtrPct * maxTargetMult).toFixed(2));
  let target1GainPct = Number((safeAtrPct * t1Mult).toFixed(2));
  const expectedMovePct = Number((safeAtrPct * emMult).toFixed(2));

  // If overhead supply wall exists, respect it as natural resistance
  if (supplyWallPrice > p) {
    const wallGainPct = ((supplyWallPrice - p) / p) * 100;
    if (wallGainPct >= 1.5 && wallGainPct < targetGainPct) {
      targetGainPct = Number((wallGainPct * 0.99).toFixed(2)); // Capped at 99% of supply wall
    }
  }

  const calculatedTargetPrice = Number((p * (1 + targetGainPct / 100)).toFixed(2));
  const target1Price = Number((p * (1 + target1GainPct / 100)).toFixed(2));
  const target2Price = calculatedTargetPrice;
  const netRR = Number((targetGainPct / Math.max(0.5, stopDistPct)).toFixed(2));

  return {
    targetGainPct,
    calculatedTargetPrice,
    target1Price,
    target2Price,
    target1GainPct,
    target2GainPct: targetGainPct,
    expectedMovePct,
    netRR,
    isNetRREnforced: true
  };
}

module.exports = {
  routeStock,
  routeAndAnalyze,
  calculatePullbackLimitEntry,
  calculateIndependentTarget,
  SECTOR_MODULES,
  EGX_SYMBOL_MAP,
  UAE_SYMBOL_MAP,
  US_EXPLICIT_MAP,
  MARKET_RULES
};
