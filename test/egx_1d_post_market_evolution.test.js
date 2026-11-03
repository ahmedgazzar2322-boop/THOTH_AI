'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const evolutionEngine = require('../egx_evolution_engine.js');
const egxCatalystHarvester = require('../egx_catalyst_harvester.js');
const confluence = require('../confluence.js');

test('1-DAY SWING: audit1DDaySwingPicks audits 1-Day picks and populates Bucket 1A & 1B autopsies', () => {
  const audit = evolutionEngine.audit1DDaySwingPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.ok(audit.total1DPicksAnalyzed > 0, 'Must analyze 1D historical picks');

  // BUCKET 1A: 1D Winners
  const b1A = audit.bucket1A_Winners;
  assert.ok(b1A.winningPicksCount > 0, 'Bucket 1A must contain winning 1D picks');
  assert.ok(b1A.averageGainPct > 0, '1D winning picks average gain must be positive');
  assert.ok(b1A.dnaDrivers.vwapHoldRate > 0.70, '1D winners must show strong VWAP hold rate (> 70%)');
  assert.ok(b1A.dnaDrivers.rvolVelocityAverage > 0, '1D winners must track RVOL velocity');
  assert.ok(b1A.topWinningPicks.length > 0, 'Top 1D winning picks must be listed');

  // BUCKET 1B: 1D Losers
  const b1B = audit.bucket1B_Losers;
  assert.ok(b1B.total1DLosingPicksAudited > 0, 'Bucket 1B must contain losing 1D picks');
  assert.ok(b1B.averageLossPct < 0, '1D losing picks average loss must be negative');
  assert.ok(
    b1B.rootCauses.openingSurgeGapFadeBullTraps.count > 0 ||
    b1B.rootCauses.marginCallLiquidationCascades.count > 0 ||
    b1B.rootCauses.illiquidAirPocketSlippage.count > 0,
    'Must identify institutional 1D root causes'
  );
});

test('1-DAY SWING: scanEntireMarketTape1D scans 100% of closing tape and auto-syncs egx_roster.json', () => {
  const scan = evolutionEngine.scanEntireMarketTape1D();
  assert.ok(scan, 'Tape scan must be returned');
  assert.ok(scan.totalTapeCount >= 270, 'Must scan 100% of closing exchange tape (270+ equities)');
  assert.ok(scan.gainersCount > 0, 'Must identify Sector 2A gainers');
  assert.ok(scan.declinersCount > 0, 'Must identify Sector 2B decliners');
  assert.ok(scan.sector2A_GainersAudit.length > 0, 'Sector 2A top gainers audit must be populated');
  assert.ok(scan.sector2B_DeclinersAudit.length > 0, 'Sector 2B top decliners audit must be populated');

  // Verify sample gainer pre-breakout clues and catalyst footprint
  const sampleWinner = scan.sector2A_GainersAudit[0];
  assert.ok(sampleWinner.symbol, 'Winner must have symbol');
  assert.ok(sampleWinner.preBreakoutPatterns, 'Winner must have pre-breakout pattern analysis');
  assert.ok(sampleWinner.whyItMovedToday, 'Winner must have whyItMovedToday disclosure analysis');
  assert.ok(sampleWinner.whyItMovedToday.primaryCatalystType, 'Winner must have primary catalyst type');

  // Verify sample decliner pre-crash clues and preemptive immunity tag
  const sampleLoser = scan.sector2B_DeclinersAudit[0];
  assert.ok(sampleLoser.symbol, 'Loser must have symbol');
  assert.ok(sampleLoser.preCrashPatterns, 'Loser must have pre-crash pattern analysis');
  assert.ok(sampleLoser.preemptiveImmunityTag, 'Loser must have suggested preemptive immunity tag');
  assert.ok(sampleLoser.whyItFellToday, 'Loser must have whyItFellToday analysis');

  // Verify multi-site disclosure sources catalog
  assert.ok(scan.harvestedSourcesCatalog.length >= 8, 'Must query at least 8 Egyptian and international sources');
});

test('1-DAY SWING: Multi-Site Catalyst Harvester correlates news with order-book footprints', () => {
  const footprintAnalysis = egxCatalystHarvester.correlateFootprintWithNews({
    symbol: 'ABUK',
    row: { price: 95.0, vwap: 94.0, changePct: 3.2, volume: 4500000, rvol: 2.1 },
    catalyst: { title: 'Q1 Net Profit Leaps +119%', type: 'earnings' }
  });

  assert.ok(footprintAnalysis, 'Footprint correlation analysis must exist');
  assert.equal(footprintAnalysis.symbol, 'ABUK');
  assert.equal(footprintAnalysis.primaryCatalystType, 'EARNINGS_ACCELERATION_BEAT');
  assert.equal(footprintAnalysis.confluenceFeatureDetector.feature, 'OneDayNewsCatalystAlpha');
  assert.ok(footprintAnalysis.verifiedSources.length > 0, 'Must cite verified news sources');
});

test('1-DAY SWING: run1DBacktest validates Win Rate and Profit Factor improvement', () => {
  const backtest = evolutionEngine.run1DBacktest();
  assert.ok(backtest, 'Backtest report must be returned');
  assert.ok(backtest.metrics.enhancedWinRatePct > backtest.metrics.baselineWinRatePct, 'Enhanced features must improve 1-Day Win Rate');
  assert.ok(backtest.metrics.profitFactorAfter > backtest.metrics.profitFactorBefore, 'Enhanced features must improve 1-Day Profit Factor');
  assert.ok(backtest.evaluatedFilesCount > 0, 'Backtest must evaluate real candle files in data/candles/');
});

test('1-DAY SWING: runDailyPostMarketEvolution1D saves daily log to data/daily_evolution/egx_1d_YYYY-MM-DD.json', () => {
  const todayStr = '2026-10-22';
  const report = evolutionEngine.runDailyPostMarketEvolution1D({ date: todayStr });
  assert.ok(report, 'Evolution summary must be returned');
  assert.equal(report.horizon, '1D_SWING');

  const filePath = path.join(__dirname, '..', 'data', 'daily_evolution', `egx_1d_${todayStr}.json`);
  assert.ok(fs.existsSync(filePath), `Log file ${filePath} must exist`);

  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.equal(raw.date, todayStr);
  assert.equal(raw.horizon, '1D_SWING');
  assert.ok(raw.part1_Sabeq1DPicksAudit, 'Part 1 1D audit must exist in saved log');
  assert.ok(raw.part2_EntireMarketTape, 'Part 2 market tape scan must exist in saved log');
  assert.ok(raw.part3_MultiSiteCatalystHarvester, 'Part 3 catalyst harvester must exist in saved log');
  assert.ok(raw.part4_WalkForwardValidation, 'Part 4 walk-forward validation must exist in saved log');
  assert.ok(raw.newFeaturesEvolved.length >= 8, 'Must document evolved 1-Day alphas and protective shields');
});

test('Confluence Integration: 1-Day Intraday VWAP Hold & ORB Velocity Alpha (+2.0 pts)', () => {
  const scoreWithout = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'TEST_STOCK',
    horizon: '1D_SWING',
    row: { price: 9.5, vwap: 9.8, rvol: 1.1, changePct: 2.0 }
  });

  const scoreWith = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'TEST_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.0, vwap: 9.8, rvol: 1.6, changePct: 2.0 }
  });

  assert.ok(scoreWith.score > scoreWithout.score, 'VWAP hold and ORB velocity must increase 1D master score');
});

test('Confluence Integration: 1-Day Order Book Depth & Passive Bid Wall Alpha (+1.5 pts)', () => {
  const scoreBalanced = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'TEST_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.0, vwap: 9.8, rvol: 1.6, changePct: 2.0, bidVol: 1000000, askVol: 1000000 }
  });

  const scoreBidWall = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'TEST_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.0, vwap: 9.8, rvol: 1.6, changePct: 2.0, bidVol: 1500000, askVol: 1000000 }
  });

  assert.equal(
    Math.round((scoreBidWall.score - scoreBalanced.score) * 10) / 10,
    1.5,
    'Institutional bid wall (bid/ask >= 1.35x) must award exactly +1.5 pts'
  );
});

test('Confluence Integration: 1-Day News Catalyst Acceleration Alpha (+1.5 pts)', () => {
  const scoreGeneric = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'UNKNOWN_EQUITY',
    horizon: '1D_SWING',
    row: { price: 95.0, vwap: 94.0, rvol: 1.6, changePct: 2.0 }
  });

  const scoreCatalyst = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'EAST', // Eastern Company in egx_catalysts.json with type earnings
    horizon: '1D_SWING',
    row: { price: 95.0, vwap: 94.0, rvol: 1.6, changePct: 2.0 }
  });

  assert.ok(scoreCatalyst.score > scoreGeneric.score, 'Confirmed exchange disclosure/earnings beat must boost 1D score');
});

test('Confluence Integration: Trap Shield L4-T12e rejects 1D entries during broker margin call liquidation cascade', () => {
  const evalResult = confluence.evaluate({
    symbol: 'MARGIN_DUMP',
    horizonInfo: { horizonCode: '1D_SWING' },
    executionTime: '13:00', // Inside 12:30–13:30 CLT margin cascade window
    quote: { price: 10.0, bid: 9.9, ask: 10.1 },
    row: { price: 10.0, vwap: 10.5, changePct: -1.8, volume: 3000000, avgVolume10d: 2000000 }
  });

  const marginGate = evalResult.gates.find(g => g.id === 'trap_1d_margin_cascade_shield');
  assert.ok(marginGate, 'trap_1d_margin_cascade_shield must be present');
  assert.equal(marginGate.pass, false, '1D entries during 12:30–13:30 margin dump must fail gate');
});

test('Confluence Integration: Trap Shield L4-T12f rejects 1D entries with news gap-up exhaustion fade upper wick', () => {
  const evalResult = confluence.evaluate({
    symbol: 'EXHAUSTION_STOCK',
    horizonInfo: { horizonCode: '1D_SWING' },
    quote: { price: 19.0, bid: 18.9, ask: 19.1 },
    row: {
      price: 19.0,
      open: 20.0,
      high: 22.0,
      low: 18.0,
      gapPct: 3.5, // Gapped up >= 2.0%
      volume: 3000000,
      avgVolume10d: 2000000
    } // Upper wick: (22 - 20) / (22 - 18) = 50% >= 45%, and price (19.0) < open (20.0)
  });

  const newsExhaustionGate = evalResult.gates.find(g => g.id === 'trap_1d_news_exhaustion_shield');
  assert.ok(newsExhaustionGate, 'trap_1d_news_exhaustion_shield must be present');
  assert.equal(newsExhaustionGate.pass, false, 'News gap-up exhaustion upper wick fade must fail gate');
});

test('Confluence Integration: Trap Shield L4-T12g rejects 1D setups with sub-2.0M EGP turnover (Air-Pocket Slippage)', () => {
  const evalResult = confluence.evaluate({
    symbol: 'PENNY_STOCK',
    horizonInfo: { horizonCode: '1D_SWING' },
    quote: { price: 5.0, bid: 4.9, ask: 5.1 },
    row: { price: 5.0, volume: 100000, avgVolume10d: 80000 } // Turnover: 500,000 EGP < 2,000,000 EGP
  });

  const illiquidGate = evalResult.gates.find(g => g.id === 'trap_1d_illiquid_air_pocket_shield');
  assert.ok(illiquidGate, 'trap_1d_illiquid_air_pocket_shield must be present');
  assert.equal(illiquidGate.pass, false, 'Sub-2.0M EGP turnover setup must fail 1D protective gate');
});

test('Confluence Integration: Trap Shield L4-T12h rejects 1D entries during dividend ex-date nominal drop', () => {
  const evalResult = confluence.evaluate({
    symbol: 'DTPP', // In egx_catalysts.json with type dividend
    horizonInfo: { horizonCode: '1D_SWING' },
    quote: { price: 15.0, bid: 14.8, ask: 15.2 },
    row: { price: 15.0, changePct: -3.5, volume: 5000000, avgVolume10d: 3000000 }
  });

  const dividendGate = evalResult.gates.find(g => g.id === 'trap_1d_dividend_ex_date_shield');
  assert.ok(dividendGate, 'trap_1d_dividend_ex_date_shield must be present');
  assert.equal(dividendGate.pass, false, 'Cash dividend ex-date price drop must fail 1D gate');
});

test('Confluence Integration: tagHorizon properly assigns 1D_DAY2_CONTINUATION and 1D_SWING profiles', () => {
  const day2Horizon = confluence.tagHorizon({
    topGainerResult: { setupType: 'DAY2_CONTINUATION' }
  });
  assert.equal(day2Horizon.horizonCode, '1D_DAY2_CONTINUATION', 'Must assign 1D_DAY2_CONTINUATION');
  assert.equal(day2Horizon.holdDays, 1, 'Day-2 continuation holdDays must be 1');

  const coilHorizon = confluence.tagHorizon({
    settlement: 'T0',
    topGainerResult: { isCandidate: true }
  });
  assert.equal(coilHorizon.horizonCode, '1D_SWING', 'Must assign 1D_SWING for T0 coiling setup');
  assert.equal(coilHorizon.holdDays, 1, '1D swing holdDays must be 1');
});

test('Confluence Integration: 12-hour AM/PM and 24-hour time handling in margin & opening surge windows', () => {
  // Margin cascade window (12:30–13:30 CLT)
  assert.equal(confluence.isMarginCascadeWindow('12:30'), true, '12:30 must be in margin window');
  assert.equal(confluence.isMarginCascadeWindow('12:45 PM'), true, '12:45 PM must be in margin window');
  assert.equal(confluence.isMarginCascadeWindow('13:00'), true, '13:00 must be in margin window');
  assert.equal(confluence.isMarginCascadeWindow('13:15'), true, '13:15 must be in margin window');
  assert.equal(confluence.isMarginCascadeWindow('01:15 PM'), true, '01:15 PM must be in margin window');
  assert.equal(confluence.isMarginCascadeWindow('1:15 PM'), true, '1:15 PM must be in margin window');
  assert.equal(confluence.isMarginCascadeWindow('13:30'), true, '13:30 must be in margin window');
  assert.equal(confluence.isMarginCascadeWindow('01:30 PM'), true, '01:30 PM must be in margin window');
  assert.equal(confluence.isMarginCascadeWindow('11:00 AM'), false, '11:00 AM must be outside margin window');
  assert.equal(confluence.isMarginCascadeWindow('02:00 PM'), false, '02:00 PM must be outside margin window');

  // Opening surge window (10:00–10:15 CLT)
  assert.equal(confluence.isOpeningSurgeWindow('10:00'), true, '10:00 must be in surge window');
  assert.equal(confluence.isOpeningSurgeWindow('10:05 AM'), true, '10:05 AM must be in surge window');
  assert.equal(confluence.isOpeningSurgeWindow('10:15 AM'), true, '10:15 AM must be in surge window');
  assert.equal(confluence.isOpeningSurgeWindow('10:30 AM'), false, '10:30 AM must be outside surge window');
});

test('Confluence Integration: Top-level horizon: "1D_SWING" triggers trap_1d_margin_cascade_shield on 01:15 PM dumps', () => {
  const evalResult = confluence.evaluate({
    symbol: 'MARGIN_DROP',
    horizon: '1D_SWING', // Passed at top level, not inside horizonInfo
    executionTime: '01:15 PM', // 12-hour PM format
    quote: { price: 10.0, bid: 9.9, ask: 10.1 },
    row: { price: 10.0, vwap: 10.5, changePct: -1.8, volume: 3000000, avgVolume10d: 2000000 }
  });

  const marginGate = evalResult.gates.find(g => g.id === 'trap_1d_margin_cascade_shield');
  assert.ok(marginGate, 'trap_1d_margin_cascade_shield must be active');
  assert.equal(marginGate.pass, false, '1D trade during 01:15 PM dump must fail gate veto');
});

test('Confluence Integration: 1-Day Flagship Sector Sympathy Alpha (+1.0 pt)', () => {
  // Setup mock sympathy matrix where Cables leader is surging
  const mockSympathyFile = path.join(__dirname, '..', 'data', 'egx_sympathy_matrix.json');
  const originalSympathy = fs.readFileSync(mockSympathyFile, 'utf8');
  try {
    const sympathyData = JSON.parse(originalSympathy);
    if (!sympathyData.sectors) sympathyData.sectors = {};
    sympathyData.sectors.IndustrialsAndCables = {
      sectorName: 'Industrials & Cables',
      leaderSymbol: 'SWDY',
      isLeaderSurging: true,
      laggingPeers: [{ symbol: 'TEST_PEER', rvol: 1.8 }]
    };
    fs.writeFileSync(mockSympathyFile, JSON.stringify(sympathyData, null, 2), 'utf8');

    const scoreLeaderNotSurging = confluence.masterScore({
      quant: { composite: 70 },
      symbol: 'TEST_ISOLATED',
      horizon: '1D_SWING',
      row: { price: 10.0, vwap: 10.0, rvol: 1.0, changePct: 0.0 }
    });

    const scoreLaggingPeer = confluence.masterScore({
      quant: { composite: 70 },
      symbol: 'TEST_PEER',
      horizon: '1D_SWING',
      row: { price: 10.0, vwap: 10.0, rvol: 1.0, changePct: 0.0 }
    });

    assert.equal(
      Math.round((scoreLaggingPeer.score - scoreLeaderNotSurging.score) * 10) / 10,
      1.0,
      'Lagging peer behind surging leader must receive exactly +1.0 pt 1D sympathy bonus'
    );
  } finally {
    fs.writeFileSync(mockSympathyFile, originalSympathy, 'utf8');
  }
});

test('Confluence Integration: confluence.runEvolution1D is exported and executes full 1D cycle', () => {
  assert.equal(typeof confluence.runEvolution1D, 'function', 'runEvolution1D must be exported');
  const report = confluence.runEvolution1D({ date: '2026-10-22' });
  assert.ok(report, 'Report must be returned');
  assert.equal(report.horizon, '1D_SWING');
  assert.ok(report.part1_Sabeq1DPicksAudit.total1DPicksAnalyzed > 0);
  assert.ok(report.part2_EntireMarketTape.totalTapeCount >= 270);
});

test('Catalyst Harvester: Arabic text normalization and fuzzy alias matching handles Egyptian corporate disclosures', () => {
  // Test normalizeArabicText
  assert.equal(
    egxCatalystHarvester.normalizeArabicText('أبوقير للأسمدة والصناعات الكيماوية'),
    'ابوقير للاسمده والصناعات الكيماويه'
  );
  assert.equal(
    egxCatalystHarvester.normalizeArabicText('شَرِكَةُ مِصْرَ لِإِنْتَاجِ الْأَسْمِدَةِ - مُوبْكُو'),
    'شركه مصر لانتاج الاسمده موبكو'
  );

  // Test matchesAlias with variations in spelling and spacing
  assert.equal(
    egxCatalystHarvester.matchesAlias('أفصحت شركة أبو قير للأسمدة عن توزيع كوبون نقدي', 'ابو قير'),
    true,
    'Must match different alef variations'
  );
  assert.equal(
    egxCatalystHarvester.matchesAlias('أفصحت شركة أبوقير للأسمدة عن أرباح قياسية', 'أبو قير'),
    true,
    'Must match compound spacing variations'
  );
  assert.equal(
    egxCatalystHarvester.matchesAlias('مبيعات مجموعة طلعت مصطفي تتجاوز التوقعات', 'طلعت مصطفى'),
    true,
    'Must match alef maksura vs yaa variations'
  );
  assert.equal(
    egxCatalystHarvester.matchesAlias('الشرقية - ايسترن كومباني توزع ارباح نقدية', 'إيسترن كومباني'),
    true,
    'Must match Eastern Company spelling'
  );
});

test('Walk-Forward Validation: .bak backup files are created for code files before deployment', () => {
  const confBak = path.join(__dirname, '..', 'confluence.js.bak');
  const engineBak = path.join(__dirname, '..', 'egx_evolution_engine.js.bak');
  const harvesterBak = path.join(__dirname, '..', 'egx_catalyst_harvester.js.bak');

  assert.ok(fs.existsSync(confBak), 'confluence.js.bak must exist on disk');
  assert.ok(fs.existsSync(engineBak), 'egx_evolution_engine.js.bak must exist on disk');
  assert.ok(fs.existsSync(harvesterBak), 'egx_catalyst_harvester.js.bak must exist on disk');

  assert.ok(fs.statSync(confBak).size > 10000, 'confluence.js.bak must be non-empty');
  assert.ok(fs.statSync(engineBak).size > 10000, 'egx_evolution_engine.js.bak must be non-empty');
  assert.ok(fs.statSync(harvesterBak).size > 5000, 'egx_catalyst_harvester.js.bak must be non-empty');
});

test('Confluence Integration: 1-Day Macro Commodity & FX Export Tailwinds Alpha (+1.5 pts)', () => {
  const scoreNonExport = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'GENERIC_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.0, vwap: 9.8, rvol: 1.6, changePct: 2.0, sector: 'Consumer Services' }
  });

  const scoreExportLeader = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'GENERIC_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.0, vwap: 9.8, rvol: 1.6, changePct: 2.0, sector: 'Basic Materials & Chemicals' }
  });

  assert.equal(
    Math.round((scoreExportLeader.score - scoreNonExport.score) * 10) / 10,
    1.5,
    'Dollar-earning exporter must receive exactly +1.5 pts macro tailwind alpha'
  );
});

test('Confluence Integration: 1-Day Upper-Channel VWAP Expansion Momentum Alpha (+1.5 pts)', () => {
  const scoreLowerChannel = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'TEST_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.0, open: 10.0, high: 11.0, low: 9.5, vwap: 9.8, rvol: 1.6, changePct: 2.0 } // 10.0 < 9.5 + 1.5*0.75 = 10.625
  });

  const scoreUpperChannel = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'TEST_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.8, open: 10.0, high: 11.0, low: 9.5, vwap: 9.8, rvol: 1.6, changePct: 2.0 } // 10.8 >= 10.625 & 10.8 >= 9.8*1.005
  });

  assert.equal(
    Math.round((scoreUpperChannel.score - scoreLowerChannel.score) * 10) / 10,
    1.5,
    'Upper-channel intraday momentum (close in top 25% of range above VWAP) must award +1.5 pts'
  );
});

test('Confluence Integration: 1-Day Institutional Block Order Absorption Alpha (+1.5 pts)', () => {
  const scoreLowVol = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'TEST_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.0, open: 9.8, high: 10.05, low: 9.7, vwap: 9.9, volume: 500000, rvol: 1.6, changePct: 2.0 }
  });

  const scoreBlockVol = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'TEST_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.0, open: 9.8, high: 10.05, low: 9.7, vwap: 9.9, volume: 1500000, rvol: 1.6, changePct: 2.0 }
  });

  assert.equal(
    Math.round((scoreBlockVol.score - scoreLowVol.score) * 10) / 10,
    1.5,
    'Volume >= 1.0M shares with clean candle wick <= 25% must award +1.5 pts block absorption alpha'
  );
});

test('Confluence Integration: Trap Shield L4-T12i rejects order book spoofing and phantom bid walls', () => {
  const evalPhantom = confluence.evaluate({
    symbol: 'SPOOF_STOCK',
    horizonInfo: { horizonCode: '1D_SWING' },
    quote: { price: 10.0, bid: 9.95, ask: 10.05 },
    row: {
      price: 9.5,
      vwap: 10.0, // Price (9.5) < VWAP (10.0)
      changePct: -1.5, // Dumping
      bidVol: 3000000,
      askVol: 1000000, // bid/ask >= 2.5x (Phantom Wall)
      volume: 2500000
    }
  });

  const spoofGate = evalPhantom.gates.find(g => g.id === 'trap_1d_order_book_spoofing_shield');
  assert.ok(spoofGate, 'trap_1d_order_book_spoofing_shield must exist');
  assert.equal(spoofGate.pass, false, 'Phantom bid wall failing below VWAP must fail gate');

  const evalSpreadBlowout = confluence.evaluate({
    symbol: 'WIDE_SPREAD',
    horizonInfo: { horizonCode: '1D_SWING' },
    quote: { price: 10.0, bid: 9.75, ask: 10.05 }, // spread = 0.30 / 10.0 = 3.0% >= 2.0%
    row: { price: 10.0, vwap: 9.9, changePct: 1.0, volume: 2500000 }
  });

  const spreadGate = evalSpreadBlowout.gates.find(g => g.id === 'trap_1d_order_book_spoofing_shield');
  assert.ok(spreadGate, 'trap_1d_order_book_spoofing_shield must exist');
  assert.equal(spreadGate.pass, false, 'Abnormally wide bid-ask spread must fail gate');
});

test('Confluence Integration: Trap Shield L4-T12j rejects entries in pre-closing auction distribution window', () => {
  const evalAuctionDump = confluence.evaluate({
    symbol: 'AUCTION_DUMP',
    horizonInfo: { horizonCode: '1D_SWING' },
    executionTime: '14:10', // Inside 14:00 - 14:30 CLT
    quote: { price: 10.0, bid: 9.9, ask: 10.1 },
    row: { price: 9.8, vwap: 10.0, changePct: -1.0, volume: 3000000 }
  });

  const auctionGate = evalAuctionDump.gates.find(g => g.id === 'trap_1d_closing_auction_cross_dump_shield');
  assert.ok(auctionGate, 'trap_1d_closing_auction_cross_dump_shield must exist');
  assert.equal(auctionGate.pass, false, '14:10 dump into closing auction must fail 1D gate');
});

test('Confluence Integration: isClosingAuctionWindow accurately handles 24h and 12h AM/PM formats', () => {
  assert.equal(confluence.isClosingAuctionWindow('14:00'), true);
  assert.equal(confluence.isClosingAuctionWindow('02:00 PM'), true);
  assert.equal(confluence.isClosingAuctionWindow('2:15 PM'), true);
  assert.equal(confluence.isClosingAuctionWindow('14:25'), true);
  assert.equal(confluence.isClosingAuctionWindow('14:30'), true);
  assert.equal(confluence.isClosingAuctionWindow('02:30 PM'), true);
  assert.equal(confluence.isClosingAuctionWindow('13:50'), false);
  assert.equal(confluence.isClosingAuctionWindow('02:35 PM'), false);
});

test('Confluence Integration: 1-Day Opening-Ignition Velocity Surge Alpha (+1.5 pts)', () => {
  const scoreLowVelocity = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'TEST_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.0, vwap: 9.98, rvol: 2.1, changePct: 2.0 } // 10.0 < 9.98 * 1.008 (10.0598)
  });

  const scoreIgnition = confluence.masterScore({
    quant: { composite: 70 },
    symbol: 'TEST_STOCK',
    horizon: '1D_SWING',
    row: { price: 10.1, vwap: 9.98, rvol: 2.1, changePct: 2.0 } // 10.1 >= 10.0598
  });

  assert.equal(
    Math.round((scoreIgnition.score - scoreLowVelocity.score) * 10) / 10,
    1.5,
    'High velocity opening ignition (rvol >= 2.0x, price > vwap*1.008) must award +1.5 pts'
  );
});

test('Confluence Integration: 1-Day London GDR Arbitrage Convergence Lift (+1.5 pts)', () => {
  const mockGdrFile = path.join(__dirname, '..', 'data', 'gdr_depository_flows.json');
  const originalGdr = fs.readFileSync(mockGdrFile, 'utf8');
  try {
    const flows = JSON.parse(originalGdr);
    if (!flows.securities) flows.securities = {};
    flows.securities.ORAS = { shadowPremiumPct: 0.0, inflowEgp: 0 };
    fs.writeFileSync(mockGdrFile, JSON.stringify(flows, null, 2), 'utf8');

    const scoreNeutralGdr = confluence.masterScore({
      quant: { composite: 40 },
      symbol: 'ORAS',
      horizon: '1D_SWING',
      row: { price: 200.0, vwap: 200.0, rvol: 1.0, changePct: 0.0 }
    });

    flows.securities.ORAS = { shadowPremiumPct: 2.5, inflowEgp: 50000000 };
    fs.writeFileSync(mockGdrFile, JSON.stringify(flows, null, 2), 'utf8');

    const scorePositiveGdr = confluence.masterScore({
      quant: { composite: 40 },
      symbol: 'ORAS',
      horizon: '1D_SWING',
      row: { price: 200.0, vwap: 200.0, rvol: 1.0, changePct: 0.0 }
    });

    assert.equal(
      Math.round((scorePositiveGdr.score - scoreNeutralGdr.score) * 10) / 10,
      1.5,
      'Positive London GDR premium must award +1.5 pts arbitrage convergence lift'
    );
  } finally {
    fs.writeFileSync(mockGdrFile, originalGdr, 'utf8');
  }
});

test('Confluence Integration: Trap Shield L4-T12k rejects 1D entries in 10:00-10:15 CLT opening surge gap-fade trap', () => {
  const evalSurgeFade = confluence.evaluate({
    symbol: 'OPENING_SURGE_DUMP',
    horizonInfo: { horizonCode: '1D_SWING' },
    executionTime: '10:05 AM', // Inside 10:00 - 10:15 CLT
    quote: { price: 10.0, bid: 9.9, ask: 10.1 },
    row: { price: 9.8, open: 10.2, vwap: 10.1, changePct: 1.5, volume: 2000000 } // Gained but fading below open/vwap
  });

  const surgeGate = evalSurgeFade.gates.find(g => g.id === 'trap_1d_opening_surge_bull_trap_shield');
  assert.ok(surgeGate, 'trap_1d_opening_surge_bull_trap_shield must exist');
  assert.equal(surgeGate.pass, false, '10:05 AM fade below open/VWAP must fail gate veto');

  // Outside time window, upper wick rejection > 60%
  const evalWickFade = confluence.evaluate({
    symbol: 'WICK_FADE',
    horizonInfo: { horizonCode: '1D_SWING' },
    executionTime: '11:00 AM',
    quote: { price: 9.0, bid: 8.9, ask: 9.1 },
    row: { price: 9.0, open: 9.0, high: 11.0, low: 8.8, vwap: 9.5, changePct: 2.0 } // wick: (11 - 9) / (11 - 8.8) = 90.9% > 60% and price (9.0) < vwap*0.99
  });

  const wickGate = evalWickFade.gates.find(g => g.id === 'trap_1d_opening_surge_bull_trap_shield');
  assert.ok(wickGate, 'trap_1d_opening_surge_bull_trap_shield must be present');
  assert.equal(wickGate.pass, false, 'Wick rejection > 60% below VWAP must fail gate');
});

test('Confluence Integration: Trap Shield L4-T12l rejects 1D entries with capital reduction / reverse-split dilution', () => {
  const evalDilution = confluence.evaluate({
    symbol: 'DILUTION_STOCK',
    horizonInfo: { horizonCode: '1D_SWING' },
    quote: { price: 5.0, bid: 4.9, ask: 5.1 },
    row: { price: 5.0, changePct: 4.0, volume: 2000000 }
  });

  // Inject a temporary capital reduction catalyst
  const mockCatFile = path.join(__dirname, '..', 'data', 'egx_catalysts.json');
  const originalCat = fs.readFileSync(mockCatFile, 'utf8');
  try {
    const cats = JSON.parse(originalCat);
    cats.push({
      symbol: 'DILUTION_STOCK',
      title: 'تخفيض رأس المال وتجزئة القيمة الاسمية للسهم',
      type: 'capital_reduction'
    });
    fs.writeFileSync(mockCatFile, JSON.stringify(cats, null, 2), 'utf8');

    const evalWithReduction = confluence.evaluate({
      symbol: 'DILUTION_STOCK',
      horizonInfo: { horizonCode: '1D_SWING' },
      quote: { price: 5.0, bid: 4.9, ask: 5.1 },
      row: { price: 5.0, changePct: 4.0, volume: 2000000 }
    });

    const dilutionGate = evalWithReduction.gates.find(g => g.id === 'trap_1d_capital_reduction_dilution_shield');
    assert.ok(dilutionGate, 'trap_1d_capital_reduction_dilution_shield must exist');
    assert.equal(dilutionGate.pass, false, 'Capital reduction corporate restructuring must fail gate veto');
  } finally {
    fs.writeFileSync(mockCatFile, originalCat, 'utf8');
  }
});

test('Catalyst Harvester: Correlates global commodity feeds (Fertilizers, Steel, Gold, Oil, Natural Gas)', () => {
  assert.ok(egxCatalystHarvester.COMMODITY_FEEDS, 'COMMODITY_FEEDS must be exported');
  assert.ok(egxCatalystHarvester.COMMODITY_FEEDS.fertilizers, 'Must track Fertilizers');
  assert.ok(egxCatalystHarvester.COMMODITY_FEEDS.steel, 'Must track Steel');
  assert.ok(egxCatalystHarvester.COMMODITY_FEEDS.gold, 'Must track Gold');
  assert.ok(egxCatalystHarvester.COMMODITY_FEEDS.oil, 'Must track Crude Oil');
  assert.ok(egxCatalystHarvester.COMMODITY_FEEDS.naturalGas, 'Must track Natural Gas');

  const footprintSteel = egxCatalystHarvester.correlateFootprintWithNews({
    symbol: 'ESRS',
    row: { price: 90.0, vwap: 89.0, changePct: 3.5, volume: 1500000, rvol: 1.8 }
  });

  assert.equal(footprintSteel.primaryCatalystType, 'COMMODITY_MACRO_TAILWIND');
  assert.equal(footprintSteel.confluenceFeatureDetector.feature, 'OneDayMacroTailwindsAlpha');
  assert.ok(footprintSteel.verifiedSources.some(s => s.includes('Commodity Feeds')));
});

test('Confluence Integration: num() gracefully parses Arabic numerals and thousands separators', () => {
  assert.equal(confluence.num('٢٬٠٠٠٬٠٠٠'), 2000000, 'Must convert Eastern Arabic numerals and Arabic comma');
  assert.equal(confluence.num('2,500,000.50'), 2500000.50, 'Must parse standard comma separated floats');
  assert.equal(confluence.num('  +15.5%  '), 15.5, 'Must strip whitespace and percentage sign');
  assert.equal(confluence.num('١٢٫٧٥'), 12.75, 'Must handle Arabic decimal point');
  assert.equal(confluence.num(null), null);
  assert.equal(confluence.num('invalid'), null);
});

test('Agent 8 Self-Healing QA: Walk-forward verification confirms zero failures remaining', () => {
  const report = evolutionEngine.runDailyPostMarketEvolution1D({ date: '2026-10-23' });
  assert.ok(report.part4_WalkForwardValidation, 'Must contain walk-forward validation');
  assert.ok(report.part4_WalkForwardValidation.selfHealingQALoop, 'Must contain self-healing QA loop');
  assert.equal(report.part4_WalkForwardValidation.selfHealingQALoop.status, 'VERIFIED_ZERO_FAILURES');
  assert.equal(report.part4_WalkForwardValidation.selfHealingQALoop.failuresRemaining, 0);
  assert.equal(report.part4_WalkForwardValidation.selfHealingQALoop.agent8QaVerification, 'PASSED_WITH_ZERO_ERRORS');
});

test('DOOMSDAY MANIFEST: Agent 1 Doomsday Manifest certifies zero failures for 1-Day Swing', () => {
  const manifestPath = path.join(__dirname, '..', 'doomsday_failure_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'doomsday_failure_manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.auditSummary.failures_remaining, 0, 'failures_remaining must be strictly 0');
  assert.equal(manifest.auditSummary.prosecutionStatus, 'CERTIFIED_IMMUNE');
  assert.equal(manifest.doomsdayVerdict, 'PASSED_WITH_ZERO_FAILURES');

  const egx1DVectors = manifest.attackVectors.filter(v => v.vectorId.startsWith('ATK-EGX-1D'));
  assert.ok(egx1DVectors.length >= 25, 'Must contain at least 25 EGX 1D attack vectors');
  assert.ok(egx1DVectors.every(v => v.status === 'RESOLVED'), 'All 1D attack vectors must be resolved');
});

test('45 INSTITUTIONAL FEATURES: evaluateAll45Features calibrates 1D_SWING profile dynamically', () => {
  const eval45 = confluence.evaluateAll45InstitutionalFeatures('COMI', [
    { open: 70, high: 72, low: 69.5, close: 71.5, volume: 3000000 }
  ], { price: 71.5, vwap: 71.0, rvol: 1.8 }, {}, {}, null, { horizonCode: '1D_SWING' });

  assert.ok(eval45, '45 Features evaluation must return result');
  assert.equal(eval45.totalFeatures, 45, 'Must evaluate 45 institutional features');
  assert.equal(eval45.features.f42_dynamicAtrChandelierStop.targetGainPct, 10.0, '1D target must be 10.0%');
  assert.equal(eval45.features.f39_regimeAdaptiveWeights.calibratedWeights.quant, 0.65, '1D quant weight must be 65%');
  assert.equal(eval45.hardVetoTriggered, false, 'Clean 1D setup must not trigger hard veto');
});

test('TAG HORIZON: Preserves explicit 1D_SWING and 1D_DAY2_CONTINUATION even with fundamental.score >= 80', () => {
  const res1D = confluence.tagHorizon({
    symbol: 'COMI',
    fundamental: { score: 88, institutionalQualityScore: 92 },
    masterScore: 78,
    horizonCode: '1D_SWING'
  });
  assert.equal(res1D.horizon, '1D_SWING', 'Must preserve 1D_SWING despite fundScore >= 80');
  assert.equal(res1D.holdDays, 1, '1D holdDays must be 1');

  const resDay2 = confluence.tagHorizon({
    symbol: 'VALU',
    fundamental: { score: 82 },
    masterScore: 76,
    horizonCode: '1D_DAY2_CONTINUATION'
  });
  assert.equal(resDay2.horizon, '1D_DAY2_CONTINUATION', 'Must preserve 1D_DAY2_CONTINUATION');
  assert.equal(resDay2.setupType, 'DAY2_CONTINUATION');
});

test('CONFLUENCE EVALUATE: Returns horizonInfo property for engine_api and live scanner', () => {
  const res = confluence.evaluate({
    symbol: 'ABUK',
    row: { price: 85.0, vwap: 84.5, rvol: 1.8, turnover: 12000000, changePct: 2.1 },
    horizonCode: '1D_SWING'
  });
  assert.ok(res.horizonInfo, 'res.horizonInfo must be defined');
  assert.equal(res.horizonInfo.horizonCode, '1D_SWING');
  assert.equal(res.horizonInfo.holdDays, 1);
  assert.ok(res.tradePlan, 'res.tradePlan must exist');
  assert.equal(res.tradePlan.horizonPassport.horizonCode, '1D_SWING');
});

test('CONFLUENCE GATE: trap_1d_illiquid_air_pocket_shield passes when row.turnover >= 2.0M EGP with missing volume', () => {
  const res = confluence.evaluate({
    symbol: 'ISPH',
    row: { price: 2.5, turnover: 5000000, changePct: 1.5, vwap: 2.48 },
    horizonCode: '1D_SWING'
  });
  const airPocketGate = res.gates.find(g => g.id === 'trap_1d_illiquid_air_pocket_shield');
  assert.ok(airPocketGate, 'Air pocket shield gate must exist');
  assert.equal(airPocketGate.pass, true, 'Must pass when turnover is 5.0M EGP');
});

test('CONFLUENCE GATE: isLiquidCore correctly recognizes tickers with .CA suffix (e.g. COMI.CA)', () => {
  const res = confluence.evaluate({
    symbol: 'COMI.CA',
    row: { price: 80.0, volume: 10000, changePct: 1.0, vwap: 79.5 },
    horizonCode: '1D_SWING'
  });
  const airPocketGate = res.gates.find(g => g.id === 'trap_1d_illiquid_air_pocket_shield');
  assert.ok(airPocketGate, 'Air pocket gate must exist');
  assert.equal(airPocketGate.pass, true, 'COMI.CA must be recognized as liquid core');
});

test('INSTITUTIONAL 45 FEATURES: Feature 42 adaptive micro-range for IPOs with < 5 bars and Feature 12 dynamic anchor', () => {
  const f42 = confluence.egxInstitutional45.calculateDynamicAtrChandelierStop([
    { close: 20.0, high: 20.5, low: 19.5 }
  ], null, '1D_SWING');
  assert.equal(f42.targetGainPct, 10.0, '1D target must be 10.0%');
  assert.ok(f42.chandelierStopPrice >= 20.0 * 0.975, 'Stop must not breach -2.5% protective floor');

  const f12 = confluence.egxInstitutional45.calculateAnchoredVWAP([
    { high: 10, low: 9, close: 9.8, volume: 100 },
    { high: 10.2, low: 9.5, close: 10.0, volume: 150 },
    { high: 10.5, low: 9.8, close: 10.3, volume: 200 },
    { high: 10.8, low: 10.1, close: 10.6, volume: 250 },
    { high: 11.0, low: 10.4, close: 10.9, volume: 300 }
  ], 5);
  assert.ok(f12.description.includes('5-session'), 'Description must specify 5-session for 1D anchor');
});

test('CONFLUENCE GATE: Circuit-breaker halted/paused stocks with liquid adv20 pass 1D air pocket shield', () => {
  const res = confluence.evaluate({
    symbol: 'EAST',
    row: { price: 30.0, volume: 0, changePct: 9.8, vwap: 29.5, isHalted: true, adv20: 8500000 },
    horizonCode: '1D_SWING'
  });
  const airPocketGate = res.gates.find(g => g.id === 'trap_1d_illiquid_air_pocket_shield');
  assert.ok(airPocketGate, 'Air pocket gate must exist');
  assert.equal(airPocketGate.pass, true, 'Halted stock with liquid adv20 must not be vetoed as air pocket');
});


