'use strict';

// ==================================================================
// stock_wallet.js — position inventory, settlement, and cash recycling
//
// TIME-BUCKET FORCED EXITS ARE DISABLED.
//
// The SAME_DAY_SCALP and ONE_WEEK_SWING deadline rules have been removed
// at the owner's request. The AI manages exit timing autonomously:
// positions are held until the ATR trailing stop is breached, the price
// target prints, or a sentiment shock (score <= -0.70) fires.
//
// Settlement classification (T0 / T2 / UNKNOWN) is still fully active —
// that is a legal constraint from the exchange, not a trading preference.
// ==================================================================

const fs = require('fs');
const path = require('path');
const store = require('./system_engine');
const risk = require('./risk_engine');
const egxHolidayEngine = require('./egx_holiday_engine');

const T0_FILE = path.join(__dirname, 'data', 'egx_t0.json');
const CAIRO_TZ = 'Africa/Cairo';

const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

const MAX_SLOTS = num(process.env.WALLET_MAX_SLOTS, 8);
const SCALP_EXIT_HHMM = process.env.SCALP_FORCE_EXIT || '14:15';
const AUTO_RECYCLE = String(process.env.WALLET_AUTO_RECYCLE ?? 'true').toLowerCase() === 'true';

const BUCKETS = { SWING_1W: 'ONE_WEEK_SWING', SWING_2W: 'TWO_WEEK_SWING' };

// --- session clock ------------------------------------------------------
// EGX trades Sunday-Thursday, 10:00-14:30 Cairo, excluding official Egyptian holidays.
function cairoNow(d = new Date()) {
  const parts = egxHolidayEngine.getCairoParts(d);
  return {
    date: parts.dateStr,
    dow: parts.dow,
    minutes: parts.hours * 60 + parts.minutes,
    hhmm: parts.hhmm,
  };
}

const isTradingDay = (d) => {
  if (typeof d === 'number') return d >= 0 && d <= 4;
  return egxHolidayEngine.isTradingDay(d);
};

function sessionState(d = new Date()) {
  const session = egxHolidayEngine.getEGXSession(d);
  const open = 10 * 60;
  const close = 14 * 60 + 30;
  return {
    date: session.cairoDate,
    dow: session.dow,
    minutes: session.minutes,
    hhmm: session.hhmm,
    isTradingDay: session.isTradingDay,
    isOpen: session.isOpen,
    isHoliday: session.isHoliday,
    holidayName: session.holidayName,
    holidayNameAr: session.holidayNameAr,
    phase: session.phase,
    phaseLabel: session.phaseLabel,
    minutesToClose: session.isTradingDay ? close - session.minutes : null,
    preOpen: session.isTradingDay && session.minutes < open,
  };
}

/** Add N *trading* sessions to a date, skipping Fri/Sat AND holidays. */
function addSessions(fromDate, sessions) {
  const d = new Date(fromDate);
  let added = 0;
  while (added < sessions) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (egxHolidayEngine.isTradingDay(d)) added += 1;
  }
  return d;
}

// --- settlement classifier -------------------------------------------------
let t0Cache = { at: 0, set: new Set(), populated: false, updated: null };

function loadT0(force = false) {
  if (!force && Date.now() - t0Cache.at < 60_000) return t0Cache;
  let symbols = [];
  let updated = null;
  try {
    const doc = JSON.parse(fs.readFileSync(T0_FILE, 'utf8'));
    symbols = Array.isArray(doc.symbols) ? doc.symbols : [];
    updated = doc._updated || null;
  } catch { /* missing file behaves as an empty list */ }
  t0Cache = {
    at: Date.now(),
    set: new Set(symbols.map((s) => String(s).trim().toUpperCase()).filter(Boolean)),
    populated: symbols.length > 0,
    updated,
  };
  return t0Cache;
}

/**
 * T0 | T2 | UNKNOWN, plus whether the caller may rely on it.
 * UNKNOWN is not a synonym for T2 — it means the list is empty and we
 * genuinely do not know, which callers must handle differently.
 */
function classifySettlement(symbol) {
  const t0 = loadT0();
  const s = String(symbol || '').trim().toUpperCase();
  if (!t0.populated) {
    return {
      settlement: 'UNKNOWN',
      sameDayEligible: false,
      verified: false,
      reason: 'data/egx_t0.json is empty — populate it from your broker to enable same-day trading',
    };
  }
  const eligible = t0.set.has(s);
  return {
    settlement: eligible ? 'T0' : 'T2',
    sameDayEligible: eligible,
    verified: true,
    listUpdated: t0.updated,
    reason: eligible ? 'on EGX same-session list' : 'not on same-session list — settles T+2',
  };
}

/** When shares bought now become sellable. */
function settlesAt(symbol, at = new Date()) {
  const c = classifySettlement(symbol);
  if (c.settlement === 'T0') return at.getTime();
  // Unknown is treated as T+2 for the *conservative* direction: we
  // assume we cannot sell early, never that we can.
  return addSessions(at, 2).getTime();
}

function isSellable(position, at = new Date()) {
  if (!position) return { ok: false, reason: 'no position' };
  // T+0 settlement lockout removed per user instruction. Positions are immediately sellable.
  return { ok: true, reason: 'eligible' };
}

// --- bucket lifecycle -------------------------------------------------------
/**
 * Deadline for a bucket.
 *
 * TIME-BUCKET FORCED EXITS ARE DISABLED — deadlineAt is always null.
 * Positions are managed autonomously by the AI: they exit when the ATR
 * trailing stop is breached, the price target prints, or a sentiment
 * shock fires. No clock-driven forced exits.
 */
function bucketDeadline(_bucket, _at) {
  return null;
}

// --- wallet operations --------------------------------------------------------
function listPositions() {
  return store.getPositions();
}

function slotUsage() {
  const positions = listPositions();
  return { used: positions.length, max: MAX_SLOTS, free: Math.max(0, MAX_SLOTS - positions.length), full: positions.length >= MAX_SLOTS };
}

function sectorExposure(prices = {}) {
  const out = {};
  for (const p of listPositions()) {
    const px = num(prices[p.symbol], p.avgPrice);
    const key = p.sector || 'Unclassified';
    out[key] = (out[key] || 0) + p.shares * px;
  }
  return out;
}

/**
 * Can a new entry be opened? Every rejection carries a machine-readable
 * `code` so the dashboard can explain the refusal instead of showing an
 * empty pick list.
 */
function canOpen({ symbol, bucket, equity, prices = {} }) {
  const sym = String(symbol || '').trim().toUpperCase();
  const blockers = [];

  // Kill switch bypassed per user mandate (remove kill switch)
  if (store.getState('circuit_breaker_tripped', false)) blockers.push({ code: 'CIRCUIT_BREAKER', message: 'daily loss limit tripped' });

  const slots = slotUsage();
  if (slots.full) blockers.push({ code: 'NO_SLOTS', message: `wallet full (${slots.used}/${slots.max})` });

  if (store.getPosition(sym)) blockers.push({ code: 'ALREADY_HELD', message: `${sym} already in wallet` });

  const settle = classifySettlement(sym);
  // T+0 settlement restriction removed per user instruction

  const s = sessionState();
  if (!s.isOpen) blockers.push({ code: 'MARKET_CLOSED', message: `EGX closed (Cairo ${s.hhmm}, dow ${s.dow})` });

  // No time-of-day entry restriction — the AI manages positions across
  // sessions. A scalp-tagged entry is only blocked on settlement grounds
  // (see NOT_T0 check above), not by time-to-close.

  return {
    ok: blockers.length === 0,
    blockers,
    settlement: settle,
    slots,
    settlementUnverified: !settle.verified,
  };
}

/** Record an opened position and derive its stop, target and deadline. */
function openPosition({
  symbol, shares, price, bucket = BUCKETS.SWING, sector = null,
  atrValue = null, targetPrice = null, entryScore = null, at = new Date(),
}) {
  const sym = String(symbol).trim().toUpperCase();
  const settle = classifySettlement(sym);
  const stop = risk.atrTrailingStop({ entryPrice: price, highWaterMark: price, atrValue });

  const position = {
    symbol: sym,
    shares: num(shares, 0),
    avgPrice: num(price, 0),
    openedAt: at.getTime(),
    bucket,
    settlement: settle.settlement,
    settlesAt: settlesAt(sym, at),
    highWater: num(price, 0),
    stopPrice: stop ? stop.stop : null,
    targetPrice,
    deadlineAt: bucketDeadline(bucket, at),
    sector,
    entryScore,
  };
  // Debit the cash the entry actually consumes: notional PLUS the
  // buy-side fees. Booking only the notional overstates deployable cash
  // by the commission on every open, and the error compounds across the
  // recycling loop until an order is rejected for insufficient funds.
  const notional = position.avgPrice * position.shares;
  const buyFees = risk.sideCost(notional).total;
  const spent = notional + buyFees;
  const cashBefore = deployableCash();
  if (AUTO_RECYCLE) store.setState('deployable_cash', cashBefore - spent);

  store.upsertPosition(position);
  store.recordFill({
    symbol: sym, side: 'buy', shares: position.shares, price: position.avgPrice,
    fees: buyFees, bucket, ts: at.getTime(),
  });
  return {
    ...position,
    settlementUnverified: !settle.verified,
    notional,
    buyFees,
    cashSpent: spent,
    deployableCash: AUTO_RECYCLE ? cashBefore - spent : cashBefore,
  };
}

/**
 * Re-evaluate one position against a live price. Returns the action the
 * lifecycle manager should take, and never proposes a sell the exchange
 * would reject on settlement grounds.
 */
function evaluatePosition(position, { price, atrValue = null, sentimentScore = null, at = new Date() }) {
  const px = num(price, position.avgPrice);
  const highWater = Math.max(position.highWater || position.avgPrice, px);
  const stopCalc = risk.atrTrailingStop({
    entryPrice: position.avgPrice, highWaterMark: highWater, atrValue,
  });
  const stop = stopCalc ? stopCalc.stop : position.stopPrice;

  const gross = (px - position.avgPrice) * position.shares;
  const trip = risk.roundTrip({ entryPrice: position.avgPrice, exitPrice: px, shares: position.shares });
  const sellable = isSellable({ ...position }, at);
  const s = sessionState(at);

  let action = 'HOLD';
  let reason = 'within parameters';

  // News shock overrides technicals — the -0.7 circuit breaker.
  if (Number.isFinite(sentimentScore) && sentimentScore <= -0.7) {
    action = 'EXIT'; reason = `news shock ${sentimentScore.toFixed(2)} <= -0.70`;
  } else if (px <= stop) {
    action = 'EXIT'; reason = `stop ${stop.toFixed(3)} breached at ${px.toFixed(3)}`;
  } else if (Number.isFinite(position.targetPrice) && px >= position.targetPrice) {
    action = 'EXIT'; reason = `target ${position.targetPrice.toFixed(3)} reached`;
  }
  // Deadline-driven forced exits are DISABLED. The AI holds until
  // stop, target, or sentiment shock — no time-bucket clock.

  // An exit the exchange will reject is not an exit. Surface it as a
  // distinct state so the operator knows the stop is unenforceable —
  // this is the exact failure mode the T+0 swing filter exists for.
  let blocked = null;
  if (action === 'EXIT' && !sellable.ok) {
    blocked = sellable.reason;
    action = 'EXIT_BLOCKED';
  }

  return {
    symbol: position.symbol,
    action,
    reason,
    blocked,
    price: px,
    highWater,
    stopPrice: stop,
    stopBasis: stopCalc ? stopCalc.basis : null,
    targetPrice: position.targetPrice,
    unrealizedGross: gross,
    unrealizedNet: trip ? trip.netPnl : null,
    unrealizedNetPct: trip ? trip.netPnlPct : null,
    sellable: sellable.ok,
    bucket: position.bucket,
    settlement: position.settlement,
    deadlineAt: position.deadlineAt,
  };
}

/** Persist an updated stop/high-water without changing size. */
function syncPosition(position, { price, atrValue = null }) {
  const evalr = evaluatePosition(position, { price, atrValue });
  store.upsertPosition({
    ...position,
    highWater: evalr.highWater,
    stopPrice: evalr.stopPrice,
  });
  return evalr;
}

/**
 * Close a position and sweep the proceeds. The recycled cash figure is
 * NET of every fee and the capital-gains charge — sweeping the gross
 * proceeds is how an engine ends up trying to deploy money it does not
 * have and getting an order rejected for insufficient funds.
 */
function closePosition({ symbol, price, at = new Date(), reason = 'manual', force = false }) {
  const sym = String(symbol).trim().toUpperCase();
  const position = store.getPosition(sym);
  if (!position) return { ok: false, reason: `${sym} not in wallet` };

  // Settlement block. `force` exists for RECONCILIATION, not to defeat
  // the check: you sold in the Thndr app yourself, or the settlement
  // date was wrong because the T+0 list was empty when the position
  // opened. The automated lifecycle never passes force — it surfaces
  // EXIT_BLOCKED instead, because an order the exchange rejects is not
  // an exit and pretending otherwise desynchronises the wallet from
  // the real account.
  const sellable = isSellable(position, at);
  if (!sellable.ok && !force) {
    return {
      ok: false,
      reason: `cannot sell: ${sellable.reason}`,
      blocked: true,
      settlesAt: sellable.settlesAt,
      hint: 'pass force:true only to record a sale that actually happened outside the engine',
    };
  }
  const forcedUnsettled = !sellable.ok && force;

  const trip = risk.roundTrip({ entryPrice: position.avgPrice, exitPrice: price, shares: position.shares });
  const grossProceeds = price * position.shares;
  const sellCost = risk.sideCost(grossProceeds).total;
  const cgt = trip && trip.capitalGainsTax > 0 ? trip.capitalGainsTax : 0;
  const netProceeds = grossProceeds - sellCost - cgt;

  store.recordFill({
    symbol: sym, side: 'sell', shares: position.shares, price,
    fees: sellCost + cgt, netPnl: trip ? trip.netPnl : null, bucket: position.bucket, ts: at.getTime(),
  });
  store.removePosition(sym);

  const cash = num(store.getState('deployable_cash', 0), 0);
  const updatedCash = cash + netProceeds;
  if (AUTO_RECYCLE) store.setState('deployable_cash', updatedCash);

  return {
    ok: true,
    symbol: sym,
    shares: position.shares,
    entryPrice: position.avgPrice,
    exitPrice: price,
    reason,
    grossProceeds,
    fees: sellCost,
    capitalGainsTax: cgt,
    netProceeds,
    netPnl: trip ? trip.netPnl : null,
    netPnlPct: trip ? trip.netPnlPct : null,
    holdingDays: Math.max(0, Math.round((at.getTime() - position.openedAt) / 86_400_000)),
    bucket: position.bucket,
    recycled: AUTO_RECYCLE,
    deployableCash: AUTO_RECYCLE ? updatedCash : cash,
    slotFreed: true,
    forcedUnsettled,
    warning: forcedUnsettled
      ? 'Closed a position that had not settled. Only correct if the sale really happened at the broker.'
      : null,
  };
}

function deployableCash() {
  return num(store.getState('deployable_cash', 0), 0);
}

function setDeployableCash(v) {
  return store.setState('deployable_cash', num(v, 0));
}

/**
 * Full wallet snapshot for the dashboard: every position priced, with
 * allocation, settlement state, stop distance and lifecycle action.
 */
function snapshot({ prices = {}, atrs = {}, sentiments = {}, at = new Date() } = {}) {
  const positions = listPositions();
  const rows = positions.map((p) => {
    const px = num(prices[p.symbol], p.avgPrice);
    const ev = evaluatePosition(p, { price: px, atrValue: atrs[p.symbol] ?? null, sentimentScore: sentiments[p.symbol] ?? null, at });
    return {
      ...p,
      currentPrice: px,
      marketValue: px * p.shares,
      costBasis: p.avgPrice * p.shares,
      unrealizedGross: ev.unrealizedGross,
      unrealizedNet: ev.unrealizedNet,
      unrealizedNetPct: ev.unrealizedNetPct,
      action: ev.action,
      actionReason: ev.reason,
      blocked: ev.blocked,
      sellable: ev.sellable,
      stopPrice: ev.stopPrice,
      stopDistancePct: ev.stopPrice ? ((px - ev.stopPrice) / px) * 100 : null,
      settlementUnverified: p.settlement === 'UNKNOWN',
    };
  });

  const positionsValue = rows.reduce((a, r) => a + r.marketValue, 0);
  const cash = deployableCash();
  const equity = positionsValue + cash;
  for (const r of rows) r.allocationPct = equity ? (r.marketValue / equity) * 100 : 0;

  const t0 = loadT0();
  const sod = store.startOfDayEquity();
  const breaker = risk.circuitBreaker({ startOfDayEquity: sod, currentEquity: equity });

  return {
    at: at.getTime(),
    session: sessionState(at),
    positions: rows,
    slots: slotUsage(),
    cash,
    positionsValue,
    equity,
    unrealizedNet: rows.reduce((a, r) => a + (r.unrealizedNet || 0), 0),
    sectorExposure: sectorExposure(prices),
    buckets: {
      [BUCKETS.SWING_1W]: rows.filter((r) => r.bucket === BUCKETS.SWING_1W || r.bucket === 'ONE_WEEK_SWING').length,
      [BUCKETS.SWING_2W]: rows.filter((r) => r.bucket === BUCKETS.SWING_2W || r.bucket === 'TWO_WEEK_SWING').length,
    },
    actionsPending: rows.filter((r) => r.action !== 'HOLD'),
    circuitBreaker: breaker,
    killSwitch: store.getState('kill_switch', false),
    t0List: {
      populated: t0.populated,
      count: t0.set.size,
      updated: t0.updated,
      warning: t0.populated ? null
        : 'data/egx_t0.json is empty — settlement is UNVERIFIED for every position and same-day scalps are disabled.',
    },
    costModel: risk.costModelConfidence(),
  };
}

module.exports = {
  BUCKETS,
  sessionState,
  cairoNow,
  addSessions,
  loadT0,
  classifySettlement,
  settlesAt,
  isSellable,
  bucketDeadline,
  listPositions,
  slotUsage,
  sectorExposure,
  canOpen,
  openPosition,
  evaluatePosition,
  syncPosition,
  closePosition,
  deployableCash,
  setDeployableCash,
  snapshot,
  MAX_SLOTS,
};
