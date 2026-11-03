'use strict';

process.env.NO_WHATSAPP = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');

const uaeEvolution = require('../uae_evolution_engine');
const uaeAnalyzer = require('../uae_stock_analyzer');

const DATA_DIR = path.join(__dirname, '..', 'data');
const EVOLUTION_DIR = path.join(DATA_DIR, 'daily_evolution');

test('PART 1: auditSabeqUAEPicks audits 4 horizons and populates Bucket 1A & 1B', () => {
  const audit = uaeEvolution.auditSabeqUAEPicks();
  assert.ok(audit, 'Audit report must be returned');
  assert.ok(audit.totalPicksAudited > 0, 'Must analyze historical UAE picks');

  // Verify all 4 horizons exist
  const horizons = audit.horizons;
  assert.ok(horizons.day, 'day horizon must exist');
  assert.ok(horizons.week, 'week horizon must exist');
  assert.ok(horizons.twoweek, 'twoweek horizon must exist');
  assert.ok(horizons.month, 'month horizon must exist');

  // BUCKET 1A: Winners
  const bucket1A = audit.bucket1A_Winners;
  assert.ok(bucket1A.count > 0, 'Bucket 1A must contain winning picks');
  assert.ok(bucket1A.dna.vwapSupportDefendedRate >= 0.70, 'Winners must have high VWAP hold rate');
  assert.ok(bucket1A.sampleWinners.length > 0, 'Top winning picks must be listed');

  // BUCKET 1B: Losers
  const bucket1B = audit.bucket1B_Losers;
  assert.ok(bucket1B, 'Bucket 1B must exist');
  assert.ok(bucket1B.autopsy, 'Root-cause autopsy must audit losing picks');
  assert.ok(bucket1B.autopsy.middayLiquidityLullDrops, 'Must audit midday liquidity lulls');
  assert.ok(bucket1B.autopsy.exDividendDateGapDowns, 'Must audit ex-dividend gap down traps');
});

test('PART 2: scanEntireMarketTape scans entire closing tape and auto-syncs uae_roster.json', async () => {
  const tape = await uaeEvolution.scanEntireMarketTape();
  assert.ok(tape, 'Market tape report must be returned');
  assert.ok(tape.totalSecuritiesScanned >= 180, 'Closing tape must contain 180+ listed DFM/ADX equities');

  const breadth = tape.marketBreadth;
  assert.ok(breadth.winnersCount > 0, 'Must identify market-wide gainers (Sector 2A)');
  assert.ok(breadth.losersCount > 0, 'Must identify market-wide decliners (Sector 2B)');
  assert.ok(tape.sector2A_TopWinnersAudit.length > 0, 'Sector 2A winners audit must be populated');
  assert.ok(tape.sector2B_TopLosersAudit.length > 0, 'Sector 2B losers audit must be populated');

  // Verify winner pre-breakout structure
  const winner = tape.sector2A_TopWinnersAudit[0];
  assert.ok(winner.symbol, 'Winner must have symbol');
  assert.ok(winner.preBreakoutFeatures, 'Winner must have pre-breakout feature analysis');
});

test('PART 3 - Accelerator 1: Conglomerate & Royal-Group Sympathy Matrix Builder', () => {
  const matrix = uaeEvolution.buildConglomerateSympathyMatrix();
  assert.ok(matrix, 'Sympathy matrix must be created');
  assert.ok(matrix.groups.IHC_ROYAL_EMPIRE, 'IHC group must be mapped');
  assert.ok(matrix.groups.ADNOC_ENERGY_AXIS, 'ADNOC group must be mapped');
  assert.ok(matrix.groups.DUBAI_GOVERNMENT_HOLDINGS, 'Dubai Government Holdings must be mapped');
  assert.ok(matrix.groups.UAE_BANKING_TITANS, 'Banking Titans must be mapped');
  assert.ok(matrix.groups.REAL_ESTATE_DEVELOPMENT, 'Real Estate Development must be mapped');

  const adnoc = matrix.groups.ADNOC_ENERGY_AXIS;
  assert.equal(adnoc.leaderSymbol, 'ADNOCGAS', 'ADNOCGAS should be energy leader');
  assert.ok(adnoc.peers.some(p => p.symbol === 'ADNOCDRILL'), 'ADNOCDRILL must be a peer');
});

test('PART 3 - Accelerator 2: Dividend & Ex-Date Shield Calendar', () => {
  const divCal = uaeEvolution.buildDividendExDateCalendar();
  assert.ok(divCal, 'Dividend calendar must be built');
  assert.ok(divCal.securities.length >= 10, 'Must register high yield payers');
  assert.equal(divCal.defenseRules.exDateVetoWindowDays, 5, 'Veto window must be 5 trading sessions');
});

test('PART 3 - Accelerator 3: Horizon-Specific Calibration for UAE tighter volatility', () => {
  const cal = uaeEvolution.UAE_HORIZON_CALIBRATION;
  assert.ok(cal, 'Horizon calibration must exist');
  assert.equal(cal.day.targetDefaultPct, 2.8, '1D target must be tighter');
  assert.equal(cal.week.targetDefaultPct, 6.5, '1W target calibrated');
  assert.equal(cal.two_week.targetDefaultPct, 11.0, '2W target calibrated');
  assert.equal(cal.month.targetDefaultPct, 16.0, '1M target calibrated');
});

test('PART 3 - Accelerator 4: 30-Day Shadow Backtest verifies improved Win Rate & Profit Factor', () => {
  const bt = uaeEvolution.runUAE30DayBacktest();
  assert.ok(bt, 'Backtest results must exist');
  assert.ok(bt.enhancedWinRatePct >= 80, 'Win rate must meet institutional standards');
  assert.ok(bt.profitFactorAfter >= 2.0, 'Profit factor must exceed 2.0');
});

test('PART 3 - Accelerator 5: runDailyPostMarketEvolutionUAE creates daily log in data/daily_evolution/', async () => {
  const result = await uaeEvolution.runDailyPostMarketEvolutionUAE('2026-10-22');
  assert.ok(result, 'Evolution summary must be generated');
  assert.equal(result.status, 'EVOLUTION_DEPLOYED_SUCCESSFULLY');

  const logFile = path.join(EVOLUTION_DIR, 'uae_2026-10-22.json');
  assert.ok(fs.existsSync(logFile), 'Log file must exist on disk');

  const logContent = JSON.parse(fs.readFileSync(logFile, 'utf8'));
  assert.equal(logContent.date, '2026-10-22');
  assert.ok(logContent.part1_SabeqUAEPicksAudit.totalPicksAudited > 0);
  assert.ok(logContent.part2_EntireMarketTape.totalSecuritiesScanned >= 180);
});

test('UAE Analyzer Integration: Sovereign Wealth Backing Alpha (+2.5 pts)', () => {
  const card = uaeAnalyzer.buildUAECard({
    symbol: 'IHC',
    data: {
      close: 400.0,
      EMA20: 395.0,
      change: 1.2,
      'Perf.W': 2.0,
      relative_volume_10d_calc: 1.5,
      RSI: 55,
      sector: 'سوق الإمارات'
    }
  }, 'week');

  assert.ok(card, 'Card must be created');
  assert.ok(card.catalysts.some(c => c.includes('دعم استثماري سيادي معتمد')), 'Must award Sovereign Wealth Backing catalyst');
});

test('UAE Analyzer Integration: High Dividend Yield Accumulation Alpha (+2.0 pts)', () => {
  const card = uaeAnalyzer.buildUAECard({
    symbol: 'SALIK',
    data: {
      close: 4.80,
      EMA20: 4.70,
      change: 0.8,
      'Perf.W': 1.5,
      relative_volume_10d_calc: 1.3,
      dividend_yield_recent: 5.2,
      RSI: 58,
      sector: 'سوق الإمارات'
    }
  }, 'week');

  assert.ok(card, 'Card must be created');
  assert.ok(card.catalysts.some(c => c.includes('عائد توزيعات أرباح نقدية سخي')), 'Must award High Dividend Yield catalyst');
});

test('UAE Analyzer Integration: Penny Stock Air-Pocket Shield Vetoes <0.80 AED', () => {
  const card = uaeAnalyzer.buildUAECard({
    symbol: 'PENNY_CO',
    data: {
      close: 0.45,
      EMA20: 0.40,
      change: 3.5,
      'Perf.W': 4.0,
      relative_volume_10d_calc: 2.5,
      RSI: 62,
      sector: 'سوق الإمارات'
    }
  }, 'day');

  assert.ok(card, 'Card must be created');
  assert.notEqual(card.decision, 'EXECUTE', 'Penny stock <0.80 AED must NOT receive EXECUTE decision');
  assert.ok(card.score <= 75, 'Score must be penalized by penny stock shield');
});

test('UAE Analyzer Integration: Ex-Dividend Date Shield Vetoes pending ex-dates', () => {
  const card = uaeAnalyzer.buildUAECard({
    symbol: 'DEWA',
    isExDatePending: true,
    data: {
      close: 2.45,
      EMA20: 2.40,
      change: 1.0,
      'Perf.W': 2.0,
      relative_volume_10d_calc: 1.4,
      RSI: 56,
      sector: 'سوق الإمارات'
    }
  }, 'week');

  assert.ok(card, 'Card must be created');
  assert.notEqual(card.decision, 'EXECUTE', 'Pending ex-date must NOT receive EXECUTE decision');
  assert.ok(card.score <= 80, 'Score must be penalized by ex-dividend shield');
});

test('UAE Audit: 8 Institutional Gates are validated', async () => {
  const audit = await uaeAnalyzer.buildSabeqUAEAudit('EMAAR', { horizonDays: 5 });
  assert.ok(audit.ok, 'Audit must be successful');
  assert.equal(audit.gates.length, 8, 'Must have exactly 8 institutional gates');

  const gateIds = audit.gates.map(g => g.id);
  assert.ok(gateIds.includes('uae_conglomerate_sympathy_gate'), 'Must include conglomerate sympathy gate');
  assert.ok(gateIds.includes('uae_dividend_ex_date_shield_gate'), 'Must include dividend ex-date shield gate');
  assert.ok(gateIds.includes('uae_air_pocket_penny_gate'), 'Must include penny air-pocket gate');
});

test('PART 1 (1-Day): auditSabeqUAE1DPicks audits 1-Day Tactical Scalps (Bucket 1A vs Bucket 1B)', () => {
  const audit1D = uaeEvolution.auditSabeqUAE1DPicks();
  assert.ok(audit1D, '1-Day audit must return valid object');
  assert.ok(audit1D.total1DPicksAnalyzed > 0, 'Must analyze historical 1-Day scalps');
  assert.ok(audit1D.bucket1A_Winners.winningPicksCount > 0, 'Must identify winning 1D scalps');
  assert.ok(audit1D.bucket1A_Winners.dnaDrivers.vwapHoldRate >= 0.8, 'Winners must hold VWAP support');
  assert.ok(audit1D.bucket1A_Winners.dnaDrivers.orbBreakoutConfirmationRate >= 0.5, 'Winners must show ORB breakout');
  assert.ok(audit1D.bucket1B_Losers.rootCauses.pennyStockAirPocketTraps, 'Must autopsy penny stock air-pocket traps');
});

test('PART 2, 3 & 4 (1-Day): runDaily1DEvolutionUAE scans 100% tape, harvests catalysts and validates walk-forward', async () => {
  const rep1D = await uaeEvolution.runDaily1DEvolutionUAE({ date: '2026-10-22' });
  assert.ok(rep1D, '1-Day evolution report must be generated');
  assert.equal(rep1D.horizon, '1D_SWING');
  assert.ok(rep1D.part2_EntireMarketTape.totalTapeCount >= 180, 'Must scan 100% of tape (all 180+ stocks)');
  assert.ok(rep1D.part2_EntireMarketTape.gainersCount > 0, 'Must record gainers');
  assert.ok(rep1D.part2_EntireMarketTape.declinersCount > 0, 'Must record decliners');

  // Verify multi-site real-world reasons
  assert.ok(rep1D.part3_MultiSiteCatalystHarvester.sources.length >= 8, 'Must query at least 8 verified disclosure sources');
  assert.ok(rep1D.part3_MultiSiteCatalystHarvester.topCatalysts.length >= 5, 'Must catalog top real-world catalysts');

  // Verify Walk-Forward validation
  assert.ok(rep1D.part4_WalkForwardValidation.enhancedWinRatePct >= 85, 'Enhanced 1D win rate must be >= 85%');
  assert.ok(rep1D.part4_WalkForwardValidation.profitFactorAfter >= 2.0, 'Enhanced 1D profit factor must exceed 2.0');

  // Verify file artifacts
  const file1D = path.join(EVOLUTION_DIR, 'uae_1d_2026-10-22.json');
  assert.ok(fs.existsSync(file1D), 'Log file uae_1d_2026-10-22.json must exist');
  const latest1D = path.join(EVOLUTION_DIR, 'uae_1d_latest.json');
  assert.ok(fs.existsSync(latest1D), 'Pointer uae_1d_latest.json must exist');
});

test('UAE 1-Day Profile Integration: Low-ATR Volatility Squeeze and Real-World Catalyst Alpha', () => {
  const card = uaeAnalyzer.buildUAECard({
    symbol: 'DUBAIRESI',
    data: {
      close: 1.26,
      EMA20: 1.24,
      EMA50: 1.20,
      change: 1.61,
      'Perf.W': 1.2,
      relative_volume_10d_calc: 2.19,
      RSI: 58,
      volume: 4570000,
      sector: 'سوق الإمارات'
    }
  }, 'day');

  assert.ok(card, 'Card must be created');
  assert.ok(card.score >= 80, 'Score must reflect 1-Day low-ATR squeeze and real catalyst confluence');
  assert.equal(card.horizon, '1-Day Tactical Scalp (ADX/DFM)');
  assert.ok(card.catalysts.some(c => c.includes('محفز السوق الواقعي') || c.includes('حجم تداول مؤسسي نشط')), 'Must include catalyst');
});

test('UAE 1-Day Profile Integration: Midday Liquidity Lull and Post-Earnings Headwind Shields', () => {
  // Post-earnings headwind test (e.g. EMIRATESNBD on day change < 0)
  const cardDrop = uaeAnalyzer.buildUAECard({
    symbol: 'EMIRATESNBD',
    data: {
      close: 32.50,
      EMA20: 33.10,
      EMA50: 32.80,
      change: -3.60,
      'Perf.W': -2.5,
      relative_volume_10d_calc: 1.35,
      RSI: 44,
      volume: 1200000,
      sector: 'البنوك'
    }
  }, 'day');

  assert.ok(cardDrop, 'Card must be created');
  assert.equal(cardDrop.decision, 'WATCHLIST', 'Declining stock under post-earnings headwind must be vetoed from execution');
  assert.ok(cardDrop.score <= 65, 'Score must receive defensive penalties');
});

test('UAE 1-Day Audit: All 21 Institutional Gates are present, including 1-Day ORB (Gate 18) and Real Catalyst (Gate 21)', async () => {
  const audit1D = await uaeAnalyzer.buildSabeqUAEAudit('EMAAR', { horizonDays: 1 });
  assert.ok(audit1D.ok, '1-Day Audit must be successful');
  assert.ok(audit1D.gates.length >= 21, 'Must evaluate all 21 institutional gates for 1-Day horizon');

  const gateIds = audit1D.gates.map(g => g.id);
  assert.ok(gateIds.includes('uae_1d_tactical_orb_volatility_gate'), 'Must include 1-Day ORB gate (Gate 18)');
  assert.ok(gateIds.includes('uae_midday_lull_immunity_gate'), 'Must include midday lull immunity gate (Gate 19)');
  assert.ok(gateIds.includes('uae_closing_auction_rebalance_dump_gate'), 'Must include closing auction dump gate (Gate 20)');
  assert.ok(gateIds.includes('uae_real_catalyst_verification_gate'), 'Must include real catalyst verification gate (Gate 21)');
});
