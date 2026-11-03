/**
 * trade_watchdog.js — SABEQ Real-Time Trade Protection & Downside Exit Watchdog
 * 
 * Automatically monitors user-purchased stocks and triggers an unmissable
 * high-priority alert upon opening the site if a stock breaches stop loss,
 * reverses mid-week, hits profit targets, or experiences institutional dumping.
 */

(function() {
  'use strict';

  const STORAGE_KEY = 'sabeq_user_tracked_trades';
  const CLOSED_KEY = 'sabeq_user_closed_trades';
  let activeAlerts = [];
  let evaluatedPositions = [];

  // Helper: Play Alert Audio Chime
  function playAlertSound(type = 'danger') {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      if (type === 'success') {
        // Upward chord for profit target
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.12); // E5
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.24); // G5
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);
        osc.start();
        osc.stop(ctx.currentTime + 0.6);
      } else {
        // Urgent warning dual pulse for stop loss / breakdown
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(330, ctx.currentTime + 0.15);
        osc.frequency.setValueAtTime(440, ctx.currentTime + 0.3);
        osc.frequency.setValueAtTime(330, ctx.currentTime + 0.45);
        gain.gain.setValueAtTime(0.35, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.7);
        osc.start();
        osc.stop(ctx.currentTime + 0.7);
      }
    } catch (_) {}
  }

  // Load tracked trades from LocalStorage
  function getTrackedTrades() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  // Save tracked trades to LocalStorage
  function saveTrackedTrades(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      updateFloatingWidgetBadge();
    } catch (_) {}
  }

  // Record a closed trade
  function archiveTrade(trade, outcome) {
    try {
      const raw = localStorage.getItem(CLOSED_KEY);
      const history = Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];
      history.unshift({
        ...trade,
        closedAt: new Date().toISOString(),
        outcome: outcome || 'CLOSED_BY_USER'
      });
      localStorage.setItem(CLOSED_KEY, JSON.stringify(history.slice(0, 50)));
    } catch (_) {}
  }

  // Check alerts against backend API
  async function evaluateAndCheckAlerts() {
    const trades = getTrackedTrades();
    if (!trades.length) {
      updateFloatingWidgetBadge(0, false);
      return;
    }

    try {
      const res = await fetch('/api/trades/check-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ positions: trades })
      });

      if (!res.ok) return;
      const data = await res.json();

      if (data && data.ok) {
        evaluatedPositions = data.activePositions || [];
        activeAlerts = data.alerts || [];

        updateFloatingWidgetBadge(trades.length, activeAlerts.length > 0);

        // If there are urgent alerts, present the Strong Alert Pop-Up immediately!
        if (activeAlerts.length > 0) {
          showStrongAlertModal(activeAlerts[0]);
        }
      }
    } catch (err) {
      console.warn('[SabeqWatchdog] Alert check error:', err.message);
    }
  }

  // Render Strong Alert Modal
  function showStrongAlertModal(alert) {
    let overlay = document.getElementById('sabeqAlertOverlay');
    if (!overlay) {
      injectDomElements();
      overlay = document.getElementById('sabeqAlertOverlay');
    }

    const card = document.getElementById('sabeqAlertCard');
    const isSuccess = alert.severity === 'SUCCESS';
    const isCritical = alert.severity === 'CRITICAL';

    // Apply severity classes
    card.className = 'sabeq-alert-card' + (isSuccess ? ' type-success' : (isCritical ? ' type-critical' : ''));

    // Sound alert
    playAlertSound(isSuccess ? 'success' : 'danger');

    // Populate data
    document.getElementById('sabeqAlertIcon').className = isSuccess 
      ? 'fa-solid fa-bullseye' 
      : (isCritical ? 'fa-solid fa-triangle-exclamation' : 'fa-solid fa-shield-halved');

    document.getElementById('sabeqAlertBadge').textContent = isSuccess ? 'PROFIT TARGET HIT' : 'URGENT EXIT REQUIRED';
    document.getElementById('sabeqAlertTitleAr').textContent = alert.titleAr;
    document.getElementById('sabeqAlertTitleEn').textContent = alert.titleEn;

    document.getElementById('sabeqAlertEntryVal').textContent = `${alert.entryPrice.toFixed(2)} EGP`;
    document.getElementById('sabeqAlertLiveVal').textContent = `${alert.livePrice.toFixed(2)} EGP`;
    
    const pnlEl = document.getElementById('sabeqAlertPnlVal');
    const isPos = alert.pnlPct >= 0;
    pnlEl.textContent = `${isPos ? '+' : ''}${alert.pnlPct}% (${isPos ? '+' : ''}${alert.pnlEgp.toLocaleString()} EGP)`;
    pnlEl.className = 's-val ' + (isPos ? 'success' : 'danger');

    document.getElementById('sabeqAlertReasonText').textContent = `${alert.reasonAr} — ${alert.actionAdviceAr}`;

    // Configure Action Buttons
    const btnSell = document.getElementById('sabeqAlertBtnSell');
    btnSell.innerHTML = isSuccess 
      ? '<i class="fa-solid fa-check"></i> I Sold & Took Profit (إغلاق وتأمين الربح)' 
      : '<i class="fa-solid fa-hand-holding-dollar"></i> I Sold This Stock (تم تنفيذ البيع)';
    
    btnSell.onclick = () => {
      closeTrackedTrade(alert.id, isSuccess ? 'PROFIT_TAKEN' : 'STOPPED_OUT');
      closeStrongAlertModal();
    };

    overlay.classList.add('active');
  }

  function closeStrongAlertModal() {
    const overlay = document.getElementById('sabeqAlertOverlay');
    if (overlay) overlay.classList.remove('active');
  }

  // Close or remove a tracked trade
  function closeTrackedTrade(tradeId, outcome = 'CLOSED') {
    const trades = getTrackedTrades();
    const target = trades.find(t => t.id === tradeId || t.symbol === tradeId);
    if (target) {
      archiveTrade(target, outcome);
      const filtered = trades.filter(t => t.id !== tradeId && t.symbol !== tradeId);
      saveTrackedTrades(filtered);
      renderDrawerTradesList();
      evaluateAndCheckAlerts();
    }
  }

  // Update badge count
  function updateFloatingWidgetBadge(count = null, hasAlert = false) {
    const badge = document.getElementById('sabeqTrackerBadge');
    if (!badge) return;
    const trades = count !== null ? count : getTrackedTrades().length;
    badge.textContent = trades;
    badge.classList.toggle('has-alert', hasAlert);
  }

  // Toast Notification System
  function showWatchdogToast(msg, icon = 'fa-shield-halved') {
    if (typeof window.showToast === 'function') {
      window.showToast(msg);
    }
    let toast = document.getElementById('sabeqWatchdogToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'sabeqWatchdogToast';
      toast.className = 'sabeq-watchdog-toast';
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<i class="fa-solid ${icon}" style="color:#B6E36C; font-size:16px;"></i> <span>${msg}</span>`;
    toast.classList.add('visible');
    setTimeout(() => {
      toast.classList.remove('visible');
    }, 4500);
  }

  // Check if a symbol is already actively tracked
  function isTradeTracked(symbol) {
    const sym = String(symbol || '').toUpperCase().trim();
    const trades = getTrackedTrades();
    return trades.some(t => t.symbol === sym);
  }

  // 1-Click Instant Zero-Friction Tracking (NO info requested from user!)
  function trackTradeInstantly(symbol, defaultPrice, targetPrice, stopPrice, horizon, btnElement) {
    const sym = String(symbol || 'SWDY').toUpperCase().trim();
    const entry = Number(defaultPrice) > 0 ? Number(defaultPrice) : 10.0;
    const target = Number(targetPrice) > 0 ? Number(targetPrice) : Number((entry * 1.18).toFixed(2));
    const stop = Number(stopPrice) > 0 ? Number(stopPrice) : Number((entry * 0.95).toFixed(2));
    const hor = String(horizon || '1W').toUpperCase();

    const trades = getTrackedTrades();
    const existingIndex = trades.findIndex(t => t.symbol === sym);

    if (existingIndex !== -1) {
      showWatchdogToast(`سهم ${sym} قيد الحماية والتتبع بالفعل! سننبهك فوراً عند حينه.`, 'fa-circle-check');
      if (btnElement) {
        btnElement.innerHTML = '<i class="fa-solid fa-circle-check"></i> Tracked';
        btnElement.style.background = 'var(--accent, #B6E36C)';
        btnElement.style.color = '#0B0E10';
      }
      return;
    }

    const newTrade = {
      id: `trade_${sym}_${Date.now()}`,
      symbol: sym,
      entryPrice: entry,
      targetPrice: target,
      stopLossPrice: stop,
      horizon: hor,
      shares: 100,
      highestPrice: entry,
      openedAt: new Date().toISOString()
    };

    trades.unshift(newTrade);
    saveTrackedTrades(trades);

    // Audio chime confirmation
    playAlertSound('success');

    // Visual button update
    if (btnElement) {
      btnElement.innerHTML = '<i class="fa-solid fa-circle-check"></i> Tracked';
      btnElement.style.background = 'var(--accent, #B6E36C)';
      btnElement.style.color = '#0B0E10';
      btnElement.style.borderColor = 'var(--accent, #B6E36C)';
    }

    // Instant toast notification
    showWatchdogToast(`تم بدء حماية وتتبع سهم ${sym}! سننبهك أول ما تفتح الموقع إذا حان وقت البيع.`, 'fa-shield-halved');

    evaluateAndCheckAlerts();
  }

  // Portfolio Drawer Controls
  function openPortfolioDrawer() {
    let overlay = document.getElementById('sabeqDrawerOverlay');
    if (!overlay) {
      injectDomElements();
      overlay = document.getElementById('sabeqDrawerOverlay');
    }
    renderDrawerTradesList();
    overlay.classList.add('active');
  }

  function closePortfolioDrawer() {
    const overlay = document.getElementById('sabeqDrawerOverlay');
    if (overlay) overlay.classList.remove('active');
  }

  function renderDrawerTradesList() {
    const listEl = document.getElementById('sabeqDrawerList');
    if (!listEl) return;
    const trades = getTrackedTrades();

    if (!trades.length) {
      listEl.innerHTML = `
        <div style="text-align:center; padding:50px 20px; color:#64716C;">
          <i class="fa-solid fa-shield-halved fa-2x" style="color:#B6E36C; margin-bottom:12px; opacity:0.5;"></i>
          <p style="font-size:14px; font-weight:700; color:#F4F3EE;">No Tracked Trades Yet</p>
          <p style="font-size:12px; margin-top:4px;">Click "I Bought This" on any stock card to start automatic exit protection.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = trades.map(t => {
      const evalPos = evaluatedPositions.find(p => p.id === t.id || p.symbol === t.symbol) || t;
      const livePx = evalPos.livePrice || t.entryPrice;
      const pnlPct = evalPos.pnlPct !== undefined ? evalPos.pnlPct : 0;
      const isPos = pnlPct >= 0;
      const shouldSell = evalPos.shouldSell;
      const isSuccess = evalPos.severity === 'SUCCESS';

      return `
        <div class="sabeq-tracked-card ${shouldSell ? (isSuccess ? 'status-success' : 'status-danger') : ''}">
          <div style="display:flex; justify-content:space-between; align-items:flex-start;">
            <div>
              <span style="font-size:16px; font-weight:800; color:#F4F3EE; font-family:'JetBrains Mono';">${t.symbol}</span>
              <span style="font-size:10px; padding:2px 6px; border-radius:4px; background:#111618; color:#9AA6A1; margin-left:6px; font-weight:700;">${t.horizon || '1W'}</span>
            </div>
            <div style="text-align:right;">
              <span style="font-family:'JetBrains Mono'; font-weight:800; font-size:14px; color:${isPos ? '#34D399' : '#F87171'};">
                ${isPos ? '+' : ''}${pnlPct}%
              </span>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin:10px 0; font-size:11px; background:#0B0E10; padding:8px 10px; border-radius:8px;">
            <div><span style="color:#64716C; display:block; font-size:9px;">ENTRY</span><strong>${t.entryPrice.toFixed(2)}</strong></div>
            <div><span style="color:#64716C; display:block; font-size:9px;">LIVE</span><strong>${livePx.toFixed(2)}</strong></div>
            <div><span style="color:#64716C; display:block; font-size:9px;">TARGET</span><strong style="color:#B6E36C;">${t.targetPrice.toFixed(2)}</strong></div>
          </div>

          ${shouldSell ? `
            <div style="background:rgba(${isSuccess ? '52,211,153' : '248,113,113'},0.12); padding:8px 10px; border-radius:6px; font-size:11px; font-weight:700; color:${isSuccess ? '#34D399' : '#F87171'}; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
              <i class="fa-solid fa-circle-exclamation"></i> ${evalPos.titleEn || 'SELL SIGNAL ACTIVE'}
            </div>
          ` : ''}

          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">
            <span style="font-size:10px; color:#64716C;">Stop: ${t.stopLossPrice.toFixed(2)} EGP</span>
            <button onclick="SabeqWatchdog.closeTrade('${t.id}')" style="background:transparent; border:none; color:#F87171; font-size:11px; cursor:pointer; font-weight:700;">
              <i class="fa-solid fa-trash-can"></i> Remove
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  // Inject required HTML elements into DOM
  function injectDomElements(force = false) {
    const isPublicStatic = window.location.pathname === '/' || window.location.pathname === '/landing' || window.location.pathname === '/login';
    const hasTrades = getTrackedTrades().length > 0;

    // 1. Inject CSS if needed
    if ((!isPublicStatic || hasTrades || force) && !document.getElementById('sabeqWatchdogCss')) {
      const link = document.createElement('link');
      link.id = 'sabeqWatchdogCss';
      link.rel = 'stylesheet';
      link.href = '/trade_watchdog.css';
      document.head.appendChild(link);
    }

    // 2. Inject Floating Widget Button (Terminal & App pages only, skip marketing landing & login)
    if (!isPublicStatic && !document.getElementById('sabeqTrackerWidgetBtn')) {
      const widget = document.createElement('div');
      widget.id = 'sabeqTrackerWidgetBtn';
      widget.className = 'sabeq-tracker-widget-btn';
      widget.innerHTML = `
        <i class="fa-solid fa-shield-halved shield-icon"></i>
        <span>Tracked Trades</span>
        <span class="sabeq-tracker-badge" id="sabeqTrackerBadge">0</span>
      `;
      widget.onclick = openPortfolioDrawer;
      document.body.appendChild(widget);
    }

    // 3. Inject Strong Alert Modal
    if ((!isPublicStatic || hasTrades || force) && !document.getElementById('sabeqAlertOverlay')) {
      const alertModal = document.createElement('div');
      alertModal.id = 'sabeqAlertOverlay';
      alertModal.className = 'sabeq-alert-overlay';
      alertModal.innerHTML = `
        <div class="sabeq-alert-card" id="sabeqAlertCard">
          <div class="sabeq-alert-icon-ring">
            <i id="sabeqAlertIcon" class="fa-solid fa-triangle-exclamation"></i>
          </div>
          <span class="sabeq-alert-badge" id="sabeqAlertBadge">URGENT EXIT REQUIRED</span>
          <h2 class="sabeq-alert-title-ar" id="sabeqAlertTitleAr">تنبيه بيع عاجل لحماية رأس المال</h2>
          <div class="sabeq-alert-title-en" id="sabeqAlertTitleEn">STOP LOSS BREACHED — SELL NOW</div>

          <div class="sabeq-alert-stats">
            <div class="sabeq-stat-box">
              <div class="s-label">Entry Price</div>
              <div class="s-val" id="sabeqAlertEntryVal">-- EGP</div>
            </div>
            <div class="sabeq-stat-box">
              <div class="s-label">Current Price</div>
              <div class="s-val" id="sabeqAlertLiveVal">-- EGP</div>
            </div>
            <div class="sabeq-stat-box">
              <div class="s-label">Return P&L</div>
              <div class="s-val danger" id="sabeqAlertPnlVal">--%</div>
            </div>
          </div>

          <div class="sabeq-alert-reason" id="sabeqAlertReasonText">
            تنبيه حماية رأس المال: السهم كسر حاجز الأمان المحدد في السوينج.
          </div>

          <div class="sabeq-alert-actions">
            <button class="sabeq-alert-btn sabeq-alert-btn-snooze" onclick="SabeqWatchdog.closeAlertModal()">
              Dismiss Temporarily
            </button>
            <button class="sabeq-alert-btn sabeq-alert-btn-sell" id="sabeqAlertBtnSell">
              <i class="fa-solid fa-check"></i> I Sold This Stock
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(alertModal);
    }

    // 4. Inject Slide-over Drawer
    if ((!isPublicStatic || hasTrades || force) && !document.getElementById('sabeqDrawerOverlay')) {
      const drawer = document.createElement('div');
      drawer.id = 'sabeqDrawerOverlay';
      drawer.className = 'sabeq-drawer-overlay';
      drawer.onclick = (e) => { if (e.target === drawer) closePortfolioDrawer(); };
      drawer.innerHTML = `
        <div class="sabeq-drawer">
          <div class="sabeq-drawer-header">
            <div style="font-weight:800; font-size:16px; color:#F4F3EE; display:flex; align-items:center; gap:8px;">
              <i class="fa-solid fa-shield-halved" style="color:#B6E36C;"></i>
              <span>Active Tracked Trades</span>
            </div>
            <button onclick="SabeqWatchdog.closeDrawer()" style="background:transparent; border:none; color:#9AA6A1; font-size:20px; cursor:pointer;">&times;</button>
          </div>
          <div class="sabeq-drawer-body" id="sabeqDrawerList"></div>
        </div>
      `;
      document.body.appendChild(drawer);
    }
  }

  // Public API exported to window
  window.SabeqWatchdog = {
    trackTradeInstantly: trackTradeInstantly,
    isTradeTracked: isTradeTracked,
    openTrackModal: trackTradeInstantly, // 1-Click zero-friction tracking
    closeAlertModal: closeStrongAlertModal,
    openDrawer: openPortfolioDrawer,
    closeDrawer: closePortfolioDrawer,
    closeTrade: closeTrackedTrade,
    checkAlerts: evaluateAndCheckAlerts,
    getTrades: getTrackedTrades
  };

  // Auto-init on page mount
  function initWatchdog() {
    try {
      injectDomElements();
      updateFloatingWidgetBadge();
      evaluateAndCheckAlerts();
    } catch (e) {
      console.warn('[SabeqWatchdog] Init error:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWatchdog);
  } else {
    initWatchdog();
  }

  // Re-check periodically every 60 seconds
  setInterval(evaluateAndCheckAlerts, 60000);
})();
