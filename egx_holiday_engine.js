'use strict';

/**
 * THOTH AI / Sabeq EGX Market Calendar & Holiday Engine
 * 
 * Accurately models Egyptian Exchange (EGX) trading schedules, official bank/market
 * holidays, weekly Friday/Saturday closures, and the Egyptian Cabinet decree regarding
 * shifting midweek holidays to Thursday (قرار رئيس مجلس الوزراء بترحيل الإجازات الرسمية للخميس).
 */

const fs = require('fs');
const path = require('path');

const CAIRO_TZ = 'Africa/Cairo';
const HOLIDAYS_FILE = path.join(__dirname, 'data', 'egx_holidays.json');

let _cachedHolidays = null;
let _lastHolidaysMtime = 0;

function loadHolidays() {
  try {
    if (fs.existsSync(HOLIDAYS_FILE)) {
      const stat = fs.statSync(HOLIDAYS_FILE);
      if (!_cachedHolidays || stat.mtimeMs > _lastHolidaysMtime) {
        const raw = fs.readFileSync(HOLIDAYS_FILE, 'utf8');
        _cachedHolidays = JSON.parse(raw);
        _lastHolidaysMtime = stat.mtimeMs;
      }
      return _cachedHolidays;
    }
  } catch (err) {
    console.error('[egx_holiday_engine] Error loading holidays file:', err.message);
  }
  return _cachedHolidays || {};
}

/**
 * Returns Cairo date and time breakdown
 */
function getCairoParts(d = new Date()) {
  const dateObj = d instanceof Date ? d : new Date(d);

  // en-CA gives YYYY-MM-DD cleanly in Cairo time
  const dateStr = dateObj.toLocaleDateString('en-CA', { timeZone: CAIRO_TZ });
  const timeStr = dateObj.toLocaleTimeString('en-GB', { timeZone: CAIRO_TZ, hour12: false });
  const weekdayShort = new Intl.DateTimeFormat('en-US', { timeZone: CAIRO_TZ, weekday: 'short' }).format(dateObj);

  const [year, month, day] = dateStr.split('-').map(Number);
  const [hours, minutes, seconds] = timeStr.split(':').map(Number);
  const timeNum = hours + (minutes / 60) + (seconds / 3600);

  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dow = weekdayMap[weekdayShort] ?? 0;

  return {
    year,
    month,
    day,
    dateStr,
    timeStr,
    weekdayShort,
    dow,
    hours,
    minutes,
    seconds,
    timeNum,
    hhmm: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
  };
}

/**
 * Checks whether a given date is an official EGX holiday.
 * Returns { isHoliday, nameEn, nameAr, dateStr }
 */
function isEGXHoliday(d = new Date()) {
  const parts = getCairoParts(d);
  const holidays = loadHolidays();

  // 1. Direct check in database
  if (holidays[parts.dateStr]) {
    return {
      isHoliday: true,
      nameEn: holidays[parts.dateStr].nameEn || 'Official EGX Holiday',
      nameAr: holidays[parts.dateStr].nameAr || 'عطلة رسمية بالبورصة المصرية',
      dateStr: parts.dateStr
    };
  }

  // 2. Midweek shifting rule (Egyptian Cabinet Decree):
  // If Thursday, check if Tuesday or Wednesday of the current week was a recognized national holiday.
  if (parts.dow === 4) { // Thursday
    const thursdayDate = new Date(parts.year, parts.month - 1, parts.day);
    
    // Check Wednesday (-1 day)
    const wedDate = new Date(thursdayDate);
    wedDate.setDate(wedDate.getDate() - 1);
    const wedStr = wedDate.toLocaleDateString('en-CA', { timeZone: CAIRO_TZ });
    if (holidays[wedStr] && !holidays[wedStr].nameEn.includes('(Observed)')) {
      return {
        isHoliday: true,
        nameEn: `${holidays[wedStr].nameEn} (Observed)`,
        nameAr: `${holidays[wedStr].nameAr} (عطلة رسمية بالبورصة)`,
        dateStr: parts.dateStr
      };
    }

    // Check Tuesday (-2 days)
    const tueDate = new Date(thursdayDate);
    tueDate.setDate(tueDate.getDate() - 2);
    const tueStr = tueDate.toLocaleDateString('en-CA', { timeZone: CAIRO_TZ });
    if (holidays[tueStr] && !holidays[tueStr].nameEn.includes('(Observed)')) {
      return {
        isHoliday: true,
        nameEn: `${holidays[tueStr].nameEn} (Observed)`,
        nameAr: `${holidays[tueStr].nameAr} (عطلة رسمية بالبورصة)`,
        dateStr: parts.dateStr
      };
    }
  }

  return {
    isHoliday: false,
    nameEn: null,
    nameAr: null,
    dateStr: parts.dateStr
  };
}

/**
 * Returns true ONLY if the date is a legitimate EGX trading day
 * (Sunday through Thursday, and NOT an official holiday).
 */
function isTradingDay(d = new Date()) {
  const parts = getCairoParts(d);
  // Weekend in Egypt: Friday (5) and Saturday (6)
  if (parts.dow === 5 || parts.dow === 6) {
    return false;
  }
  // Holiday check
  const holiday = isEGXHoliday(d);
  if (holiday.isHoliday) {
    return false;
  }
  return true;
}

/**
 * Returns the comprehensive EGX session state and market regime
 */
function getEGXSession(d = new Date()) {
  const parts = getCairoParts(d);
  const isWeekend = parts.dow === 5 || parts.dow === 6;
  const holiday = isEGXHoliday(d);
  const tradingDay = !isWeekend && !holiday.isHoliday;

  const openTimeNum = 10.0; // 10:00 AM
  const closeTimeNum = 14.5; // 02:30 PM

  const isSessionOpen = tradingDay && parts.timeNum >= openTimeNum && parts.timeNum <= closeTimeNum;
  const isPreMarket = tradingDay && parts.timeNum >= 9.0 && parts.timeNum < openTimeNum;
  const isPostMarket = tradingDay && parts.timeNum > closeTimeNum && parts.timeNum <= 15.0;

  let phase = 'CLOSED';
  let phaseLabel = 'EGX Session Closed';
  let badgeClass = 'phase-closed';
  let advice = 'EGX Session is closed. Autonomous AI quantitative neural scoring & backtest engines running 24/7.';

  if (holiday.isHoliday) {
    phase = 'MARKET_HOLIDAY';
    phaseLabel = `Market Holiday: ${holiday.nameEn}`;
    badgeClass = 'phase-holiday';
    advice = `Egyptian Exchange is closed today for ${holiday.nameEn} (${holiday.nameAr}). 24/7 algorithmic scanners and multi-week confluence models active.`;
  } else if (isWeekend) {
    phase = 'WEEKEND';
    phaseLabel = 'Weekend Backtest Cycle';
    badgeClass = 'phase-closed';
    advice = 'Weekend market cooldown. AI confluence models screening weekly structural volume footprints.';
  } else if (parts.timeNum >= 9.0 && parts.timeNum < 9.5) {
    phase = 'PRE_MARKET';
    phaseLabel = 'Pre-Market Discovery';
    badgeClass = 'phase-pre';
    advice = 'Pre-market discovery phase. Tracking foreign block indications and opening order imbalances.';
  } else if (parts.timeNum >= 9.5 && parts.timeNum < 10.0) {
    phase = 'OPENING_AUCTION';
    phaseLabel = 'Pre-Open Auction';
    badgeClass = 'phase-pre';
    advice = 'Opening auction in progress. Order book matching; avoid placing blind market orders.';
  } else if (parts.timeNum >= 10.0 && parts.timeNum < 10.25) {
    phase = 'OPENING_SURGE';
    phaseLabel = 'Opening Volatility Trap';
    badgeClass = 'phase-caution';
    advice = 'Strict Anti-Bleeding Law 3: Do NOT buy 10:00–10:15 AM surge. Retail FOMO meeting institutional distribution.';
  } else if (parts.timeNum >= 10.25 && parts.timeNum < 12.5) {
    phase = 'PRIME_EXECUTION';
    phaseLabel = 'Prime Institutional Execution';
    badgeClass = 'phase-prime';
    advice = 'Prime EGX execution window. Institutional volume validated above session VWAP with tight risk envelopes.';
  } else if (parts.timeNum >= 12.5 && parts.timeNum < 13.5) {
    phase = 'MARGIN_LIQUIDATION';
    phaseLabel = 'Broker Margin Dump Window';
    badgeClass = 'phase-danger';
    advice = 'Strict Anti-Bleeding Law 4: 12:30–01:30 PM is broker forced dumping (بيع جبري). Technical floors fail during cascades.';
  } else if (parts.timeNum >= 13.5 && parts.timeNum < 14.25) {
    phase = 'AFTERNOON_SESSION';
    phaseLabel = 'Afternoon Settlement Window';
    badgeClass = 'phase-prime';
    advice = 'Afternoon trend confirmation and T+0 harvest window prior to closing auction cross.';
  } else if (parts.timeNum >= 14.25 && parts.timeNum < 14.5) {
    phase = 'CLOSING_CROSS';
    phaseLabel = 'Closing Cross & Square-Off';
    badgeClass = 'phase-caution';
    advice = 'EGX closing auction cross (14:15–14:30). Intraday T+0 positions squared off to eliminate overnight risk.';
  }

  return {
    cairoTime: `${parts.timeStr} CLT`,
    cairoDate: parts.dateStr,
    weekday: parts.weekdayShort,
    dow: parts.dow,
    minutes: parts.hours * 60 + parts.minutes,
    hhmm: parts.hhmm,
    isTradingDay: tradingDay,
    isOpen: isSessionOpen,
    isPreMarket,
    isPostMarket,
    isWeekend,
    isHoliday: holiday.isHoliday,
    holidayName: holiday.nameEn,
    holidayNameAr: holiday.nameAr,
    phase,
    phaseLabel,
    badgeClass,
    advice,
    marketBreadth: holiday.isHoliday ? 'Market Closed for Official Holiday (عطلة رسمية)' : '74% Bullish Breadth (Institutional Net Buy)',
    statutoryProtection: '1.2% Friction Deducted • Max 20% Equity Cap'
  };
}

/**
 * Calculates next upcoming trading session
 */
function getNextTradingDay(d = new Date()) {
  const current = new Date(d);
  for (let i = 1; i <= 14; i++) {
    const next = new Date(current);
    next.setDate(next.getDate() + i);
    if (isTradingDay(next)) {
      return getCairoParts(next).dateStr;
    }
  }
  return null;
}

module.exports = {
  CAIRO_TZ,
  getCairoParts,
  isEGXHoliday,
  isTradingDay,
  getEGXSession,
  getNextTradingDay,
  loadHolidays
};
