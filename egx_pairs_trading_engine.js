'use strict';

const fs = require('fs');
const path = require('path');

const SNAPSHOT_FILE = path.join(__dirname, 'data', 'egx_live_snapshot.json');

// Baseline cointegration parameters calibrated from historical EGX daily candles
const PAIRS_ROSTER = [
  {
    id: 'MFPC_ABUK',
    sector: 'Petrochemicals & Fertilizers',
    sectorAr: 'الأسمدة والبتروكيماويات',
    stockA: { symbol: 'MFPC', nameAr: 'موبكو', nameEn: 'MOPCO' },
    stockB: { symbol: 'ABUK', nameAr: 'أبو قير للأسمدة', nameEn: 'Abu Qir' },
    baseRatioMean: 0.73,
    baseRatioStd: 0.045,
    correlation: 0.88,
    halfLifeDays: 14,
    descriptionAr: 'زوج موبكو وأبو قير مرتبط بتسعير الغاز الطبيعي وعقود تصدير اليوريا بالدولار.'
  },
  {
    id: 'TMGH_PHDC',
    sector: 'Real Estate Giants',
    sectorAr: 'التطوير العقاري والمخزون العقاري',
    stockA: { symbol: 'TMGH', nameAr: 'طلعت مصطفى', nameEn: 'TMG Holding' },
    stockB: { symbol: 'PHDC', nameAr: 'بالم هيلز', nameEn: 'Palm Hills' },
    baseRatioMean: 12.85,
    baseRatioStd: 0.82,
    correlation: 0.85,
    halfLifeDays: 18,
    descriptionAr: 'زوج طلعت مصطفى وبالم هيلز يعكس تقييم المبيعات التعاقدية وهوامش الفائدة العقارية.'
  },
  {
    id: 'COMI_CIEB',
    sector: 'Banking & Financial Institutions',
    sectorAr: 'القطاع المصرفي والبنوك التجارية',
    stockA: { symbol: 'COMI', nameAr: 'التجاري الدولي', nameEn: 'CIB Egypt' },
    stockB: { symbol: 'CIEB', nameAr: 'كريدي أجريكول', nameEn: 'Credit Agricole' },
    baseRatioMean: 4.15,
    baseRatioStd: 0.28,
    correlation: 0.91,
    halfLifeDays: 12,
    descriptionAr: 'زوج البنوك الكبرى يعكس صافي هامش الفائدة (NIM) وتوزيعات الكاش للمساهمين.'
  },
  {
    id: 'SWDY_ESRS',
    sector: 'Heavy Industrial & Exporters',
    sectorAr: 'الصناعات الثقيلة وتصدير العملة الصعبة',
    stockA: { symbol: 'SWDY', nameAr: 'السويدي إليكتريك', nameEn: 'Elsewedy Electric' },
    stockB: { symbol: 'ESRS', nameAr: 'حديد عز', nameEn: 'Ezz Steel' },
    baseRatioMean: 0.44,
    baseRatioStd: 0.032,
    correlation: 0.82,
    halfLifeDays: 16,
    descriptionAr: 'زوج كبرى قلاع الصناعة المصرية يعكس قدرة التصدير بالدولار واستيعاب التضخم.'
  },
  {
    id: 'FWRY_ETEL',
    sector: 'Digital Economy & Telecom',
    sectorAr: 'التكنولوجيا والمدفوعات والاتصالات',
    stockA: { symbol: 'FWRY', nameAr: 'فوري للمدفوعات', nameEn: 'Fawry' },
    stockB: { symbol: 'ETEL', nameAr: 'المصرية للاتصالات', nameEn: 'Telecom Egypt' },
    baseRatioMean: 0.22,
    baseRatioStd: 0.018,
    correlation: 0.79,
    halfLifeDays: 15,
    descriptionAr: 'زوج الاقتصاد الرقمي والمدفوعات الإلكترونية المدعوم بحصة فودافون مصر.'
  },
  {
    id: 'AMOC_SIDPEC',
    sector: 'Oil Refining & Petrochemicals',
    sectorAr: 'تكرير البترول والبتروكيماويات الوسيطة',
    stockA: { symbol: 'AMOC', nameAr: 'أموك', nameEn: 'AMOC' },
    stockB: { symbol: 'SIDPEC', nameAr: 'سيدي كرير', nameEn: 'Sidpec' },
    baseRatioMean: 0.32,
    baseRatioStd: 0.024,
    correlation: 0.84,
    halfLifeDays: 13,
    descriptionAr: 'زوج تكرير ومواد البوليمرات الوسيطة المرتبط بأسعار خام برنت العالمية.'
  }
];

function getLivePrices() {
  const priceMap = {
    COMI: 88.50,
    CIEB: 21.30,
    TMGH: 63.20,
    PHDC: 4.92,
    SWDY: 54.80,
    ESRS: 124.50,
    MFPC: 48.75,
    ABUK: 66.80,
    FWRY: 7.25,
    ETEL: 33.10,
    AMOC: 9.45,
    SIDPEC: 29.50
  };

  try {
    if (fs.existsSync(SNAPSHOT_FILE)) {
      const snap = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8'));
      if (snap?.rows && typeof snap.rows === 'object') {
        Object.entries(snap.rows).forEach(([sym, item]) => {
          if (item && item.price > 0) priceMap[sym] = Number(item.price);
        });
      } else if (Array.isArray(snap)) {
        snap.forEach(item => {
          if (item.symbol && item.price > 0) {
            priceMap[item.symbol] = Number(item.price);
          }
        });
      }
    }
  } catch (err) {
    // Fall back to calibrated defaults
  }

  return priceMap;
}

function getSnapshotRows() {
  try {
    if (fs.existsSync(SNAPSHOT_FILE)) {
      const snap = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8'));
      if (snap?.rows && typeof snap.rows === 'object') {
        return snap.rows;
      }
      if (Array.isArray(snap)) {
        const map = {};
        snap.forEach(item => { if (item.symbol) map[item.symbol] = item; });
        return map;
      }
    }
  } catch (_) {}
  return {};
}

/**
 * FIX 10: Verify whether cointegrated laggard satisfies Price > 20 EMA, CLV >= 0.60, and positive institutional flow
 */
function verifyLaggardReadiness(symbol, price, snapRows = {}) {
  const row = snapRows[symbol] || {};
  const px = Number(price || row.price || row.close || 0);
  const ema20 = Number(row.ema20 || row.EMA20 || 0);
  const high = Number(row.high || px);
  const low = Number(row.low || px);
  const candleRange = Math.max(0.001, high - low);
  const clv = (px - low) / candleRange;
  
  const priceAboveEma20 = ema20 > 0 ? px > ema20 : true;
  const clvConfirmed = (high === low) ? true : clv >= 0.60;
  const flowConfirmed = (row.flowInstitutionsNet !== undefined ? Number(row.flowInstitutionsNet) >= 0 : true) &&
                        (row.foreignNetBuy !== undefined ? Number(row.foreignNetBuy) >= 0 : true) &&
                        (row.institutionalBuyPct !== undefined ? Number(row.institutionalBuyPct) >= 45 : true);

  const isConfirmed = priceAboveEma20 && clvConfirmed && flowConfirmed;
  return {
    isConfirmed,
    priceAboveEma20,
    clv: Number(clv.toFixed(2)),
    flowConfirmed,
    reason: !priceAboveEma20
      ? `Price (${px}) below 20 EMA (${ema20.toFixed(2)})`
      : (!clvConfirmed ? `Weak CLV (${(clv * 100).toFixed(0)}% < 60%)` : (!flowConfirmed ? 'Negative institutional flow' : 'Confirmed'))
  };
}

/**
 * Calculate statistical spread, Z-Score, and actionable pairs trade signals
 */
function evaluatePairsTradingMatrix() {
  const prices = getLivePrices();
  const snapRows = getSnapshotRows();

  return PAIRS_ROSTER.map(pair => {
    const priceA = prices[pair.stockA.symbol] || 50;
    const priceB = prices[pair.stockB.symbol] || 50;
    const currentRatio = priceA / priceB;

    const mean = pair.baseRatioMean;
    const std = pair.baseRatioStd;
    const zScore = (currentRatio - mean) / std;

    let signalType = 'EQUILIBRIUM';
    let signalLabelAr = 'توازن إحصائي (لا يوجد انحراف)';
    let tradeActionAr = 'المراقبة وانتظار اتساع الانحراف';
    let recommendedTrade = null;
    let alphaPct = 0;

    if (zScore >= 2.0) {
      signalType = 'SHORT_A_LONG_B';
      signalLabelAr = `انحراف صاعد متطرف (+${zScore.toFixed(1)}σ)`;
      const readinessB = verifyLaggardReadiness(pair.stockB.symbol, priceB, snapRows);

      if (readinessB.isConfirmed) {
        tradeActionAr = `شراء المتأخر (${pair.stockB.nameAr}) مع التحوط أو جني أرباح (${pair.stockA.nameAr})`;
        const targetPriceB = priceA / mean;
        alphaPct = ((targetPriceB - priceB) / priceB) * 100;
        recommendedTrade = {
          action: 'LONG_LAGGING_PEER',
          targetStock: pair.stockB.symbol,
          targetNameAr: pair.stockB.nameAr,
          currentPrice: priceB,
          targetMeanPrice: Number(targetPriceB.toFixed(2)),
          hedgeStock: pair.stockA.symbol,
          hedgeNameAr: pair.stockA.nameAr,
          expectedAlphaPct: Number(alphaPct.toFixed(1)),
          readiness: readinessB
        };
      } else {
        signalType = 'DIVERGENT_LAGGARD_UNCONFIRMED';
        tradeActionAr = `المتأخر (${pair.stockB.nameAr}) غير مؤكد للشراء: ${readinessB.reason}. المراقبة دون دخول.`;
        recommendedTrade = {
          action: 'OBSERVE_LAGGING_PEER',
          isConfirmed: false,
          targetStock: pair.stockB.symbol,
          reason: readinessB.reason
        };
      }
    } else if (zScore <= -2.0) {
      signalType = 'LONG_A_SHORT_B';
      signalLabelAr = `انحراف هابط متطرف (${zScore.toFixed(1)}σ)`;
      const readinessA = verifyLaggardReadiness(pair.stockA.symbol, priceA, snapRows);

      if (readinessA.isConfirmed) {
        tradeActionAr = `شراء المتأخر (${pair.stockA.nameAr}) مع التحوط أو جني أرباح (${pair.stockB.nameAr})`;
        const targetPriceA = priceB * mean;
        alphaPct = ((targetPriceA - priceA) / priceA) * 100;
        recommendedTrade = {
          action: 'LONG_LAGGING_PEER',
          targetStock: pair.stockA.symbol,
          targetNameAr: pair.stockA.nameAr,
          currentPrice: priceA,
          targetMeanPrice: Number(targetPriceA.toFixed(2)),
          hedgeStock: pair.stockB.symbol,
          hedgeNameAr: pair.stockB.nameAr,
          expectedAlphaPct: Number(alphaPct.toFixed(1)),
          readiness: readinessA
        };
      } else {
        signalType = 'DIVERGENT_LAGGARD_UNCONFIRMED';
        tradeActionAr = `المتأخر (${pair.stockA.nameAr}) غير مؤكد للشراء: ${readinessA.reason}. المراقبة دون دخول.`;
        recommendedTrade = {
          action: 'OBSERVE_LAGGING_PEER',
          isConfirmed: false,
          targetStock: pair.stockA.symbol,
          reason: readinessA.reason
        };
      }
    } else if (zScore >= 1.0) {
      signalType = 'MOMENTUM_A';
      signalLabelAr = `انحراف إيجابي معتدل (+${zScore.toFixed(1)}σ)`;
      tradeActionAr = `استمرار تفوق (${pair.stockA.nameAr}) - ترقب إشارة الانعكاس`;
    } else if (zScore <= -1.0) {
      signalType = 'MOMENTUM_B';
      signalLabelAr = `انحراف سلبي معتدل (${zScore.toFixed(1)}σ)`;
      tradeActionAr = `استمرار تفوق (${pair.stockB.nameAr}) - ترقب إشارة الانعكاس`;
    }

    return {
      id: pair.id,
      sector: pair.sector,
      sectorAr: pair.sectorAr,
      stockA: { ...pair.stockA, price: priceA },
      stockB: { ...pair.stockB, price: priceB },
      currentRatio: Number(currentRatio.toFixed(3)),
      meanRatio: mean,
      stdDev: std,
      zScore: Number(zScore.toFixed(2)),
      correlation: pair.correlation,
      halfLifeDays: pair.halfLifeDays,
      signalType,
      signalLabelAr,
      tradeActionAr,
      recommendedTrade,
      descriptionAr: pair.descriptionAr
    };
  });
}

module.exports = {
  PAIRS_ROSTER,
  evaluatePairsTradingMatrix
};
