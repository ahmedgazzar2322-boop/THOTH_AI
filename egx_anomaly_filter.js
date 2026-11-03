'use strict';

// ==================================================================
// egx_anomaly_filter.js — Frontier Market Anomaly, Order Flow & Macro Shield
//
// Specialized anomaly sieves for EGX:
// 1. Lit Tape Sanitizer (OPR Off-Market Block Trade Stripping)
// 2. Semi-Annual Index Rebalancing Filter (MSCI / FTSE / EGX30 Reviews in Feb & Aug)
// 3. Pre-Close Tape-Painting & Spoofing Detector (Last 15 minutes volume surge)
// 4. Broker Margin Liquidation Cascade Detector (11:30 AM & 01:45 PM waves)
// 5. EGX30 Systemic Index Trend Alignment Filter (Suppresses buys during index drops)
// ==================================================================

const isNum = (v) => Number.isFinite(Number(v));
const num = (v) => (isNum(v) ? Number(v) : null);

// Primary High-Liquidity Large-Caps targeted by broker margin liquidation desks
const MARGIN_TARGET_LARGE_CAPS = new Set(['TMGH', 'COMI', 'ETEL', 'EKHO', 'SWDY', 'MFPC', 'ABUK', 'HRHO']);

/**
 * 1. Lit Tape Sanitizer: Checks if a trade or volume cluster is a non-continuous OPR block deal.
 * OPR (Off-Order-Book) trades are pre-arranged institutional/family transfers and distort RVol.
 */
function sanitizeVolume({ totalVolume, oprVolume = 0, isBlockDeal = false }) {
  const tot = Math.max(0, num(totalVolume) || 0);
  const opr = Math.max(0, num(oprVolume) || 0);

  const litVolume = isBlockDeal ? 0 : Math.max(0, tot - opr);
  const oprContaminationPct = tot > 0 ? (opr / tot) * 100 : 0;

  return {
    rawVolume: tot,
    litVolume,
    oprVolume: opr,
    isContaminated: oprContaminationPct > 15 || isBlockDeal,
    oprContaminationPct: Number(oprContaminationPct.toFixed(1)),
    sanitizedRVol: (baselineVolume) => {
      const b = num(baselineVolume);
      if (!b || b <= 0) return 1.0;
      return Number((litVolume / b).toFixed(2));
    },
  };
}

/**
 * 2. Semi-Annual Index Rebalancing Filter.
 * MSCI and FTSE rebalancings occur in February and August.
 * EGX30 / EGX70 periodic reviews take place in January/February and July/August.
 */
function checkIndexRebalanceWindow(date = new Date()) {
  const month = date.getUTCMonth(); // 0-indexed: 1 = Feb, 7 = Aug
  const day = date.getUTCDate();

  // Review execution windows usually concentrate in the final 10 days of Feb and Aug
  const isFebReview = month === 1 && day >= 15;
  const isAugReview = month === 7 && day >= 15;
  const isRebalanceWindow = isFebReview || isAugReview;

  return {
    isRebalanceWindow,
    reviewPeriod: isFebReview ? 'FEBRUARY_SEMI_ANNUAL_REVIEW' : isAugReview ? 'AUGUST_SEMI_ANNUAL_REVIEW' : 'NORMAL_PERIOD',
    guidance: isRebalanceWindow
      ? 'Active passive benchmark rebalancing window. Closing auction volume surges reflect non-discretionary tracking, NOT smart accumulation.'
      : 'Standard market flow.',
  };
}

/**
 * 3. Pre-Close Tape-Painting Shield.
 * Flags manipulation where operators push prices in the final 15 minutes of continuous trading.
 */
function evaluateTapePainting({ dayVolume = 0, lateSessionVolume = 0, intradayPriceRangePct = 0, latePriceChangePct = 0 }) {
  const dayVol = Math.max(1, num(dayVolume) || 1);
  const lateVol = Math.max(0, num(lateSessionVolume) || 0);
  const lateVolRatio = (lateVol / dayVol) * 100;

  // If >45% of daily volume prints in the last 15 minutes without sustained intraday trend
  const isSuspiciousLatePump = lateVolRatio >= 45 && latePriceChangePct > 2.0 && intradayPriceRangePct < 3.0;

  return {
    isTapePainted: isSuspiciousLatePump,
    lateVolumeSharePct: Number(lateVolRatio.toFixed(1)),
    warning: isSuspiciousLatePump
      ? `High-risk tape painting: ${lateVolRatio.toFixed(1)}% of volume occurred in late session to artificially inflate closing VWAP.`
      : null,
  };
}

/**
 * 4. Broker Margin Liquidation Cascade Detector.
 * Warns against catching falling knives when brokers dump liquid large-caps to raise collateral.
 */
function checkMarginLiquidationRisk(symbol, cairoMinutes, changePct) {
  const sym = String(symbol || '').toUpperCase().trim();
  const isLiquidLargeCap = MARGIN_TARGET_LARGE_CAPS.has(sym);
  const chg = num(changePct) || 0;

  // Wave 1: 11:30 AM to 12:30 PM (690 to 750 mins)
  // Wave 2: 01:45 PM to 02:15 PM (825 to 855 mins)
  const isWave1 = cairoMinutes >= 690 && cairoMinutes <= 750;
  const isWave2 = cairoMinutes >= 825 && cairoMinutes <= 855;
  const inLiquidationHour = isWave1 || isWave2;

  const isCascading = isLiquidLargeCap && inLiquidationHour && chg < -1.2;

  return {
    symbol: sym,
    isMarginCascadeRisk: isCascading,
    liquidationWave: isWave1 ? 'MIDDAY_MARGIN_CALLS (11:30-12:30)' : isWave2 ? 'AFTERNOON_FORCED_DESK_DUMP (01:45-02:15)' : 'NONE',
    recommendation: isCascading
      ? `CAUTION: Broker margin liquidations active on ${sym}. Do NOT enter pullbacks during this administrative liquidation window.`
      : 'Normal order flow.',
  };
}

/**
 * 5. EGX30 Systemic Market Regime Sieve.
 * If broad market index is below its 20 EMA or down >0.75% on the day,
 * systemic cross-asset correlation increases, requiring downgrading of all aggressive buy alerts.
 */
function filterMarketRegime({ egx30ChangePct = 0, egx30Price = null, egx30Ema20 = null, breadth = null }) {
  const chg = num(egx30ChangePct) || 0;
  const price = num(egx30Price);
  const ema = num(egx30Ema20);
  const b = num(breadth);

  const isEmaBroken = price !== null && ema !== null && price < ema;
  const isHeavySelloff = chg <= -0.75;
  const isSevereCrash = chg <= -2.0;

  // Genuine Stage-2 Breakouts in Regime R1 (Bull Expansion when breadth >= 0.60) pass cleanly
  if (b !== null && b >= 0.60 && !isSevereCrash && chg > -1.2) {
    return {
      marketStatus: 'BULL_EXPANSION',
      allowExecution: true,
      scoreDampener: 1.0,
      overrideDecision: null,
      reason: `Bull Expansion Regime active (Market Breadth: ${(b * 100).toFixed(0)}% >= 60%). Genuine Stage-2 breakouts cleared for execution.`
    };
  }

  let marketStatus = 'HEALTHY';
  let allowExecution = true;
  let scoreDampener = 1.0;
  let overrideDecision = null;

  if (isSevereCrash) {
    marketStatus = 'SYSTEMIC_CRASH';
    allowExecution = false;
    scoreDampener = 0.50;
    overrideDecision = 'REJECT';
  } else if (isHeavySelloff || isEmaBroken) {
    marketStatus = 'BEAR_PRESSURE';
    allowExecution = false;
    scoreDampener = 0.80;
    overrideDecision = 'WATCHLIST_ONLY';
  }

  return {
    marketStatus,
    allowExecution,
    scoreDampener,
    overrideDecision,
    reason: isSevereCrash
      ? `EGX30 in severe intraday drawdown (${chg.toFixed(2)}%). All buy signals suppressed by portfolio kill switch.`
      : isHeavySelloff
      ? `EGX30 under pressure (${chg.toFixed(2)}%). High risk of systemic correlation drag; all picks downgraded to WATCHLIST.`
      : isEmaBroken
      ? 'EGX30 below 20-period EMA. Trend alignment filter active.'
      : 'EGX30 in positive / stable regime.',
  };
}

function stripOPRTransactions(totalVolume, oprVolume = 0, isBlockDeal = false) {
  if (totalVolume && typeof totalVolume === 'object') {
    return sanitizeVolume(totalVolume);
  }
  return sanitizeVolume({ totalVolume, oprVolume, isBlockDeal });
}

function detectTapePainting(candlesOrOpts) {
  if (Array.isArray(candlesOrOpts) && candlesOrOpts.length > 0) {
    const totVol = candlesOrOpts.reduce((acc, c) => acc + (c.volume || 0), 0);
    const lastVol = candlesOrOpts[candlesOrOpts.length - 1]?.volume || 0;
    const lastClose = candlesOrOpts[candlesOrOpts.length - 1]?.close || 1;
    const prevClose = candlesOrOpts[0]?.close || 1;
    const chg = ((lastClose - prevClose) / prevClose) * 100;
    const res = evaluateTapePainting({
      dayVolume: totVol,
      lateSessionVolume: lastVol,
      intradayPriceRangePct: Math.abs(chg),
      latePriceChangePct: chg,
    });
    return { ...res, isPainted: res.isTapePainted };
  }
  const res = evaluateTapePainting(candlesOrOpts || {});
  return { ...res, isPainted: res.isTapePainted };
}

function checkMarginLiquidationCascade(symbol = 'TMGH', cairoMinutes = null, changePct = 0) {
  let mins = cairoMinutes;
  if (mins === null) {
    const now = new Date();
    const utcHours = now.getUTCHours();
    const utcMinutes = now.getUTCMinutes();
    mins = (utcHours + 2) * 60 + utcMinutes;
  }
  const res = checkMarginLiquidationRisk(symbol, mins, changePct);
  const isLiquidationWindow = (mins >= 690 && mins <= 750) || (mins >= 825 && mins <= 855);
  return {
    ...res,
    isLiquidationWindow,
  };
}

function evaluateMarketRegimeEGX30(candlesOrOpts) {
  if (Array.isArray(candlesOrOpts) && candlesOrOpts.length > 1) {
    const last = candlesOrOpts[candlesOrOpts.length - 1];
    const prev = candlesOrOpts[candlesOrOpts.length - 2];
    const chg = prev?.close ? ((last.close - prev.close) / prev.close) * 100 : 0;
    return filterMarketRegime({ egx30ChangePct: chg, egx30Price: last.close });
  }
  return filterMarketRegime(candlesOrOpts || {});
}

module.exports = {
  MARGIN_TARGET_LARGE_CAPS,
  sanitizeVolume,
  stripOPRTransactions,
  checkIndexRebalanceWindow,
  evaluateTapePainting,
  detectTapePainting,
  checkMarginLiquidationRisk,
  checkMarginLiquidationCascade,
  filterMarketRegime,
  evaluateMarketRegimeEGX30,
};

