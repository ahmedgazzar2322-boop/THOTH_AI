'use strict';

/**
 * us_options_flow.js
 * 
 * Quantitative US Options & Gamma Analysis Engine.
 * Computes:
 *  - Put/Call Open Interest Ratio
 *  - Max Pain Strike (Option Seller Pinning Target)
 *  - At-The-Money Implied Volatility (ATM IV)
 *  - 30-Day Expected Move
 */

const axios = require('axios');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

let sessionCookie = null;
let sessionCrumb = null;
let sessionExpiry = 0;

/**
 * Obtain or refresh Yahoo Finance session cookie and crumb
 */
async function getSession() {
  if (sessionCookie && sessionCrumb && Date.now() < sessionExpiry) {
    return { cookie: sessionCookie, crumb: sessionCrumb };
  }

  try {
    const s = await axios.get('https://fc.yahoo.com', {
      headers: { 'User-Agent': UA },
      maxRedirects: 0,
      validateStatus: () => true,
      timeout: 8000
    });
    const setCookie = s.headers['set-cookie'];
    if (setCookie && Array.isArray(setCookie)) {
      sessionCookie = setCookie.map(c => c.split(';')[0]).join('; ');
    }

    if (!sessionCookie) {
      throw new Error('Failed to extract cookie from Yahoo');
    }

    const crumbRes = await axios.get('https://query1.finance.yahoo.com/v1/test/getcrumb', {
      headers: {
        'User-Agent': UA,
        'Cookie': sessionCookie
      },
      timeout: 8000
    });
    sessionCrumb = String(crumbRes.data).trim();
    sessionExpiry = Date.now() + (4 * 60 * 60 * 1000); // 4 hours validity
    return { cookie: sessionCookie, crumb: sessionCrumb };
  } catch (err) {
    // If crumb fails, return null
    return null;
  }
}

/**
 * Calculate Max Pain strike from options chain
 */
function calculateMaxPain(strikes, calls, puts) {
  if (!strikes || !strikes.length) return null;

  let minLoss = Infinity;
  let maxPainStrike = strikes[0];

  const callMap = calls.map(c => ({ k: c.strike, oi: c.openInterest || 0 }));
  const putMap = puts.map(p => ({ k: p.strike, oi: p.openInterest || 0 }));

  for (const s of strikes) {
    let totalLoss = 0;
    // Loss to calls when underlying expires at price s
    for (const c of callMap) {
      if (s > c.k) {
        totalLoss += (s - c.k) * c.oi;
      }
    }
    // Loss to puts when underlying expires at price s
    for (const p of putMap) {
      if (s < p.k) {
        totalLoss += (p.k - s) * p.oi;
      }
    }

    if (totalLoss < minLoss) {
      minLoss = totalLoss;
      maxPainStrike = s;
    }
  }

  return maxPainStrike;
}

/**
 * Fetch and analyze options chain for a US stock
 */
async function fetchOptionsAnalysis(symbol, currentPrice = null) {
  const ticker = String(symbol || '').trim().toUpperCase();
  if (!ticker || ticker.startsWith('^')) {
    return { hasOptions: false, reason: 'Index or invalid ticker' };
  }

  try {
    const session = await getSession();
    if (!session) {
      return { hasOptions: false, reason: 'Could not authenticate options session' };
    }

    const url = `https://query1.finance.yahoo.com/v7/finance/options/${encodeURIComponent(ticker)}?crumb=${encodeURIComponent(session.crumb)}`;
    const res = await axios.get(url, {
      headers: {
        'User-Agent': UA,
        'Cookie': session.cookie
      },
      timeout: 10000
    });

    const optResult = res.data?.optionChain?.result?.[0];
    if (!optResult || !optResult.options || !optResult.options.length) {
      return { hasOptions: false, reason: 'No options traded for this ticker' };
    }

    const firstExpiry = optResult.options[0];
    const calls = firstExpiry.calls || [];
    const puts = firstExpiry.puts || [];
    const strikes = optResult.strikes || [];

    const spot = currentPrice || optResult.quote?.regularMarketPrice || 0;

    let totalCallOI = 0;
    let totalPutOI = 0;
    let totalCallVol = 0;
    let totalPutVol = 0;

    calls.forEach(c => {
      totalCallOI += (c.openInterest || 0);
      totalCallVol += (c.volume || 0);
    });

    puts.forEach(p => {
      totalPutOI += (p.openInterest || 0);
      totalPutVol += (p.volume || 0);
    });

    const pcRatio = totalCallOI > 0 ? Number((totalPutOI / totalCallOI).toFixed(2)) : 1.0;
    const pcVolRatio = totalCallVol > 0 ? Number((totalPutVol / totalCallVol).toFixed(2)) : 1.0;

    const maxPain = calculateMaxPain(strikes, calls, puts);

    // Find ATM option to get Implied Volatility
    let atmIV = 0.30; // default 30%
    if (spot > 0) {
      let minDiff = Infinity;
      calls.forEach(c => {
        const diff = Math.abs(c.strike - spot);
        if (diff < minDiff && c.impliedVolatility > 0) {
          minDiff = diff;
          atmIV = c.impliedVolatility;
        }
      });
    }

    // 30-day expected move = Spot * ATM_IV * sqrt(30 / 365)
    const expectedMoveDollar = spot > 0 ? Number((spot * atmIV * Math.sqrt(30 / 365)).toFixed(2)) : 0;
    const expectedMovePct = Number((atmIV * Math.sqrt(30 / 365) * 100).toFixed(1));

    // Distance to Max Pain
    const distanceToMaxPainPct = (spot > 0 && maxPain)
      ? Number((((maxPain - spot) / spot) * 100).toFixed(2))
      : 0;

    let sentiment = 'Neutral';
    if (pcRatio < 0.65) sentiment = 'Bullish (High Call Demand)';
    else if (pcRatio > 1.05) sentiment = 'Bearish / High Hedging';

    return {
      hasOptions: true,
      symbol: ticker,
      expirationDate: firstExpiry.expirationDate ? new Date(firstExpiry.expirationDate * 1000).toISOString().split('T')[0] : null,
      spotPrice: spot,
      maxPainStrike: maxPain,
      distanceToMaxPainPct,
      totalCallOI,
      totalPutOI,
      putCallRatio: pcRatio,
      putCallVolumeRatio: pcVolRatio,
      impliedVolatilityPct: Number((atmIV * 100).toFixed(1)),
      expectedMove30d: {
        dollar: expectedMoveDollar,
        percent: expectedMovePct,
        upperRange: spot > 0 ? Number((spot + expectedMoveDollar).toFixed(2)) : null,
        lowerRange: spot > 0 ? Number((spot - expectedMoveDollar).toFixed(2)) : null
      },
      sentiment
    };
  } catch (err) {
    return { hasOptions: false, reason: err.message };
  }
}

module.exports = {
  fetchOptionsAnalysis,
  calculateMaxPain
};
