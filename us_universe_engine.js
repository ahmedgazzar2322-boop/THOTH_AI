'use strict';

/**
 * us_universe_engine.js
 * 
 * Manages the universe roster for US Equity Markets (NYSE, NASDAQ, AMEX).
 * Includes S&P 500, Nasdaq 100, Dow Jones 30, and Top Liquid US Common Stocks.
 */

const fs = require('fs');
const path = require('path');
const axios = require('axios');

const DATA_DIR = path.join(__dirname, 'data');
const ROSTER_FILE = path.join(DATA_DIR, 'us_roster.json');

// Core benchmark symbols
const BENCHMARK_INDICES = [
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', type: 'ETF', benchmark: 'S&P 500' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust (Nasdaq 100)', type: 'ETF', benchmark: 'Nasdaq 100' },
  { symbol: 'DIA', name: 'SPDR Dow Jones Industrial Average ETF', type: 'ETF', benchmark: 'Dow Jones 30' },
  { symbol: 'IWM', name: 'iShares Russell 2000 ETF', type: 'ETF', benchmark: 'Russell 2000' },
  { symbol: '^VIX', name: 'CBOE Volatility Index (Fear Gauge)', type: 'INDEX', benchmark: 'VIX' },
  { symbol: '^TNX', name: 'US 10-Year Treasury Yield Note', type: 'TREASURY', benchmark: '10Y Yield' }
];

// Pre-curated top 120 mega/large-cap leaders spanning all 11 GICS sectors
const CORE_US_LEADERS = [
  // Tech / Semi / AI
  { s: 'NVDA', n: 'NVIDIA Corporation', ex: 'NASDAQ', sec: 'Technology', ind: 'Semiconductors' },
  { s: 'AAPL', n: 'Apple Inc.', ex: 'NASDAQ', sec: 'Technology', ind: 'Consumer Electronics' },
  { s: 'MSFT', n: 'Microsoft Corporation', ex: 'NASDAQ', sec: 'Technology', ind: 'Software—Infrastructure' },
  { s: 'GOOGL', n: 'Alphabet Inc. (Class A)', ex: 'NASDAQ', sec: 'Communication Services', ind: 'Internet Content & Information' },
  { s: 'GOOG', n: 'Alphabet Inc. (Class C)', ex: 'NASDAQ', sec: 'Communication Services', ind: 'Internet Content & Information' },
  { s: 'AMZN', n: 'Amazon.com, Inc.', ex: 'NASDAQ', sec: 'Consumer Cyclical', ind: 'Internet Retail' },
  { s: 'META', n: 'Meta Platforms, Inc.', ex: 'NASDAQ', sec: 'Communication Services', ind: 'Internet Content & Information' },
  { s: 'TSLA', n: 'Tesla, Inc.', ex: 'NASDAQ', sec: 'Consumer Cyclical', ind: 'Auto Manufacturers' },
  { s: 'AVGO', n: 'Broadcom Inc.', ex: 'NASDAQ', sec: 'Technology', ind: 'Semiconductors' },
  { s: 'AMD', n: 'Advanced Micro Devices, Inc.', ex: 'NASDAQ', sec: 'Technology', ind: 'Semiconductors' },
  { s: 'QCOM', n: 'QUALCOMM Incorporated', ex: 'NASDAQ', sec: 'Technology', ind: 'Semiconductors' },
  { s: 'INTC', n: 'Intel Corporation', ex: 'NASDAQ', sec: 'Technology', ind: 'Semiconductors' },
  { s: 'TXN', n: 'Texas Instruments Incorporated', ex: 'NASDAQ', sec: 'Technology', ind: 'Semiconductors' },
  { s: 'MU', n: 'Micron Technology, Inc.', ex: 'NASDAQ', sec: 'Technology', ind: 'Semiconductors' },
  { s: 'ARM', n: 'Arm Holdings plc', ex: 'NASDAQ', sec: 'Technology', ind: 'Semiconductors' },
  { s: 'ASML', n: 'ASML Holding N.V.', ex: 'NASDAQ', sec: 'Technology', ind: 'Semiconductor Equipment' },
  { s: 'TSM', n: 'Taiwan Semiconductor Manufacturing Co.', ex: 'NYSE', sec: 'Technology', ind: 'Semiconductors' },
  { s: 'PLTR', n: 'Palantir Technologies Inc.', ex: 'NYSE', sec: 'Technology', ind: 'Software—Infrastructure' },
  { s: 'CRM', n: 'Salesforce, Inc.', ex: 'NYSE', sec: 'Technology', ind: 'Software—Application' },
  { s: 'ORCL', n: 'Oracle Corporation', ex: 'NYSE', sec: 'Technology', ind: 'Software—Infrastructure' },
  { s: 'ADBE', n: 'Adobe Inc.', ex: 'NASDAQ', sec: 'Technology', ind: 'Software—Infrastructure' },
  { s: 'NOW', n: 'ServiceNow, Inc.', ex: 'NYSE', sec: 'Technology', ind: 'Software—Application' },
  { s: 'SNOW', n: 'Snowflake Inc.', ex: 'NYSE', sec: 'Technology', ind: 'Software—Infrastructure' },
  { s: 'CRWD', n: 'CrowdStrike Holdings, Inc.', ex: 'NASDAQ', sec: 'Technology', ind: 'Cybersecurity' },
  { s: 'PANW', n: 'Palo Alto Networks, Inc.', ex: 'NASDAQ', sec: 'Technology', ind: 'Cybersecurity' },
  { s: 'NET', n: 'Cloudflare, Inc.', ex: 'NYSE', sec: 'Technology', ind: 'Software—Infrastructure' },
  { s: 'UBER', n: 'Uber Technologies, Inc.', ex: 'NYSE', sec: 'Technology', ind: 'Software—Application' },
  { s: 'COIN', n: 'Coinbase Global, Inc.', ex: 'NASDAQ', sec: 'Financial Services', ind: 'Financial Data & Stock Exchanges' },
  { s: 'HOOD', n: 'Robinhood Markets, Inc.', ex: 'NASDAQ', sec: 'Financial Services', ind: 'Brokerage' },
  { s: 'SMCI', n: 'Super Micro Computer, Inc.', ex: 'NASDAQ', sec: 'Technology', ind: 'Computer Hardware' },
  { s: 'DELL', n: 'Dell Technologies Inc.', ex: 'NYSE', sec: 'Technology', ind: 'Computer Hardware' },

  // Financials & Payments
  { s: 'JPM', n: 'JPMorgan Chase & Co.', ex: 'NYSE', sec: 'Financial Services', ind: 'Banks—Diversified' },
  { s: 'BAC', n: 'Bank of America Corporation', ex: 'NYSE', sec: 'Financial Services', ind: 'Banks—Diversified' },
  { s: 'WFC', n: 'Wells Fargo & Company', ex: 'NYSE', sec: 'Financial Services', ind: 'Banks—Diversified' },
  { s: 'C', n: 'Citigroup Inc.', ex: 'NYSE', sec: 'Financial Services', ind: 'Banks—Diversified' },
  { s: 'GS', n: 'The Goldman Sachs Group, Inc.', ex: 'NYSE', sec: 'Financial Services', ind: 'Capital Markets' },
  { s: 'MS', n: 'Morgan Stanley', ex: 'NYSE', sec: 'Financial Services', ind: 'Capital Markets' },
  { s: 'BRK.B', n: 'Berkshire Hathaway Inc.', ex: 'NYSE', sec: 'Financial Services', ind: 'Insurance—Diversified' },
  { s: 'V', n: 'Visa Inc.', ex: 'NYSE', sec: 'Financial Services', ind: 'Credit Services' },
  { s: 'MA', n: 'Mastercard Incorporated', ex: 'NYSE', sec: 'Financial Services', ind: 'Credit Services' },
  { s: 'PYPL', n: 'PayPal Holdings, Inc.', ex: 'NASDAQ', sec: 'Financial Services', ind: 'Credit Services' },
  { s: 'SQ', n: 'Block, Inc.', ex: 'NYSE', sec: 'Financial Services', ind: 'Financial Technology' },
  { s: 'SOFI', n: 'SoFi Technologies, Inc.', ex: 'NASDAQ', sec: 'Financial Services', ind: 'Credit Services' },
  { s: 'BLK', n: 'BlackRock, Inc.', ex: 'NYSE', sec: 'Financial Services', ind: 'Asset Management' },

  // Consumer & Retail
  { s: 'WMT', n: 'Walmart Inc.', ex: 'NYSE', sec: 'Consumer Defensive', ind: 'Discount Stores' },
  { s: 'COST', n: 'Costco Wholesale Corporation', ex: 'NASDAQ', sec: 'Consumer Defensive', ind: 'Discount Stores' },
  { s: 'TGT', n: 'Target Corporation', ex: 'NYSE', sec: 'Consumer Defensive', ind: 'Discount Stores' },
  { s: 'HD', n: 'The Home Depot, Inc.', ex: 'NYSE', sec: 'Consumer Cyclical', ind: 'Home Improvement Retail' },
  { s: 'LOW', n: "Lowe's Companies, Inc.", ex: 'NYSE', sec: 'Consumer Cyclical', ind: 'Home Improvement Retail' },
  { s: 'NKE', n: 'NIKE, Inc.', ex: 'NYSE', sec: 'Consumer Cyclical', ind: 'Footwear & Accessories' },
  { s: 'SBUX', n: 'Starbucks Corporation', ex: 'NASDAQ', sec: 'Consumer Cyclical', ind: 'Restaurants' },
  { s: 'MCD', n: "McDonald's Corporation", ex: 'NYSE', sec: 'Consumer Cyclical', ind: 'Restaurants' },
  { s: 'CMG', n: 'Chipotle Mexican Grill, Inc.', ex: 'NYSE', sec: 'Consumer Cyclical', ind: 'Restaurants' },
  { s: 'PG', n: 'The Procter & Gamble Company', ex: 'NYSE', sec: 'Consumer Defensive', ind: 'Household & Personal Products' },
  { s: 'KO', n: 'The Coca-Cola Company', ex: 'NYSE', sec: 'Consumer Defensive', ind: 'Beverages—Non-Alcoholic' },
  { s: 'PEP', n: 'PepsiCo, Inc.', ex: 'NASDAQ', sec: 'Consumer Defensive', ind: 'Beverages—Non-Alcoholic' },

  // Healthcare & Biotech
  { s: 'LLY', n: 'Eli Lilly and Company', ex: 'NYSE', sec: 'Healthcare', ind: 'Drug Manufacturers—General' },
  { s: 'JNJ', n: 'Johnson & Johnson', ex: 'NYSE', sec: 'Healthcare', ind: 'Drug Manufacturers—General' },
  { s: 'UNH', n: 'UnitedHealth Group Incorporated', ex: 'NYSE', sec: 'Healthcare', ind: 'Healthcare Plans' },
  { s: 'ABBV', n: 'AbbVie Inc.', ex: 'NYSE', sec: 'Healthcare', ind: 'Drug Manufacturers—General' },
  { s: 'MRK', n: 'Merck & Co., Inc.', ex: 'NYSE', sec: 'Healthcare', ind: 'Drug Manufacturers—General' },
  { s: 'PFE', n: 'Pfizer Inc.', ex: 'NYSE', sec: 'Healthcare', ind: 'Drug Manufacturers—General' },
  { s: 'AMGN', n: 'Amgen Inc.', ex: 'NASDAQ', sec: 'Healthcare', ind: 'Biotechnology' },
  { s: 'ISRG', n: 'Intuitive Surgical, Inc.', ex: 'NASDAQ', sec: 'Healthcare', ind: 'Medical Instruments & Supplies' },
  { s: 'VRTX', n: 'Vertex Pharmaceuticals Incorporated', ex: 'NASDAQ', sec: 'Healthcare', ind: 'Biotechnology' },
  { s: 'BIIB', n: 'Biogen Inc.', ex: 'NASDAQ', sec: 'Healthcare', ind: 'Biotechnology' },

  // Industrials & Aerospace
  { s: 'CAT', n: 'Caterpillar Inc.', ex: 'NYSE', sec: 'Industrials', ind: 'Farm & Heavy Construction Machinery' },
  { s: 'DE', n: 'Deere & Company', ex: 'NYSE', sec: 'Industrials', ind: 'Farm & Heavy Construction Machinery' },
  { s: 'GE', n: 'General Electric Company', ex: 'NYSE', sec: 'Industrials', ind: 'Aerospace & Defense' },
  { s: 'BA', n: 'The Boeing Company', ex: 'NYSE', sec: 'Industrials', ind: 'Aerospace & Defense' },
  { s: 'LMT', n: 'Lockheed Martin Corporation', ex: 'NYSE', sec: 'Industrials', ind: 'Aerospace & Defense' },
  { s: 'RTX', n: 'RTX Corporation', ex: 'NYSE', sec: 'Industrials', ind: 'Aerospace & Defense' },
  { s: 'HON', n: 'Honeywell International Inc.', ex: 'NASDAQ', sec: 'Industrials', ind: 'Conglomerates' },
  { s: 'UNP', n: 'Union Pacific Corporation', ex: 'NYSE', sec: 'Industrials', ind: 'Railroads' },
  { s: 'UPS', n: 'United Parcel Service, Inc.', ex: 'NYSE', sec: 'Industrials', ind: 'Integrated Freight & Logistics' },

  // Energy & Materials
  { s: 'XOM', n: 'Exxon Mobil Corporation', ex: 'NYSE', sec: 'Energy', ind: 'Oil & Gas Integrated' },
  { s: 'CVX', n: 'Chevron Corporation', ex: 'NYSE', sec: 'Energy', ind: 'Oil & Gas Integrated' },
  { s: 'COP', n: 'ConocoPhillips', ex: 'NYSE', sec: 'Energy', ind: 'Oil & Gas E&P' },
  { s: 'SLB', n: 'Schlumberger Limited', ex: 'NYSE', sec: 'Energy', ind: 'Oil & Gas Equipment & Services' },
  { s: 'EOG', n: 'EOG Resources, Inc.', ex: 'NYSE', sec: 'Energy', ind: 'Oil & Gas E&P' },
  { s: 'FCX', n: 'Freeport-McMoRan Inc.', ex: 'NYSE', sec: 'Basic Materials', ind: 'Copper' },
  { s: 'NEM', n: 'Newmont Corporation', ex: 'NYSE', sec: 'Basic Materials', ind: 'Gold' },

  // Media, Telecom & Entertainment
  { s: 'DIS', n: 'The Walt Disney Company', ex: 'NYSE', sec: 'Communication Services', ind: 'Entertainment' },
  { s: 'NFLX', n: 'Netflix, Inc.', ex: 'NASDAQ', sec: 'Communication Services', ind: 'Entertainment' },
  { s: 'CMCSA', n: 'Comcast Corporation', ex: 'NASDAQ', sec: 'Communication Services', ind: 'Entertainment' },
  { s: 'T', n: 'AT&T Inc.', ex: 'NYSE', sec: 'Communication Services', ind: 'Telecom Services' },
  { s: 'VZ', n: 'Verizon Communications Inc.', ex: 'NYSE', sec: 'Communication Services', ind: 'Telecom Services' }
];

let cachedRoster = null;
let lastSyncTime = 0;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * Load or initialize US Roster
 */
function getRoster() {
  if (cachedRoster && (Date.now() - lastSyncTime < 3600000)) {
    return cachedRoster;
  }
  ensureDataDir();
  if (fs.existsSync(ROSTER_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(ROSTER_FILE, 'utf8'));
      cachedRoster = data;
      lastSyncTime = Date.now();
      return cachedRoster;
    } catch (e) {
      console.warn('[US Universe] Failed to read cached roster, rebuilding from core roster.');
    }
  }
  cachedRoster = {
    updatedAt: new Date().toISOString(),
    benchmarks: BENCHMARK_INDICES,
    stocks: CORE_US_LEADERS
  };
  fs.writeFileSync(ROSTER_FILE, JSON.stringify(cachedRoster, null, 2), 'utf8');
  return cachedRoster;
}

/**
 * Search US universe by symbol or company name
 */
function searchSymbols(query = '', limit = 15) {
  const q = String(query).trim().toLowerCase();
  const roster = getRoster();
  if (!q) {
    return roster.stocks.slice(0, limit);
  }
  
  const matches = [];
  const exact = roster.stocks.find(s => s.s.toLowerCase() === q);
  if (exact) matches.push(exact);

  for (const item of roster.stocks) {
    if (exact && item.s === exact.s) continue;
    if (item.s.toLowerCase().startsWith(q) || item.n.toLowerCase().includes(q)) {
      matches.push(item);
      if (matches.length >= limit) break;
    }
  }
  return matches;
}

/**
 * Fetch top dynamic movers from TradingView America Scanner
 */
async function syncTopMoversFromScanner() {
  try {
    const payload = {
      filter: [
        { left: 'type', operation: 'equal', right: 'stock' },
        { left: 'subtype', operation: 'equal', right: 'common' },
        { left: 'close', operation: 'greater', right: 5 },
        { left: 'volume', operation: 'greater', right: 500000 }
      ],
      options: { lang: 'en' },
      symbols: { query: { types: [] } },
      sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
      range: [0, 250]
    };
    const res = await axios.post('https://scanner.tradingview.com/america/scan', payload, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      timeout: 10000
    });
    if (res.data && Array.isArray(res.data.data)) {
      const liveList = res.data.data.map(item => {
        const parts = item.s.split(':');
        const ex = parts[0] || 'US';
        const s = parts[1] || item.s;
        return {
          s,
          n: s,
          ex,
          sec: 'Equities',
          ind: 'General'
        };
      });
      // Merge with existing core
      const roster = getRoster();
      const existingMap = new Map(roster.stocks.map(x => [x.s, x]));
      liveList.forEach(item => {
        if (!existingMap.has(item.s)) {
          existingMap.set(item.s, item);
        }
      });
      roster.stocks = Array.from(existingMap.values());
      roster.updatedAt = new Date().toISOString();
      fs.writeFileSync(ROSTER_FILE, JSON.stringify(roster, null, 2), 'utf8');
      cachedRoster = roster;
      console.log(`[US Universe] Successfully synced ${roster.stocks.length} US stocks.`);
      return roster;
    }
  } catch (err) {
    console.warn('[US Universe] Live scanner sync failed, using local roster:', err.message);
  }
  return getRoster();
}

module.exports = {
  getRoster,
  searchSymbols,
  syncTopMoversFromScanner,
  BENCHMARK_INDICES
};
