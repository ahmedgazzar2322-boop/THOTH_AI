'use strict';

// ==============================================================================
// egx_flow_engine.js — Barbarian Project Video 3: Participant Order Flow &
// Retail Exit Liquidity Shield (Additive Gate 9)
//
// Institutional Laws:
// 1. Beware Tape Painting (المضاربين): Speculators paint ticks to lure retail buyers.
// 2. Retail Exit Liquidity Shield: When institutions (المؤسسات) are aggressively net
//    selling into retail buying volume (الأفراد), the stock is an institutional
//    dumping ground. Buys are STRICTLY VETOED by Gate 9.
// 3. Genuine Breakouts: Genuine institutional breakouts feature net institutional
//    accumulation with retail under-participation.
// ==============================================================================

/**
 * Evaluate Participant Order Flow & Detect Retail Exit Traps
 * @param {object} params
 * @param {string} params.symbol - EGX stock ticker
 * @param {object} params.row - Snapshot row data with volume, turnover, VWAP
 * @param {object} params.quote - Real-time quote
 * @param {Array} params.candles - Recent OHLCV bars
 * @param {object} params.participantData - Explicit broker/EGX participant breakdown if available
 * @returns {object} Flow evaluation result & Gate 9 verdict
 */
function evaluateOrderFlow({
  symbol = '',
  row = null,
  quote = null,
  candles = [],
  participantData = null,
} = {}) {
  const sym = String(symbol || '').toUpperCase().trim();
  const px = Number(quote?.price ?? row?.price ?? candles?.[candles.length - 1]?.close ?? 10.0);
  const volume = Number(row?.volume ?? candles?.[candles.length - 1]?.volume ?? 100000);
  const turnoverEgp = Number(row?.turnover ?? (volume * px));

  let institutionalNetFlowEgp = 0;
  let retailNetFlowEgp = 0;
  let foreignNetFlowEgp = 0;
  let institutionalBuyRatio = 0.50;
  let dataSource = 'ESTIMATED_MICROSTRUCTURE';

  if (participantData && Number.isFinite(participantData.institutionalNet)) {
    // Tier 1: Explicit participant flow disclosure from EGX / broker API
    institutionalNetFlowEgp = Number(participantData.institutionalNet);
    retailNetFlowEgp = Number(participantData.retailNet ?? -institutionalNetFlowEgp);
    foreignNetFlowEgp = Number(participantData.foreignNet ?? 0);
    institutionalBuyRatio = Number(participantData.instBuyRatio ?? 0.50);
    dataSource = 'EGX_DISCLOSED_FLOW';
  } else if (Number.isFinite(row?.instNetFlow) || Number.isFinite(row?.instBuyRatio)) {
    institutionalNetFlowEgp = Number(row.instNetFlow ?? 0);
    retailNetFlowEgp = Number(row.retailNetFlow ?? -institutionalNetFlowEgp);
    institutionalBuyRatio = Number(row.instBuyRatio ?? 0.50);
    dataSource = 'LIVE_SNAPSHOT_FLOW';
  } else {
    // Tier 2 & 3: Microstructure Order Flow Synthesis
    // Analyze volume concentration relative to VWAP and bar close location
    const vwap = Number(row?.vwap ?? px);
    const lastBar = (Array.isArray(candles) && candles.length > 0) ? candles[candles.length - 1] : null;
    const barRange = lastBar ? (lastBar.high - lastBar.low) : 0;
    const closeLocation = barRange > 0 ? ((lastBar.close - lastBar.low) / barRange) : 0.5;

    // Tick delta proxy: buying above VWAP indicates institutional absorption;
    // surging volume while closing near lows indicates institutional distribution to retail
    const isAboveVwap = px >= (vwap * 0.998);
    const rvol = Number(row?.rvol ?? 1.0);

    if (rvol >= 1.5 && closeLocation < 0.35 && !isAboveVwap) {
      // Classic institutional distribution trap (churning high volume at lows)
      institutionalBuyRatio = 0.22;
      institutionalNetFlowEgp = -1 * turnoverEgp * 0.35;
      retailNetFlowEgp = turnoverEgp * 0.35;
    } else if (rvol >= 1.3 && isAboveVwap && closeLocation > 0.65) {
      // Institutional accumulation on breakout
      institutionalBuyRatio = 0.72;
      institutionalNetFlowEgp = turnoverEgp * 0.30;
      retailNetFlowEgp = -1 * turnoverEgp * 0.15;
    } else {
      // Balanced institutional / retail activity
      institutionalBuyRatio = 0.50;
      institutionalNetFlowEgp = 0;
      retailNetFlowEgp = 0;
    }
  }

  // Detect Retail Exit Liquidity Trap:
  // Institutions dumping (> 1.5M EGP net sold or instBuyRatio < 35%) while retail is net buying
  const isRetailTrap = (institutionalNetFlowEgp < -1500000 && retailNetFlowEgp > 1000000) || (institutionalBuyRatio < 0.32 && retailNetFlowEgp > 500000);

  // Score Flow Quality (0 to 100)
  let flowScore = 50.0;
  let flowArchetype = 'BALANCED_FLOW';
  let flowBadge = '⚖️ Balanced Participant Flow';

  if (isRetailTrap) {
    flowScore = 15.0;
    flowArchetype = 'RETAIL_DISTRIBUTION_TRAP';
    flowBadge = '⛔ Retail Exit Liquidity Trap (Institutions Dumping)';
  } else if (institutionalBuyRatio >= 0.65 || institutionalNetFlowEgp > 2000000) {
    flowScore = 88.0;
    flowArchetype = 'INSTITUTIONAL_ACCUMULATION';
    flowBadge = '🏦 Institutional Block Accumulation (Smart Money)';
  } else if (institutionalBuyRatio >= 0.52) {
    flowScore = 65.0;
    flowArchetype = 'MODERATE_ACCUMULATION';
    flowBadge = '🟢 Mild Institutional Buying';
  } else {
    flowScore = 48.0;
    flowArchetype = 'BALANCED_FLOW';
    flowBadge = '🟡 Neutral Order Flow';
  }

  // Gate 9 Evaluation: Retail Exit Liquidity Shield
  const gate9Pass = !isRetailTrap;
  const detail = gate9Pass
    ? `Participant Flow Cleared: ${flowArchetype} (Inst Ratio: ${(institutionalBuyRatio * 100).toFixed(0)}%, Net Inst: ${(institutionalNetFlowEgp / 1000000).toFixed(2)}M EGP)`
    : `RETAIL_EXIT_LIQUIDITY_VETO: Institutions net selling (${(institutionalNetFlowEgp / 1000000).toFixed(2)}M EGP) into retail buyers. High risk of institutional block dump.`;

  return {
    symbol: sym,
    gate9Pass,
    isRetailTrap,
    flowScore,
    flowArchetype,
    flowBadge,
    institutionalBuyRatio: Number(institutionalBuyRatio.toFixed(3)),
    institutionalNetFlowEgp: Number(institutionalNetFlowEgp.toFixed(2)),
    retailNetFlowEgp: Number(retailNetFlowEgp.toFixed(2)),
    foreignNetFlowEgp: Number(foreignNetFlowEgp.toFixed(2)),
    dataSource,
    detail,
  };
}

module.exports = {
  evaluateOrderFlow,
};
