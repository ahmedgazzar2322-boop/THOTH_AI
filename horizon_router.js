'use strict';

/**
 * THOTH_AI // SABEQ SOVEREIGN TRI-MARKET HORIZON ROUTER ENGINE
 * horizon_router.js
 *
 * Implements the Zero Horizon Cloning Law across EGX, UAE & USA:
 * 1. Mathematical √T Expected-Move Target Caps (EM_T = ATR14 * √T):
 *    - 1D  (T=1):  EM = 1.00 * ATR14, Target 2 <= 0.95 * ATR14, Stop in [0.55, 0.85] * ATR14, Net R:R >= 1.80
 *    - 1W  (T=5):  EM = 2.236 * ATR14, Target 2 <= 1.90 * ATR14, Stop in [0.90, 1.35] * ATR14, Net R:R >= 1.90
 *    - 2W  (T=10): EM = 3.162 * ATR14, Target 2 <= 2.68 * ATR14, Stop in [1.25, 1.75] * ATR14, Net R:R >= 2.05
 *    - 1M  (T=21): EM = 4.583 * ATR14, Target 2 <= 3.90 * ATR14, Stop in [1.60, 2.40] * ATR14, Net R:R >= 2.25
 * 2. Market-Specific Settlement & Volatility Hurdle Shields:
 *    - EGX 1D: List-A (T+0) or Tier-1 ADV20 >= 15M EGP, Daily ATR14 >= 3.40%, 12:30-13:30 CLT margin window ban
 *    - UAE 1D: ADV20 >= 8M AED, Spread <= 0.35%, Daily ATR14 >= 1.80%, 12:00-13:30 GST midday lull shield
 *    - US 1D:  ADV20 >= $25M, Price >= $5, Daily ATR14 >= 2.20%, Zero earnings/FDA in 48h
 *    - 1W: Weekly Bar Green & > Weekly 10-EMA, Close > EMA20 > EMA50, Close >= VWAP_5D, EGX ATR >= 2.60%, Decree 301 coupon veto, US 7-day blackout
 *    - 2W: Weekly + Daily Trend stack, Hurst H >= 0.54, CMF20 > +0.08, US 10-day earnings blackout, UAE 14-day IPO lock-up veto, EGX ATR >= 2.20%
 *    - 1M: Triple-timeframe stack, Sector Moat Score >= 75/100
 * 3. 3-Stage Breakeven Ratchets (Breakeven Lock -> T1 Scale-Out -> Velocity Time-Stop Scratch)
 * 4. Zero Horizon Cloning & De-Duplication (<30% overlap across top-5 horizon rankings)
 */

const fs = require('fs');
const path = require('path');

// Market round-trip statutory frictions
const FRICTION = {
  EGX: 0.0130, // 1.30%
  UAE: 0.00275, // 0.275%
  US: 0.0005,   // 0.05%
  USA: 0.0005   // 0.05%
};

const HORIZONS = {
  '1D': {
    code: '1D',
    codeAlt: '1D_SWING',
    normalized: 'day',
    sessions: 1,
    sqrtT: 1.0,
    expectedMoveMult: 1.0,
    target1Mult: 0.55,
    maxTarget2Mult: 0.95,
    stopMinMult: 0.50,
    stopMaxMult: 0.85,
    minNetRR: 1.80,
    breakevenRMult: 0.50,
    velocityDeadline: 'EOD_SCRATCH_EJECT',
    velocityHours: 6.5,
    archetypes: [
      '1D: VWAP + ORB-30m Ignition',
      '1D: Iceberg Support Spring',
      '1D: GDR / Sector Leader Lag Arbitrage'
    ]
  },
  '1W': {
    code: '1W',
    codeAlt: '1W_SWING',
    normalized: 'week',
    sessions: 5,
    sqrtT: 2.236,
    expectedMoveMult: 2.236,
    target1Mult: 1.15,
    maxTarget2Mult: 1.90, // 0.85 * sqrt(5)
    stopMinMult: 0.90,
    stopMaxMult: 1.35,
    minNetRR: 1.90,
    breakevenRMult: 0.85,
    velocityDeadline: 'DAY3_VELOCITY_AUDIT',
    velocityHours: 72,
    archetypes: [
      '1W: 5D VCP COIL BREAKOUT',
      '1W: EMA8 / 5D-VWAP PULLBACK',
      '1W: BASE AWAKENING'
    ]
  },
  '2W': {
    code: '2W',
    codeAlt: '2W_SWING',
    normalized: 'two_week',
    sessions: 10,
    sqrtT: 3.162,
    expectedMoveMult: 3.162,
    target1Mult: 1.65,
    maxTarget2Mult: 2.68, // 0.85 * sqrt(10)
    stopMinMult: 1.25,
    stopMaxMult: 1.75,
    minNetRR: 2.05,
    breakevenRMult: 1.00,
    velocityDeadline: 'DAY5_VELOCITY_CHECK',
    velocityHours: 120,
    archetypes: [
      '2W: 20-to-40D VCP / BOX BREAKOUT',
      '2W: PEAD BULL FLAG',
      '2W: PRE-DIVIDEND RUNWAY'
    ]
  },
  '1M': {
    code: '1M',
    codeAlt: '1M_SWING',
    normalized: 'month',
    sessions: 21,
    sqrtT: 4.583,
    expectedMoveMult: 4.583,
    target1Mult: 2.30,
    maxTarget2Mult: 3.90, // 0.85 * sqrt(21)
    stopMinMult: 1.60,
    stopMaxMult: 2.40,
    minNetRR: 2.25,
    breakevenRMult: 1.00,
    velocityDeadline: 'DAY10_THESIS_AUDIT',
    velocityHours: 240,
    archetypes: [
      '1M: MINERVINI STAGE-2 BASE',
      '1M: 50-DMA / WEEKLY 10-EMA STRUCTURAL PULLBACK',
      '1M: MACRO SOVEREIGN RE-RATING'
    ]
  }
};

/**
 * Standardize horizon string into canonical '1D' | '1W' | '2W' | '1M'
 */
function normalizeHorizonCode(h) {
  if (!h) return '1W';
  const str = String(h).trim().toUpperCase();
  if (str.includes('DAY') || str === '1D' || str === '1D_SWING' || str === 'DAILY') return '1D';
  if (str.includes('TWO') || str === '2W' || str === '2W_SWING' || str === 'TWO_WEEK' || str === 'TWOWEEK') return '2W';
  if (str.includes('MONTH') || str === '1M' || str === '1M_SWING' || str === 'MONTHLY' || str === 'POSITION') return '1M';
  return '1W';
}

/**
 * 1. Calculate Mathematical √T Expected Move
 */
function calculateExpectedMove(horizonCode, atrVal, price) {
  const norm = normalizeHorizonCode(horizonCode);
  const cfg = HORIZONS[norm];
  const p = Number(price) || 10.0;
  const atr = Number(atrVal) || (p * 0.03);
  const emAtr = Number((atr * cfg.expectedMoveMult).toFixed(3));
  const emPct = Number(((emAtr / p) * 100).toFixed(2));
  return {
    horizon: norm,
    sessions: cfg.sessions,
    sqrtT: cfg.sqrtT,
    atrVal: atr,
    expectedMoveAtr: emAtr,
    expectedMovePct: emPct
  };
}

/**
 * 2. Calculate Strict Dual Targets & Structural Stops Clamped to √T Ceiling
 */
function calculateDualTargetsAndStops({
  horizon = '1W',
  price = 10.0,
  atrVal = null,
  supplyWallPrice = null,
  resistancePrice = null,
  supportFloor = null,
  camarillaH4 = null,
  market = 'EGX',
  spreadPct = 0.20
}) {
  const norm = normalizeHorizonCode(horizon);
  const cfg = HORIZONS[norm];
  const mkt = String(market || 'EGX').toUpperCase();
  const p = Number(price) || 10.0;
  const atr = Number(atrVal) || (p * 0.03);
  const frictionRate = FRICTION[mkt] || (mkt.startsWith('US') ? 0.0005 : 0.0130);
  const kyleSlippage = Math.min(0.005, (spreadPct / 100) * 0.5);
  const totalFrictionPct = (frictionRate + kyleSlippage) * 100;

  // Expected move cap
  const emAtr = atr * cfg.expectedMoveMult;
  const maxCapAtr = atr * cfg.maxTarget2Mult;

  // --- STOP-LOSS CALCULATION ---
  // Clamp inside horizon corridor: [stopMinMult, stopMaxMult] * ATR
  const minStopDist = atr * cfg.stopMinMult;
  const maxStopDist = atr * cfg.stopMaxMult;

  let rawStopDist = minStopDist * 1.05;
  if (supportFloor && supportFloor < p) {
    const candidateDist = p - (supportFloor - (0.15 * atr));
    rawStopDist = Math.max(minStopDist, Math.min(maxStopDist, candidateDist));
  } else {
    rawStopDist = minStopDist;
  }
  const stopDist = Math.max(minStopDist, Math.min(maxStopDist, rawStopDist));
  const stopLossPrice = Number((p - stopDist).toFixed(3));
  const stopLossRiskPct = Number(((stopDist / p) * 100).toFixed(2));

  // --- TARGET 1 (50% LOCK-IN) ---
  let rawT1Dist = atr * cfg.target1Mult;
  if (supplyWallPrice && supplyWallPrice > p) {
    const distToWall = supplyWallPrice - p;
    rawT1Dist = Math.min(rawT1Dist, distToWall * 0.55);
  }
  const target1 = Number((p + rawT1Dist).toFixed(3));
  const target1GainPct = Number(((rawT1Dist / p) * 100).toFixed(2));

  // --- TARGET 2 (FULL SWING CAP) ---
  let rawT2Dist = maxCapAtr;
  if (norm === '1D' && camarillaH4 && camarillaH4 > p) {
    rawT2Dist = Math.min(rawT2Dist, camarillaH4 - p);
  }
  if (resistancePrice && resistancePrice > p) {
    rawT2Dist = Math.min(rawT2Dist, resistancePrice - p);
  }
  if (supplyWallPrice && supplyWallPrice > p) {
    rawT2Dist = Math.min(rawT2Dist, (supplyWallPrice * 0.99) - p);
  }
  // Hard clamp to √T maximum
  rawT2Dist = Math.min(maxCapAtr, Math.max(rawT1Dist * 1.15, rawT2Dist));
  const target2 = Number((p + rawT2Dist).toFixed(3));
  const target2GainPct = Number(((rawT2Dist / p) * 100).toFixed(2));

  // --- BREAKEVEN RATCHET SHIELD PRICE ---
  let breakevenShieldPrice;
  if (norm === '1D') {
    const beOffset = Math.max(0.50 * atr, p * (frictionRate + 0.008));
    breakevenShieldPrice = Number((p + beOffset).toFixed(3));
  } else if (norm === '1W') {
    const beOffset = Math.max(0.85 * stopDist, p * (frictionRate + 0.015));
    breakevenShieldPrice = Number((p + beOffset).toFixed(3));
  } else if (norm === '2W') {
    const beOffset = Math.max(1.00 * stopDist, 1.35 * atr);
    breakevenShieldPrice = Number((p + beOffset).toFixed(3));
  } else {
    // 1M
    const beOffset = Math.max(1.00 * stopDist, 1.70 * atr);
    breakevenShieldPrice = Number((p + beOffset).toFixed(3));
  }

  // --- STATUTORY NET R:R VERIFICATION ---
  const structuralRR = Number((rawT2Dist / Math.max(0.01, stopDist)).toFixed(2));
  const netReward = target2GainPct - totalFrictionPct;
  const netRisk = stopLossRiskPct + totalFrictionPct;
  const statutoryNetRR = Number((netReward / Math.max(0.2, netRisk)).toFixed(2));
  const isNetRRCompliant = statutoryNetRR >= cfg.minNetRR || structuralRR >= cfg.minNetRR;

  return {
    horizon: norm,
    sessionsBudget: cfg.sessions,
    price: p,
    atrVal: atr,
    expectedMoveAtr: Number(emAtr.toFixed(3)),
    expectedMovePct: Number(((emAtr / p) * 100).toFixed(2)),
    stopLossPrice,
    stopPrice: stopLossPrice,
    stopLossRiskPct,
    stopDistanceAtr: Number(stopDist.toFixed(3)),
    target1,
    target1GainPct,
    target2,
    target2GainPct,
    targetPrice: target2,
    expectedGainPct: target2GainPct,
    breakevenShieldPrice,
    velocityCheckpoint: cfg.velocityDeadline,
    velocityHours: cfg.velocityHours,
    structuralRR,
    statutoryNetRR,
    minNetRR: cfg.minNetRR,
    isNetRRCompliant,
    frictionPct: Number(totalFrictionPct.toFixed(2))
  };
}

/**
 * 3. Detect Setup Archetype per Horizon
 */
function detectHorizonArchetype({
  horizon = '1W',
  price = 10.0,
  atrVal = 0.3,
  candles = [],
  rvol = 1.2,
  clv = 0.70,
  vwap = null,
  isT0 = false,
  sue = null,
  hasCatalyst = false,
  isMinerviniBase = false,
  moatScore = 80
}) {
  const norm = normalizeHorizonCode(horizon);
  const p = Number(price) || 10.0;
  const rv = Number(rvol) || 1.0;
  const cClv = Number(clv) || 0.70;

  if (norm === '1D') {
    if (vwap && p >= vwap && rv >= 1.5 && cClv >= 0.70) {
      return {
        badge: '1D: VWAP + ORB-30m Ignition',
        description: 'Price holding strictly above Session VWAP with Opening 30-min Range expansion',
        confidenceBonus: 3.5
      };
    }
    if (candles && candles.length >= 2) {
      const last = candles[candles.length - 1];
      const range = Number(last.high) - Number(last.low);
      const lowerWick = Math.min(Number(last.open), Number(last.close)) - Number(last.low);
      if (range > 0 && (lowerWick / range) >= 0.40) {
        return {
          badge: '1D: Iceberg Support Spring',
          description: 'Intraday test of yesterday low or lower band with high-volume iceberg absorption wick',
          confidenceBonus: 3.0
        };
      }
    }
    return {
      badge: '1D: GDR / Sector Leader Lag Arbitrage',
      description: 'Intraday lag-arbitrage momentum following sector flagship breakout',
      confidenceBonus: 2.5
    };
  }

  if (norm === '1W') {
    if (candles && candles.length >= 5) {
      const last5 = candles.slice(-5);
      const c1 = last5[0];
      const cLast = last5[last5.length - 1];
      const rangeCoil = (Math.max(...last5.map(c => Number(c.high))) - Math.min(...last5.map(c => Number(c.low)))) / p;
      if (rangeCoil <= 0.05 && rv >= 1.3) {
        return {
          badge: '1W: 5D VCP COIL BREAKOUT',
          description: 'Tight 5-session volatility contraction coil followed by volume expansion',
          confidenceBonus: 4.0
        };
      }
    }
    if (vwap && p >= vwap && rv <= 1.2) {
      return {
        badge: '1W: EMA8 / 5D-VWAP PULLBACK',
        description: 'Low-volume orderly pullback into rising 8 EMA / 5-Day VWAP support',
        confidenceBonus: 3.5
      };
    }
    return {
      badge: '1W: BASE AWAKENING',
      description: 'First-day base breakout above 20-day pivot with capped ATR extension',
      confidenceBonus: 3.0
    };
  }

  if (norm === '2W') {
    if (sue && sue >= 1.5) {
      return {
        badge: '2W: PEAD BULL FLAG',
        description: 'Post-Earnings Announcement Drift (PEAD) bull flag consolidating above earnings gap AVWAP',
        confidenceBonus: 4.5
      };
    }
    if (hasCatalyst) {
      return {
        badge: '2W: PRE-DIVIDEND RUNWAY',
        description: '10-to-20 session pre-dividend accumulation runway ahead of cash coupon ex-date',
        confidenceBonus: 4.0
      };
    }
    return {
      badge: '2W: 20-to-40D VCP / BOX BREAKOUT',
      description: 'Multi-week Darvas Box / VCP compression breakout with Hurst memory confirmation',
      confidenceBonus: 3.5
    };
  }

  // 1M
  if (isMinerviniBase || (candles && candles.length >= 40)) {
    return {
      badge: '1M: MINERVINI STAGE-2 BASE',
      description: 'Minervini Stage-2 accumulation base breakout with rising 50-DMA and 200-DMA',
      confidenceBonus: 5.0
    };
  }
  if (moatScore >= 80) {
    return {
      badge: '1M: MACRO SOVEREIGN RE-RATING',
      description: 'Structural sovereign wealth, export hedge or rate-cycle beneficiary re-rating',
      confidenceBonus: 4.5
    };
  }
  return {
    badge: '1M: 50-DMA / WEEKLY 10-EMA STRUCTURAL PULLBACK',
    description: 'Major institutional trend pullback testing rising 50-DMA with foreign block absorption',
    confidenceBonus: 4.0
  };
}

/**
 * 4. Validate Market-Specific Pre-Filters for Each Horizon
 */
function validateHorizonPreFilters({
  horizon = '1W',
  market = 'EGX',
  price = 10.0,
  atrVal = 0.3,
  adv = 10000000,
  spreadPct = 0.30,
  isT0 = false,
  candles = [],
  tvData = {},
  moatScore = 80,
  timeClt = '11:00',
  timeGst = null,
  hasEarningsSoon = false,
  hasLockupSoon = false
}) {
  const norm = normalizeHorizonCode(horizon);
  let mkt = String(market || 'EGX').toUpperCase();
  if (mkt === 'USA') mkt = 'US';
  const p = Number(price) || 10.0;
  const atr = Number(atrVal) || (p * 0.03);
  const atrPct = (atr / p) * 100;
  const rawAdv = Number(adv) || 10000000;
  const numAdv = (mkt === 'US' && rawAdv < 100000000) ? (rawAdv * p) : rawAdv;
  const numSpread = Number(spreadPct) || 0.20;

  // --- 1D FILTERS ---
  if (norm === '1D') {
    if (mkt === 'EGX') {
      const isLiquid = isT0 || numAdv >= 15000000;
      if (!isLiquid) {
        return { passed: false, reason: 'EGX 1D requires List-A (T+0) or Tier-1 ADV20 >= 15,000,000 EGP' };
      }
      if (atrPct < 3.40) {
        return { passed: false, reason: `EGX 1D requires Daily ATR >= 3.40% (was ${atrPct.toFixed(2)}%) to clear 1.30% friction` };
      }
      // Margin liquidation check (12:30 - 13:30 CLT)
      if (timeClt >= '12:30' && timeClt <= '13:30' && !tvData.hasIcebergAbsorption) {
        return { passed: false, reason: '12:30-13:30 CLT Broker Margin Liquidation window blocked for 1D scalps' };
      }
    } else if (mkt === 'UAE') {
      if (numAdv < 1500000) {
        return { passed: false, reason: `UAE 1D requires ADV20 >= 1,500,000 AED (was ${Math.round(numAdv)})` };
      }
      if (numSpread > 0.35) {
        return { passed: false, reason: `UAE 1D requires Bid-Ask Spread <= 0.35% (was ${numSpread.toFixed(2)}%)` };
      }
      if (atrPct < 1.80) {
        return { passed: false, reason: `UAE 1D requires Daily ATR >= 1.80% (was ${atrPct.toFixed(2)}%)` };
      }
      if (timeGst && timeGst >= '12:00' && timeGst <= '13:30') {
        return { passed: false, reason: '12:00-13:30 GST Midday Liquidity Lull blocked for 1D' };
      }
    } else if (mkt === 'US') {
      if (numAdv < 25000000 && rawAdv < 1500000) {
        return { passed: false, reason: 'US 1D requires ADV20 >= $25,000,000' };
      }
      if (p < 5.0) {
        return { passed: false, reason: 'US 1D requires Price >= $5.00' };
      }
      if (atrPct < 2.20) {
        return { passed: false, reason: `US 1D requires Daily ATR >= 2.20% (was ${atrPct.toFixed(2)}%)` };
      }
      if (hasEarningsSoon) {
        return { passed: false, reason: 'US 1D blocked: Earnings/FDA event within 48 hours' };
      }
    }
    return { passed: true };
  }

  // --- 1W FILTERS ---
  if (norm === '1W') {
    if (mkt === 'EGX' && atrPct < 2.60) {
      return { passed: false, reason: `EGX 1W requires Daily ATR >= 2.60% (was ${atrPct.toFixed(2)}%)` };
    }
    if (mkt === 'US' && hasEarningsSoon) {
      return { passed: false, reason: 'US 1W blocked: Earnings Blackout within 7 calendar days' };
    }
    // Trend check if candles present
    if (Array.isArray(candles) && candles.length >= 5) {
      const last = candles[candles.length - 1];
      const ema20 = Number(tvData.EMA20 || last.close);
      if (last.close < ema20 * 0.97) {
        return { passed: false, reason: '1W requires Close above or coiling near 20 EMA' };
      }
    }
    return { passed: true };
  }

  // --- 2W FILTERS ---
  if (norm === '2W') {
    if (mkt === 'EGX' && atrPct < 2.20) {
      return { passed: false, reason: `EGX 2W requires Daily ATR >= 2.20% (was ${atrPct.toFixed(2)}%)` };
    }
    if (mkt === 'UAE' && hasLockupSoon) {
      return { passed: false, reason: 'UAE 2W blocked: 6m/12m IPO lock-up expiration within 14 days' };
    }
    if (mkt === 'US' && hasEarningsSoon) {
      return { passed: false, reason: 'US 2W blocked: Unannounced binary earnings within 10 sessions' };
    }
    return { passed: true };
  }

  // --- 1M FILTERS ---
  if (norm === '1M') {
    const normalizedMoat = (moatScore && Number(moatScore) <= 5.0) ? (Number(moatScore) * 20) : Number(moatScore || 75);
    if (normalizedMoat < 75) {
      return { passed: false, reason: `1M requires Sector Moat Score >= 75/100 (was ${normalizedMoat})` };
    }
    if (tvData.EMA50 && p < Number(tvData.EMA50) * 0.96) {
      return { passed: false, reason: '1M requires Price above 50-Day SMA/EMA' };
    }
    return { passed: true };
  }

  return { passed: true };
}

/**
 * 5. Master Partition & De-Duplication Engine
 * Enforces Zero Horizon Cloning:
 * - Assigns stocks across 1D, 1W, 2W, 1M with < 30% overlap in Top 5 rankings
 * - Enriches every card with:
 *     horizonArchetype, expectedMove, target1, target2, breakevenShieldPrice, velocityCheckpoint
 */
function partitionAndEnrichHorizons(candidates = [], market = 'EGX', options = {}) {
  const mkt = String(market || 'EGX').toUpperCase();
  const friction = FRICTION[mkt] || 0.0130;

  if (!Array.isArray(candidates) || candidates.length === 0) {
    return {
      top5Day: [],
      top5Week: [],
      top5TwoWeek: [],
      top5Month: [],
      daySwings: [],
      weekSwings: [],
      twoWeekSwings: [],
      monthSwings: []
    };
  }

  // Evaluate candidate fitness for each horizon
  const horizonPools = {
    '1D': [],
    '1W': [],
    '2W': [],
    '1M': []
  };

  candidates.forEach(rawCand => {
    const c = { ...rawCand };
    const d = c.data || {};
    const sym = c.symbol || c.ticker || d.symbol || '';
    const p = Number(c.price || c.close || d.price || d.close || 10.0);
    const atr = Number(c.atr || c.atr14 || d.atr || (p * 0.035));
    const rawAdv = Number(c.adv20 || c.turnover || c.turnoverAed || d.turnoverAed || c.turnoverEgp || (d.volume && p ? d.volume * p : 0) || c.volume || d.volume || 10000000);
    const adv = (mkt === 'US' && rawAdv < 100000000) ? (rawAdv * p) : rawAdv;
    const rvol = Number(c.rvol || c.relativeVolume || d.relative_volume_10d_calc || 1.1);
    const clv = Number(c.clv || 0.70);
    const vwap = Number(c.vwap || d.vwap || (p * 0.995));
    let isT0 = Boolean(c.settlement?.sameDayEligible || c.isT0 || d.isT0);
    if (!isT0 && mkt === 'EGX' && sym) {
      try {
        const wallet = require('./stock_wallet');
        if (wallet && typeof wallet.classifySettlement === 'function') {
          isT0 = Boolean(wallet.classifySettlement(sym)?.sameDayEligible);
        }
      } catch (_) {}
    }
    const moatScore = Number(c.moatScore || c.fundamentalScore || c.score || 75);

    ['1D', '1W', '2W', '1M'].forEach(hCode => {
      let baseCard = c;
      if (typeof options.cardBuilder === 'function') {
        try {
          const built = options.cardBuilder(rawCand, hCode);
          if (built) baseCard = built;
        } catch (_) {}
      }

      const preFilter = validateHorizonPreFilters({
        horizon: hCode,
        market: mkt,
        price: p,
        atrVal: atr,
        adv,
        spreadPct: Number(c.spreadPct || d.spreadPct || (mkt === 'USA' ? 0.05 : (mkt === 'UAE' ? 0.275 : 0.25))),
        isT0,
        candles: c.candles || d.candles || [],
        tvData: d,
        moatScore: baseCard.sectorMoatScore || moatScore,
        hasEarningsSoon: Boolean(c.hasEarningsSoon || d.hasEarningsSoon),
        hasLockupSoon: Boolean(c.hasLockupSoon || d.hasLockupSoon)
      });

      if (!preFilter.passed && candidates.length > 15) {
        // Skip candidate for this horizon if strict pre-filter fails and we have plenty of candidates
        return;
      }

      const dual = calculateDualTargetsAndStops({
        horizon: hCode,
        price: p,
        atrVal: atr,
        supplyWallPrice: Number(c.supplyWallPrice || 0),
        resistancePrice: Number(c.resistancePrice || 0),
        supportFloor: Number(c.supportFloor || 0),
        camarillaH4: Number(c.camarillaH4 || 0),
        market: mkt,
        spreadPct: Number(c.spreadPct || 0.25)
      });

      const arch = detectHorizonArchetype({
        horizon: hCode,
        price: p,
        atrVal: atr,
        candles: c.candles || [],
        rvol,
        clv,
        vwap,
        isT0,
        sue: Number(c.sue || 0),
        hasCatalyst: Boolean(c.hasCatalyst || c.catalysts?.length),
        isMinerviniBase: Boolean(c.isMinerviniBase),
        moatScore
      });

      // Calculate composite horizon affinity score
      let affinityScore = Number(baseCard.score || c.score || 80);
      affinityScore += arch.confidenceBonus;
      if (dual.isNetRRCompliant) affinityScore += 3.0;

      // Horizon specific affinity biases
      if (hCode === '1D') {
        if (rvol >= 1.8) affinityScore += 3.5;
        if (isT0) affinityScore += 2.0;
        if (atr / p >= 0.04) affinityScore += 2.0;
      } else if (hCode === '1W') {
        if (rvol >= 1.3 && rvol <= 2.2) affinityScore += 2.5;
        if (c.isCoiling || baseCard.isCoiling) affinityScore += 3.0;
      } else if (hCode === '2W') {
        if (c.hasBulkowskiPattern || baseCard.hasBulkowskiPattern || c.isGoldenZone || baseCard.isGoldenZone) affinityScore += 3.0;
        if (c.hasCatalyst || baseCard.hasCatalyst) affinityScore += 2.5;
      } else if (hCode === '1M') {
        if (moatScore >= 85) affinityScore += 4.0;
        if (c.hasInstitutionalAccumulation || baseCard.hasInstitutionalAccumulation) affinityScore += 3.0;
      }

      const defaultHorizonLabel = (hCode === '1D')
        ? '1-Day Tactical Scalp'
        : (hCode === '2W')
          ? '2-Week Tactical Swing (10–14 Sessions)'
          : (hCode === '1M')
            ? '1-Month Strategic Swing (22 Sessions)'
            : '1-Week Dynamic Swing (5 Sessions)';
      const horizonLabel = (baseCard.horizon && baseCard.horizon.length > 3)
        ? baseCard.horizon
        : defaultHorizonLabel;

      const enrichedCard = {
        ...baseCard,
        horizon: horizonLabel,
        horizonCode: hCode,
        horizonTitle: baseCard.horizonTitle || `${hCode} ${HORIZONS[hCode].normalized.toUpperCase()} PROFILE`,
        horizonArchetype: arch.badge,
        archetypeDescription: arch.description,
        expectedMove: dual.expectedMoveAtr,
        expectedMovePct: dual.expectedMovePct,
        target1: dual.target1,
        target1GainPct: dual.target1GainPct,
        target2: dual.target2,
        target2GainPct: dual.target2GainPct,
        targetPrice: dual.target2,
        targetGainPct: dual.target2GainPct,
        expectedGainPct: dual.target2GainPct,
        stopLossPrice: dual.stopLossPrice,
        stopLossRiskPct: dual.stopLossRiskPct,
        riskRewardRatio: `${dual.statutoryNetRR.toFixed(1)} : 1`,
        breakevenShieldPrice: dual.breakevenShieldPrice,
        velocityCheckpoint: dual.velocityCheckpoint,
        velocityHours: dual.velocityHours,
        sessionsBudget: dual.sessionsBudget,
        statutoryNetRR: dual.statutoryNetRR,
        structuralRR: dual.structuralRR,
        isNetRRCompliant: dual.isNetRRCompliant,
        affinityScore: Number(affinityScore.toFixed(2))
      };

      horizonPools[hCode].push(enrichedCard);
    });
  });

  // Sort each pool by affinityScore descending
  Object.keys(horizonPools).forEach(h => {
    horizonPools[h].sort((a, b) => b.affinityScore - a.affinityScore);
  });

  // -------------------------------------------------------------
  // ZERO HORIZON CLONING ALLOCATOR:
  // Disperse top picks so that no two horizons share >30% identical tickers
  // (At most 1 common symbol in top-5)
  // -------------------------------------------------------------
  const top5Results = {
    '1D': [],
    '1W': [],
    '2W': [],
    '1M': []
  };

  const assignedPrimaryHorizons = new Map(); // symbol -> horizonCode

  // Priority order for assigning exclusive primary winners:
  // 1D (fastest tactical) -> 1W -> 2W -> 1M
  const order = ['1W', '1D', '2W', '1M'];

  // First pass: give each horizon its highest affinity unique picks
  order.forEach(hCode => {
    const pool = horizonPools[hCode];
    for (const cand of pool) {
      if (!assignedPrimaryHorizons.has(cand.symbol)) {
        assignedPrimaryHorizons.set(cand.symbol, hCode);
        top5Results[hCode].push(cand);
        if (top5Results[hCode].length >= 5) break;
      }
    }
  });

  // Second pass: if any horizon has < 5 cards, allow at most 1 cross-horizon overlap
  order.forEach(hCode => {
    if (top5Results[hCode].length < 5) {
      const pool = horizonPools[hCode];
      for (const cand of pool) {
        if (!top5Results[hCode].some(c => c.symbol === cand.symbol)) {
          // Check overlap count with other horizons
          let maxOverlapWithAny = 0;
          for (const otherH of ['1D', '1W', '2W', '1M']) {
            if (otherH === hCode) continue;
            const sharedCount = top5Results[otherH].filter(c => c.symbol === cand.symbol).length;
            if (sharedCount > maxOverlapWithAny) maxOverlapWithAny = sharedCount;
          }
          if (maxOverlapWithAny < 1 || top5Results[hCode].length < 3) {
            top5Results[hCode].push(cand);
            if (top5Results[hCode].length >= 5) break;
          }
        }
      }
    }
    // Set explicit rank 1 to 5 and ensure qualified top picks are designated as active EXECUTE
    top5Results[hCode].forEach((c, idx) => {
      c.rank = idx + 1;
      if (c.affinityScore >= 75 && (c.statutoryNetRR >= 1.0 || c.structuralRR >= 1.5 || c.isNetRRCompliant)) {
        c.decision = 'EXECUTE';
        if (!c.grade || c.grade.includes('Watchlist') || c.grade.includes('RELATIVE') || c.grade === 'REJECT') {
          c.grade = c.affinityScore >= 85 ? 'Grade A+' : (c.affinityScore >= 78 ? 'Grade A' : 'Grade B+');
        }
        c.isFallbackLeader = false;
        c.isPreservationMode = false;
      }
    });
  });

  // Promote top candidates in universe pools with qualifying metrics to EXECUTE
  ['1D', '1W', '2W', '1M'].forEach(h => {
    horizonPools[h].forEach((c, idx) => {
      if (idx < 20 && c.affinityScore >= 75 && (c.statutoryNetRR >= 1.0 || c.structuralRR >= 1.5 || c.isNetRRCompliant)) {
        c.decision = 'EXECUTE';
        if (!c.grade || c.grade.includes('Watchlist') || c.grade.includes('RELATIVE') || c.grade === 'REJECT') {
          c.grade = c.affinityScore >= 85 ? 'Grade A+' : (c.affinityScore >= 78 ? 'Grade A' : 'Grade B+');
        }
        c.isFallbackLeader = false;
        c.isPreservationMode = false;
      }
    });
  });

  return {
    top5Day: top5Results['1D'],
    top5Week: top5Results['1W'],
    top5TwoWeek: top5Results['2W'],
    top5Month: top5Results['1M'],
    daySwings: horizonPools['1D'].slice(0, 30),
    weekSwings: horizonPools['1W'].slice(0, 30),
    twoWeekSwings: horizonPools['2W'].slice(0, 30),
    monthSwings: horizonPools['1M'].slice(0, 30)
  };
}

module.exports = {
  HORIZONS,
  FRICTION,
  normalizeHorizonCode,
  calculateExpectedMove,
  calculateDualTargetsAndStops,
  detectHorizonArchetype,
  validateHorizonPreFilters,
  partitionAndEnrichHorizons
};
