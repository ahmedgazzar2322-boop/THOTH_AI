'use strict';

/**
 * us_market_data.js
 * 
 * High-speed OHLCV Candle and Live Fundamental/Technical Data Provider
 * for US Equity Markets (NYSE, NASDAQ, AMEX).
 */

const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { adjustCandles } = require('./candle_adjuster');

const CACHE_DIR = path.join(__dirname, 'data', 'us_candles');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const MEM_TTL_MS = 60 * 60 * 1000;       // 1 hour
const DISK_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const memCache = new Map();

function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

function cleanTicker(symbol) {
  return String(symbol || '').trim().toUpperCase();
}

function getCachePath(ticker) {
  const safeName = ticker.replace(/[^A-Z0-9^]/gi, '_');
  return path.join(CACHE_DIR, `${safeName}.json`);
}

function readDisk(ticker) {
  try {
    const p = getCachePath(ticker);
    if (!fs.existsSync(p)) return null;
    const raw = fs.readFileSync(p, 'utf8');
    const doc = JSON.parse(raw);
    if (!doc || !Array.isArray(doc.candles)) return null;
    if (Date.now() - (doc.fetchedAt || 0) > DISK_TTL_MS) return null;
    return doc;
  } catch {
    return null;
  }
}

function writeDisk(ticker, doc) {
  try {
    ensureCacheDir();
    fs.writeFileSync(getCachePath(ticker), JSON.stringify(doc), 'utf8');
  } catch {
    // Non-fatal
  }
}

function normaliseChart(result) {
  const ts = result?.timestamp || [];
  const q = result?.indicators?.quote?.[0] || {};
  const adj = result?.indicators?.adjclose?.[0]?.adjclose || null;

  const out = [];
  for (let i = 0; i < ts.length; i += 1) {
    const o = q.open?.[i];
    const h = q.high?.[i];
    const l = q.low?.[i];
    const c = q.close?.[i];
    const v = q.volume?.[i];
    if (![o, h, l, c].every((x) => Number.isFinite(x) && x > 0)) continue;
    if (!Number.isFinite(v) || v < 0) continue;
    if (h < l || c > h * 1.0001 || c < l * 0.9999) continue;
    out.push({
      t: ts[i] * 1000,
      open: o,
      high: h,
      low: l,
      close: c,
      volume: v,
      adjClose: Number.isFinite(adj?.[i]) ? adj[i] : c,
    });
  }
  return out;
}

/**
 * Fetch daily OHLCV bars from Yahoo Finance
 */
async function fetchDailyCandles(symbol, range = '2y', interval = '1d', force = false) {
  const ticker = cleanTicker(symbol);
  if (!ticker) throw new Error('Missing ticker');

  if (!force) {
    const mem = memCache.get(ticker);
    if (mem && (Date.now() - mem.fetchedAt < MEM_TTL_MS)) {
      return mem;
    }
    const disk = readDisk(ticker);
    if (disk) {
      memCache.set(ticker, disk);
      return disk;
    }
  }

  const { data } = await axios.get(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}`,
    {
      params: { interval, range, includeAdjustedClose: true },
      timeout: 15000,
      headers: { 'User-Agent': UA },
    }
  );

  const result = data?.chart?.result?.[0];
  if (!result) {
    const msg = data?.chart?.error?.description || `No chart data returned for US ticker: ${ticker}`;
    throw new Error(msg);
  }

  const rawCandles = normaliseChart(result);
  // FIX 19: Auto-adjust for splits, reverse splits, and bonus share corporate actions
  const candles = adjustCandles(rawCandles);
  const meta = result?.meta || {};

  const payload = {
    symbol: ticker,
    candles,
    currency: meta.currency || 'USD',
    exchange: meta.exchangeName || 'US',
    regularMarketPrice: meta.regularMarketPrice || (candles.length ? candles[candles.length - 1].close : null),
    regularMarketVolume: meta.regularMarketVolume || null,
    chartPreviousClose: meta.chartPreviousClose || null,
    fetchedAt: Date.now(),
  };

  memCache.set(ticker, payload);
  writeDisk(ticker, payload);
  return payload;
}

/**
 * Fetch live snapshot and indicators for any US stock via TradingView America Scanner
 */
async function fetchTVSnapshot(symbol) {
  const ticker = cleanTicker(symbol).replace('^', '');
  const columns = [
    'name', 'description', 'close', 'change', 'change_abs', 'volume', 'relative_volume_10d_calc',
    'market_cap_basic', 'price_earnings_ttm', 'price_to_sales_trailing_twelve_months',
    'price_to_book_fq', 'earnings_per_share_basic_ttm', 'beta_1_year',
    'RSI', 'MACD.macd', 'MACD.signal', 'Stoch.K', 'Stoch.D', 'ADX', 'CCI20',
    'EMA20', 'EMA50', 'EMA200', 'SMA20', 'SMA50', 'SMA200',
    'Pivot.M.Classic.R1', 'Pivot.M.Classic.S1', 'Pivot.M.Classic.Middle',
    'price_52_week_high', 'price_52_week_low', 'Perf.W', 'Perf.1M', 'Perf.3M', 'Perf.Y',
    'sector', 'industry'
  ];

  try {
    const res = await axios.post(
      'https://scanner.tradingview.com/america/scan',
      {
        symbols: {
          tickers: [`NASDAQ:${ticker}`, `NYSE:${ticker}`, `AMEX:${ticker}`, ticker]
        },
        columns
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
      columns.forEach((col, idx) => {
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
    // Non-fatal fallback
  }
  return { success: false, symbol: ticker, data: null };
}

/**
 * Fetch Major US Indices and Macro Benchmarks
 */
async function fetchMacroBenchmarks() {
  const benchmarks = ['SPY', 'QQQ', 'DIA', 'IWM', '^VIX', '^TNX', 'SMH', 'XLK', 'XLF', 'XBI', 'XLE'];
  const results = {};

  await Promise.all(
    benchmarks.map(async (ticker) => {
      try {
        const { data } = await axios.get(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}`,
          {
            params: { interval: '1d', range: '5d' },
            timeout: 10000,
            headers: { 'User-Agent': UA },
          }
        );
        const meta = data?.chart?.result?.[0]?.meta;
        if (meta) {
          const current = meta.regularMarketPrice;
          const prev = meta.chartPreviousClose || current;
          const change = current - prev;
          const changePct = prev ? (change / prev) * 100 : 0;
          results[ticker] = {
            symbol: ticker,
            name: meta.shortName || meta.symbol,
            price: current,
            previousClose: prev,
            change: Number(change.toFixed(2)),
            changePercent: Number(changePct.toFixed(2)),
            currency: meta.currency,
            lastUpdated: new Date(meta.regularMarketTime * 1000).toISOString()
          };
        }
      } catch (e) {
        results[ticker] = { symbol: ticker, error: e.message };
      }
    })
  );

  return results;
}

let scanCache = new Map();
const SCAN_TTL_MS = 4 * 60 * 1000; // 4 minutes in-memory cache

/**
 * Execute dynamic institutional scan against TradingView America Scanner
 * for 4 distinct quantitative horizons: 'day', 'week', 'two_week', 'month'.
 */
async function scanTradingViewHorizon(horizonType = 'week', limit = 25) {
  const cacheKey = `${horizonType}_${limit}`;
  const cached = scanCache.get(cacheKey);
  if (cached && (Date.now() - cached.fetchedAt < SCAN_TTL_MS)) {
    return cached.data;
  }

  const columns = [
    'name', 'description', 'close', 'change', 'change_abs', 'volume', 'relative_volume_10d_calc',
    'market_cap_basic', 'price_earnings_ttm', 'price_to_sales_trailing_twelve_months',
    'price_to_book_fq', 'earnings_per_share_basic_ttm', 'beta_1_year',
    'RSI', 'MACD.macd', 'MACD.signal', 'Stoch.K', 'Stoch.D', 'ADX', 'CCI20',
    'EMA20', 'EMA50', 'EMA200', 'SMA20', 'SMA50', 'SMA200',
    'Pivot.M.Classic.R1', 'Pivot.M.Classic.S1', 'Pivot.M.Classic.Middle',
    'price_52_week_high', 'price_52_week_low', 'Perf.W', 'Perf.1M', 'Perf.3M', 'Perf.Y',
    'sector', 'industry'
  ];

  // Base institutional filter: Common stock on NYSE/NASDAQ, >$1B Market Cap, >750k Volume, Close > $5
  const baseFilter = [
    { left: 'exchange', operation: 'in_range', right: ['NASDAQ', 'NYSE'] },
    { left: 'type', operation: 'equal', right: 'stock' },
    { left: 'market_cap_basic', operation: 'greater', right: 1000000000 },
    { left: 'volume', operation: 'greater', right: 750000 },
    { left: 'close', operation: 'greater', right: 5.0 }
  ];

  let filter = [...baseFilter];
  let sort = { sortBy: 'relative_volume_10d_calc', sortOrder: 'desc' };

  const hType = String(horizonType || 'week').toLowerCase().replace(/[^a-z0-9]/g, '');

  if (hType === 'day' || hType === '1d' || hType.startsWith('1d') || hType.startsWith('day')) {
    // 1-Day Scalp: Stage 2 markup confirmation, active volume expansion, non-negative weekly trend, anti-chasing ceiling
    filter.push({ left: 'close', operation: 'greater', right: 'EMA20' });
    filter.push({ left: 'relative_volume_10d_calc', operation: 'greater', right: 1.1 });
    filter.push({ left: 'change', operation: 'greater', right: 0.2 });
    filter.push({ left: 'change', operation: 'eless', right: 4.8 }); // Strict anti-chasing ceiling (no +8% or +87% pumps)
    filter.push({ left: 'Perf.W', operation: 'egreater', right: -0.5 }); // No falling knives
    filter.push({ left: 'RSI', operation: 'in_range', right: [44, 70] }); // Sweet spot momentum
    sort = { sortBy: 'relative_volume_10d_calc', sortOrder: 'desc' };
  } else if (hType === 'twoweek' || hType === '2w' || hType.startsWith('2w') || hType.includes('twoweek')) {
    // 2-Week Breakout: Above 20 EMA and 50 EMA, 1-Month performance > 1.5%
    filter.push({ left: 'close', operation: 'greater', right: 'EMA20' });
    filter.push({ left: 'close', operation: 'greater', right: 'EMA50' });
    filter.push({ left: 'Perf.1M', operation: 'greater', right: 1.5 });
    filter.push({ left: 'change', operation: 'eless', right: 5.5 });
    sort = { sortBy: 'Perf.1M', sortOrder: 'desc' };
  } else if (hType === 'month' || hType === '1m' || hType.startsWith('1m') || hType.includes('month')) {
    // 1-Month Strategic Accumulation: Large Cap (> $10B), Above 200 EMA, 3-Month performance > 4.0%
    filter.push({ left: 'market_cap_basic', operation: 'greater', right: 10000000000 });
    filter.push({ left: 'close', operation: 'greater', right: 'EMA200' });
    filter.push({ left: 'Perf.3M', operation: 'greater', right: 4.0 });
    sort = { sortBy: 'Perf.3M', sortOrder: 'desc' };
  } else {
    // 'week' (Default 1-Week Swing): Above 20 EMA, Positive Weekly Momentum, Active Volume
    filter.push({ left: 'close', operation: 'greater', right: 'EMA20' });
    filter.push({ left: 'Perf.W', operation: 'greater', right: 0.5 });
    filter.push({ left: 'change', operation: 'eless', right: 5.0 });
    filter.push({ left: 'relative_volume_10d_calc', operation: 'greater', right: 0.9 });
    sort = { sortBy: 'Perf.W', sortOrder: 'desc' };
  }

  try {
    const res = await axios.post(
      'https://scanner.tradingview.com/america/scan',
      {
        filter,
        options: { lang: 'en' },
        symbols: { query: { types: [] }, tickers: [] },
        columns,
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
        columns.forEach((col, idx) => {
          snap[col] = d[idx];
        });
        const ticker = (snap.name || row.s.split(':')[1] || row.s).trim().toUpperCase();
        // Disqualify preferred shares, warrants, units, and non-common equity instruments
        if (ticker.includes('/') || ticker.includes('.') || ticker.includes('-P') || ticker.includes('+') || ticker.endsWith('WS') || ticker.length > 5) {
          return;
        }
        candidates.push({
          symbol: ticker,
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
    console.warn(`[US Scanner] Horizon scan failed for ${horizonType}:`, err.message);
  }

  // Fallback: if specific filters yielded 0 results, do a relaxed search
  try {
    const relaxedRes = await axios.post(
      'https://scanner.tradingview.com/america/scan',
      {
        filter: baseFilter,
        options: { lang: 'en' },
        symbols: { query: { types: [] }, tickers: [] },
        columns,
        sort: { sortBy: 'relative_volume_10d_calc', sortOrder: 'desc' },
        range: [0, limit]
      },
      {
        headers: { 'User-Agent': UA },
        timeout: 12000
      }
    );
    const fallbackList = [];
    if (relaxedRes.data && Array.isArray(relaxedRes.data.data)) {
      relaxedRes.data.data.forEach(row => {
        const d = row.d;
        const snap = {};
        columns.forEach((col, idx) => {
          snap[col] = d[idx];
        });
        const ticker = (snap.name || row.s.split(':')[1] || row.s).trim().toUpperCase();
        fallbackList.push({
          symbol: ticker,
          fullSymbol: row.s,
          data: snap
        });
      });
    }
    return fallbackList;
  } catch (e2) {
    return [];
  }
}

module.exports = {
  fetchDailyCandles,
  fetchTVSnapshot,
  fetchMacroBenchmarks,
  scanTradingViewHorizon,
  cleanTicker
};

