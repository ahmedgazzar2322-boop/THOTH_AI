// ============================================================
// THOTH_AI Command Center — frontend application logic
// ============================================================

const RING_CIRCUMFERENCE = 327; // matches stroke-dasharray in styles.css

// Identifies this browser tab so chat broadcasts can skip the sender and
// only mirror onto the other devices.
const CLIENT_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const ASSISTANT_NAME = 'Fahd';

// Top-level hoisted state variables
var currentChartSymbol = 'COMI';
var currentActiveUser = 'Ahmed';
var thndrModalTargetUser = 'Ahmed';

// ---------- helpers ----------
function $(id) { return document.getElementById(id); }

function escapeHtml(str) {
  const div = document.createElement('div');
  div.innerText = str == null ? '' : String(str);
  return div.innerHTML;
}

const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function showToast(message, type = 'success') {
  const stack = $('toast-stack');
  if (!stack) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa-solid ${type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check'}"></i><span>${escapeHtml(message)}</span>`;
  stack.appendChild(toast);
  // uiSounds is hoisted below; guard so early boot-time toasts can't throw.
  try { (type === 'error' ? uiSounds.error : uiSounds.confirm)(); } catch { /* audio not ready */ }
  setTimeout(() => toast.remove(), 4500);
}

async function api(path, options) {
  const res = await fetch(path, options);
  let data = null;
  try { data = await res.json(); } catch { /* no body */ }
  if (!res.ok) {
    const msg = (data && (data.error || data.detail)) || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

window.escapeHtml = escapeHtml;
window.showToast = showToast;
window.api = api;

// ---------- clock ----------
function tickClock() {
  const el = $('clock');
  if (el) el.innerText = new Date().toLocaleTimeString('en-US', { hour12: false });
}

// ============================================================
// TAB NAVIGATION
// ============================================================
// Scoped to the main strip: the Trading Hub's section buttons reuse .tab-btn
// for its styling, and an unscoped selector would sweep them in here. They
// carry data-subtab rather than data-tab, so activateTab(undefined) would run
// on every section click and drop .active from every panel — blanking the
// entire dashboard.
const TAB_ALIASES = {
  stock:     { tab: 'stock', subtab: 'scanner' },
  scanner:   { tab: 'stock', subtab: 'scanner' },
  autopilot: { tab: 'stock', subtab: 'autopilot' },
  alarms:    { tab: 'stock', subtab: 'alarms' },
  engine:    { tab: 'stock', subtab: 'autopilot' },
  charts:    { tab: 'stock', subtab: 'charts' },
  portfolio: { tab: 'stock', subtab: 'portfolio' },
  journal:   { tab: 'stock', subtab: 'portfolio' },
  trade:     { tab: 'stock', subtab: 'scanner' },
  audit:     { tab: 'stock', subtab: 'portfolio' },
  calendar:  { tab: 'voice' },
  pc:        { tab: 'system' },
  vaults:    { tab: 'nas' },
  nas:       { tab: 'nas' },
  whatsapp:  { tab: 'voice' },
  sat:       { tab: 'voice' },
  loyalty:   { tab: 'voice' },
  hardware:  { tab: 'voice' },
  calls:     { tab: 'voice' },
  focus:     { tab: 'focus' },
  timer:     { tab: 'focus' },
  pomodoro:  { tab: 'focus' }
};

const tabButtons = Array.from(document.querySelectorAll('.tabnav:not(.subnav) .tab-btn[data-tab]'));
const tabPanels = Array.from(document.querySelectorAll('.tab-panel'));

function activateTab(requestedName) {
  if (!requestedName || requestedName === 'undefined') requestedName = 'voice';
  
  let targetTab = requestedName;
  let targetSubtab = null;
  
  if (TAB_ALIASES[requestedName]) {
    const alias = TAB_ALIASES[requestedName];
    targetTab = alias.tab;
    targetSubtab = alias.subtab || null;
  }

  tabButtons.forEach((b) => {
    const active = (b.dataset.tab === requestedName) || (b.dataset.tab === targetTab && !document.querySelector(`.tabnav:not(.subnav) .tab-btn[data-tab="${requestedName}"]`));
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  
  tabPanels.forEach((p) => p.classList.toggle('active', p.dataset.tabPanel === targetTab));
  try { localStorage.setItem('thoth_active_tab', requestedName); } catch { /* storage unavailable */ }

  if (targetSubtab) {
    activateStockSubtab(targetSubtab);
  } else if (targetTab === 'stock') {
    const savedSub = localStorage.getItem(STOCK_SUBTAB_KEY) || 'scanner';
    activateStockSubtab(savedSub);
  }

  layoutMasonry(document.querySelector(`.tab-panel[data-tab-panel="${targetTab}"]`));
  animateTabCards(targetTab);

  if (targetTab === 'system') refreshProcesses();
  if (targetTab === 'gmail') refreshGmail();
  if (targetTab === 'rumble') { refreshRumble(); refreshStockAlerts(); }
  if (targetTab === 'stock') {
    const activeSub = localStorage.getItem(STOCK_SUBTAB_KEY) || 'scanner';
    if (activeSub === 'charts') refreshCharts();
    else if (activeSub === 'alarms' && typeof refreshActiveAlarms === 'function') refreshActiveAlarms();
    else if (activeSub === 'portfolio') refreshPortfolioHub();
    else if (activeSub === 'scanner' && typeof window.loadInstantLiveOpportunities === 'function') window.loadInstantLiveOpportunities();
  }
  if (targetTab === 'files') {
    if (fileState.path) browseTo(fileState.path, { quiet: true });
    else loadFileShortcuts();
  }
  if (targetTab === 'focus') {
    updateFocusPreview();
    if (typeof refreshAlarms === 'function') refreshAlarms();
  }
}

tabButtons.forEach((b) => b.addEventListener('click', () => {
  if (!b.dataset.tab) return;
  uiSounds.tab();
  activateTab(b.dataset.tab);
}));

// ---------- Trading Hub sections ----------
const STOCK_SUBTAB_KEY = 'thoth_stock_subtab';

function getStockSubSections() {
  return Array.from(document.querySelectorAll('.tab-panel[data-tab-panel="stock"] [data-subtab]:not(button)'));
}

function getStockSubButtons() {
  return Array.from(document.querySelectorAll('#stock-subnav [data-subtab]'));
}

function activateStockSubtab(name) {
  if (!name || name === 'undefined' || name === 'live' || name === 'book' || name === 'trade') name = 'scanner';
  
  const stockPanel = document.querySelector('.tab-panel[data-tab-panel="stock"]');
  const buttons = getStockSubButtons();
  const sections = getStockSubSections();

  buttons.forEach((b) => {
    const active = b.dataset.subtab === name;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  if (name === 'all') {
    if (stockPanel) stockPanel.classList.add('show-all-subtabs');
    sections.forEach((s) => s.classList.add('sub-active'));
  } else {
    if (stockPanel) stockPanel.classList.remove('show-all-subtabs');
    sections.forEach((s) => s.classList.toggle('sub-active', s.dataset.subtab === name));
  }
  
  try { localStorage.setItem(STOCK_SUBTAB_KEY, name); } catch { /* storage unavailable */ }

  if (name === 'scanner' || name === 'all') {
    if (typeof window.loadInstantLiveOpportunities === 'function') window.loadInstantLiveOpportunities();
  }
  if (name === 'charts' || name === 'all') refreshCharts();
  if (name === 'alarms' || name === 'all') {
    if (typeof refreshActiveAlarms === 'function') refreshActiveAlarms();
    else if (typeof window.refreshActiveAlarms === 'function') window.refreshActiveAlarms();
  }
  if (name === 'autopilot' || name === 'all') {
    if (typeof refreshProposals === 'function') refreshProposals();
    if (typeof refreshTrackedCompanies === 'function') refreshTrackedCompanies();
    if (typeof refreshSellTiming === 'function') refreshSellTiming();
    if (typeof refreshThndr === 'function') refreshThndr();
  }
  if (name === 'portfolio' || name === 'all') refreshPortfolioHub();
  layoutMasonry(stockPanel);
}

window.activateTab = activateTab;
window.switchTab = activateTab;
window.activateStockSubtab = activateStockSubtab;

document.querySelectorAll('#stock-subnav [data-subtab]').forEach((b) => b.addEventListener('click', () => {
  if (!b.dataset.subtab) return;
  uiSounds.tab();
  activateStockSubtab(b.dataset.subtab);
}));

// ---------- connection + telemetry ----------
let telemetryChart = null;

function initTelemetryChart() {
  const canvas = $('telemetry-chart');
  if (!canvas || typeof Chart === 'undefined') return;
  telemetryChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        { label: 'CPU %', data: [], borderColor: '#00f2fe', tension: 0.35, pointRadius: 0 },
        { label: 'RAM %', data: [], borderColor: '#7928ca', tension: 0.35, pointRadius: 0 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      scales: {
        x: { display: false },
        y: { min: 0, max: 100, ticks: { color: '#8ba0b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
      },
      plugins: { legend: { labels: { color: '#8ba0b8', boxWidth: 12 } } },
    },
  });
}

function pushTelemetryPoint(cpu, ram) {
  if (!telemetryChart) return;
  const d = telemetryChart.data;
  d.labels.push('');
  d.datasets[0].data.push(cpu);
  d.datasets[1].data.push(ram);
  const MAX_POINTS = 30;
  if (d.labels.length > MAX_POINTS) {
    d.labels.shift();
    d.datasets[0].data.shift();
    d.datasets[1].data.shift();
  }
  telemetryChart.update('none');
}

function setConnection(online) {
  const dot = $('conn-dot');
  const label = $('conn-label');
  if (dot) dot.className = `dot ${online ? 'dot-on' : 'dot-off'}`;
  if (label) label.innerText = online ? 'CONNECTED' : 'OFFLINE';
}

async function refreshStats() {
  try {
    const data = await api('/api/system/stats');
    setConnection(true);

    const cpuRing = $('cpu-ring');
    const ramRing = $('ram-ring');
    if (cpuRing) cpuRing.style.strokeDashoffset = RING_CIRCUMFERENCE - (data.cpu / 100) * RING_CIRCUMFERENCE;
    if (ramRing) ramRing.style.strokeDashoffset = RING_CIRCUMFERENCE - (data.ram / 100) * RING_CIRCUMFERENCE;

    if ($('cpu-percent')) $('cpu-percent').innerText = `${data.cpu}%`;
    if ($('ram-percent')) $('ram-percent').innerText = `${data.ram}%`;
    if ($('tel-status')) $('tel-status').innerText = data.status;
    if ($('tel-server-uptime')) $('tel-server-uptime').innerText = data.serverUptime || '--';
    if ($('tel-system-uptime')) $('tel-system-uptime').innerText = data.systemUptime || data.uptime || '--';
    if ($('tel-checks')) $('tel-checks').innerText = data.checks ? `${data.checks.passed}/${data.checks.total}` : '--';

    const tempEl = $('tel-temp');
    if (tempEl) {
      if (data.temperature != null) {
        const tempVal = Number(data.temperature);
        tempEl.innerText = `${tempVal.toFixed(1)}°C`;
        tempEl.style.color = tempVal < 55 ? '#10b981' : tempVal < 70 ? '#fbbf24' : tempVal < 80 ? '#f97316' : '#f43f5e';
      } else {
        tempEl.innerText = '--°C';
      }
    }

    // Storage Hardware Breakdown (SD Card vs Flash Drive)
    if (data.storage) {
      const sd = data.storage.sdCard;
      const flash = data.storage.flashDrive;

      if ($('sd-used-gb') && sd) $('sd-used-gb').innerText = `${sd.usedGb} GB`;
      if ($('sd-total-gb') && sd) $('sd-total-gb').innerText = `of ${sd.totalGb} GB`;
      if ($('sd-free-gb') && sd) $('sd-free-gb').innerText = `${sd.freeGb} GB Free`;
      if ($('sd-percent') && sd) $('sd-percent').innerText = `${sd.percent}%`;
      if ($('sd-meter-fill') && sd) {
        $('sd-meter-fill').style.width = `${Math.min(100, Math.max(0, sd.percent))}%`;
        $('sd-meter-fill').style.background = sd.percent > 90 ? 'linear-gradient(90deg, #f59e0b, #ef4444)' : 'linear-gradient(90deg, #38bdf8, #00f2fe)';
      }

      if ($('flash-used-gb') && flash) $('flash-used-gb').innerText = flash.mounted ? `${flash.usedGb} GB` : 'Unmounted';
      if ($('flash-total-gb') && flash) $('flash-total-gb').innerText = flash.mounted ? `of ${flash.totalGb} GB` : '--';
      if ($('flash-free-gb') && flash) $('flash-free-gb').innerText = flash.mounted ? `${flash.freeGb} GB Free` : 'Not Detected';
      if ($('flash-percent') && flash) $('flash-percent').innerText = flash.mounted ? `${flash.percent}%` : '0%';
      if ($('flash-meter-fill') && flash) {
        $('flash-meter-fill').style.width = flash.mounted ? `${Math.min(100, Math.max(0, flash.percent))}%` : '0%';
      }
    }

    // Badge reflects real telemetry rather than being decorative.
    const checksOk = !data.checks || data.checks.passed === data.checks.total;
    if (!checksOk) setSystemBadge('warn', `CHECKS ${data.checks.passed}/${data.checks.total}`);
    else if (data.cpu >= 90 || data.ram >= 92 || (data.temperature && data.temperature >= 80)) setSystemBadge('warn', data.temperature >= 80 ? 'HIGH TEMP' : 'HIGH LOAD');
    else setSystemBadge('nominal', 'SYSTEM NOMINAL');

    pushTelemetryPoint(data.cpu, data.ram);
  } catch {
    setConnection(false);
    setSystemBadge('alert', 'LINK LOST');
    if ($('tel-status')) $('tel-status').innerText = 'OFFLINE';
  }
}

window.setConnection = setConnection;
window.refreshStats = refreshStats;

// ---------- component integrity ----------
async function refreshChecks() {
  const grid = $('checks-grid');
  if (!grid) return;
  try {
    const data = await api('/api/checks');
    grid.innerHTML = data.checks.map((c) => `
      <div class="check-pill">
        <span class="dot ${c.ok ? 'dot-on' : 'dot-off'}"></span>
        <span class="label">${escapeHtml(c.name)}</span>
      </div>
    `).join('');
  } catch {
    grid.innerHTML = '<div class="empty-hint">Unable to load checks.</div>';
  }
}

// ---------- trade journal ----------
function renderTradeJournal(summary) {
  if ($('trade-total-pnl')) $('trade-total-pnl').innerText = `${Number(summary.total_profit || 0).toFixed(2)} EGP`;
  if ($('trade-win-rate')) $('trade-win-rate').innerText = `${summary.win_rate}%`;
  if ($('trade-closed-count')) $('trade-closed-count').innerText = summary.closed_count;
  if ($('trade-open-count')) $('trade-open-count').innerText = summary.open_count;

  const tbody = $('trade-list');
  if (tbody) {
    const rows = summary.closed_trades || [];
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-hint">No closed trades yet.</td></tr>';
    } else {
      // data-index is the on-disk position from the server, not the row
      // number — the displayed list is reversed.
      tbody.innerHTML = rows.map((t) => `
        <tr>
          <td>${escapeHtml(t.symbol)}</td>
          <td>${t.shares}</td>
          <td>${Number(t.buy_price).toFixed(2)}</td>
          <td>${Number(t.sell_price).toFixed(2)}</td>
          <td class="${t.profit_loss >= 0 ? 'pnl-pos' : 'pnl-neg'}">${Number(t.profit_loss).toFixed(2)}</td>
          <td><button class="row-kill-btn trade-del" data-kind="closed" data-index="${t._index}" data-symbol="${escapeHtml(t.symbol)}" title="Remove this trade" aria-label="Remove this trade"><i class="fa-solid fa-xmark"></i></button></td>
        </tr>
      `).join('');
    }
  }

  const hbody = $('holdings-list');
  if (hbody) {
    const holdings = summary.holdings || [];
    if (!holdings.length) {
      hbody.innerHTML = '<tr><td colspan="5" class="empty-hint">No open holdings.</td></tr>';
    } else {
      hbody.innerHTML = holdings.map((h) => `
        <tr>
          <td>${escapeHtml(h.symbol)}</td>
          <td>${h.shares}</td>
          <td>${Number(h.buy_price).toFixed(2)}</td>
          <td>${escapeHtml(String(h.buy_date || '').slice(0, 16))}</td>
          <td><button class="row-kill-btn trade-del" data-kind="holding" data-index="${h._index}" data-symbol="${escapeHtml(h.symbol)}" title="Remove this holding" aria-label="Remove this holding"><i class="fa-solid fa-xmark"></i></button></td>
        </tr>
      `).join('');
    }
  }
}

// Delegated so buttons keep working after every re-render.
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('.trade-del');
  if (!btn) return;
  const { kind, index, symbol } = btn.dataset;
  const what = kind === 'holding' ? 'holding' : 'closed trade';
  if (!confirm(`Remove this ${symbol} ${what}? This edits trade_journal.json and cannot be undone.`)) return;

  btn.disabled = true;
  try {
    const path = kind === 'holding' ? 'holding' : 'closed';
    const data = await api(`/api/trade/${path}/${index}?symbol=${encodeURIComponent(symbol)}`, { method: 'DELETE' });
    renderTradeJournal(data.journal);
    showToast(data.reply, 'success');
    // Keep the raw vault editor in step with the change.
    vaultEditors.filter((v) => v.vault === 'trade_journal' && !v.dirty).forEach((v) => v.load());
  } catch (err) {
    btn.disabled = false;
    showToast(err.message, 'error');
    refreshJournal();
  }
});

$('trade-clear-all')?.addEventListener('click', async () => {
  if (!confirm('Delete ALL closed trades from trade_journal.json?\n\nThis cannot be undone. Open holdings are kept.')) return;
  try {
    const data = await api('/api/trade/closed?confirm=yes', { method: 'DELETE' });
    renderTradeJournal(data.journal);
    showToast(data.reply, 'success');
    vaultEditors.filter((v) => v.vault === 'trade_journal' && !v.dirty).forEach((v) => v.load());
  } catch (err) {
    showToast(err.message, 'error');
  }
});

async function refreshJournal() {
  try {
    renderTradeJournal(await api('/api/trade/journal'));
  } catch {
    const tbody = $('trade-list');
    if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="empty-hint">Unable to load journal.</td></tr>';
  }
}

async function submitTrade(action) {
  const symbol = $('trade-symbol')?.value.trim();
  const shares = $('trade-shares')?.value;
  const price = $('trade-price')?.value;
  if (!symbol || !shares) {
    showToast('Symbol and shares are required.', 'error');
    return;
  }
  try {
    const data = await api(`/api/trade/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol, shares, price }),
    });
    showToast(data.reply || `${action} executed`, 'success');
    if (data.journal) renderTradeJournal(data.journal);
    else refreshJournal();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

$('trade-buy')?.addEventListener('click', () => submitTrade('buy'));
$('trade-sell')?.addEventListener('click', () => submitTrade('sell'));

// ---------- whatsapp (folded into System tab) ----------
async function refreshWhatsapp() {
  try {
    const data = await api('/api/whatsapp/status');
    const daemonBadge = $('wa-daemon-badge');
    if (daemonBadge) {
      daemonBadge.innerHTML = `<span class="dot ${data.daemon_active ? 'dot-on' : 'dot-off'}"></span>${data.daemon_active ? 'Daemon Active' : 'No Recent Activity'}`;
    }
    if ($('wa-autoreply-badge')) {
      $('wa-autoreply-badge').innerHTML = `<i class="fa-solid fa-reply"></i>Auto-reply ${data.auto_reply_enabled ? 'ON' : 'OFF'}`;
    }
    const list = $('wa-recent');
    if (list) {
      if (!data.recent || !data.recent.length) {
        list.innerHTML = '<div class="empty-hint">No messages logged yet.</div>';
      } else {
        list.innerHTML = data.recent.map((m) => `
          <div class="mini-list-row"><span>${escapeHtml(m.from || m.sender || 'Unknown')}</span><span>${escapeHtml(m.text || m.message || '')}</span></div>
        `).join('');
      }
    }
  } catch {
    if ($('wa-recent')) $('wa-recent').innerHTML = '<div class="empty-hint">Unable to load WhatsApp status.</div>';
  }
}

// ---------- pc activity ----------
async function refreshPcActivity() {
  try {
    const data = await api('/api/pc/activity');
    if ($('pc-active-window')) $('pc-active-window').innerText = data.active_window || 'No activity logged yet';
    if ($('pc-entry-count')) $('pc-entry-count').innerText = data.entry_count;

    const list = $('pc-recent');
    if (list) {
      if (!data.recent.length) {
        list.innerHTML = '<div class="empty-hint">No activity logged yet.</div>';
      } else {
        list.innerHTML = data.recent.map((e) => `
          <div class="mini-list-row"><span>${escapeHtml(e.window_title || e.title || 'Unknown')}</span><span>${escapeHtml(e.timestamp || '')}</span></div>
        `).join('');
      }
    }
  } catch {
    if ($('pc-recent')) $('pc-recent').innerHTML = '<div class="empty-hint">Unable to load PC activity.</div>';
  }
}

// ---------- expenses & loyalty ----------
function renderExpenses(data) {
  if ($('expense-total')) $('expense-total').innerText = `${Number(data.total).toFixed(2)} EGP`;
  if ($('expense-count')) $('expense-count').innerText = data.count;
  const list = $('expense-recent');
  if (!list) return;
  if (!data.recent.length) {
    list.innerHTML = '<div class="empty-hint">No expenses logged yet.</div>';
    return;
  }
  list.innerHTML = data.recent.map((e) => `
    <div class="mini-list-row"><span>${escapeHtml(e.desc)}</span><span>${Number(e.amount).toFixed(2)} EGP</span></div>
  `).join('');
}

async function refreshExpenses() {
  try {
    renderExpenses(await api('/api/expenses'));
  } catch {
    if ($('expense-recent')) $('expense-recent').innerHTML = '<div class="empty-hint">Unable to load expenses.</div>';
  }
}

$('expense-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const desc = $('expense-desc').value.trim();
  const amount = $('expense-amount').value;
  const category = $('expense-category').value.trim();
  try {
    const data = await api('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ desc, amount, category }),
    });
    renderExpenses(data);
    e.target.reset();
    showToast('Expense logged.', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('loyalty-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('loyalty-name').value.trim();
  const result = $('loyalty-result');
  if (!name || !result) return;
  try {
    const data = await api(`/api/loyalty?name=${encodeURIComponent(name)}`);
    if (data.found) {
      result.className = 'loyalty-result found';
      result.innerText = `${data.customer.name}: parity rate ${data.customer.parity_rate ?? '--'}`;
    } else {
      result.className = 'loyalty-result not-found';
      result.innerText = 'No matching customer found.';
    }
  } catch (err) {
    result.className = 'loyalty-result not-found';
    result.innerText = err.message;
  }
});

// ---------- quick controls ----------
$('btn-diagnostics')?.addEventListener('click', async () => {
  const out = $('diagnostics-output');
  if (out) {
    out.classList.add('visible');
    out.innerText = 'Running full diagnostic suite…';
  }
  try {
    const data = await api('/api/diagnostics/run', { method: 'POST' });
    if (out) out.innerText = data.output;
    showToast('Diagnostics complete.', 'success');
  } catch (err) {
    if (out) out.innerText = `Diagnostics failed: ${err.message}`;
    showToast('Diagnostics failed.', 'error');
  }
});

window.restartServer = async function() {
  if (!confirm('Restart THOTH_AI server and background daemons now? The server will briefly go offline and reconnect automatically.')) return;
  try {
    const connLabel = $('conn-label');
    const connDot = $('conn-dot');
    if (connLabel) connLabel.textContent = 'RESTARTING...';
    if (connDot) { connDot.className = 'dot dot-off'; }
    
    showToast('Restart signal sent — server relaunching...', 'info');
    const data = await api('/api/system/restart', { method: 'POST' });
    showToast(data.reply || 'Server restarting...', 'success');

    // Poll for reconnection
    let attempts = 0;
    const interval = setInterval(async () => {
      attempts++;
      try {
        const res = await fetch('/api/status', { cache: 'no-store' });
        if (res.ok) {
          clearInterval(interval);
          if (connLabel) connLabel.textContent = 'ONLINE';
          if (connDot) { connDot.className = 'dot dot-on'; }
          showToast('THOTH_AI server is back online!', 'success');
        }
      } catch (_) {
        if (attempts > 30) clearInterval(interval);
      }
    }, 1500);
  } catch (err) {
    showToast(`Restart failed: ${err.message}`, 'error');
  }
};

$('btn-restart')?.addEventListener('click', window.restartServer);
$('btn-restart-topbar')?.addEventListener('click', window.restartServer);

// ============================================================
// PROCESS CONTROL (System tab)
// ============================================================
function renderProcesses(processes) {
  const tbody = $('proc-list');
  if (!tbody) return;
  if (!processes.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-hint">No process data.</td></tr>';
    return;
  }
  tbody.innerHTML = processes.map((p) => `
    <tr>
      <td>${p.pid}</td>
      <td>${escapeHtml(p.name)}</td>
      <td>${p.cpu != null ? Number(p.cpu).toFixed(1) : '--'}</td>
      <td>${p.memMB != null ? `${p.memMB} MB` : '--'}</td>
      <td><button class="row-kill-btn" data-pid="${p.pid}">Kill</button></td>
    </tr>
  `).join('');
}

async function refreshProcesses() {
  const tbody = $('proc-list');
  try {
    const data = await api('/api/system/processes');
    renderProcesses(data.processes || []);
  } catch (err) {
    if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="empty-hint">${escapeHtml(err.message)}</td></tr>`;
  }
}

$('proc-refresh')?.addEventListener('click', refreshProcesses);

$('proc-list')?.addEventListener('click', async (e) => {
  const btn = e.target.closest('.row-kill-btn');
  if (!btn) return;
  const pid = btn.dataset.pid;
  if (!confirm(`Terminate process ${pid}? This cannot be undone.`)) return;
  try {
    const data = await api('/api/system/process/kill', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pid: Number(pid) }),
    });
    showToast(data.reply, 'success');
    refreshProcesses();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// ============================================================
// ALARMS & TIMERS
// ============================================================
let alarmType = 'alarm';
let alarmsCache = [];

const alarmTypeToggle = $('alarm-type-toggle');
const alarmFieldClock = $('alarm-field-clock');
const alarmFieldTimer = $('alarm-field-timer');

alarmTypeToggle?.addEventListener('click', (e) => {
  const btn = e.target.closest('.alarm-type-btn');
  if (!btn) return;
  alarmType = btn.dataset.type;
  alarmTypeToggle.querySelectorAll('.alarm-type-btn').forEach((b) => b.classList.toggle('active', b === btn));
  if (alarmFieldClock) alarmFieldClock.hidden = alarmType !== 'alarm';
  if (alarmFieldTimer) alarmFieldTimer.hidden = alarmType !== 'timer';
  const timeInput = $('alarm-time');
  if (timeInput) timeInput.required = alarmType === 'alarm';
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const secs = Number(btn.dataset.secs);
    if ($('timer-hours')) $('timer-hours').value = Math.floor(secs / 3600);
    if ($('timer-minutes')) $('timer-minutes').value = Math.floor((secs % 3600) / 60);
    if ($('timer-seconds')) $('timer-seconds').value = secs % 60;
  });
});

function formatRemaining(ms) {
  if (ms <= 0) return 'due now';
  const totalSec = Math.round(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function renderAlarms(alarms) {
  const list = $('alarm-list');
  if (!list) return;
  const sorted = [...(alarms || [])].sort((a, b) => new Date(a.triggerAt) - new Date(b.triggerAt));
  if (!sorted.length) {
    list.innerHTML = '<div class="empty-hint">No alarms or timers scheduled.</div>';
    return;
  }
  list.innerHTML = sorted.map((a) => {
    const remaining = new Date(a.triggerAt).getTime() - Date.now();
    const statusText = a.triggered ? 'Triggered' : formatRemaining(remaining);
    return `
      <div class="alarm-card ${!a.triggered && remaining <= 0 ? 'due' : ''}" data-id="${a.id}">
        <i class="alarm-icon fa-solid ${a.type === 'timer' ? 'fa-hourglass-half' : 'fa-bell'}"></i>
        <div class="alarm-info">
          <span class="alarm-label">${escapeHtml(a.label)}</span>
          <span class="alarm-time">${new Date(a.triggerAt).toLocaleString()} · ${statusText}</span>
        </div>
        <button class="alarm-delete" data-id="${a.id}" title="Delete" aria-label="Delete"><i class="fa-solid fa-xmark"></i></button>
      </div>
    `;
  }).join('');
}

async function refreshAlarms() {
  try {
    const data = await api('/api/alarm/list');
    alarmsCache = data.alarms || [];
    renderAlarms(alarmsCache);
  } catch {
    const list = $('alarm-list');
    if (list) list.innerHTML = '<div class="empty-hint">Unable to load alarms.</div>';
  }
}

$('alarm-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
  const label = $('alarm-label').value.trim();
  const payload = { label, type: alarmType };
  if (alarmType === 'timer') {
    const h = Number($('timer-hours').value) || 0;
    const m = Number($('timer-minutes').value) || 0;
    const s = Number($('timer-seconds').value) || 0;
    const total = h * 3600 + m * 60 + s;
    if (total <= 0) { showToast('Set a duration greater than 0.', 'error'); return; }
    payload.durationSeconds = total;
  } else {
    const val = $('alarm-time').value;
    if (!val) { showToast('Pick a date and time.', 'error'); return; }
    payload.time = new Date(val).toISOString();
  }
  try {
    const data = await api('/api/alarm/set', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    alarmsCache = data.alarms || alarmsCache;
    renderAlarms(alarmsCache);
    e.target.reset();
    showToast(`${alarmType === 'timer' ? 'Timer' : 'Alarm'} scheduled.`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('alarm-list')?.addEventListener('click', async (e) => {
  const btn = e.target.closest('.alarm-delete');
  if (!btn) return;
  try {
    const data = await api(`/api/alarm/${btn.dataset.id}`, { method: 'DELETE' });
    alarmsCache = data.alarms || [];
    renderAlarms(alarmsCache);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// Live-updates the "Xm Ys" countdown labels without re-fetching from the server.
setInterval(() => { if (alarmsCache.length) renderAlarms(alarmsCache); }, 1000);

// A browser will only let audio start after a user gesture. Alarms arrive
// LATER, pushed from another device — by then there is no gesture, and a
// freshly created AudioContext would be born suspended and stay silent. So
// one context is created and initialized on the first interaction with the page
// and kept warm for every alert afterwards.
let alertCtx = null;

function initAlertAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!alertCtx) alertCtx = new Ctx();
    if (alertCtx.state === 'suspended') alertCtx.resume().catch(() => {});
    // A zero-gain blip completes audio activation on iOS, which needs actual
    // playback during the gesture rather than just a resume() call.
    const osc = alertCtx.createOscillator();
    const g = alertCtx.createGain();
    g.gain.value = 0.0001;
    osc.connect(g);
    g.connect(alertCtx.destination);
    osc.start();
    osc.stop(alertCtx.currentTime + 0.01);
  } catch { /* audio unavailable on this browser */ }
}

// speechSynthesis is governed by the same autoplay policy as Web Audio: a
// speak() call on a page the user has never touched is dropped silently.
// Speaking one empty, zero-volume utterance DURING a real gesture initializes it
// for the rest of the session — without this, replies relayed from another
// device arrive as text but never speak.
let speechInitialized = false;

function initSpeechAudio() {
  if (speechInitialized || !('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    window.speechSynthesis.speak(u);
    speechInitialized = true;
  } catch { /* unavailable in this browser */ }
}

['pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
  window.addEventListener(evt, () => { initAlertAudio(); initSpeechAudio(); }, { once: false, passive: true });
});

// Voices load asynchronously; without this the first speak() can pick no
// voice at all on Chrome.
if ('speechSynthesis' in window) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => { /* cache warmed */ });
}

// Keeps the context alive after the OS suspends it on a backgrounded tab,
// so an alarm that lands while the phone is idle still makes noise.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && alertCtx && alertCtx.state === 'suspended') {
    alertCtx.resume().catch(() => {});
  }
});

// Web Audio synthesis for the alarm chime. Unlike speech synthesis (which
// browsers do not expose as a Web Audio source), these oscillators run
// through our own AnalyserNode — so the equalizer shows REAL FFT data here.
function playAlarmSound() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!alertCtx && Ctx) alertCtx = new Ctx();
    const ctx = alertCtx;
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (typeof applyAudioOutputDevice === 'function') applyAudioOutputDevice();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.connect(ctx.destination);

    const now = ctx.currentTime;
    [0, 0.3, 0.6].forEach((delay, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = i % 2 === 0 ? 880 : 660;
      osc.connect(gain);
      gain.connect(analyser);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.3, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.25);
      osc.start(now + delay);
      osc.stop(now + delay + 0.3);
    });

    startVoiceVisualizer(analyser);
    setScenePulse(1);
    setTimeout(() => {
      stopVoiceVisualizer();
      setScenePulse(0);
      // Deliberately NOT closing: this context is shared and kept warm so
      // later alarms can play without a fresh user gesture. Only the
      // transient analyser is discarded.
      try { analyser.disconnect(); } catch { /* already gone */ }
    }, 1100);
  } catch { /* AudioContext unavailable in this browser */ }
}

// High-impact multi-stage large audio alarm siren & chime for Autopilot predictions & sell timing
function playPredictionAlertSound() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!alertCtx && Ctx) alertCtx = new Ctx();
    const ctx = alertCtx;
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (typeof applyAudioOutputDevice === 'function') applyAudioOutputDevice();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.connect(ctx.destination);

    const now = ctx.currentTime;

    // Stage 1: Triple Staccato Alarm Warning Pulses (880Hz -> 1174Hz)
    [0.0, 0.15, 0.30].forEach((delay, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(idx % 2 === 0 ? 880 : 1174.66, now + delay);
      osc.frequency.exponentialRampToValueAtTime(1400, now + delay + 0.10);
      osc.connect(gain);
      gain.connect(analyser);

      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.70, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.12);
      osc.start(now + delay);
      osc.stop(now + delay + 0.13);
    });

    // Stage 2: Deep Sub-Bass Resonant Impact (80Hz boom)
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(120, now + 0.45);
    subOsc.frequency.exponentialRampToValueAtTime(55, now + 0.90);
    subOsc.connect(subGain);
    subGain.connect(analyser);
    subGain.gain.setValueAtTime(0.0001, now + 0.45);
    subGain.gain.exponentialRampToValueAtTime(0.80, now + 0.48);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.20);
    subOsc.start(now + 0.45);
    subOsc.stop(now + 1.25);

    // Stage 3: Powerful 5-Chord Sweeping Synth Crescendo (C5, E5, G5, B5, C6)
    const chordNotes = [523.25, 659.25, 783.99, 987.77, 1046.50];
    chordNotes.forEach((freq, idx) => {
      const delay = 0.50 + (idx * 0.12);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx >= 3 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.connect(gain);
      gain.connect(analyser);

      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.75, now + delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.45);
      osc.start(now + delay);
      osc.stop(now + delay + 0.50);
    });

    if (typeof startVoiceVisualizer === 'function') startVoiceVisualizer(analyser);
    if (typeof setScenePulse === 'function') setScenePulse(1);
    setTimeout(() => {
      if (typeof stopVoiceVisualizer === 'function') stopVoiceVisualizer();
      if (typeof setScenePulse === 'function') setScenePulse(0);
      try { analyser.disconnect(); } catch { /* cleared */ }
    }, 1800);
  } catch { /* AudioContext fallback */ }
}
window.playPredictionAlertSound = playPredictionAlertSound;

// Hardware Audio Output Device Manager (Physical PC Speakers / Headphones / Bluetooth)
async function applyAudioOutputDevice(deviceId) {
  const targetId = deviceId !== undefined ? deviceId : (localStorage.getItem('thoth_audio_device') || '');
  try {
    if (alertCtx && typeof alertCtx.setSinkId === 'function') {
      await alertCtx.setSinkId(targetId);
    }
  } catch (err) {
    console.warn('Could not route audio to sinkId:', err);
  }
}
window.applyAudioOutputDevice = applyAudioOutputDevice;

async function loadAudioOutputDevices() {
  const selects = [document.getElementById('autopilot-device-select')].filter(Boolean);
  if (!selects.length || !navigator.mediaDevices?.enumerateDevices) return;

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const outputs = devices.filter((d) => d.kind === 'audiooutput');

    selects.forEach((sel) => {
      const currentVal = sel.value || localStorage.getItem('thoth_audio_device') || '';
      sel.innerHTML = '';

      const defOpt = document.createElement('option');
      defOpt.value = '';
      defOpt.textContent = 'Default System Speaker (PC)';
      sel.appendChild(defOpt);

      outputs.forEach((dev, idx) => {
        const opt = document.createElement('option');
        opt.value = dev.deviceId;
        opt.textContent = dev.label || `Speaker Output ${idx + 1} (${dev.deviceId.slice(0, 8)})`;
        sel.appendChild(opt);
      });

      if (currentVal && outputs.some((d) => d.deviceId === currentVal)) {
        sel.value = currentVal;
      }
    });
  } catch (err) {
    console.warn('Error loading audio devices:', err);
  }
}
window.loadAudioOutputDevices = loadAudioOutputDevices;

if (navigator.mediaDevices?.addEventListener) {
  navigator.mediaDevices.addEventListener('devicechange', loadAudioOutputDevices);
}
setTimeout(loadAudioOutputDevices, 800);

function handleAlarmTriggered(alarm) {
  playAlarmSound();
  showToast(`${alarm.type === 'timer' ? 'Timer' : 'Alarm'} done: ${alarm.label}`, 'success');
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('THOTH_AI', { body: alarm.label });
  }
  refreshAlarms();
}

function connectAlarmSocket() {
  try {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    window.appWebSocket = ws;
    ws.onopen = () => {
      setConnection(true);
      if (typeof checkThndrBrokerStatus === 'function') checkThndrBrokerStatus();
    };
    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data);
        // Re-broadcast on the DOM so separately-loaded modules (engine.js)
        // can subscribe without opening a second socket to the same server.
        window.dispatchEvent(new CustomEvent('thoth:ws', { detail: data }));
        if (data.type === 'thoth:user_thndr_connected' || data.type === 'thndr:session-updated' || data.type === 'thndr:login-success') {
          if (typeof checkThndrBrokerStatus === 'function') checkThndrBrokerStatus();
          if (typeof refreshThndr === 'function') refreshThndr();
          if (typeof refreshEngineStatus === 'function') refreshEngineStatus();
          showToast('✅ Thndr session connected & verified!', 'success');
        }
        if (data.type === 'alarm-triggered') handleAlarmTriggered(data.alarm);
        if (data.type === 'rumble-alert') handleStockAlert(data.alert);
        // Syncing on one device shows "RUMBLE ACCOUNT SYNCED" on all of them.
        if (data.type === 'rumble-session') renderRumbleSession(data.session);
        // A chat command touched the folder this tab is showing — re-list it
        // so the explorer never displays a file that no longer exists.
        if (data.type === 'files-changed' && fileState.path
            && data.path.toLowerCase() === fileState.path.toLowerCase()) {
          browseTo(fileState.path, { quiet: true });
        }
        // Provider switched on another device — mirror it here.
        if (data.type === 'ai-provider-changed') loadAiProviders();
        // Any calendar mutation on any device — re-fetch and re-render.
        if (data.type === 'calendar-changed') refreshCalendar({ silent: true });
        // A WhatsApp message that parsed into a plan: HUD banner + voice.
        if (data.type === 'calendar-auto-event') showCalendarAutoEvent(data);
        // An event reminder falling due.
        if (data.type === 'calendar-reminder') onCalendarReminder(data);
        // Focus-timer completion relayed from another device.
        if (data.type === 'big-alarm' && data.clientId !== CLIENT_ID) {
          showBigAlarm(data.title, data.sub);
        }
        // Someone hit Dismiss elsewhere — stop here too, without relaying back.
        if (data.type === 'big-alarm-dismiss' && data.clientId !== CLIENT_ID) {
          dismissBigAlarm(false);
        }
        // Mirror the exchange onto every OTHER device so Fahd answers
        // everywhere; the originating tab already rendered it locally.
        if (data.type === 'chat-message' && data.clientId !== CLIENT_ID) {
          if (data.user) appendMessage('user', data.user);
          if (data.reply) {
            appendMessage('bot', data.reply);
            speak(data.reply);
          }
        }

        // ---- J.A.R.V.I.S. market protocol ----
        // The 10:00 Cairo wake-up: greeting, interfaces, morning audit.
        if (data.type === 'MARKET_OPEN_WAKEUP') onMarketOpen(data);
        // Minute-by-minute repricing of open positions.
        if (data.type === 'pnl-update') renderPnl(data.pnl);
        // Live 360° audit telemetry.
        if (data.type === 'scan-progress') onScanProgress(data);
        if (data.type === 'scan-complete') onScanComplete(data);
        if (data.type === 'scan-error') {
          setScanBadge('error', 'SCAN FAILED');
          scanLine(`Error: ${data.error}`, 'warn');
          showToast(`Deep audit failed: ${data.error}`, 'error');
        }
        // The hourly scan found something. It only broadcasts when there
        // are actual picks, so this is never a routine "nothing found".
        if (data.type === 'scan-hourly') {
          const names = (data.picks || []).map((p) => `${p.symbol} +${p.targetPct}%`).join(', ');
          scanLine(`[hourly] ${data.count} ${data.profile} setup(s): ${names}`, 'ok');
          showToast(`Hourly scan: ${data.count} setup(s) — ${names}`, 'success');
          loadScorecard();
        }
        // Antigravity Post-Market Self-Evolution Event Broadcast
        if (data.type === 'EVOLUTION_CYCLE_COMPLETE' || data.type === '1M_EVOLUTION_CYCLE_COMPLETE' || data.type === 'EVOLUTION_CYCLE_COMPLETE_1M' || data.type === '2W_EVOLUTION_CYCLE_COMPLETE' || data.type === '1W_EVOLUTION_CYCLE_COMPLETE' || data.type === '1D_EVOLUTION_CYCLE_COMPLETE' || data.type === 'EVOLUTION_HORIZONS_COMPLETE') {
          const hName = (data.type === '1M_EVOLUTION_CYCLE_COMPLETE' || data.type === 'EVOLUTION_CYCLE_COMPLETE_1M') ? '1-Month Strategic'
            : (data.type === '2W_EVOLUTION_CYCLE_COMPLETE') ? '2-Week Institutional'
            : (data.type === '1W_EVOLUTION_CYCLE_COMPLETE') ? '1-Week Momentum'
            : (data.type === '1D_EVOLUTION_CYCLE_COMPLETE') ? '1-Day Tactical'
            : 'Post-Market';
          scanLine(`[evolution] ${hName} evolution cycle completed & alphas recalibrated.`, 'ok');
          if (typeof showToast === 'function') showToast(`EGX ${hName} Evolution complete!`, 'info');
        }
        // Breaking market news — HUD popup + spoken headline.
        if (data.type === 'news-alert') showNewsFlash(data.news);
        // Downside Sell Signal & Exit Watchdog Alert
        if (data.type === 'sell-signal-alert' && data.signal) {
          const sig = data.signal;
          showToast(`🚨 SELL ALERT: ${sig.symbol} (${sig.livePrice} EGP) — ${sig.reason}`, 'error');
          if (sig.speechAr || sig.speechEn) {
            speak(sig.speechAr || sig.speechEn);
          }
          if (sig.urgency === 'CRITICAL' || sig.urgency === 'HIGH') {
            showBigAlarm(`🚨 SELL ${sig.symbol} NOW!`, `${sig.livePrice} EGP (${sig.pnlPct}%) — ${sig.reason}`);
          }
        }
        if (data.type === 'voice-speak' && data.text) {
          speak(data.text);
        }
        // Inbound WhatsApp — HUD popup + spoken message.
        if (data.type === 'whatsapp-incoming') showWhatsappFlash(data.message);
        if (data.type === 'whatsapp-autoreply') loadAutoReply();
        // The assistant driving the site from a chat command.
        if (data.type === 'ui-command') handleUiCommand(data);
        if (data.type === 'vault-changed') handleVaultChanged(data);
        if (data.type === 'alarms-changed') refreshAlarms();
        if (data.type === 'portfolio-capital-updated' || data.type === 'engine:test-portfolio-updated') {
          if (typeof refreshPortfolioHub === 'function') refreshPortfolioHub();
          if (typeof refreshAlarmsHub === 'function') refreshAlarmsHub();
        }
        if (data.type === 'hardware-state') refreshHardware();
        if (data.type === 'backup-created') refreshBackups();
        if (data.type === 'data-restored') {
          showToast(`Restored ${data.files.length} file(s) from ${data.backup}`, 'success');
          refreshBackups();
          refreshJournal();
          refreshPnl();
        }
        if (data.type === 'language-changed') {
          const el = $('active-language');
          if (el) el.textContent = data.language.name;
        }
      } catch { /* ignore malformed frame */ }
    };
    ws.onclose = () => setTimeout(connectAlarmSocket, 5000);
    ws.onerror = () => ws.close();
  } catch { /* WebSocket unavailable in this browser */ }
}

// ============================================================
// GMAIL AUTOMATION
// ============================================================
function renderGmail(data) {
  const badge = $('gmail-count-badge');
  if (badge) badge.textContent = data.available === false ? 'not configured' : `${data.count} unread`;

  const list = $('gmail-list');
  if (!list) return;
  if (data.error && !(data.messages || []).length) {
    list.innerHTML = `<div class="empty-hint">${escapeHtml(data.error)}</div>`;
    return;
  }
  if (!data.messages.length) {
    list.innerHTML = '<div class="empty-hint">Inbox zero — no unread mail.</div>';
    return;
  }
  list.innerHTML = data.messages.map((m) => `
    <div class="mini-list-row stacked">
      <span>${escapeHtml(m.subject)}</span>
      <span>${escapeHtml(m.from)}${m.date ? ` · ${new Date(m.date).toLocaleString()}` : ''}</span>
    </div>
  `).join('');
}

async function refreshGmail() {
  const list = $('gmail-list');
  if (list) list.innerHTML = '<div class="skeleton-line w80"></div><div class="skeleton-line w60"></div>';
  try {
    renderGmail(await api('/api/gmail/unread'));
  } catch (err) {
    if (list) list.innerHTML = `<div class="empty-hint">${escapeHtml(err.message)}</div>`;
  }
}

$('gmail-refresh')?.addEventListener('click', refreshGmail);

$('gmail-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const to = $('gmail-to').value.trim();
  const subject = $('gmail-subject').value.trim();
  const body = $('gmail-body').value.trim();
  try {
    const data = await api('/api/gmail/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, body }),
    });
    showToast(data.reply || 'Email sent.', 'success');
    e.target.reset();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// ============================================================
// RUMBLE — "Be The Smartest Investor In The Room" investing newsletter
// (not the video platform). Backend filters Gmail via IMAP for mail from
// RUMBLE_EMAIL and extracts an inbox, trade-call lines, and stream links.
// ============================================================
const RUMBLE_APP_HOME = 'https://therumble.app/home';

function rumbleEmbedSrc(raw) {
  const val = raw.trim();
  if (!val) return null;
  if (/^https?:\/\//i.test(val)) return val;
  // A bare path like "inbox" or "/watchlist" is treated as a therumble.app route.
  if (/^\/?[a-z0-9\-/]+$/i.test(val)) return `https://therumble.app/${val.replace(/^\/+/, '')}`;
  return null;
}

function loadRumbleEmbed(raw) {
  const src = rumbleEmbedSrc(raw);
  const frame = $('rumble-frame');
  const empty = $('rumble-frame-empty');
  const quickLink = $('rumble-quick-link');
  if (!src || !frame) return;
  frame.src = src;
  frame.hidden = false;
  if (empty) empty.hidden = true;
  if (quickLink) { quickLink.href = src; quickLink.hidden = false; }
  try { localStorage.setItem('thoth_rumble_embed', raw.trim()); } catch { /* storage unavailable */ }
}

$('rumble-embed-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = $('rumble-embed-input')?.value || '';
  if (val.trim()) loadRumbleEmbed(val);
});

$('rumble-home-btn')?.addEventListener('click', () => {
  if ($('rumble-embed-input')) $('rumble-embed-input').value = RUMBLE_APP_HOME;
  loadRumbleEmbed(RUMBLE_APP_HOME);
});

// Immersive mode: the player takes over the whole viewport (not just its
// panel), so Rumble fills the screen the moment it is loaded.
function setRumbleImmersive(on) {
  const wrap = $('rumble-frame-wrap');
  const btn = $('rumble-expand');
  if (!wrap) return;

  wrap.classList.toggle('immersive', on);
  document.body.classList.toggle('rumble-immersive', on);
  if (btn) {
    btn.innerHTML = on ? '<i class="fa-solid fa-compress"></i>' : '<i class="fa-solid fa-expand"></i>';
    btn.setAttribute('title', on ? 'Exit full screen' : 'Full screen');
  }

  let exit = wrap.querySelector('.immersive-exit');
  if (on && !exit) {
    exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'immersive-exit';
    exit.innerHTML = '<i class="fa-solid fa-xmark"></i> EXIT';
    exit.addEventListener('click', () => setRumbleImmersive(false));
    wrap.appendChild(exit);
  } else if (!on && exit) {
    exit.remove();
  }

  // Native fullscreen on top of the overlay hides the browser chrome too.
  if (on) {
    wrap.requestFullscreen?.().catch(() => { /* overlay alone still fills the page */ });
  } else if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

$('rumble-expand')?.addEventListener('click', () => {
  setRumbleImmersive(!$('rumble-frame-wrap')?.classList.contains('immersive'));
});

// Escape leaves immersive mode; the browser also fires this on its own exit.
document.addEventListener('fullscreenchange', () => {
  const wrap = $('rumble-frame-wrap');
  if (!document.fullscreenElement && wrap?.classList.contains('immersive')) setRumbleImmersive(false);
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('rumble-frame-wrap')?.classList.contains('immersive')) setRumbleImmersive(false);
});

function renderRumbleStatus(data) {
  const senderBadge = $('rumble-sender-badge');
  if (senderBadge) senderBadge.innerHTML = `<i class="fa-solid fa-envelope"></i>sender: ${data.sender ? escapeHtml(data.sender) : 'not set'}`;

  const hint = $('rumble-hint');
  if (hint) {
    if (data.error) hint.textContent = data.error;
    else if (data.available) hint.textContent = `Checked ${new Date(data.checked_at).toLocaleTimeString()} — ${data.messages.length} recent message(s) from the newsletter.`;
    else hint.textContent = 'Not checked yet.';
  }

  const linksList = $('rumble-stream-links');
  if (linksList) {
    if (!data.stream_links || !data.stream_links.length) {
      linksList.innerHTML = '<div class="empty-hint">No stream links found yet.</div>';
    } else {
      linksList.innerHTML = data.stream_links.map((l) => `
        <div class="mini-list-row stacked">
          <span><a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" class="rumble-link">${escapeHtml(l.url)}</a></span>
          <span>${escapeHtml(l.subject || '')}${l.date ? ` · ${new Date(l.date).toLocaleString()}` : ''}</span>
        </div>
      `).join('');
    }
    // Offer the newest detected link as a one-click "load into player" action.
    const firstLoadBtn = linksList.querySelector('a.rumble-link');
    if (firstLoadBtn) {
      firstLoadBtn.addEventListener('click', (e) => {
        e.preventDefault();
        loadRumbleEmbed(firstLoadBtn.href);
        window.open(firstLoadBtn.href, '_blank', 'noopener,noreferrer');
      });
    }
  }

  const picksList = $('rumble-picks');
  if (picksList) {
    if (!data.picks || !data.picks.length) {
      picksList.innerHTML = '<div class="empty-hint">No trade calls detected yet.</div>';
    } else {
      picksList.innerHTML = data.picks.map((p) => `
        <div class="mini-list-row stacked">
          <span>${escapeHtml(p.line)}</span>
          <span>${escapeHtml(p.subject || '')}${p.date ? ` · ${new Date(p.date).toLocaleString()}` : ''}</span>
        </div>
      `).join('');
    }
  }

  const notifList = $('rumble-notifications');
  if (notifList) {
    if (!data.messages || !data.messages.length) {
      notifList.innerHTML = '<div class="empty-hint">No messages logged yet.</div>';
    } else {
      notifList.innerHTML = data.messages.map((m) => `
        <div class="mini-list-row stacked">
          <span>${escapeHtml(m.subject)}</span>
          <span>${m.date ? new Date(m.date).toLocaleString() : ''}${m.snippet ? ` — ${escapeHtml(m.snippet)}` : ''}</span>
        </div>
      `).join('');
    }
  }
}

async function refreshRumble() {
  try {
    renderRumbleStatus(await api('/api/rumble/status'));
  } catch (err) {
    showToast(err.message, 'error');
  }
}

$('rumble-refresh')?.addEventListener('click', refreshRumble);

// ---- live stock alerts pushed in by the browser extension ----
function renderStockAlerts(alerts) {
  const list = $('rumble-alerts');
  const badge = $('rumble-alert-badge');
  if (badge) {
    const today = new Date().toDateString();
    badge.textContent = `${(alerts || []).filter((a) => new Date(a.received_at).toDateString() === today).length} today`;
  }
  if (!list) return;
  if (!alerts || !alerts.length) {
    list.innerHTML = '<div class="empty-hint">No alerts received yet. Install the extension from <code>C:\\THOTH_AI\\extension</code>.</div>';
    return;
  }
  list.innerHTML = alerts.map((a) => `
    <div class="mini-list-row stacked">
      <span>${a.ticker ? `<strong class="alert-ticker">${escapeHtml(a.ticker)}</strong> · ` : ''}${escapeHtml(a.text)}</span>
      <span>${new Date(a.received_at).toLocaleString()}</span>
    </div>
  `).join('');
}

async function refreshStockAlerts() {
  try {
    const data = await api('/api/rumble/alerts');
    renderStockAlerts(data.alerts || []);
  } catch { /* leave the last-rendered list in place */ }
}

$('rumble-alerts-refresh')?.addEventListener('click', refreshStockAlerts);

function handleStockAlert(alert) {
  playAlarmSound();
  const label = alert.ticker ? `${alert.ticker} — ${alert.text}` : alert.text;
  showToast(`Rumble stock alert: ${label}`, 'success');
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(alert.ticker ? `Rumble: ${alert.ticker}` : 'Rumble stock alert', { body: alert.text });
  }
  if (navigator.vibrate) navigator.vibrate([300, 120, 300]);
  speak(alert.ticker ? `New Rumble alert. ${alert.ticker}.` : 'New Rumble stock alert.');
  refreshStockAlerts();
}

// ============================================================
// VAULT EDITOR — generic manual JSON editor / live table editor,
// mounted on every `.vault-editor-mount` element. One instance per
// data vault file; the raw-JSON model is always the single source of
// truth, and the table view is a convenience layer synced on top of it.
// ============================================================

// Cells are edited as plain text but often hold typed values (numbers,
// booleans, dates-as-strings). Try to parse as JSON so "12.5" becomes a
// number and "true" becomes a boolean; anything that isn't valid JSON
// (e.g. a plain string or a date like "2026-08-08 01:05") is kept as-is.
function parseCellValue(raw) {
  const trimmed = raw.trim();
  if (trimmed === '') return '';
  try {
    return JSON.parse(trimmed);
  } catch {
    return raw;
  }
}

function formatCellValue(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

class VaultEditor {
  constructor(mountEl) {
    this.mount = mountEl;
    this.vault = mountEl.dataset.vault;
    this.arrayPath = mountEl.dataset.arrayPath || null;
    this.data = null;
    this.view = 'table';
    this.dirty = false;
    this.buildDom();
    this.load();
  }

  buildDom() {
    this.mount.innerHTML = `
      <div class="vault-toolbar">
        <div class="vault-view-toggle">
          <button type="button" class="vault-view-btn active" data-view="table"><i class="fa-solid fa-table"></i> Table</button>
          <button type="button" class="vault-view-btn" data-view="json"><i class="fa-solid fa-code"></i> JSON</button>
        </div>
        <div class="vault-actions">
          <button type="button" class="mini-btn vault-reload" title="Reload from disk" aria-label="Reload from disk"><i class="fa-solid fa-arrows-rotate"></i></button>
          <button type="button" class="btn btn-ghost vault-add-row"><i class="fa-solid fa-plus"></i> Add Row</button>
          <button type="button" class="btn btn-accent vault-save"><i class="fa-solid fa-floppy-disk"></i> Save</button>
        </div>
      </div>
      <div class="vault-meta"></div>
      <div class="vault-table-wrap"><table class="vault-table"><thead></thead><tbody></tbody></table></div>
      <textarea class="vault-json-editor" spellcheck="false" hidden></textarea>
      <div class="vault-status"></div>
    `;
    this.el = {
      viewBtns: Array.from(this.mount.querySelectorAll('.vault-view-btn')),
      reloadBtn: this.mount.querySelector('.vault-reload'),
      addRowBtn: this.mount.querySelector('.vault-add-row'),
      saveBtn: this.mount.querySelector('.vault-save'),
      meta: this.mount.querySelector('.vault-meta'),
      tableWrap: this.mount.querySelector('.vault-table-wrap'),
      thead: this.mount.querySelector('thead'),
      tbody: this.mount.querySelector('tbody'),
      jsonEl: this.mount.querySelector('.vault-json-editor'),
      status: this.mount.querySelector('.vault-status'),
    };

    this.el.viewBtns.forEach((btn) => btn.addEventListener('click', () => this.switchView(btn.dataset.view)));
    this.el.reloadBtn.addEventListener('click', () => this.load(true));
    this.el.addRowBtn.addEventListener('click', () => this.addRow());
    this.el.saveBtn.addEventListener('click', () => this.save());
    this.el.jsonEl.addEventListener('input', () => this.setStatus('Unsaved changes.', false));
    this.el.meta.addEventListener('input', (e) => {
      const input = e.target.closest('.vault-meta-input');
      if (!input || !this.data || typeof this.data !== 'object') return;
      this.data[input.dataset.key] = parseCellValue(input.value);
      this.syncJsonFromData();
      this.markDirty();
    });
    this.el.tbody.addEventListener('input', (e) => {
      const input = e.target.closest('.vault-cell');
      if (!input) return;
      const idx = Number(input.closest('tr').dataset.index);
      const arr = this.getArray();
      if (!arr[idx]) return;
      arr[idx][input.dataset.col] = parseCellValue(input.value);
      this.setArray(arr);
      this.syncJsonFromData();
      this.markDirty();
    });
    this.el.tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('.vault-delete-row');
      if (!btn) return;
      const idx = Number(btn.dataset.index);
      const arr = this.getArray();
      arr.splice(idx, 1);
      this.setArray(arr);
      this.renderTable();
      this.syncJsonFromData();
      this.markDirty();
    });
  }

  getArray() {
    if (this.arrayPath) {
      const arr = this.data && this.data[this.arrayPath];
      return Array.isArray(arr) ? arr : [];
    }
    return Array.isArray(this.data) ? this.data : [];
  }

  setArray(arr) {
    if (this.arrayPath) {
      if (!this.data || typeof this.data !== 'object' || Array.isArray(this.data)) this.data = {};
      this.data[this.arrayPath] = arr;
    } else {
      this.data = arr;
    }
  }

  columns() {
    const cols = [];
    this.getArray().forEach((row) => {
      if (row && typeof row === 'object' && !Array.isArray(row)) {
        Object.keys(row).forEach((k) => { if (!cols.includes(k)) cols.push(k); });
      }
    });
    return cols;
  }

  renderMeta() {
    if (!this.data || typeof this.data !== 'object' || Array.isArray(this.data)) {
      this.el.meta.innerHTML = '';
      return;
    }
    const keys = Object.keys(this.data).filter((k) => k !== this.arrayPath && (this.data[k] === null || typeof this.data[k] !== 'object'));
    this.el.meta.innerHTML = keys.map((k) => `
      <label class="vault-meta-field">
        <span>${escapeHtml(k)}</span>
        <input type="text" class="vault-meta-input" data-key="${escapeHtml(k)}" value="${escapeHtml(formatCellValue(this.data[k]))}">
      </label>
    `).join('');
  }

  renderTable() {
    const arr = this.getArray();
    const cols = this.columns();
    if (!cols.length) {
      this.el.thead.innerHTML = '';
      this.el.tbody.innerHTML = '<tr><td class="empty-hint">No entries yet — click "Add Row" or switch to JSON view to define fields.</td></tr>';
      return;
    }
    this.el.thead.innerHTML = `<tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}<th></th></tr>`;
    this.el.tbody.innerHTML = arr.map((row, i) => `
      <tr data-index="${i}">
        ${cols.map((c) => `<td><input type="text" class="vault-cell" data-col="${escapeHtml(c)}" value="${escapeHtml(formatCellValue(row ? row[c] : ''))}"></td>`).join('')}
        <td><button type="button" class="row-kill-btn vault-delete-row" data-index="${i}" title="Delete row" aria-label="Delete row"><i class="fa-solid fa-trash"></i></button></td>
      </tr>
    `).join('');
  }

  syncJsonFromData() {
    this.el.jsonEl.value = JSON.stringify(this.data, null, 2);
  }

  markDirty() {
    this.dirty = true;
    this.setStatus('Unsaved changes.', false);
  }

  setStatus(text, isError) {
    this.el.status.textContent = text;
    this.el.status.className = `vault-status ${isError ? 'error' : ''}`;
  }

  switchView(target) {
    if (target === this.view) return;
    if (this.view === 'json' && target === 'table') {
      try {
        this.data = JSON.parse(this.el.jsonEl.value);
      } catch (err) {
        this.setStatus(`Invalid JSON — fix before switching to table view: ${err.message}`, true);
        return;
      }
    }
    this.view = target;
    this.el.viewBtns.forEach((b) => b.classList.toggle('active', b.dataset.view === target));
    this.el.tableWrap.hidden = target !== 'table';
    this.el.meta.hidden = target !== 'table';
    this.el.jsonEl.hidden = target !== 'json';
    if (target === 'table') {
      this.renderMeta();
      this.renderTable();
    }
  }

  addRow() {
    const arr = this.getArray();
    const cols = this.columns();
    const blank = {};
    cols.forEach((c) => { blank[c] = ''; });
    arr.push(blank);
    this.setArray(arr);
    this.renderTable();
    this.syncJsonFromData();
    this.markDirty();
  }

  async load(confirmOverwrite) {
    if (confirmOverwrite && this.dirty && !confirm('Discard unsaved changes and reload from disk?')) return;
    try {
      const res = await api(`/api/data/${this.vault}`);
      this.data = res.data;
      this.dirty = false;
      this.syncJsonFromData();
      this.renderMeta();
      this.renderTable();
      this.setStatus(`Loaded ${new Date().toLocaleTimeString()}.`, false);
    } catch (err) {
      this.setStatus(err.message, true);
    }
  }

  async save() {
    let payload;
    try {
      payload = JSON.parse(this.el.jsonEl.value);
    } catch (err) {
      this.setStatus(`Invalid JSON: ${err.message}`, true);
      return;
    }
    this.el.saveBtn.disabled = true;
    try {
      await api(`/api/data/${this.vault}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: payload }),
      });
      this.data = payload;
      this.dirty = false;
      this.renderMeta();
      this.renderTable();
      this.setStatus(`Saved ${new Date().toLocaleTimeString()}.`, false);
      showToast(`${this.vault}.json saved.`, 'success');
    } catch (err) {
      this.setStatus(err.message, true);
      showToast(err.message, 'error');
    } finally {
      this.el.saveBtn.disabled = false;
    }
  }
}

const vaultEditors = Array.from(document.querySelectorAll('.vault-editor-mount')).map((el) => new VaultEditor(el));

// ============================================================
// APP LAUNCHER (Voice & Chat tab)
// ============================================================
document.querySelectorAll('.launcher-btn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const app = btn.dataset.app;
    btn.disabled = true;
    try {
      const data = await api('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: `open ${app}`, clientId: CLIENT_ID }),
      });
      showToast(data.reply || `Opening ${app}...`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
});

// ============================================================
// AI VOICE ASSISTANT & CHAT
// ============================================================
const chatForm = $('chat-form');
const chatInput = $('chat-input');
const chatMessages = $('chat-messages');
const typingIndicator = $('typing-indicator');
const aiStatus = $('ai-status');
const voiceToggle = $('voice-toggle');
const firebaseStatus = $('firebase-status');
const speechToggle = $('speech-toggle');

// ---------- text-to-speech ----------
//
// Two engines, in priority order:
//   1. NEURAL — the server synthesizes the line with Gemini TTS and returns
//      WAV. We play it through Web Audio, which also means the equalizer
//      canvas shows REAL FFT data instead of a fake waveform.
//   2. BROWSER — speechSynthesis. On this Windows box that means the SAPI
//      voices (David / Zira), which sound robotic, so it is only a fallback
//      for when the server or network is unavailable.
let speechEnabled = true;
try { speechEnabled = localStorage.getItem('thoth_speech') !== 'off'; } catch { /* storage unavailable */ }

let ttsVoice = 'Charon';
try { ttsVoice = localStorage.getItem('thoth_tts_voice') || 'Charon'; } catch { /* storage unavailable */ }

let neuralTtsReady = false;
// Epoch ms before which neural TTS is not worth attempting (quota spent).
// Declared alongside neuralTtsReady because loadTtsVoices() below writes it.
let neuralRetryAt = 0;
let neuralOutageNote = '';
let neuralRecheckTimer = null;
const voiceSelect = $('tts-voice');
const voicePreviewBtn = $('tts-preview');

function updateSpeechToggleUI() {
  if (!speechToggle) return;
  speechToggle.checked = speechEnabled;
  const wrap = $('speech-switch');
  if (wrap) wrap.title = speechEnabled ? 'Mute spoken replies' : 'Unmute spoken replies';
}
updateSpeechToggleUI();

speechToggle?.addEventListener('change', () => {
  speechEnabled = !!speechToggle.checked;
  try { localStorage.setItem('thoth_speech', speechEnabled ? 'on' : 'off'); } catch { /* storage unavailable */ }
  updateSpeechToggleUI();
  if (!speechEnabled) cancelSpeech();
});

// Populates the voice picker from the server's curated list. If the server
// has no API key the picker is disabled and we stay on browser speech.
async function loadTtsVoices() {
  if (!voiceSelect) return;
  try {
    const data = await api('/api/tts/voices');
    neuralTtsReady = !!data.available;
    voiceSelect.innerHTML = '';
    (data.voices || []).forEach((v) => {
      const opt = document.createElement('option');
      opt.value = v.name;
      opt.textContent = v.label || v.name;
      voiceSelect.appendChild(opt);
    });
    if (!(data.voices || []).some((v) => v.name === ttsVoice)) ttsVoice = data.defaultVoice || 'Charon';
    voiceSelect.value = ttsVoice;
    voiceSelect.disabled = !neuralTtsReady;
    if (voicePreviewBtn) voicePreviewBtn.disabled = !neuralTtsReady;
    // The server distinguishes "no key" from "keys are out of quota"; say
    // which, because the two need completely different actions.
    if (!neuralTtsReady) {
      voiceSelect.title = data.reason || 'Neural voice needs GEMINI_API_KEY in .env';
      if (data.retryAt) neuralRetryAt = Date.parse(data.retryAt) || 0;
    } else {
      voiceSelect.title = '';
      neuralRetryAt = 0;
    }
  } catch {
    neuralTtsReady = false;
    voiceSelect.disabled = true;
    if (voicePreviewBtn) voicePreviewBtn.disabled = true;
  }
}
loadTtsVoices();

voiceSelect?.addEventListener('change', () => {
  ttsVoice = voiceSelect.value;
  try { localStorage.setItem('thoth_tts_voice', ttsVoice); } catch { /* storage unavailable */ }
  speak(`Voice set to ${ttsVoice}. Standing by, Ahmed.`);
});

voicePreviewBtn?.addEventListener('click', () => {
  speak('Systems online. All daemons nominal, Ahmed.');
});

// Chat replies are formatted with markdown bullets and a trailing
// "Response stats" line for the screen. Read aloud verbatim that sounds
// awful, so speech gets a spoken-language version of the same text.
function normalizeForSpeech(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' code block. ')
    // Drop the trailing meta line. The leading class absorbs the bullet and
    // any bold markers, since the model writes it as both "- Response stats"
    // and "* **Response stats:**".
    .replace(/^[\s>*_•-]*Response\s+stats\b.*$/gim, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*`#>]/g, '')
    // Underscores must become spaces, not vanish: THOTH_AI should be read as
    // two words rather than run together into "THOTHAI".
    .replace(/_/g, ' ')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\.\s*\.+/g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 700);
}

// Picks the preferred or least-bad installed voice for the fallback engine.
function pickNaturalVoice(preferredName) {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const target = preferredName || localStorage.getItem('thoth_autopilot_speaker') || localStorage.getItem('thoth_tts_voice');
  if (target) {
    const exact = voices.find((v) => v.name === target || v.name.toLowerCase() === target.toLowerCase());
    if (exact) return exact;
    const partial = voices.find((v) => v.name.toLowerCase().includes(target.toLowerCase()));
    if (partial) return partial;
  }

  const lang = (navigator.language || 'en-US').toLowerCase();
  const langMatch = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
  const pool = langMatch.length ? langMatch : voices;
  const ranked = [/natural/i, /online/i, /google/i, /neural/i, /zira/i, /david/i, /aria|jenny|guy|libby|ryan/i];
  for (const re of ranked) {
    const hit = pool.find((v) => re.test(v.name));
    if (hit) return hit;
  }
  return pool.find((v) => !/desktop/i.test(v.name)) || pool[0];
}

// Spoken prediction proposal announcement
function speakPredictionProposal(proposal, voiceOverride) {
  if (!proposal) return;
  const soundEnabled = localStorage.getItem('thoth_autopilot_sound') !== 'off';
  const speechEnabled = localStorage.getItem('thoth_speech') !== 'off';

  if (soundEnabled && typeof playPredictionAlertSound === 'function') {
    playPredictionAlertSound();
  }

  if (speechEnabled) {
    let text = '';
    if (Array.isArray(proposal?.basket) && proposal.basket.length > 1) {
      const coNames = proposal.basket.map((b) => b.name || b.symbol).join(', ');
      text = `Autopilot Multi-Company Portfolio Basket Alert! Recommending ${proposal.basket.length} top companies: ${coNames}. Budget allocated across the 60 percent Quant Pool, keeping the 40 percent Rumble Pool reserved. Pending your acceptance.`;
    } else {
      text = `Autopilot Stock Prediction Alert! Recommendation for ${proposal.symbol}. Buying ${proposal.shares} shares at ${proposal.price} EGP. Target price ${proposal.targetPrice} EGP, stop loss ${proposal.stopLoss} EGP. Total value ${proposal.notional} EGP. Score ${proposal.confluenceScore || 85} out of 100. Pending your acceptance.`;
    }
    setTimeout(() => {
      speak(text, { voice: voiceOverride || localStorage.getItem('thoth_autopilot_speaker') });
    }, soundEnabled ? 1100 : 0);
  }
}
window.speakPredictionProposal = speakPredictionProposal;

// Tracks whatever is currently making noise, so a new line or a Stop can
// cut it off cleanly regardless of which engine produced it.
let speechSource = null;
let speechFetchAbort = null;
let neuralFallbackWarned = false;

// When the quota window resets, pick the good voice back up on its own
// rather than making the user reload the page to get it.
function scheduleNeuralRecheck() {
  if (neuralRecheckTimer) clearTimeout(neuralRecheckTimer);
  const wait = Math.max(30000, neuralRetryAt - Date.now() + 2000);
  neuralRecheckTimer = setTimeout(async () => {
    neuralRecheckTimer = null;
    try {
      const data = await api('/api/tts/voices');
      if (data && data.available) {
        neuralTtsReady = true;
        neuralRetryAt = 0;
        neuralOutageNote = '';
        neuralFallbackWarned = false;
        if (voiceSelect) { voiceSelect.disabled = false; voiceSelect.title = ''; }
        if (voicePreviewBtn) voicePreviewBtn.disabled = false;
        showToast('Neural voice is back.', 'success');
        return;
      }
      neuralRetryAt = Date.parse(data && data.retryAt) || (Date.now() + 300000);
    } catch {
      neuralRetryAt = Date.now() + 300000;
    }
    scheduleNeuralRecheck();
  }, wait);
}

function cancelSpeech() {
  if (speechFetchAbort) { speechFetchAbort.abort(); speechFetchAbort = null; }
  if (speechSource) {
    // stop() still fires onended, which resolves whoever is awaiting the
    // interrupted line — that awaiter checks identity before cleaning up.
    try { speechSource.stop(); } catch { /* already finished */ }
    speechSource = null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  stopVoiceVisualizer();
  setScenePulse(0);
}

async function speakNeural(text, voiceName = null) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) throw new Error('Web Audio unavailable');
  if (!alertCtx) alertCtx = new Ctx();
  const ctx = alertCtx;
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});

  if (ctx.state !== 'running') {
    speechInitialized = false;
    showSpeechBlockedHint();
    throw new Error('AudioContext suspended — needs a tap on this device');
  }

  const controller = new AbortController();
  speechFetchAbort = controller;
  const targetVoice = voiceName || ttsVoice;
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice: targetVoice }),
    signal: controller.signal,
  });

  if (speechFetchAbort === controller) speechFetchAbort = null;
  if (!res.ok) {
    if (res.status === 503) {
      const info = await res.json().catch(() => null);
      if (info && info.poolExhausted) {
        const until = Date.parse(info.retryAt || '') || 0;
        neuralRetryAt = Math.max(until, Date.now() + 60000);
        neuralOutageNote = 'Gemini voice quota is spent — using the browser voice until it resets.';
        scheduleNeuralRecheck();
      }
    }
    throw new Error(`TTS ${res.status}`);
  }
  const buffer = await ctx.decodeAudioData(await res.arrayBuffer());

  const src = ctx.createBufferSource();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 128;
  src.buffer = buffer;
  src.connect(analyser);
  analyser.connect(ctx.destination);

  speechSource = src;
  speechInitialized = true;
  startVoiceVisualizer(analyser);
  setScenePulse(0.85);

  await new Promise((resolve) => {
    src.onended = resolve;
    src.start();
  });

  if (speechSource === src) {
    speechSource = null;
    stopVoiceVisualizer();
    setScenePulse(0);
  }
}

function speakBrowser(text, overrideVoice = null) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
    const synth = window.speechSynthesis;
    synth.cancel();

    if (synth.paused) synth.resume();

    setTimeout(() => {
      const utter = new SpeechSynthesisUtterance(text);
      const voice = pickNaturalVoice(overrideVoice);
      if (voice) utter.voice = voice;
      utter.rate = 1.0;
      utter.pitch = 1.0;
      utter.volume = 1.0;

      let keepAlive = null;
      const stopKeepAlive = () => { if (keepAlive) { clearInterval(keepAlive); keepAlive = null; } };
      const finish = () => { stopKeepAlive(); stopVoiceVisualizer(); setScenePulse(0); resolve(); };

      utter.onstart = () => {
        speechInitialized = true;
        startVoiceVisualizer();
        setScenePulse(0.85);
        stopKeepAlive();
        keepAlive = setInterval(() => {
          if (!synth.speaking) return stopKeepAlive();
          synth.pause();
          synth.resume();
        }, 10000);
      };
      utter.onend = finish;
      utter.onerror = (e) => {
        if (e && e.error === 'not-allowed') {
          speechInitialized = false;
          showSpeechBlockedHint();
        }
        finish();
      };

      synth.speak(utter);
    }, 90);
  });
}

// Resolves when the line has finished playing
async function speak(text, options = {}) {
  const clean = normalizeForSpeech(text);
  if (!speechEnabled || !clean) return;
  cancelSpeech();

  const chosenVoice = options?.voice || localStorage.getItem('thoth_autopilot_speaker') || ttsVoice;
  const isNeuralVoice = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede'].includes(chosenVoice);

  const neuralUsable = isNeuralVoice && neuralTtsReady && Date.now() >= neuralRetryAt;

  if (neuralUsable) {
    try {
      await speakNeural(clean, chosenVoice);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (!neuralFallbackWarned) {
        neuralFallbackWarned = true;
        showToast(neuralOutageNote || 'Neural voice unavailable — using browser voice.', 'error');
      }
    }
  }
  await speakBrowser(clean, chosenVoice);
}

// Surfaces the browser's autoplay block once, so a silent device is
// explained rather than just mysteriously quiet.
let speechHintShown = false;
function showSpeechBlockedHint() {
  if (speechHintShown) return;
  speechHintShown = true;
  showToast('Tap anywhere on this device once so Fahd can speak here — announcements stay silent until you do.', 'error');
}

// Browsers refuse to start audio for a server-pushed event on a page the
// user has never touched, which is why announcements played on the PC but
// not on a phone that was merely left open. Say so on arrival rather than
// after the first missed announcement — by then the greeting is gone.
function checkAudioArmed() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  if (!alertCtx) {
    try { alertCtx = new Ctx(); } catch { return; }
  }
  if (alertCtx.state !== 'running') showSpeechBlockedHint();
}

// A moment after load, once the page has had its chance to be tapped.
setTimeout(checkAudioArmed, 2500);
// Coming back to a backgrounded tab can leave the context suspended again.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(checkAudioArmed, 800);
});

async function loadAiStatus() {
  if (!aiStatus) return;
  try {
    const data = await api('/api/ai/status');
    aiStatus.innerText = data.available ? `FREE AI READY · ${data.model}` : `AI SETUP NEEDED · ${data.model}`;
    aiStatus.className = `ai-status ${data.available ? 'ready' : 'warning'}`;
  } catch {
    aiStatus.innerText = 'AI STATUS UNAVAILABLE';
    aiStatus.className = 'ai-status warning';
  }
}

async function refreshFirebaseStatus() {
  if (!firebaseStatus) return;
  try {
    const data = await api('/api/firebase/status');
    if (data.connected) {
      const temperature = data.temperature == null ? 'no temperature data' : `${data.temperature}°C`;
      firebaseStatus.innerText = `Sensor: ${temperature}`;
      firebaseStatus.className = 'firebase-status ready';
    } else {
      firebaseStatus.innerText = 'Firebase: authorization needed';
      firebaseStatus.className = 'firebase-status warning';
    }
  } catch {
    firebaseStatus.innerText = 'Firebase: unavailable';
    firebaseStatus.className = 'firebase-status warning';
  }
}

function appendMessage(sender, text) {
  if (!chatMessages) return;
  const div = document.createElement('div');
  div.className = `msg ${sender}`;
  div.innerText = text;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Single path for every way a message reaches the assistant — typed, dictated
// or spoken hands-free. Returns the reply so callers that need to wait for the
// spoken answer (the conversation loop) can sequence around it.
async function sendChat(text, { speakReply = true, voiceMode = false } = {}) {
  appendMessage('user', text);
  if (typingIndicator) typingIndicator.hidden = false;

  let reply;
  try {
    const data = await api('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, clientId: CLIENT_ID, voice: voiceMode }),
    });
    reply = data.reply || 'No response received.';
    appendMessage('bot', reply);
    if (aiStatus && data.model) {
      aiStatus.innerText = String(data.model).toUpperCase();
      aiStatus.className = `ai-status ${data.model === 'setup-needed' ? 'warning' : 'ready'}`;
    }
  } catch (err) {
    reply = `Error: ${err.message}`;
    appendMessage('bot', reply);
  } finally {
    if (typingIndicator) typingIndicator.hidden = true;
  }

  if (speakReply) await speak(reply);
  return reply;
}

chatForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  chatInput.value = '';
  await sendChat(text);
});

$('chat-clear')?.addEventListener('click', () => {
  if (chatMessages) chatMessages.innerHTML = '';
  cancelSpeech();
});

// ---------- speech recognition: dictation + hands-free conversation ----------
//
// One recognizer serves two modes:
//   'dictate' — the mic button fills the text box and stops.
//   'convo'   — hands-free. Listen → send → speak the reply → listen again.
//
// The loop deliberately never listens while speaking, otherwise the mic hears
// the assistant's own voice through the speakers and answers itself.
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const convoToggle = $('convo-toggle');
const convoStatus = $('convo-status');

// Short spoken commands that end the loop without a round trip to the model.
const CONVO_STOP_PHRASES = /^(stop|stop listening|exit|quit|cancel|that's all|thats all|goodbye|bye|never mind|nevermind)[.!]?$/i;

let recognition = null;
let recogMode = 'idle';
let convoMode = false;
let convoBusy = false;      // a turn is being processed / spoken
let restartTimer = null;

function setConvoStatus(state, text) {
  if (!convoStatus) return;
  convoStatus.hidden = !convoMode;
  convoStatus.className = `convo-status ${state || ''}`;
  convoStatus.innerText = text || '';
}

function updateVoiceButtons() {
  if (convoToggle) {
    convoToggle.classList.toggle('active', convoMode);
    convoToggle.title = convoMode
      ? 'Hands-free conversation ON — click to stop'
      : 'Hands-free conversation — talk and Fahd talks back';
  }
  if (voiceToggle) {
    const listening = recogMode === 'dictate';
    voiceToggle.classList.toggle('listening', listening);
    voiceToggle.title = listening ? 'Listening… click to stop' : 'Dictate into the message box';
    voiceToggle.disabled = convoMode; // the loop owns the mic while it runs
  }
}

// start() throws if the recognizer is already running, and Chrome needs a
// beat after onend before it will accept a restart. In the hands-free loop a
// swallowed throw would silently kill the conversation, so retry — but give
// up rather than spin forever if the engine is genuinely wedged.
let startFailures = 0;

function startRecognition(mode) {
  if (!recognition || recogMode !== 'idle') return;
  recogMode = mode;
  try {
    recognition.start();
    startFailures = 0;
  } catch {
    recogMode = 'idle';
    if (mode === 'convo' && convoMode) {
      startFailures += 1;
      if (startFailures > 5) {
        stopConversation();
        showToast('Could not reopen the microphone — conversation stopped.', 'error');
      } else {
        scheduleConvoListen(400);
      }
    }
  }
  updateVoiceButtons();
}

function scheduleConvoListen(delay = 250) {
  clearTimeout(restartTimer);
  restartTimer = setTimeout(() => {
    if (convoMode && !convoBusy && recogMode === 'idle') {
      setConvoStatus('listening', 'Listening…');
      startRecognition('convo');
    }
  }, delay);
}

async function runConvoTurn(text) {
  convoBusy = true;
  try {
    if (CONVO_STOP_PHRASES.test(text)) {
      stopConversation();
      await speak('Standing by, Ahmed.');
      return;
    }
    setConvoStatus('thinking', `“${text}”`);
    const reply = await sendChat(text, { speakReply: false, voiceMode: true });
    setConvoStatus('speaking', 'Speaking…');
    await speak(reply);
  } finally {
    convoBusy = false;
  }
  if (convoMode) scheduleConvoListen(150);
}

function startConversation() {
  if (!recognition) return;
  convoMode = true;
  initAlertAudio();
  initSpeechAudio();
  updateVoiceButtons();
  setConvoStatus('listening', 'Listening…');
  if (recogMode !== 'idle') recognition.abort();
  scheduleConvoListen(100);
}

function stopConversation({ silent = false } = {}) {
  convoMode = false;
  convoBusy = false;
  clearTimeout(restartTimer);
  if (recognition && recogMode === 'convo') recognition.abort();
  recogMode = 'idle';
  if (!silent) cancelSpeech();
  setConvoStatus('', '');
  if (convoStatus) convoStatus.hidden = true;
  updateVoiceButtons();
}

if (SpeechRecognition && chatInput) {
  recognition = new SpeechRecognition();
  recognition.lang = navigator.language || 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;

  let baseText = '';
  let heardFinal = '';

  recognition.onstart = () => {
    heardFinal = '';
    if (recogMode === 'dictate') baseText = chatInput.value.trim();
    updateVoiceButtons();
  };

  recognition.onresult = (event) => {
    let finalText = '';
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) finalText += result[0].transcript;
      else interim += result[0].transcript;
    }

    if (recogMode === 'convo') {
      const preview = `${finalText}${interim}`.trim();
      if (preview) setConvoStatus('listening', `“${preview}”`);
      if (finalText.trim()) {
        heardFinal = finalText.trim();
        recognition.stop(); // the turn is complete; onend dispatches it
      }
      return;
    }
    const transcript = `${finalText}${interim}`;
    chatInput.value = `${baseText}${baseText && transcript ? ' ' : ''}${transcript}`.trim();
  };

  recognition.onend = () => {
    const wasConvo = recogMode === 'convo';
    recogMode = 'idle';
    updateVoiceButtons();

    if (!wasConvo) {
      chatInput.focus();
      return;
    }
    if (!convoMode) return;
    if (heardFinal) runConvoTurn(heardFinal);
    // Silence just ends the recognition session; reopen the mic and wait.
    else scheduleConvoListen(300);
  };

  recognition.onerror = (event) => {
    const wasConvo = recogMode === 'convo';
    recogMode = 'idle';
    updateVoiceButtons();

    // 'no-speech' and 'aborted' are normal punctuation in a hands-free loop.
    if (event.error === 'no-speech' || event.error === 'aborted') {
      if (wasConvo && convoMode) scheduleConvoListen(300);
      return;
    }
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      stopConversation();
      showToast('Microphone blocked — allow mic access for this page, then try again.', 'error');
      return;
    }
    showToast(`Voice input: ${event.error}`, 'error');
    if (wasConvo && convoMode) scheduleConvoListen(800);
  };

  voiceToggle?.addEventListener('click', () => {
    if (recogMode === 'dictate') recognition.stop();
    else startRecognition('dictate');
  });

  convoToggle?.addEventListener('click', () => {
    if (convoMode) stopConversation();
    else startConversation();
  });

  // Escape is the panic button for a loop that will not stop talking.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && convoMode) stopConversation();
  });
} else {
  if (voiceToggle) {
    voiceToggle.disabled = true;
    voiceToggle.title = 'Voice input is not supported by this browser';
  }
  if (convoToggle) {
    convoToggle.disabled = true;
    convoToggle.title = 'Hands-free conversation needs Chrome or Edge';
  }
}
updateVoiceButtons();

// ============================================================
// GSAP — staggered card entrance on tab switch
// ============================================================
if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
}

// ============================================================
// MASONRY
// `.grid` is `auto-fit, minmax(340px, 1fr)` with `align-items: start`, so the
// tallest panel in a row sets that row's height and shorter neighbours leave a
// hole. CSS columns would pack correctly but reflow content into column order
// and break the 11 `.span-2` panels, so instead each panel is measured and
// given an explicit row span against the 8px track theme.css defines.
//
// Measurement is read-then-write: every scrollHeight is collected before any
// style is set, because interleaving them forces a layout per panel.
// ============================================================
const MASONRY_ROW = 8;   // must match grid-auto-rows in theme.css
const MASONRY_GAP = 22;  // must match .grid gap in theme.css

function layoutMasonry(root) {
  const scope = root || document;
  const grids = scope.querySelectorAll ? scope.querySelectorAll('.grid') : [];

  for (const grid of grids) {
    // offsetParent is null for a hidden tab; measuring it returns 0 for every
    // panel and would collapse the whole grid to slivers.
    if (!grid.offsetParent && grid !== document.body) continue;

    const panels = Array.from(grid.children).filter((el) => el.classList.contains('panel'));
    if (!panels.length) continue;

    // Read every height first — one layout pass instead of one per panel.
    // Panels are `align-items: start`, so this is always the natural height
    // regardless of the span currently set; no reset pass is needed, and
    // writing a span back cannot change it and re-trigger the observer.
    // An item spanning N rows is N*row + (N-1)*gap tall, so N = (H+gap)/(row+gap).
    const spans = panels.map((panel) => {
      const height = panel.getBoundingClientRect().height;
      return Math.max(1, Math.ceil((height + MASONRY_GAP) / (MASONRY_ROW + MASONRY_GAP)));
    });

    // Then write.
    panels.forEach((panel, i) => { panel.style.gridRowEnd = `span ${spans[i]}`; });
    grid.classList.add('masonry-ready');
  }
}

// Panels change height constantly — vault tables load, the scanner terminal
// streams lines, holdings re-render. One observer per grid re-measures on any
// of it, coalesced into a single frame so a burst of row inserts costs one pass.
let masonryFrame = 0;
function scheduleMasonry(root) {
  if (masonryFrame) cancelAnimationFrame(masonryFrame);
  masonryFrame = requestAnimationFrame(() => {
    masonryFrame = 0;
    layoutMasonry(root);
  });
}

function observeMasonry() {
  if (typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(() => scheduleMasonry());
  document.querySelectorAll('.grid > .panel').forEach((panel) => observer.observe(panel));
}

function animateTabCards(name) {
  if (!window.gsap || prefersReducedMotion) return;
  const panel = document.querySelector(`.tab-panel[data-tab-panel="${name}"]`);
  if (!panel) return;
  const cards = panel.querySelectorAll('.card');
  if (!cards.length) return;
  gsap.killTweensOf(cards);
  // Holographic "beam-in": plates scale up out of nothing rather than sliding.
  gsap.fromTo(
    cards,
    { opacity: 0, scale: 0.8, filter: 'brightness(2.4)' },
    {
      opacity: 1, scale: 1, filter: 'brightness(1)',
      duration: 0.4, stagger: 0.08, ease: 'power3.out',
      clearProps: 'transform,opacity,filter',
    }
  );
}

// ============================================================
// J.A.R.V.I.S. UI SOUND SYNTHESIS
// Short synthesized blips for clicks and tab changes. One shared, lazily
// created AudioContext — browsers require a user gesture before audio, and
// every caller here is gesture-driven.
// ============================================================
let uiAudioCtx = null;
let uiSoundEnabled = true;
try { uiSoundEnabled = localStorage.getItem('thoth_ui_sound') !== 'off'; } catch { /* storage unavailable */ }

function uiCtx() {
  if (!uiSoundEnabled) return null;
  try {
    if (!uiAudioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      uiAudioCtx = new Ctx();
    }
    if (uiAudioCtx.state === 'suspended') uiAudioCtx.resume().catch(() => {});
    return uiAudioCtx;
  } catch {
    return null;
  }
}

// freq sweep + fast decay = the clean "interface" tick of a sci-fi HUD.
function uiBlip({ from = 900, to = 1500, dur = 0.09, level = 0.055, type = 'sine' } = {}) {
  const ctx = uiCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(level, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const uiSounds = {
  tab: () => { uiBlip({ from: 620, to: 1320, dur: 0.11, level: 0.06 }); uiBlip({ from: 1240, to: 1860, dur: 0.09, level: 0.03, type: 'triangle' }); },
  click: () => uiBlip({ from: 1100, to: 1700, dur: 0.07, level: 0.05 }),
  confirm: () => { uiBlip({ from: 700, to: 1050, dur: 0.1, level: 0.05 }); setTimeout(() => uiBlip({ from: 1050, to: 1560, dur: 0.12, level: 0.045 }), 70); },
  error: () => uiBlip({ from: 420, to: 190, dur: 0.24, level: 0.07, type: 'sawtooth' }),
};

// Delegated so dynamically rendered controls (vault rows, alarm cards) are
// covered without re-binding after every render.
document.addEventListener('click', (e) => {
  if (e.target.closest('.tab-btn')) return; // handled by the tab handler itself
  if (e.target.closest('.btn, .mini-btn, .icon-btn, .launcher-btn, .preset-btn, .vault-view-btn, .alarm-type-btn')) {
    uiSounds.click();
  }
}, { passive: true });

// ============================================================
// SYSTEM NOMINAL / ALERT badge
// ============================================================
function setSystemBadge(state, text) {
  const badge = $('sys-badge');
  const label = $('sys-badge-text');
  if (!badge || !label) return;
  badge.className = `sys-badge ${state === 'nominal' ? '' : state}`.trim();
  label.textContent = text;
  const dot = badge.querySelector('.dot');
  if (dot) dot.className = `dot ${state === 'alert' ? 'dot-off' : state === 'warn' ? 'dot-warn' : 'dot-on'}`;
}

// ============================================================
// AUDIO VISUALIZER — equalizer bars on the chat panel.
//
// Two data sources: when an AnalyserNode is supplied (the Web Audio alarm
// chime) the bars render REAL FFT data. Speech synthesis is not exposed to
// Web Audio by browsers, so during TTS the bars run a synthesized waveform
// instead — motion that indicates "speaking", not measured output.
// ============================================================
const visualizerCanvas = $('voice-visualizer');
const visualizerCtx = visualizerCanvas ? visualizerCanvas.getContext('2d') : null;
let visualizerRaf = null;
let visualizerAnalyser = null;
let visualizerStartedAt = 0;

function sizeVisualizerCanvas() {
  if (!visualizerCanvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = visualizerCanvas.getBoundingClientRect();
  if (!rect.width) return;
  visualizerCanvas.width = Math.round(rect.width * dpr);
  visualizerCanvas.height = Math.round(rect.height * dpr);
}

function drawVisualizerFrame() {
  if (!visualizerCtx || !visualizerCanvas) return;
  const w = visualizerCanvas.width;
  const h = visualizerCanvas.height;
  visualizerCtx.clearRect(0, 0, w, h);

  const BARS = 48;
  const gap = Math.max(1, w / BARS * 0.28);
  const barW = (w - gap * (BARS - 1)) / BARS;
  const elapsed = (performance.now() - visualizerStartedAt) / 1000;

  let freqData = null;
  if (visualizerAnalyser) {
    freqData = new Uint8Array(visualizerAnalyser.frequencyBinCount);
    visualizerAnalyser.getByteFrequencyData(freqData);
  }

  for (let i = 0; i < BARS; i++) {
    let amp;
    if (freqData) {
      amp = freqData[Math.floor((i / BARS) * freqData.length)] / 255;
    } else {
      // Synthesized speech envelope: layered sines + a syllable-rate gate so
      // the bars rise and fall the way speech does.
      const syllable = 0.55 + 0.45 * Math.sin(elapsed * 7.5);
      amp =
        (0.42 + 0.32 * Math.sin(elapsed * 11 + i * 0.42) + 0.26 * Math.sin(elapsed * 19 - i * 0.27)) *
        syllable *
        (0.55 + 0.45 * Math.sin((i / BARS) * Math.PI));
      amp = Math.max(0.04, Math.min(1, Math.abs(amp)));
    }

    const barH = Math.max(2, amp * h * 0.9);
    const x = i * (barW + gap);
    const y = (h - barH) / 2;

    const grad = visualizerCtx.createLinearGradient(0, y, 0, y + barH);
    grad.addColorStop(0, 'rgba(0, 242, 254, 0.95)');
    grad.addColorStop(1, 'rgba(121, 40, 202, 0.75)');
    visualizerCtx.fillStyle = grad;
    visualizerCtx.shadowColor = 'rgba(0, 242, 254, 0.55)';
    visualizerCtx.shadowBlur = 8;
    visualizerCtx.fillRect(x, y, barW, barH);
  }
  visualizerCtx.shadowBlur = 0;

  visualizerRaf = requestAnimationFrame(drawVisualizerFrame);
}

function startVoiceVisualizer(analyser) {
  if (!visualizerCanvas || !visualizerCtx) return;
  visualizerAnalyser = analyser || null;
  visualizerStartedAt = performance.now();
  visualizerCanvas.classList.add('active');
  sizeVisualizerCanvas();
  if (visualizerRaf) cancelAnimationFrame(visualizerRaf);
  drawVisualizerFrame();
}

function stopVoiceVisualizer() {
  if (visualizerRaf) cancelAnimationFrame(visualizerRaf);
  visualizerRaf = null;
  visualizerAnalyser = null;
  if (visualizerCanvas) visualizerCanvas.classList.remove('active');
  if (visualizerCtx && visualizerCanvas) visualizerCtx.clearRect(0, 0, visualizerCanvas.width, visualizerCanvas.height);
}

// ============================================================
// THREE.JS — particle constellation background
//
// Topology (which nodes are linked) is computed ONCE at init; per frame we
// only move particles and copy their positions into the line buffer. That
// keeps it O(n) per frame instead of the O(n^2) a live proximity graph
// would cost at this particle count.
// ============================================================
const scene3D = {
  enabled: false,
  pulse: 0,
  pulseTarget: 0,
};

function setScenePulse(value) {
  scene3D.pulseTarget = Math.max(0, Math.min(1, Number(value) || 0));
}

function initBackground3D() {
  const canvas = $('bg-canvas');
  if (!canvas || typeof THREE === 'undefined' || prefersReducedMotion) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return; // No WebGL — the CSS gradient + HUD chrome still stand alone.
  }

  const isSmall = window.matchMedia('(max-width: 760px)').matches;
  const COUNT = isSmall ? 900 : 2400;
  const SPREAD = 300;
  const HALF = SPREAD / 2;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x04070f, 0.0035);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 1200);
  camera.position.set(0, 0, 210);

  const CYAN = new THREE.Color(0x00f2fe);
  const AMBER = new THREE.Color(0xffb703);

  // ================= ARC REACTOR =================
  // Concentric tori on differing axes and speeds. Each entry carries its own
  // rotation rates so the assembly never settles into a single visual period.
  const reactor = new THREE.Group();
  scene.add(reactor);

  const ringSpecs = [
    { r: 26, tube: 0.5, color: CYAN, rx: 0.0000, ry: 0.0042, rz: 0.0011, tilt: [0, 0, 0], op: 0.85 },
    { r: 38, tube: 0.4, color: AMBER, rx: 0.0026, ry: -0.0030, rz: 0.0000, tilt: [Math.PI / 2.6, 0, 0], op: 0.60 },
    { r: 50, tube: 0.35, color: CYAN, rx: -0.0018, ry: 0.0022, rz: 0.0014, tilt: [0, Math.PI / 3.2, 0], op: 0.45 },
    { r: 64, tube: 0.3, color: CYAN, rx: 0.0012, ry: -0.0016, rz: -0.0009, tilt: [Math.PI / 4, Math.PI / 5, 0], op: 0.32 },
    { r: 82, tube: 0.25, color: AMBER, rx: -0.0008, ry: 0.0010, rz: 0.0006, tilt: [Math.PI / 2, 0, Math.PI / 6], op: 0.22 },
  ];

  const rings = ringSpecs.map((spec) => {
    const geo = new THREE.TorusGeometry(spec.r, spec.tube, 8, 128);
    const mat = new THREE.MeshBasicMaterial({
      color: spec.color,
      transparent: true,
      opacity: spec.op,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.set(spec.tilt[0], spec.tilt[1], spec.tilt[2]);
    reactor.add(mesh);
    return { mesh, mat, spec, baseOpacity: spec.op };
  });

  // Segmented outer arc plates — the "housing" of the reactor.
  const plates = [];
  for (let i = 0; i < 10; i++) {
    const a0 = (i / 10) * Math.PI * 2;
    const geo = new THREE.RingGeometry(96, 101, 24, 1, a0, Math.PI / 9);
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 ? AMBER : CYAN,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    reactor.add(mesh);
    plates.push({ mesh, mat, base: 0.3, phase: i * 0.63 });
  }

  // Central wireframe core.
  const coreGeo = new THREE.IcosahedronGeometry(15, 2);
  const coreMat = new THREE.MeshBasicMaterial({
    color: CYAN,
    wireframe: true,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  reactor.add(core);

  // Inner solid glow that swells with the audio pulse.
  const glowMat = new THREE.MeshBasicMaterial({
    color: CYAN, transparent: true, opacity: 0.16,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 24), glowMat);
  reactor.add(glow);

  // ================= PARTICLE FIELD =================
  const positions = new Float32Array(COUNT * 3);
  const velocities = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3;
    positions[i3] = (Math.random() - 0.5) * SPREAD * 1.6;
    positions[i3 + 1] = (Math.random() - 0.5) * SPREAD;
    positions[i3 + 2] = (Math.random() - 0.5) * SPREAD;
    velocities[i3] = (Math.random() - 0.5) * 0.05;
    velocities[i3 + 1] = (Math.random() - 0.5) * 0.05;
    velocities[i3 + 2] = (Math.random() - 0.5) * 0.05;
    // Mostly cyan with an amber minority, matching the HUD palette.
    tmp.copy(Math.random() < 0.22 ? AMBER : CYAN);
    colors[i3] = tmp.r; colors[i3 + 1] = tmp.g; colors[i3 + 2] = tmp.b;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const pMat = new THREE.PointsMaterial({
    size: 1.35,
    vertexColors: true,
    transparent: true,
    opacity: 0.8,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(pGeo, pMat);
  scene.add(points);

  // ================= HUD COORDINATE GRID =================
  const gridGroup = new THREE.Group();
  const gridMat = new THREE.LineBasicMaterial({
    color: CYAN, transparent: true, opacity: 0.06,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const gridA = new THREE.GridHelper(700, 34);
  gridA.material = gridMat;
  gridA.position.y = -130;
  const gridB = new THREE.GridHelper(700, 34);
  gridB.material = gridMat;
  gridB.position.y = 130;
  gridGroup.add(gridA, gridB);
  scene.add(gridGroup);

  // ================= POINTER PARALLAX =================
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (cx, cy) => {
    pointer.tx = (cx / window.innerWidth) * 2 - 1;
    pointer.ty = -((cy / window.innerHeight) * 2 - 1);
  };
  window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY), { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', onResize, { passive: true });

  let paused = false;
  document.addEventListener('visibilitychange', () => { paused = document.hidden; });

  const posAttr = pGeo.getAttribute('position');
  let t = 0;

  function render() {
    requestAnimationFrame(render);
    if (paused) return;
    t += 0.016;

    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;

    scene3D.pulse += (scene3D.pulseTarget - scene3D.pulse) * 0.08;
    const pulse = scene3D.pulse;

    // Rings: differential multi-axis rotation, brightening with the pulse.
    for (const r of rings) {
      r.mesh.rotation.x += r.spec.rx;
      r.mesh.rotation.y += r.spec.ry;
      r.mesh.rotation.z += r.spec.rz;
      r.mat.opacity = r.baseOpacity * (1 + pulse * 1.1);
    }

    // Housing plates chase each other and flare on pulse.
    for (const p of plates) {
      p.mat.opacity = p.base * (0.55 + 0.45 * Math.sin(t * 2 + p.phase)) * (1 + pulse * 1.6);
    }
    reactor.rotation.z += 0.0007;

    // Core: steady spin, swelling with voice/alarm activity.
    core.rotation.y += 0.004;
    core.rotation.x += 0.0016;
    const coreScale = 1 + pulse * 0.55 + Math.sin(t * 1.6) * 0.03;
    core.scale.setScalar(coreScale);
    coreMat.opacity = 0.55 + pulse * 0.4;
    glow.scale.setScalar(1 + pulse * 1.5 + Math.sin(t * 2.4) * 0.06);
    glowMat.opacity = 0.16 + pulse * 0.5;

    // Drifting particle field with boundary reflection.
    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      positions[i3] += velocities[i3];
      positions[i3 + 1] += velocities[i3 + 1];
      positions[i3 + 2] += velocities[i3 + 2];
      if (positions[i3] > HALF * 1.6 || positions[i3] < -HALF * 1.6) velocities[i3] *= -1;
      if (positions[i3 + 1] > HALF || positions[i3 + 1] < -HALF) velocities[i3 + 1] *= -1;
      if (positions[i3 + 2] > HALF || positions[i3 + 2] < -HALF) velocities[i3 + 2] *= -1;
    }
    posAttr.needsUpdate = true;
    pMat.size = 1.35 + pulse * 1.6;
    pMat.opacity = 0.8 + pulse * 0.2;

    // Grid drifts against the pointer for depth.
    gridGroup.rotation.y = pointer.x * 0.12;
    gridGroup.position.z = pointer.y * 16;
    gridMat.opacity = 0.06 + pulse * 0.1;

    camera.position.x += (pointer.x * 34 - camera.position.x) * 0.04;
    camera.position.y += (pointer.y * 22 - camera.position.y) * 0.04;
    camera.lookAt(scene.position);

    renderer.render(scene, camera);
  }

  onResize();
  render();
  scene3D.enabled = true;
  canvas.classList.add('ready');
  console.info(`[J.A.R.V.I.S. 3D] arc reactor online — ${rings.length} rings, ${plates.length} plates, ${COUNT} particles`);
}

// ============================================================
// FOCUS TIMER — blackout screen, wake lock, full-screen alarm
// ============================================================
const focusState = {
  endsAt: 0,
  tick: null,
  running: false,
  wakeLock: null,
  wakeMode: 'none',
  audioCtx: null,
  alarmTimer: null,
  revealTimer: null,
};

function focusInputSeconds() {
  const h = Number($('focus-hours')?.value) || 0;
  const m = Number($('focus-minutes')?.value) || 0;
  const s = Number($('focus-seconds')?.value) || 0;
  return h * 3600 + m * 60 + s;
}

function formatClock(totalSeconds) {
  const t = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function updateFocusPreview() {
  const el = $('focus-preview');
  if (el) el.textContent = formatClock(focusInputSeconds());
}

['focus-hours', 'focus-minutes', 'focus-seconds'].forEach((id) => {
  $(id)?.addEventListener('input', updateFocusPreview);
});

document.querySelectorAll('.focus-preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    const secs = Number(btn.dataset.secs);
    if ($('focus-hours')) $('focus-hours').value = Math.floor(secs / 3600);
    if ($('focus-minutes')) $('focus-minutes').value = Math.floor((secs % 3600) / 60);
    if ($('focus-seconds')) $('focus-seconds').value = secs % 60;
    updateFocusPreview();
  });
});

// ---- keeping the device awake ----
// Screen Wake Lock is the real API but requires a secure context: it works on
// localhost and over HTTPS, NOT over a plain http:// LAN address. The canvas
// MediaStream fallback covers that case best-effort by keeping a video
// playing, which most mobile browsers treat as "don't sleep".
async function acquireWakeLock() {
  if ('wakeLock' in navigator) {
    try {
      focusState.wakeLock = await navigator.wakeLock.request('screen');
      focusState.wakeMode = 'wakelock';
      focusState.wakeLock.addEventListener('release', () => { focusState.wakeMode = 'released'; });
      return 'wakelock';
    } catch { /* rejected — fall through to the video fallback */ }
  }
  const video = $('nosleep-video');
  if (video) {
    try {
      const c = document.createElement('canvas');
      c.width = 2; c.height = 2;
      const cctx = c.getContext('2d');
      // The stream must keep producing frames, so repaint on an interval.
      focusState.canvasPainter = setInterval(() => {
        cctx.fillStyle = `rgb(0,0,${Math.floor(Math.random() * 2)})`;
        cctx.fillRect(0, 0, 2, 2);
      }, 1000);
      video.srcObject = c.captureStream(1);
      await video.play();
      focusState.wakeMode = 'video';
      return 'video';
    } catch { /* fallback unavailable too */ }
  }
  focusState.wakeMode = 'none';
  return 'none';
}

function releaseWakeLock() {
  if (focusState.wakeLock) {
    focusState.wakeLock.release().catch(() => {});
    focusState.wakeLock = null;
  }
  if (focusState.canvasPainter) {
    clearInterval(focusState.canvasPainter);
    focusState.canvasPainter = null;
  }
  const video = $('nosleep-video');
  if (video && video.srcObject) {
    video.pause();
    video.srcObject.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  }
  focusState.wakeMode = 'none';
}

// The OS drops a screen wake lock whenever the tab is backgrounded, so
// re-acquire it as soon as we become visible again mid-session.
document.addEventListener('visibilitychange', async () => {
  if (!document.hidden && focusState.running && focusState.wakeMode !== 'video' && 'wakeLock' in navigator) {
    try {
      focusState.wakeLock = await navigator.wakeLock.request('screen');
      focusState.wakeMode = 'wakelock';
    } catch { /* still unavailable */ }
  }
});

// ---- the big alarm: a bell cascade, not a buzzer ----

// Algorithmic reverb tail. Decaying filtered noise convolved with the bells
// is what makes the alarm sound large/roomy rather than thin and electronic.
function makeImpulseResponse(ctx, seconds, decay) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return impulse;
}

// One struck-bell voice: a fundamental plus inharmonic partials, each with a
// fast attack and long exponential decay. Sine partials keep it warm where a
// sawtooth would be piercing.
function bellVoice(ctx, dest, freq, at, dur, level) {
  const PARTIALS = [[1, 1], [2.01, 0.42], [2.99, 0.2], [4.72, 0.1], [6.1, 0.05]];
  for (const [mult, amp] of PARTIALS) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq * mult;
    const peak = Math.max(0.0002, level * amp);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }
}

// One full alarm phrase: an ascending A-major pentatonic bell arpeggio with a
// low body note underneath and a soft echo answering it.
const ALARM_LOOP_SECONDS = 3.0;

function scheduleAlarmCycle(ctx, dest, t) {
  const A2 = 110.0, A4 = 440.0, CS5 = 554.37, E5 = 659.25, A5 = 880.0, CS6 = 1108.73;
  bellVoice(ctx, dest, A2, t, 2.6, 0.22);          // low body — the "large" part
  bellVoice(ctx, dest, A4, t, 1.9, 0.30);
  bellVoice(ctx, dest, CS5, t + 0.14, 1.8, 0.28);
  bellVoice(ctx, dest, E5, t + 0.28, 1.7, 0.26);
  bellVoice(ctx, dest, A5, t + 0.42, 1.9, 0.30);
  bellVoice(ctx, dest, CS6, t + 0.60, 1.5, 0.20);  // sparkle on top
  bellVoice(ctx, dest, A5, t + 1.25, 1.4, 0.18);   // echo answer
}

function buildAlarmChain(ctx, destination) {
  const master = ctx.createGain();
  master.gain.value = 1;

  const convolver = ctx.createConvolver();
  convolver.buffer = makeImpulseResponse(ctx, 2.4, 2.4);
  const wet = ctx.createGain(); wet.gain.value = 0.45;
  const dry = ctx.createGain(); dry.gain.value = 0.8;

  // Overlapping bell partials sum to ~1.4 peak, which would clip into harsh
  // distortion; the limiter holds it clean, makeup gain restores loudness.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  const makeup = ctx.createGain(); makeup.gain.value = 2.0;

  master.connect(dry);
  dry.connect(limiter);
  master.connect(convolver);
  convolver.connect(wet);
  wet.connect(limiter);
  limiter.connect(makeup);
  makeup.connect(destination);
  return master;
}

// Renders one phrase to a buffer so it can be looped on the AUDIO thread.
// setInterval-based scheduling gets throttled in background tabs, which would
// make the alarm stutter or stop — a looping buffer source never does.
async function renderAlarmLoop(sampleRate) {
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineCtx) return null;
  const frames = Math.ceil(sampleRate * ALARM_LOOP_SECONDS);
  const off = new OfflineCtx(2, frames, sampleRate);
  const master = buildAlarmChain(off, off.destination);
  scheduleAlarmCycle(off, master, 0);
  const buf = await off.startRendering();

  // Taper both ends so the loop seam is inaudible instead of clicking.
  const fade = Math.floor(sampleRate * 0.04);
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < fade; i++) {
      const g = i / fade;
      d[i] *= g;
      d[d.length - 1 - i] *= g;
    }
  }
  return buf;
}

function startBigAlarmSound() {
  // A device that received this alarm from ANOTHER device never started a
  // timer, so it has no focus context — fall back to the shared warm one,
  // otherwise the relayed alarm would show silently.
  const ctx = focusState.audioCtx || alertCtx;
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 128;
  const out = ctx.createGain();
  out.gain.value = 1;
  out.connect(analyser);
  analyser.connect(ctx.destination);
  focusState.alarmMaster = out;

  if (focusState.alarmBuffer) {
    const src = ctx.createBufferSource();
    src.buffer = focusState.alarmBuffer;
    src.loop = true;
    src.connect(out);
    src.start();
    focusState.alarmSource = src;
  } else {
    // Pre-render didn't finish (or isn't supported) — schedule live instead.
    const master = buildAlarmChain(ctx, out);
    const cycle = () => scheduleAlarmCycle(ctx, master, ctx.currentTime + 0.02);
    cycle();
    focusState.alarmTimer = setInterval(cycle, ALARM_LOOP_SECONDS * 1000);
  }

  // Browsers can suspend an AudioContext when the tab is backgrounded; this
  // keeps bringing it back so the alarm genuinely never goes quiet.
  focusState.alarmWatchdog = setInterval(() => {
    const c = focusState.audioCtx || alertCtx;
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }, 1000);

  startVoiceVisualizer(analyser);
  setScenePulse(1);
}

function stopBigAlarmSound() {
  if (focusState.alarmTimer) clearInterval(focusState.alarmTimer);
  focusState.alarmTimer = null;
  if (focusState.alarmWatchdog) clearInterval(focusState.alarmWatchdog);
  focusState.alarmWatchdog = null;

  if (focusState.alarmSource) {
    try { focusState.alarmSource.stop(); } catch { /* already stopped */ }
    focusState.alarmSource = null;
  }

  const master = focusState.alarmMaster;
  if (master) {
    // Short ramp instead of an abrupt cut, which would click audibly.
    try {
      const ctx = focusState.audioCtx || alertCtx;
      const now = ctx ? ctx.currentTime : 0;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    } catch { /* context already closed */ }
    focusState.alarmMaster = null;
  }
  stopVoiceVisualizer();
  setScenePulse(0);
}

function showBigAlarm(title, sub) {
  const screen = $('alarm-screen');
  if ($('alarm-screen-title')) $('alarm-screen-title').textContent = title;
  if ($('alarm-screen-sub')) $('alarm-screen-sub').textContent = sub;
  if (screen) screen.hidden = false;
  startBigAlarmSound();
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('THOTH_AI', { body: `${title} — ${sub}` });
  }
  if (navigator.vibrate) navigator.vibrate([600, 200, 600, 200, 600]);
}

// `relay` is false when this dismissal CAME from another device — without
// that guard the two devices would bounce dismiss messages off each other.
function dismissBigAlarm(relay = true) {
  const screen = $('alarm-screen');
  if (!screen || screen.hidden) return;
  screen.hidden = true;

  if (relay) {
    fetch('/api/alarm/dismiss', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: CLIENT_ID }),
    }).catch(() => { /* offline — local dismiss still applied */ });
  }
  stopBigAlarmSound();
  releaseWakeLock();
  if (navigator.vibrate) navigator.vibrate(0);

  // Closed after the fade-out ramp finishes; closing immediately would cut it.
  const ctx = focusState.audioCtx;
  focusState.audioCtx = null;
  if (ctx) setTimeout(() => ctx.close().catch(() => {}), 200);

  const status = $('focus-status');
  if (status) { status.textContent = 'Session complete.'; status.className = 'focus-status ok'; }
}

$('alarm-dismiss')?.addEventListener('click', () => dismissBigAlarm(true));

// Test alarm sound button on the Focus tab
$('btn-test-alarm-chime')?.addEventListener('click', () => {
  showBigAlarm('ACOUSTIC TEST', 'Harmonic bell chime operational');
});

window.showBigAlarm = showBigAlarm;
window.dismissBigAlarm = dismissBigAlarm;

// Escape is the reflex key for "make it stop".
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('alarm-screen')?.hidden) dismissBigAlarm();
});

// ---- blackout session ----
function revealBlackout() {
  const el = $('blackout');
  if (!el || el.hidden) return;
  el.classList.add('revealed');
  clearTimeout(focusState.revealTimer);
  focusState.revealTimer = setTimeout(() => el.classList.remove('revealed'), 2600);
}

['mousemove', 'touchstart', 'keydown'].forEach((evt) => {
  window.addEventListener(evt, revealBlackout, { passive: true });
});

function endFocusSession({ completed }) {
  focusState.running = false;
  if (focusState.tick) clearInterval(focusState.tick);
  focusState.tick = null;
  const el = $('blackout');
  if (el) { el.hidden = true; el.classList.remove('revealed'); }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});

  if (completed) {
    // Wake lock is held until the alarm is dismissed so the screen stays lit.
    showBigAlarm("TIME'S UP", 'Focus session complete');
    // Relay to the other devices so the alarm reaches you wherever you are.
    fetch('/api/alarm/broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: "TIME'S UP", sub: 'Focus session complete', clientId: CLIENT_ID }),
    }).catch(() => { /* offline — the local alarm still fired */ });
  } else {
    releaseWakeLock();
    if (focusState.audioCtx) {
      focusState.audioCtx.close().catch(() => {});
      focusState.audioCtx = null;
    }
  }
}

$('blackout-cancel')?.addEventListener('click', (e) => {
  e.stopPropagation();
  endFocusSession({ completed: false });
  showToast('Focus session cancelled.', 'success');
});

$('focus-start')?.addEventListener('click', async () => {
  const seconds = focusInputSeconds();
  if (seconds <= 0) { showToast('Set a duration greater than 0.', 'error'); return; }

  // Created here, inside the click handler, because browsers only allow a
  // new AudioContext to start from a user gesture — build it later and the
  // alarm would be silently blocked when it finally fires.
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      focusState.audioCtx = new Ctx();
      if (focusState.audioCtx.state === 'suspended') await focusState.audioCtx.resume();
      // Render the loop now, while the timer runs — not at alarm time, so the
      // alarm starts instantly. Not awaited: startBigAlarmSound falls back to
      // live scheduling if this hasn't landed yet.
      focusState.alarmBuffer = null;
      renderAlarmLoop(focusState.audioCtx.sampleRate)
        .then((buf) => { focusState.alarmBuffer = buf; })
        .catch(() => { focusState.alarmBuffer = null; });
    }
  } catch { /* no Web Audio — visual alarm still fires */ }

  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }

  let mode = 'none';
  if ($('focus-keep-awake')?.checked) mode = await acquireWakeLock();

  // Fullscreen makes the blackout genuinely cover the device UI. Best-effort.
  try { await document.documentElement.requestFullscreen(); } catch { /* denied */ }

  focusState.endsAt = Date.now() + seconds * 1000;
  focusState.running = true;

  const el = $('blackout');
  const timeEl = $('blackout-time');
  const awakeEl = $('blackout-awake');
  if (awakeEl) {
    awakeEl.textContent =
      mode === 'wakelock' ? 'screen wake lock active'
        : mode === 'video' ? 'keep-awake fallback active'
          : 'keep-awake unavailable on this browser';
  }
  if (el) { el.hidden = false; el.classList.add('revealed'); }
  clearTimeout(focusState.revealTimer);
  focusState.revealTimer = setTimeout(() => el && el.classList.remove('revealed'), 2600);

  function tick() {
    const remaining = (focusState.endsAt - Date.now()) / 1000;
    if (timeEl) timeEl.textContent = formatClock(remaining);
    if (remaining <= 0) endFocusSession({ completed: true });
  }
  tick();
  focusState.tick = setInterval(tick, 250);

  const status = $('focus-status');
  if (status) {
    status.textContent = mode === 'none'
      ? 'Started — this browser blocks keep-awake (needs HTTPS or localhost).'
      : `Started — ${mode === 'wakelock' ? 'screen wake lock' : 'keep-awake fallback'} engaged.`;
    status.className = `focus-status ${mode === 'none' ? 'warn' : 'ok'}`;
  }
});

// ============================================================
// FILE EXPLORER
//
// Browses, edits and deletes through /api/files/*. The server decides what
// is off-limits; this side only confirms destructive actions and reports
// whatever the server says back.
// ============================================================
const fileState = {
  path: '',
  parent: null,
  entries: [],
  open: null,      // the file currently in the editor modal
  loading: false,
};

function formatFileSize(bytes) {
  if (bytes == null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// Font Awesome glyph per extension — purely cosmetic, so anything unknown
// falls back to a generic file icon.
function fileIconFor(entry) {
  if (entry.isDirectory) return 'fa-folder';
  const byExt = {
    js: 'fa-file-code', mjs: 'fa-file-code', ts: 'fa-file-code', json: 'fa-file-code',
    html: 'fa-file-code', css: 'fa-file-code', py: 'fa-file-code', ps1: 'fa-file-code',
    md: 'fa-file-lines', txt: 'fa-file-lines', log: 'fa-file-lines',
    png: 'fa-file-image', jpg: 'fa-file-image', jpeg: 'fa-file-image', gif: 'fa-file-image',
    svg: 'fa-file-image', ico: 'fa-file-image', webp: 'fa-file-image',
    pdf: 'fa-file-pdf', zip: 'fa-file-zipper', rar: 'fa-file-zipper', '7z': 'fa-file-zipper',
    mp3: 'fa-file-audio', wav: 'fa-file-audio', mp4: 'fa-file-video', mkv: 'fa-file-video',
    xlsx: 'fa-file-excel', csv: 'fa-file-csv', docx: 'fa-file-word', exe: 'fa-gear',
  };
  return byExt[entry.ext] || 'fa-file';
}

function setFileStatus(text, type = '') {
  const el = $('files-status');
  if (el) {
    el.textContent = text || '';
    el.className = `files-status ${type}`;
  }
}

function renderFileEntries() {
  const tbody = $('files-tbody');
  const badge = $('files-count-badge');
  if (!tbody) return;

  if (badge) {
    const dirs = fileState.entries.filter((e) => e.isDirectory).length;
    badge.textContent = `${dirs} folders · ${fileState.entries.length - dirs} files`;
  }

  if (!fileState.entries.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-hint">This folder is empty.</td></tr>';
    return;
  }

  tbody.innerHTML = fileState.entries.map((e) => `
    <tr class="${e.isDirectory ? 'is-dir' : 'is-file'}${e.sensitive ? ' is-sensitive' : ''}">
      <td>
        <button type="button" class="file-name-btn" data-path="${escapeHtml(e.path)}" data-dir="${e.isDirectory ? '1' : '0'}">
          <i class="fa-solid ${fileIconFor(e)}"></i><span>${escapeHtml(e.name)}</span>
        </button>
      </td>
      <td class="file-size">${e.isDirectory ? '—' : escapeHtml(formatFileSize(e.size))}</td>
      <td class="file-modified">${e.modified ? escapeHtml(new Date(e.modified).toLocaleString()) : '—'}</td>
      <td>
        <button type="button" class="row-kill-btn file-del" data-path="${escapeHtml(e.path)}" data-name="${escapeHtml(e.name)}" data-dir="${e.isDirectory ? '1' : '0'}"
                title="Delete ${e.isDirectory ? 'folder' : 'file'}" aria-label="Delete ${escapeHtml(e.name)}">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>
    </tr>`).join('');
}

async function browseTo(targetPath, { quiet = false } = {}) {
  if (fileState.loading) return;
  fileState.loading = true;
  if (!quiet) setFileStatus('Loading…');
  try {
    const data = await api('/api/files/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: targetPath }),
    });
    fileState.path = data.path;
    fileState.parent = data.parent;
    fileState.entries = data.entries || [];
    if ($('files-path')) $('files-path').value = data.path;
    const upBtn = $('files-up');
    if (upBtn) upBtn.disabled = !data.parent;
    renderFileEntries();
    setFileStatus(data.path);
    try { localStorage.setItem('thoth_files_path', data.path); } catch { /* storage unavailable */ }
  } catch (err) {
    setFileStatus(err.message, 'warn');
    const tbody = $('files-tbody');
    if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="empty-hint">${escapeHtml(err.message)}</td></tr>`;
  } finally {
    fileState.loading = false;
  }
}

async function loadFileShortcuts() {
  const bar = $('files-shortcuts');
  if (!bar) return;
  try {
    const data = await api('/api/files/roots');
    const all = [...(data.shortcuts || []), ...(data.drives || [])];
    bar.innerHTML = all.map((s) => `
      <button type="button" class="file-shortcut" data-path="${escapeHtml(s.path)}">
        <i class="fa-solid fa-hard-drive"></i>${escapeHtml(s.label)}
      </button>`).join('');
    if (!fileState.path) {
      let saved = null;
      try { saved = localStorage.getItem('thoth_files_path'); } catch { /* storage unavailable */ }
      await browseTo(saved || data.defaultPath);
    }
  } catch (err) {
    bar.innerHTML = `<span class="empty-hint">${escapeHtml(err.message)}</span>`;
  }
}

// ---------- file viewer / editor modal ----------
function closeFileModal() {
  const modal = $('file-modal');
  if (modal) modal.hidden = true;
  fileState.open = null;
}

async function openFileInEditor(filePath) {
  const modal = $('file-modal');
  if (!modal) return;
  const textarea = $('file-modal-content');
  const hint = $('file-modal-hint');

  $('file-modal-title').textContent = filePath.split(/[\\/]/).pop();
  $('file-modal-path').textContent = filePath;
  $('file-modal-meta').textContent = 'loading…';
  if (textarea) { textarea.value = ''; textarea.disabled = true; }
  if (hint) hint.textContent = '';
  modal.hidden = false;

  try {
    const data = await api('/api/files/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: filePath }),
    });
    fileState.open = data;
    $('file-modal-meta').textContent = `${formatFileSize(data.size)}${data.truncated ? ' · truncated' : ''}`;
    if (textarea) {
      textarea.value = data.content || '';
      // A binary file is shown read-only: saving the decoded text back would
      // destroy it.
      textarea.disabled = Boolean(data.binary);
    }
    if (hint) {
      hint.textContent = data.binary
        ? 'Binary file — read-only.'
        : data.truncated ? 'Only the first 2 MB is shown; saving would truncate the file.' : '';
      hint.className = `file-modal-hint ${data.binary || data.truncated ? 'warn' : ''}`;
    }
    const saveBtn = $('file-modal-save');
    // Saving a truncated view would silently drop the rest of the file.
    if (saveBtn) saveBtn.disabled = Boolean(data.binary || data.truncated);
  } catch (err) {
    $('file-modal-meta').textContent = 'error';
    if (hint) { hint.textContent = err.message; hint.className = 'file-modal-hint warn'; }
  }
}

async function saveOpenFile() {
  if (!fileState.open) return;
  const textarea = $('file-modal-content');
  const target = fileState.open.path;
  try {
    await api('/api/files/write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: target, content: textarea ? textarea.value : '' }),
    });
    showToast(`Saved ${target.split(/[\\/]/).pop()}`);
    closeFileModal();
    browseTo(fileState.path, { quiet: true });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteFsEntry(targetPath, name, isDir) {
  const kind = isDir ? 'folder and everything inside it' : 'file';
  if (!confirm(`Delete this ${kind}?\n\n${targetPath}\n\nThis is permanent — it does not go to the Recycle Bin.`)) return;
  try {
    const data = await api('/api/files/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: targetPath }),
    });
    showToast(data.reply || `Deleted ${name}`);
    if (fileState.open && fileState.open.path === targetPath) closeFileModal();
    browseTo(fileState.path, { quiet: true });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ---------- file explorer wiring ----------
$('files-path-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = $('files-path')?.value.trim();
  if (value) browseTo(value);
});

$('files-up')?.addEventListener('click', () => {
  if (fileState.parent) browseTo(fileState.parent);
});

$('files-refresh')?.addEventListener('click', () => browseTo(fileState.path || 'C:\\'));

$('files-shortcuts')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.file-shortcut');
  if (btn) browseTo(btn.dataset.path);
});

$('files-tbody')?.addEventListener('click', (e) => {
  const nameBtn = e.target.closest('.file-name-btn');
  if (nameBtn) {
    if (nameBtn.dataset.dir === '1') browseTo(nameBtn.dataset.path);
    else openFileInEditor(nameBtn.dataset.path);
    return;
  }
  const delBtn = e.target.closest('.file-del');
  if (delBtn) deleteFsEntry(delBtn.dataset.path, delBtn.dataset.name, delBtn.dataset.dir === '1');
});

$('files-new-file')?.addEventListener('click', async () => {
  const name = prompt('New file name (or a full path):');
  if (!name || !name.trim()) return;
  const target = /[\\/]|^[a-zA-Z]:/.test(name) ? name.trim() : `${fileState.path}\\${name.trim()}`;
  try {
    await api('/api/files/write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: target, content: '' }),
    });
    showToast(`Created ${name.trim()}`);
    await browseTo(fileState.path, { quiet: true });
    openFileInEditor(target);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('files-new-folder')?.addEventListener('click', async () => {
  const name = prompt('New folder name (or a full path):');
  if (!name || !name.trim()) return;
  const target = /[\\/]|^[a-zA-Z]:/.test(name) ? name.trim() : `${fileState.path}\\${name.trim()}`;
  try {
    const data = await api('/api/files/mkdir', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: target }),
    });
    showToast(data.reply || 'Folder created');
    browseTo(fileState.path, { quiet: true });
  } catch (err) {
    showToast(err.message, 'error');
  }
});

$('file-modal-save')?.addEventListener('click', saveOpenFile);
$('file-modal-close')?.addEventListener('click', closeFileModal);
$('file-modal-delete')?.addEventListener('click', () => {
  if (fileState.open) deleteFsEntry(fileState.open.path, fileState.open.name, false);
});
// Click-outside and Escape both close, matching the other overlays.
$('file-modal')?.addEventListener('click', (e) => {
  if (e.target === $('file-modal')) closeFileModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('file-modal')?.hidden) closeFileModal();
});

// ============================================================
// WHATSAPP DISPATCHER
// ============================================================
async function loadWhatsappContacts() {
  const list = $('wa-contact-list');
  if (!list) return;
  try {
    const data = await api('/api/whatsapp/contacts');
    list.innerHTML = (data.contacts || [])
      .map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.phone)}</option>`)
      .join('');
  } catch { /* the form still works with a raw number */ }
}

$('wa-send-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const recipient = $('wa-recipient')?.value.trim();
  const message = $('wa-message')?.value.trim();
  const status = $('wa-send-status');
  if (!recipient || !message) return;

  const btn = e.target.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  // Dispatch waits on WhatsApp Desktop to open, so this is a slow request.
  if (status) { status.textContent = 'Opening WhatsApp…'; status.className = 'files-status'; }

  try {
    const data = await api('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient, message }),
    });
    showToast(data.reply, data.sent ? 'success' : 'error');
    if (status) {
      status.textContent = data.reply;
      status.className = `files-status ${data.sent ? '' : 'warn'}`;
    }
    if (data.sent && $('wa-message')) $('wa-message').value = '';
    refreshWhatsapp();
  } catch (err) {
    showToast(err.message, 'error');
    if (status) { status.textContent = err.message; status.className = 'files-status warn'; }
  } finally {
    if (btn) btn.disabled = false;
  }
});

// ============================================================
// RUMBLE ACCOUNT SESSION
//
// The server captures cookies with a real browser and reports only the
// status back — cookie values never reach the frontend. Every connected
// device is kept in step via the `rumble-session` broadcast.
// ============================================================
function renderRumbleSession(session) {
  const badge = $('rumble-session-badge');
  const detail = $('rumble-session-detail');
  const logoutBtn = $('rumble-logout');
  if (!badge) return;

  if (session && session.synced) {
    const who = session.username ? ` — ${session.username}` : '';
    badge.innerHTML = `<span class="dot dot-on"></span>RUMBLE ACCOUNT SYNCED${escapeHtml(who)}`;
    badge.classList.toggle('badge-warn', Boolean(session.expired));
    if (logoutBtn) logoutBtn.hidden = false;
    if (detail) {
      const captured = session.capturedAt ? new Date(session.capturedAt).toLocaleString() : 'unknown time';
      const expiry = session.expiresAt ? new Date(session.expiresAt).toLocaleString() : 'no expiry reported';
      detail.innerHTML = session.expired
        ? `Session <strong>expired</strong> (${escapeHtml(expiry)}). Sync again to refresh it.`
        : `Captured ${escapeHtml(captured)} via ${escapeHtml(session.mode || 'browser')} login · ${session.cookieCount} cookies (${escapeHtml((session.sessionCookiesPresent || []).join(', ') || 'no session cookie')}) · expires ${escapeHtml(expiry)}.`;
    }
  } else {
    badge.innerHTML = '<span class="dot dot-off"></span>NOT SYNCED';
    badge.classList.remove('badge-warn');
    if (logoutBtn) logoutBtn.hidden = true;
    if (detail) detail.textContent = 'No stored session. Syncing captures your Rumble cookies on this PC so the server can act as your account.';
  }
}

async function refreshRumbleSession() {
  try {
    renderRumbleSession(await api('/api/rumble/session'));
  } catch { /* server unreachable; the connection pill already says so */ }
}

function openRumbleModal() {
  const modal = $('rumble-modal');
  if (modal) modal.hidden = false;
  const status = $('rumble-login-status');
  if (status) { status.textContent = ''; status.className = 'files-status'; }
}

function closeRumbleModal() {
  const modal = $('rumble-modal');
  if (modal) modal.hidden = true;
  // Never leave a typed password sitting in the DOM.
  if ($('rumble-password')) $('rumble-password').value = '';
}

function selectedRumbleMode() {
  const checked = document.querySelector('input[name="rumble-mode"]:checked');
  return checked ? checked.value : 'assisted';
}

function syncRumbleModeUI() {
  const headless = selectedRumbleMode() === 'headless';
  const fields = $('rumble-cred-fields');
  if (fields) fields.hidden = !headless;
  const label = $('rumble-login-label');
  if (label) label.textContent = headless ? 'Log In Headlessly' : 'Open Login Window';
  for (const id of ['rumble-username', 'rumble-password']) {
    const el = $(id);
    if (el) el.required = headless;
  }
}

document.querySelectorAll('input[name="rumble-mode"]').forEach((r) => r.addEventListener('change', syncRumbleModeUI));
$('rumble-sync-open')?.addEventListener('click', () => { openRumbleModal(); syncRumbleModeUI(); });
$('rumble-modal-close')?.addEventListener('click', closeRumbleModal);
$('rumble-modal')?.addEventListener('click', (e) => { if (e.target === $('rumble-modal')) closeRumbleModal(); });

$('rumble-login-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const mode = selectedRumbleMode();
  const status = $('rumble-login-status');
  const submit = $('rumble-login-submit');
  const payload = { mode };

  if (mode === 'headless') {
    payload.username = $('rumble-username')?.value.trim();
    payload.password = $('rumble-password')?.value || '';
    if (!payload.username || !payload.password) return;
  }

  if (submit) submit.disabled = true;
  if (status) {
    status.textContent = mode === 'assisted'
      ? 'A browser window is opening on the PC — log in there. Waiting up to 3 minutes…'
      : 'Logging in headlessly…';
    status.className = 'files-status';
  }

  try {
    const data = await api('/api/rumble/login-headless', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    showToast(data.reply || 'Rumble account synced.');
    renderRumbleSession(data.session);
    closeRumbleModal();
  } catch (err) {
    showToast(err.message, 'error');
    if (status) { status.textContent = err.message; status.className = 'files-status warn'; }
  } finally {
    if (submit) submit.disabled = false;
    // Clear the password whether or not the attempt succeeded.
    if ($('rumble-password')) $('rumble-password').value = '';
  }
});

$('rumble-logout')?.addEventListener('click', async () => {
  if (!confirm('Clear the stored Rumble session?\n\nThe cookies in data/rumble_session.json are deleted. You will need to sync again.')) return;
  try {
    const data = await api('/api/rumble/logout', { method: 'POST' });
    showToast(data.reply || 'Session cleared.');
    renderRumbleSession(data);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// ============================================================
// SECURE-CONTEXT / NETWORK GUIDANCE
//
// Voice input needs navigator.mediaDevices, which browsers only expose in a
// secure context. http://localhost qualifies, http://192.168.x.x does not —
// so the mic silently does not exist on phones until the dashboard is
// loaded over HTTPS.
// ============================================================
const VOICE_BLOCKED = !window.isSecureContext || !navigator.mediaDevices;

async function initSecureContextBanner() {
  const footerUrl = $('footer-url');
  let net = null;
  try { net = await api('/api/network'); } catch { /* offline */ }

  // Replace the hard-coded LAN address with whatever this server really has (or Cloudflare worldwide URL).
  if (footerUrl && net) {
    if (net.tunnelUrl) {
      footerUrl.innerHTML = `<span style="color:#10b981; font-weight:800;">🌐 Worldwide:</span> ${net.tunnelUrl}`;
      footerUrl.href = net.tunnelUrl;
      footerUrl.target = '_blank';
      footerUrl.title = 'Live Cloudflare Worldwide Remote Access';
    } else if (net.addresses?.length) {
      const preferred = net.httpsAvailable ? net.httpsUrls[0] : net.httpUrls[0];
      footerUrl.textContent = preferred;
      footerUrl.href = preferred;
    }
  }

  if (!VOICE_BLOCKED) return;

  const banner = $('insecure-banner');
  const text = $('insecure-banner-text');
  const link = $('insecure-banner-link');
  if (!banner) return;

  // Build the https:// equivalent of whatever host this page was opened on.
  let httpsUrl = null;
  if (net && net.httpsAvailable) {
    httpsUrl = `https://${location.hostname}:${net.httpsPort}${location.pathname}`;
  }

  if (text) {
    text.textContent = httpsUrl
      ? 'Microphone and hands-free mode are blocked because this page is on plain HTTP. Open the HTTPS address instead — accept the certificate warning once.'
      : 'Microphone and hands-free mode need HTTPS. Enable it on the PC (ENABLE_HTTPS=true) and reload from the https:// address.';
  }
  if (link && httpsUrl) {
    link.href = httpsUrl;
    link.textContent = httpsUrl;
    link.hidden = false;
  }
  banner.hidden = false;

  // Typing and chat still work, so make it clear only voice is affected.
  const convoBtn = $('convo-toggle');
  if (convoBtn) {
    convoBtn.disabled = true;
    convoBtn.title = 'Hands-free needs HTTPS on this device';
  }
}

$('insecure-banner-close')?.addEventListener('click', () => {
  const b = $('insecure-banner');
  if (b) b.hidden = true;
});

// ---------- boot ----------
initBackground3D();
updateFocusPreview();
initTelemetryChart();
sizeVisualizerCanvas();
window.addEventListener('resize', sizeVisualizerCanvas, { passive: true });
tickClock();
setInterval(tickClock, 1000);

// Restore last-active tab and saved Rumble embed before the first paint-affecting fetches.
try {
  const savedTab = localStorage.getItem('thoth_active_tab');
  const savedEmbed = localStorage.getItem('thoth_rumble_embed') || RUMBLE_APP_HOME;
  if ($('rumble-embed-input')) $('rumble-embed-input').value = savedEmbed;
  loadRumbleEmbed(savedEmbed);
  activateTab(savedTab && tabButtons.some((b) => b.dataset.tab === savedTab) ? savedTab : 'voice');
} catch {
  activateTab('voice');
}

// Restore the Trading Hub section. Order-critical: this must run before the
// first masonry pass, or every hub panel is measured while visible and the
// hidden ones leave reserved rows behind.
try {
  const subButtons = getStockSubButtons();
  const savedSub = localStorage.getItem(STOCK_SUBTAB_KEY);
  const valid = savedSub && subButtons.some((b) => b.dataset.subtab === savedSub);
  activateStockSubtab(valid ? savedSub : 'scanner');
} catch {
  activateStockSubtab('scanner');
}

// Masonry needs real heights, so it runs after the panels above have rendered
// and again once webfonts land — Orbitron and JetBrains Mono are wider than the
// fallbacks, so headers reflow and panels grow after first paint.
observeMasonry();
scheduleMasonry();
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => scheduleMasonry()).catch(() => {});
}
window.addEventListener('resize', () => scheduleMasonry(), { passive: true });

refreshStats();
refreshChecks();
refreshJournal();
refreshWhatsapp();
refreshPcActivity();
refreshExpenses();
refreshAlarms();
refreshStockAlerts();
loadWhatsappContacts();
refreshRumbleSession();
initSecureContextBanner();
loadAiStatus();
refreshFirebaseStatus();
connectAlarmSocket();

// ------------------------------------------------------------------
// High-Efficiency Smart Poller (Visibility-Aware & Adaptive)
// ------------------------------------------------------------------
const _activePollers = [];
function registerSmartPoll(fn, activeIntervalMs, hiddenIntervalMs = 60000) {
  let timer = null;
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try { await fn(); } catch {}
    running = false;
  };

  const schedule = () => {
    if (timer) clearInterval(timer);
    const ms = document.hidden ? hiddenIntervalMs : activeIntervalMs;
    timer = setInterval(run, ms);
  };

  schedule();
  _activePollers.push({ schedule, run });
}

document.addEventListener('visibilitychange', () => {
  const isVisible = !document.hidden;
  for (const p of _activePollers) {
    p.schedule();
    if (isVisible) p.run();
  }
});

registerSmartPoll(refreshStats, 3000, 30000);
registerSmartPoll(refreshChecks, 15000, 60000);
registerSmartPoll(refreshJournal, 20000, 60000);
registerSmartPoll(refreshWhatsapp, 15000, 60000);
registerSmartPoll(refreshPcActivity, 15000, 60000);
registerSmartPoll(refreshExpenses, 20000, 60000);
registerSmartPoll(refreshFirebaseStatus, 5000, 30000);
registerSmartPoll(refreshAlarms, 10000, 60000);


// ============================================================
// J.A.R.V.I.S. MARKET PROTOCOL — front end
//
// Ticker crawl, live P&L, the 360-degree audit terminal, the morning
// picks modal, TradingView charts, catalysts, news intercept, hardware
// relays, backups, WhatsApp alerts, and remote UI control.
// ============================================================

const EGP = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const EGP2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function signClass(n) {
  if (!Number.isFinite(n) || n === 0) return 'flat';
  return n > 0 ? 'up' : 'down';
}

function signed(n, formatter = EGP) {
  if (!Number.isFinite(n)) return '--';
  return (n > 0 ? '+' : n < 0 ? '−' : '') + formatter.format(Math.abs(n));
}

// ============================================================
// EGX TICKER
// ============================================================
async function refreshTicker() {
  const track = $('egx-ticker-track');
  if (!track) return;
  try {
    const data = await api('/api/market/ticker');
    const quotes = data.quotes || [];
    if (!quotes.length) {
      track.innerHTML = '<span class="tick"><b>NO QUOTES AVAILABLE</b></span>';
      return;
    }

    const html = quotes.map((q) => {
      const pct = q.changePct;
      const dir = signClass(pct);
      const arrow = pct === null ? '' : pct > 0 ? '▲' : pct < 0 ? '▼' : '▬';
      const price = q.price === null ? '—' : EGP2.format(q.price);
      const chg = pct === null ? 'no quote' : `${arrow} ${Math.abs(pct).toFixed(2)}%`;
      return `<span class="tick${q.held ? ' held' : ''}${q.stale ? ' stale' : ''}" title="${escapeHtml(q.symbol)}${q.stale ? ' — no live quote, showing last known' : ''}">`
        + `<b>${escapeHtml(q.symbol)}</b>`
        + `<span class="px">${price}</span>`
        + `<span class="ch ${dir}">${chg}</span>`
        + '</span>';
    }).join('');

    // Duplicated because the crawl keyframe translates by -50%; without a
    // second copy the strip would show a gap on every loop.
    track.innerHTML = html + html;
    track.style.animationDuration = `${Math.max(40, quotes.length * 5)}s`;
  } catch (err) {
    track.innerHTML = `<span class="tick"><b>TICKER OFFLINE</b><span class="ch down">${escapeHtml(err.message)}</span></span>`;
  }
}

// ============================================================
// LIVE UNREALIZED P&L
// ============================================================
function renderPnl(pnl) {
  if (!pnl) return;
  const t = pnl.totals || {};

  const unreal = $('pnl-unrealized');
  if (unreal) {
    unreal.textContent = signed(t.unrealized);
    unreal.className = `stat-value ${signClass(t.unrealized)}`;
  }
  const pct = $('pnl-unrealized-pct');
  if (pct) {
    pct.textContent = Number.isFinite(t.unrealizedPct) ? `${t.unrealizedPct > 0 ? '+' : ''}${t.unrealizedPct}%` : '--';
    pct.className = `stat-sub ${signClass(t.unrealizedPct)}`;
  }
  if ($('pnl-market-value')) $('pnl-market-value').textContent = Number.isFinite(t.marketValue) ? EGP.format(t.marketValue) : '--';
  if ($('pnl-cost')) $('pnl-cost').textContent = Number.isFinite(t.cost) ? EGP.format(t.cost) : '--';
  const day = $('pnl-day');
  if (day) {
    day.textContent = signed(t.dayChange);
    day.className = `stat-value ${signClass(t.dayChange)}`;
  }

  const stamp = $('pnl-stamp');
  if (stamp && pnl.updatedAt) {
    stamp.textContent = `repriced ${new Date(pnl.updatedAt).toLocaleTimeString()}`;
  }

  const list = $('pnl-list');
  if (!list) return;
  const positions = pnl.positions || [];
  if (!positions.length) {
    list.innerHTML = '<tr><td colspan="6" class="empty-hint">No open positions to price.</td></tr>';
    return;
  }

  list.innerHTML = positions.map((p) => {
    // A position with no quote must look different from one at zero
    // profit, or a data gap reads as a flat trade.
    const live = p.currentPrice === null
      ? '<span class="no-quote" title="No live quote for this symbol — add a Yahoo ticker override in data/market_config.json">no quote</span>'
      : EGP2.format(p.currentPrice);
    const unrealCell = p.currentPrice === null
      ? '<span class="no-quote">—</span>'
      : `<span class="${signClass(p.unrealized)}">${signed(p.unrealized)}</span>`;
    const pctCell = p.currentPrice === null
      ? '<span class="no-quote">—</span>'
      : `<span class="${signClass(p.unrealizedPct)}">${p.unrealizedPct > 0 ? '+' : ''}${p.unrealizedPct}%</span>`;
    return `<tr${p.stale ? ' class="stale-row"' : ''}>`
      + `<td><strong>${escapeHtml(p.symbol)}</strong></td>`
      + `<td>${EGP2.format(p.shares)}</td>`
      + `<td>${EGP2.format(p.avgBuyPrice)}</td>`
      + `<td>${live}</td>`
      + `<td>${unrealCell}</td>`
      + `<td>${pctCell}</td>`
      + '</tr>';
  }).join('');
}

async function refreshPnl() {
  try {
    renderPnl(await api('/api/market/pnl'));
  } catch { /* the socket push will correct this on the next tick */ }
}

// ============================================================
// TRADINGVIEW CHARTS
//
// One Advanced Chart per open holding. Widgets are expensive to build,
// so the mounted set is diffed against the journal rather than torn
// down and rebuilt on every refresh.
// ============================================================
const mountedCharts = new Map(); // symbol -> container element
let tvExchange = 'EGX';

function tvSymbolFor(symbol) {
  return `${tvExchange}:${String(symbol).toUpperCase()}`;
}

function buildChart(symbol) {
  const grid = $('charts-grid');
  if (!grid || typeof window.TradingView === 'undefined') return null;

  const cell = document.createElement('div');
  cell.className = 'chart-cell';
  cell.dataset.symbol = symbol;

  const head = document.createElement('div');
  head.className = 'chart-cell-head';
  head.innerHTML = `<span class="chart-sym">${escapeHtml(symbol)}</span>`
    + `<span class="chart-src">${escapeHtml(tvSymbolFor(symbol))}</span>`;
  cell.appendChild(head);

  const mount = document.createElement('div');
  const containerId = `tv-chart-${symbol.replace(/[^A-Za-z0-9]/g, '')}`;
  mount.id = containerId;
  mount.className = 'chart-mount';
  cell.appendChild(mount);
  grid.appendChild(cell);

  try {
    // eslint-disable-next-line no-new
    new window.TradingView.widget({
      container_id: containerId,
      symbol: tvSymbolFor(symbol),
      interval: 'D',
      timezone: 'Africa/Cairo',
      theme: 'dark',
      style: '1',
      locale: 'en',
      toolbar_bg: 'rgba(10,15,24,1)',
      enable_publishing: false,
      hide_side_toolbar: true,
      allow_symbol_change: true,
      save_image: false,
      autosize: true,
      studies: ['RSI@tv-basicstudies', 'MASimple@tv-basicstudies'],
    });
  } catch (err) {
    mount.innerHTML = `<div class="chart-fail">Chart unavailable for ${escapeHtml(symbol)}<br><small>${escapeHtml(err.message)}</small></div>`;
  }

  return cell;
}

function syncCharts(symbols) {
  const grid = $('charts-grid');
  if (!grid) return;

  // A widget built while the Trading Hub is hidden measures 0x0 and silently
  // never loads data, so refuse to build until the grid is on screen.
  // activateTab('stock') calls back in once it is.
  if (!grid.offsetParent) return;

  const wanted = [...new Set((symbols || []).map((s) => String(s).toUpperCase()))];
  const badge = $('charts-count');
  if (badge) badge.textContent = `${wanted.length} symbol${wanted.length === 1 ? '' : 's'}`;

  // Drop charts for positions that were closed.
  for (const [symbol, cell] of mountedCharts) {
    if (!wanted.includes(symbol)) {
      cell.remove();
      mountedCharts.delete(symbol);
    }
  }

  const empty = grid.querySelector('.charts-empty');
  if (!wanted.length) {
    if (!empty) {
      grid.innerHTML = '<div class="empty-hint charts-empty">No open holdings — buy something and its chart appears here.</div>';
    }
    return;
  }
  if (empty) empty.remove();

  if (typeof window.TradingView === 'undefined') {
    if (!grid.querySelector('.charts-blocked')) {
      grid.innerHTML = '<div class="empty-hint charts-blocked">TradingView could not be loaded — check this machine\'s connection to s3.tradingview.com.</div>';
    }
    return;
  }

  for (const symbol of wanted) {
    if (mountedCharts.has(symbol)) continue;
    const cell = buildChart(symbol);
    if (cell) mountedCharts.set(symbol, cell);
  }
}

async function refreshCharts() {
  try {
    const journal = await api('/api/trade/journal');
    syncCharts((journal.holdings || []).map((h) => h.symbol));
  } catch { /* leave whatever is mounted */ }
}

// ============================================================
// SCAN TERMINAL
// ============================================================
let lastScanResult = null;

function scanLine(text, cls) {
  const term = $('scan-terminal');
  if (!term) return;
  const muted = term.querySelector('.muted');
  if (muted) muted.remove();

  const line = document.createElement('div');
  line.className = `scan-line${cls ? ` ${cls}` : ''}`;
  line.textContent = text;
  term.appendChild(line);
  term.scrollTop = term.scrollHeight;
  // A long audit would otherwise grow the DOM without limit.
  while (term.children.length > 200) term.removeChild(term.firstChild);
}

function setScanBadge(state, text) {
  const badge = $('scan-badge');
  if (!badge) return;
  badge.className = `scan-badge ${state}`;
  badge.textContent = text;
}

function setScanProgress(pct) {
  const fill = $('scan-progress-fill');
  if (fill) fill.style.width = `${Math.max(0, Math.min(100, pct || 0))}%`;
}

function onScanProgress(msg) {
  setScanBadge('processing', 'PROCESSING');
  setScanProgress(msg.progress);
  scanLine(`[${msg.step}/${msg.totalSteps}] ${msg.detail || msg.label}`, 'active');
}

function onScanComplete(msg) {
  lastScanResult = msg.result;
  setScanBadge('done', 'ANALYSIS COMPLETE');
  setScanProgress(100);

  const picks = (msg.result && msg.result.picks) || [];
  const sources = (msg.result && msg.result.dataSources) || {};
  scanLine(`[5/5] Complete in ${((msg.result.durationMs || 0) / 1000).toFixed(1)}s — ${picks.length} pick(s) from ${msg.result.universeSize} listings.`, 'ok');
  scanLine(`Data: ${sources.priceHistory || '?'} price history · ${sources.fundamentals || '?'} · ${sources.mubasherDisclosures || 0} disclosures scraped.`, 'dim');
  if (sources.fundamentalsNote) scanLine(sources.fundamentalsNote, 'warn');
  if (msg.result.rejectedCount) scanLine(`${msg.result.rejectedCount} candidate(s) rejected by the risk:reward filter.`, 'dim');

  if (picks.length) {
    showPicksModal(msg.result);
    showToast(`Deep audit complete — ${picks.length} high-conviction pick(s)`, 'success');
  } else {
    // "No trade today" is a real answer, but only if it comes with the
    // reason. Silently reporting zero picks is what makes a screen look
    // broken when it is in fact protecting you.
    const near = msg.result.nearMisses || [];
    if (near.length) {
      scanLine(`Nothing cleared the bar. The ${near.length} closest, with the gate each failed:`, 'warn');
      for (const n of near) {
        const p = n.plan;
        scanLine(`  ${n.symbol} @ ${n.price} — conviction ${n.conviction}`
          + (p ? ` · target +${p.targetPct}% / stop ${p.stopPct}% (R:R ${p.riskReward})` : ''), 'dim');
        for (const g of n.failedGates) scanLine(`      ✕ ${g}`, 'dim');
        if (n.wouldNeed) scanLine(`      would need: ${n.wouldNeed}`, 'dim');
      }
      scanLine('These are shown so the call is yours, not because they qualify. The thresholds were not lowered to produce them.', 'dim');
    } else {
      scanLine('No setup cleared the filters and no candidate came close.', 'warn');
    }
    scanLine('Sitting out is a position. Forcing a trade into a tape with no room left is how a 9% target becomes a 1% fill.', 'dim');
    showToast('Deep audit complete — no setup worth taking right now', 'info');
  }
  if (msg.result.staleSession) scanLine(msg.result.staleSession, 'warn');
  // Every scan adds to (and marks) the ledger, so the panel is stale now.
  loadScorecard();
  hudState.scan = msg.result;
  renderHudCore();
  if (msg.briefing) speak(msg.briefing);
}

async function runMarketScan(trigger = 'manual') {
  setScanBadge('processing', 'PROCESSING');
  setScanProgress(0);
  const term = $('scan-terminal');
  if (term) term.innerHTML = '';
  const profileSel = $('scan-profile');
  const profile = profileSel ? profileSel.value : undefined;
  const horizonLabel = (profile === 'month' || profile === '1m' || profile === 'position') ? '1-month strategic swing (22 sessions)'
    : profile === 'swing' ? 'end-of-week swing'
    : profile === 'twoweek' ? '2-week swing'
    : profile === 'fast-earning' ? 'same-session' : 'momentum scalp';
  scanLine(`Requesting 360° deep audit — ${horizonLabel} horizon…`, 'active');
  try {
    const data = await api('/api/scan/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trigger, profile }),
    });
    scanLine(`Queued ${(data.universe || []).length} listings across 4 audit layers.`, 'dim');
  } catch (err) {
    setScanBadge('error', 'SCAN FAILED');
    scanLine(`Error: ${err.message}`, 'warn');
    showToast(err.message, 'error');
  }
}

// ============================================================
// RADIAL HUD CORE
//
// Concentric rings driven by real state rather than a decorative
// animation loop:
//   outer ring   293-name universe, the screened slice lit
//   mid arc      session elapsed, Africa/Cairo
//   inner arc    conviction of the strongest pick
//   satellites   the actual picks, angle by rank, tethered to the core
// A HUD that moves while showing nothing is just a screensaver.
// ============================================================
const HUD = { cx: 320, cy: 320, ns: 'http://www.w3.org/2000/svg' };

function svgEl(tag, attrs) {
  const el = document.createElementNS(HUD.ns, tag);
  for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
  return el;
}

const polar = (r, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: HUD.cx + r * Math.cos(rad), y: HUD.cy + r * Math.sin(rad) };
};

// Arc path from startDeg to endDeg at radius r (clockwise from 12 o'clock).
function arcPath(r, startDeg, endDeg) {
  const a = polar(r, startDeg);
  const b = polar(r, endDeg);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

// Cairo session state, mirroring the server so the HUD does not need a
// round trip to know whether the market is open.
function cairoSession(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false,
  }).formatToParts(now);
  const get = (t) => (parts.find((p) => p.type === t) || {}).value;
  const minutes = Number(get('hour')) * 60 + Number(get('minute'));
  const weekday = get('weekday');
  const OPEN = 600, CLOSE = 870;
  const tradingDay = !['Fri', 'Sat'].includes(weekday);
  const open = tradingDay && minutes >= OPEN && minutes < CLOSE;
  return {
    weekday, tradingDay, open, minutes,
    minutesLeft: open ? CLOSE - minutes : 0,
    minutesSinceOpen: open ? minutes - OPEN : 0,
    elapsedFrac: open ? (minutes - OPEN) / (CLOSE - OPEN) : (minutes >= CLOSE && tradingDay ? 1 : 0),
    untilOpen: tradingDay && minutes < OPEN ? OPEN - minutes : null,
  };
}

const hudState = { scan: null, scorecard: null };

// Whatever the scan surfaced, picks first, near misses as the fallback.
const list0 = (scan) => (scan && (scan.picks || []).length ? scan.picks : (scan && scan.nearMisses) || []);

function buildHudStatic() {
  const rings = document.getElementById('hud-rings');
  const ticks = document.getElementById('hud-ticks');
  if (!rings || rings.childNodes.length) return; // build once

  // Concentric guide rings, weight falling off outward.
  for (const [r, op, dash] of [[70, 0.30, ''], [112, 0.16, '2 6'], [154, 0.22, ''],
    [196, 0.12, '1 9'], [238, 0.26, ''], [286, 0.10, '4 10']]) {
    rings.appendChild(svgEl('circle', {
      cx: HUD.cx, cy: HUD.cy, r, fill: 'none',
      stroke: 'var(--cyan)', 'stroke-opacity': op, 'stroke-width': 1,
      ...(dash ? { 'stroke-dasharray': dash } : {}),
    }));
  }

  // Radial tick marks — every 5°, longer every 30°.
  for (let deg = 0; deg < 360; deg += 5) {
    const major = deg % 30 === 0;
    const a = polar(major ? 246 : 252, deg);
    const b = polar(major ? 268 : 260, deg);
    ticks.appendChild(svgEl('line', {
      x1: a.x, y1: a.y, x2: b.x, y2: b.y,
      stroke: 'var(--cyan)', 'stroke-opacity': major ? 0.55 : 0.22, 'stroke-width': major ? 1.4 : 1,
    }));
  }

  // Static core: bloom, iris, crosshair.
  const core = document.getElementById('hud-core');
  core.appendChild(svgEl('circle', { cx: HUD.cx, cy: HUD.cy, r: 96, fill: 'url(#hudCoreGlow)' }));
  core.appendChild(svgEl('circle', {
    cx: HUD.cx, cy: HUD.cy, r: 34, fill: 'none',
    stroke: 'var(--cyan)', 'stroke-opacity': 0.85, 'stroke-width': 1.5, filter: 'url(#hudBloom)',
  }));
  core.appendChild(svgEl('circle', {
    cx: HUD.cx, cy: HUD.cy, r: 22, fill: 'var(--cyan)', 'fill-opacity': 0.10,
    stroke: 'var(--cyan)', 'stroke-opacity': 0.5, 'stroke-width': 1,
  }));
  for (const d of [0, 90, 180, 270]) {
    const a = polar(40, d); const b = polar(56, d);
    core.appendChild(svgEl('line', {
      x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: 'var(--cyan)', 'stroke-opacity': 0.6, 'stroke-width': 1,
    }));
  }
  // Slow sweep, the one purely animated element.
  const sweep = svgEl('path', {
    d: `${arcPath(238, 0, 62)} L ${HUD.cx} ${HUD.cy} Z`,
    fill: 'url(#hudSweep)', 'fill-opacity': 0.35, class: 'hud-sweep',
  });
  document.getElementById('hud-rings').appendChild(sweep);
}

function renderHudCore() {
  const svg = document.getElementById('hud-core-svg');
  if (!svg) return;
  buildHudStatic();

  const s = cairoSession();
  const scan = hudState.scan;
  const sc = hudState.scorecard;

  const gUni = document.getElementById('hud-universe');
  const gArc = document.getElementById('hud-arcs');
  const gLink = document.getElementById('hud-links');
  const gSat = document.getElementById('hud-satellites');
  [gUni, gArc, gLink, gSat].forEach((g) => { while (g.firstChild) g.removeChild(g.firstChild); });

  // --- outer ring: the universe, screened slice lit --------------------
  const universe = (scan && scan.universeSize) || 0;
  const screened = (scan && scan.scoredCount) || 0;
  const SEGMENTS = 72;
  const litSegments = universe ? Math.round((screened / universe) * SEGMENTS) : 0;
  for (let i = 0; i < SEGMENTS; i++) {
    const lit = i < litSegments;
    const a = polar(276, i * (360 / SEGMENTS) + 1.2);
    const b = polar(276, (i + 1) * (360 / SEGMENTS) - 1.2);
    gUni.appendChild(svgEl('path', {
      d: `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} A 276 276 0 0 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
      fill: 'none', stroke: lit ? 'var(--cyan)' : 'var(--text-dim)',
      'stroke-opacity': lit ? 0.9 : 0.20, 'stroke-width': lit ? 3 : 2,
      ...(lit ? { filter: 'url(#hudBloom)' } : {}),
    }));
  }

  // --- mid arc: session elapsed ----------------------------------------
  // The full day is always drawn as a dim track so the elapsed arc has
  // something to be a fraction OF; without it a closed market rendered as
  // a missing ring rather than a session not yet begun.
  gArc.appendChild(svgEl('circle', {
    cx: HUD.cx, cy: HUD.cy, r: 238, fill: 'none',
    stroke: 'var(--cyan)', 'stroke-opacity': 0.08, 'stroke-width': 3,
  }));
  if (s.elapsedFrac > 0.001) {
    gArc.appendChild(svgEl('path', {
      d: arcPath(238, 0, Math.min(359.9, s.elapsedFrac * 360)),
      fill: 'none', stroke: 'var(--cyan)', 'stroke-opacity': 0.8,
      'stroke-width': 3, 'stroke-linecap': 'round', filter: 'url(#hudBloom)',
    }));
  }

  // --- inner arc: conviction of the strongest pick ---------------------
  const picks = (scan && scan.picks) || [];
  const top = picks[0];
  if (top) {
    gArc.appendChild(svgEl('path', {
      d: arcPath(154, 0, Math.min(359.9, (top.conviction / 100) * 360)),
      fill: 'none', stroke: 'var(--magenta)', 'stroke-opacity': 0.75,
      'stroke-width': 2.5, 'stroke-linecap': 'round',
    }));
  }

  // --- conviction fan: the ranked book, as radial spokes ---------------
  // Fills the mid-band with the shape of the whole screen rather than
  // decoration — spoke length is each candidate's conviction, so a thin
  // fan means the day had nothing and a full one means it was rich.
  const ranked = (scan && scan.ranked) || [];
  const fanSource = ranked.length ? ranked : list0(scan);
  if (fanSource.length) {
    // Always spread across the full dial: a fixed 15° step left a short
    // book covering only a quadrant, which read as a broken ring.
    const step = 360 / fanSource.length;
    fanSource.slice(0, 72).forEach((c, i) => {
      const conv = Math.max(0, Math.min(100, c.conviction || 0));
      const deg = i * step;
      const inner = polar(118, deg);
      const outer = polar(118 + (conv / 100) * 30, deg);
      gArc.appendChild(svgEl('line', {
        x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y,
        stroke: 'var(--cyan)', 'stroke-opacity': 0.18 + (conv / 100) * 0.5, 'stroke-width': 2,
      }));
    });
  }

  // --- satellites: the picks -------------------------------------------
  const list = picks.length ? picks : ((scan && scan.nearMisses) || []);
  const qualifying = picks.length > 0;
  const n = Math.min(5, list.length);
  list.slice(0, 5).forEach((p, i) => {
    // Distributed around the whole dial, as in the reference — clustering
    // them in one arc wasted the ring and implied an ordering that the
    // angle does not carry.
    const angle = n === 1 ? 0 : (i * (360 / n));
    const at = polar(196, angle);
    const from = polar(56, angle);
    gLink.appendChild(svgEl('line', {
      x1: from.x, y1: from.y, x2: at.x, y2: at.y,
      stroke: qualifying ? 'var(--cyan)' : 'var(--text-dim)',
      'stroke-opacity': qualifying ? 0.45 : 0.25, 'stroke-width': 1,
      'stroke-dasharray': qualifying ? '' : '3 4',
    }));
    const node = svgEl('g', { class: `hud-sat ${qualifying ? '' : 'is-near'}` });
    node.appendChild(svgEl('circle', {
      cx: at.x, cy: at.y, r: 21, fill: 'var(--bg-void)', 'fill-opacity': 0.9,
      stroke: qualifying ? 'var(--cyan)' : 'var(--text-dim)',
      'stroke-opacity': qualifying ? 0.9 : 0.45, 'stroke-width': 1.2,
      ...(qualifying ? { filter: 'url(#hudBloom)' } : {}),
    }));
    // Both lines live in one <text> with em-based dy, so the spacing
    // scales with font-size. Fixed pixel offsets looked right on desktop
    // and collided the moment the mobile breakpoint enlarged the type.
    const label = svgEl('text', {
      x: at.x, y: at.y, 'text-anchor': 'middle', class: 'hud-sat-label',
    });
    const sym = svgEl('tspan', { x: at.x, dy: '-0.1em', class: 'hud-sat-sym' });
    sym.textContent = p.symbol;
    label.appendChild(sym);
    const tgt = svgEl('tspan', { x: at.x, dy: '1.15em', class: 'hud-sat-tgt' });
    tgt.textContent = p.plan ? `+${p.plan.targetPct}%` : '—';
    label.appendChild(tgt);
    node.appendChild(label);
    const title = svgEl('title');
    title.textContent = `${p.symbol} — ${p.name || ''}\nconviction ${p.conviction}`
      + (p.plan ? `\ntarget +${p.plan.targetPct}% · stop ${p.plan.stopPct}% · R:R ${p.plan.riskReward}` : '')
      + (qualifying ? '' : '\nDOES NOT QUALIFY — shown as a near miss');
    node.appendChild(title);
    gSat.appendChild(node);
  });

  // A near miss on the dial must be labelled as one. Five glowing nodes
  // read as five picks otherwise, which is the exact confusion the
  // near-miss tier exists to avoid.
  if (list.length && !qualifying) {
    // Below the outer ring: at cy+150 it sat on the satellite orbit and
    // collided with whichever nodes landed at the bottom of the dial.
    const lbl = svgEl('text', {
      x: HUD.cx, y: HUD.cy + 306, 'text-anchor': 'middle', class: 'hud-near-label',
    });
    lbl.textContent = 'NEAR MISSES — NONE QUALIFY';
    gSat.appendChild(lbl);
  }

  // --- core state + corner readouts -------------------------------------
  const stateEl = $('hud-core-state');
  const preOpen = s.tradingDay && s.untilOpen !== null;
  if (stateEl) {
    stateEl.textContent = s.open ? 'MARKET OPEN' : (preOpen ? 'PRE-OPEN' : 'MARKET CLOSED');
    stateEl.dataset.state = s.open ? 'open' : 'closed';
  }
  svg.classList.toggle('is-live', s.open);

  const set = (id, v, sub) => {
    const el = $(id); if (el) el.textContent = v;
    if (sub !== undefined) { const e2 = $(`${id}-sub`); if (e2) e2.textContent = sub; }
  };
  const hhmm = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

  // Pre-open shows the countdown as the headline rather than the word
  // CLOSED, which contradicted the PRE-OPEN badge two inches above it.
  set('hud-r-session',
    s.open ? hhmm(s.minutesLeft) : (preOpen ? hhmm(s.untilOpen) : (s.tradingDay ? 'CLOSED' : s.weekday.toUpperCase())),
    s.open ? 'left in session' : (preOpen ? 'until the open' : (s.tradingDay ? 'session over' : 'no session today')));

  const delayMin = scan && scan.feed ? Math.round((scan.feed.feedDelayMs || 0) / 60000) : null;
  const visible = scan && Number.isFinite(scan.visibleSessionMinutes) ? scan.visibleSessionMinutes : null;
  set('hud-r-feed', delayMin === null ? '—' : `${delayMin}m delay`,
    visible === null ? 'visible trading' : `${visible}m visible`);

  set('hud-r-universe', universe ? `${screened}/${universe}` : '—',
    scan ? `${picks.length} pick(s) · ${scan.rejectedCount || 0} rejected` : 'screened');

  set('hud-r-ledger', sc ? String(sc.openCount) : '—',
    sc && sc.overall ? `${sc.overall.hitRatePct}% hit · ${sc.closedCount} closed` : 'open calls');
}

// Session clock ticks even when nothing else changes.
setInterval(() => { if (document.getElementById('hud-core-svg')) renderHudCore(); }, 30000);

// ============================================================
// SCANNER TRACK RECORD
// The point of this panel is the gap between avgTargetPct and avgBestPct.
// If the engine keeps promising 9% and the price never gets past 2%, that
// shows up here as a low "target coverage" and nowhere else.
// ============================================================
function renderScorecard(sc) {
  const el = $('scorecard-body');
  if (!el) return;

  const pct = (v) => (v === null || v === undefined ? '—' : `${v > 0 ? '+' : ''}${v}%`);
  const o = sc.overall;

  const openRows = (sc.open || []).map((p) => `
    <tr>
      <td><b>${escapeHtml(p.symbol)}</b><small>${escapeHtml(p.profile)}</small></td>
      <td>${p.entry}</td>
      <td>${p.target} <small>${pct(p.targetPct)}</small></td>
      <td class="${p.livePct >= 0 ? 'pos' : 'neg'}">${pct(p.livePct)}</td>
      <td>${pct(p.bestPct)}</td>
      <td>${pct(p.worstPct)}</td>
      <td><small>${escapeHtml(String(p.deadline).slice(0, 10))}</small></td>
    </tr>`).join('');

  const recentRows = (sc.recent || []).map((r) => `
    <tr>
      <td><b>${escapeHtml(r.symbol)}</b><small>${escapeHtml(r.profile)}</small></td>
      <td><span class="verdict verdict-${escapeHtml(r.status)}">${escapeHtml(r.status)}</span></td>
      <td>${pct(r.targetPct)}</td>
      <td class="${r.resultPct >= 0 ? 'pos' : 'neg'}">${pct(r.resultPct)}</td>
      <td>${pct(r.bestPct)}</td>
    </tr>`).join('');

  el.innerHTML = `
    ${o ? `
      <div class="scorecard-grid">
        <div class="sc-tile"><span>Resolved calls</span><b>${o.count}</b><small>${sc.openCount} still open</small></div>
        <div class="sc-tile"><span>Hit target</span><b>${o.hitRatePct}%</b><small>${o.hits} hit · ${o.stops} stopped · ${o.expired} expired</small></div>
        <div class="sc-tile"><span>Avg promised</span><b>${pct(o.avgTargetPct)}</b><small>what the plan said</small></div>
        <div class="sc-tile ${o.targetCoveragePct !== null && o.targetCoveragePct < 50 ? 'sc-bad' : ''}">
          <span>Best price reached</span><b>${pct(o.avgBestPct)}</b>
          <small>${o.targetCoveragePct === null ? '—' : `${o.targetCoveragePct}% of the promise`}</small>
        </div>
        <div class="sc-tile ${o.avgResultPct >= 0 ? 'sc-good' : 'sc-bad'}">
          <span>Avg outcome</span><b>${pct(o.avgResultPct)}</b><small>per call, stops included</small>
        </div>
        <div class="sc-tile"><span>Avg drawdown</span><b>${pct(o.avgMaxAdversePct)}</b><small>worst point while held</small></div>
      </div>` : ''}
    ${sc.note ? `<div class="scorecard-note"><i class="fa-solid fa-circle-info"></i> ${escapeHtml(sc.note)}</div>` : ''}
    ${openRows ? `
      <h4 class="sc-heading">Open calls</h4>
      <div class="sc-table-wrap"><table class="sc-table">
        <thead><tr><th>Symbol</th><th>Entry</th><th>Target</th><th>Now</th><th>Best</th><th>Worst</th><th>By</th></tr></thead>
        <tbody>${openRows}</tbody>
      </table></div>` : ''}
    ${recentRows ? `
      <h4 class="sc-heading">Resolved</h4>
      <div class="sc-table-wrap"><table class="sc-table">
        <thead><tr><th>Symbol</th><th>Verdict</th><th>Promised</th><th>Got</th><th>Best</th></tr></thead>
        <tbody>${recentRows}</tbody>
      </table></div>` : ''}
    ${!o && !openRows ? '<div class="scan-line muted">No predictions recorded yet. Run a scan, or wait for the hourly one.</div>' : ''}
  `;
}

async function loadScorecard({ refresh = false } = {}) {
  const el = $('scorecard-body');
  try {
    const sc = refresh
      ? (await api('/api/scan/scorecard/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).scorecard
      : await api('/api/scan/scorecard');
    renderScorecard(sc);
    hudState.scorecard = sc;
    renderHudCore();
  } catch (err) {
    if (el) el.innerHTML = `<div class="scan-line warn">Track record unavailable: ${escapeHtml(err.message)}</div>`;
  }
}

async function loadLastScan({ openModal = true } = {}) {
  try {
    const last = await api('/api/scan/last');
    if (!last.available) {
      scanLine('No audit has been run yet.', 'dim');
      return;
    }
    lastScanResult = last;
    hudState.scan = last;
    renderHudCore();
    setScanBadge('done', 'ANALYSIS COMPLETE');
    setScanProgress(100);
    scanLine(`Last audit ${new Date(last.finishedAt).toLocaleString()} — ${last.picks.length} pick(s) from ${last.universeSize} listings.`, 'ok');
    if (openModal && last.picks.length) showPicksModal(last);
  } catch (err) {
    scanLine(`Error: ${err.message}`, 'warn');
  }
}

// ============================================================
// MORNING PICKS MODAL — the 360° audit breakdown
// ============================================================
let picksActiveIndex = 0;

function metricRow(m) {
  const verdict = m.measured
    ? (m.score >= 70 ? 'good' : m.score >= 45 ? 'mid' : 'bad')
    : 'none';
  const scoreCell = m.measured ? `${m.score}` : '—';
  const flags = [];
  if (m.proxy) flags.push('<span class="m-flag proxy" title="Inferred from price/volume, not a disclosed figure">proxy</span>');
  if (!m.measured) flags.push('<span class="m-flag none" title="No data available from any configured source">no data</span>');

  return `<div class="m-row ${verdict}">`
    + `<div class="m-name">${escapeHtml(m.label)}${flags.join('')}</div>`
    + `<div class="m-val">${escapeHtml(m.display)}${m.unit && m.display !== 'no data' ? escapeHtml(m.unit) : ''}</div>`
    + `<div class="m-target">${m.target ? escapeHtml(m.target) : ''}</div>`
    + `<div class="m-score"><span class="m-bar"><i style="width:${m.measured ? m.score : 0}%"></i></span>${scoreCell}</div>`
    + (m.note ? `<div class="m-note">${escapeHtml(m.note)}</div>` : '')
    + '</div>';
}

function layerBlock(title, weight, layer) {
  const cov = Math.round((layer.coverage || 0) * 100);
  return `<div class="layer-block">`
    + `<div class="layer-head">`
      + `<span class="layer-title">${escapeHtml(title)}</span>`
      + `<span class="layer-weight">${Math.round(weight * 100)}% weight</span>`
      + `<span class="layer-score ${layer.score >= 70 ? 'good' : layer.score >= 45 ? 'mid' : 'bad'}">${layer.score}</span>`
      + `<span class="layer-cov" title="${layer.measuredCount} of ${layer.totalCount} metrics carried real data">${cov}% covered</span>`
    + '</div>'
    + `<div class="m-table">${(layer.metrics || []).map(metricRow).join('')}</div>`
    + ((layer.notes || []).length
      ? `<div class="layer-notes">${layer.notes.map((n) => `<div><i class="fa-solid fa-circle-info"></i> ${escapeHtml(n)}</div>`).join('')}</div>`
      : '')
    + '</div>';
}

// The six numbers that decide whether an intraday setup is real. Shown
// above the layer breakdown so the call can be judged at a glance.
function intradayStrip(pick) {
  const i = pick.intraday || {};
  const n = (v, d = 2) => (typeof v === 'number' && isFinite(v) ? v.toFixed(d) : '—');
  const vwapSide = typeof i.vwap === 'number' && typeof pick.price === 'number'
    ? (pick.price >= i.vwap ? 'above' : 'below')
    : '';

  const cells = [
    ['RVOL', typeof i.rvol === 'number' ? `${n(i.rvol, 2)}x` : '—', typeof i.rvol === 'number' && i.rvol >= 3 ? 'hot' : ''],
    ['VWAP', n(i.vwap), vwapSide === 'above' ? 'hot' : vwapSide === 'below' ? 'cold' : ''],
    ['RSI 5m', n(i.rsi5, 0), typeof i.rsi5 === 'number' && i.rsi5 > 65 ? 'hot' : ''],
    ['RSI 15m', n(i.rsi15, 0), typeof i.rsi15 === 'number' && i.rsi15 > 65 ? 'hot' : ''],
    ['Gap', `${n(i.gapPct)}%`, typeof i.gapPct === 'number' && i.gapPct > 0 ? 'hot' : ''],
    ['From open', `${n(i.changeFromOpenPct)}%`, typeof i.changeFromOpenPct === 'number' && i.changeFromOpenPct > 0 ? 'hot' : 'cold'],
  ];

  return `<div class="intraday-strip">${cells
    .map(([k, v, cls]) => `<div class="is-cell ${cls}"><span>${k}</span><b>${escapeHtml(String(v))}</b></div>`)
    .join('')}</div>`;
}

// Renders one agent's slice of the metric registry. Unavailable metrics
// are shown, not hidden — a blank Altman Z with the reason attached is
// information; omitting it would imply it was considered.
function quantGroupBlock(g) {
  const cov = Math.round((g.coverage || 0) * 100);
  const rows = (g.metrics || []).map((m) => {
    if (m.unavailable) {
      return `<div class="q-row na">`
        + `<div class="q-name">${escapeHtml(m.label)}`
          + `<span class="q-tag ${m.agentGated ? 'gated' : 'nodata'}">${m.agentGated ? 'needs agent' : 'no source'}</span>`
        + '</div>'
        + `<div class="q-val">—</div>`
        + `<div class="q-why">${escapeHtml(m.note || '')}</div>`
        + '</div>';
    }
    if (!m.measured) {
      return `<div class="q-row na">`
        + `<div class="q-name">${escapeHtml(m.label)}<span class="q-tag nodata">no data</span></div>`
        + `<div class="q-val">—</div>`
        + `<div class="q-why">Not published for this listing.</div>`
        + '</div>';
    }
    const verdict = m.score >= 70 ? 'good' : m.score >= 45 ? 'mid' : 'bad';
    return `<div class="q-row ${verdict}">`
      + `<div class="q-name">${escapeHtml(m.label)}</div>`
      + `<div class="q-val">${escapeHtml(m.display)}${escapeHtml(m.unit || '')}</div>`
      + `<div class="q-score"><span class="q-bar"><i style="width:${m.score}%"></i></span>${m.score}</div>`
      + (m.target ? `<div class="q-target">${escapeHtml(m.target)}</div>` : '<div class="q-target"></div>')
      + (m.note ? `<div class="q-why">${escapeHtml(m.note)}</div>` : '')
      + '</div>';
  }).join('');

  return `<details class="q-group"${g.measuredCount ? ' open' : ''}>`
    + `<summary>`
      + `<span class="q-agent ag-${escapeHtml(g.agent)}">${escapeHtml(g.agent)}</span>`
      + `<span class="q-title">${escapeHtml(g.title)}</span>`
      + `<span class="q-groupscore ${g.score >= 70 ? 'good' : g.score >= 45 ? 'mid' : 'bad'}">${g.score}</span>`
      + `<span class="q-cov">${g.measuredCount}/${g.totalCount} measured · ${cov}%</span>`
    + '</summary>'
    + `<div class="q-table">${rows}</div>`
    + '</details>';
}

// Which agents actually ran. Never implies analysis that did not happen.
function agentStrip(pick) {
  const a = pick.agents;
  if (!a) return '<div class="agent-strip idle">Multi-agent consensus did not run for this pick.</div>';
  const cells = (a.specialists || []).map((s) => {
    const cls = s.ok ? 'ok' : (s.billing ? 'billing' : 'fail');
    const detail = s.ok ? `${s.ms}ms` : (s.billing ? 'no credit' : 'failed');
    return `<span class="agent-chip ${cls}" title="${escapeHtml(s.hint || s.error || '')}">${escapeHtml(s.agent)} · ${detail}</span>`;
  });
  if (a.synthesis) {
    const s = a.synthesis;
    cells.push(`<span class="agent-chip ${s.ok ? 'ok' : (s.billing ? 'billing' : 'fail')}">claude · ${s.ok ? `${s.ms}ms` : 'no credit'}</span>`);
  }
  const reports = (a.specialists || []).filter((s) => s.ok && s.text)
    .map((s) => `<div class="agent-report"><h5>${escapeHtml(s.agent)}</h5><p>${escapeHtml(s.text)}</p></div>`).join('');
  const synth = a.synthesis && a.synthesis.ok
    ? `<div class="agent-report synth"><h5>Chief Risk Officer — consensus</h5><p>${escapeHtml(a.synthesis.text)}</p></div>`
    : '';

  return `<div class="agent-strip">`
    + `<div class="agent-head">Multi-agent consensus <b>${a.activeCount}/${a.totalCount} active</b></div>`
    + `<div class="agent-chips">${cells.join('')}</div>`
    + (a.activeCount === 0
      ? '<div class="agent-note">No agent could run — the scoring above is fully deterministic and stands on its own.</div>'
      : '')
    + reports + synth
    + '</div>';
}

// The scan has two scoring profiles with different layer names, so the
// renderer is driven by whatever keys the payload actually carries.
// Hardcoding the momentum names meant that switching to fast-earning
// made layerBlock() throw on an undefined layer — which happened inside
// selectPick() BEFORE the modal was unhidden, so the whole picks screen
// silently never appeared.
const LAYER_META = {
  volume: ['Abnormal Volume — RVOL & Turnover', 0.34],
  trend: ['VWAP Structure & Day Range', 0.28],
  momentum: ['Short-Timeframe Momentum — RSI 5m / 15m', 0.22],
  catalyst: ['Gap & Go — Catalyst Confirmation', 0.16],
  headroom: ['Headroom to the Daily Price Limit', 0.30],
  earliness: ['Earliness — Volume Ahead of Price', 0.28],
  fuel: ['Fuel — Relative Volume & Turnover', 0.26],
  structure: ['Structure — VWAP & Day Range', 0.16],
};

function renderLayers(pick) {
  const layers = pick.layers || {};
  return Object.keys(layers).map((key) => {
    const layer = layers[key];
    if (!layer || typeof layer !== 'object') return '';
    const [title, weight] = LAYER_META[key] || [key.replace(/^\w/, (c) => c.toUpperCase()), 0];
    return layerBlock(title, weight, layer);
  }).join('');
}

function renderPickDetail(pick) {
  const p = pick.plan;
  const warnings = (pick.warnings || []).length
    ? `<div class="pick-warnings">${pick.warnings.map((w) => `<div><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(w)}</div>`).join('')}</div>`
    : '';

  const headlines = (pick.headlines || []).length
    ? `<div class="pick-headlines"><h4>Headlines scored</h4>`
      + pick.headlines.map((h) => `<a href="${escapeHtml(h.link || '#')}" target="_blank" rel="noopener">${escapeHtml(h.title)} <span>${escapeHtml(h.source || '')}</span></a>`).join('')
      + '</div>'
    : '';

  const upcoming = (pick.upcoming || []).length
    ? `<div class="pick-headlines"><h4>Upcoming catalysts</h4>`
      + pick.upcoming.map((c) => `<div class="pick-cat">${escapeHtml(c.title)} <span>${c.daysAway}d — ${escapeHtml(c.type || '')}</span></div>`).join('')
      + '</div>'
    : '';

  return `
    <div class="pick-hero">
      <div class="pick-hero-left">
        <div class="pick-hero-sym">${escapeHtml(pick.symbol)}</div>
        <div class="pick-hero-price">${pick.price === null ? 'no quote' : EGP2.format(pick.price)} <small>${escapeHtml(pick.currency || 'EGP')}</small></div>
      </div>
      <div class="conviction-dial" style="--pct:${pick.conviction}">
        <div class="conviction-val">${pick.conviction}<small>%</small></div>
        <div class="conviction-lbl">conviction</div>
      </div>
      <div class="pick-hero-right">
        <div class="coverage-note">
          <span class="cov-num">${pick.dataCoverage}%</span>
          <span class="cov-lbl">data coverage</span>
          <p>How much of the four momentum legs had real intraday data behind it. A low figure means thin evidence, not a weak setup.</p>
        </div>
      </div>
    </div>

    <div class="plan-grid">
      <div class="plan-tile entry"><span>Entry</span><b>${p.entry}</b><small>${escapeHtml(p.horizon || 'intraday')}</small></div>
      <div class="plan-tile target"><span>Target</span><b>${p.target}</b><small>+${p.targetPct}%</small></div>
      <div class="plan-tile stop"><span>Stop-Loss</span><b>${p.stop}</b><small>${p.stopPct}%</small></div>
      <div class="plan-tile rr"><span>Reward : Risk</span><b>${p.riskReward} : 1</b><small>${p.atrPct !== null && p.atrPct !== undefined ? `ATR ${p.atrPct}%` : 'ATR n/a'}</small></div>
    </div>

    ${intradayStrip(pick)}
    ${p.note ? `<div class="plan-note"><i class="fa-solid fa-circle-info"></i> ${escapeHtml(p.note)}</div>` : ''}

    <div class="pick-actions">
      <div class="buy-size">
        <label for="pick-shares">Shares</label>
        <input type="number" id="pick-shares" min="1" step="1" value="100" inputmode="numeric">
      </div>
      <button type="button" class="btn btn-buy btn-oneclick" id="pick-buy"
              data-symbol="${escapeHtml(pick.symbol)}" data-price="${p.entry}">
        <i class="fa-solid fa-bolt"></i> [ 1-CLICK BUY ]
      </button>
      <span class="buy-note" id="pick-buy-note">Executes <code>stock_tracker.py buy</code> at the entry price and logs it to the journal.</span>
    </div>

    ${warnings}

    ${agentStrip(pick)}

    <div class="layer-scroll">
      ${renderLayers(pick)}

      ${pick.quant ? `
      <div class="q-header">
        <span>Full quantitative registry</span>
        <span class="q-header-cov">${pick.quant.measuredCount} of ${pick.quant.totalCount} metrics measured · ${pick.quant.coveragePct}% coverage</span>
      </div>
      <p class="q-header-note">Every metric in the specification is listed. Those without an EGX data source show the reason they cannot be computed rather than an estimated value — nothing here is inferred.</p>
      ${pick.quant.groups.map(quantGroupBlock).join('')}` : ''}

      ${headlines}
      ${upcoming}
    </div>
  `;
}

function selectPick(index) {
  if (!lastScanResult || !lastScanResult.picks[index]) return;
  picksActiveIndex = index;
  [...($('picks-tabs').children || [])].forEach((btn, i) => {
    btn.classList.toggle('active', i === index);
    btn.setAttribute('aria-selected', i === index ? 'true' : 'false');
  });
  $('picks-body').innerHTML = renderPickDetail(lastScanResult.picks[index]);
  $('picks-body').scrollTop = 0;
}

function showPicksModal(result) {
  lastScanResult = result;
  const picks = result.picks || [];
  if (!picks.length) return;

  const delay = result.feed && result.feed.feedDelayLabel;
  const isReal = delay === 'real-time' || !delay || delay === '0-min delayed';
  $('picks-sub').innerHTML =
    `${picks.length} intraday setup(s) · ${result.surgingCount} of ${result.universeSize} listings above `
    + `${result.criteria ? result.criteria.rvolTrigger : 3}x volume · scanned `
    + `${new Date(result.finishedAt).toLocaleTimeString()}`
    + (isReal
      ? ` <span class="badge" style="background:rgba(16,185,129,0.2); color:#10b981; border:1px solid rgba(16,185,129,0.4); font-weight:800; font-size:10px; padding:2px 6px; border-radius:4px; margin-left:6px;"><i class="fa-solid fa-bolt"></i> REAL-TIME ACTIVE</span>`
      : ` <span class="feed-delay-badge" title="EGX delayed feed — confirm live quote on broker book.">${escapeHtml(delay)}</span>`);
  $('picks-disclaimer').textContent = result.disclaimer || '';

  $('picks-tabs').innerHTML = picks.map((p, i) =>
    `<button type="button" role="tab" class="picks-tab${i === 0 ? ' active' : ''}" data-index="${i}" aria-selected="${i === 0}">`
    + `<span class="pt-sym">${escapeHtml(p.symbol)}</span>`
    + `<span class="pt-conv">${p.conviction}%</span>`
    + '</button>'
  ).join('');

  // Open the modal FIRST. Rendering the detail pane used to run before
  // this line, so any error in it meant the screen never appeared at all
  // and the scan looked like it had done nothing. Now a render fault
  // shows inside an open modal instead of swallowing the whole result.
  const modal = $('picks-modal');
  modal.hidden = false;
  requestAnimationFrame(() => modal.classList.add('open'));

  try {
    selectPick(0);
  } catch (err) {
    console.error('[picks] detail render failed:', err);
    const body = $('picks-body');
    if (body) {
      body.innerHTML = '<div class="empty-hint">This pick could not be rendered — '
        + escapeHtml(err.message) + '. The scan result itself is intact; see the terminal log above.</div>';
    }
  }
}

function hidePicksModal() {
  const modal = $('picks-modal');
  if (!modal) return;
  modal.classList.remove('open');
  setTimeout(() => { modal.hidden = true; }, 250);
}

async function oneClickBuy(button) {
  const symbol = button.dataset.symbol;
  const price = button.dataset.price;
  const sharesInput = $('pick-shares');
  const shares = Number(sharesInput && sharesInput.value);
  const note = $('pick-buy-note');

  if (!Number.isFinite(shares) || shares <= 0) {
    if (note) note.textContent = 'Enter a share count above zero.';
    return;
  }

  // This spends real money. An explicit confirmation naming the exact
  // order is the last thing between a stray click and a filled trade.
  const ok = window.confirm(
    `Execute BUY ${shares} ${symbol} at EGP ${price}?\n\n`
    + `Total: EGP ${(shares * Number(price)).toLocaleString('en-US')}\n\n`
    + 'This runs stock_tracker.py and writes to your trade journal.'
  );
  if (!ok) return;

  button.disabled = true;
  const original = button.innerHTML;
  button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Executing…';

  try {
    const result = await api('/api/trade/buy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol, shares, price }),
    });
    showToast(`Bought ${shares} ${symbol}`, 'success');
    if (note) note.textContent = result.reply || 'Order executed.';
    renderTradeJournal(result.journal);
    refreshPnl();
    refreshCharts();
    speak(`Order filled. ${shares} shares of ${symbol} at ${price} pounds.`);
  } catch (err) {
    showToast(err.message, 'error');
    if (note) note.textContent = err.message;
  } finally {
    button.disabled = false;
    button.innerHTML = original;
  }
}

// ============================================================
// CATALYSTS
// ============================================================
async function refreshCatalysts() {
  const list = $('catalyst-list');
  if (!list) return;
  try {
    const data = await api('/api/market/catalysts');
    const items = data.catalysts || [];
    if (!items.length) {
      list.innerHTML = '<div class="empty-hint">No catalysts on file. Add entries to <code>data/egx_catalysts.json</code>.</div>';
      return;
    }
    list.innerHTML = items.slice(0, 12).map((c) => {
      const when = c.daysAway === null ? 'undated'
        : c.past ? `${Math.abs(c.daysAway)}d ago`
          : c.daysAway === 0 ? 'today'
            : `in ${c.daysAway}d`;
      const urgency = c.past ? 'past' : c.daysAway <= 7 ? 'soon' : 'later';
      const type = String(c.type || 'event').toLowerCase();
      const icon = type.includes('earning') ? 'fa-file-invoice-dollar'
        : type.includes('dividend') ? 'fa-hand-holding-dollar'
          : 'fa-bullhorn';
      return `<div class="catalyst-item ${urgency}">`
        + `<i class="fa-solid ${icon}"></i>`
        + '<div class="cat-body">'
          + `<div class="cat-title">${escapeHtml(c.title || '(untitled)')}</div>`
          + `<div class="cat-meta"><span class="cat-sym">${escapeHtml(c.symbol || '—')}</span>`
          + `<span class="cat-type">${escapeHtml(c.type || 'event')}</span>`
          + `<span class="cat-when">${escapeHtml(c.date || '')} · ${when}</span></div>`
          + (c.note ? `<div class="cat-note">${escapeHtml(c.note)}</div>` : '')
        + '</div></div>';
    }).join('');
  } catch (err) {
    list.innerHTML = `<div class="empty-hint">Catalysts unavailable — ${escapeHtml(err.message)}</div>`;
  }
}

// ============================================================
// NEWS
// ============================================================
let newsFlashTimer = null;

function showNewsFlash(news) {
  const box = $('news-flash');
  if (!box) return;
  $('news-flash-title').textContent = news.title || '';
  $('news-flash-meta').textContent = [news.source, news.reason].filter(Boolean).join(' · ');
  const link = $('news-flash-link');
  if (news.link) {
    link.href = news.link;
    link.hidden = false;
  } else {
    link.hidden = true;
  }

  box.hidden = false;
  requestAnimationFrame(() => box.classList.add('show'));
  clearTimeout(newsFlashTimer);
  newsFlashTimer = setTimeout(hideNewsFlash, 20000);

  speak(`Market intercept. ${news.title}`);
  refreshNews();
}

function hideNewsFlash() {
  const box = $('news-flash');
  if (!box) return;
  box.classList.remove('show');
  setTimeout(() => { box.hidden = true; }, 300);
}

async function refreshNews() {
  const list = $('news-list');
  if (!list) return;
  try {
    const data = await api('/api/news');
    const items = data.items || [];
    if (!items.length) {
      list.innerHTML = '<div class="empty-hint">No headlines captured yet — the first poll runs shortly after startup.</div>';
      return;
    }
    list.innerHTML = items.slice(0, 12).map((n) => {
      const when = n.publishedAt || n.receivedAt;
      return `<a class="news-item${n.urgent ? ' urgent' : ''}" href="${escapeHtml(n.link || '#')}" target="_blank" rel="noopener">`
        + `<div class="news-title">${escapeHtml(n.title)}</div>`
        + `<div class="news-meta"><span>${escapeHtml(n.source || '')}</span>`
        + `<span>${when ? new Date(when).toLocaleString() : ''}</span></div>`
        + '</a>';
    }).join('');
  } catch (err) {
    list.innerHTML = `<div class="empty-hint">News unavailable — ${escapeHtml(err.message)}</div>`;
  }
}

// ============================================================
// WHATSAPP INCOMING
// ============================================================
let waFlashTimer = null;

function showWhatsappFlash(message) {
  const box = $('wa-flash');
  if (!box) return;
  $('wa-flash-from').textContent = message.from || 'Unknown sender';
  $('wa-flash-text').textContent = message.text || '';
  $('wa-flash-meta').textContent = [
    message.phone,
    message.timestamp ? new Date(message.timestamp).toLocaleTimeString() : '',
  ].filter(Boolean).join(' · ');

  box.hidden = false;
  requestAnimationFrame(() => box.classList.add('show'));
  clearTimeout(waFlashTimer);
  waFlashTimer = setTimeout(hideWhatsappFlash, 25000);

  speak(`Message from ${message.from}. ${message.text}`);
  if (typeof refreshWhatsapp === 'function') refreshWhatsapp();
}

function hideWhatsappFlash() {
  const box = $('wa-flash');
  if (!box) return;
  box.classList.remove('show');
  setTimeout(() => { box.hidden = true; }, 300);
}

async function loadAutoReply() {
  try {
    const cfg = await api('/api/whatsapp/autoreply');
    const toggle = $('wa-autoreply-toggle');
    const text = $('wa-autoreply-text');
    if (toggle) toggle.checked = !!cfg.enabled;
    if (text) text.value = cfg.message || '';
    const note = $('wa-autoreply-note');
    if (note) {
      note.textContent = cfg.enabled
        ? `Active — each sender is acknowledged at most once every ${cfg.cooldownMinutes} minutes.`
        : 'Off — incoming messages alert you but nothing is sent back automatically.';
    }
    const badge = $('wa-autoreply-badge');
    if (badge) badge.innerHTML = `<i class="fa-solid fa-reply"></i>Auto-reply ${cfg.enabled ? 'ON' : 'OFF'}`;
  } catch { /* panel simply shows its defaults */ }
}

async function saveAutoReply() {
  const toggle = $('wa-autoreply-toggle');
  const text = $('wa-autoreply-text');
  try {
    await api('/api/whatsapp/autoreply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: toggle && toggle.checked, message: text ? text.value : '' }),
    });
    showToast('Auto pre-reply saved', 'success');
    loadAutoReply();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ============================================================
// HARDWARE RELAYS
// ============================================================
async function refreshHardware() {
  const list = $('hardware-list');
  if (!list) return;
  try {
    const data = await api('/api/hardware/devices');
    const devices = data.devices || [];
    if (!devices.length) {
      list.innerHTML = `<div class="empty-hint">No devices registered. Add them to <code>${escapeHtml(data.configFile)}</code>.</div>`;
      return;
    }
    list.innerHTML = devices.map((d) => {
      const status = d.kind === 'serial'
        ? `<span class="hw-status serial">SERIAL ${escapeHtml(d.target)}</span>`
        : d.reachable
          ? `<span class="hw-status ok">LAN ${escapeHtml(d.target)}</span>`
          : `<span class="hw-status bad" title="Relay control is restricted to private LAN addresses">NOT A LAN ADDRESS</span>`;
      const pins = (d.pins || []).map((p) => `
        <div class="hw-pin">
          <span class="hw-pin-label">${escapeHtml(p.label || p.pin)}</span>
          <span class="hw-pin-id">${escapeHtml(p.pin)}</span>
          <div class="hw-switch">
            <button type="button" class="hw-btn on" data-device="${escapeHtml(d.id)}" data-pin="${escapeHtml(p.pin)}" data-state="on">ON</button>
            <button type="button" class="hw-btn off" data-device="${escapeHtml(d.id)}" data-pin="${escapeHtml(p.pin)}" data-state="off">OFF</button>
          </div>
        </div>`).join('');
      return `<div class="hw-device">`
        + `<div class="hw-head"><i class="fa-solid fa-microchip"></i><strong>${escapeHtml(d.name)}</strong>${status}</div>`
        + `<div class="hw-pins">${pins || '<div class="empty-hint">No pins declared.</div>'}</div>`
        + '</div>';
    }).join('');
  } catch (err) {
    list.innerHTML = `<div class="empty-hint">Hardware unavailable — ${escapeHtml(err.message)}</div>`;
  }
}

async function fireRelay(button) {
  const { device, pin, state } = button.dataset;
  const group = button.parentElement;
  button.disabled = true;
  try {
    const result = await api('/api/hardware/relay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: device, pin, state }),
    });
    // Reflect the commanded state only after the device confirmed it.
    if (group) {
      [...group.querySelectorAll('.hw-btn')].forEach((b) => b.classList.toggle('active', b.dataset.state === state));
    }
    showToast(result.reply || 'Relay switched', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    button.disabled = false;
  }
}

// ============================================================
// BACKUP & RESTORE
// ============================================================
async function refreshBackups() {
  const list = $('backup-list');
  if (!list) return;
  try {
    const data = await api('/api/system/backups');
    const backups = data.backups || [];
    if (!backups.length) {
      list.innerHTML = '<div class="empty-hint">No snapshots yet. A nightly one is taken at 03:00.</div>';
      return;
    }
    list.innerHTML = backups.slice(0, 12).map((b) => `
      <div class="backup-item">
        <div class="backup-info">
          <span class="backup-name">${escapeHtml(b.name)}</span>
          <span class="backup-meta">${escapeHtml(b.label)} · ${b.fileCount} file(s)${b.bytes ? ` · ${(b.bytes / 1024).toFixed(1)} KB` : ''}${b.hasZip ? ' · zip' : ''}</span>
          <span class="backup-date">${new Date(b.createdAt).toLocaleString()}</span>
        </div>
        <button type="button" class="btn btn-ghost btn-sm backup-restore" data-name="${escapeHtml(b.name)}" data-files="${b.fileCount}">
          <i class="fa-solid fa-rotate-left"></i> Restore
        </button>
      </div>`).join('');
  } catch (err) {
    list.innerHTML = `<div class="empty-hint">Backups unavailable — ${escapeHtml(err.message)}</div>`;
  }
}

async function createBackupNow(button) {
  button.disabled = true;
  try {
    const result = await api('/api/system/backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'manual' }),
    });
    showToast(`Backed up ${result.backup.files} file(s)`, 'success');
    refreshBackups();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    button.disabled = false;
  }
}

async function restoreBackup(button) {
  const name = button.dataset.name;
  const files = button.dataset.files;
  const ok = window.confirm(
    `Restore ${files} file(s) from ${name}?\n\n`
    + 'Every current data file it contains will be overwritten.\n'
    + 'A pre-restore snapshot is taken automatically, so this is reversible.'
  );
  if (!ok) return;

  button.disabled = true;
  try {
    const result = await api('/api/system/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    showToast(result.reply, 'success');
    refreshBackups();
    // Everything on screen may now be stale.
    if (typeof refreshJournal === 'function') refreshJournal();
    if (typeof refreshExpenses === 'function') refreshExpenses();
    if (typeof refreshAlarms === 'function') refreshAlarms();
    refreshPnl();
    refreshCatalysts();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    button.disabled = false;
  }
}

// ============================================================
// MARKET OPEN WAKE-UP
// ============================================================
function onMarketOpen(msg) {
  showToast('EGX MARKET OPEN — loading interfaces', 'success');
  activateTab('stock');
  speak(msg.greeting);

  if (msg.pnl) renderPnl(msg.pnl);
  refreshTicker();
  refreshCharts();
  refreshCatalysts();

  setScanBadge('processing', 'AUDIT QUEUED');
  scanLine('Market open — 360° deep audit starting automatically.', 'active');
}

// ============================================================
// RUMBLE PANEL (inside the unified Trading Hub)
// ============================================================
async function initHubRumble() {
  const frame = $('hub-rumble-frame');
  if (!frame) return;
  let url = 'https://therumble.app/home';
  try {
    const cfg = await api('/api/market/config');
    if (cfg.frames && cfg.frames.right) url = cfg.frames.right;
  } catch { /* default stands */ }
  frame.src = url;

  try {
    const status = await api('/api/rumble/cast-status');
    const badge = $('hub-rumble-badge');
    const veil = $('hub-rumble-veil');
    if (badge) badge.textContent = status.authenticated ? `synced · ${status.cookieCount} cookies` : 'not signed in';
    if (veil) veil.hidden = !!status.authenticated;
  } catch { /* leave the veil hidden */ }
}

// ============================================================
// REMOTE UI CONTROL — the AI driving the site
// ============================================================
function handleUiCommand(msg) {
  if (msg.action === 'switch-tab' && msg.tab) {
    activateTab(msg.tab);
    showToast(`Fahd switched to the ${msg.tab} tab`, 'info');
  }
}

function handleVaultChanged(msg) {
  // A chat command edited a database — refresh whatever displays it.
  const map = {
    trade_journal: () => { if (typeof refreshJournal === 'function') refreshJournal(); refreshPnl(); refreshCharts(); },
    expenses_db: () => { if (typeof refreshExpenses === 'function') refreshExpenses(); },
    calendar_db: () => { if (typeof refreshAlarms === 'function') refreshAlarms(); },
    whatsapp_chats: () => { if (typeof refreshWhatsapp === 'function') refreshWhatsapp(); },
    pc_activity: () => { if (typeof refreshPcActivity === 'function') refreshPcActivity(); },
    egx_catalysts: refreshCatalysts,
    hardware_devices: refreshHardware,
  };
  const fn = map[msg.vault];
  if (fn) fn();
  showToast(`${msg.vault} ${msg.action === 'delete' ? 'row deleted' : msg.action === 'clear' ? 'cleared' : 'updated'}`, 'info');
}

// ============================================================
// HEADER VOICE COMMAND
//
// Reuses the existing recognition plumbing where it exists, but keeps
// its own instance so dictating into the chat box and issuing a global
// command never fight over one recogniser.
// ============================================================
let hudRecognition = null;
let hudListening = false;

function initHudMic() {
  const btn = $('hud-mic');
  if (!btn) return;

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    btn.classList.add('unavailable');
    btn.title = 'Speech recognition is unavailable in this browser (or this page is not on HTTPS).';
    btn.addEventListener('click', () => {
      showToast('Voice input needs Chrome/Edge on HTTPS or localhost.', 'error');
    });
    return;
  }

  btn.addEventListener('click', () => {
    if (hudListening) {
      try { hudRecognition.stop(); } catch { /* already stopping */ }
      return;
    }

    hudRecognition = new Recognition();
    hudRecognition.lang = document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US';
    hudRecognition.interimResults = false;
    hudRecognition.maxAlternatives = 1;
    hudRecognition.continuous = false;

    hudRecognition.onstart = () => {
      hudListening = true;
      btn.classList.add('listening');
      showToast('Listening…', 'info');
    };

    hudRecognition.onresult = async (evt) => {
      const text = (evt.results[0] && evt.results[0][0] && evt.results[0][0].transcript || '').trim();
      if (!text) return;
      showToast(`Heard: "${text}"`, 'info');
      // Routed through the same chat endpoint as typed input, so a spoken
      // sentence can reach every deterministic command parser.
      if (typeof sendChat === 'function') {
        sendChat(text, { speakReply: true, voiceMode: true });
      }
    };

    hudRecognition.onerror = (evt) => {
      const reason = evt.error === 'not-allowed'
        ? 'Microphone permission was denied.'
        : evt.error === 'no-speech'
          ? 'I did not catch anything.'
          : `Recognition error: ${evt.error}`;
      showToast(reason, 'error');
    };

    hudRecognition.onend = () => {
      hudListening = false;
      btn.classList.remove('listening');
    };

    try {
      hudRecognition.start();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

// ============================================================
// WIRING
// ============================================================
function initJarvisMarket() {
  // --- scanner ---
  const runBtn = $('btn-run-scan');
  if (runBtn) runBtn.addEventListener('click', () => runMarketScan('manual'));
  const lastBtn = $('btn-last-scan');
  if (lastBtn) lastBtn.addEventListener('click', () => loadLastScan({ openModal: true }));

  // --- track record ---
  const scBtn = $('btn-refresh-scorecard');
  if (scBtn) scBtn.addEventListener('click', () => loadScorecard({ refresh: true }));
  loadScorecard();

  // --- radial core --- draw immediately so the HUD is never blank, then
  // fill it in from the last scan without opening the picks modal.
  renderHudCore();
  loadLastScan({ openModal: false }).catch(() => {});

  // --- picks modal ---
  const picksClose = $('picks-close');
  if (picksClose) picksClose.addEventListener('click', hidePicksModal);
  const picksModal = $('picks-modal');
  if (picksModal) {
    picksModal.addEventListener('click', (e) => { if (e.target === picksModal) hidePicksModal(); });
  }
  const picksTabs = $('picks-tabs');
  if (picksTabs) {
    picksTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.picks-tab');
      if (tab) selectPick(Number(tab.dataset.index));
    });
  }
  const picksBody = $('picks-body');
  if (picksBody) {
    // Delegated: the buy button is re-rendered on every pick switch.
    picksBody.addEventListener('click', (e) => {
      const buy = e.target.closest('#pick-buy');
      if (buy) oneClickBuy(buy);
    });
  }

  // --- ticker ---
  const tickerRefresh = $('egx-ticker-refresh');
  if (tickerRefresh) tickerRefresh.addEventListener('click', refreshTicker);

  // --- charts / catalysts / news ---
  const chartsRefresh = $('charts-refresh');
  if (chartsRefresh) chartsRefresh.addEventListener('click', refreshCharts);
  const catRefresh = $('catalyst-refresh');
  if (catRefresh) catRefresh.addEventListener('click', refreshCatalysts);
  const newsRefreshBtn = $('news-refresh');
  if (newsRefreshBtn) {
    newsRefreshBtn.addEventListener('click', async () => {
      newsRefreshBtn.disabled = true;
      try {
        const r = await api('/api/news/refresh', { method: 'POST' });
        showToast(`Polled feeds — ${r.fresh} new headline(s)`, 'success');
        refreshNews();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        newsRefreshBtn.disabled = false;
      }
    });
  }

  const newsClose = $('news-flash-close');
  if (newsClose) newsClose.addEventListener('click', hideNewsFlash);
  const waClose = $('wa-flash-close');
  if (waClose) waClose.addEventListener('click', hideWhatsappFlash);

  // --- rumble panel ---
  const rumbleReload = $('hub-rumble-reload');
  if (rumbleReload) {
    rumbleReload.addEventListener('click', () => {
      const frame = $('hub-rumble-frame');
      if (frame) frame.src = frame.src;
    });
  }
  const rumblePop = $('hub-rumble-pop');
  if (rumblePop) {
    rumblePop.addEventListener('click', () => {
      const frame = $('hub-rumble-frame');
      if (frame && frame.src) window.open(frame.src, '_blank', 'noopener');
    });
  }
  const rumbleSync = $('hub-rumble-sync');
  if (rumbleSync) {
    rumbleSync.addEventListener('click', () => {
      // The sync modal lives on the Rumble tab; send the user there.
      activateTab('rumble');
      const modal = $('rumble-modal');
      if (modal) modal.hidden = false;
    });
  }

  // --- hardware ---
  const hwRefresh = $('hardware-refresh');
  if (hwRefresh) hwRefresh.addEventListener('click', refreshHardware);
  const hwList = $('hardware-list');
  if (hwList) {
    hwList.addEventListener('click', (e) => {
      const btn = e.target.closest('.hw-btn');
      if (btn) fireRelay(btn);
    });
  }

  // --- backups ---
  const backupBtn = $('btn-backup-now');
  if (backupBtn) backupBtn.addEventListener('click', () => createBackupNow(backupBtn));
  const backupRefresh = $('backup-refresh');
  if (backupRefresh) backupRefresh.addEventListener('click', refreshBackups);
  const backupList = $('backup-list');
  if (backupList) {
    backupList.addEventListener('click', (e) => {
      const btn = e.target.closest('.backup-restore');
      if (btn) restoreBackup(btn);
    });
  }

  // --- whatsapp auto-reply ---
  const arSave = $('wa-autoreply-save');
  if (arSave) arSave.addEventListener('click', saveAutoReply);

  // --- header mic ---
  initHudMic();

  // --- escape closes the overlays ---
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (picksModal && !picksModal.hidden) hidePicksModal();
    hideNewsFlash();
    hideWhatsappFlash();
  });

  // --- first paint ---
  refreshTicker();
  refreshPnl();
  refreshCharts();
  refreshCatalysts();
  refreshNews();
  refreshHardware();
  refreshBackups();
  loadAutoReply();
  initHubRumble();
  loadLastScan({ openModal: false });

  // The server pushes P&L every 60s over the socket; these polls are the
  // fallback for a dropped connection, visibility-aware.
  registerSmartPoll(refreshTicker, 90 * 1000, 180 * 1000);
  registerSmartPoll(refreshPnl, 120 * 1000, 300 * 1000);
  registerSmartPoll(refreshCatalysts, 10 * 60 * 1000, 20 * 60 * 1000);
  registerSmartPoll(refreshNews, 5 * 60 * 1000, 15 * 60 * 1000);
}

initJarvisMarket();

// ============================================================
// SMART CALENDAR
//
// Four views over one event array. The server owns the data and
// broadcasts every mutation, so this never polls — it re-fetches when
// told to and re-renders from the same in-memory list.
// ============================================================
const CAL = {
  view: 'month',
  cursor: new Date(),          // which month/week/day is on screen
  events: [],
  categories: [],
  today: null,
  timezone: 'Africa/Cairo',
  search: '',
  filter: '',
};

const CAL_CAT_CLASS = {
  Trading: 'cat-trading',
  Personal: 'cat-personal',
  Meeting: 'cat-meeting',
  Reminder: 'cat-reminder',
  'WhatsApp Auto-Created': 'cat-whatsapp',
};

const calPad = (n) => String(n).padStart(2, '0');
const calISO = (d) => `${d.getFullYear()}-${calPad(d.getMonth() + 1)}-${calPad(d.getDate())}`;
const calParse = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d); };
const CAL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// EGX weeks run Sunday-first, matching the trading week.
const CAL_DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function calVisible() {
  const q = CAL.search.trim().toLowerCase();
  return CAL.events.filter((e) => {
    if (CAL.filter && e.category !== CAL.filter) return false;
    if (!q) return true;
    return `${e.title} ${e.description || ''} ${e.location || ''} ${e.sender || ''}`.toLowerCase().includes(q);
  });
}

function calEventsOn(iso) {
  return calVisible().filter((e) => e.date === iso)
    .sort((a, b) => String(a.start).localeCompare(String(b.start)));
}

async function refreshCalendar({ silent = false } = {}) {
  try {
    const data = await api('/api/calendar/events');
    CAL.events = data.events || [];
    CAL.categories = data.categories || [];
    CAL.priorities = data.priorities || ['low', 'normal', 'high', 'critical'];
    CAL.statuses = data.statuses || ['confirmed', 'tentative', 'done', 'cancelled'];
    CAL.repeats = data.repeats || ['none'];
    CAL.conflicts = data.conflicts || [];
    CAL.today = data.today;
    CAL.timezone = data.timezone || CAL.timezone;
    const tzEl = $('cal-tz');
    if (tzEl) tzEl.textContent = CAL.timezone;
    const countEl = $('cal-count');
    if (countEl) countEl.textContent = `${CAL.events.length} event${CAL.events.length === 1 ? '' : 's'}`;
    calSyncCategorySelects();
    renderConflicts();
    renderCalendar();
  } catch (err) {
    if (!silent) {
      const body = $('cal-body');
      if (body) body.innerHTML = `<div class="empty-hint">Calendar unavailable — ${escapeHtml(err.message)}</div>`;
    }
  }
}

function calFill(el, values, labeller) {
  if (!el || el.options.length) return;
  values.forEach((v) => {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = labeller ? labeller(v) : v;
    el.appendChild(o);
  });
}

function calSyncCategorySelects() {
  const filter = $('cal-filter');
  if (filter && filter.options.length <= 1) {
    CAL.categories.forEach((c) => {
      const o = document.createElement('option');
      o.value = c; o.textContent = c;
      filter.appendChild(o);
    });
  }
  calFill($('cal-f-category'), CAL.categories);
  calFill($('cal-f-priority'), CAL.priorities, (v) => v.replace(/^\w/, (c) => c.toUpperCase()));
  calFill($('cal-f-status'), CAL.statuses, (v) => v.replace(/^\w/, (c) => c.toUpperCase()));
  calFill($('cal-f-repeat'), CAL.repeats, (v) => ({
    none: 'Does not repeat',
    daily: 'Every day',
    weekdays: 'Weekdays (Sun–Thu)',
    'trading-days': 'EGX trading days',
    weekly: 'Every week',
    biweekly: 'Every 2 weeks',
    monthly: 'Every month',
    yearly: 'Every year',
  }[v] || v));
}

// A double-booking you find out about on the day is a scheduling failure,
// so overlaps are surfaced above the grid rather than left to be spotted.
function renderConflicts() {
  const box = $('cal-conflicts');
  if (!box) return;
  const rows = CAL.conflicts || [];
  if (!rows.length) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> `
    + `<b>${rows.length} scheduling conflict${rows.length === 1 ? '' : 's'}:</b> `
    + rows.slice(0, 3).map((c) => `${escapeHtml(c.a)} overlaps ${escapeHtml(c.b)} on ${escapeHtml(c.date)} at ${escapeHtml(c.at)}`).join(' · ')
    + (rows.length > 3 ? ` · +${rows.length - 3} more` : '');
}

// ---------- views ----------
function calChip(e) {
  const cls = CAL_CAT_CLASS[e.category] || 'cat-personal';
  const state = e.status === 'cancelled' ? ' is-cancelled'
    : e.status === 'done' ? ' is-done'
      : e.status === 'tentative' ? ' is-tentative' : '';
  const prio = e.priority === 'critical' || e.priority === 'high' ? ' is-urgent' : '';
  const marks = (e.repeat && e.repeat !== 'none' ? '<i class="fa-solid fa-repeat cal-mk"></i>' : '')
    + (Number.isFinite(e.reminderMinutes) ? '<i class="fa-solid fa-bell cal-mk"></i>' : '')
    + ((e.attendees || []).length ? '<i class="fa-solid fa-user-group cal-mk"></i>' : '');
  const tip = [
    e.title,
    e.allDay ? 'All day' : `${e.start}–${e.end}`,
    e.category,
    e.priority && e.priority !== 'normal' ? `priority: ${e.priority}` : '',
    e.status && e.status !== 'confirmed' ? `status: ${e.status}` : '',
    (e.attendees || []).length ? `with ${e.attendees.join(', ')}` : '',
    e.location || '',
  ].filter(Boolean).join(' · ');

  return `<button type="button" class="cal-chip ${cls}${state}${prio}" data-event-id="${escapeHtml(String(e.id))}" title="${escapeHtml(tip)}">`
    + `<span class="cal-chip-time">${e.allDay ? 'all&nbsp;day' : escapeHtml(e.start)}</span>`
    + `<span class="cal-chip-title">${escapeHtml(e.title)}</span>`
    + (marks ? `<span class="cal-chip-marks">${marks}</span>` : '')
    + '</button>';
}

function renderMonth() {
  const y = CAL.cursor.getFullYear();
  const m = CAL.cursor.getMonth();
  $('cal-title').textContent = `${CAL_MONTHS[m]} ${y}`;

  const first = new Date(y, m, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());        // back up to the Sunday
  const cells = [];

  for (let i = 0; i < 42; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const iso = calISO(d);
    const outside = d.getMonth() !== m;
    const isToday = iso === CAL.today;
    const evs = calEventsOn(iso);
    cells.push(
      `<div class="cal-cell${outside ? ' outside' : ''}${isToday ? ' today' : ''}" data-date="${iso}">`
      + `<div class="cal-cell-num">${d.getDate()}</div>`
      + `<div class="cal-cell-events">${evs.slice(0, 3).map(calChip).join('')}`
      + (evs.length > 3 ? `<span class="cal-more">+${evs.length - 3} more</span>` : '')
      + '</div></div>'
    );
  }

  return `<div class="cal-grid-head">${CAL_DOW.map((d) => `<span>${d}</span>`).join('')}</div>`
    + `<div class="cal-grid">${cells.join('')}</div>`;
}

function calWeekStart(d) {
  const s = new Date(d);
  s.setDate(d.getDate() - d.getDay());
  return s;
}

function renderWeek() {
  const start = calWeekStart(CAL.cursor);
  const end = new Date(start); end.setDate(start.getDate() + 6);
  $('cal-title').textContent = `${CAL_MONTHS[start.getMonth()].slice(0, 3)} ${start.getDate()} – ${CAL_MONTHS[end.getMonth()].slice(0, 3)} ${end.getDate()}, ${end.getFullYear()}`;

  const cols = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const iso = calISO(d);
    const evs = calEventsOn(iso);
    cols.push(
      `<div class="cal-wcol${iso === CAL.today ? ' today' : ''}" data-date="${iso}">`
      + `<div class="cal-wcol-head"><b>${CAL_DOW[d.getDay()]}</b><span>${d.getDate()}</span></div>`
      + `<div class="cal-wcol-body">${evs.map(calChip).join('') || '<span class="cal-empty">—</span>'}</div>`
      + '</div>'
    );
  }
  return `<div class="cal-week">${cols.join('')}</div>`;
}

function renderDay() {
  const iso = calISO(CAL.cursor);
  $('cal-title').textContent = `${CAL_DOW[CAL.cursor.getDay()]}, ${CAL.cursor.getDate()} ${CAL_MONTHS[CAL.cursor.getMonth()]} ${CAL.cursor.getFullYear()}`;
  const evs = calEventsOn(iso);

  // An hour rail from 07:00 to 22:00 — the hours an EGX day actually
  // spans, rather than a full 24 that is mostly blank.
  const rows = [];
  for (let h = 7; h <= 22; h += 1) {
    const hh = calPad(h);
    const inHour = evs.filter((e) => e.start.slice(0, 2) === hh);
    rows.push(
      `<div class="cal-hour" data-date="${iso}" data-hour="${hh}:00">`
      + `<span class="cal-hour-label">${hh}:00</span>`
      + `<div class="cal-hour-body">${inHour.map(calChip).join('')}</div>`
      + '</div>'
    );
  }
  return `<div class="cal-day">${rows.join('')}</div>`;
}

function renderAgenda() {
  $('cal-title').textContent = 'Agenda — upcoming';
  const from = CAL.today || calISO(new Date());
  const rows = calVisible().filter((e) => e.date >= from)
    .sort((a, b) => (a.date === b.date ? a.start.localeCompare(b.start) : a.date.localeCompare(b.date)));
  if (!rows.length) return '<div class="empty-hint">Nothing scheduled from today onward.</div>';

  let lastDate = null;
  const out = [];
  for (const e of rows) {
    if (e.date !== lastDate) {
      lastDate = e.date;
      const d = calParse(e.date);
      const rel = e.date === CAL.today ? ' (today)' : '';
      out.push(`<div class="cal-agenda-day">${CAL_DOW[d.getDay()]} ${d.getDate()} ${CAL_MONTHS[d.getMonth()]}${rel}</div>`);
    }
    const cls = CAL_CAT_CLASS[e.category] || 'cat-personal';
    out.push(
      `<button type="button" class="cal-agenda-row ${cls}" data-event-id="${escapeHtml(String(e.id))}">`
      + `<span class="cal-ag-time">${escapeHtml(e.start)}–${escapeHtml(e.end)}</span>`
      + `<span class="cal-ag-title">${escapeHtml(e.title)}</span>`
      + `<span class="cal-ag-cat">${escapeHtml(e.category)}</span>`
      + (e.location ? `<span class="cal-ag-loc">${escapeHtml(e.location)}</span>` : '')
      + '</button>'
    );
  }
  return `<div class="cal-agenda">${out.join('')}</div>`;
}

function renderCalendar() {
  const body = $('cal-body');
  if (!body) return;
  body.innerHTML = CAL.view === 'month' ? renderMonth()
    : CAL.view === 'week' ? renderWeek()
      : CAL.view === 'day' ? renderDay()
        : renderAgenda();
}

// ---------- modal ----------
function openCalModal(event, presetDate, presetTime) {
  const isEdit = Boolean(event);
  // Editing any occurrence of a series edits the master row, so the
  // change applies to the whole series rather than silently to one day.
  const rootId = isEdit ? (event.occurrenceOf ?? event.id) : '';

  $('cal-modal-title').textContent = isEdit
    ? (event.isOccurrence ? 'Edit Series' : 'Edit Event')
    : 'New Event';
  $('cal-f-id').value = rootId;
  $('cal-f-title').value = isEdit ? event.title : '';
  $('cal-f-date').value = isEdit ? (event.occurrenceOf ? '' : event.date) || event.date : (presetDate || CAL.today || calISO(new Date()));
  $('cal-f-start').value = isEdit ? event.start : (presetTime || '09:00');
  $('cal-f-end').value = isEdit ? event.end : addHourStr(presetTime || '09:00');
  $('cal-f-allday').checked = isEdit ? Boolean(event.allDay) : false;
  $('cal-f-category').value = isEdit ? event.category : 'Personal';
  $('cal-f-priority').value = isEdit ? (event.priority || 'normal') : 'normal';
  $('cal-f-status').value = isEdit ? (event.status || 'confirmed') : 'confirmed';
  $('cal-f-repeat').value = isEdit ? (event.repeat || 'none') : 'none';
  $('cal-f-until').value = isEdit ? (event.repeatUntil || '') : '';
  $('cal-f-remind').value = isEdit && event.reminderMinutes !== null && event.reminderMinutes !== undefined
    ? String(event.reminderMinutes) : '';
  $('cal-f-attendees').value = isEdit ? (event.attendees || []).join(', ') : '';
  $('cal-f-location').value = isEdit ? (event.location || '') : '';
  $('cal-f-desc').value = isEdit ? (event.description || '') : '';
  $('cal-delete').hidden = !isEdit;
  $('cal-form-status').textContent = event && event.isOccurrence
    ? 'This is one occurrence of a repeating event — saving updates the whole series.' : '';
  calToggleAllDay();
  $('cal-modal').hidden = false;
  setTimeout(() => $('cal-f-title').focus(), 40);
}

// All-day events have no meaningful start/end, so the inputs are disabled
// rather than left to collect values that get overwritten server-side.
function calToggleAllDay() {
  const on = $('cal-f-allday')?.checked;
  ['cal-f-start', 'cal-f-end'].forEach((id) => {
    const el = $(id);
    if (el) { el.disabled = !!on; el.style.opacity = on ? 0.4 : 1; }
  });
}

function addHourStr(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return `${calPad((h + 1) % 24)}:${calPad(m || 0)}`;
}

function closeCalModal() { $('cal-modal').hidden = true; }

async function saveCalEvent(e) {
  e.preventDefault();
  const id = $('cal-f-id').value;
  const remind = $('cal-f-remind').value;
  const payload = {
    title: $('cal-f-title').value.trim(),
    date: $('cal-f-date').value,
    start: $('cal-f-start').value,
    end: $('cal-f-end').value,
    allDay: $('cal-f-allday').checked,
    category: $('cal-f-category').value,
    priority: $('cal-f-priority').value,
    status: $('cal-f-status').value,
    repeat: $('cal-f-repeat').value,
    repeatUntil: $('cal-f-until').value || null,
    reminderMinutes: remind === '' ? null : Number(remind),
    attendees: $('cal-f-attendees').value.split(',').map((s) => s.trim()).filter(Boolean),
    location: $('cal-f-location').value.trim(),
    description: $('cal-f-desc').value.trim(),
  };
  if (!payload.title) { $('cal-form-status').textContent = 'Title is required.'; return; }

  $('cal-form-status').textContent = 'Saving…';
  try {
    await api(id ? `/api/calendar/events/${id}` : '/api/calendar/events', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    closeCalModal();
    showToast(id ? 'Event updated' : 'Event added', 'success');
    // The socket broadcast refreshes every device including this one.
  } catch (err) {
    $('cal-form-status').textContent = err.message;
  }
}

async function deleteCalEvent() {
  const id = $('cal-f-id').value;
  if (!id) return;
  const title = $('cal-f-title').value;
  if (!confirm(`Delete "${title}"?`)) return;
  try {
    await api(`/api/calendar/events/${id}`, { method: 'DELETE' });
    closeCalModal();
    showToast('Event deleted', 'info');
  } catch (err) {
    $('cal-form-status').textContent = err.message;
  }
}

// ---------- wiring ----------
function initCalendar() {
  if (!$('cal-body')) return;

  $('cal-prev')?.addEventListener('click', () => { calStep(-1); });
  $('cal-next')?.addEventListener('click', () => { calStep(1); });
  $('cal-today')?.addEventListener('click', () => { CAL.cursor = new Date(); renderCalendar(); });

  document.querySelectorAll('.cal-view-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      CAL.view = btn.dataset.view;
      document.querySelectorAll('.cal-view-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      renderCalendar();
    });
  });

  $('cal-search')?.addEventListener('input', (e) => { CAL.search = e.target.value; renderCalendar(); });
  $('cal-filter')?.addEventListener('change', (e) => { CAL.filter = e.target.value; renderCalendar(); });
  $('cal-f-allday')?.addEventListener('change', calToggleAllDay);
  $('cal-add')?.addEventListener('click', () => openCalModal(null));
  $('cal-modal-close')?.addEventListener('click', closeCalModal);
  $('cal-form')?.addEventListener('submit', saveCalEvent);
  $('cal-delete')?.addEventListener('click', deleteCalEvent);
  $('cal-modal')?.addEventListener('click', (e) => { if (e.target.id === 'cal-modal') closeCalModal(); });

  // One delegated handler covers every view: a chip opens its event, an
  // empty cell or hour slot opens a pre-filled new-event form.
  $('cal-body').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-event-id]');
    if (chip) {
      const ev = CAL.events.find((x) => String(x.id) === chip.dataset.eventId);
      if (ev) openCalModal(ev);
      return;
    }
    const hour = e.target.closest('[data-hour]');
    if (hour) { openCalModal(null, hour.dataset.date, hour.dataset.hour); return; }
    const cell = e.target.closest('[data-date]');
    if (cell) openCalModal(null, cell.dataset.date);
  });

  refreshCalendar();
}

function calStep(dir) {
  if (CAL.view === 'month') CAL.cursor.setMonth(CAL.cursor.getMonth() + dir);
  else if (CAL.view === 'week') CAL.cursor.setDate(CAL.cursor.getDate() + 7 * dir);
  else if (CAL.view === 'day') CAL.cursor.setDate(CAL.cursor.getDate() + dir);
  else CAL.cursor.setMonth(CAL.cursor.getMonth() + dir);
  renderCalendar();
}

// The HUD banner for a WhatsApp-detected event, plus the spoken line.
function showCalendarAutoEvent(msg) {
  const ev = msg.event || {};
  showToast(`${msg.headline || 'NEW CALENDAR EVENT'} — ${ev.title || ''}`, 'success');

  const banner = document.createElement('div');
  banner.className = 'cal-auto-banner';
  banner.innerHTML = `<i class="fa-solid fa-calendar-check"></i>`
    + `<div><b>[ ${escapeHtml(msg.headline || 'NEW CALENDAR EVENT DETECTED FROM WHATSAPP')} ]</b>`
    + `<span>${escapeHtml(ev.title || '')} — ${escapeHtml(ev.date || '')} at ${escapeHtml(ev.start || '')}`
    + (ev.sender ? ` · from ${escapeHtml(ev.sender)}` : '') + '</span></div>';
  document.body.appendChild(banner);
  requestAnimationFrame(() => banner.classList.add('show'));
  setTimeout(() => {
    banner.classList.remove('show');
    setTimeout(() => banner.remove(), 400);
  }, 9000);

  if (msg.speak) speak(msg.speak);
  refreshCalendar({ silent: true });
}

// Calendar boots with the rest of the dashboard.
initCalendar();

// ============================================================
// AI PROVIDER PICKER — which model answers you
// ============================================================
async function loadAiProviders() {
  const sel = $('ai-provider');
  if (!sel) return;
  try {
    const data = await api('/api/ai/providers');
    sel.innerHTML = '';
    (data.providers || []).forEach((p) => {
      const o = document.createElement('option');
      o.value = p.id;
      // An unconfigured provider stays visible but unselectable, so it is
      // obvious one exists and only needs a key.
      o.textContent = p.configured ? `${p.label} · ${p.model}` : `${p.label} — no key`;
      o.disabled = !p.configured;
      if (p.active) o.selected = true;
      sel.appendChild(o);
    });
    sel.title = `Answering with ${data.active}. Falls back automatically if that account fails: ${(data.autoFallback || []).join(' → ')}`;
  } catch {
    sel.innerHTML = '<option>AI unavailable</option>';
  }
}

$('ai-provider')?.addEventListener('change', async (e) => {
  const provider = e.target.value;
  try {
    const d = await api('/api/ai/provider', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider }),
    });
    showToast(`Now talking to ${d.label} (${d.model})`, 'success');
  } catch (err) {
    showToast(`Could not switch: ${err.message}`, 'error');
    loadAiProviders();
  }
});

loadAiProviders();

// A calendar reminder reaching this device: speak it. The full-screen
// alarm itself arrives separately as a `big-alarm`, reusing the focus
// timer's overlay so a reminder cannot be missed.
function onCalendarReminder(msg) {
  if (msg && msg.speak) speak(msg.speak);
  refreshCalendar({ silent: true });
}

// ============================================================
// PWA ENGINE & APPLICATION HUB (PC / OTHER PC / PHONE)
// ============================================================
let deferredInstallPrompt = null;
let currentAppServerUrl = window.location.origin;

// 1. Register Service Worker for offline capability & PWA installability
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((reg) => {
        console.log('[PWA] Service Worker registered with scope:', reg.scope);
      })
      .catch((err) => {
        console.warn('[PWA] Service Worker registration failed:', err);
      });
  });
}

// 2. Capture PWA beforeinstallprompt event
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = $('btn-trigger-pwa-install');
  if (btn) {
    btn.classList.add('pulse');
    btn.innerHTML = '<i class="fa-solid fa-download"></i> <span>Install as Windows App (1-Click)</span>';
  }
  const topbarAppBtn = $('btn-app-modal');
  if (topbarAppBtn) {
    topbarAppBtn.classList.add('has-install-prompt');
  }
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  showToast('THOTH_AI installed successfully as a desktop app!', 'success');
  const btn = $('btn-trigger-pwa-install');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-check"></i> <span>App Installed</span>';
  }
});

// 3. Modal open / close handlers
function openAppModal(defaultTab = 'pc') {
  const modal = $('modal-app-install');
  if (!modal) return;
  modal.hidden = false;
  modal.style.display = 'flex';
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  switchAppTab(defaultTab);
  refreshAppHubInfo();
}

function closeAppModal() {
  const modal = $('modal-app-install');
  if (!modal) return;
  modal.hidden = true;
  modal.style.display = 'none';
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

function switchAppTab(tabName) {
  const tabs = document.querySelectorAll('.app-tab-btn');
  const panels = document.querySelectorAll('.app-tab-panel');
  tabs.forEach((t) => {
    const isActive = t.dataset.appTab === tabName;
    t.classList.toggle('active', isActive);
  });
  panels.forEach((p) => {
    const isTarget = p.id === `app-panel-${tabName}`;
    p.style.display = isTarget ? 'block' : 'none';
    p.classList.toggle('active', isTarget);
  });
}

// 4. Fetch server network information & render QR code
async function refreshAppHubInfo() {
  try {
    const data = await api('/api/app/info');
    if (data && data.ok) {
      currentAppServerUrl = data.lanUrl || window.location.origin;
      const displayInput = $('app-server-url-display');
      if (displayInput) displayInput.value = currentAppServerUrl;

      const phoneUrlText = $('phone-url-text');
      if (phoneUrlText) phoneUrlText.textContent = currentAppServerUrl;

      renderPhoneQrCode(currentAppServerUrl);
    }
  } catch (_) {
    currentAppServerUrl = window.location.origin;
    const displayInput = $('app-server-url-display');
    if (displayInput) displayInput.value = currentAppServerUrl;
    renderPhoneQrCode(currentAppServerUrl);
  }
}

// Render dynamic QR Code for phone scanning (pure JS QR matrix generator)
function renderPhoneQrCode(textToEncode) {
  const container = $('phone-qr-container');
  if (!container) return;

  const encoded = encodeURIComponent(textToEncode);
  const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encoded}&bgcolor=0c1626&color=00f0ff&margin=10`;

  container.innerHTML = `
    <img src="${qrApiUrl}" alt="Scan QR Code to Open on Phone" width="180" height="180" class="qr-image"
         onerror="this.onerror=null; this.parentElement.innerHTML='<div class=\\'qr-fallback\\'><b>${escapeHtml(textToEncode)}</b><p>Type this URL into Safari or Chrome on your phone</p></div>';">
  `;
}

// 5. Wire DOM Event Listeners for App Hub
$('btn-app-modal')?.addEventListener('click', (e) => {
  e.preventDefault();
  openAppModal('pc');
});
$('btn-close-app-modal')?.addEventListener('click', closeAppModal);
$('modal-app-install')?.addEventListener('click', (e) => {
  if (e.target.id === 'modal-app-install') closeAppModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('modal-app-install')?.hidden) closeAppModal();
});

document.querySelectorAll('.app-tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    switchAppTab(btn.dataset.appTab);
  });
});

// Trigger 1-click PWA installation
$('btn-trigger-pwa-install')?.addEventListener('click', async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('Installing THOTH_AI on your PC...', 'success');
    }
    deferredInstallPrompt = null;
  } else {
    // Immediate fallback: trigger auto-start enable and download bat
    showToast('Browser install prompt not exposed directly. Downloading Standalone App Launcher...', 'info');
    window.location.href = '/api/app/launcher.bat';
  }
});

// Enable auto-launch on startup button
$('btn-enable-autostart')?.addEventListener('click', async () => {
  try {
    const btn = $('btn-enable-autostart');
    if (btn) btn.disabled = true;
    const res = await api('/api/app/enable-autostart', { method: 'POST' });
    showToast(res.message || 'Auto-launch on PC boot enabled!', 'success');
    if (btn) {
      btn.innerHTML = '<i class="fa-solid fa-check"></i> <span>Auto-Launch Enabled!</span>';
    }
  } catch (err) {
    showToast(`Failed to enable auto-launch: ${err.message}`, 'error');
  }
});

// Copy server LAN URL button
$('btn-copy-server-url')?.addEventListener('click', () => {
  const url = $('app-server-url-display')?.value || currentAppServerUrl;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      showToast('Server LAN URL copied to clipboard!', 'success');
    }).catch(() => {
      prompt('Copy this URL to open on other devices:', url);
    });
  } else {
    prompt('Copy this URL to open on other devices:', url);
  }
});

// ============================================================
// ULTIMATE STOCK PORTFOLIO & INSTITUTIONAL REPORTS
// ============================================================
async function refreshPortfolioHub() {
  const tbody = $('port-holdings-tbody');
  try {
    const data = await api('/api/portfolio/summary');
    if (!data || !data.ok || !data.portfolio) return;

    const p = data.portfolio;
    const m = p.metrics || {};

    const formatEGP = (num) => Number(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ج.م';

    if ($('port-kpi-equity')) $('port-kpi-equity').textContent = formatEGP(m.totalEquity);
    if ($('port-kpi-value')) $('port-kpi-value').textContent = formatEGP(m.totalMarketValue);
    if ($('port-kpi-count')) $('port-kpi-count').textContent = `${m.holdingsCount || 0} Positions`;
    if ($('port-holdings-count')) $('port-holdings-count').textContent = `${m.holdingsCount || 0}`;

    const unPnl = $('port-kpi-unrealized');
    if (unPnl) {
      unPnl.textContent = `${m.totalUnrealizedPnl >= 0 ? '+' : ''}${formatEGP(m.totalUnrealizedPnl)}`;
      unPnl.className = `pkpi-val ${m.totalUnrealizedPnl >= 0 ? 'gain' : 'loss'}`;
    }
    if ($('port-kpi-roi')) $('port-kpi-roi').textContent = `${m.totalPortfolioReturnPct >= 0 ? '+' : ''}${m.totalPortfolioReturnPct.toFixed(2)}% ROI`;

    if ($('port-kpi-cash')) $('port-kpi-cash').textContent = formatEGP(m.cash);
    if ($('port-kpi-winrate')) $('port-kpi-winrate').textContent = `${m.winRate.toFixed(1)}% Win Rate (${m.wins}W / ${m.losses}L)`;

    if (tbody && Array.isArray(p.holdings) && p.holdings.length) {
      tbody.innerHTML = p.holdings.map((h) => {
        const isGain = h.unrealizedPnl >= 0;
        return `<tr>
          <td><b class="port-sym">${escapeHtml(h.symbol)}</b></td>
          <td><span class="port-comp">${escapeHtml(h.companyName)}</span></td>
          <td><span class="port-sec">${escapeHtml(h.sector)}</span></td>
          <td style="text-align:right;">${h.shares.toLocaleString()}</td>
          <td style="text-align:right;">${h.buyPrice.toFixed(2)}</td>
          <td style="text-align:right;"><b>${h.currentPrice.toFixed(2)}</b></td>
          <td style="text-align:right;">${formatEGP(h.value)}</td>
          <td style="text-align:right;" class="${isGain ? 'port-gain' : 'port-loss'}">
            ${isGain ? '+' : ''}${formatEGP(h.unrealizedPnl)}
          </td>
          <td style="text-align:right;">
            <span class="port-weight">${h.weightPct.toFixed(1)}%</span>
          </td>
        </tr>`;
      }).join('');
    } else if (tbody) {
      tbody.innerHTML = '<tr><td colspan="9" class="text-muted">No active stock positions found.</td></tr>';
    }
  } catch (err) {
    if (tbody) tbody.innerHTML = `<tr><td colspan="9" class="text-muted">Failed to load portfolio: ${escapeHtml(err.message)}</td></tr>`;
  }
}

// ============================================================
// CAPITAL DEPOSIT & ALLOCATION MANAGER
// ============================================================
let currentPortfolioCapitalState = {
  totalCapital: 18835.20,
  allocatedCost: 18835.20,
  availableCash: 0.00,
  unrealizedPnl: 0.00
};

const formatCurrencyEGP = (num) => Number(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ج.م';

window.openAddCapitalModal = async function() {
  const modal = $('modal-add-capital');
  if (!modal) return;

  try {
    const res = await api('/api/portfolio/summary').catch(() => null);
    if (res && res.ok && res.portfolio) {
      const m = res.portfolio.metrics || {};
      currentPortfolioCapitalState.totalCapital = Number(m.totalStartingCapital || m.totalEquity || 18835.20);
      currentPortfolioCapitalState.allocatedCost = Number(m.totalCost || 18835.20);
      currentPortfolioCapitalState.availableCash = Number(m.cash || 0);
      currentPortfolioCapitalState.unrealizedPnl = Number(m.totalUnrealizedPnl || 0);
    }
  } catch (_) {}

  if ($('modal-cap-current')) $('modal-cap-current').textContent = formatCurrencyEGP(currentPortfolioCapitalState.totalCapital);
  if ($('modal-cap-allocated')) $('modal-cap-allocated').textContent = formatCurrencyEGP(currentPortfolioCapitalState.allocatedCost);
  if ($('modal-cap-cash')) $('modal-cap-cash').textContent = formatCurrencyEGP(currentPortfolioCapitalState.availableCash);

  const inp = $('input-add-capital-amount');
  if (inp) {
    inp.value = 10000;
  }
  window.updateCapitalPreview();

  modal.style.display = 'flex';
};

window.closeAddCapitalModal = function() {
  const modal = $('modal-add-capital');
  if (modal) modal.style.display = 'none';
};

window.setCapitalAddAmt = function(amt) {
  const inp = $('input-add-capital-amount');
  if (inp) {
    inp.value = amt;
    window.updateCapitalPreview();
  }
};

window.updateCapitalPreview = function() {
  const inp = $('input-add-capital-amount');
  const addAmt = Number(inp?.value || 0);
  
  const newTotal = Math.max(0, currentPortfolioCapitalState.totalCapital + addAmt);
  const newCash = Math.max(0, currentPortfolioCapitalState.availableCash + addAmt);
  const newEquity = newCash + currentPortfolioCapitalState.allocatedCost + currentPortfolioCapitalState.unrealizedPnl;

  if ($('modal-preview-new-total')) $('modal-preview-new-total').textContent = formatCurrencyEGP(newTotal);
  if ($('modal-preview-new-cash')) $('modal-preview-new-cash').textContent = formatCurrencyEGP(newCash);
  if ($('modal-preview-new-equity')) $('modal-preview-new-equity').textContent = formatCurrencyEGP(newEquity);
};

window.submitAddCapital = async function() {
  const inp = $('input-add-capital-amount');
  const addAmt = Number(inp?.value || 0);
  if (isNaN(addAmt) || addAmt <= 0) {
    showToast('Please enter a valid deposit amount greater than 0 EGP.', 'warning');
    return;
  }

  const btn = $('btn-modal-confirm-capital');
  const btnTxt = $('btn-modal-confirm-text');
  if (btn) btn.disabled = true;
  if (btnTxt) btnTxt.textContent = 'Depositing...';

  try {
    const res = await api('/api/engine/test-portfolio/add-capital', {
      method: 'POST',
      body: JSON.stringify({ amount: addAmt })
    });

    if (res && res.ok) {
      showToast(`✅ Successfully added ${formatCurrencyEGP(addAmt)}! Total capital is now ${formatCurrencyEGP(res.totalCapital)}.`, 'success');
      window.closeAddCapitalModal();
      await refreshPortfolioHub();
      if (typeof refreshAlarmsHub === 'function') refreshAlarmsHub();
      if (typeof refreshEngineStatus === 'function') refreshEngineStatus();
    } else {
      showToast(res?.error || 'Failed to deposit capital. Please try again.', 'error');
    }
  } catch (err) {
    showToast(`Error depositing funds: ${err.message}`, 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (btnTxt) btnTxt.textContent = 'Confirm Deposit';
  }
};

// ============================================================
// INTERACTIVE TECHNICAL CHARTS — ACTIVE PORTFOLIO EXCLUSIVE
// ============================================================
let currentTvWidget = null;
currentChartSymbol = currentChartSymbol || null;
let currentChartInterval = null;
let activePortfolioPositions = new Map(); // symbol -> position object

function getSwingTimelineForHorizon(horizon) {
  const h = String(horizon || '').toUpperCase();
  if (h.includes('SCALP') || h.includes('T0') || h.includes('INTRADAY')) {
    return {
      interval: '15',
      badge: 'Scalp 15m',
      title: 'Same-Day Scalp (15m Microstructure)',
      description: '15-Minute Candles · Micro-Momentum Entry & Exit'
    };
  }
  if (h.includes('1W') || h.includes('ONE_WEEK')) {
    return {
      interval: '60',
      badge: '1W Swing 1H',
      title: '1-Week Swing (+10% to +18%)',
      description: '60-Minute Candles · 20-EMA Hourly Trend & Retest Confirmation'
    };
  }
  if (h.includes('2W') || h.includes('TWO_WEEK') || h.includes('SWING')) {
    return {
      interval: 'D',
      badge: '2W Swing Daily',
      title: '2-Week Swing (+15% to +25%)',
      description: 'Daily Candles · Multi-Session Confluence & Key Breakouts'
    };
  }
  if (h.includes('1M') || h.includes('MONTH') || h.includes('POSITION')) {
    return {
      interval: 'W',
      badge: '1M Macro',
      title: '1-Month Strategic Swing (+25% to +40%)',
      description: 'Weekly & Daily Candles · Institutional Macro & Base Expansion (22 Sessions)'
    };
  }
  return {
    interval: '60',
    badge: '1W Swing',
    title: 'Standard Swing Horizon',
    description: '60-Minute Candles · Core Trend Horizon'
  };
}

function updateChartHud(symbol, interval) {
  const pos = activePortfolioPositions.get(symbol);
  const symEl = $('chart-hud-sym');
  const horizonBadge = $('chart-hud-horizon-badge');
  const entryEl = $('chart-hud-entry');
  const targetEl = $('chart-hud-target');
  const stopEl = $('chart-hud-stop');
  const timelineInd = $('chart-timeline-indicator');

  if (symEl) symEl.textContent = symbol || '--';

  if (pos) {
    const timeline = getSwingTimelineForHorizon(pos.horizon);
    if (horizonBadge) {
      horizonBadge.textContent = pos.horizonTitle || timeline.title;
      horizonBadge.title = timeline.description;
    }
    if (entryEl) entryEl.textContent = pos.entryPrice ? `${Number(pos.entryPrice).toFixed(2)} ج.م` : '--';
    if (targetEl) {
      const gainPct = pos.targetGainPct ? ` (+${pos.targetGainPct}%)` : '';
      targetEl.textContent = pos.targetPrice ? `${Number(pos.targetPrice).toFixed(2)} ج.م${gainPct}` : '--';
    }
    if (stopEl) {
      const riskPct = pos.stopLossRiskPct ? ` (-${pos.stopLossRiskPct}%)` : '';
      stopEl.textContent = pos.stopLossPrice ? `${Number(pos.stopLossPrice).toFixed(2)} ج.م${riskPct}` : '--';
    }
    if (timelineInd) {
      timelineInd.innerHTML = `<i class="fa-solid fa-chart-line"></i> Active Timeline: <b>${interval === 'D' ? 'Daily' : interval === 'W' ? 'Weekly' : interval + 'm'}</b> (${timeline.badge})`;
    }
  } else {
    if (horizonBadge) horizonBadge.textContent = 'Active Holding';
    if (timelineInd) timelineInd.textContent = `Timeline: ${interval}`;
  }

  // Update active state on timeline buttons
  document.querySelectorAll('#chart-timeline-group .timeline-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.interval === String(interval));
  });
}

function loadTradingViewChart(symbol, forcedInterval = null) {
  const container = $('main-tv-chart-container');
  if (!container) return;

  if (!symbol) {
    container.innerHTML = `
      <div class="empty-hint charts-empty" style="padding: 80px 20px; text-align: center;">
        <i class="fa-solid fa-folder-open" style="font-size: 42px; color: #38bdf8; margin-bottom: 14px; display: block; opacity: 0.85;"></i>
        <h3 style="color: #f8fafc; font-size: 17px; font-weight: 700; margin-bottom: 8px;">No Active Portfolio Holdings</h3>
        <p style="color: #94a3b8; font-size: 13px; max-width: 500px; margin: 0 auto 18px; line-height: 1.5;">
          Technical charts are reserved strictly for positions in your active portfolio. When you commit a swing trade from the Scanner or Autopilot, its dedicated chart with institutional indicators will automatically load here.
        </p>
        <button type="button" class="btn btn-primary btn-small" onclick="document.querySelector('[data-subtab=scanner]')?.click();">
          <i class="fa-solid fa-satellite-dish"></i> View Scanner Setups
        </button>
      </div>`;
    return;
  }

  const sym = String(symbol).toUpperCase().trim();
  currentChartSymbol = sym;

  const pos = activePortfolioPositions.get(sym);
  const timeline = getSwingTimelineForHorizon(pos?.horizon);
  const interval = forcedInterval || timeline.interval;
  currentChartInterval = interval;

  updateChartHud(sym, interval);

  const tvSymbol = `EGX:${sym}`;
  container.innerHTML = `<div id="tv_chart_inner" style="width:100%; height:100%;"></div>`;

  // Institutional Confluence Indicators: EMA Ribbon, RSI 14, MACD 12/26/9, Bollinger Bands
  const swingStudies = [
    'RSI@tv-basicstudies',
    'MACD@tv-basicstudies',
    'MAExp@tv-basicstudies',
    'MASimple@tv-basicstudies',
    'BB@tv-basicstudies',
  ];

  if (typeof TradingView !== 'undefined') {
    try {
      currentTvWidget = new TradingView.widget({
        autosize: true,
        symbol: tvSymbol,
        interval: interval,
        timezone: 'Africa/Cairo',
        theme: 'dark',
        style: '1',
        locale: 'en',
        toolbar_bg: '#0f172a',
        enable_publishing: false,
        allow_symbol_change: false,
        container_id: 'tv_chart_inner',
        hide_side_toolbar: false,
        studies: swingStudies,
      });
    } catch (err) {
      console.warn('[TradingView] Widget init fallback:', err);
      const studiesParam = encodeURIComponent(JSON.stringify(swingStudies));
      container.innerHTML = `
        <iframe src="https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(tvSymbol)}&interval=${encodeURIComponent(interval)}&theme=dark&style=1&timezone=Africa%2FCairo&studies=${studiesParam}"
          style="width:100%; height:100%; border:none;" allowtransparency="true" frameborder="0"></iframe>`;
    }
  } else {
    const studiesParam = encodeURIComponent(JSON.stringify(swingStudies));
    container.innerHTML = `
      <iframe src="https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(tvSymbol)}&interval=${encodeURIComponent(interval)}&theme=dark&style=1&timezone=Africa%2FCairo&studies=${studiesParam}"
        style="width:100%; height:100%; border:none;" allowtransparency="true" frameborder="0"></iframe>`;
  }
}

async function refreshActivePortfolioCharts() {
  const select = $('chart-stock-select');
  const pillsContainer = $('active-portfolio-pills');
  const badgeCount = $('chart-active-count');

  try {
    const [testPortRes, portSumRes] = await Promise.all([
      api('/api/engine/test-portfolio').catch(() => null),
      api('/api/portfolio/summary').catch(() => null)
    ]);

    const activeMap = new Map();

    if (testPortRes && Array.isArray(testPortRes.activePositions)) {
      for (const p of testPortRes.activePositions) {
        if (p.symbol && p.status !== 'CLOSED' && !p.status?.includes('FREEZE')) {
          const sym = p.symbol.toUpperCase();
          activeMap.set(sym, {
            symbol: sym,
            name: p.name || p.symbol,
            sector: p.sector || 'General',
            horizon: p.horizon || '1W_SWING',
            horizonTitle: p.horizonTitle || (p.horizon === '1W_SWING' ? '1-Week Swing' : p.horizon === '2W_SWING' ? '2-Week Swing' : p.horizon === '1M_SWING' ? '1-Month Swing' : p.horizon === '1D_SWING' ? '1-Day Tactical Scalp' : 'Swing Momentum'),
            entryPrice: Number(p.entryPrice || p.price || 0),
            targetPrice: Number(p.targetPrice || 0),
            targetGainPct: Number(p.targetGainPct || 0),
            stopLossPrice: Number(p.stopLossPrice || 0),
            stopLossRiskPct: Number(p.stopLossRiskPct || 0),
            shares: Number(p.shares || 0),
            masterScore: p.masterScore || null
          });
        }
      }
    }

    if (portSumRes && portSumRes.portfolio && Array.isArray(portSumRes.portfolio.holdings)) {
      for (const h of portSumRes.portfolio.holdings) {
        const sym = (h.symbol || '').toUpperCase();
        if (sym && !activeMap.has(sym)) {
          activeMap.set(sym, {
            symbol: sym,
            name: h.companyName || sym,
            sector: h.sector || 'Equities',
            horizon: '1W_SWING',
            horizonTitle: '1-Week Swing Active',
            entryPrice: Number(h.buyPrice || 0),
            currentPrice: Number(h.currentPrice || 0),
            shares: Number(h.shares || 0),
          });
        }
      }
    }

    activePortfolioPositions = activeMap;

    if (badgeCount) {
      badgeCount.textContent = activeMap.size ? `${activeMap.size} ACTIVE SWING${activeMap.size === 1 ? '' : 'S'}` : 'NO ACTIVE HOLDINGS';
      badgeCount.className = `badge ${activeMap.size ? 'badge-cyan' : 'badge-neutral'}`;
    }

    if (activeMap.size === 0) {
      if (select) {
        select.innerHTML = '<option value="">No Active Portfolio Positions</option>';
        select.disabled = true;
      }
      if (pillsContainer) {
        pillsContainer.innerHTML = '<span class="text-muted" style="font-size:11px;">No open positions in portfolio. Buy or commit a swing trade to activate.</span>';
      }
      const hud = $('chart-swing-hud');
      if (hud) hud.style.opacity = '0.4';
      loadTradingViewChart(null);
      return;
    }

    const hud = $('chart-swing-hud');
    if (hud) hud.style.opacity = '1';

    // Populate Selector strictly with active portfolio holdings
    if (select) {
      select.disabled = false;
      select.innerHTML = Array.from(activeMap.values()).map(p => `
        <option value="${escapeHtml(p.symbol)}" ${p.symbol === currentChartSymbol ? 'selected' : ''}>
          ${escapeHtml(p.symbol)} · ${escapeHtml(p.name)} [${escapeHtml(p.horizonTitle)}]
        </option>
      `).join('');
    }

    // Populate Quick Tickers pills strictly with active portfolio holdings
    if (pillsContainer) {
      pillsContainer.innerHTML = Array.from(activeMap.values()).map(p => {
        const timeline = getSwingTimelineForHorizon(p.horizon);
        const isActive = p.symbol === currentChartSymbol;
        return `<button type="button" class="qt-pill ${isActive ? 'active' : ''}" data-sym="${escapeHtml(p.symbol)}" style="display:flex; align-items:center; gap:5px; padding:3px 10px; font-weight:700;">
          <span>${escapeHtml(p.symbol)}</span>
          <span style="font-size:9px; background:rgba(56,189,248,0.25); color:#38bdf8; padding:1px 4px; border-radius:3px;">${escapeHtml(timeline.badge)}</span>
        </button>`;
      }).join('');

      pillsContainer.querySelectorAll('.qt-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          const sym = pill.dataset.sym;
          if (sym) {
            pillsContainer.querySelectorAll('.qt-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            if (select) select.value = sym;
            loadTradingViewChart(sym);
          }
        });
      });
    }

    // Default to first active position if current is invalid
    if (!currentChartSymbol || !activeMap.has(currentChartSymbol)) {
      currentChartSymbol = Array.from(activeMap.keys())[0];
      if (select) select.value = currentChartSymbol;
    }

    loadTradingViewChart(currentChartSymbol, currentChartInterval);

  } catch (err) {
    console.error('[charts] Failed to sync active portfolio charts:', err);
  }
}

async function initTechnicalCharts() {
  const select = $('chart-stock-select');
  const refreshBtn = $('btn-chart-refresh');

  if (select) {
    select.addEventListener('change', (e) => {
      const sym = e.target.value;
      if (sym) {
        document.querySelectorAll('#active-portfolio-pills .qt-pill').forEach(p => {
          p.classList.toggle('active', p.dataset.sym === sym);
        });
        loadTradingViewChart(sym);
      }
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      refreshActivePortfolioCharts();
      showToast(`Active portfolio chart refreshed`, 'success');
    });
  }

  // Timeline interval switcher (15m, 1H, 4H, Daily, Weekly)
  document.querySelectorAll('#chart-timeline-group .timeline-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const interval = btn.dataset.interval;
      if (interval && currentChartSymbol) {
        loadTradingViewChart(currentChartSymbol, interval);
        showToast(`Switched chart timeline to ${interval === 'D' ? 'Daily' : interval === 'W' ? 'Weekly' : interval + 'm'}`, 'info');
      }
    });
  });

  await refreshActivePortfolioCharts();
}

function refreshCharts() {
  refreshActivePortfolioCharts();
}

initTechnicalCharts();

// Export event feedback toasts
$('btn-export-excel')?.addEventListener('click', () => {
  showToast('Generating Ultimate Excel Workbook (.xlsx)... Download will start automatically.', 'info');
});
$('btn-export-pdf')?.addEventListener('click', () => {
  showToast('Generating Executive PDF Statement (.pdf)... Download will start automatically.', 'info');
});
$('btn-sync-portfolio-hub')?.addEventListener('click', async () => {
  showToast('Synchronizing live quotes and broker positions...', 'info');
  await api('/api/engine/thndr/sync-positions', { method: 'POST' }).catch(() => {});
  await refreshPortfolioHub();
  showToast('Portfolio synchronized successfully!', 'success');
});

// =====================================================================
currentActiveUser = currentActiveUser || 'Ahmed';

async function fetchAndRenderUsers() {
  try {
    const res = await api('/api/users').catch(() => null);
    if (!res || !res.ok) return;

    currentActiveUser = res.activeUser || 'Youssef';
    const labelEl = $('active-user-label');
    if (labelEl) {
      const activeObj = (res.users || []).find((u) => u.username.toLowerCase() === currentActiveUser.toLowerCase());
      labelEl.textContent = activeObj ? activeObj.displayName || activeObj.username : currentActiveUser;
    }

    const listEl = $('user-list-items');
    if (listEl && Array.isArray(res.users)) {
      listEl.innerHTML = res.users.map((u) => {
        const isActive = u.username.toLowerCase() === currentActiveUser.toLowerCase();
        return `<div class="user-item-row" data-username="${escapeHtml(u.username)}" style="display:flex; align-items:center; justify-content:space-between; padding:6px 8px; border-radius:6px; background:${isActive ? 'rgba(56,189,248,0.15)' : 'transparent'}; cursor:pointer; transition:background 0.15s ease;">
          <div style="display:flex; align-items:center; gap:8px;">
            <div style="width:8px; height:8px; border-radius:50%; background:${u.color || '#38bdf8'}; box-shadow:0 0 6px ${u.color || '#38bdf8'};"></div>
            <div>
              <div style="font-size:12px; font-weight:${isActive ? '800' : '600'}; color:${isActive ? '#38bdf8' : '#f8fafc'};">${escapeHtml(u.displayName || u.username)}</div>
              <div style="font-size:10px; color:#64748b;">@${escapeHtml(u.username)} • ${u.role === 'admin' ? 'Primary' : 'Trader'}</div>
            </div>
          </div>
          ${isActive ? '<i class="fa-solid fa-check" style="color:#38bdf8; font-size:11px;"></i>' : ''}
        </div>`;
      }).join('');

      listEl.querySelectorAll('.user-item-row').forEach((row) => {
        row.addEventListener('click', async () => {
          const uname = row.dataset.username;
          if (!uname || uname.toLowerCase() === currentActiveUser.toLowerCase()) {
            const menu = $('user-dropdown-menu');
            if (menu) menu.style.display = 'none';
            return;
          }
          await switchUserProfile(uname);
        });
      });
    }
  } catch (err) {
    console.error('[User UI] Error fetching users:', err);
  }
}

async function switchUserProfile(username) {
  try {
    showToast(`Switching profile to ${username}...`, 'info');
    const res = await api('/api/users/switch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username })
    });

    if (res && res.ok) {
      currentActiveUser = res.activeUser;
      const menu = $('user-dropdown-menu');
      if (menu) menu.style.display = 'none';
      await fetchAndRenderUsers();
      refreshJournal();
      refreshPnl();
      refreshPortfolioHub();
      if (typeof refreshAutopilotHub === 'function') refreshAutopilotHub();
      showToast(`Switched active profile to ${res.user?.displayName || username}!`, 'success');
    } else {
      showToast(res?.error || 'Failed to switch user profile', 'error');
    }
  } catch (err) {
    showToast('Failed to switch user: ' + err.message, 'error');
  }
}

// User dropdown toggle
$('user-pill-btn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  const menu = $('user-dropdown-menu');
  if (menu) {
    menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
  }
});

// Close dropdown on outside click
document.addEventListener('click', (e) => {
  const wrap = $('user-switcher-wrap');
  const menu = $('user-dropdown-menu');
  if (menu && wrap && !wrap.contains(e.target)) {
    menu.style.display = 'none';
  }
});

// Open Add User Modal
$('btn-add-new-user')?.addEventListener('click', () => {
  const menu = $('user-dropdown-menu');
  if (menu) menu.style.display = 'none';
  const modal = $('modal-add-user');
  if (modal) {
    modal.style.display = 'flex';
    $('new-user-username')?.focus();
  }
});

// Handle Add User Form Submission
$('form-add-user')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = $('new-user-username')?.value?.trim();
  const displayName = $('new-user-display-name')?.value?.trim();

  if (!username) return;

  try {
    const res = await api('/api/users/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, displayName })
    });

    if (res && res.ok) {
      showToast(`User profile "${displayName || username}" created!`, 'success');
      $('modal-add-user').style.display = 'none';
      $('form-add-user').reset();
      await fetchAndRenderUsers();
      await switchUserProfile(username);
    } else {
      showToast(res?.error || 'Failed to create user profile', 'error');
    }
  } catch (err) {
    showToast('Error creating user profile: ' + err.message, 'error');
  }
});

// Initial boot fetch
fetchAndRenderUsers();

// ============================================================
// THNDR X BROKER AUTHENTICATION & AUTOPILOT MODAL
// ============================================================
thndrModalTargetUser = thndrModalTargetUser || 'Ahmed';
let thndrApprovalPollInterval = null;
let thndrCountdownInterval = null;

function initThndrModal() {
  const modal = $('modal-thndr-login');
  if (!modal) return;

  // Prevent multiple listener bindings
  if (modal.dataset.thndrInitialized === 'true') return;
  modal.dataset.thndrInitialized = 'true';

  console.log('[Thndr] Initializing Thndr Modal Event Listeners');

  // Topbar Thndr Pill Click
  const thndrPill = $('thndr-pill');
  if (thndrPill && !thndrPill.dataset.bound) {
    thndrPill.dataset.bound = 'true';
    thndrPill.addEventListener('click', () => {
      window.openThndrLoginModal(typeof currentActiveUser !== 'undefined' ? currentActiveUser : 'Ahmed');
    });
  }

  // Hub Button Click
  const hubBtn = $('btn-thndr-login-hub');
  if (hubBtn && !hubBtn.dataset.bound) {
    hubBtn.dataset.bound = 'true';
    hubBtn.addEventListener('click', () => {
      window.openThndrLoginModal(typeof currentActiveUser !== 'undefined' ? currentActiveUser : 'Ahmed');
    });
  }

  // -------------------------------------------------------------
  // TAB SWITCHING (3 TABS)
  // -------------------------------------------------------------
  const showThndrTab = (tabName) => {
    const tabRemote = $('modal-thndr-tab-remote');
    const tabOtp = $('modal-thndr-tab-otp');
    const tabRelay = $('modal-thndr-tab-relay');
    const btnRemote = $('tab-btn-thndr-remote');
    const btnOtp = $('tab-btn-thndr-otp');
    const btnRelay = $('tab-btn-thndr-relay');

    if (tabRemote) tabRemote.style.display = tabName === 'remote' ? 'block' : 'none';
    if (tabOtp) tabOtp.style.display = tabName === 'otp' ? 'block' : 'none';
    if (tabRelay) tabRelay.style.display = tabName === 'relay' ? 'block' : 'none';

    if (btnRemote) {
      btnRemote.style.color = tabName === 'remote' ? '#38bdf8' : '#94a3b8';
      btnRemote.style.borderBottom = tabName === 'remote' ? '2px solid #38bdf8' : 'none';
    }
    if (btnOtp) {
      btnOtp.style.color = tabName === 'otp' ? '#38bdf8' : '#94a3b8';
      btnOtp.style.borderBottom = tabName === 'otp' ? '2px solid #38bdf8' : 'none';
    }
    if (btnRelay) {
      btnRelay.style.color = tabName === 'relay' ? '#38bdf8' : '#94a3b8';
      btnRelay.style.borderBottom = tabName === 'relay' ? '2px solid #38bdf8' : 'none';
    }
  };

  $('tab-btn-thndr-remote')?.addEventListener('click', () => showThndrTab('remote'));
  $('tab-btn-thndr-otp')?.addEventListener('click', () => showThndrTab('otp'));
  $('tab-btn-thndr-relay')?.addEventListener('click', () => showThndrTab('relay'));

  // -------------------------------------------------------------
  // LIVE INTERACTIVE REMOTE CANVAS & CONTROLS
  // -------------------------------------------------------------
  const canvas = $('thndr-remote-canvas');
  const splash = $('remote-splash');
  const spinnerOverlay = $('remote-spinner-overlay');
  const spinnerText = $('remote-spinner-text');
  const liveDot = $('remote-live-dot');
  const statusText = $('remote-status-text');
  const urlDisp = $('remote-url-disp');

  function sendRemoteCommand(type, payload = {}) {
    const user = thndrModalTargetUser || 'Ahmed';
    const fullPayload = { type, user, ...payload };
    if (window.appWebSocket && window.appWebSocket.readyState === WebSocket.OPEN) {
      window.appWebSocket.send(JSON.stringify(fullPayload));
    } else {
      if (type === 'thndr:remote:start') {
        api('/api/portal/thndr/remote-start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: user })
        }).catch(err => { if (typeof showToast === 'function') showToast('Failed to start remote: ' + err.message, 'error'); });
      } else if (type === 'thndr:remote:stop') {
        api('/api/portal/thndr/remote-stop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: user })
        }).catch(() => {});
      } else if (type === 'thndr:remote:save') {
        api('/api/portal/thndr/remote-save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: user })
        }).catch(err => { if (typeof showToast === 'function') showToast('Failed to save session: ' + err.message, 'error'); });
      } else if (type === 'thndr:remote:input') {
        api('/api/portal/thndr/remote-input', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: user, event: payload.event })
        }).catch(() => {});
      }
    }
  }

  function getCanvasCoords(e) {
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: Math.round((e.clientX - rect.left) * scaleX),
      y: Math.round((e.clientY - rect.top) * scaleY)
    };
  }

  // Launch Button
  $('btn-remote-launch')?.addEventListener('click', () => {
    if (splash) splash.style.display = 'none';
    if (spinnerOverlay) {
      spinnerOverlay.style.display = 'flex';
      if (spinnerText) spinnerText.textContent = 'Launching Chromium on Raspberry Pi...';
    }
    if (statusText) statusText.textContent = 'Starting...';
    if (liveDot) { liveDot.style.background = '#f59e0b'; }
    sendRemoteCommand('thndr:remote:start');
  });

  // Stop Button
  $('btn-remote-stop')?.addEventListener('click', () => {
    sendRemoteCommand('thndr:remote:stop');
    if (canvas) canvas.style.display = 'none';
    if (spinnerOverlay) spinnerOverlay.style.display = 'none';
    if (splash) splash.style.display = 'flex';
    if (statusText) statusText.textContent = 'Browser Idle';
    if (liveDot) { liveDot.style.background = '#64748b'; }
  });

  // Reload Button
  $('btn-remote-reload')?.addEventListener('click', () => {
    sendRemoteCommand('thndr:remote:input', { event: { action: 'reload' } });
  });

  // Quick Type Email
  $('btn-remote-quick-email')?.addEventListener('click', () => {
    const defaultEmail = $('input-modal-thndr-email')?.value?.trim() || 'ah2100742@gmail.com';
    const emailToType = prompt('Enter email address to type into the focused input on Pi:', defaultEmail);
    if (emailToType) {
      sendRemoteCommand('thndr:remote:input', { event: { action: 'typeText', text: emailToType } });
    }
  });

  // Save Session Button
  $('btn-remote-save')?.addEventListener('click', async () => {
    const btn = $('btn-remote-save');
    if (btn) btn.disabled = true;
    if (statusText) statusText.textContent = 'Saving Session...';
    try {
      const res = await api('/api/portal/thndr/remote-save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: thndrModalTargetUser || 'Ahmed' })
      });
      if (res && res.ok) {
        if (typeof showToast === 'function') showToast('✅ Thndr session saved successfully!', 'success');
        const tabRemote = $('modal-thndr-tab-remote');
        const tabOtp = $('modal-thndr-tab-otp');
        const stepSuccess = $('modal-thndr-step-success');
        if (tabRemote) tabRemote.style.display = 'none';
        if (tabOtp) tabOtp.style.display = 'block';
        if (stepSuccess) stepSuccess.style.display = 'block';
        checkThndrBrokerStatus();
      } else {
        throw new Error(res?.error || 'Failed to save session');
      }
    } catch (err) {
      if (typeof showToast === 'function') showToast('Save error: ' + err.message, 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  // Canvas Mouse Events
  if (canvas) {
    canvas.addEventListener('mousedown', (e) => {
      const pos = getCanvasCoords(e);
      const btn = e.button === 2 ? 'right' : (e.button === 1 ? 'middle' : 'left');
      sendRemoteCommand('thndr:remote:input', {
        event: { action: 'mouse', subType: 'mousePressed', x: pos.x, y: pos.y, button: btn, clickCount: 1 }
      });
    });

    canvas.addEventListener('mouseup', (e) => {
      const pos = getCanvasCoords(e);
      const btn = e.button === 2 ? 'right' : (e.button === 1 ? 'middle' : 'left');
      sendRemoteCommand('thndr:remote:input', {
        event: { action: 'mouse', subType: 'mouseReleased', x: pos.x, y: pos.y, button: btn, clickCount: 1 }
      });
    });

    let lastMoveTime = 0;
    canvas.addEventListener('mousemove', (e) => {
      const now = Date.now();
      if (now - lastMoveTime < 60) return;
      lastMoveTime = now;
      const pos = getCanvasCoords(e);
      sendRemoteCommand('thndr:remote:input', {
        event: { action: 'mouse', subType: 'mouseMoved', x: pos.x, y: pos.y }
      });
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const pos = getCanvasCoords(e);
      sendRemoteCommand('thndr:remote:input', {
        event: { action: 'mouse', subType: 'mouseWheel', x: pos.x, y: pos.y, deltaX: e.deltaX, deltaY: e.deltaY }
      });
    }, { passive: false });

    // Canvas Keyboard Events (when focused)
    canvas.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Backspace'].includes(e.code)) {
        e.preventDefault();
      }
      sendRemoteCommand('thndr:remote:input', {
        event: {
          action: 'key',
          subType: 'keyDown',
          key: e.key,
          code: e.code,
          keyCode: e.keyCode,
          text: e.key.length === 1 ? e.key : undefined
        }
      });
    });

    canvas.addEventListener('keyup', (e) => {
      sendRemoteCommand('thndr:remote:input', {
        event: {
          action: 'key',
          subType: 'keyUp',
          key: e.key,
          code: e.code,
          keyCode: e.keyCode
        }
      });
    });
  }

  // Handle incoming remote WebSocket messages
  window.addEventListener('thoth:ws', (e) => {
    const data = e.detail;
    if (!data || !data.type) return;

    if (data.type === 'thndr:remote:frame') {
      if (splash) splash.style.display = 'none';
      if (spinnerOverlay) spinnerOverlay.style.display = 'none';
      if (canvas) {
        canvas.style.display = 'block';
        const ctx = canvas.getContext('2d');
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        };
        img.src = 'data:image/jpeg;base64,' + data.data;
      }
      if (statusText) statusText.textContent = 'Live Remote Stream';
      if (liveDot) { liveDot.style.background = '#10b981'; liveDot.style.boxShadow = '0 0 8px #10b981'; }
      if (urlDisp && data.url) urlDisp.textContent = data.url;
    } else if (data.type === 'thndr:remote:status') {
      if (data.state === 'STREAMING') {
        if (splash) splash.style.display = 'none';
        if (statusText) statusText.textContent = 'Connecting Stream...';
        if (liveDot) liveDot.style.background = '#38bdf8';
        if (urlDisp && data.url) urlDisp.textContent = data.url;
      }
    } else if (data.type === 'thndr:remote:connected') {
      if (typeof showToast === 'function') showToast('✅ ' + (data.message || 'Thndr connected!'), 'success');
      const tabRemote = $('modal-thndr-tab-remote');
      const tabOtp = $('modal-thndr-tab-otp');
      const stepSuccess = $('modal-thndr-step-success');
      const stepEmail = $('modal-thndr-step-email');
      const stepOtp = $('modal-thndr-step-otp');
      const stepApp2fa = $('modal-thndr-step-app-2fa');
      if (tabRemote) tabRemote.style.display = 'none';
      if (tabOtp) tabOtp.style.display = 'block';
      if (stepEmail) stepEmail.style.display = 'none';
      if (stepOtp) stepOtp.style.display = 'none';
      if (stepApp2fa) stepApp2fa.style.display = 'none';
      if (stepSuccess) stepSuccess.style.display = 'block';
      checkThndrBrokerStatus();
    } else if (data.type === 'thndr:remote:stopped') {
      if (canvas) canvas.style.display = 'none';
      if (spinnerOverlay) spinnerOverlay.style.display = 'none';
      if (splash) splash.style.display = 'flex';
      if (statusText) statusText.textContent = 'Browser Idle';
      if (liveDot) { liveDot.style.background = '#64748b'; liveDot.style.boxShadow = 'none'; }
    } else if (data.type === 'thndr:remote:error') {
      if (typeof showToast === 'function') showToast('Remote error: ' + (data.error || 'Unknown error'), 'error');
      if (spinnerOverlay) spinnerOverlay.style.display = 'none';
      if (statusText) statusText.textContent = 'Error';
      if (liveDot) liveDot.style.background = '#ef4444';
    }
  });

  // 6 OTP Digit Boxes auto-advance & paste handling
  document.querySelectorAll('.thndr-otp-digit').forEach((box, idx, all) => {
    box.addEventListener('input', (e) => {
      const val = e.target.value.replace(/[^0-9]/g, '');
      e.target.value = val ? val[0] : '';
      if (val && idx < all.length - 1) {
        all[idx + 1].focus();
      }
    });

    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && idx > 0) {
        all[idx - 1].focus();
      }
      if (e.key === 'Enter') {
        $('btn-modal-thndr-verify-otp')?.click();
      }
    });

    box.addEventListener('paste', (e) => {
      e.preventDefault();
      const paste = (e.clipboardData || window.clipboardData).getData('text').replace(/[^0-9]/g, '');
      for (let i = 0; i < Math.min(paste.length, all.length); i++) {
        all[i].value = paste[i];
      }
      if (paste.length >= all.length) {
        all[all.length - 1].focus();
      } else if (paste.length > 0) {
        all[paste.length].focus();
      }
    });
  });

  // Enter key on email input
  $('input-modal-thndr-email')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      $('btn-modal-thndr-send-email')?.click();
    }
  });

  // Back from OTP to Email
  $('btn-modal-thndr-back-email')?.addEventListener('click', () => {
    const stepEmail = $('modal-thndr-step-email');
    const stepOtp = $('modal-thndr-step-otp');
    const stepApp2fa = $('modal-thndr-step-app-2fa');
    if (stepEmail) stepEmail.style.display = 'block';
    if (stepOtp) stepOtp.style.display = 'none';
    if (stepApp2fa) stepApp2fa.style.display = 'none';
    const msgEl = $('modal-thndr-msg');
    if (msgEl) msgEl.style.display = 'none';
  });

  // STEP 1: Submit Email to request 6-digit code
  $('btn-modal-thndr-send-email')?.addEventListener('click', async () => {
    const emailInput = $('input-modal-thndr-email');
    const email = emailInput?.value?.trim();
    const msgEl = $('modal-thndr-msg');

    if (!email || !email.includes('@')) {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = 'rgba(239,68,68,0.15)';
        msgEl.style.border = '1px solid #ef4444';
        msgEl.style.color = '#fca5a5';
        msgEl.textContent = 'Please enter a valid email address (e.g. ah2100742@gmail.com).';
      }
      return;
    }

    const btn = $('btn-modal-thndr-send-email');
    const btnText = $('btn-modal-thndr-send-email-text');
    if (btn) btn.disabled = true;
    if (btnText) btnText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Initializing ThndrX login on Pi...';

    try {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = 'rgba(56,189,248,0.12)';
        msgEl.style.border = '1px solid rgba(56,189,248,0.3)';
        msgEl.style.color = '#38bdf8';
        msgEl.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Launching ThndrX session on Raspberry Pi...';
      }

      if (btnText) btnText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Initializing session and sending code...';

      // Submit Email (handles starting session automatically if needed)
      const res = await api('/api/portal/thndr/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: thndrModalTargetUser, email })
      });

      if (res && res.ok) {
        const stepEmail = $('modal-thndr-step-email');
        const stepOtp = $('modal-thndr-step-otp');
        const emailDisp = $('modal-thndr-email-display');
        if (stepEmail) stepEmail.style.display = 'none';
        if (stepOtp) stepOtp.style.display = 'block';
        if (emailDisp) emailDisp.textContent = email;
        if (msgEl) {
          msgEl.style.background = 'rgba(16,185,129,0.15)';
          msgEl.style.border = '1px solid #10b981';
          msgEl.style.color = '#86efac';
          msgEl.innerHTML = `<i class="fa-solid fa-check"></i> ${res.message || 'تم إرسال رمز التحقق إلى بريدك الإلكتروني!'}`;
        }
        document.querySelector('.thndr-otp-digit[data-idx="0"]')?.focus();
      } else {
        throw new Error(res?.error || res?.reason || 'Failed to submit email. Please check internet connection.');
      }
    } catch (err) {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = 'rgba(239,68,68,0.15)';
        msgEl.style.border = '1px solid #ef4444';
        msgEl.style.color = '#fca5a5';
        msgEl.textContent = `Error: ${err.message}`;
      }
    } finally {
      if (btn) btn.disabled = false;
      if (btnText) btnText.textContent = 'تابع بالبريد الإلكتروني • Continue with Email';
    }
  });

  // STEP 2: Submit 6-digit Email OTP and display 2FA In-App Match Number
  $('btn-modal-thndr-verify-otp')?.addEventListener('click', async () => {
    let otp = '';
    document.querySelectorAll('.thndr-otp-digit').forEach(d => { otp += (d?.value || '').trim(); });
    const msgEl = $('modal-thndr-msg');

    if (otp.length < 6) {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = 'rgba(239,68,68,0.15)';
        msgEl.style.border = '1px solid #ef4444';
        msgEl.style.color = '#fca5a5';
        msgEl.textContent = 'Please enter all 6 digits of the verification code.';
      }
      return;
    }

    const btn = $('btn-modal-thndr-verify-otp');
    const btnText = $('btn-modal-thndr-verify-text');
    if (btn) btn.disabled = true;
    if (btnText) btnText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verifying code &amp; fetching 2FA number...';

    try {
      const res = await api('/api/portal/thndr/email-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: thndrModalTargetUser, otp })
      });

      if (res && res.ok) {
        const stepOtp = $('modal-thndr-step-otp');
        const stepApp2fa = $('modal-thndr-step-app-2fa');
        const matchNumberEl = $('modal-thndr-match-number');
        if (stepOtp) stepOtp.style.display = 'none';
        if (stepApp2fa) stepApp2fa.style.display = 'block';
        if (matchNumberEl) matchNumberEl.textContent = res.matchNumber || '--';
        
        const qrImg = $('modal-thndr-qr-img');
        if (qrImg) {
          if (res.qrCodeUrl) {
            qrImg.src = res.qrCodeUrl;
          } else if (res.screenshot) {
            qrImg.src = res.screenshot;
          }
        }

        if (msgEl) msgEl.style.display = 'none';

        // Start 30s countdown timer
        let secondsLeft = 30;
        const timerEl = $('modal-thndr-2fa-timer');
        if (thndrCountdownInterval) clearInterval(thndrCountdownInterval);
        thndrCountdownInterval = setInterval(() => {
          secondsLeft--;
          if (timerEl) timerEl.textContent = secondsLeft;
          if (secondsLeft <= 0) {
            clearInterval(thndrCountdownInterval);
            thndrCountdownInterval = null;
          }
        }, 1000);

        // Start real-time polling for mobile app authorization
        if (thndrApprovalPollInterval) clearInterval(thndrApprovalPollInterval);
        thndrApprovalPollInterval = setInterval(async () => {
          try {
            const pollRes = await api(`/api/portal/thndr/poll-approval/${thndrModalTargetUser}`);
            if (pollRes && pollRes.ok && !pollRes.completed) {
              // Update live match number and high-res QR code as soon as it appears
              if (pollRes.matchNumber && matchNumberEl && matchNumberEl.textContent !== pollRes.matchNumber) {
                matchNumberEl.textContent = pollRes.matchNumber;
              }
              if (pollRes.qrCodeUrl && qrImg) {
                if (qrImg.src !== pollRes.qrCodeUrl) {
                  qrImg.src = pollRes.qrCodeUrl;
                }
              }
            }

            if (pollRes && pollRes.ok && pollRes.completed) {
              clearInterval(thndrApprovalPollInterval);
              thndrApprovalPollInterval = null;
              if (thndrCountdownInterval) { clearInterval(thndrCountdownInterval); thndrCountdownInterval = null; }

              const stepApp = $('modal-thndr-step-app-2fa');
              const stepSuccess = $('modal-thndr-step-success');
              if (stepApp) stepApp.style.display = 'none';
              if (stepSuccess) stepSuccess.style.display = 'block';

              // Auto-arm Autopilot
              await api('/api/engine/thndr/autopilot', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled: true })
              }).catch(() => {});

              await checkThndrBrokerStatus();
              if (typeof refreshThndr === 'function') refreshThndr();
              if (typeof refreshEngineStatus === 'function') refreshEngineStatus();
              showToast('🎉 Thndr X Authenticated! 24/7 Autopilot is Active.', 'success');
            }
          } catch {}
        }, 1500);
      } else {
        throw new Error(res?.error || res?.reason || 'Invalid verification code. Please check your email.');
      }
    } catch (err) {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = 'rgba(239,68,68,0.15)';
        msgEl.style.border = '1px solid #ef4444';
        msgEl.style.color = '#fca5a5';
        msgEl.textContent = `Verification error: ${err.message}`;
      }
    } finally {
      if (btn) btn.disabled = false;
      if (btnText) btnText.textContent = 'تأكيد الرمز • Verify Code';
    }
  });

  // Direct Session Relay / Cookie Import
  $('btn-modal-thndr-save-relay')?.addEventListener('click', async () => {
    const raw = $('modal-thndr-session-raw')?.value?.trim();
    const msgEl = $('modal-thndr-msg');

    if (!raw) {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = 'rgba(239,68,68,0.15)';
        msgEl.style.border = '1px solid #ef4444';
        msgEl.style.color = '#fca5a5';
        msgEl.textContent = 'Please paste valid JSON session tokens or cookies.';
      }
      return;
    }

    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = 'rgba(239,68,68,0.15)';
        msgEl.style.border = '1px solid #ef4444';
        msgEl.style.color = '#fca5a5';
        msgEl.textContent = 'Invalid JSON syntax. Please verify the copied format.';
      }
      return;
    }

    try {
      const res = await api('/api/portal/thndr/relay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: thndrModalTargetUser,
          cookies: parsed.cookies || (Array.isArray(parsed) ? parsed : null),
          session: parsed.session || parsed.localStorage || (parsed.firebase_token ? parsed : null)
        })
      });

      if (res && res.ok) {
        showToast('Session tokens imported to Raspberry Pi vault!', 'success');
        $('modal-thndr-login').style.display = 'none';
        await checkThndrBrokerStatus();
        if (typeof refreshThndr === 'function') refreshThndr();
        if (typeof refreshEngineStatus === 'function') refreshEngineStatus();
      } else {
        throw new Error(res?.error || 'Failed to save session');
      }
    } catch (err) {
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = 'rgba(239,68,68,0.15)';
        msgEl.style.border = '1px solid #ef4444';
        msgEl.style.color = '#fca5a5';
        msgEl.textContent = `Import failed: ${err.message}`;
      }
    }
  });

  // Disconnect Thndr Session Button
  $('btn-modal-thndr-disconnect')?.addEventListener('click', async () => {
    if (!confirm('Disconnect Thndr X session and reset credentials on Raspberry Pi?')) return;
    try {
      await api('/api/portal/thndr/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: thndrModalTargetUser })
      });
      if (typeof showToast === 'function') showToast('Thndr disconnected successfully.', 'info');
      await checkThndrBrokerStatus();
      if (typeof refreshThndr === 'function') refreshThndr();
    } catch (err) {
      if (typeof showToast === 'function') showToast('Disconnect failed: ' + err.message, 'error');
    }
  });

  // Reset & Re-login Button (Modal & Hub)
  $('btn-modal-thndr-reset-relogin')?.addEventListener('click', () => {
    window.resetThndrAndRelogin(thndrModalTargetUser);
  });
  $('btn-thndr-reset-hub')?.addEventListener('click', () => {
    window.resetThndrAndRelogin();
  });
}

// Global function to reset Thndr X login and sign in again
window.resetThndrAndRelogin = async function(user = null) {
  const targetUser = user || thndrModalTargetUser || (typeof currentActiveUser !== 'undefined' ? currentActiveUser : 'Ahmed');
  if (!confirm(`Are you sure you want to reset the Thndr X session for ${targetUser} and sign in again? This clears all cached session tokens.`)) return;

  if (typeof showToast === 'function') showToast('Resetting Thndr X session and launching clean login...', 'info');

  try {
    const res = await api('/api/portal/thndr/reset-and-relogin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: targetUser })
    });

    if (res && res.ok) {
      if (typeof showToast === 'function') showToast('Session reset! Opening fresh Thndr X login...', 'success');
      if (typeof window.openThndrLoginModal === 'function') {
        window.openThndrLoginModal(targetUser);
      }
      await checkThndrBrokerStatus();
      if (typeof refreshThndr === 'function') refreshThndr();
    } else {
      throw new Error(res?.error || res?.message || 'Failed to reset session');
    }
  } catch (err) {
    if (typeof showToast === 'function') showToast('Reset failed: ' + err.message, 'error');
  }
};

window.openThndrLoginModal = function(user = null) {
  console.log('[Thndr] openThndrLoginModal invoked for user:', user);
  thndrModalTargetUser = user || (typeof currentActiveUser !== 'undefined' ? currentActiveUser : 'Ahmed');

  // Ensure listeners are bound even if DOM was loaded after script
  initThndrModal();

  const modal = $('modal-thndr-login');
  if (!modal) {
    console.error('[Thndr] modal-thndr-login element not found in DOM!');
    alert('Thndr Login dialog could not be loaded. Please refresh the page.');
    return;
  }

  const targetEl = $('modal-thndr-target-user');
  if (targetEl) targetEl.textContent = thndrModalTargetUser;

  if (thndrApprovalPollInterval) { clearInterval(thndrApprovalPollInterval); thndrApprovalPollInterval = null; }
  if (thndrCountdownInterval) { clearInterval(thndrCountdownInterval); thndrCountdownInterval = null; }

  // Reset modal view to default Live Remote Control tab
  const tabRemote = $('modal-thndr-tab-remote');
  const tabOtp = $('modal-thndr-tab-otp');
  const tabRelay = $('modal-thndr-tab-relay');
  const btnRemote = $('tab-btn-thndr-remote');
  const btnOtp = $('tab-btn-thndr-otp');
  const btnRelay = $('tab-btn-thndr-relay');

  if (tabRemote) tabRemote.style.display = 'block';
  if (tabOtp) tabOtp.style.display = 'none';
  if (tabRelay) tabRelay.style.display = 'none';
  if (btnRemote) { btnRemote.style.color = '#38bdf8'; btnRemote.style.borderBottom = '2px solid #38bdf8'; }
  if (btnOtp) { btnOtp.style.color = '#94a3b8'; btnOtp.style.borderBottom = 'none'; }
  if (btnRelay) { btnRelay.style.color = '#94a3b8'; btnRelay.style.borderBottom = 'none'; }

  const stepEmail = $('modal-thndr-step-email');
  const stepOtp = $('modal-thndr-step-otp');
  const stepApp2fa = $('modal-thndr-step-app-2fa');
  const stepSuccess = $('modal-thndr-step-success');

  if (stepEmail) stepEmail.style.display = 'block';
  if (stepOtp) stepOtp.style.display = 'none';
  if (stepApp2fa) stepApp2fa.style.display = 'none';
  if (stepSuccess) stepSuccess.style.display = 'none';

  const msgEl = $('modal-thndr-msg');
  if (msgEl) { msgEl.style.display = 'none'; msgEl.textContent = ''; }

  // Clear OTP digits
  document.querySelectorAll('.thndr-otp-digit').forEach(d => { d.value = ''; });

  modal.style.display = 'flex';
  modal.style.zIndex = '99999';

  // Check if a remote session is already running on Pi and attach to it
  api(`/api/portal/thndr/remote-status/${thndrModalTargetUser}`).then(status => {
    if (status && status.ok && status.active) {
      if (window.appWebSocket && window.appWebSocket.readyState === WebSocket.OPEN) {
        window.appWebSocket.send(JSON.stringify({
          type: 'thndr:remote:attach',
          user: thndrModalTargetUser
        }));
      }
    }
  }).catch(() => {});

  checkThndrBrokerStatus();
};

// Periodic Real-Time Thndr Broker Status Check
async function checkThndrBrokerStatus() {
  const targetUser = typeof currentActiveUser !== 'undefined' ? currentActiveUser : 'Ahmed';
  try {
    const data = await api(`/api/portal/thndr/status/${targetUser}`).catch(() => null);
    const dot = $('thndr-status-dot');
    const label = $('thndr-pill-label');
    const badge = $('modal-thndr-badge');
    const badgeText = $('modal-thndr-badge-text');

    const isLinked = !!(data && data.ok && data.status?.isLinked);
    const is2fa = !!(data?.status?.awaiting2fa || data?.status?.awaitingApproval);
    const isExpired = !!data?.status?.expired;

    if (dot) {
      dot.classList.remove('connected');
      if (isLinked) {
        dot.classList.add('connected');
        dot.style.background = '#10b981';
        dot.style.boxShadow = '0 0 10px #10b981';
      } else if (is2fa) {
        dot.style.background = '#f59e0b';
        dot.style.boxShadow = '0 0 10px rgba(245,158,11,0.6)';
      } else if (isExpired) {
        dot.style.background = '#ef4444';
        dot.style.boxShadow = '0 0 8px rgba(239,68,68,0.5)';
      } else {
        dot.style.background = '#64748b';
        dot.style.boxShadow = 'none';
      }
    }

    if (label) {
      if (isLinked) {
        label.textContent = 'THNDR: ONLINE';
        label.style.color = '#10b981';
      } else if (is2fa) {
        label.textContent = 'THNDR: 2FA REQUIRED';
        label.style.color = '#f59e0b';
      } else if (isExpired) {
        label.textContent = 'THNDR: EXPIRED';
        label.style.color = '#ef4444';
      } else {
        label.textContent = 'THNDR: SIGN IN';
        label.style.color = '#f8fafc';
      }
    }

    if (badge && badgeText) {
      if (isLinked) {
        badge.style.color = '#10b981';
        badge.style.background = 'rgba(16,185,129,0.15)';
        badge.style.border = '1px solid rgba(16,185,129,0.4)';
        badgeText.textContent = 'ONLINE / CONNECTED';
      } else if (is2fa) {
        badge.style.color = '#f59e0b';
        badge.style.background = 'rgba(245,158,11,0.15)';
        badge.style.border = '1px solid rgba(245,158,11,0.4)';
        badgeText.textContent = '2FA VERIFICATION NEEDED';
      } else if (isExpired) {
        badge.style.color = '#ef4444';
        badge.style.background = 'rgba(239,68,68,0.15)';
        badge.style.border = '1px solid rgba(239,68,68,0.4)';
        badgeText.textContent = 'SESSION EXPIRED';
      } else {
        badge.style.color = '#94a3b8';
        badge.style.background = 'rgba(148,163,184,0.12)';
        badge.style.border = '1px solid rgba(148,163,184,0.25)';
        badgeText.textContent = 'DISCONNECTED / SIGN IN';
      }
    }
  } catch {}
}

// Initial listener hookup
if (document.readyState !== 'loading') {
  initThndrModal();
} else {
  document.addEventListener('DOMContentLoaded', initThndrModal);
}

setInterval(checkThndrBrokerStatus, 6000);
checkThndrBrokerStatus();

// ==================================================================
// WHATSAPP WEB AUTOMATION & REAL-TIME ALERTS CONTROLLER
// Target Recipient: +201100093333
// ==================================================================
(function initWhatsAppController() {
  let isWaAuthenticated = false;
  let lastQrUrl = null;
  let isPolling = false;

  window.openWhatsAppModal = function() {
    const modal = $('modal-whatsapp-connect');
    if (modal) {
      modal.style.display = 'flex';
      pollWhatsApp();
    }
  };

  window.closeWhatsAppModal = function() {
    const modal = $('modal-whatsapp-connect');
    if (modal) modal.style.display = 'none';
  };

  async function pollWhatsApp() {
    if (isPolling) return;
    isPolling = true;

    try {
      let res = await fetch('/api/whatsapp/status').then(r => r.json()).catch(() => null);
      if (!res) {
        isPolling = false;
        return;
      }

      isWaAuthenticated = !!res.authenticated;
      let qrUrl = res.qrCodeUrl;

      // If not authenticated and no QR url yet, fetch directly from /api/whatsapp/qr
      if (!isWaAuthenticated && !qrUrl) {
        const qrRes = await fetch('/api/whatsapp/qr').then(r => r.json()).catch(() => null);
        if (qrRes && qrRes.qrCodeUrl) {
          qrUrl = qrRes.qrCodeUrl;
        }
      }

      // 1. Update Topbar Pill
      const pill = $('whatsapp-pill');
      const pillLabel = $('whatsapp-pill-label');
      const pillIcon = $('whatsapp-status-icon');

      if (pillLabel) {
        if (isWaAuthenticated) {
          pillLabel.textContent = 'WHATSAPP: ONLINE';
          if (pill) {
            pill.style.borderColor = 'rgba(37,211,102,0.6)';
            pill.style.background = 'rgba(37,211,102,0.15)';
          }
          if (pillIcon) pillIcon.style.color = '#25D366';
        } else {
          pillLabel.textContent = 'WHATSAPP: PAIR';
          if (pill) {
            pill.style.borderColor = 'rgba(251,191,36,0.4)';
            pill.style.background = 'rgba(251,191,36,0.1)';
          }
          if (pillIcon) pillIcon.style.color = '#fbbf24';
        }
      }

      // 2. Update System Health Tab Card
      const cardBadge = $('wa-card-badge');
      const cardStatusText = $('wa-card-status-text');
      const cardQrImg = $('wa-card-qr-img');
      const cardQrPlaceholder = $('wa-card-qr-placeholder');

      if (cardBadge) {
        if (isWaAuthenticated) {
          cardBadge.className = 'badge badge-good';
          cardBadge.style.background = 'rgba(37,211,102,0.18)';
          cardBadge.style.color = '#25D366';
          cardBadge.style.border = '1px solid rgba(37,211,102,0.4)';
          cardBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i> Connected';
        } else {
          cardBadge.className = 'badge badge-offline';
          cardBadge.style.background = 'rgba(251,191,36,0.15)';
          cardBadge.style.color = '#fbbf24';
          cardBadge.style.border = '1px solid rgba(251,191,36,0.3)';
          cardBadge.innerHTML = '<i class="fa-solid fa-qrcode"></i> Scan QR to Pair';
        }
      }

      if (cardStatusText) {
        cardStatusText.textContent = isWaAuthenticated ? '● Connected (+201100093333)' : 'Awaiting QR Scan';
        cardStatusText.style.color = isWaAuthenticated ? '#25D366' : '#fbbf24';
      }

      if (isWaAuthenticated) {
        if (cardQrImg) cardQrImg.style.display = 'none';
        if (cardQrPlaceholder) {
          cardQrPlaceholder.style.display = 'flex';
          cardQrPlaceholder.innerHTML = '<i class="fa-solid fa-circle-check fa-3x" style="color:#25D366; margin-bottom:8px;"></i><div style="font-size:11.5px; font-weight:800; color:#10b981;">Connected!</div>';
        }
      } else if (qrUrl) {
        if (cardQrImg) {
          cardQrImg.src = qrUrl;
          cardQrImg.style.display = 'block';
        }
        if (cardQrPlaceholder) cardQrPlaceholder.style.display = 'none';
      }

      // 3. Update Modal View
      const modalBadge = $('modal-wa-status-badge');
      const modalBadgeText = $('modal-wa-badge-text');
      const modalUnlinked = $('modal-wa-body-unlinked');
      const modalLinked = $('modal-wa-body-linked');
      const modalQrImg = $('modal-wa-qr-img');
      const modalQrPlaceholder = $('modal-wa-qr-placeholder');

      if (modalBadgeText) {
        modalBadgeText.textContent = isWaAuthenticated ? 'CONNECTED' : 'AWAITING PAIRING';
      }
      if (modalBadge) {
        modalBadge.style.color = isWaAuthenticated ? '#25D366' : '#fbbf24';
        modalBadge.style.borderColor = isWaAuthenticated ? 'rgba(37,211,102,0.4)' : 'rgba(251,191,36,0.3)';
      }

      if (isWaAuthenticated) {
        if (modalUnlinked) modalUnlinked.style.display = 'none';
        if (modalLinked) modalLinked.style.display = 'block';
      } else {
        if (modalUnlinked) modalUnlinked.style.display = 'block';
        if (modalLinked) modalLinked.style.display = 'none';

        if (qrUrl) {
          if (modalQrImg) {
            modalQrImg.src = qrUrl;
            modalQrImg.style.display = 'block';
          }
          if (modalQrPlaceholder) modalQrPlaceholder.style.display = 'none';
        }

        if (res.rawQr) {
          const rawBar = $('wa-raw-qr-bar');
          const rawTxt = $('wa-raw-qr-text');
          if (rawBar) rawBar.style.display = 'flex';
          if (rawTxt) rawTxt.textContent = res.rawQr;
        }
      }
    } catch (_) {}

    isPolling = false;
  }

  // Switch between QR code and Phone Pairing Code tabs
  window.switchWaPairTab = function(tab) {
    const paneQr = $('wa-subpane-qr');
    const paneCode = $('wa-subpane-code');
    const btnQr = $('tab-btn-wa-qr');
    const btnCode = $('tab-btn-wa-code');
    if (tab === 'code') {
      if (paneQr) paneQr.style.display = 'none';
      if (paneCode) paneCode.style.display = 'block';
      if (btnQr) {
        btnQr.style.background = 'transparent';
        btnQr.style.color = '#94a3b8';
        btnQr.style.borderColor = 'transparent';
      }
      if (btnCode) {
        btnCode.style.background = 'rgba(56,189,248,0.2)';
        btnCode.style.color = '#38bdf8';
        btnCode.style.borderColor = 'rgba(56,189,248,0.4)';
      }
    } else {
      if (paneQr) paneQr.style.display = 'block';
      if (paneCode) paneCode.style.display = 'none';
      if (btnQr) {
        btnQr.style.background = 'rgba(37,211,102,0.2)';
        btnQr.style.color = '#25D366';
        btnQr.style.borderColor = 'rgba(37,211,102,0.4)';
      }
      if (btnCode) {
        btnCode.style.background = 'transparent';
        btnCode.style.color = '#94a3b8';
        btnCode.style.borderColor = 'transparent';
      }
    }
  };

  // Action Button Handlers
  async function handleRefreshQr() {
    if (typeof showToast === 'function') showToast('Refreshing WhatsApp QR...', 'Contacting headless browser engine', 'info');
    const modalQrImg = $('modal-wa-qr-img');
    const modalQrPlaceholder = $('modal-wa-qr-placeholder');
    if (modalQrPlaceholder) {
      modalQrPlaceholder.style.display = 'flex';
      modalQrPlaceholder.innerHTML = '<i class="fa-solid fa-spinner fa-spin fa-2x" style="color:var(--accent); margin-bottom:8px;"></i><div style="font-size:12px; font-weight:800;">Contacting browser engine...</div>';
    }
    if (modalQrImg) modalQrImg.style.display = 'none';
    await fetch('/api/whatsapp/start', { method: 'POST' }).catch(() => {});
    const qrRes = await fetch('/api/whatsapp/qr').then(r => r.json()).catch(() => null);
    if (qrRes && qrRes.qrCodeUrl) {
      if (modalQrImg) {
        modalQrImg.src = qrRes.qrCodeUrl;
        modalQrImg.style.display = 'block';
      }
      if (modalQrPlaceholder) modalQrPlaceholder.style.display = 'none';
    }
    if (qrRes && qrRes.rawQr) {
      const rawBar = $('wa-raw-qr-bar');
      const rawTxt = $('wa-raw-qr-text');
      if (rawBar) rawBar.style.display = 'flex';
      if (rawTxt) rawTxt.textContent = qrRes.rawQr;
    }
    await pollWhatsApp();
  }

  async function handleResetSession() {
    if (!confirm('Are you sure you want to reset WhatsApp session? This will wipe corrupted session files and generate a brand-new QR code.')) return;
    if (typeof showToast === 'function') showToast('Resetting WhatsApp Session...', 'Purging corrupted tokens', 'info');
    const modalQrImg = $('modal-wa-qr-img');
    const modalQrPlaceholder = $('modal-wa-qr-placeholder');
    if (modalQrPlaceholder) {
      modalQrPlaceholder.style.display = 'flex';
      modalQrPlaceholder.innerHTML = '<i class="fa-solid fa-spinner fa-spin fa-2x" style="color:#ef4444; margin-bottom:8px;"></i><div style="font-size:12px; font-weight:800; color:#ef4444;">Purging session and relaunching...</div>';
    }
    if (modalQrImg) modalQrImg.style.display = 'none';

    await fetch('/api/whatsapp/reset', { method: 'POST' }).catch(() => {});
    await new Promise(r => setTimeout(r, 4000));
    await handleRefreshQr();
    if (typeof showToast === 'function') showToast('WhatsApp Session Reset', 'Fresh clean session generated!', 'success');
  }

  async function handleGetPairingCode() {
    const phoneInput = $('input-wa-pair-phone');
    const phone = phoneInput ? phoneInput.value.trim() : '01100093333';
    const btn = $('btn-wa-get-code');
    const display = $('wa-pairing-code-display');
    const codeText = $('wa-pairing-code-text');

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';
    }

    try {
      const res = await fetch('/api/whatsapp/pair-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      }).then(r => r.json());

      if (res && res.ok && res.pairingCode) {
        if (codeText) codeText.textContent = res.pairingCode;
        if (display) display.style.display = 'block';
        if (typeof showToast === 'function') showToast('Pairing Code Generated!', res.pairingCode, 'success');
      } else {
        alert(res?.error || 'Failed to generate code. Make sure browser is running and try again.');
      }
    } catch (err) {
      alert('Error requesting pairing code: ' + err.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = 'Get Code';
      }
    }
  }

  async function handleTestAlert() {
    const msgEl = $('modal-wa-msg');
    if (msgEl) {
      msgEl.style.display = 'block';
      msgEl.style.background = 'rgba(56,189,248,0.15)';
      msgEl.style.color = '#38bdf8';
      msgEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending test trade alert to +201100093333...';
    }

    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: '+201100093333',
          message: '🔔 *[THOTH_AI // QUANT TEST ALERT]*\n\n✅ WhatsApp Web alerts engine online!\nTarget: +201100093333\nTimestamp: ' + new Date().toLocaleTimeString('en-US', { timeZone: 'Africa/Cairo' }) + ' Cairo Time\n\n_All EGX Autopilot trade executions will be dispatched instantly here._'
        })
      }).then(r => r.json());

      if (msgEl) {
        if (res.ok) {
          msgEl.style.background = 'rgba(37,211,102,0.18)';
          msgEl.style.color = '#25D366';
          msgEl.innerHTML = '<i class="fa-solid fa-check"></i> Test alert sent successfully to +201100093333!';
        } else {
          msgEl.style.background = 'rgba(239,68,68,0.18)';
          msgEl.style.color = '#ef4444';
          msgEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Error: ' + (res.error || 'Failed to dispatch');
        }
      }
      if (typeof showToast === 'function') showToast('WhatsApp Alert Dispatched', res.ok ? 'Sent to +201100093333' : 'Failed', res.ok ? 'success' : 'error');
    } catch (err) {
      if (msgEl) {
        msgEl.style.background = 'rgba(239,68,68,0.18)';
        msgEl.style.color = '#ef4444';
        msgEl.textContent = 'Network error: ' + err.message;
      }
    }
  }

  async function handleSendDailyReport() {
    const msgEl = $('modal-wa-msg');
    if (msgEl) {
      msgEl.style.display = 'block';
      msgEl.style.background = 'rgba(56,189,248,0.15)';
      msgEl.style.color = '#38bdf8';
      msgEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating 14:30 Market Close Report for +201100093333...';
    }

    try {
      const res = await fetch('/api/whatsapp/send-daily-summary', { method: 'POST' }).then(r => r.json());
      if (msgEl) {
        if (res.ok) {
          msgEl.style.background = 'rgba(37,211,102,0.18)';
          msgEl.style.color = '#25D366';
          msgEl.innerHTML = '<i class="fa-solid fa-check"></i> 14:30 Daily Market Summary sent to +201100093333!';
        } else {
          msgEl.style.background = 'rgba(239,68,68,0.18)';
          msgEl.style.color = '#ef4444';
          msgEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> ' + (res.error || 'Failed to send');
        }
      }
      if (typeof showToast === 'function') showToast('14:30 Daily Report Sent', res.ok ? 'Delivered to +201100093333' : 'Error', res.ok ? 'success' : 'error');
    } catch (err) {
      if (msgEl) {
        msgEl.style.background = 'rgba(239,68,68,0.18)';
        msgEl.style.color = '#ef4444';
        msgEl.textContent = 'Network error: ' + err.message;
      }
    }
  }

  // Bind Buttons
  $('btn-wa-refresh-qr')?.addEventListener('click', handleRefreshQr);
  $('btn-modal-wa-refresh')?.addEventListener('click', handleRefreshQr);
  $('btn-modal-wa-reset')?.addEventListener('click', handleResetSession);
  $('btn-modal-wa-start-engine')?.addEventListener('click', handleRefreshQr);
  $('btn-wa-get-code')?.addEventListener('click', handleGetPairingCode);
  $('btn-copy-raw-qr')?.addEventListener('click', () => {
    const txt = $('wa-raw-qr-text')?.textContent;
    if (txt) {
      navigator.clipboard.writeText(txt).then(() => {
        if (typeof showToast === 'function') showToast('Raw QR Copied!', 'Exact pairing URI copied to clipboard', 'success');
      }).catch(() => {
        prompt('Copy this exact QR pairing link:', txt);
      });
    }
  });
  $('btn-wa-test-alert')?.addEventListener('click', handleTestAlert);
  $('btn-modal-wa-test-alert')?.addEventListener('click', handleTestAlert);
  $('btn-wa-send-summary')?.addEventListener('click', handleSendDailyReport);
  $('btn-modal-wa-send-daily')?.addEventListener('click', handleSendDailyReport);

  // Poll regularly
  setInterval(pollWhatsApp, 5000);
  pollWhatsApp();
})();




// HUD audio & capital calculator control wiring
$('hud-audio')?.addEventListener('click', () => {
  speechEnabled = !speechEnabled;
  try { localStorage.setItem('thoth_speech', speechEnabled ? 'on' : 'off'); } catch {}
  updateSpeechToggleUI();
  const hudAudio = $('hud-audio');
  if (hudAudio) {
    hudAudio.setAttribute('aria-pressed', speechEnabled ? 'true' : 'false');
    hudAudio.innerHTML = speechEnabled ? '<i class="fa-solid fa-volume-high"></i>' : '<i class="fa-solid fa-volume-xmark"></i>';
  }
  if (!speechEnabled) cancelSpeech();
  if (typeof showToast === 'function') showToast(speechEnabled ? 'Spoken replies enabled' : 'Spoken replies muted', 'info');
});

$('btn-open-capital-calc')?.addEventListener('click', () => {
  const modal = $('modal-capital-calc') || $('size-modal');
  if (modal) modal.style.display = 'flex';
  else if (typeof showToast === 'function') showToast('Capital Calculator opened', 'info');
});

// Antigravity Omniscient Post-Market Self-Evolution Helpers (1D, 1W, 2W, 1M)
window.queryEvolution = async function queryEvolution(horizon = '1m') {
  const h = String(horizon || '1m').toLowerCase();
  return await api(`/api/egx/evolution/${h}`);
};
window.triggerEvolution = async function triggerEvolution(horizon = '1m') {
  const h = String(horizon || '1m').toLowerCase();
  return await api(`/api/egx/evolution/${h}?run=true`);
};
window.queryOneWeekEvolution = async function queryOneWeekEvolution() {
  return await api('/api/egx/evolution/1w');
};
window.triggerOneWeekEvolution = async function triggerOneWeekEvolution() {
  return await api('/api/egx/evolution/1w?run=true');
};
window.queryTwoWeekEvolution = async function queryTwoWeekEvolution() {
  return await api('/api/egx/evolution/2w');
};
window.triggerTwoWeekEvolution = async function triggerTwoWeekEvolution() {
  return await api('/api/egx/evolution/2w?run=true');
};
window.queryOneMonthEvolution = async function queryOneMonthEvolution() {
  return await api('/api/egx/evolution/1m');
};
window.triggerOneMonthEvolution = async function triggerOneMonthEvolution() {
  return await api('/api/egx/evolution/1m?run=true');
};

// US Markets Post-Market Self-Evolution Helpers
window.queryUSEvolution = async function queryUSEvolution(horizon = '1m') {
  const h = String(horizon || '1m').toLowerCase();
  return await api(`/api/us/evolution/${h}`);
};
window.triggerUSEvolution = async function triggerUSEvolution(horizon = '1m') {
  const h = String(horizon || '1m').toLowerCase();
  return await api(`/api/us/evolution/${h}?run=true`);
};
window.queryUSOneMonthEvolution = async function queryUSOneMonthEvolution() {
  return await api('/api/us/evolution/1m');
};
window.triggerUSOneMonthEvolution = async function triggerUSOneMonthEvolution() {
  return await api('/api/us/evolution/1m?run=true');
};

// UAE Markets Post-Market Self-Evolution Helpers
window.queryUAEEvolution = async function queryUAEEvolution(horizon = '1m') {
  const h = String(horizon || '1m').toLowerCase();
  return await api(`/api/uae/evolution?horizon=${h}`);
};
window.triggerUAEEvolution = async function triggerUAEEvolution(horizon = '1m') {
  const h = String(horizon || '1m').toLowerCase();
  return await api(`/api/uae/evolution?horizon=${h}&run=true`);
};
window.queryUAEOneDayEvolution = async function queryUAEOneDayEvolution() {
  return await api('/api/uae/evolution/1d');
};
window.triggerUAEOneDayEvolution = async function triggerUAEOneDayEvolution() {
  return await api('/api/uae/evolution/1d?run=true');
};
window.queryUAEOneWeekEvolution = async function queryUAEOneWeekEvolution() {
  return await api('/api/uae/evolution/1w');
};
window.triggerUAEOneWeekEvolution = async function triggerUAEOneWeekEvolution() {
  return await api('/api/uae/evolution/1w?run=true');
};
window.queryUAETwoWeekEvolution = async function queryUAETwoWeekEvolution() {
  return await api('/api/uae/evolution/2w');
};
window.triggerUAETwoWeekEvolution = async function triggerUAETwoWeekEvolution() {
  return await api('/api/uae/evolution/2w?run=true');
};
window.queryUAEOneMonthEvolution = async function queryUAEOneMonthEvolution() {
  return await api('/api/uae/evolution/1m');
};
window.triggerUAEOneMonthEvolution = async function triggerUAEOneMonthEvolution() {
  return await api('/api/uae/evolution/1m?run=true');
};


