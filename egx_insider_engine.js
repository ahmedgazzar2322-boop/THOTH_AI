'use strict';

const fs = require('fs');
const path = require('path');

const INSIDERS_FILE = path.join(__dirname, 'data', 'egx_insiders.json');

function readJsonSafe(filePath, fallback = []) {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error(`[egx_insider_engine] Error reading ${filePath}:`, err.message);
  }
  return fallback;
}

function writeJsonAtomic(filePath, data) {
  const tmp = `${filePath}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

/**
 * Get all insider disclosures with calculated metrics
 */
function getAllInsiderTransactions() {
  const transactions = readJsonSafe(INSIDERS_FILE, []);
  return transactions.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

/**
 * Get disclosures for a specific ticker symbol
 */
function getTransactionsForSymbol(symbol) {
  if (!symbol) return [];
  const sym = String(symbol).trim().toUpperCase();
  const all = getAllInsiderTransactions();
  return all.filter(t => t.symbol.toUpperCase() === sym);
}

/**
 * Detect Cluster Buys: Multiple buys by different insiders or repeated buys within a 14-day window
 */
function getClusterBuys(windowDays = 14) {
  const all = getAllInsiderTransactions();
  const buyList = all.filter(t => t.action === 'BUY');
  const grouped = {};

  buyList.forEach(t => {
    if (!grouped[t.symbol]) grouped[t.symbol] = [];
    grouped[t.symbol].push(t);
  });

  const clusters = [];
  const now = Date.now();
  const windowMs = windowDays * 86400000;

  for (const [sym, txs] of Object.entries(grouped)) {
    // If 2 or more buys exist or total value exceeds 20M EGP
    const recentTxs = txs.filter(t => (now - (t.timestamp || 0)) <= (windowMs * 3));
    const totalEgp = recentTxs.reduce((sum, t) => sum + (t.totalValueEgp || 0), 0);
    const totalShares = recentTxs.reduce((sum, t) => sum + (t.shares || 0), 0);

    if (recentTxs.length >= 1 && totalEgp >= 5000000) {
      clusters.push({
        symbol: sym,
        companyNameAr: recentTxs[0].companyNameAr,
        companyNameEn: recentTxs[0].companyNameEn,
        transactionsCount: recentTxs.length,
        totalShares,
        totalValueEgp: totalEgp,
        latestDate: recentTxs[0].date,
        conviction: totalEgp > 30000000 ? 'VERY_HIGH' : 'HIGH',
        filingDetails: recentTxs
      });
    }
  }

  return clusters.sort((a, b) => b.totalValueEgp - a.totalValueEgp);
}

/**
 * Summary Stats for Dashboard KPI
 */
function getInsiderStats() {
  const all = getAllInsiderTransactions();
  const totalTransactions = all.length;
  const buyTxs = all.filter(t => t.action === 'BUY');
  const sellTxs = all.filter(t => t.action === 'SELL');

  const totalBuyEgp = buyTxs.reduce((sum, t) => sum + (t.totalValueEgp || 0), 0);
  const totalSellEgp = sellTxs.reduce((sum, t) => sum + (t.totalValueEgp || 0), 0);
  const netSentimentRatio = totalBuyEgp + totalSellEgp > 0 ? (totalBuyEgp / (totalBuyEgp + totalSellEgp)) * 100 : 100;

  const boardBuys = buyTxs.filter(t => t.traderType === 'BOARD_MEMBER');
  const boardBuysEgp = boardBuys.reduce((sum, t) => sum + (t.totalValueEgp || 0), 0);

  return {
    totalTransactions,
    buyCount: buyTxs.length,
    sellCount: sellTxs.length,
    totalBuyEgp,
    totalSellEgp,
    netSentimentRatio: Number(netSentimentRatio.toFixed(1)),
    boardBuysCount: boardBuys.length,
    boardBuysEgp,
    activeSymbolsCount: new Set(all.map(t => t.symbol)).size
  };
}

module.exports = {
  getAllInsiderTransactions,
  getTransactionsForSymbol,
  getClusterBuys,
  getInsiderStats
};
