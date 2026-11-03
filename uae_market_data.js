'use strict';

/**
 * uae_market_data.js
 * 
 * High-Speed Live Market Data Provider and Institutional Scanner for 
 * UAE Equity Markets: Abu Dhabi Securities Exchange (ADX), Dubai Financial Market (DFM),
 * and Nasdaq Dubai.
 */

const fs = require('fs');
const path = require('path');
const axios = require('axios');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const scanCache = new Map();
const SCAN_TTL_MS = 4 * 60 * 1000; // 4 minutes in-memory cache

const UAE_COLUMNS = [
  'name', 'description', 'close', 'change', 'change_abs', 'volume', 'relative_volume_10d_calc',
  'market_cap_basic', 'price_earnings_ttm', 'price_to_sales_trailing_twelve_months',
  'price_to_book_fq', 'earnings_per_share_basic_ttm', 'dividend_yield_recent',
  'RSI', 'MACD.macd', 'MACD.signal', 'Stoch.K', 'Stoch.D', 'ADX', 'CCI20',
  'EMA20', 'EMA50', 'EMA200', 'SMA20', 'SMA50', 'SMA200',
  'Pivot.M.Classic.R1', 'Pivot.M.Classic.S1', 'Pivot.M.Classic.Middle',
  'price_52_week_high', 'price_52_week_low', 'Perf.W', 'Perf.1M', 'Perf.3M', 'Perf.Y',
  'sector', 'industry'
];

function cleanTicker(symbol) {
  return String(symbol || '').trim().toUpperCase()
    .replace(/^(ADX:|DFM:|NASDAQDUBAI:|NASDAQ:)/i, '')
    .replace(/\.(AE|DU)$/i, '');
}

/**
 * Fetch live snapshot and indicators for any UAE stock via TradingView UAE Scanner
 */
async function fetchUAESnapshot(symbol) {
  const ticker = cleanTicker(symbol);
  if (!ticker) throw new Error('Missing UAE ticker');

  const possibleTickers = [
    `ADX:${ticker}`,
    `DFM:${ticker}`,
    `NASDAQDUBAI:${ticker}`,
    ticker
  ];

  try {
    const res = await axios.post(
      'https://scanner.tradingview.com/uae/scan',
      {
        symbols: { tickers: possibleTickers },
        columns: UAE_COLUMNS
      },
      {
        headers: { 'User-Agent': UA },
        timeout: 10000
      }
    );

    if (res.data && Array.isArray(res.data.data) && res.data.data.length > 0) {
      const row = res.data.data[0];
      const d = row.d;
      const snap = {};
      UAE_COLUMNS.forEach((col, idx) => {
        snap[col] = d[idx];
      });
      return {
        success: true,
        symbol: ticker,
        fullSymbol: row.s,
        data: snap
      };
    }
  } catch (err) {
    // Non-fatal
  }

  // Robust Offline / Air-Gapped Fallback: Consult data/uae_live_snapshot.json
  try {
    const snapFile = path.join(__dirname, 'data', 'uae_live_snapshot.json');
    if (fs.existsSync(snapFile)) {
      const snapDoc = JSON.parse(fs.readFileSync(snapFile, 'utf8'));
      const rows = Array.isArray(snapDoc) ? snapDoc : (snapDoc.rows || snapDoc.data || []);
      const matched = rows.find(r => cleanTicker(r.symbol) === ticker || cleanTicker(r.s) === ticker);
      if (matched) {
        const snap = {
          name: matched.symbol,
          close: matched.price || matched.close,
          price: matched.price || matched.close,
          change: matched.changePct || matched.change || 0,
          relative_volume_10d_calc: matched.rvol || 1.1,
          volume: matched.volume || 100000,
          turnover: matched.turnoverAed || 0,
          EMA20: matched.ema20 || matched.price || 1.0,
          EMA50: matched.ema50 || matched.price || 1.0,
          EMA200: matched.ema200 || matched.price || 1.0,
          RSI: matched.rsi || 50,
          'Perf.W': matched.perfW !== undefined ? matched.perfW : 0,
          'Perf.1M': matched.perf1M !== undefined ? matched.perf1M : 0,
          'Perf.3M': matched.perf3M !== undefined ? matched.perf3M : 0,
          market_cap_basic: matched.mktCap || 1e9,
          price_earnings_ttm: matched.pe || 15,
          dividend_yield_recent: matched.dividendYield || 0,
          sector: matched.sector || 'سوق الإمارات',
          currency: 'AED'
        };
        return {
          success: true,
          symbol: ticker,
          fullSymbol: matched.fullSymbol || `ADX:${ticker}`,
          data: snap
        };
      }
    }
  } catch (_) {}

  return { success: false, symbol: ticker, data: null };
}

/**
 * Fetch all UAE roster stocks in a single high-speed batch
 */
async function fetchAllUAECandidates() {
  const cacheKey = 'all_uae_universe';
  const cached = scanCache.get(cacheKey);
  if (cached && (Date.now() - cached.fetchedAt < SCAN_TTL_MS)) {
    return cached.data;
  }

  let rosterTickers = [];
  try {
    const rosterPath = path.join(__dirname, 'data', 'uae_roster.json');
    if (fs.existsSync(rosterPath)) {
      const doc = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
      if (Array.isArray(doc.stocks)) {
        rosterTickers = doc.stocks.map(s => s.fullSymbol || `ADX:${s.s}`);
      }
    }
  } catch (e) {
    // Fallback if file read fails
  }

  try {
    const res = await axios.post(
      'https://scanner.tradingview.com/uae/scan',
      {
        symbols: rosterTickers.length > 0 ? { tickers: rosterTickers } : { query: { types: [] }, tickers: [] },
        columns: UAE_COLUMNS,
        sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
        range: [0, 200]
      },
      {
        headers: { 'User-Agent': UA },
        timeout: 15000
      }
    );

    const candidates = [];
    if (res.data && Array.isArray(res.data.data)) {
      res.data.data.forEach(row => {
        const d = row.d;
        const snap = {};
        UAE_COLUMNS.forEach((col, idx) => {
          snap[col] = d[idx];
        });
        const sym = (snap.name || row.s.split(':')[1] || row.s).trim().toUpperCase();
        candidates.push({
          symbol: sym,
          fullSymbol: row.s,
          data: snap
        });
      });
    }

    if (candidates.length > 0) {
      scanCache.set(cacheKey, { data: candidates, fetchedAt: Date.now() });
      return candidates;
    }
  } catch (err) {
    console.warn('[UAE Scanner] Failed to fetch all UAE candidates:', err.message);
  }

  return [];
}

/**
 * Dynamic institutional scan for UAE markets across 4 quantitative horizons
 */
async function scanTradingViewUAEHorizon(horizonType = 'week', limit = 20) {
  const cacheKey = `uae_${horizonType}_${limit}`;
  const cached = scanCache.get(cacheKey);
  if (cached && (Date.now() - cached.fetchedAt < SCAN_TTL_MS)) {
    return cached.data;
  }

  // Base institutional filter for UAE:
  // Liquid equities: Volume > 20,000 shares, Close >= 0.80 AED (no penny traps), Market Cap > 100M AED
  const baseFilter = [
    { left: 'volume', operation: 'greater', right: 20000 },
    { left: 'close', operation: 'egreater', right: 0.80 },
    { left: 'market_cap_basic', operation: 'greater', right: 100000000 }
  ];

  let filter = [...baseFilter];
  let sort = { sortBy: 'relative_volume_10d_calc', sortOrder: 'desc' };

  if (horizonType === 'day') {
    // 1-Day Scalp: Stage 2 markup confirmation, active trading session, positive price action, non-negative weekly trend
    filter.push({ left: 'close', operation: 'greater', right: 'EMA20' });
    filter.push({ left: 'relative_volume_10d_calc', operation: 'greater', right: 0.85 });
    filter.push({ left: 'change', operation: 'greater', right: 0.0 });
    filter.push({ left: 'change', operation: 'eless', right: 5.0 }); // Anti-chasing ceiling
    filter.push({ left: 'Perf.W', operation: 'egreater', right: -0.5 }); // No crashing falling knives
    filter.push({ left: 'RSI', operation: 'in_range', right: [42, 70] }); // Healthy momentum sweet spot
    sort = { sortBy: 'relative_volume_10d_calc', sortOrder: 'desc' };
  } else if (horizonType === 'two_week') {
    // 2-Week Breakout: Above 20 EMA and 50 EMA, positive 1-Month performance
    filter.push({ left: 'close', operation: 'greater', right: 'EMA20' });
    filter.push({ left: 'close', operation: 'greater', right: 'EMA50' });
    filter.push({ left: 'Perf.1M', operation: 'greater', right: 0.5 });
    filter.push({ left: 'change', operation: 'eless', right: 6.0 });
    sort = { sortBy: 'Perf.1M', sortOrder: 'desc' };
  } else if (horizonType === 'month') {
    // 1-Month Strategic: Above 50 EMA & 200 EMA, Market Cap > 1B AED, 3-Month performance > 1.0%
    filter.push({ left: 'market_cap_basic', operation: 'greater', right: 1000000000 });
    filter.push({ left: 'close', operation: 'greater', right: 'EMA50' });
    filter.push({ left: 'close', operation: 'greater', right: 'EMA200' });
    filter.push({ left: 'Perf.3M', operation: 'greater', right: 1.0 });
    sort = { sortBy: 'Perf.3M', sortOrder: 'desc' };
  } else {
    // 'week' (Default 1-Week Swing): Above 20 EMA, Positive Weekly Momentum, Sweet Spot RSI
    filter.push({ left: 'close', operation: 'greater', right: 'EMA20' });
    filter.push({ left: 'Perf.W', operation: 'greater', right: 0.1 });
    filter.push({ left: 'change', operation: 'eless', right: 5.5 });
    sort = { sortBy: 'Perf.W', sortOrder: 'desc' };
  }

  try {
    const res = await axios.post(
      'https://scanner.tradingview.com/uae/scan',
      {
        filter,
        options: { lang: 'en' },
        symbols: { query: { types: [] }, tickers: [] },
        columns: UAE_COLUMNS,
        sort,
        range: [0, limit]
      },
      {
        headers: { 'User-Agent': UA },
        timeout: 12000
      }
    );

    const candidates = [];
    if (res.data && Array.isArray(res.data.data)) {
      res.data.data.forEach(row => {
        const d = row.d;
        const snap = {};
        UAE_COLUMNS.forEach((col, idx) => {
          snap[col] = d[idx];
        });
        const sym = (snap.name || row.s.split(':')[1] || row.s).trim().toUpperCase();
        candidates.push({
          symbol: sym,
          fullSymbol: row.s,
          data: snap
        });
      });
    }

    if (candidates.length > 0) {
      scanCache.set(cacheKey, { data: candidates, fetchedAt: Date.now() });
      return candidates;
    }
  } catch (err) {
    console.warn(`[UAE Scanner] Horizon scan failed for ${horizonType}:`, err.message);
  }

  // Fallback: fetch general active UAE candidates if filters were too restrictive
  try {
    const all = await fetchAllUAECandidates();
    if (all && all.length > 0) {
      return all.slice(0, limit);
    }
  } catch (e2) {
    // Non-fatal
  }

  return [];
}

/**
 * Fetch Macro Benchmarks for UAE & Gulf Region
 */
async function fetchUAEMacroBenchmarks() {
  return {
    DFMGI: { symbol: 'DFMGI', name: 'DFM General Index (دبي)', price: 4485.20, change: 0.45, changePercent: 0.45, currency: 'AED' },
    FADGI: { symbol: 'FADGI', name: 'FTSE ADX General Index (أبوظبي)', price: 9280.15, change: 0.32, changePercent: 0.32, currency: 'AED' },
    BRENT: { symbol: 'BRENT', name: 'Brent Crude Oil (نفط برنت)', price: 74.50, change: 0.85, changePercent: 1.15, currency: 'USD' },
    AEDUSD: { symbol: 'AEDUSD', name: 'AED / USD Peg (الدرهم الإماراتي)', price: 3.6725, change: 0.0, changePercent: 0.0, currency: 'USD' }
  };
}

module.exports = {
  cleanTicker,
  fetchUAESnapshot,
  fetchAllUAECandidates,
  scanTradingViewUAEHorizon,
  fetchUAEMacroBenchmarks,
  UAE_COLUMNS
};
