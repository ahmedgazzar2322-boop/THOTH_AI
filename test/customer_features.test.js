'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

// 1. Friction & Break-Even Math
function calculateEgxFriction(entryPrice, targetPrice, capitalEgp, brokerCommissionRate = 0.0015) {
  const shares = Math.max(1, Math.floor(capitalEgp / entryPrice));
  const buyVal = shares * entryPrice;
  const sellVal = shares * targetPrice;

  // EGX Official Statutory Rates (per side)
  const egxRate = 0.00012;  // 0.012%
  const fraRate = 0.00005;  // 0.005%
  const mcdrRate = 0.00010; // 0.010%
  const ipfRate = 0.00005;  // 0.005%
  const statRate = egxRate + fraRate + mcdrRate + ipfRate; // 0.032% per side

  const buyStat = buyVal * statRate;
  const sellStat = sellVal * statRate;
  const totalStat = buyStat + sellStat;

  const buyBroker = buyVal * brokerCommissionRate;
  const sellBroker = sellVal * brokerCommissionRate;
  const totalBroker = buyBroker + sellBroker;

  const totalFrictionEgp = totalStat + totalBroker;

  // Real Break-Even Per Share:
  const sellFeeRateTotal = statRate + brokerCommissionRate;
  const buyFeeRateTotal = statRate + brokerCommissionRate;
  const breakEvenPerShare = entryPrice * ((1 + buyFeeRateTotal) / (1 - sellFeeRateTotal));
  const breakEvenPct = ((breakEvenPerShare - entryPrice) / entryPrice) * 100;

  // Net Profit
  const grossProfitEgp = sellVal - buyVal;
  const netProfitEgp = grossProfitEgp - totalFrictionEgp;
  const netProfitPct = (netProfitEgp / buyVal) * 100;

  return {
    shares,
    buyVal,
    sellVal,
    totalStat,
    totalBroker,
    totalFrictionEgp,
    breakEvenPerShare,
    breakEvenPct,
    grossProfitEgp,
    netProfitEgp,
    netProfitPct
  };
}

test('Customer Feature: EGX Friction & Break-Even Math verification', () => {
  // Test with 50,000 EGP capital on a stock at 100.00 EGP aiming for 115.00 EGP (+15%)
  const res = calculateEgxFriction(100.0, 115.0, 50000, 0.0015);

  assert.equal(res.shares, 500);
  assert.equal(res.buyVal, 50000);
  assert.equal(res.sellVal, 57500);

  // Round-trip statutory fees: 50,000 * 0.00032 + 57,500 * 0.00032 = 16 + 18.4 = 34.4 EGP
  assert.ok(Math.abs(res.totalStat - 34.4) < 0.01);

  // Broker fees: 50,000 * 0.0015 + 57,500 * 0.0015 = 75 + 86.25 = 161.25 EGP
  assert.ok(Math.abs(res.totalBroker - 161.25) < 0.01);

  // Total friction ~ 195.65 EGP
  assert.ok(Math.abs(res.totalFrictionEgp - 195.65) < 0.01);

  // Break-even must be higher than entry price (around +0.36% for pure commission/statutory)
  assert.ok(res.breakEvenPerShare > 100.0);
  assert.ok(res.breakEvenPct > 0.35 && res.breakEvenPct < 0.50);

  // On +15% gross, net profit must be positive and exceed 14.5%
  assert.ok(res.netProfitEgp > 7200);
  assert.ok(res.netProfitPct > 14.5);
});

test('Customer Feature: Micro-Scalp Trap Flagging', () => {
  // Retail tries +1.5% micro-scalp: 100.00 -> 101.50 with 0.25% classic broker
  const res = calculateEgxFriction(100.0, 101.5, 50000, 0.0025);
  // Real net profit is drastically cut by friction
  assert.ok(res.netProfitPct < 1.0, 'Net profit should be below 1% due to friction eating the scalp');
  assert.ok(res.netProfitEgp < 500, 'Net monetary gain should be trivial compared to risk');
});

test('Customer Feature: Cairo Time Session Window classification', () => {
  function classifySession(hour, minute, weekday) {
    if (!['Sun', 'Mon', 'Tue', 'Wed', 'Thu'].includes(weekday)) return 'MARKET_CLOSED';
    if (hour === 10 && minute < 15) return 'OPENING_SURGE';
    if ((hour === 12 && minute >= 30) || (hour === 13 && minute <= 30)) return 'MARGIN_CASCADE';
    if ((hour === 10 && minute >= 15) || hour === 11 || (hour === 12 && minute < 30)) return 'LIQUID_MORNING';
    if ((hour === 13 && minute > 30) || (hour === 14 && minute <= 15)) return 'LIQUID_AFTERNOON';
    if (hour === 14 && minute > 15 && minute <= 30) return 'CLOSING_AUCTION';
    return 'MARKET_CLOSED';
  }

  assert.equal(classifySession(10, 5, 'Sun'), 'OPENING_SURGE');
  assert.equal(classifySession(10, 20, 'Sun'), 'LIQUID_MORNING');
  assert.equal(classifySession(12, 45, 'Mon'), 'MARGIN_CASCADE');
  assert.equal(classifySession(13, 15, 'Tue'), 'MARGIN_CASCADE');
  assert.equal(classifySession(13, 45, 'Wed'), 'LIQUID_AFTERNOON');
  assert.equal(classifySession(14, 20, 'Thu'), 'CLOSING_AUCTION');
  assert.equal(classifySession(15, 0, 'Wed'), 'MARKET_CLOSED');
  assert.equal(classifySession(11, 0, 'Fri'), 'MARKET_CLOSED');
});
