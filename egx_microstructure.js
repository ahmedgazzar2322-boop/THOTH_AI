'use strict';

// ==================================================================
// egx_microstructure.js — EGX Microstructure, Regulatory & Order Layer
//
// Calibrated specifically to Egyptian Exchange (EGX) trading mechanisms:
// 1. Randomized Closing Allocation & Auction Uncross Detection (09:50–10:00 AM & 02:25–02:30 PM)
// 2. Trade-At-Close (TAC) Session Neutralizer (02:15–02:30 PM Cairo)
// 3. SME / Tamayuz Dual-Band Price Limit Boundaries (±10% vs ±20%)
// 4. EGX Legal Discrete Tick Increment Quantization (0.001, 0.01, 0.05 EGP)
// 5. Synthetic Aggressive Limit IOC Stop Order Generator (No Server-Side Stops)
// 6. T+0 Settlement & Broker Intraday Quota Verifier
// ==================================================================

const isNum = (v) => Number.isFinite(Number(v));
const num = (v) => (isNum(v) ? Number(v) : null);

// Known SME / Tamayuz Platform Tickers (Governed by strict ±10% daily limit)
const TAMAYUZ_TICKERS = new Set([
  'GGRN', 'VERT', 'BIGP', 'ICMI', 'KRTE', 'BIRD', 'AMER', 'MENA', 'RREI', 'ELSH', 'MIPH', 'ARAB'
]);

/**
 * Returns Cairo local time components.
 */
function getCairoTime(date = new Date()) {
  // Format to Africa/Cairo timezone
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
    weekday: 'short',
  }).formatToParts(date);

  const p = {};
  for (const part of parts) {
    p[part.type] = part.value;
  }
  const hours = parseInt(p.hour, 10);
  const minutes = parseInt(p.minute, 10);
  const seconds = parseInt(p.second, 10);
  const totalMinutes = hours * 60 + minutes;
  const isWeekend = p.weekday === 'Fri' || p.weekday === 'Sat';

  return { hours, minutes, seconds, totalMinutes, isWeekend, weekday: p.weekday };
}

/**
 * 1. Evaluates current EGX Market Session and Phase.
 * Prevents execution during auction bluffing and TAC freezes.
 */
function evaluateSessionPhase(date = new Date()) {
  const { totalMinutes, isWeekend, hours, minutes, seconds } = getCairoTime(date);

  // Egypt Exchange Hours: 10:00 AM to 02:30 PM Cairo, Sunday through Thursday
  // Pre-Open Discovery Auction: 09:30 AM to 10:00 AM (Randomized close 09:50 - 10:00 AM)
  // Continuous Trading: ~10:00 AM to 02:15 PM
  // Pre-Close Auction: 02:15 PM to 02:25 PM (Randomized close 02:25 - 02:30 PM)
  // Trade-At-Close (TAC): Post uncross to 02:30 PM

  if (isWeekend) {
    return {
      phase: 'CLOSED_WEEKEND',
      canScan: true,
      canExecute: false,
      reason: 'Egyptian Exchange is closed on Friday and Saturday',
      freezeBreakouts: true,
    };
  }

  // Pre-Open Auction (09:30 to 10:00 AM => 570 to 600 mins)
  if (totalMinutes >= 570 && totalMinutes < 600) {
    const inRandomUncross = totalMinutes >= 590; // 09:50 to 10:00 AM
    return {
      phase: inRandomUncross ? 'PRE_OPEN_RANDOM_UNCROSS' : 'PRE_OPEN_AUCTION',
      canScan: true,
      canExecute: false,
      reason: inRandomUncross
        ? 'Randomized pre-open uncross active (09:50-10:00 AM). Do NOT route market orders; IOP is unstable.'
        : 'Pre-open discovery auction active. Indicative Opening Price is non-binding.',
      freezeBreakouts: true,
      inRandomUncross,
    };
  }

  // Morning Continuous Stabilization Window (10:00 to 10:05 AM => 600 to 605 mins)
  if (totalMinutes >= 600 && totalMinutes < 605) {
    return {
      phase: 'MORNING_STABILIZATION',
      canScan: true,
      canExecute: false,
      reason: 'Awaiting post-auction continuous matching stabilization (10:00–10:05 AM).',
      freezeBreakouts: true,
    };
  }

  // Midday Siesta Lull (11:30 AM to 01:00 PM => 690 to 780 mins)
  if (totalMinutes >= 690 && totalMinutes < 780) {
    return {
      phase: 'CONTINUOUS_SIESTA',
      canScan: true,
      canExecute: true,
      reason: 'Midday liquidity lull. Volume-weighted sampling required to prevent false breakouts.',
      freezeBreakouts: false,
      isMiddayLull: true,
    };
  }

  // Pre-Close Auction & TAC Session (02:15 PM to 02:30 PM => 855 to 870 mins)
  if (totalMinutes >= 855 && totalMinutes <= 870) {
    return {
      phase: 'TRADE_AT_CLOSE_FREEZE',
      canScan: true,
      canExecute: false,
      reason: 'Trade-At-Close (TAC) session or Pre-Close Auction. Trades execute at static VWAP; all momentum logic frozen.',
      freezeBreakouts: true,
    };
  }

  // Continuous Trading (10:05 AM to 02:15 PM => 605 to 855 mins)
  if (totalMinutes >= 605 && totalMinutes < 855) {
    return {
      phase: 'CONTINUOUS_REGULAR',
      canScan: true,
      canExecute: true,
      reason: 'Standard continuous double-auction matching.',
      freezeBreakouts: false,
    };
  }

  // After-hours / Pre-market
  return {
    phase: 'CLOSED_AFTER_HOURS',
    canScan: true,
    canExecute: false,
    reason: `Exchange closed (Time: ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} Cairo).`,
    freezeBreakouts: true,
  };
}

/**
 * 2. Identifies Legal Price Bands & Circuit Limits for Ticker.
 * Handles Main Market (±20%) vs Tamayuz / SME Market (±10%).
 */
function getExchangeLimits(symbol, lastClosePrice) {
  const sym = String(symbol || '').toUpperCase().trim();
  const isTamayuz = TAMAYUZ_TICKERS.has(sym);
  const p = num(lastClosePrice) || 0;

  // EGX Main Market: ±20% daily limit with 10-minute temporary halt at ±10%
  // Tamayuz / NileX SME: Strict, non-negotiable ±10% daily limit with no +20% expansion
  const maxDailyGainPct = isTamayuz ? 10.0 : 20.0;
  const maxDailyLossPct = isTamayuz ? -10.0 : -20.0;
  const circuitBreakerHaltPct = 10.0;

  // Realistic Maximum Single-Day Target (Factoring in friction and probability decay)
  // Even if legal limit is +10% or +20%, institutional expected 1-day gain rarely exceeds 40% of limit
  const maxRealisticSingleDayTargetPct = isTamayuz ? 4.0 : 6.0;

  const ceilingPrice = p > 0 ? roundToTick(p * (1 + maxDailyGainPct / 100), 'down') : null;
  const floorPrice = p > 0 ? roundToTick(p * (1 + maxDailyLossPct / 100), 'up') : null;

  return {
    symbol: sym,
    marketTier: isTamayuz ? 'TAMAYUZ_SME' : 'MAIN_MARKET',
    isTamayuz,
    maxDailyGainPct,
    maxDailyLossPct,
    circuitBreakerHaltPct,
    maxRealisticSingleDayTargetPct,
    ceilingPrice,
    floorPrice,
  };
}

/**
 * 3. EGX Legal Tick Increment Rounding.
 *
 * EGX Mandated Ticks:
 *   - Price < 2.00 EGP: 0.001 EGP
 *   - 2.00 <= Price <= 100.00 EGP: 0.01 EGP
 *   - Price > 100.00 EGP: 0.05 EGP
 *
 * @param {number} price
 * @param {'nearest'|'up'|'down'} direction
 * @returns {number} Legally rounded price
 */
function roundToTick(price, direction = 'nearest') {
  const p = num(price);
  if (p === null || p <= 0) return 0;

  let tickStep = 0.01;
  let decimals = 2;

  if (p < 2.0) {
    tickStep = 0.001;
    decimals = 3;
  } else if (p > 100.0) {
    tickStep = 0.05;
    decimals = 2;
  }

  let steps;
  if (direction === 'up') {
    steps = Math.ceil(p / tickStep);
  } else if (direction === 'down') {
    steps = Math.floor(p / tickStep);
  } else {
    steps = Math.round(p / tickStep);
  }

  return Number((steps * tickStep).toFixed(decimals));
}

/**
 * Get discrete tick size for a given price.
 */
function getTickSize(price) {
  const p = num(price);
  if (p === null || p <= 0) return 0.01;
  if (p < 2.0) return 0.001;
  if (p > 100.0) return 0.05;
  return 0.01;
}

const getLegalTick = getTickSize;

/**
 * Round stop-loss price away from market price to prevent noise-based premature triggers.
 * - For SELL stop-loss (long position): Floor to legal tick (round down, away from price).
 * - For BUY stop-loss (short position): Ceil to legal tick (round up, away from price).
 */
function roundStopToTick(price, side = 'SELL') {
  return roundToTick(price, side === 'SELL' ? 'down' : 'up');
}

/**
 * Round take-profit target price toward conservative fill.
 * - For SELL take-profit (long position): Floor to legal tick (round down, conservative).
 * - For BUY take-profit (short position): Ceil to legal tick (round up, conservative).
 */
function roundTargetToTick(price, side = 'SELL') {
  return roundToTick(price, side === 'SELL' ? 'down' : 'up');
}


/**
 * 4. Synthetic Aggressive Limit IOC Stop Order Generator.
 *
 * The EGX matching engine does not support native server-side Stop-Loss Market orders.
 * To exit immediately without getting trapped in queue or swept on market orders:
 * Route Aggressive Limit Order: P_order = P_bid - (2 * TickStep) with Immediate-or-Cancel (IOC) flag.
 */
function createSyntheticStopOrder({ symbol, stopPrice, currentBid, quantity }) {
  const sym = String(symbol || '').toUpperCase().trim();
  const stop = num(stopPrice) || 0;
  const bid = num(currentBid) || stop;
  const qty = Math.max(1, Math.floor(num(quantity) || 1));

  const tickStep = getTickSize(bid);
  // Place aggressive limit 2 ticks below current bid to cross spread and achieve immediate fill
  const aggressiveLimitPrice = roundToTick(bid - 2 * tickStep, 'down');

  return {
    symbol: sym,
    orderType: 'SYNTHETIC_AGGRESSIVE_LIMIT_IOC',
    triggerPrice: stop,
    limitPrice: aggressiveLimitPrice,
    quantity: qty,
    timeInForce: 'IOC', // Immediate-or-Cancel
    exchangeInstruction: `AGGRESSIVE_LIMIT_IOC: Sweep bid book down to ${aggressiveLimitPrice} EGP`,
    protectionDescription: 'Emulates missing server-side stop-market order without unbounded spread slippage',
  };
}

/**
 * 5. T+0 Settlement & Broker Lending Quota Verifier.
 */
function verifyT0Settlement({ symbol, hasT0Clearance = true, brokerQuotaAvailablePct = 100 }) {
  const sym = String(symbol || '').toUpperCase().trim();
  const isTamayuz = TAMAYUZ_TICKERS.has(sym);

  // SME Tamayuz stocks generally do not have same-day T+0 clearance
  if (isTamayuz) {
    return {
      allowedT0: false,
      reason: 'Tamayuz SME platform equities trade under strict T+2 settlement. Same-day intraday liquidation is disabled by exchange rules.',
      maxHoldingHorizon: 'MULTI_DAY_SWING',
    };
  }

  if (!hasT0Clearance) {
    return {
      allowedT0: false,
      reason: 'Account or asset lacks T+0 same-day settlement endorsement.',
      maxHoldingHorizon: 'T_PLUS_2_SWING',
    };
  }

  if (brokerQuotaAvailablePct < 15) {
    return {
      allowedT0: false,
      reason: `Broker intraday lending quota nearly exhausted (${brokerQuotaAvailablePct}% remaining). Risk of forced T+2 rollover.`,
      maxHoldingHorizon: 'CONSERVATIVE_HOLD',
    };
  }

  return {
    allowedT0: true,
    reason: 'Asset and broker quota cleared for T+0 intraday execution.',
    maxHoldingHorizon: 'INTRADAY_OR_SWING',
  };
}

function getLegalLimitPct(symbol) {
  const limits = getExchangeLimits(symbol);
  return limits ? limits.maxDailyGainPct : 20.0;
}

function isTACWindow(date = new Date()) {
  const session = evaluateSessionPhase(date);
  return session.phase === 'TRADE_AT_CLOSE_FREEZE';
}

module.exports = {
  TAMAYUZ_TICKERS,
  getCairoTime,
  evaluateSessionPhase,
  getExchangeLimits,
  getLegalLimitPct,
  roundToTick,
  roundStopToTick,
  roundTargetToTick,
  getTickSize,
  getLegalTick,
  createSyntheticStopOrder,
  routeSyntheticStopOrder: createSyntheticStopOrder,
  isTACWindow,
  verifyT0Settlement,
};

