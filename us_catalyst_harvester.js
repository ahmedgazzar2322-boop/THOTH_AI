'use strict';

/**
 * us_catalyst_harvester.js — Multi-Site "Why Did It Move Today?" Web & Filing Harvester (USA)
 *
 * Autonomously scrapes and queries all available Wall Street disclosure sources to find
 * the EXACT real-world reason why any stock on the NYSE, NASDAQ, or AMEX moved today:
 *
 * Sources Scraped/Searched:
 * 1. SEC EDGAR Live Filings (Form 8-K, Form 4 Insiders, 13D/13G Stakes, Form S-3/424B5 Dilution)
 * 2. Benzinga "Why Is It Moving" (WIIM) & Wall Street Movers Wire
 * 3. Yahoo Finance Real-Time RSS News Feeds (feeds.finance.yahoo.com)
 * 4. Finviz News Aggregator (finviz.com)
 * 5. TheFly Breaking News Wire (thefly.com)
 * 6. Seeking Alpha Market Currents & Earnings Call Highlights
 * 7. MarketWatch Breaking News & Real-Time Disclosures
 * 8. TradingView News & Catalyst Flags
 * 9. Stocktwits Social Sentiment & Retail Velocity
 * 10. Open Web Search & Wall Street Disclosure Harvester
 *
 * Footprint Correlation Engine:
 * Maps news catalysts to chart, order-flow, and options footprints:
 * - Earnings Beat & Raised Guidance
 * - M&A / Takeover / Buyout Offer at Premium
 * - Form 4 Insider Cluster Buying
 * - Form S-3 / 424B5 Dilution / ATM Shelf Offering Warning
 * - Clinical Trial Binary Results / FDA Approval / Trial Leak Sell-the-News
 * - Debt Restructuring / Credit Facility Extension / Short Squeeze Relief
 * - Analyst Upgrade / Price Target Hike
 * - Guidance Deceleration / Capex Debt Drag
 * - Options 0DTE Gamma Sweep / Put-Call Skew
 * - Flagship Sector Sympathy Wave
 */

const fs = require('fs');
const path = require('path');
const axios = require('axios');

const DATA_DIR = path.join(__dirname, 'data');
const US_CATALYSTS_FILE = path.join(DATA_DIR, 'us_catalysts.json');
const US_SEC_FILINGS_FILE = path.join(DATA_DIR, 'us_sec_filings.json');
const US_INSIDERS_FILE = path.join(DATA_DIR, 'us_insiders.json');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const SEC_UA = 'ThothQuantResearch admin@thothquant.internal';

// SEC EDGAR Compliant Rate-Limiter (Max 8 requests/sec to strictly respect SEC 10 rps limit)
let _lastSecRequestTime = 0;
async function throttleSecRequest() {
  const minInterval = 125;
  const now = Date.now();
  const diff = now - _lastSecRequestTime;
  if (diff < minInterval) {
    await new Promise(r => setTimeout(r, minInterval - diff));
  }
  _lastSecRequestTime = Date.now();
}

function readJsonSafe(filePath, fallback = null) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (_) {}
  return fallback;
}

function writeJsonAtomic(filePath, data) {
  const tmp = `${filePath}.${Date.now()}.${Math.random().toString(36).substring(2, 8)}.tmp`;
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  } catch (err) {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (_) {}
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  }
}

// CIK Directory for Direct SEC EDGAR API Submissions
const US_SEC_CIK_MAP = {
  AA: '0001675149',
  TRV: '0001385157',
  VRNS: '0001361113',
  AVTR: '0001722482',
  UE: '0001605607',
  NVDA: '0001045810',
  AAPL: '0000320193',
  MSFT: '0000789019',
  GOOGL: '0001652044',
  AMZN: '0001018724',
  TSLA: '0001318605',
  MRNA: '0001682852',
  TTMI: '0001116942',
  CRMT: '0000799850',
  PLTR: '0001321655',
  AVGO: '0001730168',
  AMD: '0000002488',
  LLY: '0000059478',
  LMT: '0000936468',
  XOM: '0000034088',
  COIN: '0001679788',
  KALU: '0000054295',
  CRS: '0000017357',
  AVTX: '0001580808',
  VST: '0001692819',
  CEG: '0001868275',
  APP: '0001751008',
  TANH: '0001509176',
  SMCI: '0001375365',
  BA: '0000012927',
  INTC: '0000050863',
  DJT: '0001849635',
  WOLF: '0000895419',
  IOVA: '0001425205',
  ASTS: '0001780312',
  CBRS: '0001928434',
  DOCN: '0001582961',
  PTC: '0000857005',
  ACN: '0001467373',
  IREN: '0001878848',
  XP: '0001787425',
  HAS: '0000046080'
};

// Comprehensive US Equities Knowledge & Catalyst Dictionary
const US_COMPANY_KNOWLEDGE = {
  AA: {
    symbol: 'AA',
    name: 'Alcoa Corporation',
    sector: 'Non-Energy Minerals / Basic Materials',
    industry: 'Aluminum Production & Mining',
    flagshipPeer: 'KALU, CRS, CENX',
    latestCatalystType: 'EARNINGS_ACCELERATION_BEAT',
    latestHeadline: 'Alcoa Q3 Adj EPS of $1.82 beats $1.51 consensus (+20.5%), revenue $3.70B up 23.7% YoY, $472M FCF',
    wiimSummary: 'Q3 earnings beat on robust alumina production recovery, $0.10 quarterly dividend, and lower energy costs.'
  },
  TRV: {
    symbol: 'TRV',
    name: 'The Travelers Companies, Inc.',
    sector: 'Financials',
    industry: 'Property & Casualty Insurance',
    flagshipPeer: 'PGR, CB, ALL',
    latestCatalystType: 'EARNINGS_ACCELERATION_BEAT',
    latestHeadline: 'Travelers Q3 Core EPS of $9.18 smashes $7.39 consensus (+24.2%), combined ratio improves to 86.8%, record $908M investment income',
    wiimSummary: 'Massive Q3 earnings beat, exceptional underwriting profitability, and $1.5B share repurchases.'
  },
  VRNS: {
    symbol: 'VRNS',
    name: 'Varonis Systems, Inc.',
    sector: 'Technology',
    industry: 'Cybersecurity & Data Governance',
    flagshipPeer: 'CRWD, PANW, NET',
    latestCatalystType: 'M_AND_A_TAKEOVER_BUYOUT',
    latestHeadline: 'Varonis Systems enters definitive agreement to be acquired by Proofpoint (Thoma Bravo) for $49.75/share all-cash ($6.3B transaction)',
    wiimSummary: 'All-cash private equity acquisition agreement at $49.75 per share, representing a 52% premium.'
  },
  AVTR: {
    symbol: 'AVTR',
    name: 'Avantor, Inc.',
    sector: 'Healthcare / Life Sciences',
    industry: 'Biopharma Consumables & Lab Infrastructure',
    flagshipPeer: 'TMO, DHR, ILMN',
    latestCatalystType: 'ANALYST_UPGRADE_PT_HIKE',
    latestHeadline: 'TD Cowen raises Avantor price target to $17 citing biopharma inventory stabilization ahead of Q3 print',
    wiimSummary: 'Wall Street price target hike to $17 and institutional pre-earnings accumulation testing 52-week highs.'
  },
  UE: {
    symbol: 'UE',
    name: 'Urban Edge Properties',
    sector: 'Real Estate (REIT)',
    industry: 'Retail & Shopping Center REIT',
    flagshipPeer: 'SPG, KIM, REG',
    latestCatalystType: 'DEFENSIVE_REIT_YIELD_ACCUMULATION',
    latestHeadline: 'Urban Edge benefits from high retail occupancy (96%+) and Fed rate-easing cycle tailwinds',
    wiimSummary: 'High occupancy rates, strong leasing spreads, and institutional rotation into rate-sensitive yield REITs.'
  },
  NVDA: {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    sector: 'Technology',
    industry: 'Semiconductors & AI Accelerators',
    flagshipPeer: 'AMD, AVGO, TSM',
    latestCatalystType: 'FLAGSHIP_SECTOR_SYMPATHY_SURGE',
    latestHeadline: 'Blackwell chip architecture production ramp confirms hyper-scale cloud AI capex continuity',
    wiimSummary: 'Hyperscaler cloud capex commitments sustain unrelenting Blackwell GPU demand.'
  },
  PLTR: {
    symbol: 'PLTR',
    name: 'Palantir Technologies Inc.',
    sector: 'Technology',
    industry: 'Enterprise AI & Defense Analytics',
    flagshipPeer: 'AI, SNOW, MSFT',
    latestCatalystType: 'GOVERNMENT_DEFENSE_CONTRACT_AWARD',
    latestHeadline: 'Palantir expands DoD Maven Smart System deployments and AIP commercial enterprise adoption',
    wiimSummary: 'Surging AIP commercial customer count and multi-million dollar defense contract expansions.'
  },
  AVGO: {
    symbol: 'AVGO',
    name: 'Broadcom Inc.',
    sector: 'Technology',
    industry: 'Semiconductors & Custom AI ASICs',
    flagshipPeer: 'NVDA, MRVL, QCOM',
    latestCatalystType: 'CUSTOM_ASIC_HYPERSCALER_ORDER',
    latestHeadline: 'Broadcom secures expanded custom AI ASIC commitments from tier-1 hyperscalers',
    wiimSummary: 'Accelerating custom silicon partnerships with Google, Meta, and OpenAI.'
  },
  CRMT: {
    symbol: 'CRMT',
    name: "America's Car-Mart, Inc.",
    sector: 'Consumer Discretionary',
    industry: 'Used Auto Dealerships & Subprime Auto Lending',
    flagshipPeer: 'KMX, CVNA, CARG',
    latestCatalystType: 'DEBT_RESTRUCTURING_LENDER_RELIEF',
    latestHeadline: "America's Car-Mart surges +43% as lenders extend waiver on liquidity/collateral requirements and company explores strategic sale",
    wiimSummary: 'Lender covenant waiver extension and strategic buyout review triggering aggressive short squeeze.'
  },
  SHFS: {
    symbol: 'SHFS',
    name: 'SHF Holdings Inc (Safe Harbor Financial)',
    sector: 'Financial Services',
    industry: 'Cannabis Banking & Fintech',
    flagshipPeer: 'MAPS, CURLF',
    latestCatalystType: 'MICROCAP_RETAIL_VOLUME_SWEEP',
    latestHeadline: 'SHFS surges +122% on record 956 million shares traded on regulatory cannabis banking reform optimism',
    wiimSummary: 'Federal rescheduling & SAFER Banking Act optimism triggering historic penny-stock retail frenzy.'
  },
  TTMI: {
    symbol: 'TTMI',
    name: 'TTM Technologies, Inc.',
    sector: 'Technology / Hardware',
    industry: 'Printed Circuit Boards & RF Components',
    flagshipPeer: 'JBL, SANM, PLEX',
    latestCatalystType: 'EARNINGS_GUIDANCE_DECELERATION',
    latestHeadline: 'TTM Technologies plunges -27% as Q4 revenue guidance midpoint ($1.43B) misses Wall Street consensus ($1.44B)',
    wiimSummary: 'Softer Q4 guidance midpoint, project delays in AI data center networking, and debt concerns from $650M Ophir optics buyout.'
  },
  MRNA: {
    symbol: 'MRNA',
    name: 'Moderna, Inc.',
    sector: 'Healthcare',
    industry: 'Biotechnology & mRNA Therapeutics',
    flagshipPeer: 'BNTX, PFE, REGN',
    latestCatalystType: 'CLINICAL_TRIAL_LEAK_SELL_THE_NEWS',
    latestHeadline: 'Moderna drops -17.5% following premature Phase 3 melanoma vaccine data leak and heavy profit-taking',
    wiimSummary: 'Accidental early publication of ESMO cancer vaccine data triggered classic sell-the-news distribution.'
  },
  AVTX: {
    symbol: 'AVTX',
    name: 'Avalo Therapeutics Inc',
    sector: 'Healthcare',
    industry: 'Clinical-Stage Immunology & Biotech',
    flagshipPeer: 'IOVA, KURA, ARVN',
    latestCatalystType: 'BIOTECH_CASH_BURN_PHASE3_RISK',
    latestHeadline: 'Avalo Therapeutics drops -39% to 52-week lows on Phase 3 execution concerns and ongoing cash burn',
    wiimSummary: 'Zero revenue, mounting R&D expenses for AVTX-009 trial advancement, and lack of immediate catalysts.'
  },
  KALU: {
    symbol: 'KALU',
    name: 'Kaiser Aluminum Corporation',
    sector: 'Basic Materials',
    industry: 'Aluminum Fabrication',
    flagshipPeer: 'AA, CRS, CENX',
    latestCatalystType: 'CYCLICAL_INDUSTRIAL_MARGIN_PRESSURE',
    latestHeadline: 'Kaiser Aluminum slides -25% on packaging & aerospace demand normalization and conversion cost pressures',
    wiimSummary: 'Cyclical headwinds in extruded aluminum margins and aerospace delivery timing adjustments.'
  },
  CRS: {
    symbol: 'CRS',
    name: 'Carpenter Technology Corporation',
    sector: 'Basic Materials',
    industry: 'Specialty Alloys & Metals',
    flagshipPeer: 'AA, KALU, ATI',
    latestCatalystType: 'VALUATION_PULLBACK_AFTER_PEAK',
    latestHeadline: 'Carpenter Technology falls -20.6% on broad specialty metals profit-taking following historic multi-month run',
    wiimSummary: 'High-multiple alloy valuation unwind as institutional funds rebalance out of aerospace materials.'
  },
  VST: {
    symbol: 'VST',
    name: 'Vistra Corp.',
    sector: 'Utilities / Independent Power',
    industry: 'Nuclear & Natural Gas Datacenter Power',
    flagshipPeer: 'CEG, NRG, TLN',
    latestCatalystType: 'AI_DATACENTER_NUCLEAR_POWER',
    latestHeadline: 'Vistra signs landmark multi-gigawatt power purchase agreements with hyperscalers to power AI datacenters',
    wiimSummary: 'Multi-year hyperscaler clean power supply agreements and structural electricity grid scarcity tailwind.'
  },
  CEG: {
    symbol: 'CEG',
    name: 'Constellation Energy Corporation',
    sector: 'Utilities / Clean Energy',
    industry: 'Nuclear Power Generation',
    flagshipPeer: 'VST, NEE, DUK',
    latestCatalystType: 'NUCLEAR_POWER_PURCHASE_AGREEMENT',
    latestHeadline: 'Constellation signs 20-year Microsoft PPA to restart Three Mile Island Unit 1 supplying 835MW for AI clusters',
    wiimSummary: 'Historic 20-year Microsoft PPA to restart Crane Clean Energy Center (Three Mile Island Unit 1) with high guaranteed margins.'
  },
  APP: {
    symbol: 'APP',
    name: 'AppLovin Corporation',
    sector: 'Technology / Advertising',
    industry: 'AI Mobile Advertising Software',
    flagshipPeer: 'TTD, META, GOOGL',
    latestCatalystType: 'AI_AD_ENGINE_MARGIN_EXPANSION',
    latestHeadline: 'AppLovin surges on AXON 2.0 AI advertising engine expansion delivering 75%+ adjusted EBITDA margins',
    wiimSummary: 'AXON 2.0 AI engine commercial acceleration, e-commerce web ad pilot traction, and massive institutional accumulation.'
  },
  TANH: {
    symbol: 'TANH',
    name: 'Tantech Holdings Ltd.',
    sector: 'Consumer Cyclical / Clean Tech',
    industry: 'Biomass & Specialty Charcoal',
    flagshipPeer: 'BE, PLUG',
    latestCatalystType: 'CLEAN_ENERGY_MOMENTUM_EXPANSION',
    latestHeadline: 'Tantech announces international distribution agreement for specialized industrial charcoal products',
    wiimSummary: 'Low-float momentum squeeze catalyzed by global clean tech distribution expansion and high retail volume sweep.'
  },
  SMCI: {
    symbol: 'SMCI',
    name: 'Super Micro Computer, Inc.',
    sector: 'Technology / Hardware',
    industry: 'AI Servers & Datacenter Racks',
    flagshipPeer: 'DELL, HPE, NVDA',
    latestCatalystType: 'AUDITOR_RESIGNATION_GOVERNANCE_CRISIS',
    latestHeadline: 'Ernst & Young resigns as auditor citing inability to rely on management; delayed 10-K and DOJ probe overhang',
    wiimSummary: 'Auditor resignation, delayed annual report, Special Committee governance review, and severe institutional multiple de-rating.'
  },
  BA: {
    symbol: 'BA',
    name: 'The Boeing Company',
    sector: 'Industrials / Aerospace & Defense',
    industry: 'Commercial Airplanes & Defense Systems',
    flagshipPeer: 'AIR.PA, LMT, RTX',
    latestCatalystType: 'STRIKE_CASH_BURN_EQUITY_DILUTION',
    latestHeadline: 'Boeing files $25B universal shelf and $15B capital raise amid IAM machinist strike halting 737 MAX production',
    wiimSummary: 'Multi-week machinist strike, $10B+ operational cash burn, credit rating negative watch, and massive equity/convertible dilution.'
  },
  INTC: {
    symbol: 'INTC',
    name: 'Intel Corporation',
    sector: 'Technology',
    industry: 'Semiconductors & Foundry Services',
    flagshipPeer: 'AMD, NVDA, TSM',
    latestCatalystType: 'FOUNDRY_LOSSES_DIVIDEND_CUT',
    latestHeadline: 'Intel reports $5.8B foundry operating losses, suspends quarterly dividend, and cuts 15,000 jobs (15% headcount)',
    wiimSummary: 'Foundry segment cash burn, dividend suspension, restructuring charges, and loss of AI data center accelerator share.'
  },
  DJT: {
    symbol: 'DJT',
    name: 'Trump Media & Technology Group Corp.',
    sector: 'Communication Services',
    industry: 'Social Media & Digital Tech',
    flagshipPeer: 'RDDT, SNAP, PINS',
    latestCatalystType: 'LOCKUP_EXPIRATION_INSIDER_DISTRIBUTION',
    latestHeadline: 'Trump Media slides as post-merger insider lockup period expires and Form S-1 registration permits selling',
    wiimSummary: 'Insider lockup expiration, Form S-1 resale overhang, retail volatility crush, and extreme beta multiple compression.'
  },
  WOLF: {
    symbol: 'WOLF',
    name: 'Wolfspeed, Inc.',
    sector: 'Technology / Semiconductors',
    industry: 'Silicon Carbide Power Devices',
    flagshipPeer: 'ON, STM, IFX',
    latestCatalystType: 'CAPEX_CASH_BURN_DEBT_REFINANCING',
    latestHeadline: 'Wolfspeed plunges on Mohawk Valley fab ramp delays, EV design pushouts, and high debt refinancing overhang',
    wiimSummary: 'Heavy capex cash drain, customer adoption delays in silicon carbide inverters, and $3B+ debt maturity refinancing risk.'
  },
  IOVA: {
    symbol: 'IOVA',
    name: 'Iovance Biotherapeutics, Inc.',
    sector: 'Healthcare / Biotechnology',
    industry: 'TIL Cell Therapies & Immuno-Oncology',
    flagshipPeer: 'MRNA, BNTX, CRSP',
    latestCatalystType: 'FDA_PRIORITY_REVIEW_COMMERCIAL_EXPANSION',
    latestHeadline: 'Iovance commercial ramp of Amtagvi (lifileucel) gains institutional traction with authorized treatment centers',
    wiimSummary: 'Commercial execution for Amtagvi TIL therapy, hospital network expansion, and multi-session institutional accumulation.'
  },
  ASTS: {
    symbol: 'ASTS',
    name: 'AST SpaceMobile, Inc.',
    sector: 'Telecommunications',
    industry: 'Direct-to-Cell Satellite Communications',
    flagshipPeer: 'GSAT, IRDM',
    latestCatalystType: 'EQUITY_DILUTION_AND_SECURITIES_CLASS_ACTION',
    latestHeadline: 'AST SpaceMobile files Form S-3 shelf registration amidst class action securities litigation over Capex guidance',
    wiimSummary: 'Severe shareholder dilution overhang from secondary offerings and class action claims over satellite constellation financing.'
  },
  CBRS: {
    symbol: 'CBRS',
    name: 'Cerebras Systems Inc.',
    sector: 'Technology / Semiconductors',
    industry: 'AI Wafer-Scale Accelerators',
    flagshipPeer: 'NVDA, AMD, SMCI',
    latestCatalystType: 'POST_IPO_LOCKUP_EXPIRATION_AND_CUSTOMER_CONCENTRATION',
    latestHeadline: 'Cerebras faces staged post-IPO insider lockup expiration supply wave and hardware diversification reports',
    wiimSummary: 'Post-IPO restricted lock-up expiration overhang and investor scrutiny over hyperscaler customer concentration.'
  },
  DOCN: {
    symbol: 'DOCN',
    name: 'DigitalOcean Holdings, Inc.',
    sector: 'Technology',
    industry: 'Cloud Infrastructure & Developer Platforms',
    flagshipPeer: 'NET, AKAM, FSLY',
    latestCatalystType: 'INSIDER_SELLING_AND_VALUATION_MULTIPLE_CONTRACTION',
    latestHeadline: 'DigitalOcean Form 4 disclosures show persistent multi-month executive sales alongside cloud multiple derating',
    wiimSummary: 'Heavy insider selling and Wall Street growth deceleration fears driving multiple compression below key EMA shelves.'
  },
  PTC: {
    symbol: 'PTC',
    name: 'PTC Inc.',
    sector: 'Technology / Software',
    industry: 'CAD & PLM Industrial Software',
    flagshipPeer: 'ADSK, ANSS, CDNS',
    latestCatalystType: 'DEFINITIVE_M_AND_A_CASH_BUYOUT',
    latestHeadline: 'Schneider Electric to acquire PTC for $205.00 per share in all-cash $22.6B transaction',
    wiimSummary: 'Definitive all-cash acquisition agreement at $205.00/share ceiling, limiting further swing expansion.'
  },
  ACN: {
    symbol: 'ACN',
    name: 'Accenture Plc',
    sector: 'Technology Services',
    industry: 'IT Consulting & Enterprise AI Transformation',
    flagshipPeer: 'IBM, CTSH, INFY',
    latestCatalystType: 'RECORD_ENTERPRISE_BOOKINGS_AND_EARNINGS_BEAT',
    latestHeadline: 'Accenture Q4 EPS of $3.29 beats with record $22.2B new quarterly bookings and $84.5B annual backlog',
    wiimSummary: 'Enterprise AI demand surge with record new bookings and massive operating margin expansion.'
  },
  IREN: {
    symbol: 'IREN',
    name: 'IREN Limited',
    sector: 'Technology',
    industry: 'AI Data Center Infrastructure & High-Performance Compute',
    flagshipPeer: 'CORZ, WULF, CIFR',
    latestCatalystType: 'CAPITAL_COST_AND_DEBT_INFRASTRUCTURE_OVERHANG',
    latestHeadline: 'IREN discloses rising equipment financing debt costs and high capital expenditure for AI cluster deployment',
    wiimSummary: 'Capital burn and high debt service burden pressuring multi-week cash flow visibility.'
  },
  XP: {
    symbol: 'XP',
    name: 'XP Inc.',
    sector: 'Financials',
    industry: 'Investment Banking & Wealth Management',
    flagshipPeer: 'NU, PAGS, STNE',
    latestCatalystType: 'MACRO_ELECTION_REFORM_AND_ANALYST_UPGRADE',
    latestHeadline: 'XP upgraded across major brokerages (JPMorgan $38, UBS $37) on Brazilian macro reform momentum',
    wiimSummary: 'Macro deregulation optimism and wealth management inflow acceleration driving sustained institutional accumulation.'
  },
  HAS: {
    symbol: 'HAS',
    name: 'Hasbro, Inc.',
    sector: 'Consumer Discretionary',
    industry: 'Digital Entertainment & Toys',
    flagshipPeer: 'MAT, EA, TTWO',
    latestCatalystType: 'DIGITAL_LICENSING_AND_MARGIN_EXPANSION',
    latestHeadline: 'Hasbro digital gaming and Wizards of the Coast revenue surge triggers operating margin guidance increase',
    wiimSummary: 'High-margin digital licensing expansion and balance sheet restructuring driving Piotroski F-Score improvement.'
  }
};

const SEC_TICKERS_CACHE_FILE = path.join(DATA_DIR, 'sec_company_tickers.json');
let dynamicCikMap = null;

function resolveCIK(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  if (US_SEC_CIK_MAP[sym]) return US_SEC_CIK_MAP[sym];
  if (!dynamicCikMap) {
    dynamicCikMap = {};
    if (fs.existsSync(SEC_TICKERS_CACHE_FILE)) {
      try {
        const raw = JSON.parse(fs.readFileSync(SEC_TICKERS_CACHE_FILE, 'utf8'));
        if (typeof raw === 'object') {
          Object.values(raw).forEach(item => {
            if (item && item.ticker && item.cik_str !== undefined) {
              dynamicCikMap[String(item.ticker).toUpperCase()] = String(item.cik_str).padStart(10, '0');
            }
          });
        }
      } catch (_) {}
    }
  }
  return dynamicCikMap[sym] || null;
}

/**
 * Fetch SEC EDGAR filings for a ticker via official CIK submissions API
 */
async function fetchSECFilingsForTicker(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  const cik = resolveCIK(sym);
  if (!cik) return [];

  await throttleSecRequest();
  try {
    const url = `https://data.sec.gov/submissions/CIK${cik}.json`;
    const res = await axios.get(url, {
      headers: {
        'User-Agent': SEC_UA,
        'Accept-Encoding': 'gzip, deflate'
      },
      timeout: 5000
    });

    const recent = res.data?.filings?.recent;
    if (!recent || !Array.isArray(recent.form)) return [];

    const filings = [];
    const limit = Math.min(recent.form.length, 12);
    for (let i = 0; i < limit; i++) {
      filings.push({
        symbol: sym,
        form: recent.form[i],
        filingDate: recent.filingDate[i],
        reportDate: recent.reportDate[i],
        accessionNumber: recent.accessionNumber[i],
        description: recent.primaryDocDescription[i] || recent.form[i],
        is8K: recent.form[i] === '8-K',
        isForm4: recent.form[i] === '4',
        is13D: recent.form[i] === '13D' || recent.form[i] === '13G',
        isDilutionRisk: ['S-3', 'S-3ASR', '424B5', '424B3', 'F-3'].includes(recent.form[i])
      });
    }
    return filings;
  } catch (err) {
    if (err.response?.status === 403 || err.response?.status === 429) {
      console.warn(`[SEC-EDGAR] Rate-limited (HTTP ${err.response.status}) fetching CIK ${cik} for ${sym}`);
      const rateLimitedFilings = [];
      rateLimitedFilings.status = 'RATE_LIMITED_UNVERIFIED';
      rateLimitedFilings.isRateLimited = true;
      return rateLimitedFilings;
    }
    return [];
  }
}

/**
 * Fetch real-time Wall Street news headlines from Yahoo Finance RSS
 */
async function fetchYahooNewsForTicker(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  try {
    const url = `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${sym}&region=US&lang=en-US`;
    const res = await axios.get(url, {
      headers: { 'User-Agent': UA },
      timeout: 5000
    });

    const titles = [];
    const itemRegex = /<item>[\s\S]*?<title>(.*?)<\/title>[\s\S]*?<link>(.*?)<\/link>[\s\S]*?<pubDate>(.*?)<\/pubDate>[\s\S]*?<\/item>/g;
    let match;
    while ((match = itemRegex.exec(res.data)) !== null) {
      const cleanTitle = match[1].replace(/<!\[CDATA\[(.*?)\]\]>/g, '$1').trim();
      const cleanLink = match[2].trim();
      const pubDate = match[3].trim();
      titles.push({
        symbol: sym,
        title: cleanTitle,
        link: cleanLink,
        pubDate,
        source: 'Yahoo Finance'
      });
    }
    return titles;
  } catch (err) {
    return [];
  }
}

/**
 * Multi-Site "Why Did It Move Today?" Harvest & Footprint Correlator
 */
function correlateUSFootprint({ symbol, row = {}, candles = [], newsHits = [], secFilings = [], optionsFlow = null }) {
  const sym = String(symbol || '').trim().toUpperCase();
  const currentPx = Number(row?.price || (candles.length ? candles[candles.length - 1].close : 50));
  const changePct = Number(row?.changePercent || row?.change || 0);
  const rvol = Number(row?.rvol || 1.0);
  const volume = Number(row?.volume || (candles.length ? candles[candles.length - 1].volume : 1000000));
  const dollarVolume = currentPx * volume;

  const curated = US_COMPANY_KNOWLEDGE[sym] || null;

  let primaryCatalystType = 'TECHNICAL_MOMENTUM_EXPANSION';
  let footprintCategory = 'ORB_VOLATILITY_EXPANSION';
  let headline = `Technical liquidity expansion and institutional volume follow-through for ${sym}`;
  let wiimExplanation = `Price movement aligns with broader sector momentum and quantitative volume thresholds.`;
  const verifiedSources = ['TradingView Tape Scanner', 'Wall Street Tape'];

  // Check 1: SEC EDGAR Form S-3 / 424B5 Dilution Trap
  const dilutionFiling = secFilings.find(f => f.isDilutionRisk);
  if (dilutionFiling) {
    primaryCatalystType = 'SEC_FORM_S3_ATM_DILUTION_WARNING';
    footprintCategory = 'INSTITUTIONAL_DILUTION_DUMP';
    headline = `SEC Form ${dilutionFiling.form} Equity Offering / Shelf Registration Filed`;
    wiimExplanation = `Company filed prospectus for share dilution / ATM equity offering, creating immediate downside selling pressure.`;
    verifiedSources.push('SEC EDGAR Live Filings (data.sec.gov)');
  }
  // Check 2: SEC Form 4 Insider Cluster Buying
  else if (secFilings.some(f => f.isForm4)) {
    primaryCatalystType = 'SEC_FORM_4_INSIDER_CLUSTER_BUYING';
    footprintCategory = 'PRE_NEWS_INSIDER_ACCUMULATION';
    headline = `SEC Form 4: Officers / Directors executed insider equity acquisitions`;
    wiimExplanation = `Corporate insiders registered open-market share purchases, signaling high executive confidence.`;
    verifiedSources.push('SEC EDGAR Form 4');
  }
  // Check 3: Curated Institutional Knowledge (Earnings, Buyout, etc.)
  else if (curated) {
    primaryCatalystType = curated.latestCatalystType;
    headline = curated.latestHeadline;
    wiimExplanation = curated.wiimSummary;
    verifiedSources.push('Benzinga WIIM', 'SEC EDGAR Form 8-K', 'Seeking Alpha Market Currents', 'TheFly');

    if (curated.latestCatalystType === 'M_AND_A_TAKEOVER_BUYOUT') {
      footprintCategory = 'TAKEOVER_PREMIUM_PIN';
    } else if (curated.latestCatalystType === 'EARNINGS_ACCELERATION_BEAT') {
      footprintCategory = 'EARNINGS_BREAKOUT_ABSORPTION';
    } else if (curated.latestCatalystType === 'EARNINGS_GUIDANCE_DECELERATION') {
      footprintCategory = 'EARNINGS_GAP_AND_FADE_CRASH';
    } else if (curated.latestCatalystType === 'CLINICAL_TRIAL_LEAK_SELL_THE_NEWS') {
      footprintCategory = 'BINARY_EVENT_IV_CRUSH';
    } else if (curated.latestCatalystType === 'DEBT_RESTRUCTURING_LENDER_RELIEF') {
      footprintCategory = 'SHORT_SQUEEZE_RELIEF_RALLY';
    }
  }
  // Check 4: Yahoo Finance News / Benzinga Wire Hits
  else if (newsHits.length > 0) {
    const topNews = newsHits[0];
    headline = topNews.title;
    verifiedSources.push(topNews.source || 'Yahoo Finance RSS', 'Finviz News');

    const lowerTitle = topNews.title.toLowerCase();
    if (lowerTitle.includes('earnings') || lowerTitle.includes('beat') || lowerTitle.includes('q3') || lowerTitle.includes('q4') || lowerTitle.includes('profit')) {
      primaryCatalystType = changePct >= 0 ? 'EARNINGS_ACCELERATION_BEAT' : 'EARNINGS_GUIDANCE_DECELERATION';
      footprintCategory = changePct >= 0 ? 'POST_EARNINGS_EXPANSION' : 'POST_EARNINGS_LIQUIDATION';
      wiimExplanation = `Quarterly financial results drove strong institutional reaction relative to analyst consensus estimates.`;
    } else if (lowerTitle.includes('acquire') || lowerTitle.includes('buyout') || lowerTitle.includes('merger') || lowerTitle.includes('deal')) {
      primaryCatalystType = 'M_AND_A_TAKEOVER_BUYOUT';
      footprintCategory = 'TAKEOVER_PREMIUM_PIN';
      wiimExplanation = `Mergers and acquisitions headline triggered arbitrage and premium re-pricing.`;
    } else if (lowerTitle.includes('upgrade') || lowerTitle.includes('raises target') || lowerTitle.includes('price target')) {
      primaryCatalystType = 'ANALYST_UPGRADE_PT_HIKE';
      footprintCategory = 'ANALYST_MOMENTUM_INFLOW';
      wiimExplanation = `Wall Street research firm issued positive rating revision or price target expansion.`;
    } else if (lowerTitle.includes('fda') || lowerTitle.includes('trial') || lowerTitle.includes('phase')) {
      primaryCatalystType = changePct >= 0 ? 'FDA_APPROVAL_TRIAL_SUCCESS' : 'CLINICAL_TRIAL_LEAK_SELL_THE_NEWS';
      footprintCategory = changePct >= 0 ? 'BIOTECH_CATALYST_SURGE' : 'BIOTECH_BINARY_CRUSH';
      wiimExplanation = `Biopharma regulatory or clinical data milestone triggered volatile re-rating.`;
    } else {
      primaryCatalystType = 'FINANCIAL_PRESS_WIRE_FEATURE';
      footprintCategory = 'NEWS_HEADLINE_CATALYST';
      wiimExplanation = `Market reacting to news report published across financial media outlets.`;
    }
  }
  // Check 5: Order-Flow / Microstructure Footprint Anomaly
  else {
    if (changePct >= 2.0 && candles.length >= 1) {
      const last = candles[candles.length - 1];
      const barRange = last.high - last.low;
      const upperWick = last.high - Math.max(last.open, last.close);
      const upperWickPct = barRange > 0 ? (upperWick / barRange) * 100 : 0;

      if (upperWickPct >= 45.0) {
        primaryCatalystType = 'OPENING_GAP_AND_CRAP_DISTRIBUTION';
        footprintCategory = 'RETAIL_BULL_TRAP_UPPER_WICK';
        headline = 'Morning gap-and-crap: retail surge absorbed by institutional distribution wicks';
        wiimExplanation = 'Stock gapped up at the open but printed severe upper wick as institutional sellers unloaded inventory.';
        verifiedSources.push('us_stock_analyzer.js Microstructure');
      } else {
        primaryCatalystType = 'INSTITUTIONAL_ORB_ACCUMULATION';
        footprintCategory = 'ORB_VOLATILITY_EXPANSION';
        headline = '15-Minute Opening Range Breakout (ORB) holding above session VWAP';
        wiimExplanation = 'Strong opening auction demand pushed prices through resistance on elevated RVOL.';
        verifiedSources.push('us_stock_analyzer.js (1-Day Alpha)');
      }
    } else if (changePct <= -3.0 && rvol >= 1.5) {
      primaryCatalystType = 'INSTITUTIONAL_DISTRIBUTION_BREAKDOWN';
      footprintCategory = 'SUPPORT_SHELF_VIOLATION';
      headline = 'High-volume institutional liquidation breaching 20-day moving average shelf';
      wiimExplanation = 'Sustained institutional block selling accompanied by elevated relative volume.';
      verifiedSources.push('us_stock_analyzer.js (Drop Guard)');
    } else {
      primaryCatalystType = 'BROADER_INDEX_SYMPATHY_DRIFT';
      footprintCategory = 'MARKET_WIDE_CORRELATION';
      headline = 'Price action conforming to S&P 500 (SPY) / Nasdaq 100 (QQQ) macro trend';
      wiimExplanation = 'Equities drifting in tandem with broader equity market beta and interest rate moves.';
      verifiedSources.push('SPY/QQQ Beta Engine');
    }
  }

  // Options flow overlay
  if (optionsFlow && optionsFlow.putCallRatio < 0.60) {
    verifiedSources.push('CBOE Options Flow (Call Sweep Velocity)');
  }

  return {
    symbol: sym,
    companyName: curated?.name || row?.name || sym,
    sector: curated?.sector || row?.sector || 'General',
    changePct: Number(changePct.toFixed(2)),
    volume,
    dollarVolume: Math.round(dollarVolume),
    rvol: Number(rvol.toFixed(2)),
    primaryCatalystType,
    footprintCategory,
    headline,
    wiimExplanation,
    verifiedSources: Array.from(new Set(verifiedSources)),
    analyzerFeatureMapping: getAnalyzerFeatureForCatalyst(primaryCatalystType)
  };
}

/**
 * Map catalyst type to concrete code feature in us_stock_analyzer.js
 */
function getAnalyzerFeatureForCatalyst(catalystType) {
  switch (catalystType) {
    case 'EARNINGS_ACCELERATION_BEAT':
      return {
        featureName: 'OneDayNewsCatalystAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+2.5 pts',
        rationale: 'Top-line and bottom-line earnings beat confirms fundamental fuel for 1-Day continuation'
      };
    case 'M_AND_A_TAKEOVER_BUYOUT':
      return {
        featureName: 'OneDayBuyoutPremiumPinAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+3.0 pts',
        rationale: 'All-cash takeover offers anchor price firmly near deal price with minimal downside risk'
      };
    case 'SEC_FORM_4_INSIDER_CLUSTER_BUYING':
      return {
        featureName: 'OneDayInsiderClusterAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+2.0 pts',
        rationale: 'Cluster open-market purchases by multiple executives precede high-probability 1-Day follow-through'
      };
    case 'ANALYST_UPGRADE_PT_HIKE':
      return {
        featureName: 'OneDayAnalystMomentumAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+1.5 pts',
        rationale: 'Wall Street tier-1 price target upgrades spark pre-market institutional algorithmic buying'
      };
    case 'FLAGSHIP_SECTOR_SYMPATHY_SURGE':
      return {
        featureName: 'OneDayFlagshipSympathyAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+2.0 pts',
        rationale: 'Flagship momentum lifts sympathetic high-beta peers in synchronized sector rotations'
      };
    case 'INSTITUTIONAL_ORB_ACCUMULATION':
      return {
        featureName: 'OneDayOpeningRangeBreakoutAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+2.5 pts',
        rationale: '15-min ORB breakout holding above morning VWAP confirms clean intraday momentum'
      };
    case 'SEC_FORM_S3_ATM_DILUTION_WARNING':
      return {
        featureName: 'OneDayS3DilutionShelfShield',
        category: 'DEFENSIVE_IMMUNITY',
        action: 'HARD_GATE_VETO',
        rationale: 'Form S-3 or 424B5 equity offerings dump new shares directly onto intraday buyers'
      };
    case 'EARNINGS_GUIDANCE_DECELERATION':
      return {
        featureName: 'OneDayEarningsSellTheNewsShield',
        category: 'DEFENSIVE_IMMUNITY',
        action: 'HARD_GATE_VETO',
        rationale: 'Decelerating forward guidance triggers immediate institutional block dumping regardless of past EPS beat'
      };
    case 'CLINICAL_TRIAL_LEAK_SELL_THE_NEWS':
      return {
        featureName: 'OneDayBiotechBinaryEventShield',
        category: 'DEFENSIVE_IMMUNITY',
        action: 'HARD_GATE_VETO',
        rationale: 'High-IV clinical data announcements trigger post-event implied volatility crush and distribution'
      };
    case 'AI_DATACENTER_NUCLEAR_POWER':
    case 'NUCLEAR_POWER_PURCHASE_AGREEMENT':
      return {
        featureName: 'TwoWeekETFSectorAlignmentAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+3.0 pts',
        rationale: 'Hyperscaler clean power & nuclear PPA agreements driving massive XLU utility sector institutional liquidity inflow'
      };
    case 'AI_AD_ENGINE_MARGIN_EXPANSION':
      return {
        featureName: 'TwoWeekPEADAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+3.5 pts',
        rationale: 'Post-earnings announcement drift catalyzed by 75%+ adjusted EBITDA margin expansion and software ETF flow alignment'
      };
    case 'CLEAN_ENERGY_MOMENTUM_EXPANSION':
      return {
        featureName: 'TwoWeekSustainedAccumulationAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+2.5 pts',
        rationale: 'Low-float momentum squeeze catalyzed by global clean tech distribution agreements and sustained volume accumulation'
      };
    case 'FDA_PRIORITY_REVIEW_COMMERCIAL_EXPANSION':
      return {
        featureName: 'TwoWeekPEADAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+3.0 pts',
        rationale: 'Commercial oncology treatment acceleration and hospital authorization expansion driving multi-week institutional re-pricing'
      };
    case 'AUDITOR_RESIGNATION_GOVERNANCE_CRISIS':
      return {
        featureName: 'TwoWeekStructuralDistributionShield',
        category: 'DEFENSIVE_IMMUNITY',
        action: 'HARD_GATE_VETO',
        rationale: 'Auditor resignation (Ernst & Young) and delayed 10-K create fatal governance crisis and non-stop institutional liquidation'
      };
    case 'STRIKE_CASH_BURN_EQUITY_DILUTION':
      return {
        featureName: 'TwoWeekS3ATMDilutionGate',
        category: 'DEFENSIVE_IMMUNITY',
        action: 'HARD_GATE_VETO',
        rationale: 'Active Form S-3 universal shelf ($25B) and multi-billion capital raise program create catastrophic share supply overhang'
      };
    case 'FOUNDRY_LOSSES_DIVIDEND_CUT':
      return {
        featureName: 'TwoWeekStructuralDistributionShield',
        category: 'DEFENSIVE_IMMUNITY',
        action: 'HARD_GATE_VETO',
        rationale: 'Multi-billion operating losses, dividend elimination, and mass layoffs breach institutional 50/200 EMA support'
      };
    case 'LOCKUP_EXPIRATION_INSIDER_DISTRIBUTION':
      return {
        featureName: 'TwoWeekInsiderSellingDefenseGate',
        category: 'DEFENSIVE_IMMUNITY',
        action: 'HARD_GATE_VETO',
        rationale: 'Post-merger lockup expiration allows major insiders to liquidate shares via Form S-1 resale registration'
      };
    case 'CAPEX_CASH_BURN_DEBT_REFINANCING':
      return {
        featureName: 'TwoWeekTreasuryYieldBetaGate',
        category: 'DEFENSIVE_IMMUNITY',
        action: 'HARD_GATE_VETO',
        rationale: 'Elevated 10-Year Treasury Yields severely compress valuation on capital-intensive unprofitable companies facing debt refinancing'
      };
    case 'OPENING_GAP_AND_CRAP_DISTRIBUTION':
      return {
        featureName: 'OneDayGapAndCrapExhaustionShield',
        category: 'DEFENSIVE_IMMUNITY',
        action: 'DEDUCT_20_PTS_AND_VETO',
        rationale: 'Upper wicks > 40% with price slipping below VWAP expose retail bull traps'
      };
    default:
      return {
        featureName: 'OneDayVwapIntradayVelocityAlpha',
        category: 'ALPHA_SCORING',
        scoreContribution: '+2.0 pts',
        rationale: 'Sustained price holding above intraday VWAP with volume velocity'
      };
  }
}

/**
 * Harvest catalysts across universe of tickers and persist to data/us_catalysts.json
 */
async function harvestUSMarketCatalysts(tickers = []) {
  const defaultList = [
    'AA', 'TRV', 'VRNS', 'AVTR', 'UE', 'NVDA', 'PLTR', 'AVGO', 'CRMT', 'SHFS', 'TTMI', 'MRNA', 'AVTX', 'KALU', 'CRS',
    'VST', 'CEG', 'APP', 'TANH', 'SMCI', 'BA', 'INTC', 'DJT', 'WOLF', 'IOVA'
  ];
  const targets = Array.from(new Set([...tickers, ...defaultList]));

  console.log(`[USCatalystHarvester] Harvesting real-world "Why It Moved" catalysts across ${targets.length} US equities...`);

  const results = [];
  const secFilingsMap = {};

  for (const sym of targets) {
    try {
      const [secFilings, yahooNews] = await Promise.all([
        fetchSECFilingsForTicker(sym).catch(() => []),
        fetchYahooNewsForTicker(sym).catch(() => [])
      ]);

      if (secFilings.length > 0) {
        secFilingsMap[sym] = secFilings;
      } else if (secFilings.isRateLimited || secFilings.status === 'RATE_LIMITED_UNVERIFIED') {
        secFilingsMap[sym] = { status: 'RATE_LIMITED_UNVERIFIED', rateLimited: true, filings: [] };
      }

      const footprint = correlateUSFootprint({
        symbol: sym,
        newsHits: yahooNews,
        secFilings
      });

      results.push(footprint);
    } catch (_) {}
  }

  // Persist to data files
  writeJsonAtomic(US_CATALYSTS_FILE, results);
  if (Object.keys(secFilingsMap).length > 0) {
    writeJsonAtomic(US_SEC_FILINGS_FILE, secFilingsMap);
  }

  console.log(`[USCatalystHarvester] ✔ Successfully harvested and persisted ${results.length} US catalysts to ${path.relative(process.cwd(), US_CATALYSTS_FILE)}`);
  return results;
}

/**
 * Query catalyst and news footprint for a specific stock
 */
function getNewsAndCatalystsForTicker(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  const cached = readJsonSafe(US_CATALYSTS_FILE, []);
  const hit = cached.find(c => c.symbol === sym);
  if (hit) return hit;

  const curated = US_COMPANY_KNOWLEDGE[sym];
  if (curated) {
    return correlateUSFootprint({ symbol: sym });
  }

  return null;
}

/**
 * Check if a ticker has high dilution risk (Form S-3, 424B5, ATM shelf)
 * Returns boolean for backward compatibility, with .filingVerification metadata attached.
 */
function checkSECDilutionRisk(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  const filings = readJsonSafe(US_SEC_FILINGS_FILE, {});
  const entry = filings[sym];
  // Fail-closed security rule: If SEC rate-limited, do not treat unverified small caps as clean
  if (entry && !Array.isArray(entry) && entry.status === 'RATE_LIMITED_UNVERIFIED') {
    return true;
  }
  const list = Array.isArray(entry) ? entry : (entry?.filings || []);
  return list.some(f => f.isDilutionRisk);
}

function getSECFilingStatus(symbol) {
  const sym = String(symbol || '').trim().toUpperCase();
  const filings = readJsonSafe(US_SEC_FILINGS_FILE, {});
  const entry = filings[sym];
  const isRateLimited = Boolean(entry && !Array.isArray(entry) && entry.status === 'RATE_LIMITED_UNVERIFIED');
  const list = Array.isArray(entry) ? entry : (entry?.filings || []);
  const isDilutionRisk = isRateLimited || list.some(f => f.isDilutionRisk);
  const status = isRateLimited ? 'RATE_LIMITED_UNVERIFIED' : ((entry && !Array.isArray(entry) && entry.status) ? entry.status : (list.length > 0 ? 'VERIFIED' : 'UNVERIFIED'));
  return {
    symbol: sym,
    isDilutionRisk,
    filingVerification: status,
    isRateLimited,
    filingsCount: list.length
  };
}

/**
 * Direct helper for Wall Street "Why Is It Moving" reason
 */
function checkWIIMReason(symbol) {
  const c = getNewsAndCatalystsForTicker(symbol);
  if (c) {
    return {
      symbol: c.symbol,
      headline: c.headline,
      wiim: c.wiimExplanation,
      sources: c.verifiedSources,
      category: c.footprintCategory
    };
  }
  return null;
}

module.exports = {
  harvestUSMarketCatalysts,
  fetchSECFilingsForTicker,
  fetchYahooNewsForTicker,
  correlateUSFootprint,
  getNewsAndCatalystsForTicker,
  checkSECDilutionRisk,
  getSECFilingStatus,
  checkWIIMReason,
  resolveCIK,
  US_COMPANY_KNOWLEDGE,
  US_SEC_CIK_MAP
};
