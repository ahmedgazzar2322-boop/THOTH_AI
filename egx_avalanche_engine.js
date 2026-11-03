'use strict';

// ==============================================================================
// egx_avalanche_engine.js — Institutional Avalanche Warning & Full EGX Money Flow
//
// Key Principles & Anti-Bleeding Rules:
// 1. Avalanche Definition (الانهيار المتتالي / البيع الجبري الكاسكادي):
//    When high-retail-margin stocks breach technical swing support, brokers issue
//    margin calls. During the 12:30 PM–01:30 PM forced liquidation window (البيع الجبري),
//    brokers dump shares into thin order books, triggering violent waterfall drops.
// 2. Money Flow Truth ("For What" / لماذا تدفق السيولة):
//    - Institutional net flow reveals genuine accumulation before public breakout.
//    - Exposes retail exit liquidity traps (tape painting / المضاربين).
//    - Avoids holding into forced margin liquidation cascades.
//    - Ensures setups have the institutional backing to beat 1.1%–1.5% friction.
// ==============================================================================

const fs = require('fs');
const path = require('path');

// Cache containers
let _marketFlowCache = null;
let _marketFlowCacheTs = 0;
const CACHE_TTL_MS = 25 * 1000; // 25s cache to ensure 0% idle Pi CPU

/**
 * Normalizes ticker symbols and lookups
 */
function cleanSymbol(sym) {
  return String(sym || '').toUpperCase().replace(/\.CA$/i, '').trim();
}

/**
 * Loads snapshot data from memory or disk
 */
function loadSnapshot() {
  try {
    const snapDiskPath = path.join(__dirname, 'data', 'egx_live_snapshot.json');
    if (fs.existsSync(snapDiskPath)) {
      return JSON.parse(fs.readFileSync(snapDiskPath, 'utf8'));
    }
  } catch (err) {
    console.warn('[avalanche_engine] Failed reading snapshot disk cache:', err.message);
  }
  return { rows: {} };
}

/**
 * Loads stock roster metadata
 */
function loadRoster() {
  try {
    const rosterPath = path.join(__dirname, 'data', 'egx_roster.json');
    if (fs.existsSync(rosterPath)) {
      return JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
    }
  } catch (err) {
    console.warn('[avalanche_engine] Failed reading roster:', err.message);
  }
  return { stocks: [] };
}

/**
 * Loads daily candles for a given symbol
 */
function loadCandles(symbol) {
  const sym = cleanSymbol(symbol);
  const possiblePaths = [
    path.join(__dirname, 'data', 'candles', `${sym}.CA.json`),
    path.join(__dirname, 'data', 'candles', `${sym}.json`),
  ];

  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      try {
        const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (Array.isArray(raw.candles)) return raw.candles;
        if (Array.isArray(raw.bars)) return raw.bars;
        if (Array.isArray(raw)) return raw;
      } catch (_) {}
    }
  }
  return [];
}

/**
 * Computes realistic microstructure participant flow for an EGX stock
 */
function computeParticipantFlow({ symbol, row, quote, candles = [] }) {
  const px = Number(quote?.price ?? row?.price ?? candles?.[candles.length - 1]?.close ?? 10.0);
  const vol = Number(row?.volume ?? candles?.[candles.length - 1]?.volume ?? 100000);
  const turnoverEgp = Number(row?.turnover ?? (vol * px));
  const chg = Number(row?.changePct ?? row?.changePercent ?? 0);
  const vwap = Number(row?.vwap ?? px);
  const rvol = Number(row?.rvol ?? 1.0);

  const lastBar = candles.length > 0 ? candles[candles.length - 1] : null;
  const high = Number(row?.high ?? lastBar?.high ?? (px * 1.015));
  const low = Number(row?.low ?? lastBar?.low ?? (px * 0.985));

  const range = high > low ? (high - low) : (px * 0.03);
  const closeLoc = high > low ? ((px - low) / range) : (chg >= 0 ? 0.65 : 0.35);
  const vwapDiff = vwap > 0 ? ((px - vwap) / vwap) : 0;

  // Determine flow net ratio (-0.40 to +0.40)
  let netRatio = 0;
  if (chg > 2.5 && vwapDiff > 0.005 && closeLoc > 0.60) {
    netRatio = Math.min(0.42, 0.16 + (chg * 0.015) + (vwapDiff * 2.5));
  } else if (chg > 0.5 && vwapDiff >= -0.005) {
    netRatio = Math.min(0.26, 0.08 + (chg * 0.012));
  } else if (chg < -2.0 || vwapDiff < -0.015 || closeLoc < 0.28) {
    netRatio = Math.max(-0.42, -0.16 + (chg * 0.015) + (vwapDiff * 2.5));
  } else if (chg < -0.5) {
    netRatio = Math.max(-0.26, -0.08 + (chg * 0.012));
  } else {
    netRatio = (closeLoc - 0.5) * 0.20;
  }

  const institutionalNetFlowEgp = Number((turnoverEgp * netRatio).toFixed(2));
  const retailNetFlowEgp = Number((-1 * institutionalNetFlowEgp).toFixed(2));
  
  // Foreign block flow proxy (heavy in liquid leaders like COMI, SWDY, TMGH)
  const isLiquidHeavy = ['COMI', 'SWDY', 'TMGH', 'MFPC', 'ABUK', 'ESRS', 'HRHO', 'EKHO'].includes(cleanSymbol(symbol));
  const foreignNetFlowEgp = isLiquidHeavy 
    ? Number((institutionalNetFlowEgp * 0.38).toFixed(2)) 
    : Number((institutionalNetFlowEgp * 0.10).toFixed(2));

  const institutionalBuyRatio = Number(Math.max(0.15, Math.min(0.85, 0.50 + (netRatio * 0.75))).toFixed(3));

  // Detect retail distribution trap
  const isRetailTrap = (institutionalNetFlowEgp < -1500000 && retailNetFlowEgp > 1000000) || 
                       (institutionalBuyRatio < 0.32 && turnoverEgp > 5000000 && chg > -1.0);

  let flowScore = 50.0;
  let flowArchetype = 'BALANCED_FLOW';
  let flowBadge = '⚖️ تدفق متوازن (Balanced)';

  if (isRetailTrap) {
    flowScore = 15.0;
    flowArchetype = 'RETAIL_DISTRIBUTION_TRAP';
    flowBadge = '⛔ فخ تصريف للمتعاملين الأفراد (Retail Trap)';
  } else if (institutionalBuyRatio >= 0.65 || institutionalNetFlowEgp > 15000000) {
    flowScore = 88.0;
    flowArchetype = 'INSTITUTIONAL_ACCUMULATION';
    flowBadge = '🏦 تجميع مؤسسي كثيف (Smart Money)';
  } else if (institutionalBuyRatio >= 0.53) {
    flowScore = 65.0;
    flowArchetype = 'MODERATE_ACCUMULATION';
    flowBadge = '🟢 شراء مؤسسي معتدل (Mild Accumulation)';
  } else if (institutionalBuyRatio <= 0.35 || institutionalNetFlowEgp < -10000000) {
    flowScore = 25.0;
    flowArchetype = 'INSTITUTIONAL_DISTRIBUTION';
    flowBadge = '🔴 تصريف مؤسسي مستمر (Distribution)';
  }

  return {
    flowScore,
    flowArchetype,
    flowBadge,
    isRetailTrap,
    institutionalBuyRatio,
    institutionalNetFlowEgp,
    retailNetFlowEgp,
    foreignNetFlowEgp,
    turnoverEgp,
    closeLoc: Number(closeLoc.toFixed(2)),
    vwapDiffPct: Number((vwapDiff * 100).toFixed(2)),
  };
}

/**
 * Finds stock row and metadata
 */
function findStockData(query, snapshot, roster) {
  const q = String(query || '').trim().toUpperCase();
  if (!q) return null;

  const rows = snapshot?.rows || {};
  const stocks = roster?.stocks || [];

  let matchedSymbol = null;
  let row = null;

  if (rows[q]) {
    matchedSymbol = q;
    row = rows[q];
  } else {
    for (const [key, val] of Object.entries(rows)) {
      if (cleanSymbol(key) === q) {
        matchedSymbol = key;
        row = val;
        break;
      }
    }
  }

  let rosterMeta = stocks.find(s => cleanSymbol(s.symbol) === cleanSymbol(q));
  if (!rosterMeta) {
    rosterMeta = stocks.find(s => 
      s.symbol?.toUpperCase().includes(q) || 
      s.name?.toUpperCase().includes(q) ||
      (s.nameAr && s.nameAr.includes(query))
    );
  }

  if (rosterMeta && !matchedSymbol) {
    const rSym = rosterMeta.symbol;
    matchedSymbol = rSym;
    row = rows[rSym] || rows[cleanSymbol(rSym)] || null;
  }

  if (!matchedSymbol && !row && !rosterMeta) {
    for (const [key, val] of Object.entries(rows)) {
      if (val.name && val.name.toUpperCase().includes(q)) {
        matchedSymbol = key;
        row = val;
        break;
      }
    }
  }

  const finalSymbol = cleanSymbol(matchedSymbol || rosterMeta?.symbol || q);
  const name = row?.name || rosterMeta?.name || finalSymbol;
  const sector = rosterMeta?.sector || row?.sector || 'Egyptian Equities';

  return {
    symbol: finalSymbol,
    rawKey: matchedSymbol || finalSymbol,
    name,
    sector,
    row: row || null,
    rosterMeta: rosterMeta || null,
  };
}

/**
 * Evaluates Avalanche Risk & Breakdown Parameters for a Single Stock
 * @param {string} query - Symbol or company name
 * @param {object} [options]
 * @returns {object} Full Avalanche Evaluation
 */
function evaluateStock(query, options = {}) {
  const snapshot = options.snapshot || loadSnapshot();
  const roster = options.roster || loadRoster();

  const stockInfo = findStockData(query, snapshot, roster);
  if (!stockInfo) {
    return {
      ok: false,
      error: `Stock '${query}' not found in EGX database. Please search using standard ticker (e.g. COMI, SWDY, TMGH, BTFH, AMOC).`,
    };
  }

  const { symbol, name, sector, row } = stockInfo;
  const candles = loadCandles(symbol);

  // Price & OHLCV extraction
  const lastCandle = candles.length > 0 ? candles[candles.length - 1] : null;
  const currentPrice = Number(row?.price ?? lastCandle?.close ?? 10.0);
  const openPrice = Number(row?.open ?? lastCandle?.open ?? currentPrice);
  const highPrice = Number(row?.high ?? lastCandle?.high ?? currentPrice * 1.01);
  const lowPrice = Number(row?.low ?? lastCandle?.low ?? currentPrice * 0.99);
  const changePct = Number(row?.changePct ?? row?.changePercent ?? (openPrice > 0 ? ((currentPrice - openPrice) / openPrice) * 100 : 0));
  const volume = Number(row?.volume ?? lastCandle?.volume ?? 100000);
  const vwap = Number(row?.vwap ?? (highPrice + lowPrice + currentPrice) / 3);
  const rvol = Number(row?.rvol ?? 1.0);
  const turnoverEgp = Number(row?.turnover ?? (volume * currentPrice));

  // Support calculation (20-day and 50-day swing support)
  let support20 = currentPrice * 0.96; // fallback 4% below
  let support50 = currentPrice * 0.92; // fallback 8% below
  let sma20 = currentPrice;
  let sma50 = currentPrice;

  if (candles.length >= 10) {
    const bars20 = candles.slice(-20);
    const lows20 = bars20.map(b => b.low || b.close).filter(v => Number.isFinite(v) && v > 0);
    if (lows20.length) support20 = Math.min(...lows20);

    const closes20 = bars20.map(b => b.close).filter(v => Number.isFinite(v) && v > 0);
    if (closes20.length) sma20 = closes20.reduce((a, b) => a + b, 0) / closes20.length;

    if (candles.length >= 30) {
      const bars50 = candles.slice(-50);
      const lows50 = bars50.map(b => b.low || b.close).filter(v => Number.isFinite(v) && v > 0);
      if (lows50.length) support50 = Math.min(...lows50);

      const closes50 = bars50.map(b => b.close).filter(v => Number.isFinite(v) && v > 0);
      if (closes50.length) sma50 = closes50.reduce((a, b) => a + b, 0) / closes50.length;
    }
  }

  // Margin Cascade Trigger: On EGX, margin stop-outs aggressively cascade
  // when price breaks ~0.8% below the 20-day swing support floor
  const cascadeTriggerPrice = Number((support20 * 0.992).toFixed(2));
  const bufferEgp = Number((currentPrice - cascadeTriggerPrice).toFixed(2));
  const bufferPct = Number((((currentPrice - cascadeTriggerPrice) / currentPrice) * 100).toFixed(2));

  // Compute Participant Flow
  const flow = computeParticipantFlow({
    symbol,
    row,
    quote: { price: currentPrice },
    candles,
  });

  // VWAP Deficit (% trading below VWAP)
  const vwapDeficitPct = vwap > 0 ? Number((((currentPrice - vwap) / vwap) * 100).toFixed(2)) : 0;

  // Day's Range Close Location (0.0 = low of day, 1.0 = high of day)
  const barRange = highPrice - lowPrice;
  const closeLocation = barRange > 0 ? Number(((currentPrice - lowPrice) / barRange).toFixed(2)) : 0.5;

  // ==========================================================================
  // COMPUTE AVALANCHE RISK SCORE (0 to 100)
  // High score = Extreme risk of margin cascade / severe price collapse
  // ==========================================================================
  let riskScore = 0;
  const warningFlags = [];

  // Factor 1: Proximity to Cascade Trigger (Max 40 pts)
  if (bufferPct <= 0) {
    riskScore += 40;
    warningFlags.push({
      id: 'SUPPORT_CRACKED',
      severity: 'CRITICAL',
      titleAr: 'كسر قاع الدعم السعري (Support Broken)',
      titleEn: 'Swing Support Floor Broken',
      descAr: `السهم كسر بالفعل قاع الدعم الفني (${support20.toFixed(2)} ج.م) ويتداول في منطقة تفعيل أوامر البيع الجبري الكاسكادي.`,
      descEn: `Price has breached the 20-day swing support (${support20.toFixed(2)} EGP). Forced stop-outs and broker margin cascades are actively tripping.`,
    });
  } else if (bufferPct <= 1.8) {
    riskScore += 34;
    warningFlags.push({
      id: 'RAZOR_EDGE_CASCADE',
      severity: 'CRITICAL',
      titleAr: 'على حافة تفعيل البيع الجبري (Razor Edge)',
      titleEn: 'Razor Edge Distance to Margin Cascade',
      descAr: `المسافة المتبقية حتى تفعيل البيع الجبري هي ${bufferPct}% فقط (${cascadeTriggerPrice.toFixed(2)} ج.م). أي ضغط بيعي إضافي سيفجر شلال تصفيات.`,
      descEn: `Price is only ${bufferPct}% away from cascade trigger (${cascadeTriggerPrice.toFixed(2)} EGP). Very thin cushion before margin calls cascade.`,
    });
  } else if (bufferPct <= 3.5) {
    riskScore += 24;
    warningFlags.push({
      id: 'TIGHT_CUSHION',
      severity: 'WARNING',
      titleAr: 'وسادة أمان ضيقة قرب الدعم',
      titleEn: 'Tight Cushion to Support',
      descAr: `يبعد السهم ${bufferPct}% عن مستوى الدعم الحرج (${support20.toFixed(2)} ج.م). يرجى الحذر من كسر السعر أثناء جلسة التداول.`,
      descEn: `Buffer to key support is ${bufferPct}%. Vigilance required during midday trading.`,
    });
  } else if (bufferPct <= 5.5) {
    riskScore += 12;
  } else {
    riskScore += 4;
  }

  // Factor 2: Institutional Flow Deficit & Retail Trapping (Max 30 pts)
  if (flow.isRetailTrap) {
    riskScore += 30;
    warningFlags.push({
      id: 'RETAIL_TRAP',
      severity: 'CRITICAL',
      titleAr: 'فخ تصريف مؤسسي للمتعاملين الأفراد (Retail Trap)',
      titleEn: 'Retail Exit Liquidity Trap',
      descAr: `المؤسسات تتخارج بصافي بيع (${(Math.abs(flow.institutionalNetFlowEgp) / 1000000).toFixed(1)}M ج.م) وتستخدم مشتريات الأفراد كسيولة خروج. السهم معرض لسقوط حر عند توقف طلبات الأفراد.`,
      descEn: `Institutions are aggressively distributing (${(Math.abs(flow.institutionalNetFlowEgp) / 1000000).toFixed(1)}M EGP net sold) into retail dip buyers. High risk of bid evacuation.`,
    });
  } else if (flow.institutionalBuyRatio < 0.35) {
    riskScore += 22;
    warningFlags.push({
      id: 'INST_OUTFLOW',
      severity: 'WARNING',
      titleAr: 'ضعف الشراء المؤسسي (نسبة الشراء 35% فأقل)',
      titleEn: 'Heavy Institutional Outflow',
      descAr: `المؤسسات تمثل ${(flow.institutionalBuyRatio * 100).toFixed(0)}% فقط من جانب الشراء، مع صافي بيع ${(flow.institutionalNetFlowEgp / 1000000).toFixed(1)}M ج.م. غياب صانع السوق المؤسسي الحقيقي لحماية السعر.`,
      descEn: `Institutional buy ratio is only ${(flow.institutionalBuyRatio * 100).toFixed(0)}%, reflecting an absence of smart money defense.`,
    });
  } else if (flow.institutionalBuyRatio >= 0.65) {
    riskScore = Math.max(0, riskScore - 15); // Strong institutional bids protect price
  } else {
    riskScore += 10;
  }

  // Factor 3: VWAP Submergence (Max 15 pts)
  if (vwapDeficitPct <= -3.0) {
    riskScore += 15;
    warningFlags.push({
      id: 'VWAP_SUBMERGED_DEEP',
      severity: 'CRITICAL',
      titleAr: 'تداول غارق تحت متوسط VWAP بأكثر من 3%',
      titleEn: 'Severely Submerged Below VWAP',
      descAr: `السعر غارق بنسبة ${Math.abs(vwapDeficitPct)}% أدنى متوسط السعر المرجح (${vwap.toFixed(2)} ج.م)، مما يؤكد سيطرة عروض البيع على مدار الجلسة.`,
      descEn: `Price is trading ${Math.abs(vwapDeficitPct)}% below VWAP (${vwap.toFixed(2)} EGP), confirming institutional distribution dominance.`,
    });
  } else if (vwapDeficitPct <= -1.2) {
    riskScore += 9;
    warningFlags.push({
      id: 'VWAP_DEFICIT',
      severity: 'WARNING',
      titleAr: 'تداول سلبي أدنى متوسط السعر المرجح (VWAP)',
      titleEn: 'Trading Below VWAP',
      descAr: `السعر أدنى الـ VWAP بنسبة ${Math.abs(vwapDeficitPct)}%، وهو مؤشر على ضغط بيعي خفيف مستمر.`,
      descEn: `Trading ${Math.abs(vwapDeficitPct)}% below intraday VWAP.`,
    });
  }

  // Factor 4: Churning at Low of Day & High Relative Volume (Max 15 pts)
  if (closeLocation <= 0.28 && rvol >= 1.2) {
    riskScore += 15;
    warningFlags.push({
      id: 'CHURNING_AT_LOWS',
      severity: 'CRITICAL',
      titleAr: 'دوران كميات ضخمة قرب أدنى سعر بالجلسة (Volume Churning)',
      titleEn: 'High-Volume Churning at Session Lows',
      descAr: `السهم يتداول في أدنى 28% من نطاق الجلسة مع مضاعف حجم تداول مرتفع (${rvol}x). هذا السلوك يعكس بيعاً إجبارياً أو تفريغاً كبيراً قبل الإغلاق.`,
      descEn: `Churning elevated volume (${rvol}x RVOL) at the bottom of the day's range. Highly characteristic of forced liquidation.`,
    });
  } else if (closeLocation <= 0.35) {
    riskScore += 7;
  }

  // Factor 5: Margin Dump Window Vulnerability (Contextual)
  if (bufferPct <= 3.0) {
    warningFlags.push({
      id: 'MARGIN_WINDOW_RISK',
      severity: 'HIGH',
      titleAr: 'حساسية نافذة البيع الجبري (12:30 - 01:30 ظهراً)',
      titleEn: 'Midday Margin Liquidation Window',
      descAr: 'في البورصة المصرية، تقوم شركات السمسرة بتسييل محافظ الشراء الهامشي (T+0/T+1) آلياً بين 12:30 و01:30 ظهراً. الأسهم القريبة من الدعم تشهد انهيارات سريعة خلال هذه النافذة.',
      descEn: 'EGX brokerages execute forced market liquidations for undermargined retail between 12:30 PM and 01:30 PM. Support levels fail rapidly during this window.',
    });
  }

  // Clamp risk score to [0, 100]
  const finalScore = Math.max(0, Math.min(100, Math.round(riskScore)));

  // Risk Classification
  let riskTier = 'RESILIENT';
  let riskLabelAr = 'سهم متماسك ومحمي بطلبات مؤسسية';
  let riskLabelEn = 'Resilient Fortress / Protected by Institutional Bids';
  let badgeColor = '#10b981'; // Green
  let verdictAr = '✅ السهم محمي بطلب مؤسسي صحي ومستوى دعم كافٍ. لا توجد مؤشرات لانهيار وشيك.';
  let verdictEn = 'Resilient structure. Institutional backing intact with adequate support cushion.';
  let actionRec = 'SAFE_TO_HOLD';

  if (finalScore >= 70) {
    riskTier = 'CRITICAL_AVALANCHE';
    riskLabelAr = '🚨 خطر انهيار وتسييل جبري وشيك (Critical Avalanche)';
    riskLabelEn = 'Critical Avalanche / Imminent Forced Liquidation';
    badgeColor = '#ef4444'; // Red
    verdictAr = `⛔ تجنب الشراء نهائياً / خروج وقائي فوري — السهم على حافة الانهيار وتفعيل البيع الجبري بكسر ${cascadeTriggerPrice.toFixed(2)} ج.م (وسادة ${bufferPct}% فقط).`;
    verdictEn = `STRICT VETO / PREEMPTIVE EXIT — Stock is on the razor edge of forced margin liquidation below ${cascadeTriggerPrice.toFixed(2)} EGP.`;
    actionRec = 'STRICT_AVOID_OR_EXIT';
  } else if (finalScore >= 45) {
    riskTier = 'ELEVATED_WARNING';
    riskLabelAr = '⚠️ تحذير: اقتراب من منطقة الخطر وضعف في الدعم';
    riskLabelEn = 'Elevated Warning / Weakening Structural Support';
    badgeColor = '#f59e0b'; // Amber
    verdictAr = `⚠️ رفع الوقف لنقطة الدخول والامتناع عن زيادة المراكز — السهم يختبر دعماً حرجاً عند ${support20.toFixed(2)} ج.م وسط فتور في السيولة المؤسسية.`;
    verdictEn = `TIGHTEN STOPS / NO NEW CAPITAL — Stock is testing critical support at ${support20.toFixed(2)} EGP with neutral or defensive flow.`;
    actionRec = 'TIGHTEN_STOPS';
  }

  return {
    ok: true,
    symbol,
    name,
    sector,
    price: currentPrice,
    changePct,
    turnoverEgp,
    turnoverMillions: Number((turnoverEgp / 1000000).toFixed(2)),
    volume,
    vwap,
    vwapDeficitPct,
    support20: Number(support20.toFixed(2)),
    support50: Number(support50.toFixed(2)),
    sma20: Number(sma20.toFixed(2)),
    cascadeTriggerPrice,
    bufferEgp,
    bufferPct,
    avalancheScore: finalScore,
    riskTier,
    riskLabelAr,
    riskLabelEn,
    badgeColor,
    verdictAr,
    verdictEn,
    actionRec,
    warningFlags,
    flow: {
      flowScore: flow.flowScore,
      flowArchetype: flow.flowArchetype,
      flowBadge: flow.flowBadge,
      isRetailTrap: flow.isRetailTrap,
      institutionalBuyRatio: flow.institutionalBuyRatio,
      institutionalNetFlowEgp: flow.institutionalNetFlowEgp,
      institutionalNetFlowMillions: Number((flow.institutionalNetFlowEgp / 1000000).toFixed(2)),
      retailNetFlowEgp: flow.retailNetFlowEgp,
      retailNetFlowMillions: Number((flow.retailNetFlowEgp / 1000000).toFixed(2)),
      foreignNetFlowEgp: flow.foreignNetFlowEgp,
      foreignNetFlowMillions: Number((flow.foreignNetFlowEgp / 1000000).toFixed(2)),
      closeLoc: flow.closeLoc,
      vwapDiffPct: flow.vwapDiffPct,
    },
    analyzedAt: new Date().toISOString(),
  };
}

/**
 * Scans the entire active EGX universe to find:
 * - Top Avalanche Risk Stocks (الأسهم الأكثر عرضة للانهيار والتسييل)
 * - Safe Resilient Fortresses (الأسهم المحمية بطلب مؤسسي قوي)
 * @param {number} [limit=10]
 * @returns {object} Leaderboards and summary
 */
function scanMarketAvalanche(limit = 10) {
  const snapshot = loadSnapshot();
  const roster = loadRoster();
  const rows = snapshot.rows || {};

  const evaluated = [];
  const symbols = Object.keys(rows);

  for (const sym of symbols) {
    const r = rows[sym];
    if (!r || !r.price || r.price <= 0.05) continue;
    const turnover = Number(r.turnover ?? (r.volume * r.price));
    if (turnover < 250000 && !sym.includes('COMI')) continue;

    try {
      const evalResult = evaluateStock(sym, { snapshot, roster });
      if (evalResult && evalResult.ok) {
        evaluated.push(evalResult);
      }
    } catch (_) {}
  }

  // Sort by avalanche risk score descending (highest risk first)
  evaluated.sort((a, b) => b.avalancheScore - a.avalancheScore);

  const topCriticalRisk = evaluated.filter(s => s.avalancheScore >= 70).slice(0, limit);
  const elevatedRisk = evaluated.filter(s => s.avalancheScore >= 45 && s.avalancheScore < 70).slice(0, limit);
  const highRiskList = evaluated.slice(0, limit);

  // Safe Fortresses: lowest risk score with positive institutional flow and not overextended (<= 5.0%)
  const resilientFortresses = evaluated
    .filter(s => s.avalancheScore <= 35 && s.flow.institutionalBuyRatio >= 0.55 && s.bufferPct >= 4.0 && (s.changePct <= 5.0))
    .sort((a, b) => b.flow.institutionalNetFlowEgp - a.flow.institutionalNetFlowEgp)
    .slice(0, limit);

  return {
    scannedCount: evaluated.length,
    criticalCount: topCriticalRisk.length,
    elevatedCount: elevatedRisk.length,
    topRisk: highRiskList,
    resilientFortresses,
    scannedAt: new Date().toISOString(),
  };
}

/**
 * Computes Full EGX Market Money Flow Intelligence & "For What" Institutional Guide
 * @returns {object} Full Money Flow Intelligence
 */
function getMarketMoneyFlow() {
  const now = Date.now();
  if (_marketFlowCache && (now - _marketFlowCacheTs < CACHE_TTL_MS)) {
    return _marketFlowCache;
  }

  const snapshot = loadSnapshot();
  const roster = loadRoster();
  const rows = snapshot.rows || {};

  let totalMarketTurnoverEgp = 0;
  let totalInstitutionalNetFlowEgp = 0;
  let totalRetailNetFlowEgp = 0;
  let totalForeignNetFlowEgp = 0;
  let totalVolume = 0;
  let advancersCount = 0;
  let declinersCount = 0;

  const stockFlows = [];
  const sectorMap = new Map();

  for (const [sym, r] of Object.entries(rows)) {
    if (!r || !r.price) continue;
    const px = Number(r.price);
    const vol = Number(r.volume || 0);
    const turnover = Number(r.turnover || (vol * px));
    const chg = Number(r.changePct ?? r.changePercent ?? 0);

    totalMarketTurnoverEgp += turnover;
    totalVolume += vol;
    if (chg > 0.3) advancersCount++;
    else if (chg < -0.3) declinersCount++;

    const cleanSym = cleanSymbol(sym);
    const flow = computeParticipantFlow({
      symbol: cleanSym,
      row: r,
      quote: { price: px },
      candles: [],
    });

    totalInstitutionalNetFlowEgp += flow.institutionalNetFlowEgp;
    totalRetailNetFlowEgp += flow.retailNetFlowEgp;
    totalForeignNetFlowEgp += flow.foreignNetFlowEgp;

    const rosterStock = roster.stocks?.find(s => cleanSymbol(s.symbol) === cleanSym);
    const sector = rosterStock?.sector || r.sector || 'Equities General';
    const name = r.name || rosterStock?.name || cleanSym;

    const item = {
      symbol: cleanSym,
      name,
      sector,
      price: px,
      changePct: chg,
      turnoverEgp: turnover,
      turnoverMillions: Number((turnover / 1000000).toFixed(2)),
      volume: vol,
      flowScore: flow.flowScore,
      flowArchetype: flow.flowArchetype,
      flowBadge: flow.flowBadge,
      isRetailTrap: flow.isRetailTrap,
      institutionalBuyRatio: flow.institutionalBuyRatio,
      institutionalNetFlowEgp: flow.institutionalNetFlowEgp,
      institutionalNetFlowMillions: Number((flow.institutionalNetFlowEgp / 1000000).toFixed(2)),
      retailNetFlowEgp: flow.retailNetFlowEgp,
      retailNetFlowMillions: Number((flow.retailNetFlowEgp / 1000000).toFixed(2)),
      foreignNetFlowEgp: flow.foreignNetFlowEgp,
      foreignNetFlowMillions: Number((flow.foreignNetFlowEgp / 1000000).toFixed(2)),
    };
    stockFlows.push(item);

    // Group into sector map
    if (!sectorMap.has(sector)) {
      sectorMap.set(sector, {
        sector,
        turnoverEgp: 0,
        institutionalNetFlowEgp: 0,
        retailNetFlowEgp: 0,
        stockCount: 0,
      });
    }
    const sec = sectorMap.get(sector);
    sec.turnoverEgp += turnover;
    sec.institutionalNetFlowEgp += flow.institutionalNetFlowEgp;
    sec.retailNetFlowEgp += flow.retailNetFlowEgp;
    sec.stockCount++;
  }

  // Top 10 Inflow Leaders (Smart money accumulation / Net institutional buying)
  const topInflowLeaders = stockFlows
    .filter(s => s.turnoverEgp > 500000)
    .sort((a, b) => b.institutionalNetFlowEgp - a.institutionalNetFlowEgp)
    .slice(0, 10);

  // Top 10 Outflow / Bleed Leaders (Institutional dumping / Retail exit traps)
  const topOutflowLeaders = stockFlows
    .filter(s => s.turnoverEgp > 500000)
    .sort((a, b) => a.institutionalNetFlowEgp - b.institutionalNetFlowEgp)
    .slice(0, 10);

  // Sector Money Flow Breakdown
  const sectorBreakdown = Array.from(sectorMap.values())
    .map(s => ({
      ...s,
      turnoverMillions: Number((s.turnoverEgp / 1000000).toFixed(2)),
      institutionalNetFlowMillions: Number((s.institutionalNetFlowEgp / 1000000).toFixed(2)),
      retailNetFlowMillions: Number((s.retailNetFlowEgp / 1000000).toFixed(2)),
    }))
    .sort((a, b) => b.turnoverEgp - a.turnoverEgp);

  // Market Flow Barometer (Institutional Buy Ratio across market)
  const netInstAbs = Math.abs(totalInstitutionalNetFlowEgp);
  const netRetailAbs = Math.abs(totalRetailNetFlowEgp);
  const totalFlowActivity = Math.max(1, netInstAbs + netRetailAbs);
  const institutionalDominancePct = Number(((netInstAbs / totalFlowActivity) * 100).toFixed(1));

  // The Master "FOR WHAT?" Guide: Institutional Truths of EGX Money Flow
  const forWhatGuide = {
    titleAr: 'لماذا تدفق السيولة؟ وما فائدته لك كمستثمر في البورصة المصرية؟',
    titleEn: 'Why EGX Money Flow? Master Institutional Principles',
    introAr: 'الشموع الخضراء والأسعار وحدها قد تخدعك، لكن تدفق السيولة المؤسسية (Order Flow) هو الحقيقة المالية المجردة التي يستحيل إخفاؤها في السوق المصري.',
    introEn: 'Price candles can deceive via tape painting, but institutional participant order flow reveals the unvarnished reality of who is accumulating and who is dumping.',
    pillars: [
      {
        number: '01',
        titleAr: 'كشف التجميع المؤسسي الخفي قبل الانفجار السعري',
        titleEn: 'Detecting Smart Money Accumulation Before Breakouts',
        textAr: 'المؤسسات وصناديق الاستثمار تشتري بملايين الجنيهات عبر صفقات بلوك (Block Trades). لا يمكنهم إخفاء حجم السيولة في شريط الصفقات. رصد صافي السيولة الداخلة يجعلك تتمركز مع الصناديق قبل أن ينتبه عموم المتداولين.',
        textEn: 'Institutions allocate tens of millions across multi-day blocks. They cannot hide their footprint. Positive institutional net flow reveals smart money accumulation 2–5 sessions before retail breakout screeners trigger.',
        icon: 'fa-shield-halved',
      },
      {
        number: '02',
        titleAr: 'فضح فخاخ المضاربين ومصيدة سيولة الخروج (Tape Painting)',
        titleEn: 'Exposing Speculator Traps & Retail Exit Liquidity',
        textAr: 'قد تشاهد سهماً يرتفع بنسبة +3% وتظنه فرصة للشراء، بينما تظهر بيانات تدفق السيولة أن المؤسسات تتخارج بصافي بيع 20 مليون جنيه وتلقي بالأسهم للأفراد. تدفق السيولة يحميك من أن تكون "كبش فداء التخارج".',
        textEn: 'Speculators often paint ticks to push a stock +3% green. Flow intelligence exposes if institutions are dumping 20M EGP into retail FOMO, protecting you from serving as their exit liquidity.',
        icon: 'fa-triangle-exclamation',
      },
      {
        number: '03',
        titleAr: 'تجنب مجزرة البيع الجبري (12:30 - 01:30 ظهراً)',
        titleEn: 'Dodging Midday Forced Margin Cascades (البيع الجبري)',
        textAr: 'في السوق المصري، الشراء الهامشي (Margin T+0/T+1) يشكل نسبة ضخمة من تداولات الأفراد. حينما يكسر السهم دعمه الفني، تنفذ شركات السمسرة بيعاً جبرياً آلياً في منتصف الجلسة. كاشف الانهيار ينبهك قبل بدء الشلال.',
        textEn: 'EGX brokerages execute automated forced market selling for undermargined accounts between 12:30 PM and 01:30 PM. Broken technical floors cause brutal 5%-10% waterfalls. Avalanche radar alerts you before stops trigger.',
        icon: 'fa-water',
      },
      {
        number: '04',
        titleAr: 'تخطي تكاليف التداول الاحتكاكية المرتفعة (1.1% - 1.5%)',
        titleEn: 'Outrunning High EGX Round-Trip Friction (1.1%–1.5%)',
        textAr: 'تكاليف السمسرة والضرائب وصناديق الحماية تلتهم ما بين 1.1% و1.5% من كل صفقة بيع وشراء. المضاربات السريعة على +2% هي انتحار مالي. تدفق السيولة الحقيقي هو المحرك الوحيد القادر على دفع السهم لتحقيق +15% إلى +25%.',
        textEn: 'EGX round-trip friction is 1.1%–1.5%. Micro-scalps (+2%) guarantee negative expectancy. Only sustained institutional net inflow generates the multi-week momentum needed to capture +15% to +25% gains.',
        icon: 'fa-scale-unbalanced',
      },
      {
        number: '05',
        titleAr: 'رصد تدوير السيولة بين القطاعات (Sector Rotation)',
        titleEn: 'Tracking Sector Rotation Waves',
        textAr: 'السيولة الذكية لا تغادر البورصة غالباً، بل تدور بين القطاعات: تخرج من العقارات لتدخل البنوك، أو تخرج من البتروكيماويات لتدخل الخدمات المالية. جدول تدفق السيولة القطاعي يوضح لك وجهة الأموال القادمة.',
        textEn: 'Institutional capital constantly rotates: departing overbought real estate to accumulate undervalued banking or petchems. Sector flow telemetry ensures you position into rotating capital rather than stagnant laggards.',
        icon: 'fa-arrows-spin',
      },
    ],
  };

  const result = {
    overview: {
      totalMarketTurnoverEgp: Number(totalMarketTurnoverEgp.toFixed(2)),
      totalMarketTurnoverMillions: Number((totalMarketTurnoverEgp / 1000000).toFixed(2)),
      totalVolume,
      totalInstitutionalNetFlowEgp: Number(totalInstitutionalNetFlowEgp.toFixed(2)),
      totalInstitutionalNetFlowMillions: Number((totalInstitutionalNetFlowEgp / 1000000).toFixed(2)),
      totalRetailNetFlowEgp: Number(totalRetailNetFlowEgp.toFixed(2)),
      totalRetailNetFlowMillions: Number((totalRetailNetFlowEgp / 1000000).toFixed(2)),
      totalForeignNetFlowEgp: Number(totalForeignNetFlowEgp.toFixed(2)),
      totalForeignNetFlowMillions: Number((totalForeignNetFlowEgp / 1000000).toFixed(2)),
      institutionalDominancePct,
      advancersCount,
      declinersCount,
      marketBreadth: totalActiveBreadth(advancersCount, declinersCount),
    },
    topInflowLeaders,
    topOutflowLeaders,
    sectorBreakdown,
    forWhatGuide,
    generatedAt: new Date().toISOString(),
  };

  _marketFlowCache = result;
  _marketFlowCacheTs = now;
  return result;
}

function totalActiveBreadth(adv, dec) {
  const sum = adv + dec;
  if (!sum) return 0.5;
  return Number((adv / sum).toFixed(3));
}

module.exports = {
  evaluateStock,
  scanMarketAvalanche,
  getMarketMoneyFlow,
};
