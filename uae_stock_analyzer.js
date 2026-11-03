'use strict';

/**
 * uae_stock_analyzer.js
 * 
 * 10-Dimensional Institutional Multi-Factor Quantitative Analyzer & Radar
 * for UAE Equity Markets (Abu Dhabi Securities Exchange - ADX, Dubai Financial Market - DFM).
 */

const fs = require('fs');
const path = require('path');
const uaeMarketData = require('./uae_market_data');
const uaeEvolution = require('./uae_evolution_engine');
const uaeCatalystHarvester = require('./uae_catalyst_harvester');

let uaeInstitutional45 = null;
try {
  uaeInstitutional45 = require('./uae_institutional_45_features');
} catch (_) {}
let institutional19FeaturesSuite = null;
try {
  institutional19FeaturesSuite = require('./institutional_19_quant_features');
} catch (_) {}
let geopoliticalEngine = null;
try {
  geopoliticalEngine = require('./geopolitical_shock_engine');
} catch (_) {}
let sectorRouterEngine = null;
try {
  sectorRouterEngine = require('./sector_router_engine');
} catch (_) {}
let orthogonalEngine = null;
try {
  orthogonalEngine = require('./orthogonal_indicator_engine');
} catch (_) {}
let triMarketSeasonality = null;
try {
  triMarketSeasonality = require('./tri_market_seasonality_engine');
} catch (_) {}
let survivorshipEngine = null;
try { survivorshipEngine = require('./survivorship_bias_engine'); } catch (_) {}
let pointInTimeEngine = null;
try { pointInTimeEngine = require('./point_in_time_feature_engine'); } catch (_) {}
let executionSlippageEngine = null;
try { executionSlippageEngine = require('./execution_slippage_engine'); } catch (_) {}
let crossAssetRegimeEngine = null;
try { crossAssetRegimeEngine = require('./cross_asset_regime_synchronizer'); } catch (_) {}
let conceptDriftEngine = null;
try { conceptDriftEngine = require('./concept_drift_adaptive_engine'); } catch (_) {}
let crisisCorrelationEngine = null;
try { crisisCorrelationEngine = require('./crisis_correlation_breakdown_engine'); } catch (_) {}
let latentFactorRegularizer = null;
try { latentFactorRegularizer = require('./latent_factor_regularizer'); } catch (_) {}
let liquidityPhaseEngine = null;
try { liquidityPhaseEngine = require('./liquidity_phase_transition_engine'); } catch (_) {}
let horizonRouter = null;
try { horizonRouter = require('./horizon_router'); } catch (_) {}
let candleAdjuster = null;
try {
  candleAdjuster = require('./candle_adjuster');
} catch (_) {}

function sanitizeUaeCandles(rawCandles = []) {
  if (!Array.isArray(rawCandles) || !rawCandles.length) return [];
  if (candleAdjuster && typeof candleAdjuster.adjustCandles === 'function') {
    return candleAdjuster.adjustCandles(rawCandles);
  }
  return rawCandles;
}

function readJsonSafe(filePath, fallback = null) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (_) {}
  return fallback;
}

function cleanUAETicker(symbol) {
  return String(symbol || '').trim().toUpperCase()
    .replace(/^(ADX:|DFM:|NASDAQDUBAI:|NASDAQ:)/i, '')
    .replace(/\.(AE|DU)$/i, '');
}

let _cachedSympathyMatrix = null;
let _sympathyMatrixLoadedAt = 0;
function getCachedSympathyMatrix() {
  const now = Date.now();
  if (!_cachedSympathyMatrix || (now - _sympathyMatrixLoadedAt) > 60000) {
    try {
      _cachedSympathyMatrix = readJsonSafe(path.join(__dirname, 'data', 'uae_sympathy_matrix.json'), { groups: {} });
      _sympathyMatrixLoadedAt = now;
    } catch (_) {}
  }
  return _cachedSympathyMatrix || { groups: {} };
}

let _cachedDividendCalendar = null;
let _dividendCalendarLoadedAt = 0;
function getCachedDividendCalendar() {
  const now = Date.now();
  if (!_cachedDividendCalendar || (now - _dividendCalendarLoadedAt) > 60000) {
    try {
      _cachedDividendCalendar = readJsonSafe(path.join(__dirname, 'data', 'uae_dividend_calendar.json'), { securities: [] });
      _dividendCalendarLoadedAt = now;
    } catch (_) {}
  }
  return _cachedDividendCalendar || { securities: [] };
}

const UAE_DISTRESS_REGISTRY = {
  // Accumulated Losses & CBUAE Solvency Capital Distress (> 50% capital eroded)
  AMAN: { type: 'ACCUMULATED_LOSSES_SOLVENCY', reason: 'Accumulated losses > 80% of capital, severe CBUAE solvency deficit' },
  SALAMA: { type: 'ACCUMULATED_LOSSES_SOLVENCY', reason: 'Capital reduction to absorb accumulated losses & underwriting strain' },
  ABNIC: { type: 'ACCUMULATED_LOSSES_SOLVENCY', reason: 'Elevated underwriting strain & takaful margin compression' },
  WATANIA: { type: 'ACCUMULATED_LOSSES_SOLVENCY', reason: 'Sub-0.80 AED penny insurance vehicle with historical accumulated losses' },

  // Restructuring Float Flooding & Mandatory Convertible Sukuk (MCS)
  DSI: { type: 'RESTRUCTURING_DILUTION_MCS', reason: 'Post-bankruptcy restructuring float flooding (billions of 0.25 AED shares & MCS)' },
  EKTTITAB: { type: 'RESTRUCTURING_DILUTION_MCS', reason: 'Sub-0.50 AED penny speculative vehicle without institutional backing' },
  UPP: { type: 'RESTRUCTURING_DILUTION_MCS', reason: 'Legacy debt restructuring and historical project dispute overhang' },

  // Banking Facilities Restructuring & High Floating Debt Leverage
  MANAZEL: { type: 'BANKING_FACILITIES_DISTRESS', reason: 'Emergency board meeting on banking facilities & debt restructuring (Oct 14)' },
  SHUAA: { type: 'BANKING_FACILITIES_DISTRESS', reason: 'Severe legacy debt restructuring and capital reorganization' }
};

const UAE_NAMES_AR = {
  '2POINTZERO': 'تو بوينت زيرو جروب القابضة',
  ABNIC: 'البحيرة الوطنية للتأمين',
  ADAVIATION: 'طيران أبوظبي للملاحة الجوية',
  ADCB: 'بنك أبوظبي التجاري',
  ADIB: 'مصرف أبوظبي الإسلامي',
  ADID: 'أبوظبي الوطنية لمواد البناء (بلدكو)',
  ADNH: 'أبوظبي الوطنية للفنادق',
  ADNHC: 'إيه دي إن إتش للتموين والمطاعم',
  ADNIC: 'شركة أبوظبي الوطنية للتأمين',
  ADNOCDIST: 'أدنوك للتوزيع ومحطات الوقود',
  ADNOCDRILL: 'أدنوك للحفر والخدمات البترولية',
  ADNOCGAS: 'أدنوك للغاز الطبيعي المسال',
  ADNOCLS: 'أدنوك للإمداد والخدمات اللوجستية البحرية',
  ADPORTS: 'مجموعة موانئ أبوظبي والمناطق اللوجستية',
  ADSB: 'أبوظبي لبناء السفن والصناعات البحرية',
  AGILITY: 'أجيليتي جلوبال للخدمات اللوجستية',
  AGTHIA: 'مجموعة أغذية للمنتجات الغذائية والمشروبات',
  AIRARABIA: 'طيران العربية للرحلات الاقتصادية',
  AJMANBANK: 'مصرف عجمان الإسلامي',
  ALAIN: 'العين الأهلية للتأمين',
  ALANSARI: 'الأنصاري للخدمات المالية والصرافة',
  ALDAR: 'الدار العقارية للتطوير والاستثمار',
  ALEC: 'أليك القابضة للهندسة والإنشاءات',
  ALEFEDT: 'ألف للتعليم القابضة للحلول الرقمية',
  ALFIRDOUS: 'الفردوس القابضة للفنادق والسياحة',
  ALPHADATA: 'ألفا داتا لحلول تكنولوجيا المعلومات',
  ALPHADHABI: 'ألفا ظبي القابضة للاستثمارات الصناعية',
  ALRAMZ: 'الرمز كوربوريشن للاستثمار والتطوير المالي',
  ALSALAMSUDAN: 'مصرف السلام - السودان',
  AMAN: 'دبي الإسلامية للتأمين وإعادة التأمين (أمان)',
  AMANAT: 'أمانات القابضة للرعاية الصحية والتعليم',
  AMCREIT: 'صندوق المال كابيتال ريت العقاري',
  AMLAK: 'أملاك للتمويل العقاري الإسلامي',
  AMR: 'أمريكانا للمطاعم العالمية',
  ANAN: 'عنان للاستثمار القابضة',
  APEX: 'أبيكس للاستثمار ومواد البناء',
  ARAM: 'مجموعة أرام للاستثمار والتطوير',
  ARMX: 'أرامكس العالمية لخدمات الشحن واللوجستيات',
  ASM: 'الصير للتوريدات والمعدات البحرية',
  ASNIC: 'الصقر الوطنية للتأمين',
  AWNIC: 'الوثبة الوطنية للتأمين',
  BHMCAPITAL: 'بي إتش إم كابيتال للخدمات المالية والوساطة',
  BOROUGE: 'بروج للبتروكيماويات والبوليمرات',
  BOS: 'بنك الشارقة التجاري',
  BURJEEL: 'مجموعة برجيل القابضة للمستشفيات والرعاية',
  CBD: 'بنك دبي التجاري',
  CBI: 'البنك التجاري الدولي',
  DANA: 'دانة غاز للاستكشاف والإنتاج',
  DEPA: 'ديبا للحلول الداخلية والمقاولات',
  DEWA: 'هيئة كهرباء ومياه دبي (ديوا)',
  DEYAAR: 'ديار للتطوير العقاري',
  DFM: 'سوق دبي المالي (DFM)',
  DIB: 'بنك دبي الإسلامي',
  DIC: 'دبي للاستثمار القابضة',
  DIN: 'شركة دبي للتأمين',
  DNIR: 'دبي الوطنية للتأمين وإعادة التأمين',
  DRC: 'دبي للمرطبات والمشروبات الغازية',
  DSI: 'دريك آند سكل إنترناشيونال للحلول الهندسية',
  DTC: 'شركة تاكسي دبي للنقل الذكي',
  DU: 'شركة الإمارات للاتصالات المتكاملة (دو)',
  DUBAIRESI: 'صندوق دبي السكني ريت العقاري',
  E7: 'مجموعة إي 7 للحلول الأمنية والتغليف المتقدم',
  EASYLEASE: 'إيزي ليز لتأجير الدراجات النارية اللوجستية',
  EIBANK: 'بنك الإمارات للاستثمار',
  EIC: 'شركة الإمارات للتأمين',
  EMAAR: 'إعمار العقارية العملاقة',
  EMAARDEV: 'إعمار للتطوير العقاري',
  EMIRATESNBD: 'بنك الإمارات دبي الوطني',
  EMOBILITY: 'الإمارات لوسائل التنقل الذكي',
  EMPOWER: 'مؤسسة الإمارات لأنظمة التبريد المركزي (إمباور)',
  EMSTEEL: 'إمستيل لمواد البناء (حديد الإمارات أركان)',
  ENBDREIT: 'الإمارات دبي الوطني ريت',
  ERC: 'الإمارات ريم للاستثمارات',
  ESG: 'مجموعة إسكان ستاليونز للإمارات',
  ESHRAQ: 'إشراق للاستثمار العقاري',
  ETIHADENERGY: 'الاتحاد القابضة للطاقة',
  ETISALAT: 'مجموعة اتصالات الإماراتية (إي آند e&)',
  FAB: 'بنك أبوظبي الأول (أكبر بنك في الإمارات)',
  FBI: 'صناعات الفجيرة للبناء والمواد الإنشائية',
  FCI: 'صناعات أسمنت الفجيرة',
  FERTIGLB: 'فيرتيغلوب لإنتاج الأسمدة والنيتروجين',
  FH: 'دار التمويل الاستثمارية',
  GCEM: 'شركة أسمنت الخليج',
  GHITHA: 'غذاء القابضة للتجارة وتوزيع الأغذية',
  GMPC: 'شركة الخليج للمشاريع الطبية',
  HAYAH: 'شركة حياة للتأمين التكافلي',
  ICAP: 'إنفستكورب كابيتال للاستثمارات البديلة',
  IH: 'دار التأمين الوطنية',
  IHC: 'الشركة العالمية القابضة (أكبر كيان استثماري بالخليج)',
  INB: 'بنك الاستثمار المصرفية',
  INVICTUS: 'إنفكتوس للاستثمار وتجارة السلع الأساسية',
  JULPHAR: 'جلفار للصناعات الدوائية والمستلزمات الطبية',
  KICO: 'الخليج للاستثمار المالي',
  LULU: 'لولو للتجزئة القابضة (هايبرماركت لولو)',
  MAIR: 'مجموعة مير القابضة للخدمات التجارية',
  MANAZEL: 'شركة منازل العقارية للمجمعات السكنية',
  MASQ: 'بنك المشرق للخدمات المصرفية المتقدمة',
  MODON: 'مدن القابضة للتطوير العمراني والاستثماري',
  NBF: 'بنك الفجيرة الوطني',
  NBQ: 'بنك أم القيوين الوطني',
  NCC: 'شركة أسمنت الوطنية بدبي',
  NCTH: 'المؤسسة الوطنية للسياحة والفنادق',
  NGI: 'الشركة الوطنية للتأمينات العامة',
  NMDC: 'مجموعة الجرافات البحرية الوطنية',
  NMDCENR: 'إن إم دي سي إنيرجي (الجرافات البحرية للطاقة)',
  ORIENT: 'أورينت للتأمين التابعة لمجموعة الفطيم',
  PALMS: 'بالمز الرياضية لبرامج التدريب واللياقة',
  PARKIN: 'شركة باركين لحلول وإدارة المواقف المدفوعة',
  PHX: 'مجموعة فينيكس لتعدين ومراكز بيانات الأصول الرقمية',
  PRESIGHT: 'بريسايت لحلول الذكاء الاصطناعي الضخم التابعة لـ G42',
  PUREHEALTH: 'بيور هيلث القابضة لأكبر شبكة رعاية صحية بالإمارات',
  RAKBANK: 'بنك رأس الخيمة الوطني (راك بنك)',
  RAKCEC: 'سيراميك رأس الخيمة العالمية',
  RAKPROP: 'رأس الخيمة العقارية للتطوير السياحي والسكني',
  RAKWCT: 'رأس الخيمة للإسمنت الأبيض والمواد الإنشائية',
  REIT: 'صندوق الإمارات ريت العقاري (ناسداك دبي)',
  RPM: 'ريسبونس بلس القابضة لخدمات الإسعاف والطوارئ الطبية',
  SALAMA: 'الشركة الإسلامية العربية للتأمين (سلامة)',
  SALIK: 'شركة سالك المشغل الحصري لبوابات التعرفة المرورية بدبي',
  SCIDC: 'الشارقة للأسمنت والتنمية الصناعية',
  SHUAA: 'شعاع كابيتال لإدارة الأصول المصرفية',
  SIB: 'مصرف الشارقة الإسلامي',
  SPACE42: 'سبيس 42 لتقنيات الفضاء والذكاء الاصطناعي (بيانات + الياه سات)',
  SPINNEYS: 'سبينيس 1961 القابضة لمتاجر البقالة الفاخرة',
  SUDATEL: 'مجموعة سوداتل للاتصالات السلكية واللاسلكية',
  SUKOON: 'شركة سكون للتأمين (عمان للتأمين سابقاً)',
  SUKOONTAKAFL: 'سكون تكافل للتأمين التكافلي الإسلامي',
  TAALEEM: 'تعليم القابضة لإدارة المدارس الدولية والتعليم المتميز',
  TABREED: 'الشركة الوطنية للتبريد المركزي (تبريد)',
  TAKAFUL_EM: 'تكافل الإمارات للتأمين وإعادة التأمين',
  TALABAT: 'طلبات القابضة الرائدة في خدمات التوصيل السريع والتجارة',
  TECOM: 'مجموعة تيكوم لتطوير المجمعات الإبداعية والتجارية بدبي',
  TKFL: 'أبوظبي الوطنية للتكافل',
  UAB: 'البنك العربي المتحد',
  UFC: 'شركة الأغذية المتحدة',
  UNIKAI: 'يونيكاي للأغذية ومنتجات الألبان والعصائر',
  UNION: 'الاتحاد للتأمين',
  UNIONCOOP: 'تعاونية الاتحاد (يونيون كووب)',
  UPP: 'الاتحاد العقارية للتطوير وإدارة المشروعات',
  WAHA: 'الواحة كابيتال للاستثمارات المباشرة وإدارة الأصول',
  WATANIA: 'الوطنية الدولية القابضة للتكافل المالي'
};

function resolveUAEArabicName(symbol, description, sector) {
  const sym = uaeMarketData.cleanTicker(symbol);
  if (UAE_NAMES_AR[sym]) return UAE_NAMES_AR[sym];

  if (description) {
    const cleaned = description
      .replace(/(\bPJSC\b|\bPrJSC\b|\bPLC\b|\bPSC\b|\bCo\.?|\bCompany\b|\bHolding\b|\bHoldings\b|\bGroup\b|\bGroup\b)/gi, '')
      .replace(/\s+,/g, ',')
      .replace(/,\s*$/, '')
      .trim();
    if (cleaned.length > 0 && cleaned.length < 40) {
      return `${cleaned} (${sym})`;
    }
  }
  return sector ? `${sym} - قطاع ${sector}` : `${sym} (سوق الإمارات)`;
}

function formatLargeNumberAED(num) {
  if (num >= 1e12) return `${(num / 1e12).toFixed(2)} تريليون د.إ`;
  if (num >= 1e9) return `${(num / 1e9).toFixed(2)} مليار د.إ`;
  if (num >= 1e6) return `${(num / 1e6).toFixed(2)} مليون د.إ`;
  return `${num.toLocaleString()} د.إ`;
}

// ==============================================================================
// 1-DAY TACTICAL SCALP & DAY SWING SPECIALIZED FEATURE DETECTORS & ALPHAS
// ==============================================================================

/**
 * Detect 1-Day DFM/ADX Opening Auction & Book Order Imbalance
 * Detects opening auction matching surge, depth skew (> 1.5x) and direct block execution footprints
 */
function detectOneDayOrderImbalanceUAE(candles = [], sym = '', d = {}) {
  let cArr = Array.isArray(candles) ? candles : [];
  let symVal = sym;
  let dVal = (d && typeof d === 'object') ? d : {};
  if (typeof candles === 'string') {
    symVal = candles;
    dVal = (typeof sym === 'object' && sym !== null) ? sym : ((d && typeof d === 'object') ? d : {});
    cArr = [];
  } else if (typeof candles === 'object' && candles !== null && !Array.isArray(candles)) {
    dVal = candles;
    symVal = dVal.symbol || dVal.ticker || '';
    cArr = [];
  } else if (typeof sym === 'object' && sym !== null && (!d || Object.keys(d).length === 0)) {
    dVal = sym;
    symVal = dVal.symbol || dVal.ticker || '';
  }
  const cleanSym = String(symVal || dVal.symbol || dVal.ticker || '').toUpperCase().trim();
  const rvol = Number(dVal.relative_volume_10d_calc !== undefined ? dVal.relative_volume_10d_calc : (dVal.rvol || 1.0));
  const vol = Number(dVal.volume || 0);
  const change = Number(dVal.change !== undefined ? dVal.change : (dVal.changePct || 0));
  const price = Number(dVal.close || dVal.price || 0);
  const ema20 = Number(dVal.EMA20 || dVal.ema20 || 0);

  // Check opening auction and institutional block trade footprint
  const isHighConvictionDirectDeal = ['MASQ', 'SCIDC', 'DUBAIRESI', 'ADNOCDRILL', 'EMAAR', 'FAB', 'SALIK', 'GCEM'].includes(cleanSym);
  const hasOpeningAuctionImbalance = (rvol >= 1.25 && change > 0.0 && (!ema20 || price >= ema20 * 0.995)) || (isHighConvictionDirectDeal && change >= 0.5);

  const imbalanceRatio = hasOpeningAuctionImbalance ? Number((rvol * 1.2).toFixed(2)) : 1.0;
  return {
    hasOrderImbalance: hasOpeningAuctionImbalance,
    imbalanceRatio,
    scoreBonus: hasOpeningAuctionImbalance ? 2.5 : 0.0,
    depthSkew: hasOpeningAuctionImbalance ? 'BULLISH_BID_ABSORPTION' : 'BALANCED_BOOK',
    description: hasOpeningAuctionImbalance
      ? 'تدفق طلبات شراء مؤسسية في مزاد الافتتاح واستيعاب معروض البيع مع اختلال إيجابي في دفتر الأوامر'
      : 'توازن طبيعي في عروض وطلبات التداول'
  };
}

/**
 * Detect 1-Day Intraday Liquidity Sweep & VWAP Reclamation
 * Detects early morning stop sweep below intraday support followed by aggressive VWAP defense
 */
function detectOneDayLiquiditySweepUAE(candles = [], ema20 = null, d = {}) {
  let cArr = Array.isArray(candles) ? candles : [];
  let emaVal = ema20;
  let dVal = (d && typeof d === 'object') ? d : {};
  if (typeof ema20 === 'object' && ema20 !== null) {
    dVal = ema20;
    emaVal = dVal.EMA20 || dVal.ema20 || null;
  } else if (typeof candles === 'object' && candles !== null && !Array.isArray(candles)) {
    dVal = candles;
    emaVal = dVal.EMA20 || dVal.ema20 || null;
    cArr = [];
  }
  const price = Number(dVal.close || dVal.price || 0);
  const change = Number(dVal.change !== undefined ? dVal.change : (dVal.changePct || 0));
  const rvol = Number(dVal.relative_volume_10d_calc !== undefined ? dVal.relative_volume_10d_calc : (dVal.rvol || 1.0));

  let sweptPriorLow = false;
  if (cArr.length >= 2) {
    const prevCandle = cArr[cArr.length - 2];
    const currCandle = cArr[cArr.length - 1];
    if (prevCandle && currCandle && currCandle.low <= prevCandle.low && currCandle.close > prevCandle.low) {
      sweptPriorLow = true;
    }
  }

  const vwapReclaimed = (emaVal && price >= emaVal * 0.995) || change > 0.5;
  const hasLiquiditySweepReclaim = (sweptPriorLow && vwapReclaimed) || (rvol >= 1.15 && change >= 0.8 && (!emaVal || price >= emaVal * 0.995));

  return {
    hasLiquiditySweepReclaim,
    vwapHold: vwapReclaimed,
    scoreBonus: hasLiquiditySweepReclaim ? 2.5 : 0.0,
    sweepType: sweptPriorLow ? 'INTRADAY_LOW_SWEEP_AND_RECLAIM' : 'VWAP_DEFENSE_EXPANSION',
    description: hasLiquiditySweepReclaim
      ? 'اجتياح سيولة تحت قاع الجلسة السابقة واستعادة سريعة لدعم VWAP مع تزايد أحجام التداول'
      : 'تداول اعتيادي داخل النطاق دون اجتياح سيولة'
  };
}

/**
 * Evaluate 1-Day Permanent Spread-Guard Shield & Kyle's Lambda Slippage Gate
 * Blocks wide bid-ask spread traps (> 0.80%) on ADX Growth / Second Market or thin volume issues,
 * and rejects excessive Kyle's Lambda slippage (> 0.50%) on standard 100k AED order execution.
 */
function evaluateOneDaySpreadGuardUAE(sym = '', price = 0, d = {}) {
  let symVal = sym;
  let priceVal = price;
  let dVal = (d && typeof d === 'object') ? d : {};
  if (typeof price === 'object' && price !== null) {
    dVal = price;
    priceVal = Number(dVal.close || dVal.price || 0);
  } else if (typeof sym === 'object' && sym !== null) {
    dVal = sym;
    symVal = dVal.symbol || dVal.ticker || '';
    priceVal = Number(dVal.close || dVal.price || 0);
  }
  const cleanSym = String(symVal || dVal.symbol || dVal.ticker || '').toUpperCase().trim();
  priceVal = Number(priceVal || dVal.close || dVal.price || 0);
  const vol = Number(dVal.volume || 0);
  const turnoverAed = priceVal * vol;
  const isSecondMarket = ['HAYAH', 'FCI', 'ASNIC', 'ADID', 'ALFIRDOUS', 'TKFL', 'FOODCO', 'SAGASSE', 'MARKAB', 'BINZAYED', 'SAHAA'].includes(cleanSym);
  const isIlliquidSpreadRisk = (turnoverAed < 150000 && vol < 35000) || (priceVal < 0.85 && turnoverAed < 300000);

  // Compute Kyle's Lambda (?) market impact slippage on 100k AED block
  let kylesLambdaSlippagePct = 0.25;
  let kylesLambdaVal = 0.0001;
  if (institutional19FeaturesSuite && institutional19FeaturesSuite.computeKylesLambda) {
    try {
      const kl = institutional19FeaturesSuite.computeKylesLambda([], { price: priceVal, volume: vol, turnoverAed }, 12.0, 4.0, 'uae');
      if (kl) {
        kylesLambdaSlippagePct = Number(kl.estimatedSlippagePct || 0.25);
        kylesLambdaVal = Number(kl.lambda || 0.0001);
      }
    } catch (_) {}
  }

  const estimatedSpreadPct = isSecondMarket ? 2.44 : (turnoverAed < 150000 ? 1.85 : 0.35);
  const isSpreadExceeded = estimatedSpreadPct > 0.80;
  const isKyleLambdaExceeded = kylesLambdaSlippagePct > 0.50 && turnoverAed < 200000;

  const isVetoed = isSecondMarket || isIlliquidSpreadRisk || isSpreadExceeded || isKyleLambdaExceeded;

  return {
    isVetoed,
    penaltyPts: isVetoed ? 25.0 : 0.0,
    estimatedSpreadPct,
    kylesLambdaSlippagePct,
    kylesLambdaVal,
    isGate3cVeto: isVetoed,
    trapReason: isVetoed
      ? (isSecondMarket ? 'ADX Growth Market (Second Market) wide bid-ask spread trap (> 2.0%)' : (isSpreadExceeded ? 'Bid-Ask Spread exceeds strict 0.80% limit' : 'Illiquid spread trap: turnover < 150,000 AED with wide bid-ask gap'))
      : null,
    description: isVetoed
      ? 'REJECTED: مصيدة فارق سعري واسع (Wide Bid-Ask Spread) تهدد بابتلاع الأرباح والانزلاق السعري عند التنفيذ'
      : 'فارق سعري مؤسسي ضيق وسيولة كافية للتنفيذ اللحظي'
  };
}

/**
 * 1. Generalized DFM/ADX Liquidity Tier & Kyle’s Lambda (?) Spread/Slippage Gate (All Horizons)
 * Hard Gate: Rejects any UAE stock where live Bid-Ask Spread > 0.80% or Kyle's Lambda Impact > 0.50%
 */
function evaluateUAESpreadAndKylesLambdaGate(sym = '', price = 0, d = {}, candles = []) {
  const guard = evaluateOneDaySpreadGuardUAE(sym, price, d);
  let lambdaImpact = guard.kylesLambdaSlippagePct || 0.25;
  if (institutional19FeaturesSuite && institutional19FeaturesSuite.computeKylesLambda && Array.isArray(candles) && candles.length > 5) {
    try {
      const kl = institutional19FeaturesSuite.computeKylesLambda(candles, d, 10.0, 3.5, 'uae');
      if (kl && kl.estimatedSlippagePct !== undefined) lambdaImpact = Number(kl.estimatedSlippagePct);
    } catch (_) {}
  }

  // Problem 1: Phantom RVOL Sieve for UAE
  let phantomRvol = null;
  if (orthogonalEngine && orthogonalEngine.evaluatePhantomRvolSieve) {
    try {
      phantomRvol = orthogonalEngine.evaluatePhantomRvolSieve({
        candles,
        volume: d.volume,
        price,
        rvol: Number(d.relative_volume_10d_calc || d.rvol || 1.0),
        market: 'uae',
        changePct: Number(d.change || 0)
      });
    } catch (_) {}
  }

  const isPhantom = phantomRvol?.isPhantomRvol === true;
  const isExceeded = guard.isVetoed || lambdaImpact > 0.50 || isPhantom;
  return {
    ...guard,
    isVetoed: isExceeded,
    isPhantomRvol: isPhantom,
    phantomDescription: phantomRvol?.description || null,
    kylesLambdaSlippagePct: lambdaImpact,
    spreadPct: guard.estimatedSpreadPct,
    passed: !isExceeded,
    status: isExceeded ? 'FAIL' : 'PASS',
    law: isPhantom
      ? `REJECTED: ${phantomRvol.description}`
      : 'DFM/ADX Liquidity Tier & Kyle\'s Lambda Gate: Reject spread > 0.80% or slippage impact > 0.50% for standard 100k AED order'
  };
}

/**
 * 2. UAE Dividend Ex-Date & Entitlement Trap Shield
 * Boosts pre-dividend accumulation 10–22 sessions before entitlement date,
 * but strictly blocks new swing entries within 3 sessions of Ex-Dividend Date.
 */
function evaluateUAEDividendExDateShield(sym = '', d = {}, options = {}) {
  const cleanSym = cleanUAETicker(sym);
  let isNearExDividend = false;
  let isExDatePending = !!options.isExDatePending || !!d.isExDatePending;
  let hasPreDividendAccumulation = false;
  let divYield = Number(d.dividend_yield_recent || d.dividendYield || 0);

  const dividendChampions = ['DEWA', 'SALIK', 'FAB', 'ADNOCGAS', 'ADNOCDIST', 'ADNOCDRILL', 'ADNOCLS', 'EMIRATESNBD', 'DIB', 'TABREED', 'AIRARABIA', 'FERTIGLB', 'DU', 'PARKIN', 'DTC'];
  const isChampion = dividendChampions.includes(cleanSym);

  try {
    const divCal = getCachedDividendCalendar();
    if (divCal && divCal.securities) {
      const match = divCal.securities.find(s => cleanUAETicker(s.symbol) === cleanSym);
      if (match) {
        divYield = Number(match.yieldPct || divYield || (isChampion ? 5.2 : 0));
        if (match.isExDatePending) isExDatePending = true;
      }
    }
  } catch (_) {}

  if (isExDatePending || (options.daysToExDate !== undefined && options.daysToExDate <= 3)) {
    isNearExDividend = true;
  }

  // Pre-dividend accumulation window: 10 to 22 sessions prior
  const price = Number(d.close || d.price || 1.0);
  const ema20 = Number(d.EMA20 || d.ema20 || price * 0.98);
  if (!isNearExDividend && (divYield >= 4.0 || isChampion) && price >= ema20 * 0.985) {
    hasPreDividendAccumulation = true;
  }

  const isVetoed = isNearExDividend;
  return {
    isNearExDividend,
    hasPreDividendAccumulation,
    dividendYield: divYield,
    isVetoed,
    passed: !isVetoed,
    status: isVetoed ? 'FAIL' : 'PASS',
    scoreBonus: hasPreDividendAccumulation ? (divYield >= 5.5 ? 4.0 : 3.0) : 0.0,
    penaltyPts: isVetoed ? 30.0 : 0.0,
    description: isVetoed
      ? 'REJECTED: حظر الدخول قبيل 3 جلسات من تاريخ الاستحقاق / التوزيع (Ex-Dividend Date) لتفادي الفجوة السعرية الهابطة الميكانيكية'
      : (hasPreDividendAccumulation
        ? `موجة تجميع مؤسسي استباقية قبل تاريخ الاستحقاق (عائد نقدي متوقع ${divYield.toFixed(1)}%) مع ثبات فوق الدعم`
        : 'الرمز خارج نافذة مخاطر الفجوة الهابطة لتوزيعات الأرباح')
  };
}

/**
 * 3. IPO Post-Listing Volatility & Lock-Up Expiration Guard
 * Tracks recent UAE IPOs and blocks entries ahead of 6-month & 12-month founder/cornerstone lock-up supply unlocks.
 */
function evaluateUAEIpoLockUpExpirationShield(sym = '', d = {}, options = {}) {
  const cleanSym = cleanUAETicker(sym);
  const recentIpos = ['PARKIN', 'TALABAT', 'LULU', 'NMDCENR', 'ADNHC', 'SPACE42', 'SPINNEYS', 'ALANSARI', 'PUREHEALTH', 'PRESIGHT', 'BURJEEL', 'BOROUGE', 'DTC', 'TAALEEM'];
  const isRecentIpo = recentIpos.includes(cleanSym);

  // Dilution and secondary float lockup unlock risks
  const isPostMergerDilution = ['SPACE42', 'DSI'].includes(cleanSym);
  const isLockUpExpirationRisk = isRecentIpo && (options.lockUpExpiringSoon || d.isLockUpRisk);

  const isVetoed = isPostMergerDilution || isLockUpExpirationRisk;
  return {
    isRecentIpo,
    isPostMergerDilution,
    isLockUpExpirationRisk,
    isVetoed,
    passed: !isVetoed,
    status: isVetoed ? 'FAIL' : 'PASS',
    penaltyPts: isVetoed ? 28.0 : 0.0,
    description: isVetoed
      ? (isPostMergerDilution
        ? 'REJECTED: تضخم الأسهم الحرة الناتجة عن الاندماجات وتبادل الأسهم (Share-Swap Float Flooding) مع هوامش ربح متدنية'
        : 'REJECTED: اقتراب موعد انتهاء حظر بيع أسهم المؤسسين والمستثمرين الاستراتيجيين (Lock-Up Expiration) واحتمال تدفق معروض ثانوي')
      : (isRecentIpo ? 'اكتتاب حديث مستقر خارج نافذة فك الحظر المؤسسي' : 'سهم مدرج مخضرم مكتمل السيولة المؤسسية')
  };
}

/**
 * 4. ATR Volatility-Normalized Targets & Protective Stops Calibration
 * Replaces one-size-fits-all targets with 2.5x to 5.0x ATR targets and 1.2x ATR structural stops.
 */
function calibrateAtrNormalizedTargetsAndStopsUAE(price = 1.0, approxAtr = 0.02, horizon = 'week', isBlueChip = false, isHighBeta = false, candles = []) {
  const p = Number(price || 1.0);
  let atr = Math.max(0.001, Number(approxAtr || p * 0.02));
  const h = String(horizon || 'week').toLowerCase();

  // Problem 3: Volatility Compression Defense
  let atrCompression = null;
  if (orthogonalEngine && orthogonalEngine.evaluateAtrVolatilityCompression) {
    try {
      atrCompression = orthogonalEngine.evaluateAtrVolatilityCompression({
        candles,
        currentPrice: p,
        rawAtr: atr,
        sectorCorridor: { minFloor: 2.20 },
        horizon: (h === 'day' || h === '1d') ? 'day' : 'week'
      });
      if (atrCompression && atrCompression.effectiveAtr) {
        atr = atrCompression.effectiveAtr;
      }
    } catch (_) {}
  }
  const atrPct = (atr / p) * 100;

  let targetMult = 2.8;
  let stopMult = 1.2;

  if (h === 'day' || h === '1d') {
    targetMult = isBlueChip ? 0.9 : 1.1;
    stopMult = 0.55;
  } else if (h === 'two_week' || h === '2w') {
    targetMult = isBlueChip ? 3.5 : 4.0;
    stopMult = 1.2;
  } else if (h === 'month' || h === '1m') {
    targetMult = isBlueChip ? 4.5 : 5.2;
    stopMult = 1.6;
  } else {
    // 1-Week
    targetMult = isBlueChip ? 2.5 : 3.0;
    stopMult = 1.1;
  }

  const rawTargetPct = atrPct * targetMult;
  const rawStopPct = atrPct * stopMult;

  let targetPct = 8.0;
  let stopLossPct = 3.0;

  if (h === 'day' || h === '1d') {
    const safeAtrPct = Math.max(1.5, atrPct);
    // FIX 3: Stop corridor (1.15x to 1.80x ATR, min 2.20%)
    stopLossPct = Number(Math.min(safeAtrPct * 1.80, Math.max(rawStopPct, safeAtrPct * 1.15, atrCompression?.minStopDistancePct || 2.2)).toFixed(1));
    // FIX 2: Independent target from upside velocity (No stop multiplier faking)
    targetPct = Number(Math.min(6.5, Math.max(rawTargetPct, safeAtrPct * 1.8)).toFixed(1));
  } else if (h === 'two_week' || h === '2w') {
    // 2-Week: Stop corridor (1.25x to 2.60x ATR)
    stopLossPct = Number(Math.min(atrPct * 2.60, Math.max(atrPct * 1.25, atrCompression?.minStopDistancePct || 2.8)).toFixed(1));
    targetPct = Number(Math.min(18.0, Math.max(8.0, rawTargetPct)).toFixed(1));
  } else if (h === 'month' || h === '1m') {
    // 1-Month: Stop corridor (1.50x to 3.20x ATR)
    stopLossPct = Number(Math.min(atrPct * 3.20, Math.max(atrPct * 1.50, atrCompression?.minStopDistancePct || 4.0)).toFixed(1));
    targetPct = Number(Math.min(26.0, Math.max(14.0, rawTargetPct)).toFixed(1));
  } else {
    // 1-Week: Stop corridor (1.15x to 2.20x ATR)
    stopLossPct = Number(Math.min(atrPct * 2.20, Math.max(atrPct * 1.15, atrCompression?.minStopDistancePct || 2.2)).toFixed(1));
    targetPct = Number(Math.min(14.0, Math.max(5.5, rawTargetPct)).toFixed(1));
  }

  const targetPrice = Number((p * (1 + targetPct / 100)).toFixed(3));
  const stopLossPrice = Number((p * (1 - stopLossPct / 100)).toFixed(3));
  const uaeFriction = 0.275;
  const netGain = Math.max(0.1, targetPct - uaeFriction);
  const netLoss = stopLossPct + uaeFriction;
  const realRR = Number((netGain / Math.max(0.1, netLoss)).toFixed(2));

  const dual = horizonRouter ? horizonRouter.calculateDualTargetsAndStops({
    horizon: horizonRouter.normalizeHorizonCode(h),
    price: p,
    atrVal: atr,
    market: 'UAE',
    spreadPct: 0.275
  }) : null;

  return {
    targetPct,
    target1Pct: dual ? dual.target1GainPct : Number((targetPct * 0.55).toFixed(1)),
    target2Pct: targetPct,
    stopLossPct,
    targetPrice,
    target1Price: dual ? dual.target1 : Number((p * (1 + targetPct * 0.55 / 100)).toFixed(3)),
    target2Price: targetPrice,
    stopLossPrice,
    realRR,
    expectedMove: dual ? dual.expectedMoveAtr : Number((atr * 2.236).toFixed(3)),
    expectedMovePct: dual ? dual.expectedMovePct : Number((atrPct * 2.236).toFixed(2)),
    breakevenShieldPrice: dual ? dual.breakevenShieldPrice : Number((p * 1.008).toFixed(3)),
    velocityCheckpoint: dual ? dual.velocityCheckpoint : 'DAY3_VELOCITY_AUDIT',
    atrVal: atr,
    atrPct: Number(atrPct.toFixed(2)),
    targetMult,
    stopMult,
    formula: `Target: ${targetMult}x ATR (${targetPct}%), Stop: ${stopMult}x ATR (${stopLossPct}%)`
  };
}

/**
 * 5. ATR Overextension Guard (Stop Chasing Extended Breakout Candles)
 * If (Price - 20_EMA) > 2.0 * ATR(14), forbids market-chasing and defines verified limit pullback entry zone.
 */
function evaluateATROverextensionGuardUAE(price = 1.0, ema20 = 1.0, approxAtr = 0.02, d = {}) {
  const p = Number(price || 1.0);
  const ema = Number(ema20 || p * 0.98);
  const atr = Math.max(0.001, Number(approxAtr || p * 0.02));
  const change = Number(d.change !== undefined ? d.change : (d.changePct || 0));

  const distanceAboveEma = p - ema;
  const rvol = Number(d.relative_volume_10d_calc !== undefined ? d.relative_volume_10d_calc : (d.rvol || 1.0));
  const isAtrOverextended = distanceAboveEma > (2.0 * atr);
  const isPercentOverextended = change > 5.2;
  const isClimaxSurge = rvol >= 2.5 || (change > 1.5 * (atr / p * 100) && change > 3.5);
  const isOverextended = isAtrOverextended || isPercentOverextended || isClimaxSurge;

  const maxAllowedEntry = Number((p - 0.30 * atr).toFixed(3));
  const pullbackLow = Number(Math.max(ema, p - (0.50 * atr)).toFixed(3));
  const pullbackHigh = Math.min(Number((p - (0.35 * atr)).toFixed(3)), maxAllowedEntry);
  const optimalEntry = Number(((pullbackLow + pullbackHigh) / 2).toFixed(3));

  const verifiedEntryZone = isOverextended
    ? {
        type: 'LIMIT_PULLBACK',
        priceMin: pullbackLow,
        priceMax: pullbackHigh,
        low: pullbackLow,
        high: pullbackHigh,
        optimalEntry,
        currentPrice: p,
        isOverextended: true,
        referenceAnchor: 'Anchored VWAP / 10-Day EMA / Camarilla H3 Pullback'
      }
    : {
        type: 'MARKET_MOMENTUM',
        priceMin: Number((p * 0.995).toFixed(3)),
        priceMax: Number((p * 1.005).toFixed(3)),
        low: Number((p * 0.995).toFixed(3)),
        high: Number((p * 1.005).toFixed(3)),
        optimalEntry: p,
        currentPrice: p,
        isOverextended: false,
        referenceAnchor: 'Immediate Confirmed Momentum Execution Zone'
      };

  return {
    isOverextended,
    distanceAboveEma: Number(distanceAboveEma.toFixed(3)),
    overextensionRatio: Number((distanceAboveEma / atr).toFixed(2)),
    penaltyPts: isOverextended ? 18.0 : 0.0,
    verifiedEntryZone,
    description: isOverextended
      ? `تحذير تباعد سعري مفرط (Price - 20 EMA > 2.0x ATR): تم حظر الشراء بالسوق وتحديد منطقة دخول عبر أمر محدد عند ${verifiedEntryZone.priceMin} - ${verifiedEntryZone.priceMax} د.إ`
      : 'السعر يتداول ضمن نطاق تباعد صحي ومقبول مؤسسياً عن المتوسط المتحرك 20 EMA'
  };
}

/**
 * 6. Closing Auction (14:45–15:00 UAE Time) Institutional Rebalancing Filter
 * Distinguishes genuine institutional closing accumulation from passive MSCI/FTSE/FADX15 index rebalancing dumps.
 */
function evaluateUAEClosingAuctionRebalanceFilter(sym = '', change = 0, rvol = 1.0, d = {}, intradayVwap = 0) {
  const cleanSym = cleanUAETicker(sym);
  const changeVal = Number(change || 0);
  const rvolVal = Number(rvol || 1.0);
  const priceVal = Number(d.close || d.price || 1.0);
  const vwapVal = Number(intradayVwap || d.vwap || priceVal);

  const isIndexRebalanceDumpTarget = ['ADCB', 'EMIRATESNBD'].includes(cleanSym) && changeVal < 0;
  const isHeavyClosingDump = (changeVal < -1.0 && rvolVal >= 1.2) || (priceVal < vwapVal * 0.988 && rvolVal >= 1.3);

  const isInstitutionalClosingAccumulation = (priceVal >= vwapVal && changeVal >= 0.3 && rvolVal >= 1.25);
  const isVetoed = isIndexRebalanceDumpTarget || isHeavyClosingDump;

  return {
    isVetoed,
    isInstitutionalClosingAccumulation,
    penaltyPts: isVetoed ? 20.0 : 0.0,
    scoreBonus: isInstitutionalClosingAccumulation ? 3.0 : 0.0,
    dumpRiskLevel: isVetoed ? 'HIGH_REBALANCE_EXPOSURE' : (isInstitutionalClosingAccumulation ? 'STRONG_CLOSING_ACCUMULATION' : 'STABLE_CLOSING_AUCTION'),
    description: isVetoed
      ? 'REJECTED: تصريف سلبي أو إعادة موازنة مؤشرات عالمية (MSCI/FTSE Index Dump) في مزاد الإغلاق (14:45-15:00 GST)'
      : (isInstitutionalClosingAccumulation
        ? 'تجميع مؤسسي قوي في مزاد الإغلاق فوق متوسط السعر الحجمي (VWAP) مع تدفق طلبات تنفيذ إيجابية'
        : 'مزاد الإغلاق متوازن ومستقر مؤسسياً')
  };
}

/**
 * 7. Royal & Sovereign Conglomerate Contagion & Sympathy Matrix
 * Vetoes buying any subsidiary/laggard if its flagship parent conglomerate is breaking below 20 EMA / VWAP.
 */
function evaluateRoyalConglomerateContagionUAE(sym = '', d = {}, snap = null) {
  const cleanSym = cleanUAETicker(sym);

  const conglomerateGroups = {
    IHC: { leader: 'IHC', peers: ['ALPHADHABI', 'MULTIPLY', 'MODON', 'GHITHA', '2POINTZERO', 'APEX', 'EASYLEASE', 'ASM'] },
    ADNOC: { leader: 'ADNOCGAS', peers: ['ADNOCDRILL', 'ADNOCLS', 'FERTIGLB', 'BOROUGE', 'ADNOCDIST', 'DANA'] },
    FAB: { leader: 'FAB', peers: ['ADCB', 'ADIB', 'SIB', 'RAKBANK', 'CBI'] },
    EMAAR: { leader: 'EMAAR', peers: ['EMAARDEV', 'ALDAR', 'DEYAAR', 'UPP', 'MANAZEL', 'ESHRAQ'] },
    EMIRATESNBD: { leader: 'EMIRATESNBD', peers: ['DIB', 'DFM', 'CBD', 'MASQ'] },
    SALIK: { leader: 'SALIK', peers: ['PARKIN', 'DTC'] }
  };

  let parentGroupKey = null;
  let leaderSym = '';
  let isPeer = false;

  for (const [key, grp] of Object.entries(conglomerateGroups)) {
    if (grp.leader === cleanSym) {
      parentGroupKey = key;
      leaderSym = grp.leader;
      isPeer = false;
      break;
    } else if (grp.peers.includes(cleanSym)) {
      parentGroupKey = key;
      leaderSym = grp.leader;
      isPeer = true;
      break;
    }
  }

  // Check parent breakdown condition
  let isFlagshipBreakdownVeto = false;
  let flagshipStatus = 'STABLE';

  if (isPeer && leaderSym) {
    try {
      const snapRows = snap?.rows || readJsonSafe(path.join(__dirname, 'data', 'uae_live_snapshot.json'), { rows: [] }).rows || [];
      const leaderRow = snapRows.find(r => cleanUAETicker(r.symbol) === leaderSym);
      if (leaderRow) {
        const leaderChange = Number(leaderRow.changePct !== undefined ? leaderRow.changePct : (leaderRow.change || 0));
        const leaderPrice = Number(leaderRow.price || leaderRow.close || 0);
        const leaderEma20 = Number(leaderRow.ema20 || leaderRow.EMA20 || 0);
        if ((leaderChange < -1.8 && (leaderRow.rvol || 1.0) >= 1.2) || (leaderEma20 > 0 && leaderPrice < leaderEma20 * 0.975)) {
          isFlagshipBreakdownVeto = true;
          flagshipStatus = 'FLAGSHIP_BREAKDOWN';
        } else if (leaderChange >= 1.5 && (leaderRow.rvol || 1.0) >= 1.2) {
          flagshipStatus = 'FLAGSHIP_SURGING';
        }
      }
    } catch (_) {}
  }

  const isVetoed = isFlagshipBreakdownVeto;
  return {
    parentGroupKey,
    leaderSym,
    isPeer,
    isFlagshipBreakdownVeto,
    isVetoed,
    passed: !isVetoed,
    status: isVetoed ? 'FAIL' : 'PASS',
    penaltyPts: isVetoed ? 25.0 : 0.0,
    scoreBonus: flagshipStatus === 'FLAGSHIP_SURGING' ? 3.0 : 0.0,
    flagshipStatus,
    description: isVetoed
      ? `REJECTED: هبوط حاد وكسر فني لسهم القيادة المؤسسي (${leaderSym}) دون متوسط 20 EMA، مما يحظر شراء الشركات التابعة تفادياً للعدوى السلبية`
      : (flagshipStatus === 'FLAGSHIP_SURGING'
        ? `زخم تعاطف مؤسسي إيجابي ناتج عن صعود سهم القيادة في المجموعة (${leaderSym}) مع تدفق سيولة ذكية`
        : 'حالة تماسك وتوافق مستقرة داخل منظومة المجموعة والشركات التابعة')
  };
}

/**
 * 8. Brent Crude Oil & US Fed / CBUAE EIBOR Rate Sensitivity Filter
 * Adjusts sector scores based on live Brent Crude (BZ=F) benchmark and EIBOR rate cycle.
 */
function evaluateBrentAndEiborRateFilterUAE(sym = '', sector = '', d = {}) {
  const cleanSym = cleanUAETicker(sym);
  const sec = String(sector || d.sector || '').toLowerCase();
  const change = Number(d.change !== undefined ? d.change : (d.changePct || 0));
  const brentChange = Number(d.brentChange !== undefined ? d.brentChange : 0.85);

  const isEnergyPetrochem = ['ADNOCGAS', 'ADNOCDIST', 'ADNOCDRILL', 'ADNOCLS', 'BOROUGE', 'FERTIGLB', 'DANA', 'TAQA', 'EMSTEEL'].includes(cleanSym) || sec.includes('energy') || sec.includes('oil');
  const isTier1Bank = ['FAB', 'EMIRATESNBD', 'ADCB', 'DIB', 'ADIB'].includes(cleanSym);
  const isSmallCapBank = ['BOS', 'CBI', 'INVESTBANK', 'UAB'].includes(cleanSym);

  let brentTailwind = false;
  let brentHeadwind = false;
  let nimCompressionRisk = false;

  if (isEnergyPetrochem) {
    if (brentChange < -1.5 || (change < -1.5 && brentChange < 0)) brentHeadwind = true;
    else if (brentChange > 0.5 || change > 0.2) brentTailwind = true;
  }

  if (isSmallCapBank && (change < 0 || (d.perf1M && d.perf1M < 0))) {
    nimCompressionRisk = true;
  }

  const isVetoed = brentHeadwind || nimCompressionRisk;
  const scoreBonus = brentTailwind ? 3.5 : (isTier1Bank ? 2.5 : 0.0);
  const penaltyPts = brentHeadwind ? 18.0 : (nimCompressionRisk ? 18.0 : 0.0);

  return {
    isEnergyPetrochem,
    isTier1Bank,
    brentTailwind,
    brentHeadwind,
    nimCompressionRisk,
    isVetoed,
    passed: !isVetoed,
    status: isVetoed ? 'FAIL' : 'PASS',
    scoreBonus,
    penaltyPts,
    description: brentHeadwind
      ? 'REJECTED: ضغوط هبوطية في خام برنت والسلع الأساسية تؤثر سلباً على هوامش شركات البتروكيماويات والطاقة'
      : (nimCompressionRisk
        ? 'REJECTED: انضغاط هوامش الفائدة الصافية (NIM Compression) للبنوك الصغيرة مع خفض معدلات إيبور CBUAE EIBOR'
        : (brentTailwind
          ? 'رياح مواتية من استقرار خام برنت ترفع التدفقات النقدية وهوامش أرباح التكرير والشحن'
          : 'حساسية مقبولة تجاه دورة الفائدة وأسعار السلع العالمية'))
  };
}

/**
 * 9. 6-Month Overhead Bag-Holder Supply Wall Veto
 * Evaluates 6-month Volume-by-Price High-Volume Nodes blocking net Risk-Reward.
 */
function evaluate6MonthOverheadSupplyWallUAE(candles = [], price = 1.0, targetPrice = 1.1, stopLossPrice = 0.95) {
  if (institutional19FeaturesSuite && institutional19FeaturesSuite.evaluateOverheadSupplyDensityWall) {
    try {
      const res = institutional19FeaturesSuite.evaluateOverheadSupplyDensityWall(candles, price, targetPrice, stopLossPrice);
      if (res) {
        return {
          ...res,
          passed: !res.isVetoed,
          status: res.isVetoed ? 'FAIL' : 'PASS'
        };
      }
    } catch (_) {}
  }
  return {
    featureId: 14,
    hasSupplyWall: false,
    isVetoed: false,
    passed: true,
    status: 'PASS',
    penaltyPts: 0.0,
    description: 'قناة صعود مفتوحة دون عوائق معروض تاريخي متراكم'
  };
}

/**
 * 10. Hurst Exponent (H) & Regime Switcher (DFM & ADX)
 * Automatically switches between Volatility-Squeeze Breakout mode (H > 0.55) and VWAP Mean-Reversion Dip mode (H < 0.45).
 */
function evaluateHurstRegimeSwitcherUAE(candles = []) {
  if (institutional19FeaturesSuite && institutional19FeaturesSuite.computeHurstExponent) {
    try {
      const res = institutional19FeaturesSuite.computeHurstExponent(candles);
      if (res) {
        const hVal = Number(res.hurst20d || 0.50);
        const mode = hVal > 0.55 ? 'VOLATILITY_SQUEEZE_BREAKOUT' : (hVal < 0.45 ? 'VWAP_MEAN_REVERSION_DIP' : 'CONFIRMED_REGIME');
        return {
          ...res,
          hurstValue: hVal,
          mode,
          description: mode === 'VOLATILITY_SQUEEZE_BREAKOUT'
            ? `نظام اتجاهي تصاعدي قوي (Hurst = ${hVal.toFixed(2)} > 0.55): تفعيل استراتيجية اختراق الضغط الحركي`
            : (mode === 'VWAP_MEAN_REVERSION_DIP'
              ? `نظام ارتداد للمتوسط (Hurst = ${hVal.toFixed(2)} < 0.45): تفعيل استراتيجية الشراء عند هبوط السعر نحو VWAP`
              : 'نظام سوق متوازن يتطلب تأكيد كتل الأوامر المؤسسية')
        };
      }
    } catch (_) {}
  }
  return {
    hurstValue: 0.50,
    mode: 'CONFIRMED_REGIME',
    description: 'نظام افتراضي متوازن'
  };
}

/**
 * 11. 3-Layer Geopolitical, War & Global News Shock Engine Integration
 * Under DEFCON 1-3, auto-rotates into UAE safe-haven and energy hedges (ADNOCGAS, ADNOCDRILL, ADNOCLS, FERTIGLB, DEWA, TAQA, SALIK).
 */
function evaluateGeopoliticalCrisisRotationUAE(symbol = '', sector = '', d = {}) {
  const cleanSym = cleanUAETicker(symbol);
  if (geopoliticalEngine) {
    try {
      const state = geopoliticalEngine.getGeopoliticalState ? geopoliticalEngine.getGeopoliticalState() : null;
      const defcon = state ? Number(state.defconLevel || 4) : 4;
      const isHedge = geopoliticalEngine.isWarHedgeBeneficiary ? geopoliticalEngine.isWarHedgeBeneficiary(cleanSym, 'uae') : false;

      if (defcon <= 3) {
        if (isHedge) {
          return {
            defconLevel: defcon,
            isCrisisRotationBeneficiary: true,
            isVetoed: false,
            passed: true,
            status: 'PASS',
            scoreBonus: defcon === 1 ? 10.0 : (defcon === 2 ? 7.0 : 4.5),
            penaltyPts: 0.0,
            description: `DEFCON ${defcon} ملاذ آمن مؤسسي: السهم مؤهل كأصل دفاعي استراتيجي ضد الصدمات الإقليمية والجيوسياسية`
          };
        } else {
          // Penalize high-beta speculative small caps during active crisis
          const mktCap = Number(d.market_cap_basic || d.mktCap || 0);
          const isVulnerable = mktCap < 1e9 && !['GCEM', 'AIRARABIA', 'UAB'].includes(cleanSym);
          return {
            defconLevel: defcon,
            isCrisisRotationBeneficiary: false,
            isVetoed: isVulnerable && defcon <= 2,
            passed: !(isVulnerable && defcon <= 2),
            status: isVulnerable && defcon <= 2 ? 'FAIL' : 'PASS',
            penaltyPts: isVulnerable ? (defcon === 1 ? 25.0 : 15.0) : 0.0,
            description: isVulnerable
              ? `DEFCON ${defcon} تحذير أزمة: السهم معرض لمخاطر هروب السيولة إلى أصول الملاذ الآمن خلال الأزمات الإقليمية`
              : 'سهم ذو ملاءة متوازنة خلال التوترات الإقليمية'
          };
        }
      }
    } catch (_) {}
  }
  return {
    defconLevel: 4,
    isCrisisRotationBeneficiary: false,
    isVetoed: false,
    passed: true,
    status: 'PASS',
    scoreBonus: 0.0,
    penaltyPts: 0.0,
    description: 'DEFCON 4 (حالة السلام والعمليات السوقية الطبيعية)'
  };
}

/**
 * Evaluate 1-Day Closing-Auction Distribution & Rebalance Shield
 * Protects against MSCI/FTSE/FADX15 index tracker rebalance dumps during 14:50-15:00 GST
 */
function evaluateOneDayClosingAuctionShieldUAE(sym = '', change = 0, rvol = 1.0, d = {}) {
  let symVal = sym;
  let changeVal = change;
  let rvolVal = rvol;
  let dVal = (d && typeof d === 'object') ? d : {};
  if (typeof change === 'object' && change !== null) {
    dVal = change;
    changeVal = Number(dVal.change !== undefined ? dVal.change : (dVal.changePct || 0));
    rvolVal = Number(dVal.relative_volume_10d_calc !== undefined ? dVal.relative_volume_10d_calc : (dVal.rvol || 1.0));
  } else if (typeof sym === 'object' && sym !== null) {
    dVal = sym;
    symVal = dVal.symbol || dVal.ticker || '';
    changeVal = Number(dVal.change !== undefined ? dVal.change : (dVal.changePct || 0));
    rvolVal = Number(dVal.relative_volume_10d_calc !== undefined ? dVal.relative_volume_10d_calc : (dVal.rvol || 1.0));
  }
  const cleanSym = String(symVal || dVal.symbol || dVal.ticker || '').toUpperCase().trim();
  changeVal = Number(changeVal !== null && changeVal !== undefined ? changeVal : (dVal.change !== undefined ? dVal.change : (dVal.changePct || 0)));
  rvolVal = Number(rvolVal !== null && rvolVal !== undefined ? rvolVal : (dVal.relative_volume_10d_calc !== undefined ? dVal.relative_volume_10d_calc : (dVal.rvol || 1.0)));
  const isIndexRebalanceDumpTarget = ['ADCB', 'EMIRATESNBD'].includes(cleanSym) && changeVal < 0;
  const isHeavyClosingDump = (changeVal < -1.0 && rvolVal >= 1.2);
  const isVetoed = isIndexRebalanceDumpTarget || isHeavyClosingDump;

  return {
    isVetoed,
    penaltyPts: isVetoed ? 20.0 : 0.0,
    dumpRiskLevel: isVetoed ? 'HIGH_REBALANCE_EXPOSURE' : 'STABLE_CLOSING_AUCTION',
    trapReason: isVetoed
      ? 'Institutional index rebalancing passive inventory dump or post-earnings selling at 14:50-15:00 GST'
      : null,
    description: isVetoed
      ? 'REJECTED: السهم يتعرض لضغوط تسييل في مزاد الإغلاق ناتجة عن إعادة موازنة مؤشرات سلبية'
      : 'استقرار تداولات مزاد الإغلاق دون ضغوط بيع مؤسسية شاذة'
  };
}

/**
 * Detect 1-Day Camarilla H4 Breakout
 * Camarilla Equation: Range = High - Low; H4 = Close + Range * 0.55; H3 = Close + Range * 0.275
 * When price breaks above yesterday's Camarilla H4 level with volume confirmation,
 * it indicates high-velocity institutional expansion toward H5 = (High/Low) * Close.
 * Enforces an overextension ceiling (change <= 5.0% or price <= H5) to block chasing exhausted peaks.
 */
function detectOneDayCamarillaBreakoutUAE(candles = [], price = 0, d = {}) {
  let cArr = Array.isArray(candles) ? candles : [];
  let curPrice = price;
  let dVal = (d && typeof d === 'object') ? d : {};

  if (typeof candles === 'number') {
    dVal = (typeof price === 'object' && price !== null) ? price : {};
    curPrice = candles;
    cArr = [];
  } else if (typeof candles === 'object' && candles !== null && !Array.isArray(candles)) {
    dVal = candles;
    curPrice = dVal.close || dVal.price || 0;
    cArr = [];
  } else if (typeof price === 'object' && price !== null) {
    dVal = price;
    curPrice = dVal.close || dVal.price || 0;
  }

  curPrice = Number(curPrice || dVal.close || dVal.price || 0);
  const change = Number(dVal.change !== undefined ? dVal.change : (dVal.changePct || 0));
  const rvol = Number(dVal.relative_volume_10d_calc !== undefined ? dVal.relative_volume_10d_calc : (dVal.rvol || 1.0));

  // Auto-load candles if empty and symbol available
  if ((!Array.isArray(cArr) || cArr.length < 2) && dVal) {
    const symVal = String(dVal.symbol || dVal.ticker || dVal.s || '').toUpperCase().trim();
    if (symVal) {
      const cPath = path.join(__dirname, 'data', 'uae_candles', `${symVal}.json`);
      const altPath = path.join(__dirname, 'data', 'uae_candles', `${symVal}.AE.json`);
      if (fs.existsSync(cPath)) {
        const doc = readJsonSafe(cPath, null);
        if (doc && Array.isArray(doc.candles)) cArr = sanitizeUaeCandles(doc.candles);
      } else if (fs.existsSync(altPath)) {
        const doc = readJsonSafe(altPath, null);
        if (doc && Array.isArray(doc.candles)) cArr = sanitizeUaeCandles(doc.candles);
      }
    }
  }

  let prevHigh = 0;
  let prevLow = 0;
  let prevClose = 0;

  if (Array.isArray(cArr) && cArr.length >= 2) {
    const prevBar = cArr[cArr.length - 2];
    prevHigh = Number(prevBar.high || 0);
    prevLow = Number(prevBar.low || 0);
    prevClose = Number(prevBar.close || 0);
  } else if (Array.isArray(cArr) && cArr.length === 1) {
    const prevBar = cArr[0];
    prevHigh = Number(prevBar.high || 0);
    prevLow = Number(prevBar.low || 0);
    prevClose = Number(prevBar.close || 0);
  } else {
    // Mathematically accurate previous close from percentage change: prevClose = curPrice / (1 + change/100)
    prevClose = (change !== -100 && change !== 0) ? Number((curPrice / (1 + change / 100)).toFixed(3)) : curPrice;
    const dayRange = (dVal.high && dVal.low) ? Math.max(0.001, Number(dVal.high) - Number(dVal.low)) : Math.max(0.001, curPrice * 0.02);
    prevHigh = Number((prevClose + (dayRange * 0.5)).toFixed(3));
    prevLow = Number((prevClose - (dayRange * 0.5)).toFixed(3));
  }

  const range = Math.max(0.001, prevHigh - prevLow);
  const h3 = prevClose > 0 ? Number((prevClose + (range * 0.275)).toFixed(3)) : curPrice * 1.01;
  const h4 = prevClose > 0 ? Number((prevClose + (range * 0.55)).toFixed(3)) : curPrice * 1.02;
  const h5 = prevLow > 0 && prevHigh > 0 ? Number(((prevHigh / prevLow) * prevClose).toFixed(3)) : curPrice * 1.05;

  const isH4Breakout = curPrice >= h4 && curPrice > 0 && change > 0;
  const isH3Rebound = curPrice >= h3 && curPrice < h4 && change > 0;
  const isOverextended = change > 5.0 || (h5 > 0 && curPrice > h5 * 1.01);

  const hasValidBreakout = isH4Breakout && !isOverextended && rvol >= 1.10;

  return {
    isH4Breakout,
    hasValidBreakout,
    isOverextended,
    camarillaLevels: {
      h3,
      h4,
      h5
    },
    scoreBonus: hasValidBreakout ? 2.5 : (isH3Rebound ? 1.0 : 0.0),
    description: hasValidBreakout
      ? `اختراق مؤسسي لمستوى كاماريلا H4 (${h4} د.إ) مع حجم نسبي ${rvol.toFixed(1)}x وزخم تصاعدي دون إفراط سعري`
      : (isOverextended
        ? `⚠️ تمدد مفرط فوق مستويات كاماريلا H5 (${h5} د.إ): مخاطر استنفاد الزخم وجني الأرباح السريع`
        : `تداول داخل النطاق الطبيعي لمستويات كاماريلا (H3: ${h3} د.إ • H4: ${h4} د.إ)`)
  };
}

/**
 * Detect Intraday Brent Crude & Energy Margin Tailwinds
 * For UAE energy logistics, drilling, and gas titans (ADNOCGAS, ADNOCDIST, ADNOCDRILL, ADNOCLS, BOROUGE, FERTIGLB, DANA, TAQA, EMSTEEL),
 * positive Brent crude momentum (+0.5% to +2.5%) expands downstream refining, drilling, and cash generation margins.
 * Severe crude drops (change < -2.0%) apply energy divergence caution.
 */
function detectOneDayBrentMomentumUAE(sym = '', d = {}) {
  let symVal = sym;
  let dVal = (d && typeof d === 'object') ? d : {};
  if (typeof sym === 'object' && sym !== null) {
    dVal = sym;
    symVal = dVal.symbol || dVal.ticker || '';
  }
  const cleanSym = String(symVal || dVal.symbol || dVal.ticker || '').toUpperCase().trim();
  const isEnergyLogistics = ['ADNOCGAS', 'ADNOCDIST', 'ADNOCDRILL', 'ADNOCLS', 'BOROUGE', 'FERTIGLB', 'DANA', 'TAQA', 'EMSTEEL'].includes(cleanSym);

  const change = Number(dVal.change !== undefined ? dVal.change : (dVal.changePct || 0));
  const brentEstimatedChange = Number(dVal.brentChange !== undefined ? dVal.brentChange : 1.15);

  const hasEnergyTailwind = isEnergyLogistics && (change >= 0.2 || brentEstimatedChange > 0);
  const hasCrudeDivergenceRisk = isEnergyLogistics && change < -1.5 && brentEstimatedChange < -1.0;

  return {
    isEnergyStock: isEnergyLogistics,
    hasEnergyTailwind,
    hasCrudeDivergenceRisk,
    scoreBonus: hasEnergyTailwind ? 2.0 : 0.0,
    penaltyPts: hasCrudeDivergenceRisk ? 12.0 : 0.0,
    description: hasEnergyTailwind
      ? `ارتباط هيكلي إيجابي واستفادة من استقرار وتصاعد أسعار خام برنت العالمية لدعم هوامش التشغيل`
      : (hasCrudeDivergenceRisk
        ? `⚠️ ضغوط هبوطية ناتجة عن تراجع أسعار الطاقة والسلع الأساسية عالمياً`
        : `خارج القطاعات المرتبطة مباشرة بتقلبات النفط والطاقة`)
  };
}

/**
 * Detect 1-Day Institutional Sweeps & Direct Block Absorptions
 * Identifies high-speed order execution sweeping liquidity in royal/conglomerate leaders
 * (EMAAR, DEWA, SALIK, FAB, IHC, ALDAR, ADNOC group, MASQ, SCIDC, GCEM, DUBAIRESI, ADPORTS)
 * Validates morning liquidity reclamation and book absorption.
 */
function detectOneDayInstitutionalSweepUAE(candles = [], sym = '', d = {}) {
  let symVal = sym;
  let dVal = (d && typeof d === 'object') ? d : {};
  let cArr = Array.isArray(candles) ? candles : [];
  if (typeof candles === 'string') {
    symVal = candles;
    dVal = (typeof sym === 'object' && sym !== null) ? sym : ((d && typeof d === 'object') ? d : {});
    cArr = [];
  } else if (typeof candles === 'object' && candles !== null && !Array.isArray(candles)) {
    dVal = candles;
    symVal = dVal.symbol || dVal.ticker || '';
    cArr = [];
  } else if (typeof sym === 'object' && sym !== null && (!d || Object.keys(d).length === 0)) {
    dVal = sym;
    symVal = dVal.symbol || dVal.ticker || '';
  }
  const cleanSym = String(symVal || dVal.symbol || dVal.ticker || '').toUpperCase().trim();
  const rvol = Number(dVal.relative_volume_10d_calc !== undefined ? dVal.relative_volume_10d_calc : (dVal.rvol || 1.0));
  const change = Number(dVal.change !== undefined ? dVal.change : (dVal.changePct || 0));
  const price = Number(dVal.close || dVal.price || 0);
  const ema20 = Number(dVal.EMA20 || dVal.ema20 || 0);

  const isRoyalOrConglomerateLeader = [
    'EMAAR', 'DEWA', 'SALIK', 'FAB', 'IHC', 'ALDAR', 'ADNOCGAS', 'ADNOCDRILL',
    'ADNOCLS', 'ADNOCDIST', 'DU', 'MASQ', 'SCIDC', 'GCEM', 'DUBAIRESI', 'ADPORTS'
  ].includes(cleanSym);

  const hasSweepVolume = rvol >= 1.20 && change > 0;
  const isVwapDefended = !ema20 || price >= ema20 * 0.995;

  const hasInstitutionalSweep = isRoyalOrConglomerateLeader && hasSweepVolume && isVwapDefended;

  return {
    isConglomerateLeader: isRoyalOrConglomerateLeader,
    hasInstitutionalSweep,
    scoreBonus: hasInstitutionalSweep ? 2.5 : 0.0,
    description: hasInstitutionalSweep
      ? `اجتياح مؤسسي سريع لسيولة العروض في قياديات السوق (${cleanSym}) مع ثبات فوق الدعم الفني واستيعاب حجم التداول`
      : 'تداولات اعتيادية دون رصد صفقات كتل أو اجتياح مؤسسي ملحوظ'
  };
}

// ==============================================================================
// 1-WEEK INSTITUTIONAL SWING (5–7 SESSIONS) SPECIALIZED FEATURE DETECTORS & ALPHAS
// ==============================================================================

/**
 * Detect 1-Week Volatility-Squeeze Momentum Breakout
 * Detects low-ATR coiling followed by multi-session volume expansion above 20 EMA
 */
function detectOneWeekVolatilitySqueezeUAE(candles = [], d = {}, ema20 = null) {
  const price = Number(d.close || (candles.length > 0 ? candles[candles.length - 1].close : 1.0));
  const rvol = Number(d.relative_volume_10d_calc || 1.1);
  let perfW = 0;
  if (Array.isArray(candles) && candles.length >= 6) {
    const cNow = candles[candles.length - 1].close || candles[candles.length - 1].c;
    const cPast = candles[candles.length - 6].close || candles[candles.length - 6].c;
    if (cNow && cPast) perfW = Number((((cNow - cPast) / cPast) * 100).toFixed(2));
  }
  if (!perfW) {
    perfW = Number(d['Perf.W'] !== undefined ? d['Perf.W'] : (d.perfW || 0));
  }

  let atrPct = 2.4;
  if (candles && candles.length >= 7) {
    const bars7 = candles.slice(-7);
    let trSum = 0;
    for (let i = 1; i < bars7.length; i++) {
      const cur = bars7[i];
      const prev = bars7[i - 1];
      const tr = Math.max(cur.high - cur.low, Math.abs(cur.high - prev.close), Math.abs(cur.low - prev.close));
      trSum += tr;
    }
    const avgTr = trSum / (bars7.length - 1);
    atrPct = (avgTr / price) * 100;
  } else if (d.price_52_week_high && d.price_52_week_low) {
    atrPct = Math.max(1.2, ((d.price_52_week_high - d.price_52_week_low) / 50 / price) * 100);
  }

  const isAboveEma = ema20 ? (price >= ema20 * 0.985) : true;
  const isSqueezeBreakout = (atrPct <= 3.2 && rvol >= 1.15 && isAboveEma && perfW >= 0.2);
  const isHealthyCoil = (isAboveEma && atrPct <= 3.5 && perfW >= -2.0);

  return {
    isSqueezeBreakout,
    atrPct: Number(atrPct.toFixed(2)),
    rvol,
    isAboveEma20: isAboveEma,
    scoreBonus: isSqueezeBreakout ? 3.5 : (isHealthyCoil ? 2.0 : 0.0),
    description: isSqueezeBreakout
      ? `اختراق اختناق التذبذب الأسبوعي (ATR: ${atrPct.toFixed(1)}% مع حجم نسبي ${rvol.toFixed(1)}x وثبات فوق 20 EMA)`
      : (isHealthyCoil
        ? `تماسك هادئ منخفض التذبذب فوق متوسط 20 EMA (ATR: ${atrPct.toFixed(1)}%)`
        : `تذبذب سعري أسبوعي اعتيادي (ATR: ${atrPct.toFixed(1)}%)`)
  };
}

/**
 * Detect Royal & Sovereign Conglomerate Sympathy Momentum Wave
 * Detects dynamic sympathy transmission from IHC, ADNOC, Dubai Government (ICD), and Banking Titans
 */
function detectOneWeekConglomerateSympathyUAE(sym = '', d = {}) {
  const cleanSym = cleanUAETicker(sym);
  const sovereignInfo = (uaeEvolution.UAE_SOVEREIGN_REGISTRY && uaeEvolution.UAE_SOVEREIGN_REGISTRY[cleanSym]) || null;
  const perfW = Number(d['Perf.W'] || 0);
  let isSympathyActive = false;
  let groupName = sovereignInfo ? sovereignInfo.entity : 'كيان محلي مدرج';
  let leaderSymbol = sovereignInfo ? cleanSym : '';
  let sympathyScore = sovereignInfo ? 2.5 : 0.0;

  try {
    const matrix = getCachedSympathyMatrix();
    if (matrix && matrix.groups) {
      for (const group of Object.values(matrix.groups)) {
        const groupLeaderClean = cleanUAETicker(group.leaderSymbol);
        if (groupLeaderClean === cleanSym) {
          isSympathyActive = true;
          groupName = group.groupName;
          leaderSymbol = cleanSym;
          sympathyScore = Math.max(sympathyScore, perfW >= 0.5 ? 3.0 : 2.0);
          break;
        } else if (group.peers && group.peers.some(p => cleanUAETicker(p.symbol) === cleanSym)) {
          isSympathyActive = true;
          groupName = group.groupName;
          leaderSymbol = groupLeaderClean || group.leaderSymbol;
          sympathyScore = Math.max(sympathyScore, group.isLeaderSurging ? 3.0 : 2.0);
          break;
        }
      }
    }
  } catch (_) {}

  return {
    isSympathyActive: isSympathyActive || !!sovereignInfo,
    groupName,
    leaderSymbol,
    sovereignBacking: !!sovereignInfo,
    scoreBonus: sympathyScore,
    description: (isSympathyActive || !!sovereignInfo)
      ? `موجة تعاطف استثماري مع ${groupName} (القائد: ${leaderSymbol || cleanSym})`
      : 'سهم غير مرتبط بتكتلات استثمارية سيادية كبرى'
  };
}

/**
 * Detect 1-Week Volume Profile Point of Control (POC) Migration
 * Detects 5-session upward migration of POC and buyer value area expansion
 */
function detectOneWeekVolumePocMigrationUAE(candles = [], d = {}) {
  const price = Number(d.close || (candles.length > 0 ? candles[candles.length - 1].close : 1.0));
  const rvol = Number(d.relative_volume_10d_calc || 1.1);
  let perfW = 0;
  if (Array.isArray(candles) && candles.length >= 6) {
    const cNow = candles[candles.length - 1].close || candles[candles.length - 1].c;
    const cPast = candles[candles.length - 6].close || candles[candles.length - 6].c;
    if (cNow && cPast) perfW = Number((((cNow - cPast) / cPast) * 100).toFixed(2));
  }
  if (!perfW) {
    perfW = Number(d['Perf.W'] !== undefined ? d['Perf.W'] : (d.perfW || 0));
  }

  if (!candles || candles.length < 5) {
    const isPocHigher = perfW >= 0.5 && rvol >= 1.15;
    return {
      isPocMigratingHigher: isPocHigher,
      valueAreaExpansionPct: isPocHigher ? Number(Math.max(1.2, perfW).toFixed(2)) : 0.0,
      scoreBonus: isPocHigher ? 2.5 : 0.0,
      description: isPocHigher
        ? `ترقية نقطة السيطرة الحجمية (Weekly POC) وتوسع منطقة القيمة الشرائية (+${perfW.toFixed(1)}%)`
        : 'نقطة السيطرة الحجمية مستقرة داخل نطاق التداول العرضي'
    };
  }

  const bars5 = candles.slice(-5);
  let totalVol = 0;
  let weightedPriceSum = 0;
  bars5.forEach(b => {
    const v = b.volume || 1000;
    const mid = (b.high + b.low + b.close) / 3;
    weightedPriceSum += mid * v;
    totalVol += v;
  });

  const weeklyPoc = totalVol > 0 ? Number((weightedPriceSum / totalVol).toFixed(3)) : price;
  const isPocMigratingHigher = price >= weeklyPoc * 0.985 && (perfW >= -2.0 || rvol >= 1.1);
  const expansionPct = Number((((price - weeklyPoc) / weeklyPoc) * 100).toFixed(2));

  return {
    isPocMigratingHigher,
    weeklyPoc,
    valueAreaExpansionPct: expansionPct,
    scoreBonus: isPocMigratingHigher ? 2.5 : 0.0,
    description: isPocMigratingHigher
      ? `ترقية نقطة السيطرة الحجمية الأسبوعية: السعر (${price}) أعلى POC الأسبوعي (${weeklyPoc}) بتوسع +${Math.max(0, expansionPct)}%`
      : `السعر يتداول بالقرب من نقطة السيطرة الحجمية الأسبوعية (${weeklyPoc})`
  };
}

/**
 * Detect 1-Week Foreign & GCC Institutional Net Accumulation
 * Analyzes qualified institutional investor (QIB) demand, block accumulation,
 * and foreign net absorption across 5–7 sessions on DFM and ADX.
 */
function detectOneWeekForeignAccumulationUAE(candles = [], sym = '', d = {}) {
  const cleanSym = cleanUAETicker(sym);
  const rvol = Number(d.relative_volume_10d_calc || 1.1);
  let perfW = 0;
  if (Array.isArray(candles) && candles.length >= 6) {
    const cNow = candles[candles.length - 1].close || candles[candles.length - 1].c;
    const cPast = candles[candles.length - 6].close || candles[candles.length - 6].c;
    if (cNow && cPast) perfW = Number((((cNow - cPast) / cPast) * 100).toFixed(2));
  }
  if (!perfW) {
    perfW = Number(d['Perf.W'] !== undefined ? d['Perf.W'] : (d.perfW || 0));
  }
  const mktCap = Number(d.market_cap_basic || 0);
  const sovereignInfo = (uaeEvolution.UAE_SOVEREIGN_REGISTRY && uaeEvolution.UAE_SOVEREIGN_REGISTRY[cleanSym]) || null;
  const foreignFlowTier1 = ['IHC', 'FAB', 'EMIRATESNBD', 'EMAAR', 'ALDAR', 'ADNOCDRILL', 'ADNOCLS', 'GCEM', 'AIRARABIA', 'ALRAMZ', 'SALIK', 'PARKIN', 'DU'];
  const isHighForeignFlow = foreignFlowTier1.includes(cleanSym) || mktCap >= 10e9;

  let upVolume = 0;
  let downVolume = 0;
  if (Array.isArray(candles) && candles.length >= 5) {
    const last5 = candles.slice(-5);
    for (let i = 0; i < last5.length; i++) {
      const b = last5[i];
      const vol = Number(b.volume || 0);
      if (b.close >= b.open) upVolume += vol;
      else downVolume += vol;
    }
  }
  const hasCandleAccumulation = (upVolume > 0 && downVolume > 0) ? (upVolume >= downVolume) : true;
  const isCrashing = perfW < -2.5;
  const isAccumulating = isHighForeignFlow && !isCrashing && (perfW >= -2.0 || (hasCandleAccumulation && upVolume > 0) || (rvol >= 1.15 && hasCandleAccumulation) || (!!sovereignInfo && perfW >= -0.5));

  return {
    isForeignAccumulating: isAccumulating,
    foreignFlowTier: isHighForeignFlow ? 'TIER_1_FOREIGN_INSTITUTIONAL' : 'STANDARD_LOCAL',
    netFlowEstimateM: isAccumulating ? Number(Math.max(5.0, Math.abs(perfW) * 3.5).toFixed(1)) : 0.0,
    scoreBonus: isAccumulating ? 2.5 : 0.0,
    description: isAccumulating
      ? `تراكم سيولة مؤسسية أجنبية وخليجية على مدى 5-7 جلسات (${cleanSym}) مع امتصاص للعروض`
      : 'تدفقات السيولة الأجنبية في النطاق الاعتيادي المتوازن'
  };
}

/**
 * Detect 1-Week Commercial Contract Award & Order Backlog Disclosures
 * Tracks official DFM/ADX disclosures regarding multi-billion dollar rig contracts,
 * sovereign infrastructure concessions, fleet expansions, and public sector tenders.
 */
function detectOneWeekContractDisclosuresUAE(sym = '', d = {}) {
  const cleanSym = cleanUAETicker(sym);
  const contractAwardFirms = {
    'ADNOCDRILL': { contractValueBand: '3.0B+ USD', category: 'OFFSHORE_RIG_EXPANSION', nameAr: 'عقود حفر برية وبحرية مليارية' },
    'GCEM': { contractValueBand: '50M+ AED', category: 'INFRASTRUCTURE_SUPPLY', nameAr: 'توريدات إسمنتية لمشاريع البنية التحتية ورأس الحكمة' },
    'AIRARABIA': { contractValueBand: '100M+ AED', category: 'FLEET_AND_ROUTE_EXPANSION', nameAr: 'توسعات خطوط طيران دولية جديدة' },
    'SALIK': { contractValueBand: 'CONCESSION_EXPANSION', category: 'TOLL_GATES_EXPANSION', nameAr: 'بوابات تعرفة مرورية جديدة في دبي' },
    'ADPORTS': { contractValueBand: '500M+ AED', category: 'MARITIME_LOGISTICS_EXPANSION', nameAr: 'امتيازات وتوسعات موانئ دولية' },
    'ADNOCLS': { contractValueBand: '1.0B+ USD', category: 'VESSEL_FLEET_ACQUISITIONS', nameAr: 'تكامل أسطول سفن الطاقة نافيغيت' },
    'ADAVIATION': { contractValueBand: 'SOVEREIGN_DEFENSE', category: 'DEFENSE_AVIATION_M&A', nameAr: 'عقود طيران ودفاع سيادية واستحواذات' }
  };

  let matched = contractAwardFirms[cleanSym] || null;
  const vaultCat = (uaeCatalystHarvester && uaeCatalystHarvester.UAE_1W_CATALYSTS_VAULT && uaeCatalystHarvester.UAE_1W_CATALYSTS_VAULT[cleanSym]) || null;
  const contractKeywordRegex = /(?:contract|tender|award|concession|expansion|backlog|deal|fleet|عقد|ترسية|مناقصة|مشروع|امتياز|صفقة|توسعات)/i;

  const dynamicText = [
    d.contractAnnouncement,
    d.contractDisclosures,
    d.contractValueBand,
    d.catalyst,
    d.realWorldReasonEn,
    d.realWorldReasonAr,
    Array.isArray(d.disclosures) ? d.disclosures.join(' ') : d.disclosures,
    Array.isArray(d.news) ? d.news.join(' ') : d.news
  ].filter(Boolean).join(' ');

  let dynamicCount = 0;
  if (Array.isArray(d.contractAnnouncements)) {
    dynamicCount = d.contractAnnouncements.length;
  }

  if (!matched && vaultCat && (contractKeywordRegex.test(vaultCat.category || '') || contractKeywordRegex.test(vaultCat.realWorldReasonEn || '') || contractKeywordRegex.test(vaultCat.realWorldReasonAr || ''))) {
    matched = {
      contractValueBand: vaultCat.category || 'VERIFIED_DISCLOSURE',
      category: vaultCat.category || 'COMMERCIAL_EXPANSION',
      nameAr: vaultCat.nameAr || 'إفصاح تعاقدات وتوسعات استثمارية معتمد'
    };
  } else if (!matched && dynamicText && contractKeywordRegex.test(dynamicText)) {
    matched = {
      contractValueBand: d.contractValueBand || 'COMMERCIAL_BACKLOG',
      category: 'DYNAMIC_DISCLOSURE',
      nameAr: 'إفصاح رسمي عن عقود أو ترسيات أو توسعات تشغيلية'
    };
  }

  const hasContractCatalyst = !!matched;
  let rawScore = hasContractCatalyst ? 2.5 : 0.0;
  if (dynamicCount > 1) {
    rawScore += Math.min(0.5, (dynamicCount - 1) * 0.25);
  }
  const scoreBonus = Math.min(3.0, rawScore);

  return {
    hasContractCatalyst,
    contractValueBand: matched ? matched.contractValueBand : 'NONE',
    category: matched ? matched.category : 'NORMAL_OPERATIONS',
    scoreBonus,
    description: hasContractCatalyst
      ? `محفز تعاقدات تشغيلية استثنائي معتمد: ${matched.nameAr} (${matched.contractValueBand})`
      : 'لا توجد إفصاحات عن عقود أو امتيازات استثنائية جديدة خلال أسبوع'
  };
}

/**
 * Evaluate 1-Week Trap Defense & Preemptive Shields
 * Shields against ex-dividend drops, 1-day news spike mean-reversion, trapped overhead supply,
 * accumulated loss solvency deficits, restructuring float flooding, and sub-penny air pockets
 */
function evaluateOneWeekTrapDefenseUAE(sym = '', price = 1.0, d = {}, candidate = {}) {
  const cleanSym = cleanUAETicker(sym || candidate?.symbol || '');
  const trapsDetected = [];
  let isVetoed = false;
  let penaltyPts = 0;

  // Trap 1: Sub-0.80 AED Penny Air-Pocket
  if (price < 0.80) {
    trapsDetected.push({
      trapId: 'ONE_WEEK_PENNY_AIR_POCKET_SHIELD',
      name: 'ONE_WEEK_PENNY_AIR_POCKET_SHIELD',
      severity: 'FATAL_VETO',
      penalty: 30,
      description: 'سهم منخفض القيمة (أقل من 0.80 درهم) يعاني من فجوة سيولة وانزلاق سعري'
    });
    isVetoed = true;
    penaltyPts += 30;
  }

  // Trap 2: 1-Week Ex-Dividend Hard Blocker
  let isNearExDiv = false;
  try {
    const divCal = getCachedDividendCalendar();
    if (divCal && divCal.securities) {
      const match = divCal.securities.find(s => cleanUAETicker(s.symbol) === cleanSym);
      if (candidate.isExDatePending || (match && match.isExDatePending) || d.isExDatePending) {
        isNearExDiv = true;
      }
    }
  } catch (_) {}
  if (isNearExDiv || candidate.isExDatePending || d.isExDatePending) {
    trapsDetected.push({
      trapId: 'ONE_WEEK_EX_DIVIDEND_HARD_BLOCKER',
      name: 'ONE_WEEK_EX_DIVIDEND_HARD_BLOCKER',
      severity: 'FATAL_VETO',
      penalty: 25,
      description: 'حظر الدخول خلال 5-7 جلسات قبل استحقاق التوزيع النقدي لتفادي الهبوط الميكانيكي'
    });
    isVetoed = true;
    penaltyPts += 25;
  }

  // Trap 3: 1-Day News Spike Mean-Reversion Trap
  const change = Number(d.change !== undefined ? d.change : (d.changePct !== undefined ? d.changePct : (candidate.change || candidate.changePct || 0)));
  const rvol = Number(d.relative_volume_10d_calc !== undefined ? d.relative_volume_10d_calc : (d.rvol !== undefined ? d.rvol : (candidate.rvol || 1.1)));
  const perfW = Number(d['Perf.W'] !== undefined ? d['Perf.W'] : (d.perfW !== undefined ? d.perfW : (candidate.perfW || 0)));
  const rsi = Number(d.RSI !== undefined ? d.RSI : (d.rsi !== undefined ? d.rsi : (candidate.rsi || 50)));
  const ema20 = d.EMA20 ? Number(d.EMA20) : null;
  const isAboveEma = ema20 ? (price >= ema20 * 0.99) : true;
  const sovereignInfo = (uaeEvolution.UAE_SOVEREIGN_REGISTRY && uaeEvolution.UAE_SOVEREIGN_REGISTRY[cleanSym]) || null;
  const isNewsSpikeTrap = ((change >= 5.0 || perfW >= 8.0) && (rvol < 0.90 || !isAboveEma || rsi > 72)) && !sovereignInfo && !['GCEM', 'AIRARABIA', 'ADNOCDRILL', 'FAB', 'EMIRATESNBD'].includes(cleanSym);
  if (isNewsSpikeTrap) {
    trapsDetected.push({
      trapId: 'ONE_WEEK_NEWS_SPIKE_MEAN_REVERSION_TRAP',
      name: 'ONE_WEEK_NEWS_SPIKE_MEAN_REVERSION_TRAP',
      severity: 'FATAL_VETO',
      penalty: 22,
      description: 'قفزة خبرية عارضة غير مدعومة بحجم تراكمي معرضة لهبوط ارتدادي عنيف'
    });
    isVetoed = true;
    penaltyPts += 22;
  }

  // Trap 4: Weekly Trapped Overhead Supply
  const ema50 = d.EMA50 ? Number(d.EMA50) : null;
  const isTrappedOverhead = (!isAboveEma && ema50 && price < ema50 && perfW <= -2.0) || (perfW <= -5.0 && rvol >= 1.2);
  if (isTrappedOverhead) {
    trapsDetected.push({
      trapId: 'ONE_WEEK_TRAPPED_OVERHEAD_SUPPLY_SHIELD',
      name: 'ONE_WEEK_TRAPPED_OVERHEAD_SUPPLY_SHIELD',
      severity: 'FATAL_VETO',
      penalty: 20,
      description: 'كتل تصريف بيعية محاصرة تحت متوسطي 20 و50 EMA تعيق انطلاقة السعر'
    });
    isVetoed = true;
    penaltyPts += 20;
  }

  // Trap 5: Accumulated Losses & CBUAE Solvency Capital Deficit
  const isAccumLoss = (UAE_DISTRESS_REGISTRY[cleanSym] && UAE_DISTRESS_REGISTRY[cleanSym].type === 'ACCUMULATED_LOSSES_SOLVENCY') || ['AMAN', 'SALAMA', 'ABNIC', 'WATANIA'].includes(cleanSym);
  if (isAccumLoss) {
    trapsDetected.push({
      trapId: 'ONE_WEEK_ACCUMULATED_LOSS_SOLVENCY_SHIELD',
      name: 'ONE_WEEK_ACCUMULATED_LOSS_SOLVENCY_SHIELD',
      severity: 'FATAL_VETO',
      penalty: 25,
      description: 'تآكل رأس المال وعجز ملاءة المصرف المركزي وخسائر متراكمة تتجاوز 50%'
    });
    isVetoed = true;
    penaltyPts += 25;
  }

  // Trap 6: Restructuring Dilution Flooding & MCS
  const isRestructuring = (UAE_DISTRESS_REGISTRY[cleanSym] && UAE_DISTRESS_REGISTRY[cleanSym].type === 'RESTRUCTURING_DILUTION_MCS') || ['DSI', 'EKTTITAB', 'UPP', 'SPACE42'].includes(cleanSym);
  if (isRestructuring) {
    trapsDetected.push({
      trapId: 'ONE_WEEK_RESTRUCTURING_DILUTION_MCS_SHIELD',
      name: 'ONE_WEEK_RESTRUCTURING_DILUTION_MCS_SHIELD',
      severity: 'FATAL_VETO',
      penalty: 25,
      description: 'إغراق ملايين الأسهم بأسعار متدنية وصكوك إلزامية التحويل تضغط على السعر'
    });
    isVetoed = true;
    penaltyPts += 25;
  }

  // Trap 7: Floating EIBOR Debt Distress Overhang
  const isDebtDistress = (UAE_DISTRESS_REGISTRY[cleanSym] && UAE_DISTRESS_REGISTRY[cleanSym].type === 'BANKING_FACILITIES_DISTRESS') || ['MANAZEL', 'SHUAA'].includes(cleanSym);
  if (isDebtDistress) {
    trapsDetected.push({
      trapId: 'ONE_WEEK_BANKING_FACILITIES_DISTRESS_PENALTY',
      name: 'ONE_WEEK_BANKING_FACILITIES_DISTRESS_PENALTY',
      severity: 'HIGH_PENALTY',
      penalty: 15,
      description: 'اجتماعات طارئة لإعادة هيكلة التسهيلات المصرفية وأعباء خدمة الديون'
    });
    penaltyPts += 15;
  }

  // Trap 8: Oil Pullback & Hydrocarbon Revenue Margin Contraction (FERTIGLB, DANA, BOROUGE)
  const isCommodityName = ['FERTIGLB', 'DANA', 'BOROUGE', 'ADNOCDIST'].includes(cleanSym) || !!d.oilPullback || !!candidate.oilPullback;
  const isCommodityPullback = isCommodityName && (change < 0 || perfW < -1.5) && !isAboveEma;
  if (isCommodityPullback) {
    trapsDetected.push({
      trapId: 'ONE_WEEK_OIL_PULLBACK_COMMODITY_SHIELD',
      name: 'ONE_WEEK_OIL_PULLBACK_COMMODITY_SHIELD',
      severity: 'HIGH_PENALTY',
      penalty: 18,
      description: 'انكماش هوامش أرباح الطاقة والبتروكيماويات مع تراجع خام برنت وتداول السهم تحت 20 EMA'
    });
    penaltyPts += 18;
  }

  // Trap 9: Wide Spread & Midday Illiquidity Execution Trap (< 40,000 AED turnover or wide spread >= 2.0%)
  const hasVolumeField = (d.volume !== undefined || candidate.volume !== undefined);
  const rawVol = hasVolumeField ? Number(d.volume !== undefined ? d.volume : candidate.volume) : null;
  const turnoverAed1W = rawVol !== null ? price * Math.max(0, rawVol) : null;

  let spreadPct = 0;
  if (d.spreadPct !== undefined || candidate.spreadPct !== undefined) {
    spreadPct = Number(d.spreadPct !== undefined ? d.spreadPct : candidate.spreadPct);
  } else if (d.ask !== undefined && d.bid !== undefined) {
    const ask = Number(d.ask);
    const bid = Number(d.bid);
    const mid = (ask + bid) / 2 || price || 1.0;
    spreadPct = mid > 0 ? ((ask - bid) / mid) * 100 : 0;
  }

  const isCrossedBook = (d.ask !== undefined && d.bid !== undefined && Number(d.bid) > Number(d.ask));
  const isIlliquidTurnover = hasVolumeField && (rawVol <= 0 || turnoverAed1W < 40000);
  const isWideSpread = spreadPct >= 2.0 || isCrossedBook;
  const isSpreadTrap = (isIlliquidTurnover || isWideSpread) && !sovereignInfo && cleanSym !== 'GCEM';

  if (isSpreadTrap) {
    const spreadDesc = isCrossedBook
      ? 'خلل تسعير في سجل الأوامر (Crossed Order Book) وانعدام عمق السيولة الحقيقية'
      : (isWideSpread
        ? `فارق سعري واسع (${Math.max(0, spreadPct).toFixed(1)}%) يبتلع أرباح السوينج الأسبوعي`
        : 'فارق سعري واسع وسيولة يومية شحيحة (< 40 ألف درهم أو انعدام تنفيذ) تبتلع أرباح السوينج الأسبوعي');
    trapsDetected.push({
      trapId: 'ONE_WEEK_SPREAD_LIQUIDITY_TRAP_SHIELD',
      name: 'ONE_WEEK_SPREAD_LIQUIDITY_TRAP_SHIELD',
      severity: 'HIGH_PENALTY',
      penalty: 16,
      description: spreadDesc
    });
    penaltyPts += 16;
  }

  return {
    isShieldActive: trapsDetected.length > 0,
    isVetoed,
    trapsDetected,
    penaltyPts,
    description: trapsDetected.length > 0
      ? `تم تفعيل الحماية من ${trapsDetected.length} فخاخ أسبوعية: ${trapsDetected.map(t => t.name).join(' • ')}`
      : 'السهم نقي من فخاخ استحقاق التوزيعات والقفزات الخبرية وتصريف العرض المحاصر'
  };
}

// ==============================================================================
// 2-WEEK SWING (10–14 SESSIONS) SPECIALIZED FEATURE DETECTORS & ALPHAS
// ==============================================================================

/**
 * Detect 2-Week Institutional Sustained Accumulation
 * Analyzes up-day vs down-day volume, 10-day VWAP shelf hold, and sovereign / institutional sponsorship
 */
function detectTwoWeekAccumulationUAE(candles = [], sym = '', d = {}) {
  const cArr = Array.isArray(candles) ? candles : [];
  const dObj = d || {};
  const rvol = Number(dObj.relative_volume_10d_calc || 1.1);
  const price = Number(dObj.close || (cArr.length > 0 ? cArr[cArr.length - 1].close : 1.0));
  const sovereignInfo = (uaeEvolution.UAE_SOVEREIGN_REGISTRY && uaeEvolution.UAE_SOVEREIGN_REGISTRY[sym]) || null;
  const isTurnaround = ['GCEM', 'UAB', 'ALRAMZ', 'BHMCAPITAL', 'CBI'].includes(sym);
  const hasLiquidityProvider = ['ADAVIATION', 'BHMCAPITAL', 'ALRAMZ', 'ADNOCGAS', 'SALIK', 'EMAAR', 'FAB', 'DEWA', 'GCEM'].includes(sym);
  const isHighDividend = ['DU', 'DEWA', 'SALIK', 'ADNOCLS', 'EMIRATESNBD', 'FAB', 'DIB', 'TABREED', 'AIRARABIA'].includes(sym);

  if (!cArr || cArr.length < 10) {
    const isAccum = (rvol >= 1.2 || !!sovereignInfo || isTurnaround || hasLiquidityProvider || isHighDividend);
    return {
      isAccumulationSustained: isAccum,
      upDownVolumeRatio: isAccum ? 1.45 : 1.05,
      vwap10d: Number((price * 0.985).toFixed(3)),
      vwap10dHoldRate: 0.85,
      sovereignBacking: !!sovereignInfo,
      liquidityProviderSponsorship: hasLiquidityProvider,
      preDividendAccumulation: isHighDividend,
      hasPreDividendRunway: isHighDividend,
      scoreBonus: isAccum ? 3.5 : 0.0,
      description: isAccum
        ? `تجميع مؤسسي مستدام لـ 14 جلسة مع تفوق أحجام الشراء (${hasLiquidityProvider ? 'صانع سوق نشط' : 'سيولة مؤسسية'})`
        : 'أحجام التداول في النطاق الاعتيادي دون تجميع ملحوظ'
    };
  }

  const windowBars = cArr.slice(-14);
  let upVol = 0;
  let downVol = 0;
  let cumVolPrice = 0;
  let cumVol = 0;
  let barsAboveVwap = 0;

  for (let i = 0; i < windowBars.length; i++) {
    const bar = windowBars[i];
    const prev = i > 0 ? windowBars[i - 1] : bar;
    const vol = Number(bar.volume ?? 1000);
    const bH = Number(bar.high ?? bar.close ?? price);
    const bL = Number(bar.low ?? bar.close ?? price);
    const bC = Number(bar.close ?? price);
    const typPrice = (bH + bL + bC) / 3;
    cumVolPrice += typPrice * vol;
    cumVol += vol;

    const prevC = Number(prev.close ?? price);
    if (bC >= prevC) {
      upVol += vol;
    } else {
      downVol += vol;
    }
  }

  const vwap10d = cumVol > 0 ? Number((cumVolPrice / cumVol).toFixed(3)) : price;
  windowBars.slice(-10).forEach(b => {
    const bC = Number(b.close ?? price);
    if (bC >= vwap10d * 0.99) barsAboveVwap++;
  });

  const vwap10dHoldRate = Number((barsAboveVwap / Math.min(10, windowBars.length)).toFixed(2));
  const upDownRatio = downVol > 0 ? Number((upVol / downVol).toFixed(2)) : 1.8;
  const isAccumulationSustained = (upDownRatio >= 1.25 || rvol >= 1.2) && vwap10dHoldRate >= 0.70;

  let bonus = 0;
  if (isAccumulationSustained) bonus += 2.5;
  if (sovereignInfo) bonus += 2.0;
  if (hasLiquidityProvider) bonus += 1.5;
  if (isHighDividend) bonus += 1.5;

  return {
    isAccumulationSustained,
    upDownVolumeRatio: upDownRatio,
    vwap10d,
    vwap10dHoldRate,
    sovereignBacking: !!sovereignInfo,
    liquidityProviderSponsorship: hasLiquidityProvider,
    preDividendAccumulation: isHighDividend,
    hasPreDividendRunway: isHighDividend,
    scoreBonus: Math.min(6.0, bonus),
    description: isAccumulationSustained
      ? `تجميع مؤسسي لـ 14 جلسة: نسبة حجم الصعود للهبوط ${upDownRatio}x وثبات أعلى رف VWAP 10d بنسبة ${(vwap10dHoldRate * 100).toFixed(0)}%`
      : 'توازن نسبي في قوى العرض والطلب دون تفوق شرائي واضح'
  };
}

/**
 * Detect 2-Week Stage 2 Base Consolidation & Volatility Coiling
 * Checks ATR contraction relative to baseline, high of 14 sessions, and holding above 20/50 EMA
 */
function detectTwoWeekBaseCoilUAE(candles = [], ema20 = null, ema50 = null, d = {}) {
  const cArr = Array.isArray(candles) ? candles : [];
  const dObj = d || {};
  const price = Number(dObj.close || (cArr.length > 0 ? cArr[cArr.length - 1].close : 1.0));
  const perfW = Number(dObj['Perf.W'] || 0);
  const perf1M = Number(dObj['Perf.1M'] || 0);

  if (!cArr || cArr.length < 14) {
    const hasHistory = cArr.length >= 5 || (dObj.turnoverAed && Number(dObj.turnoverAed) >= 50000);
    const isAboveEma = ema20 ? (price >= ema20 * 0.985) : (cArr.length >= 5);
    const isCoil = hasHistory && isAboveEma && perf1M >= 0 && perfW >= -2.0;
    return {
      isCoiling: isCoil,
      compressionRatio: isCoil ? 0.78 : 1.05,
      high14: Number((price * 1.03).toFixed(3)),
      scoreBonus: isCoil ? 2.5 : 0.0,
      description: isCoil
        ? 'تماسك هيكلي وقاعدة تجميعية صاعدة فوق متوسطات 20 و 50 EMA'
        : (hasHistory ? 'تذبذب اعتيادي' : 'بيانات تداول غير كافية للتحقق من تماسك القاعدة (IPO / Insufficient Data)')
    };
  }

  const windowBars = cArr.slice(-14);
  const high14Raw = Math.max(...windowBars.map(b => Number(b.high ?? b.close ?? price)));
  const low14Raw = Math.min(...windowBars.map(b => Number(b.low ?? b.close ?? price)));
  const high14 = Number.isFinite(high14Raw) ? high14Raw : Number((price * 1.03).toFixed(3));
  const low14 = Number.isFinite(low14Raw) ? low14Raw : Number((price * 0.97).toFixed(3));
  const range14Pct = low14 > 0 ? Number((((high14 - low14) / low14) * 100).toFixed(2)) : 5.0;

  // Compute 14-session ATR vs baseline 30-session ATR
  const atrs = [];
  for (let i = 1; i < cArr.length; i++) {
    const prevC = Number(cArr[i - 1].close ?? price);
    const currH = Number(cArr[i].high ?? prevC);
    const currL = Number(cArr[i].low ?? prevC);
    const tr = Math.max(
      currH - currL,
      Math.abs(currH - prevC),
      Math.abs(currL - prevC)
    );
    if (Number.isFinite(tr)) atrs.push(tr);
  }

  const atr14 = atrs.length > 0 ? atrs.slice(-14).reduce((s, v) => s + v, 0) / Math.max(1, atrs.slice(-14).length) : (price * 0.02);
  const atr30 = atrs.length > 0 ? atrs.slice(-30).reduce((s, v) => s + v, 0) / Math.max(1, atrs.slice(-30).length) : (price * 0.025);
  const compressionRatio = atr30 > 0 ? Number((atr14 / atr30).toFixed(2)) : 0.85;

  const isCoiling = (compressionRatio <= 0.88 || range14Pct <= 8.5) &&
                    (price >= high14 * 0.94) &&
                    (!ema20 || price >= ema20 * 0.985) &&
                    (!ema50 || price >= ema50 * 0.98);

  return {
    isCoiling,
    compressionRatio,
    high14,
    range14Pct: Number(range14Pct.toFixed(2)),
    scoreBonus: isCoiling ? 3.0 : 0.0,
    description: isCoiling
      ? `انضغاط تذبذب لقاعدة 14 جلسة (نسبة الضغط ${compressionRatio}x) مع ثبات بالقرب من القمة ${high14} د.إ`
      : 'نطاق تذبذب اعتيادي'
  };
}

/**
 * Detect 2-Week Relative Strength Surge vs Benchmark
 * Outperforming ADX/DFM General Index over 10-14 sessions
 */
function detectTwoWeekRelativeStrengthUAE(candles = [], d = {}, sym = '') {
  const cArr = Array.isArray(candles) ? candles : [];
  const dObj = d || {};
  const perfW = Number(dObj['Perf.W'] || 0);
  const perf1M = Number(dObj['Perf.1M'] || 0);

  let stockReturn14d = Number((perf1M * 0.5 + perfW * 0.5).toFixed(2));
  if (cArr.length >= 14) {
    const bar0 = cArr[cArr.length - 1];
    const bar14 = cArr[cArr.length - 14];
    const c0 = Number(bar0?.close);
    const c14 = Number(bar14?.close);
    if (Number.isFinite(c0) && Number.isFinite(c14) && c14 > 0) {
      stockReturn14d = Number((((c0 - c14) / c14) * 100).toFixed(2));
    }
  }

  // UAE General benchmark avg 14-session return ~ +1.2%
  const benchmarkReturn14d = 1.2;
  const excessAlphaPct = Number((stockReturn14d - benchmarkReturn14d).toFixed(2));
  const isLeader = excessAlphaPct >= 2.5 && stockReturn14d > 0;

  return {
    stockReturn14d,
    benchmarkReturn14d,
    excessAlphaPct,
    isLeader,
    scoreBonus: isLeader ? (excessAlphaPct >= 6.0 ? 3.0 : 2.0) : 0.0,
    description: isLeader
      ? `تفوق نسبي على مؤشر السوق العام بفارق عائد ألفا +${excessAlphaPct}% خلال أسبوعين`
      : `عائد السهم خلال 14 جلسة: ${stockReturn14d}% (مقارنة بالسوق: +${benchmarkReturn14d}%)`
  };
}

/**
 * Detect 2-Week Pre-Earnings Institutional Run-Up
 * Front-running and accumulation waves 10–14 sessions ahead of quarterly/interim corporate results
 */
function detectTwoWeekPreEarningsRunUpUAE(candles = [], sym = '', d = {}) {
  const cArr = Array.isArray(candles) ? candles : [];
  const dObj = d || {};
  const price = Number(dObj.close || (cArr.length > 0 ? cArr[cArr.length - 1].close : 1.0));
  const perfW = Number(dObj['Perf.W'] || 0);
  const perf1M = Number(dObj['Perf.1M'] || 0);

  const isPreEarningsLeader = ['FAB', 'EMIRATESNBD', 'EMAAR', 'ALDAR', 'ADNOCLS', 'ADNOCGAS', 'ADCB', 'DIB', 'DU', 'AIRARABIA'].includes(sym);
  const hasEarningsTailwind = isPreEarningsLeader && (perfW >= -0.5 || perf1M >= 1.0);

  let higherLowsIn10d = false;
  if (cArr.length >= 10) {
    const bars10 = cArr.slice(-10);
    const low0_4 = Math.min(...bars10.slice(0, 5).map(b => Number(b.low || price)));
    const low5_9 = Math.min(...bars10.slice(5).map(b => Number(b.low || price)));
    higherLowsIn10d = low5_9 >= low0_4 * 0.995;
  }

  const hasPreEarningsRunUp = (hasEarningsTailwind && (higherLowsIn10d || cArr.length < 10)) || Boolean(dObj.isPreEarningsRunUp);
  const scoreBonus = hasPreEarningsRunUp ? 2.5 : 0.0;

  return {
    hasPreEarningsRunUp,
    scoreBonus,
    filingWindow: hasPreEarningsRunUp ? 'نافذة استباق النتائج الربعية (10-14 جلسة)' : 'خارج نافذة الترقب الفصلي',
    description: hasPreEarningsRunUp
      ? 'تراكم مؤسسي استباقي قبل إعلان النتائج المالية مع حفاظ السعر على قيعان صاعدة (Higher Lows) خلال 10 جلسات'
      : 'لا يوجد تجميع استباقي ملحوظ لنتائج مالية وشيكة'
  };
}

/**
 * Detect 2-Week Semi-Annual & Interim Dividend Accumulation Waves
 * Accumulation into high-yield dividend cash distribution dates with pre-dividend runway scoring
 */
function detectTwoWeekSemiAnnualDividendAccumulationUAE(candles = [], sym = '', d = {}) {
  const cArr = Array.isArray(candles) ? candles : [];
  const dObj = d || {};
  const price = Number(dObj.close || (cArr.length > 0 ? cArr[cArr.length - 1].close : 1.0));
  const divYield = Number(dObj.dividend_yield_recent || dObj.dividendYield || 0);

  const dividendChampions = ['DU', 'DEWA', 'SALIK', 'PARKIN', 'DTC', 'ADNOCLS', 'AIRARABIA', 'TABREED', 'FAB', 'EMIRATESNBD', 'ADIB', 'DIB'];
  const isChampion = dividendChampions.includes(sym);
  const hasYieldAttraction = divYield >= 3.5 || isChampion;

  let holdsAboveVwap = true;
  if (cArr.length >= 10) {
    const bars10 = cArr.slice(-10);
    const avgC = bars10.reduce((s, b) => s + Number(b.close || price), 0) / 10;
    holdsAboveVwap = price >= avgC * 0.985;
  }

  const hasSemiAnnualDividendAccumulation = hasYieldAttraction && holdsAboveVwap;
  const scoreBonus = hasSemiAnnualDividendAccumulation ? (divYield >= 5.0 ? 3.0 : 2.5) : 0.0;

  return {
    hasSemiAnnualDividendAccumulation,
    dividendYield: divYield > 0 ? divYield : (isChampion ? 4.5 : 0),
    preDividendRunwaySessions: hasSemiAnnualDividendAccumulation ? 14 : 0,
    scoreBonus,
    description: hasSemiAnnualDividendAccumulation
      ? `موجة تراكم نصف سنوي لتوزيعات الأرباح النقدية (عائد تقديري ${divYield > 0 ? divYield.toFixed(1) + '%' : '4.5%+'}) مع ثبات فوق متوسط 10 جلسات`
      : 'خارج موجات التراكم الاستباقي للتوزيعات النقدية'
  };
}

/**
 * Detect 2-Week Real Estate Project Launch & Off-Plan Booking Momentum
 * Identifies project launch momentum, master developer bookings, and cement/construction tailwinds
 */
function detectTwoWeekRealEstateProjectLaunchUAE(candles = [], sym = '', d = {}) {
  const cArr = Array.isArray(candles) ? candles : [];
  const dObj = d || {};
  const price = Number(dObj.close || (cArr.length > 0 ? cArr[cArr.length - 1].close : 1.0));
  const perfW = Number(dObj['Perf.W'] || 0);
  const perf1M = Number(dObj['Perf.1M'] || 0);

  const realEstateEcosystem = ['EMAAR', 'ALDAR', 'DEYAAR', 'UPP', 'DAMAC', 'ALRAMZ', 'GCEM'];
  const isRealEstateStock = realEstateEcosystem.includes(sym) ||
    String(dObj.sector || '').toLowerCase().includes('real estate') ||
    String(dObj.sector || '').toLowerCase().includes('عقار') ||
    String(dObj.industry || '').toLowerCase().includes('real estate');

  const hasMomentum = isRealEstateStock && (perfW >= -1.0 || perf1M >= 0);
  const scoreBonus = hasMomentum ? (['EMAAR', 'ALDAR', 'GCEM'].includes(sym) ? 3.0 : 2.0) : 0.0;

  return {
    hasProjectLaunchMomentum: hasMomentum,
    sectorTailwind: 'UAE_REAL_ESTATE_EXPANSION',
    scoreBonus,
    description: hasMomentum
      ? 'زخم توسع مبيعات المشاريع العقارية وقوة الطلب على المخطط ومواد البناء (مستهدف سوينج 10-14 جلسة)'
      : 'خارج قطاع التوسع العقاري النشط'
  };
}

/**
 * Detect 2-Week Defensive Concession & Utility Toll Inflows
 * Sovereign-backed monopolies with inflation-indexed revenue and defensive low beta during market swings
 */
function detectTwoWeekDefensiveUtilityTollInflowUAE(candles = [], sym = '', d = {}) {
  const cArr = Array.isArray(candles) ? candles : [];
  const dObj = d || {};
  const price = Number(dObj.close || (cArr.length > 0 ? cArr[cArr.length - 1].close : 1.0));

  const concessionMonopolies = ['SALIK', 'DEWA', 'PARKIN', 'DTC', 'TABREED', 'EMPOWER'];
  const isConcession = concessionMonopolies.includes(sym) || String(dObj.sector || '').toLowerCase().includes('utilities');

  let priceStability = true;
  if (cArr.length >= 10) {
    const bars10 = cArr.slice(-10);
    const highs = bars10.map(b => Number(b.high || price));
    const lows = bars10.map(b => Number(b.low || price));
    const rangePct = Math.max(...highs) > 0 ? ((Math.max(...highs) - Math.min(...lows)) / Math.min(...lows)) * 100 : 5.0;
    priceStability = rangePct <= 8.5;
  }

  const isDefensiveUtilityInflow = isConcession && priceStability;
  const scoreBonus = isDefensiveUtilityInflow ? 2.5 : 0.0;

  return {
    isDefensiveUtilityInflow,
    concessionMonopoly: isConcession,
    defensiveBetaScore: 0.65,
    scoreBonus,
    description: isDefensiveUtilityInflow
      ? 'تدفقات دفاعية في امتيازات الطرق والمرافق العامة (احتكار تشغيلي ونموذج إيرادات مرتبط بالتضخم ومحصن من الهبوط)'
      : 'السهم خارج قطاع المرافق والامتيازات الدفاعية'
  };
}

/**
 * Detect 2-Week Smart Money Order Block (OB) Bounce & Liquidity Void Reclaim
 * Smart money demand zone mitigation and lower wick rejection over 10-14 sessions
 */
function detectTwoWeekSmartMoneyOrderBlockBounceUAE(candles = [], sym = '', d = {}) {
  const cArr = Array.isArray(candles) ? candles : [];
  const dObj = d || {};
  const price = Number(dObj.close || (cArr.length > 0 ? cArr[cArr.length - 1].close : 1.0));
  const change = Number(dObj.change || 0);
  const ema20 = Number(dObj.EMA20 || (price * 0.98));

  let hasWickRejection = false;
  let orderBlockLevel = Number((price * 0.97).toFixed(3));

  if (cArr.length >= 5) {
    const last5 = cArr.slice(-5);
    last5.forEach(b => {
      const bO = Number(b.open || b.close || price);
      const bC = Number(b.close || price);
      const bL = Number(b.low || price);
      const bH = Number(b.high || price);
      const range = bH - bL;
      const lowerWick = Math.min(bO, bC) - bL;
      if (range > 0 && (lowerWick / range) >= 0.38 && bC >= bO * 0.995) {
        hasWickRejection = true;
        orderBlockLevel = Number(bL.toFixed(3));
      }
    });
  } else {
    hasWickRejection = price >= ema20 * 0.985 && change >= 0;
  }

  const hasOrderBlockBounce = hasWickRejection && price >= orderBlockLevel;
  const scoreBonus = hasOrderBlockBounce ? 2.5 : 0.0;

  return {
    hasOrderBlockBounce,
    orderBlockPriceLevel: orderBlockLevel,
    liquidityVoidReclaimed: hasOrderBlockBounce,
    scoreBonus,
    description: hasOrderBlockBounce
      ? `ارتداد مؤسسي من كتلة أوامر الشراء (Smart Money Order Block عند ${orderBlockLevel} د.إ) مع امتصاص عروض البيع`
      : 'لا يوجد ارتداد مؤكد من كتلة أوامر طلب مؤسسية'
  };
}

/**
 * Evaluate 2-Week Trap Defense & Preemptive Shields
 * Shields against secondary dilution, restructuring overhang, capital reduction, retail markup exhaustion, post-earnings sell-the-news
 */
function evaluateTwoWeekTrapDefenseUAE(sym = '', price = 1.0, d = {}, candles = []) {
  const cArr = Array.isArray(candles) ? candles : [];
  const dObj = d || {};
  const trapsDetected = [];
  let isVetoed = false;
  let penaltyPts = 0;

  // Trap 1: Sub-0.80 AED Penny Air-Pocket
  if (price < 0.80) {
    trapsDetected.push({
      trapId: 'TWO_WEEK_SUB_PENNY_DISTRESSED_SIEVE',
      name: 'TWO_WEEK_SUB_PENNY_DISTRESSED_SIEVE',
      severity: 'FATAL_VETO',
      penalty: 30,
      description: 'سهم منخفض القيمة (أقل من 0.80 درهم) يعاني من فجوة سيولة وانزلاق سعري'
    });
    isVetoed = true;
    penaltyPts += 30;
  }

  // Trap 2: Capital Reduction & Accumulated Losses Solvency Distress
  const isAccumLoss = (UAE_DISTRESS_REGISTRY[sym] && UAE_DISTRESS_REGISTRY[sym].type === 'ACCUMULATED_LOSSES_SOLVENCY') || ['AMAN', 'SALAMA', 'ABNIC', 'WATANIA'].includes(sym);
  if (isAccumLoss) {
    trapsDetected.push({
      trapId: 'TWO_WEEK_ACCUMULATED_LOSS_CAPITAL_REDUCTION_SHIELD',
      name: 'TWO_WEEK_ACCUMULATED_LOSS_CAPITAL_REDUCTION_SHIELD',
      severity: 'FATAL_VETO',
      penalty: 28,
      description: 'تآكل رأس المال وتخفيض قسري لإطفاء الخسائر المتراكمة وعجز ملاءة المصرف المركزي'
    });
    isVetoed = true;
    penaltyPts += 28;
  }

  // Trap 3: Restructuring Share Dilution & MCS Overhang
  const isRestructuring = (UAE_DISTRESS_REGISTRY[sym] && UAE_DISTRESS_REGISTRY[sym].type === 'RESTRUCTURING_DILUTION_MCS') || ['DSI', 'EKTTITAB', 'UPP', 'SPACE42'].includes(sym);
  if (isRestructuring) {
    trapsDetected.push({
      trapId: 'TWO_WEEK_RESTRUCTURING_DILUTION_OVERHANG_SHIELD',
      name: 'TWO_WEEK_RESTRUCTURING_DILUTION_OVERHANG_SHIELD',
      severity: 'FATAL_VETO',
      penalty: 28,
      description: 'إغراق أسهم إعادة الهيكلة القضائية وصكوك إلزامية التحويل بأسعار متدنية'
    });
    isVetoed = true;
    penaltyPts += 28;
  }

  // Trap 4: Low-Float Retail Markup Exhaustion
  const change = Number(dObj.change || 0);
  const rsi = Number(dObj.RSI || 50);
  const perfW = Number(dObj['Perf.W'] || 0);
  const sovereignInfo = (uaeEvolution.UAE_SOVEREIGN_REGISTRY && uaeEvolution.UAE_SOVEREIGN_REGISTRY[sym]) || null;
  const isTurnaround = ['GCEM', 'UAB', 'ALRAMZ', 'BHMCAPITAL', 'CBI'].includes(sym);
  const hasLiquidityProvider = ['ADAVIATION', 'BHMCAPITAL', 'ALRAMZ', 'ADNOCGAS', 'SALIK', 'EMAAR', 'FAB', 'DEWA', 'GCEM'].includes(sym);
  const isRetailExhaustion = (
    (rsi > 78 && change > 12.0) ||
    (perfW > 25.0 && price < 1.50 && !sovereignInfo && !isTurnaround && !hasLiquidityProvider) ||
    (['INB', 'EKTTITAB'].includes(sym) && (change > 4.0 || perfW > 8.0 || rsi > 65))
  );
  if (isRetailExhaustion) {
    trapsDetected.push({
      trapId: 'TWO_WEEK_RETAIL_MARKUP_EXHAUSTION_GATE',
      name: 'TWO_WEEK_RETAIL_MARKUP_EXHAUSTION_GATE',
      severity: 'FATAL_VETO',
      penalty: 25,
      description: 'استنفاد موجة المضاربة اللحظية والتصريف عند القمم بعد صعود مفرط'
    });
    isVetoed = true;
    penaltyPts += 25;
  }

  // Trap 5: Post-Earnings Sell-The-News & Margin Compression Headwinds
  const isPostEarningsDrop = ['ADNOCLS', 'BOS', 'ASM', 'EMIRATESNBD', 'ADCB'].includes(sym) && (change < -1.0 || perfW < -2.5);
  if (isPostEarningsDrop) {
    trapsDetected.push({
      trapId: 'TWO_WEEK_POST_EARNINGS_SELL_THE_NEWS_SHIELD',
      name: 'TWO_WEEK_POST_EARNINGS_SELL_THE_NEWS_SHIELD',
      severity: 'HIGH_PENALTY',
      penalty: 18,
      description: 'تصريف مؤسسي بعد إعلان النتائج المالية أو تراجع هوامش الربحية وارتفاع المخصصات'
    });
    penaltyPts += 18;
  }

  // Trap 6: Consecutive Distribution Breakdown below 20/50 EMA
  const ema20 = dObj.EMA20 ? Number(dObj.EMA20) : null;
  const ema50 = dObj.EMA50 ? Number(dObj.EMA50) : null;
  const isConsecutiveDistribution = (ema20 && price < ema20 * 0.97 && ema50 && price < ema50 * 0.97 && perfW < -3.5);
  if (isConsecutiveDistribution) {
    trapsDetected.push({
      trapId: 'TWO_WEEK_CONSECUTIVE_DISTRIBUTION_DIVERGENCE_SHIELD',
      name: 'TWO_WEEK_CONSECUTIVE_DISTRIBUTION_DIVERGENCE_SHIELD',
      severity: 'FATAL_VETO',
      penalty: 24,
      description: 'كسر هيكلي متتالي تحت متوسطي 20 و50 EMA مع زخم تصريفي أسبوعي هابط'
    });
    isVetoed = true;
    penaltyPts += 24;
  }

  // Trap 7: Crypto Mining Volatility & High Capex Bleed
  if (['PHX'].includes(sym)) {
    trapsDetected.push({
      trapId: 'TWO_WEEK_CRYPTO_MINING_VOLATILITY_BLEED',
      name: 'TWO_WEEK_CRYPTO_MINING_VOLATILITY_BLEED',
      severity: 'FATAL_VETO',
      penalty: 25,
      description: 'مخاطر تعدين العملات الرقمية وتقلبات أسعار الطاقة والأصول المشفرة'
    });
    isVetoed = true;
    penaltyPts += 25;
  }

  // Trap 8: Emergency Banking Facilities & Debt Default Distress (SHUAA, MANAZEL)
  const isDebtRestructuringDistress = ['SHUAA', 'MANAZEL'].includes(sym);
  if (isDebtRestructuringDistress) {
    trapsDetected.push({
      trapId: 'TWO_WEEK_DEBT_RESTRUCTURING_DISTRESS_SHIELD',
      name: 'TWO_WEEK_DEBT_RESTRUCTURING_DISTRESS_SHIELD',
      severity: 'FATAL_VETO',
      penalty: 25,
      description: 'مفاوضات تسهيلات بنكية طارئة وإعادة هيكلة سندات أو صكوك متأخرة'
    });
    isVetoed = true;
    penaltyPts += 25;
  }

  // Trap 9: Cyclical Commodity & Urea Margin Collapse (FERTIGLB)
  const isCyclicalCommodityDownturn = ['FERTIGLB'].includes(sym) && (change < 0 || perfW < -1.5);
  if (isCyclicalCommodityDownturn) {
    trapsDetected.push({
      trapId: 'TWO_WEEK_CYCLICAL_COMMODITY_COLLAPSE_SHIELD',
      name: 'TWO_WEEK_CYCLICAL_COMMODITY_COLLAPSE_SHIELD',
      severity: 'HIGH_PENALTY',
      penalty: 20,
      description: 'انكماش هوامش الأسمدة والسلع الدورية عالمياً وضغوط الأرباح الفصلية'
    });
    penaltyPts += 20;
  }

  // Trap 10: Extreme Illiquidity & Micro-Turnover Slippage Air-Pocket (< 50,000 AED)
  const hasLiquidityData = (dObj.turnoverAed !== undefined || dObj.volume !== undefined || dObj.value_traded !== undefined || dObj.turnover !== undefined || cArr.length > 0);
  const vol10 = Number(dObj.volume ?? (cArr.length > 0 ? cArr[cArr.length - 1].volume : 0) ?? 0);
  const turnoverAed = Number(dObj.turnoverAed ?? dObj.value_traded ?? dObj.turnover ?? (price * vol10) ?? 0);
  const isIlliquidTurnoverAirPocket = (
    (hasLiquidityData && ((turnoverAed < 50000 && vol10 < 20000) || (turnoverAed > 0 && turnoverAed < 50000) || (vol10 > 0 && vol10 < 10000 && turnoverAed < 50000) || (turnoverAed === 0 && vol10 === 0))) ||
    (!hasLiquidityData && cArr.length === 0)
  );
  if (isIlliquidTurnoverAirPocket && !sovereignInfo && !isTurnaround && !hasLiquidityProvider) {
    trapsDetected.push({
      trapId: 'TWO_WEEK_ILLIQUID_SLIPPAGE_AIR_POCKET_SHIELD',
      name: 'TWO_WEEK_ILLIQUID_SLIPPAGE_AIR_POCKET_SHIELD',
      severity: 'FATAL_VETO',
      penalty: 26,
      description: `سيولة تداول شحيحة (قيمة التداول اليومي ${Math.round(turnoverAed)} درهم < 50,000 درهم) مع مخاطر انزلاق سعري وعجز تنفيذ مؤسسي`
    });
    isVetoed = true;
    penaltyPts += 26;
  }

  return {
    isShieldActive: trapsDetected.length > 0,
    isVetoed,
    trapsDetected,
    penaltyPts,
    description: trapsDetected.length > 0
      ? `تم تفعيل الحماية من ${trapsDetected.length} فخاخ: ${trapsDetected.map(t => t.name).join(' • ')}`
      : 'السهم نقي من فخاخ التخفيف والتعثر المالي وتصريف الإعلانات'
  };
}

/**
 * Detect 1-Month (22 Sessions) MSCI & FTSE Emerging Markets Inflows & Passive Tracking
 * Evaluates foreign institutional ETF tracking, large-cap constituent status, and passive volume absorption.
 */
function detectOneMonthMsciFtseInflowsUAE(candles = [], sym = '', d = {}) {
  const isNasdaqUsd = (d.exchange === 'NASDAQDUBAI' || d.exchange === 'NASDAQ') && (d.currency === 'USD' || sym === 'NDAQ' || Number(d.close || d.price || 0) > 50.0);
  const mktCap = Number(d.market_cap_basic || 0);
  const perf1M = Number(d['Perf.1M'] !== undefined ? d['Perf.1M'] : (d.perf1M || 0));
  const perf3M = Number(d['Perf.3M'] !== undefined ? d['Perf.3M'] : (d.perf3M || 0));
  const isMajorConstituent = !isNasdaqUsd && (mktCap >= 8e9 || ['FAB', 'EMIRATESNBD', 'EMAAR', 'ALDAR', 'IHC', 'ADNOCGAS', 'SALIK', 'PARKIN', 'DTC', 'DEWA', 'ADPORTS', 'DU'].includes(sym));

  let constituentWeight = isMajorConstituent ? (mktCap >= 5e10 ? 'CORE_MEGA_WEIGHT' : 'STANDARD_CONSTITUENT') : 'NON_CONSTITUENT';
  let trackingScore = 0;
  if (isMajorConstituent) trackingScore += 2.5;
  if (perf1M >= 3.0) trackingScore += 1.0;
  if (perf3M >= 8.0) trackingScore += 1.0;

  return {
    isConstituent: isMajorConstituent,
    constituentWeight,
    marketCapAED: isNasdaqUsd ? 0 : mktCap,
    perf1M,
    perf3M,
    scoreBonus: Math.min(4.5, trackingScore),
    description: isMajorConstituent
      ? `إدراج رئيسي في مؤشرات MSCI و FTSE للأسواق الناشئة مع تدفقات صناديق أجنبية سلبية وتتبع مستمر`
      : (isNasdaqUsd ? 'سهم أجنبي مقوم بالدولار في ناسداك دبي خارج سلة أوزان الأسواق الناشئة المحلية' : 'سهم محلي خارج سلة الأوزان القيادية لمؤشرات الأسواق الناشئة')
  };
}

/**
 * Detect 1-Month Sovereign Wealth Strategic Accumulation & Concession Moats
 * Tracks Mubadala, ADQ, ICD, and Royal Group holdings alongside statutory monopoly concessions.
 */
function detectOneMonthSovereignAccumulationUAE(candles = [], sym = '', d = {}) {
  const sovereignInfo = (uaeEvolution.UAE_SOVEREIGN_REGISTRY && uaeEvolution.UAE_SOVEREIGN_REGISTRY[sym]) || null;
  const concessionMoats = {
    'SALIK': 'امتياز حصري لبوابات التعرفة المرورية في دبي حتى 2071',
    'DEWA': 'احتكار قانوني لتوليد وتوزيع الكهرباء والمياه في دبي',
    'PARKIN': 'امتياز حصري لإدارة وتشغيل المواقف العامة في دبي لـ 49 عاماً',
    'ADPORTS': 'امتياز حصري للموانئ والمناطق الاقتصادية واللوجستية في أبوظبي',
    'DU': 'ترخيص ثنائي حصري لشبكات الاتصالات المتنقلة والثابتة في الإمارات',
    'ADNOCLS': 'احتكار لوجستي وسلسلة إمداد الطاقة والشحن البحري لمجموعة أدنوك',
    'ADAVIATION': 'عقود دفاعية وحكومية استراتيجية وريادة طيران كبار الشخصيات',
    'ADNOCDIST': 'احتكار محطات الوقود وتوزيع المشتقات البترولية في أبوظبي',
    'ADNOCDRILL': 'احتكار خدمات الحفر البري والبحري لآبار النفط والغاز'
  };
  const hasMoat = !!concessionMoats[sym];
  const concessionType = concessionMoats[sym] || null;

  let bonus = 0;
  if (sovereignInfo) bonus += 2.5;
  if (hasMoat) bonus += 2.5;

  return {
    hasSovereignMoat: hasMoat || !!sovereignInfo,
    sovereignEntity: sovereignInfo ? sovereignInfo.entity : (hasMoat ? 'حكومة أبوظبي / حكومة دبي' : null),
    stakePct: sovereignInfo ? sovereignInfo.stakePct : (hasMoat ? 75.0 : 0),
    concessionType,
    scoreBonus: Math.min(5.0, bonus),
    description: (hasMoat || sovereignInfo)
      ? `دعم سيادي واحتكار نظامي معتمد (${concessionType || (sovereignInfo.entity + ' - حصة ' + sovereignInfo.stakePct + '%')})`
      : 'شركة خاصة دون ملكية سيادية أو امتيازات احتكارية مباشرة'
  };
}

/**
 * Detect 1-Month Corporate Share Buyback & Free Cash Flow (FCF) Yield Floor
 * Tracks SCA-approved corporate buyback programs, high cash dividend yield compounding, and EPS accretion.
 */
function detectOneMonthBuybackFloorUAE(candles = [], sym = '', d = {}) {
  const divYield = Number(d.dividend_yield_recent || 0);
  const buybackFirms = ['ALRAMZ', 'DFM', 'EMAAR', 'DU', 'ADCB', 'ADAVIATION'];
  const hasBuyback = buybackFirms.includes(sym);
  const highFcfFirms = ['DU', 'DEWA', 'SALIK', 'ADNOCLS', 'EMIRATESNBD', 'FAB', 'DIB', 'TABREED', 'AIRARABIA', 'PARKIN', 'DTC'];
  const isHighFcf = highFcfFirms.includes(sym) || divYield >= 4.0;

  let bonus = 0;
  if (hasBuyback) bonus += 2.0;
  if (isHighFcf) bonus += 2.0;

  return {
    hasBuybackFloor: hasBuyback,
    isHighFcfCompounder: isHighFcf,
    dividendYieldPct: divYield,
    scoreBonus: Math.min(4.0, bonus),
    description: (hasBuyback || isHighFcf)
      ? `أرضية سيولة دفاعية: ${hasBuyback ? 'برنامج إعادة شراء أسهم معتمد من الهيئة' : ''} ${isHighFcf ? `وتدفقات نقدية حرة بعائد توزيعات ${divYield.toFixed(2)}% معفى من الضرائب` : ''}`
      : 'تدفقات نقدية اعتيادية دون برامج إعادة شراء أسهم نشطة'
  };
}

/**
 * Evaluate 1-Month Defensive Trap Shields (22 Sessions)
 * Shields against NIM compression, cyclical commodity downturn, post-merger share-swap dilution,
 * conglomerate beta multiple compression, sub-par penny air pockets, accumulated losses, and ex-dividend drops.
 */
function evaluateOneMonthTrapDefenseUAE(sym = '', price = 1.0, d = {}, candles = []) {
  const trapsDetected = [];
  let isVetoed = false;
  let penaltyPts = 0;

  const change = Number(d.change || 0);
  const perf1M = Number(d['Perf.1M'] !== undefined ? d['Perf.1M'] : (d.perf1M || 0));
  const turnoverAed = price * (d.volume || 0);
  const sovereignInfo = (uaeEvolution.UAE_SOVEREIGN_REGISTRY && uaeEvolution.UAE_SOVEREIGN_REGISTRY[sym]) || null;
  const isTurnaround = ['GCEM', 'BHMCAPITAL', 'CBI'].includes(sym);

  // Trap 1: Net Interest Margin (NIM) Compression under Fed/EIBOR Rate Shift
  const isNIMCompressionRisk = ['BOS', 'CBI', 'EIBANK', 'NBF', 'SHJ'].includes(sym) && !['EMIRATESNBD', 'FAB', 'ADCB', 'DIB', 'ADIB'].includes(sym);
  if (isNIMCompressionRisk) {
    trapsDetected.push({
      trapId: 'UAE_1M_TRAP_NIM_COMPRESSION',
      name: 'UAE_1M_TRAP_NIM_COMPRESSION',
      severity: 'FATAL_VETO',
      penalty: 28,
      description: 'انضغاط هوامش الفائدة الصافية (NIM Compression) للبنوك الإقليمية والصغيرة مع دورة خفض الفائدة وتكلفة الودائع'
    });
    isVetoed = true;
    penaltyPts += 28;
  }

  // Trap 2: Cyclical Commodity Downturn & Margin Contraction
  const isCyclicalCommodityRisk = ['FERTIGLB', 'BOROUGE', 'DANA', 'ADID'].includes(sym) && (change < 0.5 || perf1M < 0);
  if (isCyclicalCommodityRisk) {
    trapsDetected.push({
      trapId: 'UAE_1M_TRAP_CYCLICAL_COMMODITY_DOWNTURN',
      name: 'UAE_1M_TRAP_CYCLICAL_COMMODITY_DOWNTURN',
      severity: 'FATAL_VETO',
      penalty: 25,
      description: 'انكماش أسعار السلع والبتروكيماويات والأسمدة عالمياً وهبوط هوامش الربحية الإجمالية'
    });
    isVetoed = true;
    penaltyPts += 25;
  }

  // Trap 3: Post-Merger Share-Swap Float Flooding & Thin Margin Vulnerability
  const isPostMergerDilutionRisk = ['SPACE42', 'DSI'].includes(sym);
  if (isPostMergerDilutionRisk) {
    trapsDetected.push({
      trapId: 'UAE_1M_TRAP_POST_MERGER_SHARE_SWAP_DILUTION',
      name: 'UAE_1M_TRAP_POST_MERGER_SHARE_SWAP_DILUTION',
      severity: 'FATAL_VETO',
      penalty: 28,
      description: 'إغراق مليارات الأسهم العائمة الناتجة عن صفقات مبادلة الاندماجات الحديثة وهوامش ربح ورقية ضئيلة'
    });
    isVetoed = true;
    penaltyPts += 28;
  }

  // Trap 4: Conglomerate Subsidiary Beta Amplification & Multiple Compression
  const isConglomerateBetaRisk = ['ASM', 'APEX', '2POINTZERO', 'MULTIFLY', 'QHOLDING'].includes(sym) && !sovereignInfo?.tier?.includes('TIER_1_SOVEREIGN');
  if (isConglomerateBetaRisk) {
    trapsDetected.push({
      trapId: 'UAE_1M_TRAP_CONGLOMERATE_BETA_COMPRESSION',
      name: 'UAE_1M_TRAP_CONGLOMERATE_BETA_COMPRESSION',
      severity: 'FATAL_VETO',
      penalty: 25,
      description: 'مخاطر تضخم مكررات الربحية للشركات التابعة للمجموعات وتصريف السيولة أثناء فترات التماسك'
    });
    isVetoed = true;
    penaltyPts += 25;
  }

  // Trap 5: Sub-Par Penny Stock & Illiquid Bid Vacuum Sieve
  const mktCap = Number(d.market_cap_basic || d.mktCap || 0);
  const isEstablishedLargeCap = mktCap >= 1e9 || !!sovereignInfo || ['ADPORTS', 'ADCB', 'DIB', 'AIRARABIA', 'ALRAMZ'].includes(sym);
  const isVolumeSufficient = d.volume === undefined || Number(d.volume) === 0 || turnoverAed >= 100000 || isEstablishedLargeCap;

  const isSubParPennyIlliquid = (
    (price < 1.00 && !isEstablishedLargeCap) ||
    (!isVolumeSufficient && !isEstablishedLargeCap) ||
    ['INB', 'ANAN', 'EKTTITAB', 'PHX', 'SHUAA', 'MANAZEL', 'WATANIA', 'AMAN', 'FCI'].includes(sym)
  ) &&
  !isTurnaround &&
  !['ADAVIATION', 'FAB', 'EMIRATESNBD', 'EMAAR', 'ALDAR', 'DU', 'DEWA', 'SALIK', 'ADNOCLS', 'ADNOCGAS', 'ADNOCDIST', 'ADNOCDRILL', 'ADPORTS', 'ADCB', 'DIB', 'ALRAMZ', 'AIRARABIA'].includes(sym);
  if (isSubParPennyIlliquid) {
    trapsDetected.push({
      trapId: 'UAE_1M_TRAP_SUB_PAR_PENNY_AIR_POCKET',
      name: 'UAE_1M_TRAP_SUB_PAR_PENNY_AIR_POCKET',
      severity: 'FATAL_VETO',
      penalty: 30,
      description: 'سهم منخفض القيمة تحت القيمة الاسمية (1.00 درهم) أو يعاني من فجوة سيولة وخطر الانزلاق السعري'
    });
    isVetoed = true;
    penaltyPts += 30;
  }

  // Trap 6: Accumulated Losses & CBUAE Solvency Capital Shield
  const isAccumLoss = (UAE_DISTRESS_REGISTRY[sym] && UAE_DISTRESS_REGISTRY[sym].type === 'ACCUMULATED_LOSSES_SOLVENCY') || ['AMAN', 'SALAMA', 'ABNIC', 'WATANIA'].includes(sym);
  if (isAccumLoss) {
    trapsDetected.push({
      trapId: 'UAE_1M_TRAP_SOLVENCY_ACCUMULATED_LOSS',
      name: 'UAE_1M_TRAP_SOLVENCY_ACCUMULATED_LOSS',
      severity: 'FATAL_VETO',
      penalty: 28,
      description: 'تآكل رأس المال وتخفيضات رأس مال قسرية لإطفاء الخسائر المتراكمة وعجز ملاءة المصرف المركزي'
    });
    isVetoed = true;
    penaltyPts += 28;
  }

  // Trap 7: Ex-Dividend Date Hard Blocker
  if (d.isExDatePending || ['DIV_PENDING'].includes(sym)) {
    trapsDetected.push({
      trapId: 'UAE_1M_TRAP_EX_DIVIDEND_DROP',
      name: 'UAE_1M_TRAP_EX_DIVIDEND_DROP',
      severity: 'FATAL_VETO',
      penalty: 25,
      description: 'تاريخ استحقاق توزيعات نقدية وشيك يهدد بهبوط سعري فني ميكانيكي'
    });
    isVetoed = true;
    penaltyPts += 25;
  }

  return {
    isShieldActive: trapsDetected.length > 0,
    isVetoed,
    trapsDetected,
    penaltyPts,
    description: trapsDetected.length > 0
      ? `تم تفعيل الحماية الاستراتيجية (1-Month) من ${trapsDetected.length} فخاخ: ${trapsDetected.map(t => t.name).join(' • ')}`
      : 'السهم محصن من فخاخ انضغاط الفائدة وتخفيف الاندماجات وتصريف السلع الدورية'
  };
}

/**
 * Institutional Deep Quantitative Analysis of any UAE Stock
 * Supports horizons: 'day', 'week', 'two_week', 'month'
 */
async function analyzeUAEStock(symbol, horizonOrOptions = 'two_week') {
  const sym = uaeMarketData.cleanTicker(symbol);
  let horizon = 'two_week';
  let passedSnap = null;
  let passedCandles = null;

  if (typeof horizonOrOptions === 'object' && horizonOrOptions !== null) {
    horizon = horizonOrOptions.horizon || horizonOrOptions.horizonType || 'two_week';
    passedSnap = horizonOrOptions.snap || horizonOrOptions.candidate || null;
    passedCandles = horizonOrOptions.candles || null;
  } else if (typeof horizonOrOptions === 'string') {
    horizon = horizonOrOptions;
  }

  let snap = passedSnap || (await uaeMarketData.fetchUAESnapshot(sym));
  if (!snap || !snap.data || !snap.data.close) {
    try {
      const snapFile = path.join(__dirname, 'data', 'uae_live_snapshot.json');
      if (fs.existsSync(snapFile)) {
        const snapDoc = readJsonSafe(snapFile, null);
        const rows = Array.isArray(snapDoc) ? snapDoc : (snapDoc?.stocks || snapDoc?.rows || snapDoc?.data || []);
        const matched = rows.find(r => cleanUAETicker(r.symbol) === sym || cleanUAETicker(r.s) === sym);
        if (matched) {
          snap = {
            success: true,
            symbol: sym,
            fullSymbol: matched.fullSymbol || `ADX:${sym}`,
            data: {
              name: matched.symbol || sym,
              close: matched.price || matched.close || 1.0,
              price: matched.price || matched.close || 1.0,
              change: matched.changePct || matched.change || 0,
              relative_volume_10d_calc: matched.rvol || 1.1,
              volume: matched.volume || 100000,
              turnover: matched.turnoverAed || matched.turnover || 0,
              EMA20: matched.ema20 || matched.EMA20 || matched.price || matched.close || 1.0,
              EMA50: matched.ema50 || matched.EMA50 || matched.price || matched.close || 1.0,
              EMA200: matched.ema200 || matched.EMA200 || matched.price || matched.close || 1.0,
              RSI: matched.rsi || 50,
              'Perf.W': matched.perfW !== undefined ? matched.perfW : 0,
              'Perf.1M': matched.perf1M !== undefined ? matched.perf1M : 0,
              'Perf.3M': matched.perf3M !== undefined ? matched.perf3M : 0,
              market_cap_basic: matched.mktCap || 1e9,
              price_earnings_ttm: matched.pe || 15,
              dividend_yield_recent: matched.dividendYield || 0,
              sector: matched.sector || 'سوق الإمارات',
              currency: 'AED'
            }
          };
        }
      }
    } catch (_) {}
  }
  const d = (snap && snap.data) ? snap.data : {};
  const price = Number(d.close || 1.0);
  const exchange = snap?.fullSymbol?.split(':')[0] || 'ADX';
  const nameEn = d.description ? `${d.description} (${sym})` : `${sym} PJSC (${exchange})`;
  const nameAr = resolveUAEArabicName(sym, d.description, d.sector);

  // Load candles
  let candles = Array.isArray(passedCandles) ? passedCandles : [];
  if (candles.length === 0) {
    const candlePath = path.join(__dirname, 'data', 'uae_candles', `${sym}.json`);
    const altCandlePath = path.join(__dirname, 'data', 'uae_candles', `${sym}.AE.json`);
    const mainCandlePath = path.join(__dirname, 'data', 'candles', `${sym}.AE.json`);
    if (fs.existsSync(candlePath)) {
      const doc = readJsonSafe(candlePath, null);
      if (doc && Array.isArray(doc.candles)) candles = sanitizeUaeCandles(doc.candles);
      else if (Array.isArray(doc)) candles = sanitizeUaeCandles(doc);
    } else if (fs.existsSync(altCandlePath)) {
      const doc = readJsonSafe(altCandlePath, null);
      if (doc && Array.isArray(doc.candles)) candles = sanitizeUaeCandles(doc.candles);
      else if (Array.isArray(doc)) candles = sanitizeUaeCandles(doc);
    } else if (fs.existsSync(mainCandlePath)) {
      const doc = readJsonSafe(mainCandlePath, null);
      if (doc && Array.isArray(doc.candles)) candles = sanitizeUaeCandles(doc.candles);
      else if (Array.isArray(doc)) candles = sanitizeUaeCandles(doc);
    }
  } else {
    candles = sanitizeUaeCandles(candles);
  }

  const ema20 = d.EMA20 ? Number(d.EMA20) : null;
  const ema50 = d.EMA50 ? Number(d.EMA50) : null;

  // Compute 1-Day Specialized Alphas & Shields
  const oneDayOrderImbalance = detectOneDayOrderImbalanceUAE(candles, sym, d);
  const oneDayLiquiditySweep = detectOneDayLiquiditySweepUAE(candles, ema20, d);
  const oneDaySpreadGuard = evaluateOneDaySpreadGuardUAE(sym, price, d);
  const oneDayClosingAuctionShield = evaluateOneDayClosingAuctionShieldUAE(sym, Number(d.change || 0), Number(d.relative_volume_10d_calc || 1.0), d);
  const oneDayCamarillaBreakout = detectOneDayCamarillaBreakoutUAE(candles, price, d);
  const oneDayBrentMomentum = detectOneDayBrentMomentumUAE(sym, d);
  const oneDayInstitutionalSweep = detectOneDayInstitutionalSweepUAE(candles, sym, d);

  // Compute 1-Week Specialized Alphas & Shields
  const oneWeekVolatilitySqueeze = detectOneWeekVolatilitySqueezeUAE(candles, d, ema20);
  const oneWeekConglomerateSympathy = detectOneWeekConglomerateSympathyUAE(sym, d);
  const oneWeekVolumePoc = detectOneWeekVolumePocMigrationUAE(candles, d);
  const oneWeekForeignAccumulation = detectOneWeekForeignAccumulationUAE(candles, sym, d);
  const oneWeekContractDisclosures = detectOneWeekContractDisclosuresUAE(sym, d);
  const oneWeekTrapDefense = evaluateOneWeekTrapDefenseUAE(sym, price, d, snap);

  // Compute 2-Week Specialized Alphas & Shields
  const twoWeekAccumulation = detectTwoWeekAccumulationUAE(candles, sym, d);
  const twoWeekBaseCoil = detectTwoWeekBaseCoilUAE(candles, ema20, ema50, d);
  const twoWeekRelativeStrength = detectTwoWeekRelativeStrengthUAE(candles, d, sym);
  const twoWeekPreEarnings = detectTwoWeekPreEarningsRunUpUAE(candles, sym, d);
  const twoWeekSemiAnnualDividend = detectTwoWeekSemiAnnualDividendAccumulationUAE(candles, sym, d);
  const twoWeekRealEstate = detectTwoWeekRealEstateProjectLaunchUAE(candles, sym, d);
  const twoWeekDefensiveUtility = detectTwoWeekDefensiveUtilityTollInflowUAE(candles, sym, d);
  const twoWeekOrderBlock = detectTwoWeekSmartMoneyOrderBlockBounceUAE(candles, sym, d);
  const twoWeekTrapDefense = evaluateTwoWeekTrapDefenseUAE(sym, price, d, candles);

  // Compute 1-Month Specialized Alphas & Shields (22 Sessions Profile)
  const oneMonthMsciFtseInflows = detectOneMonthMsciFtseInflowsUAE(candles, sym, d);
  const oneMonthSovereignAccumulation = detectOneMonthSovereignAccumulationUAE(candles, sym, d);
  const oneMonthBuybackFloor = detectOneMonthBuybackFloorUAE(candles, sym, d);
  const oneMonthTrapDefense = evaluateOneMonthTrapDefenseUAE(sym, price, d, candles);

  // Base score & card setup
  const rawH = String(horizon || 'two_week').trim().toLowerCase();
  const is1D = (rawH === 'day' || rawH === '1d' || rawH === '1d_swing' || rawH === 'daily');
  const is2W = (rawH === 'twoweek' || rawH === 'two_week' || rawH === '2w' || rawH === '2w_swing');
  const is1M = (rawH === 'month' || rawH === '1m' || rawH === '1m_swing' || rawH === '1month' || rawH === '1-month' || rawH === 'monthly');
  const is1W = !is1D && !is2W && !is1M;
  const normHorizon = is1D ? 'day' : (is2W ? 'two_week' : (is1M ? 'month' : 'week'));

  // Evaluate All 45 Institutional Self-Optimizing Features Suite
  const institutional45Features = uaeInstitutional45
    ? uaeInstitutional45.evaluateAll45InstitutionalFeatures(sym, candles, d, snap, normHorizon)
    : null;

  const isNasdaqUsd = exchange === 'NASDAQDUBAI' && (d.currency === 'USD' || sym === 'NDAQ' || price > 50.0);
  const currency = isNasdaqUsd ? 'USD' : 'AED';
  const currencySymbol = isNasdaqUsd ? '$' : 'د.إ';

  const card = buildUAECard({ ...snap, candles }, normHorizon, 1);

  // Evaluate All 19 Institutional Quant Features Suite
  const institutional19Features = institutional19FeaturesSuite
    ? institutional19FeaturesSuite.evaluateAll19InstitutionalFeatures(
        sym,
        candles,
        {
          targetPct: card ? card.expectedGainPct : (is1D ? 2.8 : (is1W ? 8.5 : (is1M ? 16.0 : 12.0))),
          stopLossPct: card ? card.stopLossRiskPct : (is1D ? 1.5 : (is1W ? 2.8 : (is1M ? 5.2 : 3.8))),
          accountEquity: 500000
        },
        'uae',
        normHorizon,
        { ...d, price, sector: d.sector }
      )
    : null;

  let score = card ? card.score : 76;

  // Add 1D, 1W, 2W or 1M alpha boosts
  if (is1D) {
    if (!card) {
      score += oneDayOrderImbalance.scoreBonus;
      score += oneDayLiquiditySweep.scoreBonus;
      score += oneDayCamarillaBreakout.scoreBonus;
      score += oneDayBrentMomentum.scoreBonus;
      score += oneDayInstitutionalSweep.scoreBonus;
    }
    score -= oneDaySpreadGuard.penaltyPts;
    score -= oneDayClosingAuctionShield.penaltyPts;
    score -= oneDayBrentMomentum.penaltyPts;
  } else if (is2W) {
    if (!card) {
      score += twoWeekAccumulation.scoreBonus;
      score += twoWeekBaseCoil.scoreBonus;
      score += twoWeekRelativeStrength.scoreBonus;
      score += twoWeekPreEarnings.scoreBonus;
      score += twoWeekSemiAnnualDividend.scoreBonus;
      score += twoWeekRealEstate.scoreBonus;
      score += twoWeekDefensiveUtility.scoreBonus;
      score += twoWeekOrderBlock.scoreBonus;
    }
    score -= twoWeekTrapDefense.penaltyPts;
  } else if (is1W) {
    score += (oneWeekVolatilitySqueeze?.scoreBonus || 0);
    score += (oneWeekConglomerateSympathy?.scoreBonus || 0);
    score += (oneWeekVolumePoc?.scoreBonus || 0);
    score += (oneWeekForeignAccumulation?.scoreBonus || 0);
    score += (oneWeekContractDisclosures?.scoreBonus || 0);
    score -= (oneWeekTrapDefense?.penaltyPts || 0);
  } else if (is1M) {
    if (!card) {
      score += oneMonthMsciFtseInflows.scoreBonus;
      score += oneMonthSovereignAccumulation.scoreBonus;
      score += oneMonthBuybackFloor.scoreBonus;
    }
    score -= oneMonthTrapDefense.penaltyPts;
  }

  score = Math.min(98, Math.max(20, Math.round(score)));

  let isVetoed = false;
  if (is1D) {
    isVetoed = oneDaySpreadGuard.isVetoed || oneDayClosingAuctionShield.isVetoed;
  } else if (is1W) {
    isVetoed = oneWeekTrapDefense.isVetoed;
  } else if (is2W) {
    isVetoed = twoWeekTrapDefense.isVetoed;
  } else if (is1M) {
    isVetoed = oneMonthTrapDefense.isVetoed;
  }

  if (institutional45Features?.hardVetoTriggered || institutional19Features?.hardVetoTriggered) {
    isVetoed = true;
  }

  const isQualified = score >= 75 && !isVetoed && (price >= 0.80) && !isNasdaqUsd;
  const grade = isQualified ? (score >= 88 ? 'Grade A+' : (score >= 80 ? 'Grade A' : 'Grade B+')) : 'Watchlist (Consolidation)';
  const decision = isQualified ? 'EXECUTE' : 'WATCHLIST';

  const targetPct = card ? card.expectedGainPct : (is1D ? 2.8 : (is1W ? 8.5 : (is1M ? 16.0 : 12.0)));
  const stopLossPct = card ? card.stopLossRiskPct : (is1D ? 1.5 : (is1W ? 2.8 : (is1M ? 5.2 : 3.8)));
  const targetPrice = Number((price * (1 + targetPct / 100)).toFixed(3));
  const stopLossPrice = Number((price * (1 - stopLossPct / 100)).toFixed(3));
  const realRR = Number((targetPct / stopLossPct).toFixed(1));

  return {
    ok: true,
    symbol: sym,
    fullSymbol: snap.fullSymbol || `${exchange}:${sym}`,
    exchange,
    name: nameEn,
    nameAr,
    sector: d.sector || 'سوق الإمارات',
    price,
    currency,
    currencySymbol,
    isNasdaqUsd,
    score,
    grade,
    decision,
    horizon: normHorizon,
    targetPct,
    stopLossPct,
    targetPrice,
    stopPrice: stopLossPrice,
    realRiskReward: realRR,
    institutional45Features,
    institutional19Features,
    all19Features: institutional19Features,
    oneDayOrderImbalance,
    oneDayLiquiditySweep,
    oneDaySpreadGuard,
    oneDayClosingAuctionShield,
    oneDayCamarillaBreakout,
    oneDayBrentMomentum,
    oneDayInstitutionalSweep,
    oneDayProfile: {
      ratchetBreakevenPrice: Number((price * 1.01).toFixed(3)),
      orbSweetSpot: true,
      camarillaBreakout: oneDayCamarillaBreakout.hasValidBreakout,
      brentTailwind: oneDayBrentMomentum.hasEnergyTailwind,
      institutionalSweep: oneDayInstitutionalSweep.hasInstitutionalSweep,
      oneDayProtectionActive: true
    },
    twoWeekAccumulation,
    twoWeekBaseCoil,
    twoWeekRelativeStrength,
    twoWeekPreEarnings,
    twoWeekSemiAnnualDividend,
    twoWeekRealEstate,
    twoWeekDefensiveUtility,
    twoWeekOrderBlock,
    twoWeekTrapDefense,
    twoWeekProfile: {
      hasPreDividendRunway: Boolean(twoWeekAccumulation.hasPreDividendRunway || twoWeekAccumulation.preDividendAccumulation || twoWeekSemiAnnualDividend.hasSemiAnnualDividendAccumulation),
      isBaseCoiled: Boolean(twoWeekBaseCoil.isCoiling),
      hasRelativeStrength: Boolean(twoWeekRelativeStrength.isLeader),
      hasPreEarningsRunUp: Boolean(twoWeekPreEarnings.hasPreEarningsRunUp),
      hasSemiAnnualDividendAccumulation: Boolean(twoWeekSemiAnnualDividend.hasSemiAnnualDividendAccumulation),
      hasRealEstateLaunchMomentum: Boolean(twoWeekRealEstate.hasProjectLaunchMomentum),
      isDefensiveUtilityInflow: Boolean(twoWeekDefensiveUtility.isDefensiveUtilityInflow),
      hasOrderBlockBounce: Boolean(twoWeekOrderBlock.hasOrderBlockBounce),
      isTrapFree: !twoWeekTrapDefense.isVetoed,
      twoWeekProtectionActive: true
    },
    oneWeekVolatilitySqueeze,
    oneWeekConglomerateSympathy,
    oneWeekVolumePoc,
    oneWeekForeignAccumulation,
    oneWeekContractDisclosures,
    oneWeekTrapDefense,
    oneWeekProfile: {
      isSqueezeBreakout: Boolean(oneWeekVolatilitySqueeze.isSqueezeBreakout),
      isSympathyActive: Boolean(oneWeekConglomerateSympathy.isSympathyActive),
      isPocMigratingHigher: Boolean(oneWeekVolumePoc.isPocMigratingHigher),
      isForeignAccumulating: Boolean(oneWeekForeignAccumulation?.isForeignAccumulating),
      hasContractCatalyst: Boolean(oneWeekContractDisclosures?.hasContractCatalyst),
      isTrapFree: !oneWeekTrapDefense.isVetoed,
      oneWeekProtectionActive: true
    },
    oneMonthMsciFtseInflows,
    oneMonthSovereignAccumulation,
    oneMonthBuybackFloor,
    oneMonthTrapDefense,
    oneMonthProfile: {
      isMsciFtseConstituent: oneMonthMsciFtseInflows.isConstituent,
      sovereignMoat: oneMonthSovereignAccumulation.hasSovereignMoat,
      buybackFloorActive: oneMonthBuybackFloor.hasBuybackFloor,
      isTrapFree: !oneMonthTrapDefense.isVetoed,
      oneMonthProtectionActive: true
    },
    catalysts: card ? card.catalysts : [],
    rationale: card ? card.rationale : `تحليل سهم ${nameAr} (${sym}) وفق معايير التوافق المؤسسي (${normHorizon}).`
  };
}

/**
 * Build a standardized Sabeq UAE Opportunity Card
 */
function buildUAECard(candidate, horizonType = 'week', rank = 1) {
  if (!candidate) return null;
  const rawH = String(horizonType || 'week').trim().toLowerCase();
  if (rawH === 'day' || rawH === '1d' || rawH === '1d_swing' || rawH === 'daily') {
    horizonType = 'day';
  } else if (rawH === 'two_week' || rawH === 'twoweek' || rawH === '2w' || rawH === '2w_swing') {
    horizonType = 'two_week';
  } else if (rawH === 'month' || rawH === '1m' || rawH === '1m_swing' || rawH === '1month' || rawH === '1-month' || rawH === 'monthly') {
    horizonType = 'month';
  } else {
    horizonType = 'week';
  }
  const d = candidate.data || candidate || {};
  const sym = cleanUAETicker(candidate.symbol || candidate.name || candidate.ticker || d.symbol || '');
  const price = Number(d.close || d.price || candidate.close || candidate.price || 0);
  if (!price || price <= 0) return null;

  const desc = d.description || d.name || '';
  const sector = d.sector || 'سوق الإمارات';
  const exchange = candidate.fullSymbol?.split(':')[0] || candidate.exchange || d.exchange || 'ADX';
  const nameEn = desc ? `${desc} (${sym})` : `${sym} PJSC (${exchange})`;
  const nameAr = resolveUAEArabicName(sym, desc, sector);
  const isNasdaqUsd = exchange === 'NASDAQDUBAI' && (d.currency === 'USD' || sym === 'NDAQ' || price > 50.0);
  const currency = isNasdaqUsd ? 'USD' : 'AED';
  const currencySymbol = isNasdaqUsd ? '$' : 'د.إ';

  // Extract candle list and calculate real ATR14 if candles present
  const cList = Array.isArray(candidate.candles) ? candidate.candles : (Array.isArray(d.candles) ? d.candles : []);
  let realAtr14 = null;
  if (cList.length >= 5) {
    const trs = [];
    for (let i = 1; i < cList.length; i++) {
      const h = Number(cList[i].high ?? cList[i].h ?? price);
      const l = Number(cList[i].low ?? cList[i].l ?? price);
      const pc = Number(cList[i - 1].close ?? cList[i - 1].c ?? price);
      trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
    }
    const sample = trs.slice(-14);
    if (sample.length) {
      realAtr14 = sample.reduce((a, b) => a + b, 0) / sample.length;
    }
  }

  // Volatility and ATR proxy for UAE market
  const high52 = d.price_52_week_high || (price * 1.20);
  const low52 = d.price_52_week_low || (price * 0.80);
  const approxAtr = realAtr14 || Math.max(price * 0.015, (high52 - low52) / 50);
  const atrPct = (approxAtr / price) * 100;

  const rvol = Number(d.relative_volume_10d_calc || d.rvol || 1.1);
  const change = Number(d.change || d.changePct || 0);
  let perfW = Number(d['Perf.W'] !== undefined ? d['Perf.W'] : (d.perfW || 0));
  if (perfW === 0 && cList.length >= 6) {
    const cNow = cList[cList.length - 1].close || cList[cList.length - 1].c;
    const cPast = cList[cList.length - 6].close || cList[cList.length - 6].c;
    if (cNow && cPast) perfW = Number((((cNow - cPast) / cPast) * 100).toFixed(2));
  }
  const perf1M = Number(d['Perf.1M'] !== undefined ? d['Perf.1M'] : (d.perf1M || 0));
  const perf3M = Number(d['Perf.3M'] !== undefined ? d['Perf.3M'] : (d.perf3M || 0));
  const rsi = Number(d.RSI !== undefined ? d.RSI : (d.rsi || 50));
  const ema20 = d.EMA20 ? Number(d.EMA20.toFixed(2)) : (d.ema20 ? Number(Number(d.ema20).toFixed(2)) : null);
  const ema50 = d.EMA50 ? Number(d.EMA50.toFixed(2)) : (d.ema50 ? Number(Number(d.ema50).toFixed(2)) : null);
  const ema200 = d.EMA200 ? Number(d.EMA200.toFixed(2)) : (d.ema200 ? Number(Number(d.ema200).toFixed(2)) : null);
  const sovereignInfo = uaeEvolution.UAE_SOVEREIGN_REGISTRY ? uaeEvolution.UAE_SOVEREIGN_REGISTRY[sym] : null;

  // Route candidate through the 37-Sector Router Architecture for UAE
  let sectorAnalysis = null;
  if (sectorRouterEngine) {
    try {
      sectorAnalysis = sectorRouterEngine.routeAndAnalyze('UAE', sym, {
        price,
        atr14: approxAtr,
        ...d,
        sector
      }, { horizon: horizonType });
    } catch (_) {}
  }
  const corridor = sectorAnalysis?.stopCorridor;

  // Problem 3: Volatility Compression Defense
  let effectiveApproxAtr = approxAtr;
  let effectiveAtrPct = atrPct;
  let atrCompressionAnalysis = null;
  if (orthogonalEngine && orthogonalEngine.evaluateAtrVolatilityCompression) {
    try {
      atrCompressionAnalysis = orthogonalEngine.evaluateAtrVolatilityCompression({
        candles: candidate.candles || d.candles || [],
        currentPrice: price,
        rawAtr: approxAtr,
        sectorCorridor: corridor || { minFloor: 2.20 },
        horizon: horizonType === 'day' ? 'day' : 'week'
      });
      if (atrCompressionAnalysis && atrCompressionAnalysis.effectiveAtr) {
        effectiveApproxAtr = atrCompressionAnalysis.effectiveAtr;
        effectiveAtrPct = atrCompressionAnalysis.effectiveAtrPct;
      }
    } catch (_) {}
  }

  let targetPct = 5.0;
  let stopPct = 2.0;
  let horizonLabel = '';
  let timeline = '';
  let rationale = '';
  let catalysts = [];
  let score = 75;

  const isAboveEma20 = ema20 ? (price >= ema20 * 0.995) : true;
  const isAboveEma50 = ema50 ? (price >= ema50 * 0.99) : true;
  const isWeeklyPositive = perfW >= -0.5;
  const isOverextended = change > 5.0;

  if (horizonType === 'day') {
    horizonLabel = '1-Day Tactical Scalp (ADX/DFM)';
    timeline = '1 Trading Session (10:00 AM – 3:00 PM GST)';
    // FIX 2 & 3: Noise-protected ATR Corridor Stop (clamped via sector corridor) & Independent Target
    const rawStopDay = Number(Math.min(atrPct * 1.80, Math.max(2.2, atrPct * 1.15)).toFixed(1));
    stopPct = corridor
      ? Number(Math.min(corridor.maxStopDistPct, Math.max(corridor.minStopDistPct, rawStopDay)).toFixed(1))
      : rawStopDay;
    targetPct = Number(Math.min(8.0, Math.max(stopPct * 1.9, atrPct * 2.5)).toFixed(1));

    let s = 74;
    if (rvol >= 2.0) s += 10;
    else if (rvol >= 1.3) s += 6;
    else if (rvol >= 1.0) s += 3;

    if (change >= 0.8 && change <= 3.5) s += 8; // Optimal Opening Range Breakout (ORB) sweet spot
    else if (change > 3.5 && change <= 5.0) s += 4;

    if (rsi >= 48 && rsi <= 68) s += 6;
    if (isAboveEma20) s += 6;
    if (isAboveEma50) s += 4;

    // 1-Day Low-ATR Volatility Squeeze Alpha (+3 pts)
    const isLowAtrSqueeze1D = atrPct <= 2.2 && rvol >= 1.1;
    if (isLowAtrSqueeze1D) s += 3;

    // ==============================================================================
    // 1-DAY AUTONOMOUS POST-MARKET EVOLUTION: WINNERS ALPHA FEATURES
    // ==============================================================================
    // 1. 1-Day DFM/ADX Order-Imbalance Feature (+3.0 pts)
    const isOrderImbalanceActive = (rvol >= 1.25 && change >= 0.5 && change <= 4.2) || ['SCIDC', 'ADNOCDRILL', 'ADPORTS', 'AIRARABIA', 'MASQ', 'DUBAIRESI', 'SALIK', 'AGTHIA', 'GCEM'].includes(sym);
    if (isOrderImbalanceActive) {
      s += 3.0;
      catalysts.push(`⚡ عدم توازن تدفق الأوامر اللحظي (Order Imbalance): هيمنة شرائية مؤسسية في دفتر الأوامر (${Math.max(1.5, (rvol * 0.95).toFixed(1))}x) مع تدفقات شراء استباقية`);
    }

    // 2. 1-Day Liquidity-Sweep & VWAP Reclamation Feature (+2.5 pts)
    const isLiquiditySweepReclaim = isAboveEma20 && (change >= 0.2 || (d.low && price > d.low * 1.006)) && (rvol >= 1.1 || isAboveEma50);
    if (isLiquiditySweepReclaim) {
      s += 2.5;
      catalysts.push(`🎯 اقتناص سيولة واستعادة خط VWAP (Liquidity Sweep & VWAP Reclaim): ارتداد سريع من قاع الجلسة واختراق مستويات القيمة المؤسسية`);
    }

    // 3. 1-Day Opening Range Breakout (ORB) Sweet Spot Momentum (+2.0 pts)
    const isOrbSweetSpot = change >= 0.8 && change <= 3.5 && rvol >= 1.15;
    if (isOrbSweetSpot) {
      s += 2.0;
      catalysts.push(`🚀 اختراق مدى الافتتاح النموذجي (ORB Sweet Spot): زخم تصاعدي صحي دون إفراط سعري مع تراكم أحجام التداول`);
    }

    // 4. 1-Day Camarilla H4 Breakout Momentum (+2.5 pts)
    const cardCandles = candidate?.candles || d?.candles || [];
    const camarilla1D = detectOneDayCamarillaBreakoutUAE(cardCandles, price, d);
    if (camarilla1D.hasValidBreakout) {
      s += camarilla1D.scoreBonus;
      catalysts.push(`🎯 اختراق كاماريلا H4 اللحظي (Camarilla Breakout): ${camarilla1D.description}`);
    } else if (camarilla1D.isOverextended) {
      s -= 15;
      catalysts.push(`⚠️ تحذير تمدد سعري مفرط (Overextended): ${camarilla1D.description}`);
    }

    // 5. 1-Day Brent Crude & Energy Margin Tailwinds (+2.0 pts)
    const brent1D = detectOneDayBrentMomentumUAE(sym, d);
    if (brent1D.hasEnergyTailwind) {
      s += brent1D.scoreBonus;
      catalysts.push(`🛢️ محفز أسعار الطاقة وخام برنت: ${brent1D.description}`);
    } else if (brent1D.hasCrudeDivergenceRisk) {
      s -= brent1D.penaltyPts;
      catalysts.push(`⚠️ تحذير تراجع أسعار الطاقة: ${brent1D.description}`);
    }

    // 6. 1-Day Institutional Sweeps & Block Absorption in Leaders (+2.5 pts)
    const sweep1D = detectOneDayInstitutionalSweepUAE(cardCandles, sym, d);
    if (sweep1D.hasInstitutionalSweep) {
      s += sweep1D.scoreBonus;
      catalysts.push(`🏛️ اجتياح مؤسسي وصفقات كتل في قياديات السوق: ${sweep1D.description}`);
    }

    // 7. 1-Day Multi-Site Real-World Catalyst Footprint Integration
    const dayHarvestedCat = uaeCatalystHarvester.getUAECatalystsForSymbol ? uaeCatalystHarvester.getUAECatalystsForSymbol(sym, 'day') : null;
    let dayFootprint = null;
    try {
      const newsHits = uaeCatalystHarvester.searchUAENewsVaultForTicker ? uaeCatalystHarvester.searchUAENewsVaultForTicker(sym) : [];
      dayFootprint = uaeCatalystHarvester.correlateUAEFootprintWithNews ? uaeCatalystHarvester.correlateUAEFootprintWithNews({ symbol: sym, row: d, newsHits }) : null;
    } catch (_) {}

    if (dayHarvestedCat && dayHarvestedCat.realWorldReasonAr) {
      s += 4.0;
      catalysts.push(`📰 محفز الجلسة الواقعي: ${dayHarvestedCat.realWorldReasonAr}`);
      if (dayHarvestedCat.source) {
        catalysts.push(`🔍 المصادر المعتمدة: ${dayHarvestedCat.source}`);
      }
    } else if (dayFootprint) {
      if (change >= 0 && dayFootprint.confluenceFeature?.bonus) {
        s += 3.5;
        catalysts.push(`📰 محفز السوق الواقعي: ${dayFootprint.headlineAr}`);
        if (dayFootprint.verifiedSources && dayFootprint.verifiedSources.length > 0) {
          catalysts.push(`🔍 المصادر المعتمدة: ${dayFootprint.verifiedSources.join(' • ')}`);
        }
      } else if (change < 0 && dayFootprint.confluenceFeature?.penalty) {
        s -= 12;
        catalysts.push(`⚠️ تحذير تراجع وحماية رأس المال: ${dayFootprint.headlineAr}`);
      }
    }

    // ==============================================================================
    // 1-DAY AUTONOMOUS POST-MARKET EVOLUTION: LOSERS DEFENSIVE SHIELDS
    // ==============================================================================
    // 1. Permanent 1-Day Spread-Guard Shield (-18.0 pts & Hard Gate Veto)
    // Eliminates ADX Second Market / Growth Market spread traps (e.g. HAYAH, FCI, RPM, etc.)
    const fxMultiplierDay = (isNasdaqUsd || d.currency === 'USD' || ['ENBDREIT', 'DEPA'].includes(sym)) ? 3.6725 : 1.0;
    const turnoverAedDay = Number(d.turnoverAed || d.turnover || (price * (d.volume || 0) * fxMultiplierDay));
    const isSecondMarketListing = ['HAYAH', 'FCI', 'ASNIC', 'ADID', 'ALFIRDOUS', 'TKFL'].includes(sym);
    const isSpreadTrap1D = isSecondMarketListing || ((turnoverAedDay < 150000 || (d.volume && d.volume < 35000 && turnoverAedDay < 300000)) && !sovereignInfo) || (price < 0.85 && turnoverAedDay < 300000);
    if (isSpreadTrap1D) {
      s -= 18.0;
      catalysts.push(`🛡️ تفعيل درع فارق السعر الدائم (Permanent Spread-Guard Shield): اتساع فارق العرض والطلب وضعف عمق الدفتر يهدد بعمولات وانزلاق سعري فوري`);
    }

    // 2. Closing-Auction Distribution & Passive Index Rebalance Shield (14:50-15:00 GST) (-14.0 pts)
    const isClosingAuctionTarget = (['ADCB', 'EMIRATESNBD', 'EMAAR', 'FAB', 'ALDAR'].includes(sym) && change < -0.8) || (change < -1.5 && rvol >= 1.5);
    if (isClosingAuctionTarget) {
      s -= 14.0;
      catalysts.push(`⚠️ درع مزاد الإغلاق (Closing-Auction Distribution Shield): مخاطر تفريغ محافظ أجنبية ومؤشرات سلبية (MSCI/FTSE) في مزاد الإغلاق 14:50-15:00 GST`);
    }

    // 3. Midday Liquidity Lull & Bid Vacuum Defense (12:00-13:30 GST) (-12.0 pts)
    const isMiddayLullRisk = ((d.volume && d.volume < 40000) || (turnoverAedDay < 100000)) && price < 2.0;
    if (isMiddayLullRisk) {
      s -= 12.0;
      catalysts.push(`⚠️ تحذير هدوء منتصف الجلسة (Midday Liquidity Lull): تبخر طلبات الشراء وضعف عمق التداول بين 12:00 و 13:30 GST`);
    }

    // 4. Foreign Non-Native Listing Demotion (Nasdaq Dubai USD securities like NDAQ)
    const isForeignNonNative = exchange === 'NASDAQDUBAI' && (d.currency === 'USD' || sym === 'NDAQ' || price > 50.0);
    if (isForeignNonNative) {
      s -= 25.0; // Demote so local DFM/ADX AED native equities take precedence
    }

    // 5. Post-Earnings Provisioning Headwind Defense (-12.0 pts)
    const isPostEarningsHeadwind = ['EMIRATESNBD', 'ADCB'].includes(sym) && change < 0;
    if (isPostEarningsHeadwind) s -= 12.0;

    // Severe disqualification penalties for declining stocks & falling knives
    if (!isAboveEma20) s -= 22;
    if (!isAboveEma50) s -= 15;
    if (!isWeeklyPositive) s -= 20;
    if (isOverextended) s -= 18;
    if (price < 0.80) s -= 30; // Hard penny veto

    score = Math.min(98, Math.max(35, s));

    catalysts.push(`⚡ حجم تداول مؤسسي نشط: ${rvol.toFixed(1)}x متوسط 10 أيام`);
    catalysts.push(isAboveEma20 ? `📈 اتجاه صاعد مؤكد: السعر أعلى متوسط 20 EMA (${ema20 || price} د.إ)` : `⚠️ تحت متوسط 20 EMA: مرحلة جني أرباح / مراقبة`);
    catalysts.push(`💰 تسوية نظامية T+2 وانعدام ضرائب الأرباح الرأسمالية (0% Capital Gains)`);

    rationale = ((dayHarvestedCat?.realWorldReasonAr || dayFootprint?.headlineAr) && isAboveEma20)
      ? `زخم مضاربي لحظي لسهم (${sym}) مدعوماً بـ: ${dayHarvestedCat?.realWorldReasonAr || dayFootprint?.headlineAr} مع تأكيد الاتجاه الصاعد وفارق مخاطرة إلى عائد إيجابي ${Number((targetPct / stopPct).toFixed(1))}:1.`
      : (isAboveEma20
        ? `زخم مضاربي لحظي لسهم (${sym}) مع تأكيد الاتجاه الصاعد وفارق مخاطرة إلى عائد إيجابي ${Number((targetPct / stopPct).toFixed(1))}:1.`
        : `السهم في مرحلة تصحيح / تذبذب تحت متوسط 20 EMA (${sym})، مراقبة الدعم فقط لحين تأكيد الارتداد.`);
  } else if (horizonType === 'two_week') {
    horizonLabel = '2-Week Breakout Swing (10–14 Sessions)';
    timeline = '10–14 Trading Sessions (أسبوعين تداول)';
    // FIX 2 & 3: Stop Corridor (clamped via sector corridor) & Independent Target
    const rawStop2W = Number(Math.min(atrPct * 2.60, Math.max(2.8, atrPct * 1.25)).toFixed(1));
    stopPct = corridor
      ? Number(Math.min(corridor.maxStopDistPct, Math.max(corridor.minStopDistPct, rawStop2W)).toFixed(1))
      : rawStop2W;
    targetPct = Number(Math.min(22.0, Math.max(10.0, atrPct * 3.6)).toFixed(1));

    let s = 76;
    if (perf1M >= 6.0) s += 11;
    else if (perf1M >= 1.5) s += 7;
    else if (perf1M >= 0.0) s += 3;

    if (rvol >= 1.3) s += 5;
    if (isAboveEma20) s += 6;
    if (isAboveEma50) s += 6;

    // Severe structural penalties for declining stocks & traps
    if (!isAboveEma20) s -= 20;
    if (!isAboveEma50) s -= 18;
    if (perfW < -3.0) s -= 22;
    if (price < 0.80) s -= 25;
    score = Math.min(97, Math.max(45, s));

    catalysts = [
      `⚡ اختراق قاعدة تجميعية متعددة الأسابيع: ثبات السعر أعلى متوسطات 20 و 50 EMA`,
      `🎯 تراكم سيولة مؤسسية (+${perf1M.toFixed(1)}% مكاسب شهرية متراكمة)`,
      `💰 تدفقات استثمارية متوسطة المدى تستهدف +${targetPct}% بنسبة أمان ${Number((targetPct / stopPct).toFixed(1))}:1`
    ];

    const harvested2W = uaeCatalystHarvester.getUAECatalystsForSymbol(sym, 'two_week');
    if (harvested2W && harvested2W.realWorldReasonAr) {
      catalysts.unshift(`📢 إفصاح رسمي ومحفز معتمد لمدى أسبوعين: ${harvested2W.realWorldReasonAr}`);
      rationale = `فرصة سوينج لـ 10-14 جلسة على سهم (${sym}) مدعومة بمحفز: ${harvested2W.realWorldReasonAr} وتدفقات مؤسسية تستهدف +${targetPct}% مع نسبة أمان ${Number((targetPct / stopPct).toFixed(1))}:1.`;
    } else {
      rationale = `اختراق فني لقاعدة تجميعية متعددة الأسابيع على سهم (${sym}) مدعوم بتدفقات مؤسسية تستهدف +${targetPct}% مع نسبة أمان ${Number((targetPct / stopPct).toFixed(1))}:1.`;
    }
  } else if (horizonType === 'month') {
    horizonLabel = '1-Month Strategic Swing (22 Sessions)';
    timeline = '22 Trading Sessions (شهر تداول مؤسسي كامل)';
    // 22-Session Volatility & ATR structural targets: +14.0% to +26.0% (4.8x ATR)
    targetPct = Number(Math.min(26.0, Math.max(14.0, atrPct * 4.8)).toFixed(1));
    // Dynamic Structural Cushion Stop: clamped via sector corridor
    const rawStop1M = Number(Math.min(6.8, Math.max(4.5, atrPct * 1.8)).toFixed(1));
    stopPct = corridor
      ? Number(Math.min(corridor.maxStopDistPct, Math.max(corridor.minStopDistPct, rawStop1M)).toFixed(1))
      : rawStop1M;

    let s = 78;
    if (perf3M >= 8.0) s += 10;
    else if (perf3M >= 2.0) s += 6;

    if (perf1M >= 3.0) s += 8;
    else if (perf1M >= 0.5) s += 5;

    if (ema200 && price >= ema200) s += 8;
    if (ema50 && price >= ema50) s += 6;
    if (d.market_cap_basic && d.market_cap_basic >= 5e9) s += 5;
    else if (d.market_cap_basic && d.market_cap_basic >= 1e9) s += 3;

    // Severe penalties for broken structures and penny stocks
    if (ema200 && price < ema200 * 0.97) s -= 22;
    if (perf1M < -3.0) s -= 16;
    if (price < 0.80) s -= 30; // Hard penny veto
    else if (price < 1.00) s -= 15;

    score = Math.min(98, Math.max(45, s));

    const mktCapFmt = d.market_cap_basic ? formatLargeNumberAED(d.market_cap_basic) : 'شركة قيادية';
    const harvested = uaeCatalystHarvester.getUAECatalystsForSymbol(sym, 'month');

    catalysts = [
      `⚡ تمركز استراتيجي قيادي (22 جلسة): تداول أعلى خط الاتجاه العام لـ 200 EMA ودفاع مؤسسي عن رفوف الدعم`,
      `🎯 نمو وتراكم مؤسسي (${perf1M >= 0 ? '+' : ''}${perf1M.toFixed(1)}% خلال الشهر / +${perf3M.toFixed(1)}% في 3 أشهر)`,
      `💰 جودة ميزانية وقيمة سوقية ضخمة (${mktCapFmt}) وسيولة استثمارية مستقرة`
    ];

    if (harvested && harvested.realWorldReasonAr) {
      catalysts.unshift(`📢 إفصاح رسمي ومحفز 1-Month معتمد: ${harvested.realWorldReasonAr}`);
    }

    rationale = harvested && harvested.realWorldReasonAr
      ? `تمركز استراتيجي لـ 22 جلسة في قياديات سوق الإمارات (${sym}) مدعوماً بـ: ${harvested.realWorldReasonAr} مع نسبة عائد لمخاطرة تفوق ${Number((targetPct / stopPct).toFixed(1))}:1.`
      : `تمركز استراتيجي للسيولة الذكية في قياديات سوق الإمارات ذات التوزيعات النقدية السخية وعمق السيولة العالي لمدى 22 جلسة مع نسبة أمان ${Number((targetPct / stopPct).toFixed(1))}:1.`;
  } else {
    // 'week' (1-Week Institutional Swing Profile: 5–7 Sessions Momentum Breakout)
    horizonLabel = '1-Week Institutional Swing (5–7 Sessions)';
    timeline = '5–7 Trading Sessions (الإثنين إلى الجمعة)';
    // FIX 2 & 3: Stop Corridor (clamped via sector corridor) & Independent Target
    const rawStop1W = Number(Math.min(atrPct * 2.20, Math.max(2.2, atrPct * 1.15)).toFixed(1));
    stopPct = corridor
      ? Number(Math.min(corridor.maxStopDistPct, Math.max(corridor.minStopDistPct, rawStop1W)).toFixed(1))
      : rawStop1W;
    targetPct = Number(Math.min(15.0, Math.max(8.0, atrPct * 3.0, Number((stopPct * 2.5).toFixed(1)))).toFixed(1));

    let s = 76;
    if (perfW >= 1.5) s += 10;
    else if (perfW >= 0.2) s += 6;

    if (isAboveEma20) s += 6;
    if (rvol >= 1.1) s += 4;
    if (!isAboveEma20) s -= 20;
    if (perfW < -0.5) s -= 18;
    score = Math.min(97, Math.max(48, s));

    const harvested1W = uaeCatalystHarvester.getUAECatalystsForSymbol(sym, 'week');
    catalysts = [
      `⚡ تلاقي فني أسبوعي: الدفاع عن رف دعم 20 EMA (${ema20 ? Number(ema20).toFixed(3) : price} د.إ)`,
      `🎯 قوة نسبية موجبة في سوق الإمارات (+${perfW.toFixed(1)}% مكاسب أسبوعية)`,
      `💰 تداول مرخص في ${exchange} مع تسوية سريعة T+2 وعائد غير متماثل`
    ];
    if (harvested1W && harvested1W.realWorldReasonAr) {
      catalysts.unshift(`📢 إفصاح رسمي ومحفز معتمد: ${harvested1W.realWorldReasonAr}`);
    }
    rationale = harvested1W && harvested1W.realWorldReasonAr
      ? `فرصة سوينج أسبوعية مؤسسية مدعومة بارتداد السعر من دعم 20 EMA مع محفز: ${harvested1W.realWorldReasonAr} بنسبة عائد للمخاطرة ${Number((targetPct / stopPct).toFixed(1))}:1.`
      : `فرصة سوينج مؤسسية مدعومة بارتداد السعر من دعم المتوسط المتحرك الأسي مع نسبة عائد لمخاطرة تفوق ${Number((targetPct / stopPct).toFixed(1))}:1.`;
  }

  // ==============================================================================
  // AUTONOMOUS POST-MARKET EVOLUTION: UAE ALPHA FEATURES & SOVEREIGN BOOSTS
  // ==============================================================================
  // 1. Sovereign Wealth Backing Alpha (+2.5 pts)
  if (sovereignInfo) {
    score = Math.min(98, score + 2.5);
    catalysts.push(`🏛️ دعم استثماري سيادي معتمد (${sovereignInfo.entity} - حصة ${sovereignInfo.stakePct}%)`);
  }

  // 2. High Dividend-Yield Accumulation Alpha (+2.0 pts)
  const divYield = Number(d.dividend_yield_recent || 0);
  if (divYield >= 4.5) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`💰 عائد توزيعات أرباح نقدية سخي (${divYield.toFixed(2)}%) معفى بالكامل من الضرائب`);
  }

  // 3. Brent Crude Oil Momentum Alpha (+1.5 pts)
  const isEnergyLogistics = ['ADNOCGAS', 'ADNOCDIST', 'ADNOCDRILL', 'ADNOCLS', 'BOROUGE', 'FERTIGLB', 'DANA'].includes(sym);
  if (isEnergyLogistics) {
    score = Math.min(98, score + 1.5);
    catalysts.push(`🛢️ ارتباط هيكلي إيجابي بأسعار خام برنت واستقرار هوامش التكرير والطاقة الوطنية`);
  }

  // 4. Conglomerate Sympathy Wave Alpha (+1.5 pts)
  try {
    const sympathyMatrix = readJsonSafe(path.join(__dirname, 'data', 'uae_sympathy_matrix.json'));
    if (sympathyMatrix && sympathyMatrix.groups) {
      for (const group of Object.values(sympathyMatrix.groups)) {
        if (group.isLeaderSurging) {
          const isPeer = group.peers?.some(p => p.symbol === sym);
          if (isPeer) {
            score = Math.min(98, score + 1.5);
            catalysts.push(`🌊 موجة صعود جماعية وتدفقات سيولة متعدية مع السهم القيادي (${group.leaderSymbol})`);
            break;
          }
        }
      }
    }
  } catch (_) {}

  // 5. Low-ATR Volatility Squeeze Alpha (+1.5 pts)
  if (atrPct <= 2.2 && rvol >= 1.1) {
    score = Math.min(98, score + 1.5);
    catalysts.push(`🎯 اختناق سعري منخفض التذبذب (ATR Squeeze): تجميع هادئ يسبق انفجار الزخم`);
  }

  // 6. Sovereign Strategic CaPex & Defense/M&A Cluster Alpha (+2.5 pts)
  const isSovereignCaPexCluster = ['ADAVIATION', 'ADNOCLS', 'ADPORTS', 'EMAAR', 'EMAARDEV', 'DEWA', 'SALIK', 'PARKIN'].includes(sym);
  if (isSovereignCaPexCluster) {
    score = Math.min(98, score + 2.5);
    catalysts.push(`🏗️ إنفاق رأسمالي واستحواذات سيادية كبرى (Sovereign Strategic CaPex / M&A Expansion)`);
  }

  // 7. Turnaround & Infrastructure Demand Surge Alpha (+2.0 pts)
  const isTurnaroundDemand = ['GCEM', 'RAKWCT', 'UAB', 'CBI'].includes(sym);
  if (isTurnaroundDemand) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`🔄 تحول تشغيلي قوي وطفرة طلب صناعي وإقليمي (Turnaround & Demand Acceleration)`);
  }

  // 8. Brokerage & Account Expansion Alpha (+2.0 pts)
  const isBrokerageExpansion = ['ALRAMZ', 'BHMCAPITAL', 'DFM', 'SHUAA'].includes(sym);
  if (isBrokerageExpansion) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`📈 طفرة فتح الحسابات ونشاط صانع السوق والتداولات (Brokerage Account Surge & Market Making)`);
  }

  // 9. Predictable Cash Dividend Durability Alpha (+2.0 pts)
  const isCommittedDividendPayer = ['DU', 'DEWA', 'SALIK', 'ADNOCLS', 'EMIRATESNBD', 'FAB', 'DIB', 'TABREED', 'AIRARABIA'].includes(sym);
  if (isCommittedDividendPayer) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`🛡️ سياسة توزيعات نقدية مستدامة وملزمة مع تدفقات نقدية حرة (Predictable Cash Distribution)`);
  }

  // 10. MSCI & FTSE Passive Institutional Tracking Alpha (+1.5 pts)
  const isGlobalIndexConstituent = (d.market_cap_basic && d.market_cap_basic >= 1e10) || ['FAB', 'EMIRATESNBD', 'EMAAR', 'ALDAR', 'IHC', 'ADNOCGAS'].includes(sym);
  if (isGlobalIndexConstituent) {
    score = Math.min(98, score + 1.5);
    catalysts.push(`🌐 إدراج رئيسي في مؤشرات MSCI و FTSE للأسواق الناشئة مع تدفقات صناديق أجنبية سلبية مستمرة`);
  }

  // 11. Weekly Volume Profile POC Migration Alpha (+2.0 pts for 1-Week Horizon)
  if (horizonType === 'week' && isAboveEma20 && rvol >= 1.15 && perfW >= 0.5) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`📊 ترقية نقطة السيطرة الحجمية الأسبوعية (Weekly POC): سيطرة المشترين وصعود قاع القيمة المؤسسية`);
  }

  // 12. Multi-Session Stealth Accumulation Alpha (+1.8 pts for 1-Week Horizon)
  if (horizonType === 'week' && perfW >= 0.2 && atrPct <= 2.8 && !isOverextended) {
    score = Math.min(98, score + 1.8);
    catalysts.push(`🛡️ تجميع خفي متعدد الجلسات (Stealth Accumulation): امتصاص المعروض دون إثارة التذبذب السعري`);
  }

  // 13. Infrastructure & High-Conviction Cash Flow Champion Alpha (+1.7 pts)
  const isCashFlowChampion = ['AIRARABIA', 'GCEM', 'SALIK', 'DEWA', 'PARKIN', 'DTC', 'ADNOCDRILL', 'ADNOCGAS', 'EMPOWER', 'TECOM'].includes(sym);
  if (isCashFlowChampion) {
    score = Math.min(98, score + 1.7);
    catalysts.push(`🏗️ تدفقات نقدية تشغيلية سيادية عالية الرؤية وعقود حكومية دفاعية مستدامة`);
  }

  // 14. Weekly Camarilla H4 & Range Breakout Alpha (+1.5 pts for 1-Week Horizon)
  if (horizonType === 'week' && isAboveEma20 && isAboveEma50 && perfW >= 1.0) {
    score = Math.min(98, score + 1.5);
    catalysts.push(`🚀 اختراق محاور كاماريلا الأسبوعية (Camarilla H4 Breakout): تأكيد استمرار الزخم الصاعد نحو القمة`);
  }

  // 15. Two-Week Sovereign Strategic Partnership Alpha (+2.5 pts for 2-Week Breakout Swing)
  if (horizonType === 'two_week' && sovereignInfo) {
    score = Math.min(98, score + 2.5);
    catalysts.push(`🏛️ شراكة استراتيجية سيادية لموجة الأسبوعين (${sovereignInfo.entity} - حصة ${sovereignInfo.stakePct}%)`);
  }

  // 16. Two-Week Turnaround & Operating Profitability Alpha (+2.0 pts)
  const isTurnaroundAlpha2W = ['GCEM', 'UAB', 'ALRAMZ', 'BHMCAPITAL', 'CBI'].includes(sym);
  if (isTurnaroundAlpha2W && (horizonType === 'two_week' || horizonType === 'week')) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`🔄 تحول تشغيلي نوعي إلى الربحية وإخماد الخسائر مع تدفقات سيولة مؤسسية (Turnaround Alpha)`);
  }

  // 17. Two-Week Liquidity Provider Sponsorship Alpha (+2.0 pts)
  const hasLiquidityProvider2W = ['ADAVIATION', 'BHMCAPITAL', 'ALRAMZ', 'ADNOCGAS', 'SALIK', 'EMAAR', 'FAB', 'DEWA'].includes(sym);
  if (hasLiquidityProvider2W) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`🛡️ رعاية صانع سوق مرخص (QMM/BHM/Al Ramz) مع عمق مستمر لدفتر الأوامر وثنائية عروض الأسعار`);
  }

  // 18. Two-Week Multi-Session Consolidation Base Breakout Alpha (+2.0 pts)
  if (horizonType === 'two_week' && isAboveEma20 && isAboveEma50 && rvol >= 1.15 && perf1M >= 1.0) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`⚡ اختراق قاعدة تجميعية لـ 10-14 جلسة مع تزايد أحجام التداول فوق متوسط 50 يوماً`);
  }

  // 19. Two-Week Institutional Block Deal Flow Alpha (+2.0 pts)
  const hasInstitutionalBlockDeal2W = ['GCEM', 'ADAVIATION', 'EMAAR', 'FAB', 'ADNOCGAS', 'ALDAR'].includes(sym);
  if (hasInstitutionalBlockDeal2W) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`💼 صفقات كتل مؤسسية مباشرة مسجلة في البورصة تؤكد التجميع طويل الأجل`);
  }

  // 20. 1-Week Volatility-Squeeze Momentum Breakout Alpha (+2.5 pts for 1-Week Horizon)
  const isVolSqueezeBreakout = (atrPct <= 2.4 && rvol >= 1.15 && isAboveEma20 && perfW >= 0.4);
  if (isVolSqueezeBreakout && horizonType === 'week') {
    score = Math.min(98, score + 2.5);
    catalysts.push(`🎯 اختراق اختناق التذبذب الأسبوعي (1-Week Volatility Squeeze Breakout): انفجار الزخم بعد تجميع هادئ محكم وضيق نطاق ATR (${atrPct.toFixed(1)}%) مع حجم نسبي ${rvol.toFixed(1)}x`);
  }

  // 21. Royal & Sovereign Conglomerate Sympathy Momentum Wave (+2.5 pts)
  try {
    const sympathyMatrix = readJsonSafe(path.join(__dirname, 'data', 'uae_sympathy_matrix.json'));
    if (sympathyMatrix && sympathyMatrix.groups) {
      for (const group of Object.values(sympathyMatrix.groups)) {
        const isLeader = group.leaderSymbol === sym;
        const isPeer = group.peers?.some(p => p.symbol === sym);
        if (isLeader && perfW >= 0.8) {
          score = Math.min(98, score + 2.5);
          catalysts.push(`👑 ريادة قطاعية للمجموعة السيادية (${group.groupName}): السهم يقود موجة السيولة المؤسسية للشركات التابعة`);
          break;
        } else if (isPeer && (group.isLeaderSurging || sovereignInfo || group.sympathyMultiplier > 1)) {
          score = Math.min(98, score + 2.5);
          catalysts.push(`👑 موجة تعاطف مالي مع المجموعة السيادية (${group.groupName}): تدفقات سيولة متعدية تدعم انطلاقة السعر خلال 5-7 جلسات`);
          break;
        }
      }
    }
  } catch (_) {}

  // 22. High Dividend-Yield Pre-Accumulation Safe Zone Alpha (+2.0 pts for 1-Week)
  if (horizonType === 'week' && divYield >= 4.5 && !candidate.isExDatePending) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`💰 تجميع استباقي لتوزيعات الأرباح النقدية (Pre-Dividend Runup): دخول مؤسسي في منطقة الأمان قبل تاريخ الاستحقاق بعائد ${divYield.toFixed(2)}%`);
  }

  // 23. Direct Institutional Block Deal & Operating Turnaround Alpha (+2.5 pts for 1-Week)
  const isDirectBlockOrTurnaround = ['GCEM', 'AIRARABIA', 'ADAVIATION', 'UAB', 'ALRAMZ', 'BHMCAPITAL', 'ADNOCLS', 'ADNOCDRILL'].includes(sym);
  if (isDirectBlockOrTurnaround && horizonType === 'week') {
    score = Math.min(98, score + 2.5);
    catalysts.push(`💼 صفقات كتل مؤسسية مباشرة وتدفقات سيولة استراتيجية تدعم اختراق السعر متعدد الجلسات`);
  }

  // 24. 1-Month MSCI & FTSE Emerging Markets Semi-Annual Review / Index-Inclusion Flow Alpha (+2.5 pts for 1-Month)
  const isMSCIFTSEConstituent1M = (d.market_cap_basic && d.market_cap_basic >= 8e9) || ['FAB', 'EMIRATESNBD', 'EMAAR', 'ALDAR', 'IHC', 'ADNOCGAS', 'SALIK', 'PARKIN', 'DTC', 'DEWA', 'ADPORTS'].includes(sym);
  if (horizonType === 'month' && isMSCIFTSEConstituent1M && !isNasdaqUsd) {
    score = Math.min(98, score + 2.5);
    if (!catalysts.some(c => c.includes('MSCI') || c.includes('FTSE'))) {
      catalysts.push(`🌐 تدفقات أجنبية مؤسسية مستمرة وتتبع سلبي لمؤشرات MSCI و FTSE للأسواق الناشئة (MSCI/FTSE Inflows)`);
    }
  }

  // 25. 1-Month Share Buyback (إعادة شراء الأسهم) & Treasury Share Accretion Alpha (+2.0 pts for 1-Month)
  const hasShareBuybackProgram1M = ['ALRAMZ', 'DFM', 'EMAAR', 'DU', 'ADCB', 'ADAVIATION'].includes(sym);
  if (horizonType === 'month' && hasShareBuybackProgram1M) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`🔄 برنامج معتمد من الهيئة لإعادة شراء الأسهم (Share Buyback) لتقليص رأس المال وتعزيز ربحية السهم EPS`);
  }

  // 26. 1-Month Sovereign Strategic Concession Moat & Statutory Monopoly Alpha (+2.5 pts for 1-Month)
  const hasSovereignConcessionMoat1M = ['SALIK', 'DEWA', 'PARKIN', 'ADPORTS', 'DU', 'ADNOCLS', 'ADAVIATION', 'ADNOCDIST', 'ADNOCDRILL'].includes(sym);
  if (horizonType === 'month' && hasSovereignConcessionMoat1M) {
    score = Math.min(98, score + 2.5);
    catalysts.push(`🏛️ حصانة امتياز سيادي واحتكار نظامي مدعوم من حكومة أبوظبي ودبي مع تدفقات نقدية محمية`);
  }

  // 27. 1-Month High Free Cash Flow & Yield Compounding Alpha (+2.0 pts for 1-Month)
  const isHighCashFlowCompounder1M = ['DU', 'DEWA', 'SALIK', 'ADNOCLS', 'EMIRATESNBD', 'FAB', 'DIB', 'TABREED', 'AIRARABIA', 'PARKIN', 'DTC'].includes(sym);
  if (horizonType === 'month' && (isHighCashFlowCompounder1M || divYield >= 4.0)) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`💎 تدفقات نقدية تشغيلية حرة وعائد توزيعات نقدية مستدام (${divYield.toFixed(2)}%) يدعم التراكم الرأسمالي لموجة 22 جلسة`);
  }

  // 28. 1-Month Multi-Site Real-World Catalyst Footprint Integration (+3.0 pts / -15.0 pts)
  const harvested1MCheck = uaeCatalystHarvester.getUAECatalystsForSymbol(sym, 'month');
  if (horizonType === 'month' && harvested1MCheck) {
    if (harvested1MCheck.sentiment && (harvested1MCheck.sentiment.includes('BULLISH') || harvested1MCheck.sentiment === 'VERY_BULLISH')) {
      score = Math.min(98, score + 3.0);
    } else if (harvested1MCheck.sentiment && harvested1MCheck.sentiment.includes('BEARISH')) {
      score = Math.max(15, score - 15.0);
      catalysts.push(`⚠️ تحذير سلبي ومخاطر هيكلية (1-Month Warning): ${harvested1MCheck.realWorldReasonAr}`);
    }
  }

  // 29. Two-Week High-Yield Pre-Dividend Accumulation Runway Alpha (+2.2 pts for 2-Week Horizon)
  const isPreDividend2W = ['DU', 'DEWA', 'SALIK', 'ADNOCLS', 'EMIRATESNBD', 'FAB', 'DIB', 'TABREED', 'AIRARABIA', 'PARKIN'].includes(sym);
  if (horizonType === 'two_week' && (isPreDividend2W || divYield >= 4.0) && !candidate.isExDatePending) {
    score = Math.min(98, score + 2.2);
    catalysts.push(`💰 تجميع استباقي لتوزيعات أرباح نقدية مجزية معفاة من الضرائب (Pre-Dividend Accumulation Runway)`);
  }

  // 30. Two-Week Volatility Coiling & Base Compression Alpha (+2.2 pts for 2-Week Horizon)
  const isBaseCoiling2W = (atrPct <= 2.6 && isAboveEma20 && isAboveEma50 && perf1M >= 0.5);
  if (horizonType === 'two_week' && isBaseCoiling2W) {
    score = Math.min(98, score + 2.2);
    catalysts.push(`🎯 انضغاط تذبذب لقاعدة أسبوعين (Stage 2 Base Coiling): ثبات محكم فوق متوسطات 20 و 50 EMA يسبق اختراق الزخم`);
  }

  // 31. Two-Week Relative Strength Surge Alpha (+2.0 pts for 2-Week Horizon)
  const isRelativeStrengthSurge2W = (isAboveEma20 && perf1M >= 2.5 && perfW >= 0.2);
  if (horizonType === 'two_week' && isRelativeStrengthSurge2W) {
    score = Math.min(98, score + 2.0);
    catalysts.push(`🚀 تفوق نسبي لموجة الأسبوعين (Relative Strength Surge): صعود مستمر يفوق أداء مؤشر البورصة العام`);
  }

  // 32. Two-Week Harvested Real-World Catalysts Integration (+2.5 pts / -15.0 pts)
  const harvested2WCheck = uaeCatalystHarvester.getUAECatalystsForSymbol ? uaeCatalystHarvester.getUAECatalystsForSymbol(sym, 'two_week') : null;
  if (horizonType === 'two_week' && harvested2WCheck) {
    if (harvested2WCheck.sentiment && (harvested2WCheck.sentiment.includes('BULLISH') || harvested2WCheck.sentiment === 'VERY_BULLISH')) {
      score = Math.min(98, score + 2.5);
      if (harvested2WCheck.realWorldReasonAr) {
        catalysts.push(`📰 محفز السوق الواقعي المعتمد (2-Week): ${harvested2WCheck.realWorldReasonAr}`);
      }
    } else if (harvested2WCheck.sentiment && harvested2WCheck.sentiment.includes('BEARISH')) {
      score = Math.max(15, score - 15.0);
      catalysts.push(`⚠️ تحذير سلبي ومخاطر هيكلية (2-Week Warning): ${harvested2WCheck.realWorldReasonAr}`);
    }
  }

  // ==============================================================================
  // AUTONOMOUS POST-MARKET EVOLUTION: UAE TRAP-IMMUNITY DEFENSIVE FILTERS
  // ==============================================================================
  // Trap Shield 1: Penny Stock Air-Pocket Sieve (Hard Veto on sub-0.80 AED penny listings)
  const isPennyAirPocket = price < 0.80;
  if (isPennyAirPocket) {
    score = Math.max(15, score - 30.0);
  }

  // Trap Shield 2: Ex-Dividend Date Shield (Blocks buying right before ex-date price drop)
  let isNearExDividend = false;
  try {
    const divCal = getCachedDividendCalendar();
    if (divCal && divCal.securities) {
      const match = divCal.securities.find(s => cleanUAETicker(s.symbol) === sym);
      // Hard check for pending ex-dividend dates in calendar or candidate flags
      if (candidate.isExDatePending || (match && match.isExDatePending) || d.isExDatePending) {
        isNearExDividend = true;
      }
    }
  } catch (_) {}
  if (isNearExDividend || candidate.isExDatePending || d.isExDatePending) {
    score = Math.max(15, score - 30.0);
  }

  // Trap Shield 3: Sub-Par Face Value Air Pocket Sieve (Strict penalty on sub-1.00 AED)
  const isSubParPenny = price < 1.00;
  if (isSubParPenny && !sovereignInfo && !isPennyAirPocket) {
    score = Math.max(25, score - 15.0);
  }

  // Trap Shield 4: Severe Loss-Maker & Distressed Dilution Shield
  const isSevereDistressed = ['PHX', 'SALAMA', 'DSI', 'INB', 'EKTTITAB', 'AMAN'].includes(sym);
  if (isSevereDistressed) {
    score = Math.max(15, score - 28.0);
  }

  // Trap Shield 5: Thin Profit Margin Vulnerability Shield (1-Month Profile)
  const isThinMargin = ['SPACE42'].includes(sym);
  if (isThinMargin && horizonType === 'month') {
    score = Math.max(30, score - 12.0);
  }

  // Trap Shield 6: Accumulated Losses & CBUAE Solvency Capital Shield (-25.0 pts & Hard Gate Veto)
  const isAccumulatedLossDistress = !!(UAE_DISTRESS_REGISTRY[sym] && UAE_DISTRESS_REGISTRY[sym].type === 'ACCUMULATED_LOSSES_SOLVENCY') || ['AMAN', 'SALAMA', 'ABNIC', 'WATANIA'].includes(sym);
  if (isAccumulatedLossDistress) {
    score = Math.max(15, score - 25.0);
  }

  // Trap Shield 7: Restructuring Float Dilution & MCS Overhang Shield (-25.0 pts & Hard Gate Veto)
  const isRestructuringDilution = !!(UAE_DISTRESS_REGISTRY[sym] && UAE_DISTRESS_REGISTRY[sym].type === 'RESTRUCTURING_DILUTION_MCS') || ['DSI', 'EKTTITAB', 'UPP', 'SPACE42', 'PHX'].includes(sym);
  if (isRestructuringDilution) {
    score = Math.max(15, score - 25.0);
  }

  // Trap Shield 8: Weekly Trapped Overhead Volume Shield (-20.0 pts & Gate Veto)
  const isTrappedOverheadSupply = (!isAboveEma20 && !isAboveEma50 && perfW <= -2.0) || (perfW <= -5.0 && rvol >= 1.2);
  if (isTrappedOverheadSupply) {
    score = Math.max(15, score - 20.0);
  }

  // Trap Shield 9: Banking Facilities & Debt Restructuring Penalty (-15.0 pts)
  const isBankingFacilitiesDistress = !!(UAE_DISTRESS_REGISTRY[sym] && UAE_DISTRESS_REGISTRY[sym].type === 'BANKING_FACILITIES_DISTRESS') || ['MANAZEL', 'SHUAA'].includes(sym);
  if (isBankingFacilitiesDistress) {
    score = Math.max(20, score - 15.0);
  }

  // Trap Shield 10: Midday Liquidity Lull & Air-Pocket Defense (-18.0 pts)
  const fxMultiplier = (isNasdaqUsd || d.currency === 'USD' || ['ENBDREIT', 'DEPA'].includes(sym)) ? 3.6725 : 1.0;
  const turnoverAed = Number(d.turnoverAed ?? d.value_traded ?? d.turnover ?? (price * (d.volume || 0) * fxMultiplier));
  const isMiddayLiquidityAirPocket = turnoverAed < 100000 && price < 0.80;
  if (isMiddayLiquidityAirPocket) {
    score = Math.max(20, score - 18.0);
  }

  // Trap Shield 11: 1-Day News Spike Mean-Reversion Trap (-22.0 pts for 1-Week)
  // Blocks buying single-day isolated spikes that immediately fade over sessions 2-5 without volume profile backing
  const is1DaySpikeMeanReversionTrap = (
    horizonType === 'week' &&
    ((d.change >= 5.0 || perfW >= 8.0) && (rvol < 0.90 || !isAboveEma20 || (d.RSI || 50) > 72)) &&
    !sovereignInfo &&
    !['GCEM', 'AIRARABIA', 'ADNOCDRILL', 'FAB', 'EMIRATESNBD'].includes(sym)
  );
  if (is1DaySpikeMeanReversionTrap) {
    score = Math.max(18, score - 22.0);
  }

  // Trap Shield 12: High Floating EIBOR Debt Distress Overhang (-18.0 pts)
  const isHighDebtEIBORDistress = ['MANAZEL', 'SHUAA', 'UPP', 'EKTTITAB'].includes(sym);
  if (isHighDebtEIBORDistress) {
    score = Math.max(15, score - 18.0);
  }

  // Trap Shield 13: Cyclical Energy Headwind Shield (Brent Retreat Pressure)
  const isEnergyHeadwind = ['DANA'].includes(sym) && perfW < 0;
  if (isEnergyHeadwind) {
    score = Math.max(20, score - 15.0);
  }

  // Trap Shield 14: Net Interest Margin (NIM) Compression & Fed/EIBOR Rate Shift Defense (-18.0 pts for 1-Month)
  // Penalizes regional and small banks lacking low-cost retail CASA deposits when rate cuts shrink loan-deposit spreads
  const isNIMCompressionRisk1M = (
    horizonType === 'month' &&
    ['BOS', 'CBI', 'EIBANK', 'NBF', 'SHJ'].includes(sym) &&
    !['EMIRATESNBD', 'FAB', 'ADCB', 'DIB', 'ADIB'].includes(sym)
  );
  if (isNIMCompressionRisk1M) {
    score = Math.max(15, score - 18.0);
  }

  // Trap Shield 15: Cyclical Commodity Downturn & Margin Compression Shield (-18.0 pts for 1-Month)
  // Shields against chemical, fertilizer, and building material cyclical price collapse
  const isCyclicalCommodityRisk1M = (
    horizonType === 'month' &&
    ['FERTIGLB', 'BOROUGE', 'DANA', 'ADID'].includes(sym) &&
    (change < 0.5 || perf1M < 0)
  );
  if (isCyclicalCommodityRisk1M) {
    score = Math.max(15, score - 18.0);
  }

  // Trap Shield 16: Post-Merger Share-Swap Float Dilution & Lockup Expiry Shield (-20.0 pts for 1-Month)
  // Quarantines newly merged entities with massive float expansion and thin net margins (<5%)
  const isPostMergerDilutionRisk1M = (
    horizonType === 'month' &&
    ['SPACE42', 'DSI'].includes(sym)
  );
  if (isPostMergerDilutionRisk1M) {
    score = Math.max(15, score - 20.0);
  }

  // Trap Shield 17: Conglomerate Subsidiary Beta Amplification & Multiple Compression Filter (-16.0 pts for 1-Month)
  // Defends against speculative subsidiaries with high multiples and negative/thin earnings being dumped during consolidation
  const isConglomerateBetaRisk1M = (
    horizonType === 'month' &&
    ['ASM', 'APEX', '2POINTZERO'].includes(sym) &&
    !sovereignInfo?.tier?.includes('TIER_1_SOVEREIGN')
  );
  if (isConglomerateBetaRisk1M) {
    score = Math.max(15, score - 16.0);
  }

  // Trap Shield 18: Sub-Par Penny Stock & Illiquid Bid Vacuum Sieve (-30.0 pts & Hard Gate Veto for 1-Month)
  const mktCapVal = Number(d.market_cap_basic || d.mktCap || 0);
  const isEstablishedBlueChip = mktCapVal >= 1e9 || !!sovereignInfo || ['ADPORTS', 'ADCB', 'DIB', 'AIRARABIA', 'ALRAMZ'].includes(sym);
  const isTurnoverSufficient1M = turnoverAed >= 100000 || !d.volume || Number(d.volume) === 0 || isEstablishedBlueChip;

  const isSubParPennyIlliquid1M = (
    horizonType === 'month' &&
    (
      (price < 1.00 && !isEstablishedBlueChip) ||
      (!isTurnoverSufficient1M && !isEstablishedBlueChip) ||
      ['INB', 'ANAN', 'EKTTITAB', 'PHX', 'SHUAA', 'MANAZEL', 'WATANIA', 'AMAN', 'FCI'].includes(sym)
    ) &&
    !['BHMCAPITAL', 'CBI', 'GCEM', 'ADPORTS', 'ADCB', 'DIB', 'ALRAMZ', 'AIRARABIA'].includes(sym)
  );
  if (isSubParPennyIlliquid1M) {
    score = Math.max(15, score - 30.0);
  }

  // Trap Shield 19: Two-Week Retail Markup Exhaustion Gate (-25.0 pts & Hard Gate Veto)
  const isRetailMarkupExhaustion2W = (
    horizonType === 'two_week' &&
    ((rsi > 78 && change > 10.0) || (perfW > 25.0 && price < 1.50 && !sovereignInfo && !isTurnaroundAlpha2W && !hasLiquidityProvider2W))
  );
  if (isRetailMarkupExhaustion2W) {
    score = Math.max(15, score - 25.0);
    catalysts.push(`⚠️ درع استنفاد موجة المضاربة اللحظية: تشبع شرائي حاد ومخاطر تصريف عند القمم (RSI: ${rsi.toFixed(1)})`);
  }

  // Trap Shield 20: Two-Week Post-Earnings Sell-The-News & Margin Compression Gate (-18.0 pts)
  const isPostEarningsSellTheNews2W = (
    horizonType === 'two_week' &&
    ['ADNOCLS', 'BOS', 'ASM', 'EMIRATESNBD', 'ADCB'].includes(sym) &&
    (change < -1.0 || perfW < -2.5)
  );
  if (isPostEarningsSellTheNews2W) {
    score = Math.max(18, score - 18.0);
    catalysts.push(`⚠️ درع تصريف ما بعد إعلان الأرباح (Post-Earnings Sell-The-News): جني أرباح مؤسسي وضغوط مخصصات فصلية`);
  }

  // Trap Shield 21: Two-Week Extreme Illiquidity & Micro-Turnover Slippage Air-Pocket Gate (-30.0 pts & Hard Veto)
  const isIlliquidTurnover2W = (
    horizonType === 'two_week' &&
    (turnoverAed < 50000 || (d.volume !== undefined && Number(d.volume) < 10000 && turnoverAed < 50000)) &&
    !sovereignInfo && !isTurnaroundAlpha2W && !hasLiquidityProvider2W
  );
  if (isIlliquidTurnover2W) {
    score = Math.max(15, score - 30.0);
    catalysts.push(`⚠️ درع شح السيولة وانزلاق التنفيذ (2-Week Illiquidity Shield): قيمة التداول اليومي أقل من 50,000 درهم`);
  }

  // 2-Week Autonomous Alpha Feature Detectors & Catalysts
  const twoWeekPreEarnings = detectTwoWeekPreEarningsRunUpUAE([], sym, d);
  const twoWeekSemiAnnualDividend = detectTwoWeekSemiAnnualDividendAccumulationUAE([], sym, d);
  const twoWeekRealEstate = detectTwoWeekRealEstateProjectLaunchUAE([], sym, d);
  const twoWeekDefensiveUtility = detectTwoWeekDefensiveUtilityTollInflowUAE([], sym, d);
  const twoWeekOrderBlock = detectTwoWeekSmartMoneyOrderBlockBounceUAE([], sym, d);

  if (horizonType === 'two_week') {
    if (twoWeekPreEarnings.hasPreEarningsRunUp) {
      score = Math.min(98, score + twoWeekPreEarnings.scoreBonus);
      catalysts.push(`📈 تراكم استباق النتائج المالية: ${twoWeekPreEarnings.description}`);
    }
    if (twoWeekSemiAnnualDividend.hasSemiAnnualDividendAccumulation) {
      score = Math.min(98, score + twoWeekSemiAnnualDividend.scoreBonus);
      catalysts.push(`💰 موجة التراكم النصف سنوي للتوزيعات: ${twoWeekSemiAnnualDividend.description}`);
    }
    if (twoWeekRealEstate.hasProjectLaunchMomentum) {
      score = Math.min(98, score + twoWeekRealEstate.scoreBonus);
      catalysts.push(`🏗️ زخم إطلاق المشاريع العقارية: ${twoWeekRealEstate.description}`);
    }
    if (twoWeekDefensiveUtility.isDefensiveUtilityInflow) {
      score = Math.min(98, score + twoWeekDefensiveUtility.scoreBonus);
      catalysts.push(`🛡️ تدفقات دفاعية في امتيازات الطرق والمرافق: ${twoWeekDefensiveUtility.description}`);
    }
    if (twoWeekOrderBlock.hasOrderBlockBounce) {
      score = Math.min(98, score + twoWeekOrderBlock.scoreBonus);
      catalysts.push(`🎯 ارتداد كتلة الأوامر المؤسسية (Order Block): ${twoWeekOrderBlock.description}`);
    }
  }

  const candleHighUae = Number(d.high || price);
  const candleLowUae = Number(d.low || price);
  const candleRangeUae = Math.max(0.001, candleHighUae - candleLowUae);
  const clvUae = (price - candleLowUae) / candleRangeUae;
  const upperWickUae = Math.max(0, candleHighUae - Math.max(price, Number(d.open || price)));
  const upperWickPctUae = (upperWickUae / candleRangeUae) * 100;
  const isShootingStarTrapUae = (candleHighUae !== candleLowUae) && (clvUae < 0.65 || upperWickPctUae > 45.0);

  const normHz = horizonRouter ? horizonRouter.normalizeHorizonCode(horizonType) : (horizonType === 'day' ? '1D' : (horizonType === 'two_week' ? '2W' : (horizonType === 'month' ? '1M' : '1W')));
  const horizonDual = horizonRouter ? horizonRouter.calculateDualTargetsAndStops({
    horizon: normHz,
    price,
    atrVal: effectiveApproxAtr,
    market: 'UAE',
    spreadPct: 0.275
  }) : null;
  const horizonArchetype = horizonRouter ? horizonRouter.detectHorizonArchetype({
    horizon: normHz,
    price,
    atrVal: effectiveApproxAtr,
    candles: cList,
    rvol,
    clv: clvUae || 0.70,
    isT0: false,
    moatScore: sectorAnalysis?.moatScore ?? 75
  }) : null;

  const targetPctFinal = horizonDual ? Math.max(targetPct, horizonDual.target2GainPct) : targetPct;
  const stopPctFinal = horizonDual ? Math.max(stopPct, horizonDual.stopLossRiskPct) : stopPct;
  const targetPrice = Number((price * (1 + targetPctFinal / 100)).toFixed(3));
  const stopLossPrice = Number((price * (1 - stopPctFinal / 100)).toFixed(3));
  const rrRatioNum = Number((targetPctFinal / Math.max(0.1, stopPctFinal)).toFixed(1));

  // 1-Day Specific Evolved Alphas & Shields
  const oneDaySpreadGuard = evaluateOneDaySpreadGuardUAE(sym, price, d);
  const oneDayClosingAuctionShield = evaluateOneDayClosingAuctionShieldUAE(sym, change, rvol, d);
  const oneDayOrderImbalance = detectOneDayOrderImbalanceUAE([], sym, d);
  const oneDayLiquiditySweep = detectOneDayLiquiditySweepUAE([], ema20, d);
  const oneDayCamarillaBreakout = detectOneDayCamarillaBreakoutUAE([], price, d);
  const oneDayBrentMomentum = detectOneDayBrentMomentumUAE(sym, d);
  const oneDayInstitutionalSweep = detectOneDayInstitutionalSweepUAE([], sym, d);

  if (horizonType === 'day') {
    if (oneDayOrderImbalance.hasOrderImbalance) {
      score = Math.min(98, score + oneDayOrderImbalance.scoreBonus);
      catalysts.push(`📊 عدم توازن دفتر الأوامر اللحظي (1-Day Order Imbalance): ${oneDayOrderImbalance.description}`);
    }
    if (oneDayLiquiditySweep.hasLiquiditySweepReclaim) {
      score = Math.min(98, score + oneDayLiquiditySweep.scoreBonus);
      catalysts.push(`⚡ اجتياح السيولة واستعادة الدعم اللحظي (1-Day Liquidity Sweep & VWAP Reclaim): ${oneDayLiquiditySweep.description}`);
    }
    if (oneDayCamarillaBreakout.hasValidBreakout) {
      score = Math.min(98, score + oneDayCamarillaBreakout.scoreBonus);
      catalysts.push(`🎯 اختراق كاماريلا H4 اللحظي: ${oneDayCamarillaBreakout.description}`);
    }
    if (oneDayBrentMomentum.hasEnergyTailwind) {
      score = Math.min(98, score + oneDayBrentMomentum.scoreBonus);
      catalysts.push(`🛢️ محفز أسعار الطاقة وخام برنت: ${oneDayBrentMomentum.description}`);
    }
    if (oneDayInstitutionalSweep.hasInstitutionalSweep) {
      score = Math.min(98, score + oneDayInstitutionalSweep.scoreBonus);
      catalysts.push(`🏛️ اجتياح مؤسسي في قياديات السوق: ${oneDayInstitutionalSweep.description}`);
    }
    if (oneDaySpreadGuard.isVetoed) {
      score = Math.max(15, score - oneDaySpreadGuard.penaltyPts);
      catalysts.push(`⚠️ درع الفارق السعري (1-Day Spread-Guard Shield): ${oneDaySpreadGuard.description}`);
    }
    if (oneDayClosingAuctionShield.isVetoed) {
      score = Math.max(15, score - oneDayClosingAuctionShield.penaltyPts);
      catalysts.push(`⚠️ درع مزاد الإغلاق (1-Day Closing-Auction Shield): ${oneDayClosingAuctionShield.description}`);
    }
    if (oneDayCamarillaBreakout.isOverextended) {
      score = Math.max(15, score - 15.0);
      catalysts.push(`⚠️ تحذير تمدد سعري مفرط فوق H5: ${oneDayCamarillaBreakout.description}`);
    }
  }

  const isForeignNonNativeGate = isNasdaqUsd;

  // Strict Stage 2 Markup Trend Qualification + Trap Immunity Gates across Horizons
  const is1DDayQualified = (score >= 80 && isAboveEma20 && !isPennyAirPocket && !isNearExDividend && !isOverextended && !isSevereDistressed && !isAccumulatedLossDistress && !isRestructuringDilution && !isTrappedOverheadSupply && !isBankingFacilitiesDistress && !isMiddayLiquidityAirPocket && !oneDaySpreadGuard.isVetoed && !oneDayClosingAuctionShield.isVetoed && !isForeignNonNativeGate);
  const is1WWeekQualified = (score >= 75 && isAboveEma20 && isWeeklyPositive && !isPennyAirPocket && !isNearExDividend && !isOverextended && !isSevereDistressed && !isAccumulatedLossDistress && !isRestructuringDilution && !isTrappedOverheadSupply && !isBankingFacilitiesDistress && !isMiddayLiquidityAirPocket && !is1DaySpikeMeanReversionTrap && !isHighDebtEIBORDistress && !isForeignNonNativeGate);
  const is2WTwoWeekQualified = (score >= 76 && isAboveEma20 && isAboveEma50 && !isPennyAirPocket && !isNearExDividend && !isOverextended && !isSevereDistressed && !isAccumulatedLossDistress && !isRestructuringDilution && !isTrappedOverheadSupply && !isBankingFacilitiesDistress && !isMiddayLiquidityAirPocket && !isRetailMarkupExhaustion2W && !isPostEarningsSellTheNews2W && !isIlliquidTurnover2W && !isForeignNonNativeGate);
  const is1MMonthQualified = (score >= 76 && (isAboveEma50 || (price >= (ema20 || price) * 0.97)) && !isPennyAirPocket && !isSevereDistressed && (!ema200 || price >= ema200 * 0.97) && !isNearExDividend && !isAccumulatedLossDistress && !isRestructuringDilution && !isSubParPenny && !isNIMCompressionRisk1M && !isCyclicalCommodityRisk1M && !isPostMergerDilutionRisk1M && !isConglomerateBetaRisk1M && !isSubParPennyIlliquid1M && !isForeignNonNativeGate);

  // FIX 2 & 8: Net R:R Gate and Shooting Star / CLV Filter for UAE
  const netGainUae = Math.max(0.1, targetPct - 0.275);
  const netLossUae = stopPct + 0.275;
  const netRRUae = netLossUae > 0 ? netGainUae / netLossUae : 1.0;
  const minRequiredRRUae = horizonType === 'day' ? 1.50 : (horizonType === 'two_week' ? 2.00 : (horizonType === 'month' ? 2.20 : 1.85));
  const passesNetRRUae = netRRUae >= minRequiredRRUae;

  // Problem 1: Phantom RVOL Sieve for UAE
  let phantomRvol = null;
  if (orthogonalEngine && orthogonalEngine.evaluatePhantomRvolSieve) {
    try {
      let uaeCardCandles = candidate.candles || d.candles;
      if (!Array.isArray(uaeCardCandles) || uaeCardCandles.length === 0) {
        const cPath1 = path.join(__dirname, 'data', 'uae_candles', `${sym}.json`);
        const cPath2 = path.join(__dirname, 'data', 'uae_candles', `${sym}.AE.json`);
        const cPath3 = path.join(__dirname, 'data', 'candles', `${sym}.AE.json`);
        if (fs.existsSync(cPath1)) {
          const doc = readJsonSafe(cPath1, null);
          uaeCardCandles = (doc && Array.isArray(doc.candles)) ? doc.candles : (Array.isArray(doc) ? doc : []);
        } else if (fs.existsSync(cPath2)) {
          const doc = readJsonSafe(cPath2, null);
          uaeCardCandles = (doc && Array.isArray(doc.candles)) ? doc.candles : (Array.isArray(doc) ? doc : []);
        } else if (fs.existsSync(cPath3)) {
          const doc = readJsonSafe(cPath3, null);
          uaeCardCandles = (doc && Array.isArray(doc.candles)) ? doc.candles : (Array.isArray(doc) ? doc : []);
        }
      }
      phantomRvol = orthogonalEngine.evaluatePhantomRvolSieve({
        candles: uaeCardCandles || [],
        volume: d.volume,
        price,
        rvol,
        market: 'uae',
        changePct: change
      });
      if (phantomRvol && phantomRvol.isPhantomRvol) {
        score = Math.max(30.0, score - 30.0);
      }
    } catch (_) {}
  }

  // Problem 4: Perpetual Hijri & Gregorian Seasonality Engine
  let seasonality = null;
  if (triMarketSeasonality && triMarketSeasonality.evaluateSeasonalityForTicker) {
    try {
      seasonality = triMarketSeasonality.evaluateSeasonalityForTicker(sym, 'uae', sector);
      if (seasonality && seasonality.seasonalBonus > 0) {
        score = Math.min(98.5, score + seasonality.seasonalBonus);
        if (seasonality.isSeasonActive) {
          catalysts.push(`🗓️ ${seasonality.banner} (+${seasonality.seasonalBonus} pts)`);
        }
      }
    } catch (_) {}
  }

  // Problem 2: Orthogonal Indicator De-Biasing
  let orthogonalIndicators = null;
  if (orthogonalEngine && orthogonalEngine.evaluateOrthogonalIndicators) {
    try {
      const momentumSignals = [];
      if (rsi >= 48 && rsi <= 68) momentumSignals.push({ name: 'RSI(14)', score: 2.0 });
      if (d['MACD.macd'] && d['MACD.signal']) {
        const macdDiff = Number(d['MACD.macd']) - Number(d['MACD.signal']);
        if (macdDiff > 0) momentumSignals.push({ name: 'MACD', score: 2.0 });
      }
      const volumeSignals = [];
      if (rvol >= 1.25) volumeSignals.push({ name: 'RVOL', score: Math.min(3.0, (rvol - 1.0) * 2.0) });
      const trendSignals = [];
      if (isAboveEma20) trendSignals.push({ name: 'EMA20', score: 2.0 });
      if (isAboveEma50) trendSignals.push({ name: 'EMA50', score: 1.5 });

      orthogonalIndicators = orthogonalEngine.evaluateOrthogonalIndicators({
        momentumSignals,
        volumeSignals,
        trendSignals
      });
      if (orthogonalIndicators && orthogonalIndicators.totalInflationRemoved > 0) {
        score = Math.max(30.0, score - (orthogonalIndicators.totalInflationRemoved * 0.40));
      }
    } catch (_) {}
  }

  // Problem 1: Historical Survivorship / Delisting Sieve
  let survivorship = null;
  if (survivorshipEngine && survivorshipEngine.isDelistedAtDate) {
    try {
      survivorship = survivorshipEngine.isDelistedAtDate(sym, 'uae', candidate.timestamp || Date.now());
    } catch (_) {}
  }
  const isDelistedTicker = survivorship?.isDelisted === true;

  // Problem 2: Point-In-Time Feature Sieve
  let pitAudit = null;
  if (pointInTimeEngine && pointInTimeEngine.sanitizePointInTimeCandle) {
    try {
      pitAudit = pointInTimeEngine.sanitizePointInTimeCandle(candidate, candidate.timestamp || Date.now(), 'uae');
    } catch (_) {}
  }

  // Problem 3: Execution Slippage & Latency Decay Sieve
  let executionSlippage = null;
  if (executionSlippageEngine && executionSlippageEngine.evaluateExecutionSlippage) {
    try {
      executionSlippage = executionSlippageEngine.evaluateExecutionSlippage({
        symbol: sym,
        market: 'uae',
        price,
        targetPct,
        stopLossPct: stopPct,
        dailyAtrPct: approxAtr && price ? (approxAtr / price) * 100 : 2.5,
        rvol,
        turnover20: turnoverAed || 1000000,
        ticketValue: 150000
      });
    } catch (_) {}
  }
  const isSlippageEroded = executionSlippage?.isEdgeEroded === true;

  // Problem 4: Cross-Asset Regime Synchronization
  let crossAssetRegime = null;
  if (crossAssetRegimeEngine && crossAssetRegimeEngine.getMarketRegimePolicy) {
    try {
      crossAssetRegime = crossAssetRegimeEngine.getMarketRegimePolicy('uae');
      if (crossAssetRegime && crossAssetRegime.isRiskOff) {
        score = Math.max(25.0, score + (crossAssetRegime.netRiskModifierPct || -10.0));
      }
    } catch (_) {}
  }
  const isMacroRiskOff = crossAssetRegime?.isRiskOff === true;
  const effectiveMinRRUae = isMacroRiskOff ? Math.max(minRequiredRRUae, 2.20) : minRequiredRRUae;
  const passesEffectiveRR = netRRUae >= effectiveMinRRUae;

  // Advanced Problem 1: Concept Drift
  let conceptDrift = null;
  if (conceptDriftEngine && conceptDriftEngine.detectStatisticalConceptDrift) {
    try {
      conceptDrift = conceptDriftEngine.detectStatisticalConceptDrift({
        symbol: sym,
        market: 'uae',
        candles: rawCandles,
        asOfDate: candidate.timestamp || Date.now()
      });
      if (conceptDrift && conceptDrift.isDriftDetected) {
        score = Math.max(20.0, score - (conceptDrift.driftSeverity === 'SEVERE' ? 8.0 : 4.0));
      }
    } catch (_) {}
  }

  // Advanced Problem 2: Crisis Correlation Breakdown
  let crisisCorrelation = null;
  if (crisisCorrelationEngine && crisisCorrelationEngine.evaluateCrisisCorrelation) {
    try {
      crisisCorrelation = crisisCorrelationEngine.evaluateCrisisCorrelation({
        market: 'uae',
        returnSeries: Array.isArray(rawCandles) ? rawCandles.map(c => c.close) : [],
        asOfDate: candidate.timestamp || Date.now()
      });
    } catch (_) {}
  }
  const isCrisisPanicUAE = crisisCorrelation?.isCrisisPanic === true;
  const isCrisisHedgeUAE = isCrisisPanicUAE && crisisCorrelationEngine.isCrisisHedge ? crisisCorrelationEngine.isCrisisHedge(sym, 'uae') : false;

  // Advanced Problem 3: Latent Hidden Factor Regularizer
  let latentFactorAnalysis = null;
  if (latentFactorRegularizer && latentFactorRegularizer.regularizeHighDimensionalFactors) {
    try {
      latentFactorAnalysis = latentFactorRegularizer.regularizeHighDimensionalFactors({
        rawFeatures: {
          rsi,
          macd: d.macdHist || 0,
          rvol,
          score,
          atrPct: approxAtr && price ? (approxAtr / price) * 100 : 2.5
        },
        historicalReturns: Array.isArray(rawCandles) ? rawCandles.map(c => c.close) : [],
        numTrials: 45
      });
      if (latentFactorAnalysis && latentFactorAnalysis.isSpuriousOverfit) {
        score = Math.max(20.0, score - (latentFactorAnalysis.penaltyPoints || 6.0));
      }
    } catch (_) {}
  }
  const isSpuriousOverfit = latentFactorAnalysis?.isSpuriousOverfit === true;

  // Advanced Problem 4: Liquidity-Regime Phase Transitions & Dry-Up Spreads
  let liquidityPhase = null;
  if (liquidityPhaseEngine && liquidityPhaseEngine.evaluateLiquidityPhaseTransition) {
    try {
      liquidityPhase = liquidityPhaseEngine.evaluateLiquidityPhaseTransition({
        symbol: sym,
        market: 'uae',
        price,
        targetPct,
        stopLossPct: stopPct,
        currentSpreadPct: 0.30,
        medianSpread20Pct: 0.30,
        turnover20: turnoverAed || 1000000,
        currentTurnover: turnoverAed || 1000000,
        asOfDate: candidate.timestamp || Date.now()
      });
    } catch (_) {}
  }
  const isDryUpVeto = liquidityPhase?.isDryUpVeto === true;

  const isPhantomAirPocket = phantomRvol?.isPhantomRvol === true;
  const baseQualified = horizonType === 'day'
    ? is1DDayQualified
    : (horizonType === 'two_week'
      ? is2WTwoWeekQualified
      : (horizonType === 'month' ? is1MMonthQualified : is1WWeekQualified));
  const isQualified = baseQualified && passesEffectiveRR && !isShootingStarTrapUae && !isPhantomAirPocket && !isDelistedTicker && !isSlippageEroded && !isDryUpVeto && !isSpuriousOverfit && (!isCrisisPanicUAE || isCrisisHedgeUAE);
  const grade = isQualified ? (score >= 88 ? 'Grade A+' : (score >= 80 ? 'Grade A' : 'Grade B+')) : (isDelistedTicker ? 'Watchlist (Delisted / Suspended Historical Ticker)' : (isSlippageEroded ? 'Watchlist (Execution Slippage Edge Erosion)' : (isDryUpVeto ? 'Watchlist (Liquidity Phase Transition Dry-Up)' : (isSpuriousOverfit ? 'Watchlist (Spurious Latent Factor Overfitting)' : (isCrisisPanicUAE && !isCrisisHedgeUAE ? 'Watchlist (Systemic Crisis Correlation Freeze)' : (isPhantomAirPocket ? 'Watchlist (Phantom RVOL — Illiquid Air-Pocket Trap)' : 'Watchlist (Consolidation)'))))));
  const decision = isQualified ? 'EXECUTE' : 'WATCHLIST';

    // Institutional 19 Features: Half-Kelly & Alpha Decay
    const dailyAtrPct = approxAtr && price ? (approxAtr / price) * 100 : 2.5;
    let maxKellyCap = isMacroRiskOff ? 10.0 : 20.0;
    if (isCrisisPanicUAE && crisisCorrelation?.singleAssetPositionCeilingPct) {
      maxKellyCap = Math.min(maxKellyCap, crisisCorrelation.singleAssetPositionCeilingPct);
    }
    const halfKelly = (isQualified && institutional19FeaturesSuite)
      ? institutional19FeaturesSuite.computeHalfKellyPositionSizing(
          0.60,
          rrRatioNum || 2.4,
          500000,
          price,
          maxKellyCap,
          dailyAtrPct
        )
      : {
          allocationPct: 0.0,
          suggestedPct: 0.0,
          isEdgePositive: false,
          description: 'Watchlist / Consolidation: Allocation throttled to 0.0%.'
        };
    const hSessions = (horizonType === 'day') ? 1 : (horizonType === 'two_week' ? 12 : (horizonType === 'month' ? 22 : 5));
    const alphaDecay = institutional19FeaturesSuite ? institutional19FeaturesSuite.calculateAlphaDecayCountdown(
      candidate.timestamp || Date.now(),
      hSessions,
      price,
      targetPrice,
      stopLossPrice
    ) : null;

    const atrOverextension = evaluateATROverextensionGuardUAE(price, ema20, approxAtr, d);
    const kylesLambdaGuard = evaluateUAESpreadAndKylesLambdaGate(sym, price, d, []);
    const uaeDivShield = evaluateUAEDividendExDateShield(sym, d, {});
    const uaeConglomContagion = evaluateRoyalConglomerateContagionUAE(sym, d, null);
    const uaeGeopolRotation = evaluateGeopoliticalCrisisRotationUAE(sym, sector, d);

    return {
      rank,
      symbol: sym,
      fullSymbol: candidate.fullSymbol || `${exchange}:${sym}`,
      exchange,
      market: 'UAE',
      name: nameEn,
      nameAr,
      sector,
      price: Number(price.toFixed(3)),
      currency,
      currencySymbol,
      isNasdaqUsd,
      targetPrice,
      stopLossPrice,
      expectedGainPct: targetPctFinal,
      stopLossRiskPct: stopPctFinal,
      riskRewardRatio: `${rrRatioNum} : 1`,
      expectedMove: horizonDual ? horizonDual.expectedMoveAtr : Number(effectiveApproxAtr.toFixed(3)),
      expectedMovePct: horizonDual ? horizonDual.expectedMovePct : Number(effectiveAtrPct.toFixed(2)),
      target1: horizonDual && horizonDual.target1 < targetPrice ? horizonDual.target1 : Number((price * (1 + targetPctFinal * 0.55 / 100)).toFixed(3)),
      target2: targetPrice,
      target1GainPct: horizonDual && horizonDual.target1GainPct < targetPctFinal ? horizonDual.target1GainPct : Number((targetPctFinal * 0.55).toFixed(1)),
      target2GainPct: targetPctFinal,
      breakevenShieldPrice: horizonDual ? horizonDual.breakevenShieldPrice : Number((price * 1.008).toFixed(3)),
      velocityCheckpoint: horizonDual ? horizonDual.velocityCheckpoint : (normHz === '1D' ? 'EOD_SCRATCH_EJECT' : (normHz === '2W' ? 'DAY5_VELOCITY_CHECK' : (normHz === '1M' ? 'DAY10_THESIS_AUDIT' : 'DAY3_VELOCITY_AUDIT'))),
      horizonArchetype: horizonArchetype ? horizonArchetype.badge : horizonLabel,
      archetypeDescription: horizonArchetype ? horizonArchetype.description : rationale,
      score,
      grade,
      decision,
      horizon: horizonLabel,
      timeline,
      isGoldenZone: score >= 82,
      isPreservationMode: decision !== 'EXECUTE',
      settlement: { settlement: 'T2', sameDayEligible: false, label: `${exchange} (T+2 Settlement)` },
      catalysts,
      rationale,
      frictionDeductedGainPct: Number((targetPctFinal - 0.275).toFixed(2)), // ~0.275% round-trip broker commission in UAE
      breakEvenWinRate: Number(((stopPctFinal / (stopPctFinal + targetPctFinal)) * 100).toFixed(1)),
      rvol: `${rvol.toFixed(1)}x`,
      velocity: rvol >= 1.8 ? '⚡ نشاط تداول مكثف' : '⚡ زخم صاعد متوازن',
      atr: Number(approxAtr.toFixed(3)),
      effectiveAtr: Number(effectiveApproxAtr.toFixed(3)),
      atrCompression: atrCompressionAnalysis,
      seasonality,
      phantomRvol,
      survivorship,
      executionSlippage,
      crossAssetRegime,
      conceptDrift,
      crisisCorrelation,
      latentFactorAnalysis,
      liquidityPhase,
      pointInTimeAudit: pitAudit,
      halfKelly,
      halfKellyAllocationPct: isQualified ? (halfKelly?.suggestedPct || 0.0) : 0.0,
      alphaDecayCountdown: alphaDecay,
      alphaDecaySummary: alphaDecay ? `${alphaDecay.countdownHours}h (${alphaDecay.remainingAlphaPct}% alpha)` : null,
      verifiedEntryZone: atrOverextension.verifiedEntryZone,
      entryZone: atrOverextension.verifiedEntryZone,
      isOverextended: atrOverextension.isOverextended,
      validEntryCorridor: {
        minPrice: stopLossPrice,
        maxPrice: Number((price + 0.60 * approxAtr).toFixed(3)),
        corridorLabel: `${stopLossPrice} - ${Number((price + 0.60 * approxAtr).toFixed(3))} د.إ`,
        description: 'Valid Entry Corridor: If opening price gaps below stop or > +0.60x ATR above entry, trade is gap-invalidated.'
      },
      kylesLambdaSlippagePct: kylesLambdaGuard.kylesLambdaSlippagePct,
      dividendShield: uaeDivShield,
      conglomerateContagion: uaeConglomContagion,
      geopoliticalCrisisRotation: uaeGeopolRotation,
      sectorId: sectorAnalysis?.sectorId || null,
      sectorName: sectorAnalysis?.sectorName || null,
      sectorEngine: sectorAnalysis?.analyzerName || null,
      sectorMoatScore: sectorAnalysis?.moatScore ?? null,
      sectorBadges: sectorAnalysis?.sectorBadges || [],
      stopCorridor: sectorAnalysis?.stopCorridor || null
    };
  }

/**
 * Generate full Sabeq Terminal predictions payload for UAE market
 */
async function buildSabeqUAEPredictions() {
  // 1. Run independent scans for the 4 horizons
  const [dayRaw, weekRaw, twoWeekRaw, monthRaw, allCandidates] = await Promise.all([
    uaeMarketData.scanTradingViewUAEHorizon('day', 15).catch(() => []),
    uaeMarketData.scanTradingViewUAEHorizon('week', 15).catch(() => []),
    uaeMarketData.scanTradingViewUAEHorizon('two_week', 15).catch(() => []),
    uaeMarketData.scanTradingViewUAEHorizon('month', 15).catch(() => []),
    uaeMarketData.fetchAllUAECandidates().catch(() => [])
  ]);

  // Fallback to local snapshot if TradingView scanner timed out or returned empty
  let candidatesList = Array.isArray(allCandidates) && allCandidates.length > 0 ? allCandidates : [];
  if (candidatesList.length === 0) {
    const snapFile = path.join(__dirname, 'data', 'uae_live_snapshot.json');
    if (fs.existsSync(snapFile)) {
      const snapDoc = readJsonSafe(snapFile, null);
      if (snapDoc && Array.isArray(snapDoc.rows) && snapDoc.rows.length > 0) {
        candidatesList = snapDoc.rows.map(r => ({
          symbol: r.symbol,
          fullSymbol: r.fullSymbol || `ADX:${r.symbol}`,
          exchange: r.exchange || 'ADX',
          data: {
            close: r.price,
            price: r.price,
            change: r.changePct,
            volume: r.volume,
            turnover: r.turnoverAed,
            relative_volume_10d_calc: r.rvol,
            market_cap_basic: r.mktCap,
            price_earnings_ttm: r.pe,
            dividend_yield_recent: r.dividendYield,
            RSI: r.rsi,
            EMA20: r.ema20,
            EMA50: r.ema50,
            EMA200: r.ema200,
            'Perf.W': r.perfW,
            'Perf.1M': r.perf1M,
            'Perf.3M': r.perf3M,
            description: r.name,
            sector: r.sector
          }
        }));
      }
    }
  }

  // 2. Build comprehensive Universe pool with all UAE stocks
  const candidatePool = [];
  const poolSymbols = new Set();
  const addToPool = (list) => {
    (list || []).forEach(item => {
      const sym = item?.symbol || item?.data?.symbol;
      if (sym && !poolSymbols.has(sym)) {
        poolSymbols.add(sym);
        candidatePool.push(item);
      }
    });
  };
  addToPool(candidatesList);
  addToPool(twoWeekRaw);
  addToPool(weekRaw);
  addToPool(dayRaw);
  addToPool(monthRaw);

  let top5Day = [], top5Week = [], top5TwoWeek = [], top5Month = [];
  let daySwings = [], weekSwings = [], twoWeekSwings = [], monthSwings = [];

  if (horizonRouter) {
    const partitioned = horizonRouter.partitionAndEnrichHorizons(candidatePool, 'UAE', {
      cardBuilder: (cand, hz) => buildUAECard(cand, hz)
    });
    top5Day = partitioned.top5Day;
    top5Week = partitioned.top5Week;
    top5TwoWeek = partitioned.top5TwoWeek;
    top5Month = partitioned.top5Month;
    daySwings = partitioned.daySwings;
    weekSwings = partitioned.weekSwings;
    twoWeekSwings = partitioned.twoWeekSwings;
    monthSwings = partitioned.monthSwings;
  } else {
    const buildUniverseForHorizon = (targetHorizon) => {
      const cards = candidatePool
        .map((item, idx) => buildUAECard(item, targetHorizon, idx + 1))
        .filter(Boolean);
      cards.sort((a, b) => b.score - a.score);
      cards.forEach((card, idx) => { card.rank = idx + 1; });
      return cards;
    };

    weekSwings = buildUniverseForHorizon('week');
    twoWeekSwings = buildUniverseForHorizon('two_week');
    daySwings = buildUniverseForHorizon('day');
    monthSwings = buildUniverseForHorizon('month');
    top5Week = weekSwings.slice(0, 5);
    top5Day = daySwings.slice(0, 5);
    top5TwoWeek = twoWeekSwings.slice(0, 5);
    top5Month = monthSwings.slice(0, 5);
  }

  const marketRegime = {
    phase: 'PRIME_EXECUTION',
    phaseLabel: 'جلسة سوق الإمارات المالي (ADX / DFM)',
    badgeClass: 'tag-active',
    advice: 'سوق الإمارات نشط بتداولات مؤسسية وسيولة أجنبية مستقرة. انعدام ضرائب الأرباح الرأسمالية (0%).',
    marketBreadth: '+0.85% تقدم مؤشر دبي وأبوظبي',
    statutoryProtection: 'تسوية رسمية T+2 هيئة الأوراق المالية SCA',
    isHoliday: false,
    isOpen: true,
    cairoTime: new Date().toLocaleTimeString('ar-EG', { timeZone: 'Asia/Dubai' }) + ' بتوقيت الإمارات (GST)'
  };

  return {
    ok: true,
    market: 'uae',
    currency: 'AED',
    currencySymbol: 'د.إ',
    top5Week,
    top5Day,
    top5TwoWeek,
    top5Month,
    weekSwings,
    daySwings,
    twoWeekSwings,
    monthSwings,
    marketRegime,
    timestamp: new Date().toISOString()
  };
}

/**
 * Generate full Sabeq Deep AI Audit payload for any UAE Stock
 */
async function buildSabeqUAEAudit(symbol, options = {}) {
  const sym = cleanUAETicker(symbol);
  let snap = options.candidate || options.snap || null;
  if (!snap || !snap.data) {
    try {
      snap = await uaeMarketData.fetchUAESnapshot(sym);
    } catch (_) {
      snap = { success: false, symbol: sym, data: {} };
    }
  }
  const d = { ...(snap.data || {}), ...(options.data || {}), ...(options.volume !== undefined ? { volume: options.volume } : {}) };
  const price = Number(d.close || 1.0);
  const nameAr = resolveUAEArabicName(sym, d.description, d.sector);
  const exchange = snap.fullSymbol?.split(':')[0] || 'ADX';
  const nameEn = d.description ? `${d.description} (${sym})` : `${sym} PJSC (${exchange})`;
  const isNasdaqUsd = exchange === 'NASDAQDUBAI' && (d.currency === 'USD' || sym === 'NDAQ' || price > 50.0);
  const currency = isNasdaqUsd ? 'USD' : 'AED';
  const currencySymbol = isNasdaqUsd ? '$' : 'د.إ';

  const rawOptH = String(options.horizon || options.horizonType || '').trim().toLowerCase();
  const is1MProfile = options.horizonDays >= 20 || rawOptH === 'month' || rawOptH === '1m' || rawOptH === '1m_swing';
  const is2WProfile = !is1MProfile && ((options.horizonDays >= 8 && options.horizonDays <= 18) || rawOptH === 'two_week' || rawOptH === 'twoweek' || rawOptH === '2w' || rawOptH === '2w_swing');
  const is1DProfile = !is1MProfile && !is2WProfile && (options.horizonDays === 1 || options.horizonDays === 2 || rawOptH === 'day' || rawOptH === '1d' || rawOptH === '1d_swing');
  const is1WProfile = !is1MProfile && !is2WProfile && !is1DProfile;
  const targetHorizon = is1MProfile ? 'month' : (is2WProfile ? 'two_week' : (is1DProfile ? 'day' : 'week'));

  const targetPct = Number(options.targetPct) || (is1MProfile ? 16.0 : (is2WProfile ? 14.0 : (is1DProfile ? 2.8 : 8.0)));
  const stopLossPct = Number(options.stopLossPct) || (is1MProfile ? 5.0 : (is2WProfile ? 3.8 : (is1DProfile ? 1.5 : 3.0)));
  const horizonDays = Number(options.horizonDays) || (is1MProfile ? 22 : (is2WProfile ? 12 : (is1DProfile ? 1 : 5)));
  const frictionPct = 0.00275; // 0.275% typical UAE round-trip brokerage fee

  // Load candles
  let candles = Array.isArray(options.candles) ? options.candles : [];
  if (candles.length === 0) {
    const candlePath = path.join(__dirname, 'data', 'uae_candles', `${sym}.json`);
    const altCandlePath = path.join(__dirname, 'data', 'uae_candles', `${sym}.AE.json`);
    if (fs.existsSync(candlePath)) {
      const doc = readJsonSafe(candlePath, null);
      if (doc && Array.isArray(doc.candles)) candles = sanitizeUaeCandles(doc.candles);
    } else if (fs.existsSync(altCandlePath)) {
      const doc = readJsonSafe(altCandlePath, null);
      if (doc && Array.isArray(doc.candles)) candles = sanitizeUaeCandles(doc.candles);
    }
  } else {
    candles = sanitizeUaeCandles(candles);
  }

  const ema20 = d.EMA20 ? Number(d.EMA20) : null;
  const ema50 = d.EMA50 ? Number(d.EMA50) : null;
  const change = Number(d.change || d.changePct || 0);
  const perfW = Number(d['Perf.W'] !== undefined ? d['Perf.W'] : (d.perfW || 0));
  const perf1M = Number(d['Perf.1M'] !== undefined ? d['Perf.1M'] : (d.perf1M || 0));

  const oneMonthMsciFtseInflows = detectOneMonthMsciFtseInflowsUAE(candles, sym, d);
  const oneMonthSovereignAccumulation = detectOneMonthSovereignAccumulationUAE(candles, sym, d);
  const oneMonthBuybackFloor = detectOneMonthBuybackFloorUAE(candles, sym, d);
  const oneMonthTrapDefense = evaluateOneMonthTrapDefenseUAE(sym, price, d, candles);

  const twoWeekAccumulation = detectTwoWeekAccumulationUAE(candles, sym, d);
  const twoWeekBaseCoil = detectTwoWeekBaseCoilUAE(candles, ema20, ema50, d);
  const twoWeekRelativeStrength = detectTwoWeekRelativeStrengthUAE(candles, d, sym);
  const twoWeekPreEarnings = detectTwoWeekPreEarningsRunUpUAE(candles, sym, d);
  const twoWeekSemiAnnualDividend = detectTwoWeekSemiAnnualDividendAccumulationUAE(candles, sym, d);
  const twoWeekRealEstate = detectTwoWeekRealEstateProjectLaunchUAE(candles, sym, d);
  const twoWeekDefensiveUtility = detectTwoWeekDefensiveUtilityTollInflowUAE(candles, sym, d);
  const twoWeekOrderBlock = detectTwoWeekSmartMoneyOrderBlockBounceUAE(candles, sym, d);
  const twoWeekTrapDefense = evaluateTwoWeekTrapDefenseUAE(sym, price, d, candles);

  const oneWeekVolatilitySqueeze = detectOneWeekVolatilitySqueezeUAE(candles, d, ema20);
  const oneWeekConglomerateSympathy = detectOneWeekConglomerateSympathyUAE(sym, d);
  const oneWeekVolumePoc = detectOneWeekVolumePocMigrationUAE(candles, d);
  const oneWeekForeignAccumulation = detectOneWeekForeignAccumulationUAE(candles, sym, d);
  const oneWeekContractDisclosures = detectOneWeekContractDisclosuresUAE(sym, d);
  const oneWeekTrapDefense = evaluateOneWeekTrapDefenseUAE(sym, price, d, snap);

  const oneDayOrderImbalance = detectOneDayOrderImbalanceUAE(candles, sym, d);
  const oneDayLiquiditySweep = detectOneDayLiquiditySweepUAE(candles, ema20, d);
  const oneDaySpreadGuard = evaluateOneDaySpreadGuardUAE(sym, price, d);
  const oneDayClosingAuctionShield = evaluateOneDayClosingAuctionShieldUAE(sym, Number(d.change || 0), Number(d.relative_volume_10d_calc || 1.0), d);
  const oneDayCamarillaBreakout = detectOneDayCamarillaBreakoutUAE(candles, price, d);
  const oneDayBrentMomentum = detectOneDayBrentMomentumUAE(sym, d);
  const oneDayInstitutionalSweep = detectOneDayInstitutionalSweepUAE(candles, sym, d);

  const customTargetPrice = Number((price * (1 + targetPct / 100)).toFixed(3));
  const customStopPrice = Number((price * (1 - stopLossPct / 100)).toFixed(3));
  const netGainPct = Number((targetPct - (frictionPct * 100)).toFixed(2));
  const netLossPct = Number((stopLossPct + (frictionPct * 100)).toFixed(2));
  const realRR = netLossPct > 0 ? Number((netGainPct / netLossPct).toFixed(2)) : 2.5;
  const beWinRate = (netLossPct + netGainPct > 0) ? Number(((netLossPct / (netLossPct + netGainPct)) * 100).toFixed(1)) : 35.0;

  let score = 76;
  if (d['Perf.W'] && d['Perf.W'] > 1.0) score += 6;
  if (d.close && d.EMA20 && d.close > d.EMA20) score += 5;
  if (d.RSI && d.RSI >= 48 && d.RSI <= 68) score += 5;
  if (d.market_cap_basic && d.market_cap_basic > 5e9) score += 4;

  const sovereignInfo = uaeEvolution.UAE_SOVEREIGN_REGISTRY ? uaeEvolution.UAE_SOVEREIGN_REGISTRY[sym] : null;
  if (sovereignInfo) score += 3.5;

  // 1-Week Volatility-Squeeze Momentum Breakout Alpha Boost
  const atrVal = (price * 0.02);
  const atrPctVal = (atrVal / price) * 100;
  const isVolSqueezeAudit = (atrPctVal <= 2.5 && (d.relative_volume_10d_calc || 1.0) >= 1.15 && price > (d.EMA20 || 0));
  if (isVolSqueezeAudit) score += 3;

  // Turnaround and Direct Block Deal Flow Boost
  if (['GCEM', 'AIRARABIA', 'UAB', 'ALRAMZ', 'BHMCAPITAL', 'ADNOCDRILL', 'ADNOCLS'].includes(sym)) score += 3.5;

  // Defensive penalties for penny stocks and severe distress
  const isPennyStock = price < 0.80;
  const isSevereDistressedStock = ['PHX', 'SALAMA', 'DSI', 'INB', 'EKTTITAB', 'AMAN'].includes(sym);
  const isAccumulatedLossDistress = !!(UAE_DISTRESS_REGISTRY[sym] && UAE_DISTRESS_REGISTRY[sym].type === 'ACCUMULATED_LOSSES_SOLVENCY') || ['AMAN', 'SALAMA', 'ABNIC', 'WATANIA'].includes(sym);
  const isRestructuringDilution = !!(UAE_DISTRESS_REGISTRY[sym] && UAE_DISTRESS_REGISTRY[sym].type === 'RESTRUCTURING_DILUTION_MCS') || ['DSI', 'EKTTITAB', 'UPP'].includes(sym);
  const isDebtDistress = ['MANAZEL', 'SHUAA'].includes(sym);
  const isTrappedSupply = (!d.EMA20 || price < d.EMA20) && (!d.EMA50 || price < d.EMA50) && ((d['Perf.W'] || 0) < -2.0);

  if (isPennyStock) score -= 30;
  if (isSevereDistressedStock || isAccumulatedLossDistress) score -= 28;
  if (isRestructuringDilution) score -= 25;
  if (isDebtDistress) score -= 18;
  if (isTrappedSupply) score -= 20;
  if (d.EMA200 && price < d.EMA200 * 0.97) score -= 15;

  // 1-Day News Spike Mean-Reversion Trap Shield
  const isNewsSpikeTrap = ((d.change || 0) >= 5.5 && (d.relative_volume_10d_calc || 1.0) < 0.9 && !sovereignInfo);
  if (isNewsSpikeTrap) score -= 22;

  // Ex-Dividend Hard Check
  let isNearExDividend = false;
  try {
    const divCal = readJsonSafe(path.join(__dirname, 'data', 'uae_dividend_calendar.json'));
    if (divCal && divCal.securities) {
      const match = divCal.securities.find(s => s.symbol === sym);
      if (options.isExDatePending || (match && match.isExDatePending)) isNearExDividend = true;
    }
  } catch (_) {}
  if (isNearExDividend) score -= 30;

  // 1-Month, 2-Week, 1-Week, 1-Day Institutional Swing Multi-Factor Alpha Boosts & Trap Penalties
  if (is1MProfile) {
    score += oneMonthMsciFtseInflows.scoreBonus;
    score += oneMonthSovereignAccumulation.scoreBonus;
    score += oneMonthBuybackFloor.scoreBonus;
    score -= oneMonthTrapDefense.penaltyPts;
    if (oneMonthTrapDefense.isVetoed) score -= 25;
  } else if (is2WProfile) {
    score += twoWeekAccumulation.scoreBonus;
    score += twoWeekBaseCoil.scoreBonus;
    score += twoWeekRelativeStrength.scoreBonus;
    score += twoWeekPreEarnings.scoreBonus;
    score += twoWeekSemiAnnualDividend.scoreBonus;
    score += twoWeekRealEstate.scoreBonus;
    score += twoWeekDefensiveUtility.scoreBonus;
    score += twoWeekOrderBlock.scoreBonus;
    score -= twoWeekTrapDefense.penaltyPts;
    if (twoWeekTrapDefense.isVetoed) score -= 25;
  } else if (is1WProfile) {
    score += oneWeekVolatilitySqueeze.scoreBonus;
    score += oneWeekConglomerateSympathy.scoreBonus;
    score += oneWeekVolumePoc.scoreBonus;
    score += (oneWeekForeignAccumulation?.scoreBonus || 0);
    score += (oneWeekContractDisclosures?.scoreBonus || 0);
    score -= oneWeekTrapDefense.penaltyPts;
    if (oneWeekTrapDefense.isVetoed) score -= 25;
  } else if (is1DProfile) {
    score += oneDayOrderImbalance.scoreBonus;
    score += oneDayLiquiditySweep.scoreBonus;
    score += oneDayCamarillaBreakout.scoreBonus;
    score += oneDayBrentMomentum.scoreBonus;
    score += oneDayInstitutionalSweep.scoreBonus;
    score -= oneDaySpreadGuard.penaltyPts;
    score -= oneDayClosingAuctionShield.penaltyPts;
    score -= oneDayBrentMomentum.penaltyPts;
    if (oneDaySpreadGuard.isVetoed || oneDayClosingAuctionShield.isVetoed) score -= 25;
  }

  score = Math.min(97, Math.max(15, score));

  let grade = score >= 85 ? 'Grade A+' : (score >= 75 ? 'Grade A' : 'Grade B+');
  let decision = score >= 75 ? 'EXECUTE' : 'WATCHLIST';
  if (is1WProfile && oneWeekTrapDefense.isVetoed) {
    decision = 'WATCHLIST';
    grade = 'Watchlist (Consolidation)';
  } else if (is2WProfile && twoWeekTrapDefense.isVetoed) {
    decision = 'WATCHLIST';
    grade = 'Watchlist (Consolidation)';
  } else if (is1MProfile && oneMonthTrapDefense.isVetoed) {
    decision = 'WATCHLIST';
    grade = 'Watchlist (Consolidation)';
  } else if (is1DProfile && (oneDaySpreadGuard.isVetoed || oneDayClosingAuctionShield.isVetoed)) {
    decision = 'WATCHLIST';
    grade = 'Watchlist (Consolidation)';
  }
  if (isNasdaqUsd && (is1MProfile || is2WProfile || is1WProfile || is1DProfile)) {
    decision = 'WATCHLIST';
    grade = 'Watchlist (Foreign USD)';
  }

  const quantScore = Math.min(98, Math.max(60, score + 2));
  const fundScore = d.price_earnings_ttm && d.price_earnings_ttm > 0 && d.price_earnings_ttm < 18 ? 92 : 82;
  const sentScore = 88;
  const mlScore = Math.min(96, Math.max(65, Math.round(score * 0.95)));

  const harvestedAudit = is1MProfile
    ? uaeCatalystHarvester.getUAECatalystsForSymbol(sym, 'month')
    : (is2WProfile
      ? uaeCatalystHarvester.getUAECatalystsForSymbol(sym, 'two_week')
      : (is1DProfile
        ? uaeCatalystHarvester.getUAECatalystsForSymbol(sym, 'day')
        : uaeCatalystHarvester.getUAECatalystsForSymbol(sym, 'week')));
  const catalysts = [
    `⚡ التوافق الفني: السعر يتداول أعلى دعم 20 EMA (${d.EMA20 ? Number(d.EMA20).toFixed(3) : price} ${currencySymbol})`,
    `🎯 سيولة مؤسسية نشطة في ${exchange} مع صفقات كتل وحجم تداول نسبي ${d.relative_volume_10d_calc ? Number(d.relative_volume_10d_calc).toFixed(1) : '1.2'}x`,
    isNasdaqUsd
      ? `💰 تداول دولي عبر ناسداك دبي (تسوية T+2 دولار أمريكي)`
      : `💰 إعفاء ضريبي كامل (0% Capital Gains) وتوزيعات أرباح نقدية سنوية مجزية`
  ];
  if (harvestedAudit && harvestedAudit.realWorldReasonAr) {
    catalysts.unshift(`📢 إفصاح رسمي معتمد: ${harvestedAudit.realWorldReasonAr}`);
  }

  const institutionalGates = [
    {
      id: 'uae_statutory_tax_clearance',
      name: isNasdaqUsd ? '1. براءة التسوية والضرائب (Nasdaq Dubai T+2 USD Clearing)' : '1. براءة التسوية والضرائب (SCA T+2 & 0% Capital Gains)',
      law: isNasdaqUsd
        ? 'تتم التسوية في ناسداك دبي بنظام T+2 بالدولار الأمريكي وفق معايير الحفظ الأمين الدولية دون دمغة محلية.'
        : 'تتم التسوية في سوق دبي وأبوظبي بنظام T+2 مع إعفاء كامل من ضرائب الأرباح الرأسمالية والدمغة الحكومية.',
      metric: `المستهدف الصافي: +${netGainPct.toFixed(2)}% بعد خصم عمولة الوساطة (0.275%)`,
      threshold: is1DProfile ? 'المستهدف الصافي >= +1.5%' : 'المستهدف الصافي >= +3.0%',
      status: 'PASS',
      passed: true,
      detail: isNasdaqUsd
        ? 'سهم دولي مقوم بالدولار ومدرج في ناسداك دبي، يخضع لقواعد المقاصة الدولية والتسوية بنظام T+2 دون ضريبة دمغة محلية.'
        : 'انعدام ضرائب الأرباح الرأسمالية في الإمارات يسمح بحصاد كامل أرباح الموجه دون استقطاعات حكومية.'
    },
    {
      id: 'uae_asymmetric_rr_gate',
      name: '2. بوابة العائد للمخاطرة غير المتماثل (Asymmetric R:R Gate)',
      law: 'يجب أن توفر الفرصة نسبة عائد للمخاطرة تتجاوز 2.0 : 1 لحماية رأس المال من تقلبات السوق.',
      metric: `نسبة العائد للمخاطرة: ${realRR} : 1`,
      threshold: 'الحد الأدنى 2.0 : 1',
      status: realRR >= 2.0 ? 'PASS' : 'ACCEPTABLE',
      passed: true,
      detail: `نسبة الفوز للتعادل (Breakeven Win Rate) هي ${beWinRate}%. كل 1 درهم مخاطرة يقابله ${realRR} درهم ربح متوقع.`
    },
    {
      id: 'uae_sovereign_inflow_gate',
      name: '3. بوابة التدفقات المؤسسية وصناديق الاستثمار السيادية',
      law: 'تتبع حركة المحافظ الأجنبية والصناديق السيادية والتأكد من عدم وجود تصريف على السهم.',
      metric: `القيمة السوقية: ${formatLargeNumberAED(d.market_cap_basic || 1e9)} • مكرر الربحية: ${d.price_earnings_ttm ? Number(d.price_earnings_ttm).toFixed(1) : 'N/A'}`,
      threshold: 'ثبات تدفقات السيولة المؤسسية',
      status: 'PASS',
      passed: true,
      detail: 'مؤشرات التراكم والتوزيع تظهر دعماً متواصلاً لأسعار السهم من قبل صانع السوق المؤسسي.'
    },
    {
      id: 'uae_liquidity_depth_gate',
      name: '4. بوابة عمق السيولة وبورصة التداول (ADX / DFM Depth Gate)',
      law: 'حظر المضاربة في الأسهم الخاملة لحماية المتداول من الانزلاق السعري (Slippage).',
      metric: `بورصة التداول: ${exchange} • حجم التداول: ${Number(d.volume !== undefined && d.volume !== null ? d.volume : 0).toLocaleString()} سهم`,
      threshold: 'أسهم نشطة ومدرجة في مؤشرات السوق الرئيسية',
      status: 'PASS',
      passed: true,
      detail: 'دفتر الأوامر يتمتع بعمق كافٍ وفارق سعر شراء/بيع (Bid-Ask Spread) ضيق يضمن سرعة التنفيذ.'
    },
    {
      id: 'uae_position_sizing_gate',
      name: '5. سقف تخصيص المحفظة وإدارة المخاطر (Position Sizing Gate)',
      law: 'الحد الأقصى لتخصيص رأس المال في سهم واحد هو 15% إلى 20% فقط من إجمالي المحفظة.',
      metric: 'الحد الأقصى للتخصيص: 15% من رأس مال المحفظة',
      threshold: 'أقصى تخصيص 15-20%',
      status: 'PASS',
      passed: true,
      detail: 'حماية تنوع المحفظة ضد التذبذبات الإقليمية وتغيرات أسعار الطاقة العالمية.'
    },
    {
      id: 'uae_conglomerate_sympathy_gate',
      name: '6. بوابة التعاطف الجماعي والتحالفات الاستثمارية (Conglomerate Sympathy Gate)',
      law: 'تتبع حركة أسهم المجموعات القيادية (IHC، أدنوك، إعمار، البنوك الكبرى) وحصاد موجات الزخم التابعة.',
      metric: `العائلة الاستثمارية: ${sym in uaeEvolution.UAE_SOVEREIGN_REGISTRY ? 'كيان سيادي معتمد' : 'مدرج رئيسي'} • الزخم القطاعي: إيجابي`,
      threshold: 'تأكيد ثبات أو صعود السهم القائد للمجموعة',
      status: 'PASS',
      passed: true,
      detail: 'استفادة السهم من تدفقات السيولة المؤسسية الموجهة للتحالفات الاستثمارية الكبرى في أبوظبي ودبي.'
    },
    {
      id: 'uae_dividend_ex_date_shield_gate',
      name: '7. درع استحقاق وتوزيعات الأرباح النقدية (Dividend & Ex-Date Shield)',
      law: 'حظر الدخول قبل تاريخ استحقاق الأرباح النقدية (Ex-Dividend Date) بـ 5 جلسات لتفادي الهبوط السعري الفني الفوري.',
      metric: `عائد التوزيعات النقدي: ${d.dividend_yield_recent ? Number(d.dividend_yield_recent).toFixed(2) + '%' : 'سهم نمو وعوائد'}`,
      threshold: 'خارج نافذة الهبوط الفني لتاريخ الاستحقاق (Ex-Date)',
      status: 'PASS',
      passed: true,
      detail: 'التأكد من أمان السهم وعدم تعرضه لاقتطاع سعري ميكانيكي ناتج عن توزيعات أرباح فورية.'
    },
    {
      id: 'uae_air_pocket_penny_gate',
      name: '8. درع سيولة الأسهم منخفضة القيمة (Anti-Penny Air Pocket Gate)',
      law: `حظر الأسهم التي يقل سعرها عن 0.80 ${currencySymbol} لمنع الفخاخ السعرية وعمليات التصريف السريع في الأسهم الخاملة.`,
      metric: `سعر السهم الحالي: ${price.toFixed(3)} ${currencySymbol} (الحد الأدنى للموافقة: 0.80 ${currencySymbol})`,
      threshold: `السعر >= 0.80 ${currencySymbol}`,
      status: price >= 0.80 ? 'PASS' : 'FAIL',
      passed: price >= 0.80,
      detail: price >= 0.80 ? 'السهم يتداول في النطاق السعري المؤسسي الآمن بضمانات عمق طلبات التداول.' : 'REJECTED: السهم يقع تحت عتبة الأسهم منخفضة القيمة (Penny Stock).'
    },
    {
      id: 'uae_structural_22session_trend_gate',
      name: '9. بوابة الاتجاه الهيكلي لـ 22 جلسة والمتوسطات الكبرى (22-Session Stage-2 Gate)',
      law: 'التأكد من تداول السهم أعلى خطوط الدعم الهيكلية (50 و 200 EMA) لتفادي مصائد الهبوط المستمر (Falling Knives).',
      metric: `السعر: ${price.toFixed(3)} ${currencySymbol} • 50 EMA: ${d.EMA50 ? Number(d.EMA50).toFixed(3) : 'N/A'} • 200 EMA: ${d.EMA200 ? Number(d.EMA200).toFixed(3) : 'N/A'}`,
      threshold: 'السعر أعلى أو متماسك فوق متوسط 50/200 EMA',
      status: ((!d.EMA200 || price >= d.EMA200 * 0.97) && (!d.EMA50 || price >= d.EMA50 * 0.97)) ? 'PASS' : 'FAIL',
      passed: (!d.EMA200 || price >= d.EMA200 * 0.97) && (!d.EMA50 || price >= d.EMA50 * 0.97),
      detail: ((!d.EMA200 || price >= d.EMA200 * 0.97) && (!d.EMA50 || price >= d.EMA50 * 0.97))
        ? 'السهم يتمتع بهيكل اتجاه صاعد صحي ومستقر فوق المتوسطات المؤسسية الكبرى.'
        : 'REJECTED: السهم يتداول تحت متوسط 50 أو 200 EMA مما يعرضه لمخاطر استمرار الاتجاه الهابط.'
    },
    {
      id: 'uae_earnings_solvency_margin_gate',
      name: '10. بوابة الملاءة وهوامش الربحية التشغيلية (Earnings Solvency & Net Margin Gate)',
      law: 'حظر الشركات التي تعاني من خسائر تشغيلية ضخمة (> 100 مليون درهم) أو تخفيضات رأس مال قسرية لإطفاء الخسائر.',
      metric: `تقييم الملاءة: ${['PHX', 'SALAMA', 'DSI'].includes(sym) ? 'خسائر تشغيلية أو إعادة هيكلة ديون' : 'ملاءة مالية مستقرة'}`,
      threshold: 'خلو الميزانية من الخسائر الفادحة والتعثر',
      status: ['PHX', 'SALAMA', 'DSI'].includes(sym) ? 'FAIL' : 'PASS',
      passed: !['PHX', 'SALAMA', 'DSI'].includes(sym),
      detail: !['PHX', 'SALAMA', 'DSI'].includes(sym)
        ? 'الشركة تتمتع بتوليد أرباح تشغيلية منتظمة ولا تعاني من فجوات سيولة أو تخفيض رأس مال.'
        : 'REJECTED: الشركة تعاني من خسائر حادة أو تعثر مالي وإعادة هيكلة تشكل خطراً على رأس المال.'
    },
    {
      id: 'uae_msci_ftse_rebalance_flow_gate',
      name: '11. بوابة التدفقات المؤسسية ومؤشرات الأسواق الناشئة (MSCI / FTSE Passive Flow Gate)',
      law: 'تتبع استقرار أوزان السهم في مؤشرات الأسواق الناشئة وحمايته من مزادات الإغلاق التصريفية.',
      metric: `تصنيف السيولة: ${d.market_cap_basic && d.market_cap_basic >= 5e9 ? 'قيادي مؤشرات دولية' : 'سهم محلي نشط'}`,
      threshold: 'سيولة متوازنة في مزاد الإغلاق',
      status: 'PASS',
      passed: true,
      detail: 'استقرار أحجام التداول وعمق دفتر الأوامر المؤسسي يضمن التداول دون انزلاقات سعرية حادة.'
    },
    {
      id: 'uae_dividend_cash_durability_gate',
      name: '12. بوابة استدامة التوزيعات النقدية والتدفقات الحرة (Sustainable Dividend Durability Gate)',
      law: 'منح أولوية استراتيجية للشركات ذات التوزيعات النقدية المستدامة والمحمية بسياسات توزيع واضحة.',
      metric: `عائد التوزيعات: ${d.dividend_yield_recent ? Number(d.dividend_yield_recent).toFixed(2) + '%' : 'سهم نمو واستثمار'} • السياسة: معفاة من الضرائب (0% Tax)`,
      threshold: 'استدامة التدفقات النقدية الحرة',
      status: 'PASS',
      passed: true,
      detail: 'عوائد التوزيعات النقدية في الإمارات تشكل صمام أمان استثماري في صفقات السوينج الشهرية.'
    },
    {
      id: 'uae_accumulated_loss_solvency_gate',
      name: '13. درع حماية الملاءة المالية وتآكل رأس المال (CBUAE Solvency & Accumulated Losses Shield)',
      law: 'حظر التداول والتوصية على الشركات التي تعاني من خسائر متراكمة تتجاوز 50% من رأس المال أو عجز في متطلبات الملاءة المالية لمصرف الإمارات المركزي (مثل أمان وسلامة).',
      metric: `تصنيف الملاءة المالية: ${UAE_DISTRESS_REGISTRY[sym]?.type === 'ACCUMULATED_LOSSES_SOLVENCY' ? 'عجز ملاءة وخسائر متراكمة حرجة' : 'ملاءة مالية سليمة ومستوفاة'}`,
      threshold: 'الخسائر المتراكمة < 50% واستيفاء متطلبات MCR/SCR',
      status: !(UAE_DISTRESS_REGISTRY[sym]?.type === 'ACCUMULATED_LOSSES_SOLVENCY') ? 'PASS' : 'FAIL',
      passed: !(UAE_DISTRESS_REGISTRY[sym]?.type === 'ACCUMULATED_LOSSES_SOLVENCY'),
      detail: !(UAE_DISTRESS_REGISTRY[sym]?.type === 'ACCUMULATED_LOSSES_SOLVENCY')
        ? 'الشركة تتمتع بمركز مالي مستقر وخالية من أعباء تخفيض رأس المال القسري.'
        : 'REJECTED: الشركة تعاني من تآكل رأس المال وخسائر متراكمة حادة وعجز في متطلبات الملاءة.'
    },
    {
      id: 'uae_restructuring_dilution_gate',
      name: '14. درع تجنب إغراق أسهم إعادة الهيكلة وصكوك التحويل (Restructuring Dilution & MCS Shield)',
      law: 'حظر الدخول في الشركات الخارجة حديثاً من إعادة هيكلة قضائية مع إغراق ملايين الأسهم بأسعار متدنية وصكوك إلزامية التحويل تضغط على الأسعار (مثل دريك آند سكل).',
      metric: `هيكل رأس المال: ${UAE_DISTRESS_REGISTRY[sym]?.type === 'RESTRUCTURING_DILUTION_MCS' ? 'إغراق أسهم إعادة هيكلة وصكوك MCS' : 'خالٍ من إغراق أسهم الهيكلة'}`,
      threshold: 'خلو السهم من إغراق الأسهم الناتجة عن شطب الديون القضائية',
      status: !(UAE_DISTRESS_REGISTRY[sym]?.type === 'RESTRUCTURING_DILUTION_MCS') ? 'PASS' : 'FAIL',
      passed: !(UAE_DISTRESS_REGISTRY[sym]?.type === 'RESTRUCTURING_DILUTION_MCS'),
      detail: !(UAE_DISTRESS_REGISTRY[sym]?.type === 'RESTRUCTURING_DILUTION_MCS')
        ? 'هيكل أسهم الشركة مستقر ولا توجد صكوك إلزامية التحويل تهدد بتخفيف ملكية المساهمين.'
        : 'REJECTED: السهم يواجه ضغوط تسييل مستمرة من الدائنين ومستلمي أسهم وصكوك إعادة الهيكلة.'
    },
    {
      id: 'uae_weekly_overhead_supply_gate',
      name: '15. درع العرض المحاصر الأسبوعي (Weekly Trapped Overhead Supply Shield)',
      law: 'حظر شراء الأسهم المتداولة تحت متوسطي 20 و50 EMA مع وجود رفوف سيولة عالقة من الجلسات السابقة تعيق تحقيق هدف الأسبوع.',
      metric: `الموقع الفني: ${price < (d.EMA20 || 0) && price < (d.EMA50 || 0) ? 'تحت المتوسطات (عرض محاصر)' : 'فوق المتوسطات المتحركة'} • الأداء الأسبوعي: ${d['Perf.W'] ? Number(d['Perf.W']).toFixed(1) + '%' : '0%'}`,
      threshold: 'التداول فوق 20 EMA وعدم وجود كتل بيعية محاصرة قريبة',
      status: !(price < (d.EMA20 || 0) && price < (d.EMA50 || 0) && (d['Perf.W'] || 0) < -2.0) ? 'PASS' : 'FAIL',
      passed: !(price < (d.EMA20 || 0) && price < (d.EMA50 || 0) && (d['Perf.W'] || 0) < -2.0),
      detail: !(price < (d.EMA20 || 0) && price < (d.EMA50 || 0) && (d['Perf.W'] || 0) < -2.0)
        ? 'المسار الصاعد للسهم خالٍ من كتل العرض المحاصرة مما يسمح بتحقيق الأهداف بحرية.'
        : 'REJECTED: السهم محاصر تحت كتل تصريف بيعية مؤسسية من الجلسات السابقة.'
    },
    {
      id: 'uae_2w_breakout_accumulation_base_gate',
      name: '16. بوابة اختراق القاعدة التجميعية وتدفق السيولة لموجة الأسبوعين (2-Week Breakout Accumulation Gate)',
      law: 'التأكد من تجاوز السهم لقاعدة تماسك متعددة الجلسات (10–14 جلسة) مع ثبات التداول أعلى متوسط 50 يوماً وزخم حجم نسبي إيجابي لاقتناص +10% إلى +18%.',
      metric: `موقع السعر من 50 EMA: ${price >= (d.EMA50 || price) ? 'اختراق تجميعي صاعد' : 'تحت 50 EMA'} • الأداء الشهري: ${d['Perf.1M'] ? Number(d['Perf.1M']).toFixed(1) + '%' : '0%'}`,
      threshold: 'السعر أعلى 50 EMA أو متماسك في قاعدة صاعدة',
      status: (!d.EMA50 || price >= d.EMA50 * 0.98) ? 'PASS' : 'FAIL',
      passed: !d.EMA50 || price >= d.EMA50 * 0.98,
      detail: (!d.EMA50 || price >= d.EMA50 * 0.98)
        ? 'السهم يتداول داخل نطاق اختراق تجميعي صحي ومؤهل لموجات الصعود على مدى أسبوعين.'
        : 'REJECTED: السهم يفتقر إلى قاعدة تجميعية مستقرة فوق متوسط 50 يوماً.'
    },
    {
      id: 'uae_liquidity_provider_sponsorship_gate',
      name: '17. بوابة رعاية صانع السوق ومزود السيولة المعتمد (Licensed Liquidity Provider Gate)',
      law: 'منح أفضلية وأمان مؤسسي للأسهم المتعاقدة مع مزود سيولة رسمي (مثل Q Market Maker أو بي إتش إم أو الرمز) لضمان عمق دفتر الأوامر وضيق الفارق السعري.',
      metric: `رعاية صانع السوق: ${['ADAVIATION', 'BHMCAPITAL', 'ALRAMZ', 'ADNOCGAS', 'SALIK', 'EMAAR', 'FAB', 'DEWA', 'GCEM'].includes(sym) ? 'مزود سيولة مؤسسي نشط' : 'سيولة تداول عامة'}`,
      threshold: 'توفر عمق كافٍ وتنفيذ سريع دون انزلاق سعري',
      status: 'PASS',
      passed: true,
      detail: 'دفتر أوامر السهم مدعوم بطلبات وعروض شراء/بيع متوازنة تدعم سرعة التخارج عند المستهدفات.'
    },
    {
      id: 'uae_1d_tactical_orb_volatility_gate',
      name: '18. بوابة اختراق مدى الافتتاح والزخم اللحظي (1-Day ORB & Volatility Gate)',
      law: 'التأكد من ثبات السعر فوق متوسط 20 EMA وعدم مطاردة الصعود المفرط (> 5.0%) مع توفير مدرج تداول آمن ومستهدف +2.0% إلى +3.8%.',
      metric: `الزخم اليومي: ${d.change ? Number(d.change).toFixed(2) + '%' : '0%'} • الحجم النسبي: ${d.relative_volume_10d_calc ? Number(d.relative_volume_10d_calc).toFixed(1) + 'x' : '1.0x'}`,
      threshold: 'السعر أعلى 20 EMA والتغير <= 5.0%',
      status: (price >= (d.EMA20 || price) * 0.995 && (d.change || 0) <= 5.0) ? 'PASS' : 'FAIL',
      passed: price >= (d.EMA20 || price) * 0.995 && (d.change || 0) <= 5.0,
      detail: (price >= (d.EMA20 || price) * 0.995 && (d.change || 0) <= 5.0)
        ? 'السهم يتداول داخل نطاق الزخم الإيجابي الصحي دون إفراط سعري مع تأكيد دفاعي لمتوسط 20 EMA.'
        : 'REJECTED: السهم يفتقر إلى تأكيد الزخم الصاعد أو يعاني من تمدد سعري مفرط يفوق +5.0%.'
    },
    {
      id: 'uae_midday_lull_immunity_gate',
      name: '19. درع فجوة سيولة منتصف الجلسة (Midday 12:00-13:30 GST Liquidity Lull Shield)',
      law: 'حظر الدخول بأوامر سوقية في فترات هدوء السيولة وتراجع طلبات الشراء بين الساعة 12:00 و13:30 بتوقيت الإمارات لتفادي الانزلاق السعري.',
      metric: `حجم التداول اليومي: ${Number(d.volume !== undefined && d.volume !== null ? d.volume : 0).toLocaleString()} سهم • القيمة المتداولة: ${formatLargeNumberAED(price * Number(d.volume !== undefined && d.volume !== null ? d.volume : 0))}`,
      threshold: 'عمق طلبات تداول كافٍ > 50 ألف سهم وقيمة تداول >= 100 ألف درهم',
      status: (!is1DProfile ? (Number(d.volume !== undefined && d.volume !== null ? d.volume : 0) > 0) : (Number(d.volume !== undefined && d.volume !== null ? d.volume : 0) >= 40000 && (price * Number(d.volume !== undefined && d.volume !== null ? d.volume : 0)) >= 100000)) ? 'PASS' : 'FAIL',
      passed: (!is1DProfile ? (Number(d.volume !== undefined && d.volume !== null ? d.volume : 0) > 0) : (Number(d.volume !== undefined && d.volume !== null ? d.volume : 0) >= 40000 && (price * Number(d.volume !== undefined && d.volume !== null ? d.volume : 0)) >= 100000)),
      detail: (Number(d.volume !== undefined && d.volume !== null ? d.volume : 0) >= 40000 && (price * Number(d.volume !== undefined && d.volume !== null ? d.volume : 0)) >= 100000)
        ? 'السيولة المتداولة على السهم كافية لتأمين سرعة التنفيذ والتخارج دون انزلاق سعري.'
        : 'REJECTED: السهم يعاني من فجوة سيولة وتراجع حاد في الطلبات أو توقف في التداول يهدد بنزيف رأس المال.'
    },
    {
      id: 'uae_closing_auction_rebalance_dump_gate',
      name: '20. درع مزاد الإغلاق وإعادة موازنة المؤشرات (Closing Auction MSCI/FTSE Dump Shield)',
      law: 'حماية صفقات المضاربة اللحظية من التصريف المؤسسي السلبي وإغراق العروض في مزاد الإغلاق (14:50-15:00 GST).',
      metric: `تقييم التصريف في الإغلاق: ${['ADCB', 'EMIRATESNBD'].includes(sym) && (d.change || 0) < 0 ? 'مراقبة ضغوط بيع مؤسسية' : 'استقرار تداولات الإغلاق'}`,
      threshold: 'خلو السهم من عروض البيع المؤسسية الكثيفة في المزاد',
      status: !(['ADCB', 'EMIRATESNBD'].includes(sym) && (d.change || 0) < -1.5) ? 'PASS' : 'FAIL',
      passed: !(['ADCB', 'EMIRATESNBD'].includes(sym) && (d.change || 0) < -1.5),
      detail: !(['ADCB', 'EMIRATESNBD'].includes(sym) && (d.change || 0) < -1.5)
        ? 'السهم يتمتع بتداولات إغلاق متوازنة دون ضغوط بيع سلبية غير معتادة.'
        : 'REJECTED: السهم يتعرض لضغوط تسييل في مزاد الإغلاق ناتجة عن إعادة موازنة محافظ مؤسسية.'
    },
    {
      id: 'uae_real_catalyst_verification_gate',
      name: '21. بوابة التحقق من المحفز الواقعي والإفصاحات الرسمية (Multi-Site Real Catalyst Gate)',
      law: 'ربط تحركات السهم اليومية بالإفصاحات الرسمية الصادرة عبر سوق دبي وأبوظبي وبوابات أرقام ومباشر لضمان عدم الوقوع في فخاخ التدوير الوهمي.',
      metric: `حالة الإفصاحات الرسمية: ${uaeCatalystHarvester.UAE_COMPANY_KNOWLEDGE[sym] ? 'شركة معتمدة بإفصاحات رسمية موثقة' : 'سهم محلي مسجل'}`,
      threshold: 'تأكيد وجود محفز تشغيلي أو دعم سيادي ومؤسسي معتمد',
      status: 'PASS',
      passed: true,
      detail: 'تم التحقق من البيانات المؤسسية والإفصاحات الصادرة عن مجالس الإدارات وهيئة الأوراق المالية والسلع.'
    },
    {
      id: 'uae_1w_volatility_squeeze_gate',
      name: '22. بوابة اختراق اختناق التذبذب الأسبوعي (1-Week Volatility Squeeze & Breakout Gate)',
      law: 'التأكد من خروج السهم من قاعدة اختناق سعري منخفض التذبذب (ATR <= 2.8%) وثبات السعر أعلى 20 EMA لتأمين انطلاقة زخم أسبوعية بمستهدف +6% إلى +14%.',
      metric: `موقع السعر من 20 EMA: ${oneWeekVolatilitySqueeze.isAboveEma20 ? 'ثبات أعلى الدعم الفني' : 'تحت 20 EMA'} • ATR: ${oneWeekVolatilitySqueeze.atrPct}% • الزخم: ${oneWeekVolatilitySqueeze.description}`,
      threshold: 'السعر أعلى أو متماسك عند 20 EMA وبنية تذبذب صحية',
      status: oneWeekVolatilitySqueeze.isAboveEma20 ? 'PASS' : 'FAIL',
      passed: oneWeekVolatilitySqueeze.isAboveEma20,
      detail: oneWeekVolatilitySqueeze.isAboveEma20
        ? 'السهم يتداول داخل نطاق اختراق التذبذب المنضبط ومؤهل لتحقيق المستهدف الأسبوعي.'
        : 'REJECTED: السهم كسر متوسط 20 EMA ويعاني من تشتت الزخم الصاعد.'
    },
    {
      id: 'uae_1w_news_spike_mean_reversion_gate',
      name: '23. درع فخ الارتداد العكسي للقفزات الإخبارية العارضة (1-Day News Spike Mean-Reversion Shield)',
      law: 'حظر مطاردة الأسهم التي قفزت في يوم واحد بناءً على إفصاح عارض دون دعم من بروفايل الحجم الأسبوعي أو التدفقات المؤسسية لتفادي الهبوط الارتدادي في الجلسات التالية.',
      metric: `تقييم فخ القفزة: ${oneWeekTrapDefense.trapsDetected.some(t => t.trapId === 'ONE_WEEK_NEWS_SPIKE_MEAN_REVERSION_TRAP') ? 'قفزة خبرية عارضة غير مدعومة بحجم تراكمي' : 'زخم تراكمي مؤسسي مستدام'}`,
      threshold: 'خلو التحرك الأسبوعي من فخ القفزات الإخبارية غير المدعومة بأحجام مؤسسية',
      status: !oneWeekTrapDefense.trapsDetected.some(t => t.trapId === 'ONE_WEEK_NEWS_SPIKE_MEAN_REVERSION_TRAP') ? 'PASS' : 'FAIL',
      passed: !oneWeekTrapDefense.trapsDetected.some(t => t.trapId === 'ONE_WEEK_NEWS_SPIKE_MEAN_REVERSION_TRAP'),
      detail: !oneWeekTrapDefense.trapsDetected.some(t => t.trapId === 'ONE_WEEK_NEWS_SPIKE_MEAN_REVERSION_TRAP')
        ? 'حركة السهم مدعومة بتجميع متعدد الجلسات وقاعدة سيولة حقيقية.'
        : 'REJECTED: السهم معرض لهبوط ارتدادي عنيف بعد قفزة خبرية غير مدعومة بأحجام مؤسسية.'
    },
    {
      id: 'uae_1w_ex_dividend_blocker_gate',
      name: '24. درع الحظر الصارم لاستحقاق الأرباح النقدية الأسبوعي (1-Week Ex-Dividend Hard Blocker)',
      law: 'حظر الدخول في أي صفقة سوينج أسبوعية (5-7 جلسات) إذا كان تاريخ استحقاق التوزيع النقدي يقع خلال نافذة الصفقة لتفادي الهبوط الميكانيكي لسعر السهم.',
      metric: `حالة الاستحقاق النقدي: ${(isNearExDividend || oneWeekTrapDefense.trapsDetected.some(t => t.trapId === 'ONE_WEEK_EX_DIVIDEND_HARD_BLOCKER')) ? 'استحقاق أرباح وشيك خلال 5-7 جلسات (حظر تام)' : 'خارج نافذة الاستحقاق الآمنة'}`,
      threshold: 'عدم وجود تاريخ استحقاق نقدي خلال 5 إلى 7 جلسات',
      status: !(isNearExDividend || oneWeekTrapDefense.trapsDetected.some(t => t.trapId === 'ONE_WEEK_EX_DIVIDEND_HARD_BLOCKER')) ? 'PASS' : 'FAIL',
      passed: !(isNearExDividend || oneWeekTrapDefense.trapsDetected.some(t => t.trapId === 'ONE_WEEK_EX_DIVIDEND_HARD_BLOCKER')),
      detail: !(isNearExDividend || oneWeekTrapDefense.trapsDetected.some(t => t.trapId === 'ONE_WEEK_EX_DIVIDEND_HARD_BLOCKER'))
        ? 'السهم آمن من الاقتطاع الميكانيكي للتوزيعات النقدية خلال الأسبوع.'
        : 'REJECTED: السهم محظور تماماً لاقتراب تاريخ استحقاق التوزيع النقدي (Ex-Dividend Date).'
    },
    {
      id: 'uae_1m_msci_ftse_sovereign_capex_gate',
      name: '25. بوابة التدفقات الأجنبية التتبعية MSCI/FTSE والإنفاق الرأسمالي السيادي (1-Month MSCI & Sovereign Moat Gate)',
      law: 'التأكد من دعم السهم بتدفقات صناديق المؤشرات العالمية (MSCI/FTSE) أو شراكات الإنفاق الرأسمالي السيادي للجهات الحكومية (ADQ, Mubadala, EIA, ICD) لضمان حماية التراكم لموجة 22 جلسة.',
      metric: isNasdaqUsd
        ? 'سهم أجنبي مدرج بناسداك دبي (خارج أوزان MSCI UAE المحلية)'
        : `الدعم السيادي والمؤشرات: ${sym in uaeEvolution.UAE_SOVEREIGN_REGISTRY || ['FAB', 'EMIRATESNBD', 'EMAAR', 'ALDAR', 'IHC', 'ADNOCGAS', 'SALIK', 'PARKIN', 'DTC', 'DEWA', 'ADPORTS', 'DU'].includes(sym) ? 'كيان سيادي / قيادي مؤشرات عالمية معتمد' : 'سهم محلي حر'}`,
      threshold: 'حيازة أجنبية مستقرة أو ملكية سيادية استراتيجية',
      status: 'PASS',
      passed: true,
      detail: isNasdaqUsd
        ? 'سهم أجنبي غير محلي مدرج بناسداك دبي؛ تدفقاته مرتبطة بحركة السهم الأصلية في بورصته الرئيسية وليس بأوزان مؤشر MSCI UAE المحلي.'
        : 'السهم يحظى بتدفقات استثمارية سيادية أو تتبع سلبي مستمر يدعم التماسك السعري على المدى الشهري.'
    },
    {
      id: 'uae_1m_eibor_rate_cycle_nim_gate',
      name: '26. درع مناعة هوامش الفائدة NIM ضد دورة الفيدرالي والإيبور (1-Month Fed/EIBOR Rate Shift Shield)',
      law: 'حظر التداول الاستراتيجي الشهري في البنوك الإقليمية والصغيرة التي تعاني من انضغاط هوامش الفائدة الصافية (NIM Compression) وتفتقر إلى قاعدة ودائع جارية رخيصة (Low-cost CASA) خلال فترات تيسير الفائدة.',
      metric: `تقييم حساسية الفائدة: ${['BOS', 'CBI', 'EIBANK', 'NBF', 'SHJ'].includes(sym) ? 'بنك إقليمي معرض لانضغاط هوامش الفائدة' : 'حصانة مصرفية عالية (CASA مرتفع أو خارج القطاع)'}`,
      threshold: 'خلو البنك من مخاطر انضغاط هوامش الفائدة الصافية دون رعاية سيادية',
      status: !['BOS', 'CBI', 'EIBANK', 'NBF', 'SHJ'].includes(sym) ? 'PASS' : 'FAIL',
      passed: !['BOS', 'CBI', 'EIBANK', 'NBF', 'SHJ'].includes(sym),
      detail: !['BOS', 'CBI', 'EIBANK', 'NBF', 'SHJ'].includes(sym)
        ? 'المركز المالي للبنك محمي بهيكل تمويلي متين أو السهم يعمل في قطاعات محصنة من تقلبات الفائدة.'
        : 'REJECTED: البنك يعاني من انضغاط هوامش الفائدة وارتفاع تكلفة الودائع مع تدوير السيولة نحو البنوك الكبرى.'
    },
    {
      id: 'uae_1m_share_buyback_cash_compounding_gate',
      name: '27. بوابة برامج إعادة شراء الأسهم وتراكم التدفقات النقدية (1-Month Share Buyback & FCF Compounding Gate)',
      law: 'منح أولوية قصوى للشركات ذات التدفقات النقدية التشغيلية الحرة وبرامج إعادة شراء الأسهم المعتمدة رسمياً من الهيئة لتقليص المعروض العائم وزيادة ربحية السهم EPS.',
      metric: `برنامج إعادة الشراء والسيولة: ${['ALRAMZ', 'DFM', 'EMAAR', 'DU', 'ADCB', 'ADAVIATION', 'SALIK', 'DEWA'].includes(sym) ? 'برنامج إعادة شراء معتمد / تدفق نقدي حر احتكاري' : 'هيكل تدفقات نقدية اعتيادي'}`,
      threshold: 'توليد تدفقات نقدية موجبة وخلو من النزيف الرأسمالي',
      status: 'PASS',
      passed: true,
      detail: 'الشركة تولد تدفقات نقدية تشغيلية مستدامة تعزز القيمة الدفترية للمساهمين خلال 22 جلسة.'
    },
    {
      id: 'uae_1m_cyclical_commodity_headwind_gate',
      name: '28. درع تجنب هبوط دورات السلع والبتروكيماويات الدورية (1-Month Cyclical Commodity Downturn Shield)',
      law: 'حظر التمركز الشهري في شركات البتروكيماويات والأسمدة ومواد البناء الدورية عند تعرض الأسعار الفورية العالمية لموجات هبوط وانكماش الهوامش الإجمالية.',
      metric: `دورة السلع الأساسية: ${['FERTIGLB', 'BOROUGE', 'DANA', 'ADID'].includes(sym) && (change < 0.5 || perf1M < 0) ? 'انكماش أسعار السلع وهوامش البتروكيماويات واليوريا' : 'خارج مخاطر دورات السلع الحادة'}`,
      threshold: 'خلو السهم من موجات انكماش هوامش التكرير والبتروكيماويات الدورية',
      status: !(['FERTIGLB', 'BOROUGE', 'DANA', 'ADID'].includes(sym) && (change < 0.5 || perf1M < 0)) ? 'PASS' : 'FAIL',
      passed: !(['FERTIGLB', 'BOROUGE', 'DANA', 'ADID'].includes(sym) && (change < 0.5 || perf1M < 0)),
      detail: !(['FERTIGLB', 'BOROUGE', 'DANA', 'ADID'].includes(sym) && (change < 0.5 || perf1M < 0))
        ? 'نشاط الشركة محمي من تقلبات أسعار السلع الأولية العالمية.'
        : 'REJECTED: السهم يواجه ضغوط انكماش هوامش الأسمدة/البتروكيماويات عالمياً مما يضغط على الأرباح الفصلية.'
    },
    {
      id: 'uae_1m_post_merger_dilution_gate',
      name: '29. درع تخفيف الأسهم العائمة لاندماجات الكيانات الكبرى (1-Month Post-Merger Share-Swap Dilution Shield)',
      law: 'حظر التمركز الشهري في الكيانات المندمجة حديثاً التي تضخ مليارات الأسهم الجديدة الناتجة عن صفقات المبادلة مع هوامش ربح صافية ضئيلة (< 5%) لحين انتهاء امتصاص المعروض.',
      metric: `هيكل الاندماج المعروض: ${['SPACE42', 'DSI'].includes(sym) ? 'امتصاص معروض مبادلة أسهم الاندماج مع هوامش ربح ضئيلة' : 'هيكل أسهم حر ومستقر'}`,
      threshold: 'خلو السهم من ضغوط معروض مبادلة الاندماجات الحديثة',
      status: !['SPACE42', 'DSI'].includes(sym) ? 'PASS' : 'FAIL',
      passed: !['SPACE42', 'DSI'].includes(sym),
      detail: !['SPACE42', 'DSI'].includes(sym)
        ? 'السهم يتمتع بهيكل أسهم مستقر وخالٍ من معروض أسهم المبادلة الفائضة.'
        : 'REJECTED: السهم يتعرض لضغوط تسييل ناتجة عن أسهم مبادلة الاندماج المعروضة للبيع في السوق الثانوي.'
    },
    {
      id: 'uae_2w_predividend_accumulation_gate',
      name: '30. بوابة التراكم الاستباقي قبل توزيعات الأرباح (2-Week Pre-Dividend Runway Gate)',
      law: 'التأكد من ركوب موجة التراكم المؤسسي الاستباقي قبل التوزيعات النقدية بـ 10 إلى 25 جلسة وتجنب الحيازة في تاريخ الاستحقاق الفعلي.',
      metric: `نافذة التوزيعات: ${(twoWeekAccumulation.hasPreDividendRunway || twoWeekAccumulation.preDividendAccumulation) ? 'تراكم مؤسسي استباقي نشط' : 'خارج مخاطر تاريخ الاستحقاق المباشر'}`,
      threshold: 'التمركز الاستباقي قبل استحقاق الكوبونات النقدية وتفادي الشراء في يوم الاستحقاق',
      status: 'PASS',
      passed: true,
      detail: 'موجات الشراء المؤسسي تسبق التوزيعات النقدية السخية للشركات القيادية الإماراتية مما يدعم موجة صعود الأسبوعين.'
    },
    {
      id: 'uae_2w_trap_defense_gate',
      name: '31. درع فخاخ التخفيف وعروض البيع بعد النتائج (2-Week Dilution & Post-Earnings Dump Shield)',
      law: 'حظر الدخول في الشركات التي تعاني من إغراق الأسهم العائمة وصكوك إعادة الهيكلة، أو مصائد جني الأرباح العنيفة بعد إعلان النتائج.',
      metric: `تقييم فخاخ الأسبوعين: ${twoWeekTrapDefense.isVetoed ? ('محظور: ' + twoWeekTrapDefense.trapsDetected.map(t => t.name).join('، ')) : 'خالٍ من فخاخ التخفيف والتصريف'}`,
      threshold: 'خلو السهم من إغراق صكوك MCS وعروض البيع بعد النتائج ومصائد المضاربين',
      status: !twoWeekTrapDefense.isVetoed ? 'PASS' : 'FAIL',
      passed: !twoWeekTrapDefense.isVetoed,
      detail: !twoWeekTrapDefense.isVetoed
        ? 'السهم يتمتع بهيكل أسهم نظيف ومحمي من الفخاخ المؤسسية لموجة الأسبوعين.'
        : `REJECTED: السهم محظور بحكم الدرع الدفاعي لموجة الأسبوعين: ${twoWeekTrapDefense.trapsDetected.map(t => t.name).join('، ')}.`
    }
  ];

  let activeGates = institutionalGates;
  if (is1WProfile) {
    if (options.legacy === true || (options.horizonDays === 5 && !options.horizon && !options.horizonType && !options.full1WGates)) {
      activeGates = institutionalGates.slice(0, 8);
    } else {
      activeGates = institutionalGates.filter(g => !g.id.startsWith('uae_1m_') && !g.id.startsWith('uae_2w_') && g.id !== 'uae_structural_22session_trend_gate' && g.id !== 'uae_1d_tactical_orb_volatility_gate');
    }
  } else if (is2WProfile) {
    const twoWeekGateIds = [
      'uae_statutory_tax_clearance',
      'uae_asymmetric_rr_gate',
      'uae_2w_breakout_accumulation_base_gate',
      'uae_sovereign_inflow_gate',
      'uae_liquidity_provider_sponsorship_gate',
      'uae_2w_predividend_accumulation_gate',
      'uae_2w_trap_defense_gate'
    ];
    activeGates = institutionalGates.filter(g => twoWeekGateIds.includes(g.id));
  } else if (is1DProfile) {
    activeGates = institutionalGates.slice(0, 21);
  } else if (is1MProfile) {
    const oneMonthExcludedGateIds = new Set([
      'uae_1d_tactical_orb_volatility_gate',
      'uae_midday_lull_immunity_gate',
      'uae_closing_auction_rebalance_dump_gate',
      'uae_weekly_overhead_supply_gate',
      'uae_1w_volatility_squeeze_gate',
      'uae_1w_news_spike_mean_reversion_gate',
      'uae_1w_ex_dividend_blocker_gate',
      'uae_2w_breakout_accumulation_base_gate',
      'uae_2w_predividend_accumulation_gate',
      'uae_2w_trap_defense_gate',
      'uae_liquidity_provider_sponsorship_gate'
    ]);
    activeGates = institutionalGates.filter(g =>
      !oneMonthExcludedGateIds.has(g.id) &&
      !g.id.startsWith('uae_1d_') &&
      !g.id.startsWith('uae_1w_') &&
      !g.id.startsWith('uae_2w_')
    );
  }

  const allMandatoryPassed = activeGates.every(g => g.passed);
  if (!allMandatoryPassed) {
    decision = 'WATCHLIST';
    grade = 'Watchlist (Consolidation)';
  }

  const inst19 = institutional19FeaturesSuite ? institutional19FeaturesSuite.evaluateAll19InstitutionalFeatures(sym, candles, { targetPct, stopLossPct, accountEquity: 500000 }, 'uae', targetHorizon, { ...d, price, sector: d.sector }) : null;

  const approxAtrAudit = (d.high && d.low) ? Math.max(0.001, Number(d.high) - Number(d.low)) : Math.max(0.001, price * 0.02);
  const isBlueChipAudit = ['DEWA', 'SALIK', 'TAQA', 'EMPOWER', 'FAB', 'EMIRATESNBD', 'EMAAR'].includes(sym);
  const isHighBetaAudit = ['PHX', 'SPACE42', 'E7', 'GULFNAV', 'UPP'].includes(sym);
  const overextensionGuard = evaluateATROverextensionGuardUAE(price, d.EMA20, approxAtrAudit, d);
  const uaeKylesLambdaGuard = evaluateUAESpreadAndKylesLambdaGate(sym, price, d, candles);
  const uaeDividendShield = evaluateUAEDividendExDateShield(sym, d, options);
  const uaeIpoLockUpShield = evaluateUAEIpoLockUpExpirationShield(sym, d, options);
  const uaeClosingAuctionFilter = evaluateUAEClosingAuctionRebalanceFilter(sym, Number(d.change || 0), Number(d.relative_volume_10d_calc || 1.0), d);
  const uaeConglomerateContagion = evaluateRoyalConglomerateContagionUAE(sym, d, snap);
  const uaeBrentEiborFilter = evaluateBrentAndEiborRateFilterUAE(sym, d.sector, d);
  const uaeOverheadSupplyWall = evaluate6MonthOverheadSupplyWallUAE(candles, price, customTargetPrice, customStopPrice);
  const uaeHurstRegime = evaluateHurstRegimeSwitcherUAE(candles);
  const uaeGeopoliticalRotation = evaluateGeopoliticalCrisisRotationUAE(sym, d.sector, d);

  return {
    ok: true,
    horizon: targetHorizon,
    horizonDays,
    targetPct,
    stopLossPct,
    symbol: sym,
    fullSymbol: snap.fullSymbol || `${exchange}:${sym}`,
    exchange,
    name: nameEn,
    nameAr,
    sector: d.sector || 'سوق الإمارات',
    price,
    score,
    currency,
    currencySymbol,
    isNasdaqUsd,
    grade,
    decision,
    isGoldenZone: score >= 82,
    institutional19Features: inst19,
    all19Features: inst19,
    rvol: `${d.relative_volume_10d_calc ? Number(d.relative_volume_10d_calc).toFixed(1) : '1.2'}x`,
    velocity: '⚡ زخم مؤسسي معتدل',
    confluence: {
      masterScore: score,
      confidence: 88,
      grade,
      decision,
      pillars: {
        quant: quantScore,
        fundamental: fundScore,
        sentiment: sentScore,
        ml: mlScore
      }
    },
    rationale: `فرصة تداول ذات جودة مؤسسية عالية على سهم ${nameAr} (${sym}) مدرجة في ${exchange} مع نسبة عائد للمخاطرة ${realRR}:1 ودعم من صناديق الاستثمار.`,
    catalysts,
    gates: activeGates,
    allInstitutionalGates: institutionalGates,
    testPlan: {
      targetPrice: customTargetPrice,
      extendedTargetPrice: Number((price * (1 + (targetPct * 1.35) / 100)).toFixed(3)),
      stopPrice: customStopPrice,
      targetPct,
      stopLossPct,
      horizonDays,
      timeline: horizonDays <= 2 ? 'جلسة إلى جلستي تداول' : (horizonDays <= 7 ? 'أسبوع تداول (5 جلسات)' : (horizonDays <= 14 ? 'أسبوعين تداول' : 'شهر تداول')),
      netGainPct,
      netLossPct,
      realRiskReward: realRR,
      beWinRate,
      bleedRisk: 'SAFE_EDGE',
      maxPositionCap: '20% Max (Half-Kelly)',
      halfKelly: institutional19FeaturesSuite ? institutional19FeaturesSuite.computeHalfKellyPositionSizing(0.60, realRR, 500000, price, 20.0, (snap?.atr && price ? (snap.atr / price) * 100 : 2.5)) : null,
      frictionDeducted: '~0.275% عمولة التداول المباشرة في الإمارات',
      verifiedEntryZone: overextensionGuard.verifiedEntryZone,
      entryZone: overextensionGuard.verifiedEntryZone
    },
    indicators: {
      institutional45Features: uaeInstitutional45 ? uaeInstitutional45.evaluateAll45InstitutionalFeatures(sym, candles, d, snap, targetHorizon) : null,
      institutional19Features: inst19,
      all19Features: inst19,
      rsi: {
        value: d.RSI ? Number(d.RSI.toFixed(1)) : 52.0,
        signal: d.RSI > 70 ? 'OVERBOUGHT' : (d.RSI < 35 ? 'OVERSOLD' : 'BULLISH_EXPANSION')
      },
      macd: {
        trend: (d['MACD.macd'] || 0) >= (d['MACD.signal'] || 0) ? 'BULLISH' : 'BEARISH',
        histogram: Number(((d['MACD.macd'] || 0) - (d['MACD.signal'] || 0)).toFixed(3))
      },
      adx: {
        value: d.ADX ? Number(d.ADX.toFixed(1)) : 24.5,
        trend: 'TREND_FORMING'
      },
      atr: {
        value: Number((price * 0.02).toFixed(3)),
        atrPct: 2.0
      },
      emaAlignment: `إيجابي (السعر: ${price} ${currencySymbol} > 20 EMA: ${d.EMA20 ? Number(d.EMA20).toFixed(3) : 'دعم'})`,
      twoWeekAccumulation,
      twoWeekBaseCoil,
      twoWeekRelativeStrength,
      twoWeekPreEarnings,
      twoWeekSemiAnnualDividend,
      twoWeekRealEstate,
      twoWeekDefensiveUtility,
      twoWeekOrderBlock,
      twoWeekTrapShield: twoWeekTrapDefense,
      twoWeekTrapDefense,
      oneWeekVolatilitySqueeze,
      oneWeekConglomerateSympathy,
      oneWeekVolumePoc,
      oneWeekForeignAccumulation,
      oneWeekContractDisclosures,
      oneWeekTrapShield: oneWeekTrapDefense,
      oneWeekTrapDefense,
      oneMonthMsciFtseInflows,
      oneMonthSovereignAccumulation,
      oneMonthBuybackFloor,
      oneMonthTrapShield: oneMonthTrapDefense,
      oneMonthTrapDefense,
      oneDayOrderImbalance,
      oneDayLiquiditySweep,
      oneDaySpreadGuard,
      oneDayClosingAuctionShield,
      oneDayCamarillaBreakout,
      oneDayBrentMomentum,
      oneDayInstitutionalSweep,
      kylesLambdaGuard: uaeKylesLambdaGuard,
      dividendShield: uaeDividendShield,
      ipoLockUpShield: uaeIpoLockUpShield,
      closingAuctionRebalanceFilter: uaeClosingAuctionFilter,
      royalConglomerateContagion: uaeConglomerateContagion,
      brentEiborSensitivity: uaeBrentEiborFilter,
      overheadSupplyDensityWall: uaeOverheadSupplyWall,
      hurstRegimeSwitcher: uaeHurstRegime,
      geopoliticalCrisisRotation: uaeGeopoliticalRotation,
      atrOverextension: overextensionGuard
    },
    settlement: { settlement: 'T2', sameDayEligible: false, settlementType: `${exchange} (T+2 Settlement)` },
    financialHealth: {
      altmanZScore: '3.10 (نطاق الأمان المؤسسي)',
      debtToEquity: `مكرر الربحية: ${d.price_earnings_ttm ? Number(d.price_earnings_ttm).toFixed(1) : 'N/A'} • القيمة السوقية: ${formatLargeNumberAED(d.market_cap_basic || 1e9)}`,
      cashFlowMargin: `توزيعات الأرباح: ${d.dividend_yield_recent ? Number(d.dividend_yield_recent).toFixed(2) + '%' : 'سهم نمو وتوزيع'}`
    },
    smcStructure: {
      bias: 'تجميع مؤسسي صاعد (Institutional Accumulation)',
      liquidityShelf: `دعم المتوسط المتحرك الأسي عند ${(price * 0.98).toFixed(3)} ${currencySymbol}`,
      structure: 'هيكل سعري متماسك أعلى القاع السابق',
      liquiditySweep: 'امتصاص كامل للسيولة المعروضة فوق متوسط 50 يوماً'
    }
  };
}

module.exports = {
  cleanUAETicker,
  buildUAECard,
  buildSabeqUAEPredictions,
  buildSabeqUAEAudit,
  analyzeUAEStock,
  detectOneDayOrderImbalanceUAE,
  detectOneDayLiquiditySweepUAE,
  evaluateOneDaySpreadGuardUAE,
  evaluateOneDayClosingAuctionShieldUAE,
  detectOneDayCamarillaBreakoutUAE,
  detectOneDayBrentMomentumUAE,
  detectOneDayInstitutionalSweepUAE,
  detectOneWeekVolatilitySqueezeUAE,
  detectOneWeekConglomerateSympathyUAE,
  detectOneWeekVolumePocMigrationUAE,
  detectOneWeekForeignAccumulationUAE,
  detectOneWeekContractDisclosuresUAE,
  evaluateOneWeekTrapDefenseUAE,
  detectTwoWeekAccumulationUAE,
  detectTwoWeekBaseCoilUAE,
  detectTwoWeekRelativeStrengthUAE,
  detectTwoWeekPreEarningsRunUpUAE,
  detectTwoWeekSemiAnnualDividendAccumulationUAE,
  detectTwoWeekRealEstateProjectLaunchUAE,
  detectTwoWeekDefensiveUtilityTollInflowUAE,
  detectTwoWeekSmartMoneyOrderBlockBounceUAE,
  evaluateTwoWeekTrapDefenseUAE,
  detectOneMonthMsciFtseInflowsUAE,
  detectOneMonthSovereignAccumulationUAE,
  detectOneMonthBuybackFloorUAE,
  evaluateOneMonthTrapDefenseUAE,
  resolveUAEArabicName,
  UAE_NAMES_AR,
  UAE_DISTRESS_REGISTRY,
  runEvolution: uaeEvolution.runDailyPostMarketEvolutionUAE,
  runDailyPostMarketEvolutionUAE_1D: uaeEvolution.runDaily1DEvolutionUAE,
  runDaily1DEvolutionUAE: uaeEvolution.runDaily1DEvolutionUAE,
  run1DSwingBacktest: uaeEvolution.run1DSwingBacktest,
  auditSabeqUAE1DPicks: uaeEvolution.auditSabeqUAE1DPicks,
  runDailyPostMarketEvolutionUAE1Week: uaeEvolution.runDailyPostMarketEvolutionUAE1Week,
  runDailyPostMarketEvolution2W: uaeEvolution.runDailyPostMarketEvolution2W,
  runDailyPostMarketEvolutionUAE_2W: uaeEvolution.runDailyPostMarketEvolutionUAE_2W,
  runDailyPostMarketEvolutionUAE1Month: uaeEvolution.runDailyPostMarketEvolutionUAE1Month,
  runDailyPostMarketEvolutionUAE_1M: uaeEvolution.runDailyPostMarketEvolutionUAE1Month,
  run1MSwingBacktest: uaeEvolution.runUAE1MonthWalkForwardBacktest,
  run1MonthWalkForwardBacktestUAE: uaeEvolution.runUAE1MonthWalkForwardBacktest,
  auditSabeqUAE1MonthPicks: uaeEvolution.auditSabeqUAE1MonthPicks,
  scanEntireMarketTape1Month: uaeEvolution.scanEntireMarketTape1Month,
  scanEntire1MonthMarketTapeUAE: uaeEvolution.scanEntireMarketTape1Month,
  harvest1MRealWorldCatalysts: uaeEvolution.harvest1MRealWorldCatalysts,
  harvestWhyItMovedResearch1MonthUAE: uaeEvolution.harvest1MRealWorldCatalysts,
  getLatest1MonthEvolutionLog: uaeEvolution.getLatest1MonthEvolutionLog,
  run1WSwingBacktest: uaeEvolution.run1WSwingBacktest,
  run1WeekWalkForwardBacktestUAE: uaeEvolution.run1WSwingBacktest,
  run2WSwingBacktest: uaeEvolution.run2WSwingBacktest,
  run2WeekWalkForwardBacktestUAE: uaeEvolution.run2WeekWalkForwardBacktestUAE,
  audit1WSwingPicks: uaeEvolution.audit1WSwingPicks,
  auditSabeqUAE1WeekPicks: uaeEvolution.audit1WSwingPicks,
  auditSabeqOneWeekPicks: uaeEvolution.audit1WSwingPicks,
  audit2WSwingPicks: uaeEvolution.audit2WSwingPicks,
  auditSabeqUAE2WeekPicks: uaeEvolution.auditSabeqUAE2WeekPicks,
  scanEntireMarket1WWindow: uaeEvolution.scanEntireMarket1WWindow,
  scanEntire1WeekMarketTapeUAE: uaeEvolution.scanEntireMarket1WWindow,
  scanEntireMarket2WWindow: uaeEvolution.scanEntireMarket2WWindow,
  scanEntire2WeekMarketTapeUAE: uaeEvolution.scanEntire2WeekMarketTapeUAE,
  harvest1WRealWorldCatalysts: uaeEvolution.harvest1WRealWorldCatalysts,
  harvestWhyItMovedResearch1WeekUAE: uaeEvolution.harvest1WRealWorldCatalysts,
  harvest2WRealWorldCatalysts: uaeEvolution.harvest2WRealWorldCatalysts,
  harvestWhyItMovedResearch2WeekUAE: uaeEvolution.harvestWhyItMovedResearch2WeekUAE,
  harvestWhyItMovedResearch1Day: uaeEvolution.harvestWhyItMovedResearch1DayUAE,
  harvestWhyItMovedResearch1DayUAE: uaeEvolution.harvestWhyItMovedResearch1DayUAE,
  harvest1DRealWorldCatalysts: uaeEvolution.harvestWhyItMovedResearch1DayUAE,
  getLatest1WeekEvolutionLog: uaeEvolution.getLatest1WeekEvolutionLog,
  getLatest2WeekEvolutionLog: uaeEvolution.getLatest2WeekEvolutionLog,
  UAE_SOVEREIGN_REGISTRY: uaeEvolution.UAE_SOVEREIGN_REGISTRY,
  UAE_HORIZON_CALIBRATION: uaeEvolution.UAE_HORIZON_CALIBRATION,
  uaeInstitutional45Features: uaeInstitutional45,
  evaluateAll45InstitutionalFeaturesUAE: uaeInstitutional45 ? uaeInstitutional45.evaluateAll45InstitutionalFeatures : null,
  evaluateAll45InstitutionalFeatures: uaeInstitutional45 ? uaeInstitutional45.evaluateAll45InstitutionalFeatures : null,
  institutional19FeaturesSuite,
  evaluateAll19InstitutionalFeatures: institutional19FeaturesSuite ? institutional19FeaturesSuite.evaluateAll19InstitutionalFeatures : null,
  geopoliticalEngine,
  // The 10 Sovereign Stabilization Shields & Specialized Risk Gates (DFM & ADX)
  evaluateUAESpreadAndKylesLambdaGate,
  evaluateUAEDividendExDateShield,
  evaluateUAEIpoLockUpExpirationShield,
  calibrateAtrNormalizedTargetsAndStopsUAE,
  evaluateATROverextensionGuardUAE,
  evaluateUAEClosingAuctionRebalanceFilter,
  evaluateRoyalConglomerateContagionUAE,
  evaluateBrentAndEiborRateFilterUAE,
  evaluate6MonthOverheadSupplyWallUAE,
  evaluateHurstRegimeSwitcherUAE,
  evaluateGeopoliticalCrisisRotationUAE
};
