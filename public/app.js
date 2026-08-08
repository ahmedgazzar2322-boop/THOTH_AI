// ============================================================
// THOTH_AI Command Center — frontend application logic
// ============================================================

const RING_CIRCUMFERENCE = 327; // matches stroke-dasharray in styles.css

// ---------- helpers ----------
function $(id) { return document.getElementById(id); }

function escapeHtml(str) {
  const div = document.createElement('div');
  div.innerText = str == null ? '' : String(str);
  return div.innerHTML;
}

const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Animates a stat/number element from its previous value to a new one with
// easing, then flashes it — the "premium dashboard" tick you see on numbers
// that just changed, instead of a flat text swap.
function animateNumber(el, rawValue, { decimals = 0, prefix = '', suffix = '' } = {}) {
  if (!el) return;
  const target = parseFloat(String(rawValue).replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(target)) { el.innerText = String(rawValue); return; }

  const from = parseFloat(el.dataset.rawValue ?? target);
  el.dataset.rawValue = String(target);

  if (prefersReducedMotion || from === target) {
    el.innerText = `${prefix}${target.toFixed(decimals)}${suffix}`;
    return;
  }

  const duration = 700;
  const start = performance.now();
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const current = from + (target - from) * easeOutCubic(t);
    el.innerText = `${prefix}${current.toFixed(decimals)}${suffix}`;
    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      el.innerText = `${prefix}${target.toFixed(decimals)}${suffix}`;
      el.classList.add('flash');
      setTimeout(() => el.classList.remove('flash'), 450);
    }
  }
  requestAnimationFrame(tick);
}

function showToast(message, type = 'success') {
  const stack = $('toast-stack');
  if (!stack) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa-solid ${type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check'}"></i><span>${escapeHtml(message)}</span>`;
  stack.appendChild(toast);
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

// ---------- clock ----------
function tickClock() {
  const el = $('clock');
  if (el) el.innerText = new Date().toLocaleTimeString('en-US', { hour12: false });
}

// ---------- sound toggle ----------
let soundOn = true;
const soundToggle = $('sound-toggle');
if (soundToggle) {
  soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    soundToggle.querySelector('i').className = soundOn ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark';
  });
}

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

    pushTelemetryPoint(data.cpu, data.ram);
  } catch {
    setConnection(false);
    if ($('tel-status')) $('tel-status').innerText = 'OFFLINE';
  }
}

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
  if (!tbody) return;
  const rows = summary.closed_trades || [];
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-hint">No closed trades yet.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map((t) => `
    <tr>
      <td>${escapeHtml(t.symbol)}</td>
      <td>${t.shares}</td>
      <td>${Number(t.buy_price).toFixed(2)}</td>
      <td>${Number(t.sell_price).toFixed(2)}</td>
      <td class="${t.profit_loss >= 0 ? 'pnl-pos' : 'pnl-neg'}">${Number(t.profit_loss).toFixed(2)}</td>
    </tr>
  `).join('');
}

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

// ---------- whatsapp ----------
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
    if ($('wa-message-count')) $('wa-message-count').innerText = data.message_count;
    if ($('wa-delay')) $('wa-delay').innerText = `${data.delay_seconds}s`;

    const list = $('wa-recent');
    if (list) {
      if (!data.recent.length) {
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

$('btn-restart')?.addEventListener('click', async () => {
  if (!confirm('Restart all THOTH_AI daemons now? The server will briefly go offline.')) return;
  try {
    const data = await api('/api/system/restart', { method: 'POST' });
    showToast(data.reply, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// ---------- chat ----------
const chatForm = $('chat-form');
const chatInput = $('chat-input');
const chatMessages = $('chat-messages');
const typingIndicator = $('typing-indicator');
const modelSelect = $('model-select');

async function loadModels() {
  if (!modelSelect) return;
  try {
    const data = await api('/api/models');
    modelSelect.innerHTML = data.models.map((m) => `
      <option value="${m.key}" ${!m.available ? 'disabled' : ''} ${m.key === data.default ? 'selected' : ''}>
        ${escapeHtml(m.label)}${m.available ? '' : ' (no key)'}
      </option>
    `).join('');
  } catch {
    modelSelect.innerHTML = '<option value="">Model unavailable</option>';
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

chatForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  appendMessage('user', text);
  chatInput.value = '';
  if (typingIndicator) typingIndicator.hidden = false;

  try {
    const data = await api('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, model: modelSelect?.value }),
    });
    appendMessage('bot', data.reply || 'No response received.');
  } catch (err) {
    appendMessage('bot', `Error: ${err.message}`);
  } finally {
    if (typingIndicator) typingIndicator.hidden = true;
  }
});

$('chat-clear')?.addEventListener('click', () => {
  if (chatMessages) chatMessages.innerHTML = '';
});

// ---------- boot ----------
initTelemetryChart();
tickClock();
setInterval(tickClock, 1000);

refreshStats();
refreshChecks();
refreshJournal();
refreshWhatsapp();
refreshPcActivity();
refreshExpenses();
loadModels();

setInterval(refreshStats, 3000);
setInterval(refreshChecks, 15000);
setInterval(refreshJournal, 20000);
setInterval(refreshWhatsapp, 15000);
setInterval(refreshPcActivity, 15000);
setInterval(refreshExpenses, 20000);
