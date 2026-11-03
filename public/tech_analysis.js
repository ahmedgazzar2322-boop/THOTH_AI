function sanitizeSymbolInput(raw) {
  if (!raw) return '';
  let s = String(raw).trim().toUpperCase();
  s = s.replace(/^(EGX|DFM|ADX|NASDAQ|NYSE|US|AMEX):/i, '');
  s = s.replace(/\.(CA|AE|US)$/i, '');
  s = s.replace(/\s+(EGX|CA|EGYPT|STOCK|EQUITY|EQUITIES|UAE|DFM|ADX|US|USA)$/i, '');
  s = s.replace(/^(EGX|CA|EGYPT|STOCK|EQUITY|EQUITIES|UAE|DFM|ADX|US|USA)\s+/i, '');
  return s.trim();
}

// ==================================================================
// tech_analysis.js — Pure Technical Analysis & Pattern Intelligence Engine
// Zero-Execution / Non-Trading Analytical Portal
// ==================================================================

let currentSymbol = 'COMI';
let currentTimeframe = '1D';
let auditData = null;
let chartInstance = null;
let currentCandleTab = 'bullish';
let currentPatternTab = 'all';
let currentIndTab = 'trend';

let allStocks = [];

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const sym = params.get('symbol');
  if (sym) {
    currentSymbol = sym.toUpperCase();
  }
  await loadStockRoster();
  loadAudit();
});

async function loadStockRoster() {
  try {
    const res = await fetch('/api/engine/stocks');
    const data = await res.json();
    if (data.ok && Array.isArray(data.stocks)) {
      allStocks = data.stocks;
      populateStockSelect(allStocks);
    }
  } catch (err) {
    console.error('[TA Engine] Failed to load stock roster:', err);
  }
}

function showModule(modName) {
  const modules = {
    sizer: 'moduleSizer',
    chart: 'moduleChart',
    candles: 'moduleCandles',
    structural: 'moduleStructural',
    indicators: 'moduleIndicators',
    checklist: 'moduleChecklist'
  };

  Object.keys(modules).forEach(m => {
    const sec = document.getElementById(modules[m]);
    const btn = document.getElementById(`tabMod${m.charAt(0).toUpperCase() + m.slice(1)}`);
    if (sec) sec.style.display = m === modName ? 'block' : 'none';
    if (btn) btn.classList.toggle('active', m === modName);
  });
}

function setCapitalPreset(val) {
  const inp = document.getElementById('allocCapitalInput');
  if (inp) {
    inp.value = val;
    calculateOptimalPortfolio();
  }
}

function populateStockSelect(stocks) {
  const sel = document.getElementById('stockSelector') || document.getElementById('symbolSelect');
  if (!sel) return;

  // Group by sector
  const groups = {};
  for (const s of stocks) {
    const sec = s.sector || 'General EGX';
    if (!groups[sec]) groups[sec] = [];
    groups[sec].push(s);
  }

  let html = '';
  const sortedSectors = Object.keys(groups).sort();
  for (const sec of sortedSectors) {
    html += `<optgroup label="── ${sec} (${groups[sec].length}) ──">`;
    for (const s of groups[sec]) {
      const selected = s.symbol === currentSymbol ? 'selected' : '';
      html += `<option value="${s.symbol}" ${selected}>${s.symbol} — ${s.name}</option>`;
    }
    html += '</optgroup>';
  }

  sel.innerHTML = html;
  sel.value = currentSymbol;
}

function changeStock() {
  const sel = document.getElementById('stockSelector') || document.getElementById('symbolSelect');
  if (sel && sel.value) {
    currentSymbol = sel.value;
    loadAudit();
  }
}

function switchSymbol(symbol) {
  currentSymbol = sanitizeSymbolInput(symbol);
  const sel = document.getElementById('symbolSelect');
  if (sel) sel.value = currentSymbol;
  loadAudit();
}

function searchCustomSymbol() {
  const inp = document.getElementById('customSymbolInput');
  if (!inp || !inp.value.trim()) return;
  currentSymbol = sanitizeSymbolInput(inp.value);
  loadAudit();
}

function setTimeframe(tf) {
  currentTimeframe = tf;
  ['1D', '4H', '1H', '15M'].forEach((t) => {
    const btn = document.getElementById(`btnTf${t}`);
    if (btn) btn.classList.toggle('active', t === tf);
  });
  loadAudit();
}

async function loadAudit() {
  try {
    const res = await fetch(`/api/engine/technical-audit/${encodeURIComponent(currentSymbol)}`);
    const data = await res.json();
    if (!data.ok) {
      alert(`Could not load technical audit for ${currentSymbol}: ${data.reason || 'Unknown error'}`);
      return;
    }
    auditData = data;
    renderAll();
  } catch (err) {
    console.error('[TA Engine] Failed to fetch audit:', err);
  }
}

function renderAll() {
  if (!auditData) return;

  // 1. Render Hero Banner
  const quote = auditData.quote || {};
  const overview = auditData.technicalOverview || {};
  const checklist = auditData.checklist7Pillars || {};

  if (document.getElementById('heroSymbol')) document.getElementById('heroSymbol').textContent = `${auditData.symbol} — ${quote.name || auditData.symbol}`;
  if (document.getElementById('heroName')) document.getElementById('heroName').textContent = quote.name || auditData.symbol;
  if (document.getElementById('heroPrice')) document.getElementById('heroPrice').innerHTML = `${Number(quote.price || 0).toFixed(2)} <span style="font-size: 13px; font-weight: normal;">EGP</span>`;

  const chgEl = document.getElementById('heroChange');
  if (chgEl) {
    const chg = Number(quote.changePercent || 0);
    chgEl.textContent = `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}% (${chg >= 0 ? '+' : ''}${Number(quote.change || 0).toFixed(2)} EGP)`;
    chgEl.style.color = chg >= 0 ? 'var(--green)' : 'var(--red)';
  }

  if (document.getElementById('heroScore')) document.getElementById('heroScore').innerHTML = `${Number(overview.compositeScore || 50).toFixed(1)}<span style="font-size: 13px; font-weight: normal;">/100</span>`;
  
  const biasEl = document.getElementById('heroBias');
  if (biasEl) {
    biasEl.textContent = overview.bias ? overview.bias.replace('_', ' ') : 'NEUTRAL';
    biasEl.className = `badge ${overview.bias?.includes('BULL') ? 'bullish' : overview.bias?.includes('BEAR') ? 'bearish' : 'neutral'}`;
  }

  if (document.getElementById('heroCandle')) document.getElementById('heroCandle').textContent = overview.primaryCandlestick || 'Standard Candle';
  if (document.getElementById('heroPattern')) document.getElementById('heroPattern').textContent = overview.primaryChartPattern || 'Consolidation Structure';

  const auditGradeEl = document.getElementById('heroAuditGrade');
  if (auditGradeEl) {
    auditGradeEl.textContent = `${checklist.passedPillars || 0}/${checklist.totalPillars || 7} Verified`;
    auditGradeEl.style.color = (checklist.passedPillars || 0) >= 5 ? 'var(--green)' : 'var(--gold)';
  }

  const auditStatusEl = document.getElementById('heroAuditStatus');
  if (auditStatusEl) {
    auditStatusEl.textContent = checklist.auditGrade || 'GRADE A+';
    auditStatusEl.className = `badge ${(checklist.passedPillars || 0) >= 5 ? 'bullish' : 'neutral'}`;
  }

  // 2. Auto-populate Simulator with Live Test Values
  const livePrice = Number(quote.price || 100);
  const entryInput = document.getElementById('simEntry');
  const stopInput = document.getElementById('simStop');
  const targetInput = document.getElementById('simTarget');
  if (entryInput && livePrice > 0) {
    entryInput.value = livePrice.toFixed(2);
    if (stopInput) stopInput.value = (livePrice * 0.95).toFixed(2);
    if (targetInput) targetInput.value = (livePrice * 1.15).toFixed(2);
    calculateSimulation();
  }

  // 3. Render Chart
  renderChart(auditData.candles || []);

  // 4. Render 66 Candlesticks
  renderCandlesticks();

  // 5. Render 14 Structural Patterns
  renderStructuralPatterns();

  // 6. Render 50 Indicators
  renderIndicators();

  // 7. Render 7 Pillars Checklist
  renderChecklist();
}

function renderChart(candles) {
  const canvas = document.getElementById('techChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  if (chartInstance) chartInstance.destroy();

  const labels = candles.map((c, i) => {
    if (c.t) {
      const d = new Date(c.t);
      return `${d.getMonth() + 1}/${d.getDate()}`;
    }
    return `B${i + 1}`;
  });

  const closes = candles.map(c => Number(c.close || c.c || 0));
  const highs = candles.map(c => Number(c.high || c.h || c.close));
  const lows = candles.map(c => Number(c.low || c.l || c.close));

  // Compute Simple Moving Average 20
  const sma20 = [];
  for (let i = 0; i < closes.length; i++) {
    if (i < 19) sma20.push(null);
    else {
      const sum = closes.slice(i - 19, i + 1).reduce((a, b) => a + b, 0);
      sma20.push(Number((sum / 20).toFixed(2)));
    }
  }

  // Compute SMA 50
  const sma50 = [];
  for (let i = 0; i < closes.length; i++) {
    if (i < 49) sma50.push(null);
    else {
      const sum = closes.slice(i - 49, i + 1).reduce((a, b) => a + b, 0);
      sma50.push(Number((sum / 50).toFixed(2)));
    }
  }

  if (typeof Chart === 'undefined') {
    console.warn('[TA Engine] Chart is not defined. Skipping Chart.js render.');
    return;
  }
  try {
  chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: `${currentSymbol} Price`,
          data: closes,
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.08)',
          borderWidth: 2.5,
          pointRadius: 0,
          fill: true,
          tension: 0.15,
        },
        {
          label: 'SMA (20)',
          data: sma20,
          borderColor: '#fbbf24',
          borderWidth: 1.5,
          pointRadius: 0,
          borderDash: [4, 4],
          fill: false,
        },
        {
          label: 'SMA (50)',
          data: sma50,
          borderColor: '#a855f7',
          borderWidth: 1.5,
          pointRadius: 0,
          fill: false,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#94a3b8', font: { family: 'Plus Jakarta Sans', size: 11, weight: '700' } }
        },
        tooltip: {
          mode: 'index',
          intersect: false,
          backgroundColor: 'rgba(15, 23, 42, 0.95)',
          titleColor: '#38bdf8',
          bodyColor: '#f8fafc',
          borderColor: 'rgba(56, 189, 248, 0.3)',
          borderWidth: 1,
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#64748b', maxTicksLimit: 12, font: { size: 10 } }
        },
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#64748b', font: { size: 10, family: 'JetBrains Mono' } }
        }
      }
    }
  });
  } catch (e) {
    console.error('[TA Engine] Chart error:', e);
  }
}

function showCandleTab(tab) {
  currentCandleTab = tab;
  ['tabBullishCandles', 'tabBearishCandles', 'tabDetectedCandles'].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) btn.classList.remove('active');
  });
  if (tab === 'bullish') document.getElementById('tabBullishCandles')?.classList.add('active');
  else if (tab === 'bearish') document.getElementById('tabBearishCandles')?.classList.add('active');
  else if (tab === 'detected') document.getElementById('tabDetectedCandles')?.classList.add('active');
  renderCandlesticks();
}

function renderCandlesticks() {
  const container = document.getElementById('candlestickGrid');
  if (!container || !auditData) return;

  const bullishList = auditData.candlesticks?.bullish || [];
  const bearishList = auditData.candlesticks?.bearish || [];
  const detectedList = auditData.candlesticks?.activeList || [];

  document.getElementById('detectedCandlesCount').textContent = detectedList.length;

  let listToRender = [];
  if (currentCandleTab === 'bullish') listToRender = bullishList;
  else if (currentCandleTab === 'bearish') listToRender = bearishList;
  else if (currentCandleTab === 'detected') {
    listToRender = bullishList.concat(bearishList).filter(c => c.isDetected);
  }

  if (!listToRender.length) {
    container.innerHTML = `<div style="grid-column: 1 / -1; padding: 24px; text-align: center; color: var(--text-muted); font-size: 13px;">No patterns detected on the latest bars for ${currentSymbol}. Try switching to Bullish or Bearish catalog.</div>`;
    return;
  }

  container.innerHTML = listToRender.map((c) => {
    const isBull = c.name.toLowerCase().includes('bullish') || currentCandleTab === 'bullish';
    const isDet = !!c.isDetected;
    return `
      <div class="pattern-card ${isDet ? (isBull ? 'detected' : 'detected-bearish') : ''}">
        <div>
          <div class="pattern-top">
            <span class="pattern-name">${c.name}</span>
            <span class="badge ${isBull ? 'bullish' : 'bearish'}">${c.candles} Candle${c.candles > 1 ? 's' : ''}</span>
          </div>
          <div class="pattern-meta" style="margin-top: 6px;">${c.desc}</div>
        </div>
        <div class="pattern-foot">
          <span style="color: ${isBull ? 'var(--green)' : 'var(--red)'}; font-weight: 700;">
            <i class="fa-solid fa-bolt"></i> ${c.category} · ${c.reliability}% Reliability
          </span>
          ${isDet ? '<span class="badge bullish" style="background: rgba(16,185,129,0.2);"><i class="fa-solid fa-circle-check"></i> ACTIVE ON CHART</span>' : '<span style="color: var(--text-muted); font-size: 10px;">Reference</span>'}
        </div>
      </div>
    `;
  }).join('');
}

function showPatternTab(tab) {
  currentPatternTab = tab;
  renderStructuralPatterns();
}

function renderStructuralPatterns() {
  const container = document.getElementById('structuralGrid');
  if (!container || !auditData) return;

  const allPatterns = auditData.structuralPatterns?.patterns || [];
  let filtered = allPatterns;
  if (currentPatternTab !== 'all') {
    filtered = allPatterns.filter(p => p.category === currentPatternTab);
  }

  container.innerHTML = filtered.map((p) => {
    const isBull = p.type === 'BULLISH';
    const isBear = p.type === 'BEARISH';
    const badgeClass = isBull ? 'bullish' : isBear ? 'bearish' : 'neutral';
    return `
      <div class="pattern-card ${p.isDetected ? (isBull ? 'detected' : 'detected-bearish') : ''}">
        <div>
          <div class="pattern-top">
            <span class="pattern-name">${p.name}</span>
            <span class="badge ${badgeClass}">${p.bias}</span>
          </div>
          <div class="pattern-meta" style="margin-top: 6px;">${p.desc}</div>
        </div>
        <div class="pattern-foot">
          <span style="color: var(--accent); font-weight: 700; font-family: 'JetBrains Mono', monospace;">
            TP: ${p.targetPrice} EGP | SL: ${p.stopLoss} EGP
          </span>
          ${p.isDetected ? '<span class="badge bullish"><i class="fa-solid fa-circle-check"></i> CONFIRMED</span>' : '<span style="color: var(--text-muted); font-size: 10px;">Structure</span>'}
        </div>
      </div>
    `;
  }).join('');
}

function showIndTab(tab) {
  currentIndTab = tab;
  renderIndicators();
}

function renderIndicators() {
  const container = document.getElementById('indicatorsGrid');
  if (!container || !auditData) return;

  const ind50 = auditData.indicators50 || {};
  const list = ind50[currentIndTab] || [];

  container.innerHTML = list.map((ind) => {
    const isBull = ind.signal === 'BULLISH';
    const isBear = ind.signal === 'BEARISH';
    const badgeClass = isBull ? 'bullish' : isBear ? 'bearish' : 'neutral';
    return `
      <div class="pattern-card">
        <div>
          <div class="pattern-top">
            <span class="pattern-name">${ind.name}</span>
            <span class="badge ${badgeClass}">${ind.signal}</span>
          </div>
          <div class="pattern-meta" style="margin-top: 6px;">${ind.desc}</div>
        </div>
        <div class="pattern-foot">
          <span style="font-family: 'JetBrains Mono', monospace; color: var(--accent); font-weight: 800; font-size: 12px;">
            ${ind.value}
          </span>
          <span style="color: var(--text-muted); font-size: 11px;">Score: ${ind.score}/100</span>
        </div>
      </div>
    `;
  }).join('');
}

function renderChecklist() {
  const container = document.getElementById('checklistContainer');
  if (!container || !auditData) return;

  const pillars = auditData.checklist7Pillars?.pillars || [];

  container.innerHTML = pillars.map((pillar) => {
    const passPct = Math.round((pillar.passCount / pillar.totalCount) * 100);
    return `
      <div class="checklist-pillar-card">
        <div class="pillar-header-row">
          <h3>Pillar ${pillar.id}: ${pillar.title}</h3>
          <span class="badge ${pillar.pillarPassed ? 'bullish' : 'neutral'}">
            ${pillar.passCount}/${pillar.totalCount} Passed (${passPct}%)
          </span>
        </div>
        <div class="checklist-items">
          ${pillar.items.map((item) => `
            <div class="check-item ${item.pass ? 'passed' : ''}">
              <input type="checkbox" ${item.pass ? 'checked' : ''} onchange="recalcChecklist()">
              <div>
                <strong>${item.label}</strong>
                <span class="detail-tag">${item.detail || 'Verified'}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');
}

function recalcChecklist() {
  const inputs = document.querySelectorAll('#checklistContainer input[type="checkbox"]');
  const checked = Array.from(inputs).filter(i => i.checked).length;
  const total = inputs.length;
  const gradeEl = document.getElementById('checklistGradeDisplay');
  if (gradeEl) {
    gradeEl.textContent = `Manual Audit Progress: ${checked}/${total} Checked (${Math.round((checked / total) * 100)}%)`;
  }
}

// ==============================================================================
// High-Yield Swing Capital Allocator & Real-Time Test Portfolio Engine
// ==============================================================================

let currentHorizon = '1W';
let calculatedAllocationData = null;
let activeExitTargetPosition = null;

function selectHorizon(h) {
  currentHorizon = h;
  ['1W', '2W', '1M'].forEach(hz => {
    const btn = document.getElementById(`horizonBtn${hz}`);
    if (btn) {
      if (hz === h) btn.classList.add('active');
      else btn.classList.remove('active');
    }
  });
  calculateOptimalPortfolio();
}

async function calculateOptimalPortfolio() {
  const capInput = document.getElementById('allocCapitalInput');
  const capital = Math.max(1000, Number(capInput?.value) || 100000);

  try {
    const res = await fetch('/api/engine/test-allocator/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ capital, horizon: currentHorizon })
    });
    const data = await res.json();
    if (!data.ok) return;

    calculatedAllocationData = data;
    renderAllocationResults(data);
  } catch (err) {
    console.error('Failed to calculate portfolio allocation:', err);
  }
}

function renderAllocationResults(data) {
  const box = document.getElementById('allocationResultsBox');
  if (!box) return;
  box.style.display = 'block';

  const titleEl = document.getElementById('allocStrategyTitle');
  const totalAllocEl = document.getElementById('allocTotalAllocated');
  const totalGainEl = document.getElementById('allocTotalGain');
  const totalRiskEl = document.getElementById('allocTotalRisk');
  const totalRREl = document.getElementById('allocTotalRR');
  const tbody = document.getElementById('allocationTableBody');

  const horizonTitles = {
    '1W': '⚡ 1-Week Momentum Breakout Portfolio (+18% to +35%)',
    '2W': '📈 2-Week Structural Expansion Portfolio (+35% to +70%)',
    '1M': '🚀 1-Month Macro & Trend Wave Portfolio (+70% to +180%+)'
  };

  if (titleEl) titleEl.textContent = horizonTitles[data.horizon] || `${data.horizon} Swing Strategy`;
  if (totalAllocEl) totalAllocEl.textContent = `${data.totalAllocatedEgp.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
  if (totalGainEl) totalGainEl.textContent = `+${data.totalPotentialProfitEgp.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP (+${data.portfolioProfitGainPct}%)`;
  if (totalRiskEl) totalRiskEl.textContent = `-${data.totalMaxRiskEgp.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP (-${data.portfolioMaxRiskPct}%)`;
  if (totalRREl) totalRREl.textContent = data.portfolioRiskReward;

  if (tbody) {
    tbody.innerHTML = data.allocations.map(a => `
      <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
        <td style="padding: 12px 8px;">
          <div style="font-weight: 800; color: #fff; font-size: 13px;">${a.symbol}</div>
          <div style="font-size: 11px; color: var(--text-muted);">${a.name}</div>
        </td>
        <td style="padding: 12px 8px; font-weight: 800; color: var(--accent); font-family: 'JetBrains Mono', monospace;">
          ${a.allocatedEgp.toLocaleString('en-US', { minimumFractionDigits: 2 })} EGP
          <div style="font-size: 10px; color: var(--text-muted); font-weight: 600;">(${a.allocationPercent}% of capital)</div>
        </td>
        <td style="padding: 12px 8px; font-weight: 800; color: #fff; font-family: 'JetBrains Mono', monospace;">
          ${a.shares.toLocaleString()} shs
        </td>
        <td style="padding: 12px 8px; font-family: 'JetBrains Mono', monospace; font-weight: 700; color: var(--text-muted);">
          ${a.entryPrice.toFixed(2)} EGP
        </td>
        <td style="padding: 12px 8px; font-family: 'JetBrains Mono', monospace; font-weight: 800; color: var(--green);">
          ${a.targetPrice.toFixed(2)} EGP
          <div style="font-size: 11px; color: var(--green); font-weight: 700;">+${a.targetProfitEgp.toLocaleString('en-US', { minimumFractionDigits: 2 })} EGP (+${a.targetGainPct}%)</div>
        </td>
        <td style="padding: 12px 8px; font-family: 'JetBrains Mono', monospace; font-weight: 800; color: var(--red);">
          ${a.stopLossPrice.toFixed(2)} EGP
          <div style="font-size: 11px; color: var(--red); font-weight: 700;">-${a.stopLossRiskEgp.toLocaleString('en-US', { minimumFractionDigits: 2 })} EGP (-${a.stopLossRiskPct}%)</div>
        </td>
        <td style="padding: 12px 8px; font-weight: 800; color: var(--gold); font-family: 'JetBrains Mono', monospace;">
          ${a.riskRewardRatio}
        </td>
      </tr>
    `).join('');
  }
}

async function commitCalculatedPortfolio() {
  if (!calculatedAllocationData || !calculatedAllocationData.allocations) {
    alert('Please calculate an allocation first.');
    return;
  }

  try {
    const res = await fetch('/api/engine/test-portfolio/commit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        positions: calculatedAllocationData.allocations,
        capital: calculatedAllocationData.totalCapital,
        horizon: calculatedAllocationData.horizon
      })
    });
    const data = await res.json();
    if (data.ok) {
      playAudioChime('commit');
      speakAlert('Test portfolio successfully committed. Real-time target and stop-loss monitoring is now active.');
      refreshActiveTestPortfolio();
      // Scroll to active portfolio
      document.getElementById('activePortfolioContainer')?.scrollIntoView({ behavior: 'smooth' });
    }
  } catch (err) {
    console.error('Commit failed:', err);
  }
}

async function refreshActiveTestPortfolio() {
  try {
    const [portRes, alertRes] = await Promise.all([
      fetch('/api/engine/test-portfolio').then(r => r.json()).catch(() => ({ activePositions: [] })),
      fetch('/api/engine/sell-alerts').then(r => r.json()).catch(() => ({ activeEvaluations: { signals: [] } }))
    ]);

    const positions = portRes.activePositions || [];
    const signals = alertRes.activeEvaluations?.signals || [];
    const signalsBySym = new Map(signals.map(s => [s.symbol, s]));

    const countEl = document.getElementById('activePositionsCount');
    if (countEl) countEl.textContent = positions.length;

    const grid = document.getElementById('activePositionsGrid');
    if (!grid) return;

    if (!positions.length) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; padding: 24px; text-align: center; color: var(--text-muted); background: rgba(3,7,18,0.4); border-radius: 12px; border: 1px dashed rgba(255,255,255,0.1);">
          <i class="fa-solid fa-folder-open" style="font-size: 24px; margin-bottom: 8px; color: var(--accent);"></i>
          <p style="margin: 0; font-size: 13px;">No active test positions yet. Use the Capital Allocator above and click <strong>"Accept & Commit"</strong> to begin live tracking.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = positions.map(p => {
      const sig = signalsBySym.get(p.symbol);
      const curPrice = sig?.livePrice || p.currentPrice || p.entryPrice;
      const pnlPct = ((curPrice - p.entryPrice) / p.entryPrice) * 100;
      const pnlEgp = (curPrice - p.entryPrice) * p.shares;
      const isProfitable = pnlPct >= 0;

      const isSellAlert = (sig && sig.shouldSell) || curPrice <= p.stopLossPrice || pnlPct <= -1.8;
      const borderColor = isSellAlert ? 'rgba(239, 68, 68, 0.8)' : (isProfitable ? 'rgba(16,185,129,0.3)' : 'rgba(244,63,94,0.3)');

      return `
        <div class="pillar-box" style="border-color: ${borderColor}; ${isSellAlert ? 'box-shadow: 0 0 20px rgba(239, 68, 68, 0.3); border-width: 2px;' : ''}">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px;">
            <div>
              <div style="font-size: 15px; font-weight: 800; color: #fff; display: flex; align-items: center; gap: 6px;">
                ${p.symbol}
                ${isSellAlert ? '<span style="font-size: 10px; background: #ef4444; color: #fff; padding: 2px 6px; border-radius: 4px; font-weight: 900; animation: pulseGlow 1s infinite alternate;">🚨 SELL SIGNAL</span>' : ''}
              </div>
              <div style="font-size: 11px; color: var(--text-muted);">${p.name}</div>
            </div>
            <span class="badge ${isSellAlert ? 'bearish' : (isProfitable ? 'bullish' : 'bearish')}" style="${isSellAlert ? 'background: rgba(239,68,68,0.25); border: 1px solid #ef4444; color: #ef4444; font-weight: 800;' : ''}">
              ${isProfitable ? '+' : ''}${pnlPct.toFixed(2)}%
            </span>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 11.5px; margin-bottom: 12px; background: rgba(0,0,0,0.3); padding: 10px; border-radius: 8px;">
            <div>
              <span style="color: var(--text-muted); font-size: 10px; text-transform: uppercase;">Entry Price</span>
              <div style="font-weight: 800; color: #fff; font-family: 'JetBrains Mono', monospace;">${p.entryPrice.toFixed(2)} EGP</div>
            </div>
            <div>
              <span style="color: var(--text-muted); font-size: 10px; text-transform: uppercase;">Current Price</span>
              <div style="font-weight: 800; color: ${isSellAlert ? '#ef4444' : 'var(--accent)'}; font-family: 'JetBrains Mono', monospace;">${curPrice.toFixed(2)} EGP</div>
            </div>
            <div>
              <span style="color: var(--green); font-size: 10px; text-transform: uppercase;">Target (${p.targetGainPct}%)</span>
              <div style="font-weight: 800; color: var(--green); font-family: 'JetBrains Mono', monospace;">${p.targetPrice.toFixed(2)} EGP</div>
            </div>
            <div>
              <span style="color: var(--red); font-size: 10px; text-transform: uppercase;">Stop-Loss (-${p.stopLossRiskPct}%)</span>
              <div style="font-weight: 800; color: var(--red); font-family: 'JetBrains Mono', monospace;">${p.stopLossPrice.toFixed(2)} EGP</div>
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: var(--text-muted); margin-bottom: 10px;">
            <span>Position: <strong>${p.shares.toLocaleString()} shares</strong></span>
            <span>Allocated: <strong style="color: var(--accent);">${p.allocatedEgp.toLocaleString()} EGP</strong></span>
          </div>

          ${isSellAlert ? `
            <div style="background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.4); border-radius: 6px; padding: 7px 10px; margin-bottom: 10px; font-size: 11px; color: #fca5a5;">
              <i class="fa-solid fa-triangle-exclamation" style="color: #ef4444; margin-right: 4px;"></i>
              <strong>Downside Alert:</strong> ${sig?.reason || 'Price declining without reaching target. Immediate exit recommended!'}
            </div>
          ` : ''}

          <div style="display: flex; gap: 8px;">
            <button class="btn btn-primary" onclick="simulatePriceHit('${p.id}', 'TARGET')" style="flex: 1; padding: 7px 10px; font-size: 11px; background: rgba(16,185,129,0.2); border: 1px solid #10b981; color: #10b981;">
              <i class="fa-solid fa-bullseye"></i> Simulate Target
            </button>
            <button class="btn" onclick="simulatePriceHit('${p.id}', 'STOP')" style="flex: 1; padding: 7px 10px; font-size: 11px; background: rgba(239,68,68,0.2); border: 1px solid #ef4444; color: #ef4444;">
              <i class="fa-solid fa-triangle-exclamation"></i> Simulate Stop
            </button>
            <button class="btn" onclick="exitTestPosition('${p.id}', '${p.symbol}')" style="padding: 7px 10px; font-size: 11px; background: rgba(244,63,94,0.2); border: 1px solid #f43f5e; color: #f43f5e;">
              <i class="fa-solid fa-arrow-right-from-bracket"></i> Close
            </button>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    console.error('Failed to load active test portfolio:', err);
  }
}

async function simulatePriceHit(posId, type) {
  try {
    const res = await fetch('/api/engine/test-portfolio');
    const data = await res.json();
    const pos = (data.activePositions || []).find(p => p.id === posId);
    if (!pos) return;

    if (type === 'TARGET') {
      triggerHugeExitAlert(pos, 'TARGET', pos.targetPrice, pos.targetGainPct, pos.targetProfitEgp);
    } else {
      triggerHugeExitAlert(pos, 'STOP_LOSS', pos.stopLossPrice, -pos.stopLossRiskPct, -pos.stopLossRiskEgp);
    }
  } catch (err) {
    console.error('Simulate hit error:', err);
  }
}

function triggerHugeExitAlert(pos, type, price, gainPct, profitEgp) {
  activeExitTargetPosition = { ...pos, exitPrice: price, exitReason: type === 'TARGET' ? 'TARGET_REACHED' : 'STOP_LOSS_HIT' };

  const modal = document.getElementById('hugeExitModal');
  const icon = document.getElementById('exitModalIcon');
  const badge = document.getElementById('exitModalBadge');
  const title = document.getElementById('exitModalTitle');
  const priceEl = document.getElementById('exitModalPrice');
  const gainEl = document.getElementById('exitModalGain');
  const profitEl = document.getElementById('exitModalProfitEgp');
  const horizonEl = document.getElementById('exitModalHorizon');
  const btn = document.getElementById('exitModalConfirmBtn');

  const isTarget = type === 'TARGET';

  if (icon) icon.innerHTML = isTarget ? '<i class="fa-solid fa-circle-check"></i>' : '<i class="fa-solid fa-shield-halved"></i>';
  if (icon) icon.style.color = isTarget ? '#10b981' : '#f43f5e';

  if (badge) {
    badge.textContent = isTarget ? 'PROFIT TARGET REACHED' : 'STOP LOSS HIT';
    badge.style.color = isTarget ? '#10b981' : '#f43f5e';
    badge.style.borderColor = isTarget ? '#10b981' : '#f43f5e';
    badge.style.background = isTarget ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)';
  }

  if (title) title.textContent = isTarget ? `SELL ${pos.symbol} NOW!` : `CLOSE ${pos.symbol} (STOP-LOSS)`;
  if (priceEl) priceEl.textContent = `${Number(price).toFixed(2)} EGP`;
  if (gainEl) {
    gainEl.textContent = `${gainPct >= 0 ? '+' : ''}${gainPct}%`;
    gainEl.style.color = isTarget ? '#10b981' : '#f43f5e';
  }
  if (profitEl) {
    profitEl.textContent = `${profitEgp >= 0 ? '+' : ''}${Number(profitEgp).toLocaleString('en-US', { minimumFractionDigits: 2 })} EGP`;
    profitEl.style.color = isTarget ? '#10b981' : '#f43f5e';
  }
  if (horizonEl) horizonEl.textContent = `${pos.horizon || '1W'} Swing Trade`;

  if (btn) {
    btn.innerHTML = isTarget ? '<i class="fa-solid fa-check-double"></i> Lock In Profit & Close Position' : '<i class="fa-solid fa-shield"></i> Execute Stop & Close';
    btn.style.background = isTarget ? '#10b981' : '#f43f5e';
  }

  if (modal) {
    modal.style.display = 'flex';
  }

  // Audio siren / chime and Speech synthesis
  playAudioChime(isTarget ? 'target' : 'stop');
  const speechText = isTarget
    ? `Exit alert! Target reached on ${pos.symbol} at ${price} Egyptian Pounds. Lock in plus ${gainPct} percent profit now!`
    : `Stop-loss alert on ${pos.symbol} at ${price} Egyptian Pounds. Risk protection executed.`;
  speakAlert(speechText);

  // Desktop Web Notification
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(`🚨 SELL ALERT: ${pos.symbol}`, {
      body: `Price touched target at ${price} EGP (+${gainPct}%). Lock in ${profitEgp} EGP profit!`,
      icon: '/icon-192.png'
    });
  }
}

async function confirmExitPosition() {
  if (!activeExitTargetPosition) return;
  try {
    const res = await fetch('/api/engine/test-portfolio/exit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(activeExitTargetPosition)
    });
    const data = await res.json();
    if (data.ok) {
      dismissHugeExitModal();
      refreshActiveTestPortfolio();
    }
  } catch (err) {
    console.error('Exit failed:', err);
  }
}

function dismissHugeExitModal() {
  const modal = document.getElementById('hugeExitModal');
  if (modal) modal.style.display = 'none';
  activeExitTargetPosition = null;
}

function testHugeNotification() {
  triggerHugeExitAlert(
    { symbol: 'MFPC', name: 'Misr Fertilizers Production', horizon: '1W', shares: 500, entryPrice: 42.50 },
    'TARGET',
    49.50,
    16.5,
    3500.00
  );
}

function playAudioChime(type = 'target') {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'target') {
      // Happy ascending high-pitch chime
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880.00, ctx.currentTime + 0.15); // A5
      osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.30); // D6
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.8);
      osc.start();
      osc.stop(ctx.currentTime + 0.85);
    } else {
      // Lower frequency alert
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.setValueAtTime(330, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);
      osc.start();
      osc.stop(ctx.currentTime + 0.65);
    }
  } catch {}
}

function speakAlert(text) {
  try {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 1.1;
      window.speechSynthesis.speak(utterance);
    }
  } catch {}
}

// Request Notification permissions on load
if ('Notification' in window && Notification.permission === 'default') {
  Notification.requestPermission();
}

async function triggerTestSellAlert() {
  try {
    const res = await fetch('/api/engine/sell-alerts/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: 'ORHD' })
    });
    const data = await res.json();
    if (data.ok && data.result?.alert) {
      const a = data.result.alert;
      triggerHugeExitAlert(data.result.simulatedPosition, 'STOP_LOSS', a.livePrice, a.pnlPct, a.pnlEgp);
      refreshActiveTestPortfolio();
    }
  } catch (err) {
    console.error('Test sell alert error:', err);
  }
}

function initTechAnalysisSocket() {
  try {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'sell-signal-alert' && msg.signal) {
          const s = msg.signal;
          triggerHugeExitAlert({
            id: 'alert_' + s.symbol,
            symbol: s.symbol,
            name: s.name,
            shares: s.shares,
            entryPrice: s.entryPrice,
            targetPrice: s.targetPrice,
            stopLossPrice: s.stopLossPrice
          }, 'STOP_LOSS', s.livePrice, s.pnlPct, s.pnlEgp);
          refreshActiveTestPortfolio();
        }
        if (msg.type === 'pnl-update' || msg.type === 'engine:candidate-accepted' || msg.type === 'engine:positions-cleared') {
          refreshActiveTestPortfolio();
        }
      } catch (_) {}
    };

    ws.onclose = () => setTimeout(initTechAnalysisSocket, 5000);
  } catch (_) {}
}

// Auto-initialize allocator on DOM load
window.addEventListener('DOMContentLoaded', () => {
  calculateOptimalPortfolio();
  refreshActiveTestPortfolio();
  initTechAnalysisSocket();
});
