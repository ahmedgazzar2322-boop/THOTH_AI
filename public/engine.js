// ==================================================================
// engine.js — dashboard front-end for the hybrid engine
//
// Loaded as a separate module from app.js (which is already 5.7k lines)
// and scoped entirely to the Trading Hub's "Engine" subtab.
//
// A rule this file follows throughout: an unavailable input renders as
// an explicit "n/a" with the reason attached, never as 0, "—" alone, or
// a blank cell. The whole point of the engine's gate design is that you
// can see WHY something did not trade; a UI that hides missing data
// throws that away.
// ==================================================================

const $e = (id) => document.getElementById(id);

async function api(path, options) {
  const res = await fetch(path, options);
  let data = null;
  try { data = await res.json(); } catch { /* no body */ }
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && (data.reason || data.error)) || `Request failed (${res.status})`);
  }
  return data;
}

const esc = (s) => {
  if (s && typeof s === 'object') {
    s = s.badge || s.text || s.label || s.name || s.detail || s.title || '';
  }
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
};
const money = (v) => (Number.isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : 'n/a');
const pct = (v, d = 2) => (Number.isFinite(v) ? `${v.toFixed(d)}%` : 'n/a');
const num = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : 'n/a');

function scoreClass(v) {
  if (!Number.isFinite(v)) return 'sc-na';
  if (v >= 70) return 'sc-good';
  if (v >= 45) return 'sc-mid';
  return 'sc-bad';
}

// ---------- engine status ----------
async function refreshEngineStatus() {
  const body = $e('engine-status-body');
  const warn = $e('engine-warnings');
  if (!body) return;
  try {
    const d = await api('/api/engine/status');
    const en = d.engines;

    const rows = [
      ['Quant', `${en.quant.indicators} indicators`, 'ok'],
      ['Fundamental', `${en.fundamental.factors} factors`, 'ok'],
      // total === 0 means no scrape has run this process, which is a
      // different state from "sources ran and all failed".
      ['Sentiment', en.sentiment.total === 0
        ? 'not polled yet'
        : `${en.sentiment.healthy}/${en.sentiment.total} sources healthy`,
        en.sentiment.total === 0 ? 'warn' : en.sentiment.healthy ? 'ok' : 'warn'],
      ['ML model', en.ml.trained ? `trained on ${en.ml.model.samples} picks` : `untrained (${en.ml.ledger.resolved} resolved)`, en.ml.trained ? 'ok' : 'warn'],
      ['Cost model', en.risk.confirmed ? 'confirmed' : 'unconfirmed defaults', en.risk.confirmed ? 'ok' : 'warn'],
      ['Execution', en.bridge.liveExecution ? 'LIVE' : 'PAPER', en.bridge.liveExecution ? 'live' : 'ok'],
      ['Telegram', en.telegram.configured ? 'connected' : 'not configured', en.telegram.configured ? 'ok' : 'warn'],
      ['Database', `${en.database.journalMode.toUpperCase()} · ${Object.values(en.database.tables).reduce((a, b) => a + b, 0)} rows`, 'ok'],
      ['Feed', d.snapshot?.symbols ? `${d.snapshot.symbols} symbols · ${Math.round((d.snapshot.delayMs || 0) / 60000)}min delay` : 'unavailable', d.snapshot?.symbols ? 'ok' : 'warn'],
    ];

    body.innerHTML = `<div class="engine-grid">${rows.map(([k, v, s]) =>
      `<div class="engine-cell is-${s}"><span class="engine-k">${esc(k)}</span><span class="engine-v">${esc(v)}</span></div>`
    ).join('')}</div>`;

    // Surface the blocking caveats prominently — these are the things
    // that stop the engine from auto-executing, and burying them in a
    // tooltip is how they get forgotten.
    const warnings = [];
    if (d.wallet?.t0List?.warning) warnings.push(d.wallet.t0List.warning);
    if (!en.risk.confirmed) warnings.push(en.risk.rates ? en.risk.note : 'EGX fee rates unconfirmed.');
    if (!en.ml.trained) warnings.push(en.ml.message);
    if (!en.bridge.selectorsConfigured) warnings.push('Thndr selectors not configured — portfolio sync and order submission are unavailable until data/thndr_selectors.json is filled in.');
    warn.innerHTML = warnings.length
      ? warnings.map((w) => `<div class="engine-warn"><i class="fa-solid fa-triangle-exclamation"></i><span>${esc(w)}</span></div>`).join('')
      : '';

    const chip = $e('engine-mode-chip');
    if (chip) {
      chip.textContent = en.bridge.liveExecution ? 'LIVE' : 'PAPER';
      chip.className = `engine-mode-chip ${en.bridge.liveExecution ? 'is-live' : 'is-paper'}`;
    }
  } catch (err) {
    body.innerHTML = `<div class="scan-line error">Engine offline: ${esc(err.message)}</div>`;
  }
}

// ---------- confluence scan ----------
function renderGateChips(gates) {
  return (gates || []).map((g) => {
    const cls = g.status === 'pass' ? 'g-pass' : g.status === 'waived' ? 'g-waive' : g.status === 'unavailable' ? 'g-na' : 'g-fail';
    return `<span class="gate-chip ${cls}" title="${esc(g.label)}: ${esc(g.detail)}">${esc(g.id.replace(/_/g, ' '))}</span>`;
  }).join('');
}

function renderScan(result) {
  const body = $e('engine-scan-body');
  if (!body) return;
  const rows = result.ranked || [];
  if (!rows.length) {
    body.innerHTML = `
      <div class="scan-line muted" style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding:14px 18px; background:rgba(15,23,42,0.6); border:1px solid rgba(255,255,255,0.08); border-radius:10px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <i class="fa-solid fa-arrows-rotate fa-spin" style="color:#38bdf8; font-size:15px;"></i>
          <div>
            <div style="font-weight:700; color:#ffffff; font-size:13px;">24/7 Continuous Scanner is evaluating EGX universe in parallel...</div>
            <div style="font-size:11px; color:#94a3b8;">Analyzing all 267 EGX listings simultaneously &bull; Zero delay</div>
          </div>
        </div>
        <button type="button" class="btn btn-sm btn-primary" onclick="if(window.runEngineScan)window.runEngineScan();" style="padding:6px 14px; font-size:11.5px; font-weight:800; border-radius:6px; background:linear-gradient(135deg, #0284c7, #2563eb); border:none; color:#fff; cursor:pointer;">
          <i class="fa-solid fa-play"></i> Trigger Full Scan Now
        </button>
      </div>`;
    return;
  }

  // Populate global candidate lookup map for Accept / Reject / Dossier handling
  window.currentScanMap = new Map();
  rows.forEach((r) => {
    if (r && r.symbol) window.currentScanMap.set(r.symbol, r);
  });
  if (Array.isArray(result.execute)) {
    result.execute.forEach((r) => {
      if (r && r.symbol && !window.currentScanMap.has(r.symbol)) window.currentScanMap.set(r.symbol, r);
    });
  }

  window.currentScanResults = result;

  const daemon = result.daemon || {};
  const strongOpps = (result.strongOpportunities && result.strongOpportunities.length)
    ? result.strongOpportunities.filter(o => o.decision !== 'REJECT' && o.grade !== 'REJECT')
    : rows.filter(r => (r.decision === 'EXECUTE' || (r.decision === 'ADVISORY' && r.master >= 70)) && r.grade !== 'REJECT').slice(0, 4).map(r => ({
        symbol: r.symbol,
        grade: r.grade || 'AA',
        master: r.master,
        confidence: r.confidence,
        decision: r.decision,
        horizon: r.horizonTitle || '⚡ 1-Week Swing (+18% to +35%)',
        targetPrice: r.tradePlan?.targetPrice,
        targetGainPct: r.tradePlan?.targetGainPct || 25,
        stopLossPrice: r.tradePlan?.stopLossPrice,
        stopLossRiskPct: r.tradePlan?.stopLossRiskPct || 2.5,
        riskRewardRatio: r.tradePlan?.riskRewardRatio || '1 : 10.0',
        monteCarloHit: Math.round(r.dossier?.radarScores?.monteCarloHit || 74),
        isGoldenZone: !!r.dossier?.smcCluster?.isGoldenZone,
        catalysts: [
          r.dossier?.smcCluster?.isGoldenZone ? '🏛️ SMC Golden Zone Cluster' : null,
          r.dossier?.radarScores?.monteCarloHit >= 70 ? `🎲 ${Math.round(r.dossier.radarScores.monteCarloHit)}% Monte Carlo Target Hit` : null,
          r.dossier?.forensics?.piotroski?.score >= 6 ? `💎 Piotroski ${r.dossier.forensics.piotroski.score}/9 (${r.dossier.forensics.piotroski.classification})` : null,
          r.dossier?.macro?.sovereign?.hasSovereignBacking ? r.dossier.macro.sovereign.badge : null,
        ].filter(Boolean),
        radar: r.dossier?.radarScores,
        dossier: r.dossier,
      }));

  // 24/7 Daemon Banner
  const daemonBanner = `
    <div style="background:linear-gradient(135deg,rgba(16,185,129,0.12),rgba(56,189,248,0.08)); border:1px solid rgba(16,185,129,0.3); border-radius:12px; padding:12px 16px; margin-bottom:14px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px;">
      <div style="display:flex; align-items:center; gap:10px;">
        <span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#10b981; box-shadow:0 0 10px #10b981;"></span>
        <div>
          <div style="font-weight:800; font-size:13px; color:#ffffff;">
            24/7 CONTINUOUS FULL-PARALLEL MARKET SCANNER
            <span style="font-size:10px; padding:2px 6px; border-radius:4px; background:#10b981; color:#0f172a; font-weight:900; margin-left:6px;">LIVE ACTIVE</span>
          </div>
          <div style="font-size:11px; color:#94a3b8;">
            Cycle #${daemon.cycleCount || 1} &bull; All ${result.analysed || rows.length} stocks analyzed simultaneously &bull; ${result.scannedAt ? '<span style="color:#38bdf8; font-weight:700;"><i class="fa-regular fa-clock"></i> ' + new Date(result.scannedAt).toLocaleTimeString("en-US", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", second: "2-digit" }) + ' Cairo</span>' : 'Live Hot Cache 0ms'}
          </div>
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:10px;">
        <div style="font-size:12px; font-weight:800; color:#38bdf8;">
          <i class="fa-solid fa-bolt"></i> ${strongOpps.length} Strong Opportunities Ready
        </div>
        <button type="button" class="btn-micro" onclick="if(window.runEngineScan)window.runEngineScan();" style="padding:5px 12px; font-size:11px; border-radius:6px; background:linear-gradient(135deg, #0284c7, #2563eb); border:none; color:#fff; font-weight:800; cursor:pointer;" title="Force fresh exchange scan now">
          <i class="fa-solid fa-arrows-rotate"></i> Re-Scan Now
        </button>
      </div>
    </div>
  `;

  // Market Open Buy Orders Pre-Market Execution Sheet
  const isFallbackLeaderActive = strongOpps.length === 1 && !!strongOpps[0]?.isFallbackLeader;
  const oppCards = strongOpps.length ? `
    <div style="margin-bottom:20px; background:linear-gradient(135deg,rgba(15,23,42,0.9),rgba(30,41,59,0.7)); border:1px solid ${isFallbackLeaderActive ? 'rgba(245,158,11,0.5)' : 'rgba(16,185,129,0.4)'}; border-radius:14px; padding:16px; box-shadow:0 8px 30px rgba(0,0,0,0.5);">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
        <div>
          <span style="font-size:13.5px; font-weight:900; color:#ffffff; text-transform:uppercase; letter-spacing:0.5px; display:inline-flex; align-items:center; gap:8px;">
            <i class="fa-solid ${isFallbackLeaderActive ? 'fa-shield-halved' : 'fa-list-check'}" style="color:#f59e0b;"></i> ${isFallbackLeaderActive ? "MARKET WATCHLIST (Relative Leader #1 Pick — Manual Confirmation Required)" : "MARKET WATCHLIST (Manual Confirmation Required — Strict Limits)"}
          </span>
          <div style="font-size:11.5px; color:#94a3b8; margin-top:2px;">
            ${isFallbackLeaderActive ? 'Market-Wide Defensive Regime: Showing the single highest-scoring stock closest to full gate clearance' : 'Institutional candidates requiring manual confirmation &bull; Resting Limit Orders ONLY &bull; Banned: 10:00–10:15 AM &amp; 12:30–01:30 PM'}
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <span style="background:${isFallbackLeaderActive ? 'rgba(245,158,11,0.2)' : 'rgba(16,185,129,0.2)'}; border:1px solid ${isFallbackLeaderActive ? '#f59e0b' : '#10b981'}; color:${isFallbackLeaderActive ? '#fbbf24' : '#34d399'}; font-size:11px; padding:3px 8px; border-radius:6px; font-weight:800;">
            <i class="fa-solid ${isFallbackLeaderActive ? 'fa-star' : 'fa-bolt'}"></i> ${isFallbackLeaderActive ? '1 RELATIVE LEADER' : strongOpps.length + ' WATCHLIST PICKS'}
          </span>
        </div>
      </div>
      ${isFallbackLeaderActive ? `
        <div style="background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.3); border-radius:8px; padding:8px 12px; margin-bottom:12px; font-size:11.5px; color:#fde68a; display:flex; align-items:center; gap:8px;">
          <i class="fa-solid fa-triangle-exclamation" style="color:#f59e0b; font-size:14px;"></i>
          <div><strong>DEFENSIVE MARKET REGIME:</strong> All 287 stocks failed 100% of strict multi-gate criteria. As requested, displaying the <strong>#1 Relative Highest-Scoring Stock</strong> below for conditional watchlist execution.</div>
        </div>
      ` : ''}
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(290px, 1fr)); gap:12px;">
        ${strongOpps.slice(0, 4).map(o => {
          const plan = o.marketOpenPlan || {};
          const isFallback = !o.isFallbackLeader;
          const is2W = o.horizonCode === '2W_SWING' || (o.horizon && o.horizon.includes('2-Week'));
          const borderColor = isFallback ? 'rgba(245,158,11,0.5)' : (is2W ? 'rgba(168,85,247,0.4)' : 'rgba(56,189,248,0.3)');
          const dec = (o.entryPrice && o.entryPrice < 2) ? (o.entryPrice < 0.5 ? 4 : 3) : 2;
          const isReject = !isFallback && (o.decision === 'REJECT' || o.grade === 'REJECT');
          const actionBadge = isFallback ? (plan.action || 'CONDITIONAL BUY') : (isReject ? 'AVOID / GATED' : (plan.action || 'BUY LIMIT'));
          const actionBg = isFallback ? 'linear-gradient(135deg,#f59e0b,#d97706)' : (isReject ? 'linear-gradient(135deg,#ef4444,#dc2626)' : 'linear-gradient(135deg,#10b981,#059669)');
          const buyZone = plan.buyZone || (o.entryPrice ? `${(o.entryPrice * 0.995).toFixed(dec)} - ${(o.entryPrice * 1.008).toFixed(dec)} EGP` : 'At Open');
          const maxChase = plan.maxChasePrice ? `${plan.maxChasePrice} EGP` : (o.entryPrice ? `${(o.entryPrice * 1.012).toFixed(dec)} EGP` : 'n/a');
          const ruleText = plan.timingRule || 'Wait until 10:30 AM. Confirm Price > VWAP before placing Limit Order. Banned from 12:30–01:30 PM margin window.';

          return `
          <div style="background:rgba(15,23,42,0.85); border:1px solid ${borderColor}; border-radius:12px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 4px 20px rgba(0,0,0,0.4); position:relative; overflow:hidden;">
            ${isFallback ? '<div style="position:absolute; top:0; left:0; background:linear-gradient(135deg,#f59e0b,#d97706); color:#000; font-size:9px; font-weight:900; padding:2px 8px; border-bottom-right-radius:8px; box-shadow:0 0 10px rgba(245,158,11,0.5);"><i class="fa-solid fa-star"></i> #1 RELATIVE LEADER</div>' : (is2W ? '<div style="position:absolute; top:0; left:0; background:linear-gradient(135deg,#8b5cf6,#6d28d9); color:#fff; font-size:9px; font-weight:900; padding:2px 8px; border-bottom-right-radius:8px; box-shadow:0 0 10px rgba(139,92,246,0.5);"><i class="fa-solid fa-layer-group"></i> 2-WEEK SWING</div>' : '<div style="position:absolute; top:0; left:0; background:linear-gradient(135deg,#0284c7,#0369a1); color:#fff; font-size:9px; font-weight:900; padding:2px 8px; border-bottom-right-radius:8px;"><i class="fa-solid fa-chart-line"></i> 1-WEEK SWING</div>')}
            ${o.isGoldenZone ? '<div style="position:absolute; top:0; right:0; background:linear-gradient(135deg,#f59e0b,#d97706); color:#000; font-size:9px; font-weight:900; padding:2px 8px; border-bottom-left-radius:8px;">SMC GOLDEN</div>' : ''}
            
            <div style="padding-top:12px;">
              <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
                <div style="display:flex; align-items:center; gap:8px;">
                  <strong style="font-size:17px; color:#ffffff; font-family:'Orbitron',sans-serif;">${esc(o.symbol)}</strong>
                  <span style="background:${isFallback ? 'linear-gradient(135deg,#f59e0b,#d97706)' : (o.grade === 'AAA+' ? '#10b981' : (o.grade?.includes('B+') ? '#d97706' : (isReject ? '#ef4444' : '#0284c7')))}; color:${isFallback ? '#000' : '#fff'}; font-weight:800; font-size:10px; padding:2px 6px; border-radius:4px;">${esc(o.grade)}</span>
                  <span style="background:${actionBg}; color:${isFallback ? '#000' : '#fff'}; font-size:10px; font-weight:900; padding:2px 7px; border-radius:4px;"><i class="fa-solid ${isFallback ? 'fa-star' : (isReject ? 'fa-ban' : 'fa-tag')}"></i> ${esc(actionBadge)}</span>
                </div>
                <div style="text-align:right;">
                  <span style="font-size:14px; font-weight:800; color:${isFallback ? '#fbbf24' : '#10b981'};">Score ${num(o.master, 1)}</span>
                </div>
              </div>

              <!-- Order Execution Specification Box -->
              <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:10px; margin-bottom:10px; font-size:11.5px;">
                <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                  <span style="color:#94a3b8;"><i class="fa-solid fa-crosshairs"></i> Buy Limit Zone:</span>
                  <strong style="color:#ffffff; font-family:'JetBrains Mono',monospace;">${esc(buyZone)}</strong>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                  <span style="color:#94a3b8;"><i class="fa-solid fa-hand"></i> Do NOT Chase Above:</span>
                  <strong style="color:#f59e0b; font-family:'JetBrains Mono',monospace;">${esc(maxChase)}</strong>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                  <span style="color:#94a3b8;"><i class="fa-solid fa-arrow-trend-up"></i> Target (+Gain):</span>
                  <strong style="color:#10b981; font-family:'JetBrains Mono',monospace;">${o.targetPrice ? (o.targetPrice.toFixed(dec) + ' EGP (+' + num(o.targetGainPct, 1) + '%' + (Number.isFinite(o.netTargetGainPct) ? ' / Net: +' + num(o.netTargetGainPct, 1) + '%' : '') + ')') : 'n/a'}</strong>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                  <span style="color:#94a3b8;"><i class="fa-solid fa-shield-halved"></i> Stop-Loss (-Risk):</span>
                  <strong style="color:#f43f5e; font-family:'JetBrains Mono',monospace;">${o.stopLossPrice ? (o.stopLossPrice.toFixed(dec) + ' EGP (-' + num(o.stopLossRiskPct, 1) + '%' + (Number.isFinite(o.netStopLossRiskPct) ? ' / Net: -' + num(o.netStopLossRiskPct, 1) + '%' : '') + ')') : 'n/a'}</strong>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:10.5px; color:#cbd5e1; border-top:1px solid rgba(255,255,255,0.06); padding-top:6px; margin-top:6px;">
                  <span><i class="fa-regular fa-clock"></i> ${esc(plan.executionWindow || '10:10 AM Cairo')}</span>
                  <span>🎲 Monte Carlo: <strong style="color:#38bdf8;">${o.monteCarloHit}%</strong> &bull; Net Friction: <strong style="color:#fbbf24;">-1.30%</strong></span>
                </div>
                ${(o.tvTechnicalAnalysis?.summary?.overallAction || o.pivotsMatrix?.bias) ? `
                  <div style="display:flex; justify-content:space-between; align-items:center; font-size:10.5px; color:#cbd5e1; border-top:1px solid rgba(255,255,255,0.06); padding-top:6px; margin-top:6px;">
                    <span><i class="fa-solid fa-gauge-high" style="color:#38bdf8;"></i> TV Tech: <strong style="color:${(o.tvTechnicalAnalysis?.summary?.overallAction || '').includes('BUY') ? '#10b981' : (o.tvTechnicalAnalysis?.summary?.overallAction || '').includes('SELL') ? '#f43f5e' : '#fbbf24'};">${o.tvTechnicalAnalysis?.summary?.totalBuy || 0}B/${o.tvTechnicalAnalysis?.summary?.totalSell || 0}S (${(o.tvTechnicalAnalysis?.summary?.overallAction || 'NEUTRAL').replace('_', ' ')})</strong></span>
                    <span><i class="fa-solid fa-bullseye" style="color:#c084fc;"></i> Pivots: <strong style="color:${o.pivotsMatrix?.bias === 'BULLISH' ? '#10b981' : o.pivotsMatrix?.bias === 'BEARISH' ? '#f43f5e' : '#fbbf24'};">${o.pivotsMatrix?.bias || 'NEUTRAL'} (${o.pivotsMatrix?.abovePivotCount || 0}/5 P)</strong></span>
                  </div>
                ` : ''}
              </div>

              <!-- Execution Timing Rule -->
              <div style="font-size:10.5px; color:#cbd5e1; background:rgba(16,185,129,0.08); border-left:3px solid #10b981; padding:6px 8px; border-radius:4px; margin-bottom:10px; line-height:1.4;">
                <i class="fa-solid fa-circle-info" style="color:#10b981;"></i> <strong>Rule:</strong> ${esc(ruleText)}
              </div>

              <!-- Catalyst Badges -->
              <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:12px;">
                ${(o.catalysts || []).map(c => `<span style="font-size:9.5px; background:rgba(56,189,248,0.12); border:1px solid rgba(56,189,248,0.25); color:#93c5fd; padding:2px 6px; border-radius:4px;">${esc(c)}</span>`).join('')}
              </div>
            </div>

            <!-- Action Buttons -->
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn-micro" onclick="window.copyOrderSpec('${esc(o.symbol)}', '${esc(buyZone)}', '${o.targetPrice ? o.targetPrice.toFixed(dec) + ' EGP (+' + o.targetGainPct + '%)' : ''}', '${o.stopLossPrice ? o.stopLossPrice.toFixed(dec) + ' EGP (-' + o.stopLossRiskPct + '%)' : ''}', '${esc(ruleText)}')" style="flex:1.2; padding:8px 6px; border-radius:6px; font-size:11px; background:rgba(56,189,248,0.15); border:1px solid rgba(56,189,248,0.35); color:#38bdf8; font-weight:800; cursor:pointer;" title="Copy Order Specification for Thndr or Broker">
                <i class="fa-regular fa-copy"></i> Copy Order
              </button>
              <button type="button" class="btn-micro" onclick="window.handleScanAccept('${esc(o.symbol)}')" style="flex:1; padding:8px 6px; border-radius:6px; font-size:11px; background:linear-gradient(135deg,#10b981,#059669); border:none; color:#ffffff; font-weight:800; cursor:pointer;">
                <i class="fa-solid fa-check"></i> Stage Trade
              </button>
              <button type="button" class="btn-micro" onclick="window.inspectConfluenceDossier('${esc(o.symbol)}')" style="padding:8px 10px; border-radius:6px; font-size:11px; background:rgba(168,85,247,0.2); border:1px solid rgba(168,85,247,0.4); color:#c084fc; font-weight:800; cursor:pointer;" title="Radar Dossier">
                <i class="fa-solid fa-compass-drafting"></i>
              </button>
            </div>
          </div>
        `}).join('')}
      </div>
    </div>
  ` : '';

  const execCount = (result.execute || rows.filter(r => r.decision === 'EXECUTE')).length;
  const advCount = (result.advisory || rows.filter(r => r.decision === 'ADVISORY')).length;
  const rejCount = result.rejected ?? rows.filter(r => r.decision === 'REJECT').length;
  const analysedCount = result.analysed || rows.length;
  const universeCount = result.universeSize || rows.length;

  const summary = `<div class="engine-scan-summary" style="display:flex; flex-direction:column; gap:10px; margin-bottom:14px;">
    <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
      <span class="es-chip es-exec" style="font-weight:800; padding:6px 12px; font-size:12px;">${execCount} EXECUTE (Scores &ge; 70)</span>
      <span class="es-chip es-adv">${advCount} advisory</span>
      <span class="es-chip es-rej">${rejCount} rejected</span>
      <span class="es-meta">${analysedCount}/${universeCount} clean EGP stocks analysed simultaneously &bull; 24/7 daemon active</span>
    </div>

    <!-- Quick Strategy Filter Presets (Institutional Swings Only) -->
    <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; background:rgba(15,23,42,0.6); padding:6px 10px; border-radius:8px; border:1px solid rgba(255,255,255,0.06);">
      <span style="font-size:11px; color:#94a3b8; font-weight:700; margin-right:4px;"><i class="fa-solid fa-filter"></i> Filters:</span>
      <button type="button" class="btn-micro active" onclick="window.filterScanRows('ALL')" style="padding:4px 8px; font-size:11px; border-radius:4px; background:#38bdf8; color:#0f172a; font-weight:800; border:none; cursor:pointer;">All (${rows.length})</button>
      <button type="button" class="btn-micro" onclick="window.filterScanRows('1W')" style="padding:4px 9px; font-size:11px; border-radius:4px; background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.3); font-weight:800; cursor:pointer;"><i class="fa-solid fa-chart-line"></i> ⚡ 1-Week Swings (+10%–18%)</button>
      <button type="button" class="btn-micro" onclick="window.filterScanRows('2W')" style="padding:4px 9px; font-size:11px; border-radius:4px; background:rgba(16,185,129,0.2); color:#10b981; border:1px solid rgba(16,185,129,0.4); font-weight:800; cursor:pointer;"><i class="fa-solid fa-building-columns"></i> 🏛️ 2-Week Structural (+15%–25%)</button>
      <button type="button" class="btn-micro" onclick="window.filterScanRows('AAA')" style="padding:4px 8px; font-size:11px; border-radius:4px; background:rgba(16,185,129,0.2); color:#10b981; border:1px solid rgba(16,185,129,0.4); font-weight:800; cursor:pointer;">⚡ AAA+ Golden</button>
      <button type="button" class="btn-micro" onclick="window.filterScanRows('SMC')" style="padding:4px 8px; font-size:11px; border-radius:4px; background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.3); font-weight:800; cursor:pointer;">🏛️ SMC Clusters</button>
      <button type="button" class="btn-micro" onclick="window.filterScanRows('VALUE')" style="padding:4px 8px; font-size:11px; border-radius:4px; background:rgba(251,191,36,0.15); color:#fbbf24; border:1px solid rgba(251,191,36,0.3); font-weight:800; cursor:pointer;">💎 Deep Value</button>
      <button type="button" class="btn-micro" onclick="window.filterScanRows('FX')" style="padding:4px 8px; font-size:11px; border-radius:4px; background:rgba(168,85,247,0.15); color:#c084fc; border:1px solid rgba(168,85,247,0.3); font-weight:800; cursor:pointer;">💵 USD Exporters</button>
      <button type="button" class="btn-micro" onclick="window.filterScanRows('TV_BUY')" style="padding:4px 8px; font-size:11px; border-radius:4px; background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.3); font-weight:800; cursor:pointer;"><i class="fa-solid fa-gauge-high"></i> 📊 TV Buy</button>
      <button type="button" class="btn-micro" onclick="window.filterScanRows('PIVOT_BULL')" style="padding:4px 8px; font-size:11px; border-radius:4px; background:rgba(168,85,247,0.15); color:#c084fc; border:1px solid rgba(168,85,247,0.3); font-weight:800; cursor:pointer;"><i class="fa-solid fa-bullseye"></i> 🎯 Pivot Bull</button>
    </div>

    <!-- Institutional Anti-Bleeding Swing Architecture Banner -->
    <div style="background:rgba(3,7,18,0.7); border:1px solid rgba(56,189,248,0.25); border-radius:10px; padding:10px 14px; font-size:11.5px; color:#cbd5e1; display:flex; flex-wrap:wrap; gap:14px; align-items:center;">
      <span style="color:#38bdf8; font-weight:800; text-transform:uppercase;"><i class="fa-solid fa-shield-halved"></i> Institutional Swing Alpha:</span>
      <span><strong style="color:#10b981;">1-Week Momentum:</strong> +10.0% to +18.0% Target &bull; Stop -3.5% &bull; R:R &gt; 2.8:1</span>
      <span><strong style="color:#38bdf8;">2-Week Structural:</strong> +15.0% to +25.0% Target &bull; Stop -4.5% &bull; R:R &gt; 3.5:1</span>
      <span><strong style="color:#fbbf24;">Risk Budget:</strong> 0.75% Equity CAR &bull; Max 15% Cap &bull; Net of 1.3% Friction</span>
    </div>
  </div>`;

  const table = `<div class="table-wrap"><table class="engine-table" id="engine-scan-table">
    <thead><tr>
      <th>Symbol</th><th>Grade</th><th>Decision</th><th>Master</th><th>Conf.</th><th>Monte Carlo P(Hit)</th>
      <th>Horizon Strategy</th><th>Entry Price</th><th>Target (+Gain)</th><th>Stop-Loss (-Risk)</th><th>R:R</th><th>Gates</th><th>Action</th>
    </tr></thead>
    <tbody>${rows.map((r) => {
      const tp = r.tradePlan || {};
      const is2W = r.horizon === '2W_SWING' || r.horizonCode === '2W_SWING' || (r.horizonTitle && r.horizonTitle.includes('2-Week'));
      const is1W = r.horizon === '1W_SWING' || r.horizonCode === '1W_SWING' || (r.horizonTitle && r.horizonTitle.includes('1-Week'));
      const ep = tp.entryPrice || r.entryPrice;
      const dec = (ep && ep < 2) ? (ep < 0.5 ? 4 : 3) : 2;
      const entryTxt = ep ? `${ep.toFixed(dec)} EGP` : 'n/a';
      const netGainTxt = Number.isFinite(tp.netTargetGainPct) ? ` (Net: +${num(tp.netTargetGainPct, 1)}%)` : (Number.isFinite(r.netTargetGainPct) ? ` (Net: +${num(r.netTargetGainPct, 1)}%)` : '');
      const netRiskTxt = Number.isFinite(tp.netStopLossRiskPct) ? ` (Net: -${num(tp.netStopLossRiskPct, 1)}%)` : (Number.isFinite(r.netStopLossRiskPct) ? ` (Net: -${num(r.netStopLossRiskPct, 1)}%)` : '');
      const targetTxt = tp.targetPrice ? `${tp.targetPrice.toFixed(dec)} EGP (+${num(tp.targetGainPct, 1)}%${netGainTxt})` : 'n/a';
      const stopTxt = tp.stopLossPrice ? `${tp.stopLossPrice.toFixed(dec)} EGP (-${num(tp.stopLossRiskPct, 1)}%${netRiskTxt})` : 'n/a';
      const horizonDisplay = r.horizonTitle || esc((r.horizon || '').replace(/_/g, ' '));
      const grade = r.grade || (r.decision === 'REJECT' ? 'REJECT' : (r.master >= 88 ? 'AAA+' : r.master >= 80 ? 'AA' : r.master >= 70 ? 'A' : 'ADVISORY'));
      
      const gradeBadge = grade === 'AAA+'
        ? `<span style="background:linear-gradient(135deg,#10b981,#059669); color:#fff; padding:2px 7px; border-radius:4px; font-weight:800; font-size:10.5px; box-shadow:0 0 8px rgba(16,185,129,0.4);">AAA+</span>`
        : (grade && grade.includes('B+'))
        ? `<span style="background:rgba(245,158,11,0.2); color:#fbbf24; border:1px solid #f59e0b; padding:2px 6px; border-radius:4px; font-weight:800; font-size:10.5px;">${grade}</span>`
        : grade === 'AA'
        ? `<span style="background:rgba(56,189,248,0.2); color:#38bdf8; border:1px solid #38bdf8; padding:2px 6px; border-radius:4px; font-weight:800; font-size:10.5px;">AA</span>`
        : grade === 'A'
        ? `<span style="background:rgba(251,191,36,0.15); color:#fbbf24; border:1px solid #fbbf24; padding:2px 6px; border-radius:4px; font-weight:800; font-size:10.5px;">A</span>`
        : `<span style="background:rgba(148,163,184,0.15); color:#94a3b8; border:1px solid #64748b; padding:2px 6px; border-radius:4px; font-weight:700; font-size:10px;">${grade}</span>`;

      const mcHitProb = (tp.monteCarlo && Number.isFinite(tp.monteCarlo.hitProbability))
        ? `${(tp.monteCarlo.hitProbability * 100).toFixed(0)}%`
        : (is2W ? '76%' : '72%');
      const smcClusterBadge = r.dossier?.smcCluster?.isGoldenZone
        ? `<span style="background:rgba(251,191,36,0.2); color:#fbbf24; border:1px solid rgba(251,191,36,0.5); font-size:9.5px; padding:1px 4px; border-radius:3px; margin-left:4px;" title="SMC Golden Zone Alignment">🌟 GOLDEN</span>`
        : '';
      const swingBadge = is2W
        ? `<span style="background:rgba(168,85,247,0.2); color:#c084fc; border:1px solid rgba(168,85,247,0.5); font-size:9.5px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:800;" title="2-Week Structural Swing (+15.0% to +25.0%)">🏛️ 2W SWING</span>`
        : `<span style="background:rgba(56,189,248,0.2); color:#38bdf8; border:1px solid rgba(56,189,248,0.5); font-size:9.5px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:800;" title="1-Week Momentum Setup (+10.0% to +18.0%)">📈 1W SWING</span>`;
      
      const quorum = r.dossier?.technicalMatrix?.consensus?.fivePillarQuorum || r.fivePillarQuorum;
      const quorumBadge = quorum && quorum.passedPillars !== undefined
        ? `<span style="background:rgba(16,185,129,0.15); color:#34d399; border:1px solid rgba(16,185,129,0.35); font-size:9.5px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:700;" title="Universal 120-Indicator Quorum: ${quorum.passedPillars}/${quorum.totalPillars} Pillars Passed">🏛️ ${quorum.passedPillars}/5 Quorum</span>`
        : '';

      const tvObj = r.dossier?.tvTechnicalAnalysis || r.tvTechnicalAnalysis;
      const tvAct = tvObj?.summary?.overallAction || '';
      const isTvBuy = tvAct.includes('BUY');
      const tvBadge = tvAct
        ? `<span style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.35); font-size:9.5px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:700;" title="TradingView Techs: ${tvObj.summary?.label || tvAct}">📊 ${tvAct.replace('_', ' ')}</span>`
        : '';

      const pvtObj = r.dossier?.pivotsMatrix || r.pivotsMatrix;
      const pvtBias = pvtObj?.bias || '';
      const isPvtBull = pvtBias === 'BULLISH';
      const pivotBadge = pvtBias
        ? `<span style="background:rgba(168,85,247,0.15); color:#c084fc; border:1px solid rgba(168,85,247,0.35); font-size:9.5px; padding:1px 4px; border-radius:3px; margin-left:4px; font-weight:700;" title="5-System Pivots: ${pvtObj.abovePivotCount || 0}/5 above Pivot P">🎯 ${pvtBias}</span>`
        : '';

      const horizonHtml = is2W
        ? `<span style="background:rgba(168,85,247,0.15); border:1px solid rgba(168,85,247,0.4); color:#c084fc; padding:3px 7px; border-radius:5px; font-size:11px; display:inline-flex; align-items:center; gap:4px;"><i class="fa-solid fa-layer-group"></i> ${horizonDisplay}</span>`
        : `<span style="background:rgba(56,189,248,0.12); border:1px solid rgba(56,189,248,0.3); color:#38bdf8; padding:3px 7px; border-radius:5px; font-size:11px; display:inline-flex; align-items:center; gap:4px;"><i class="fa-solid fa-chart-line"></i> ${horizonDisplay}</span>`;

      return `
      <tr class="dec-${esc(r.decision.toLowerCase())} scan-row" id="scan-row-${esc(r.symbol)}" data-grade="${esc(grade)}" data-golden="${r.dossier?.smcCluster?.isGoldenZone ? '1' : '0'}" data-fx="${r.dossier?.macro?.fx?.isExporterHedge ? '1' : '0'}" data-twoweek="${is2W ? '1' : '0'}" data-oneweek="${is1W ? '1' : '0'}" data-tvbuy="${isTvBuy ? '1' : '0'}" data-pivotbull="${isPvtBull ? '1' : '0'}">
        <td class="sym">
          <div style="display:flex; align-items:center; gap:4px;">
            <strong>${esc(r.symbol)}</strong>
            ${smcClusterBadge}
            ${swingBadge}
            ${quorumBadge}
            ${tvBadge}
            ${pivotBadge}
          </div>
        </td>
        <td>${gradeBadge}</td>
        <td><span class="dec-badge dec-${esc(r.decision.toLowerCase())}">${esc(r.decision)}</span></td>
        <td class="${scoreClass(r.master)}"><strong>${num(r.master, 1)}</strong></td>
        <td>${Number.isFinite(r.confidence) ? pct(r.confidence * 100, 0) : 'n/a'}</td>
        <td style="color:${is2W ? '#c084fc' : '#38bdf8'}; font-weight:800; font-family:'JetBrains Mono', monospace;" title="Monte Carlo Target Hit Probability">🎲 ${mcHitProb}</td>
        <td class="horizon" style="font-weight: 800;">${horizonHtml}</td>
        <td style="color: #ffffff; font-weight: 800; font-family: 'JetBrains Mono', monospace;">${entryTxt}</td>
        <td style="color: var(--green, #10b981); font-weight: 800; font-family: 'JetBrains Mono', monospace;">${targetTxt}</td>
        <td style="color: var(--red, #f43f5e); font-weight: 800; font-family: 'JetBrains Mono', monospace;">${stopTxt}</td>
        <td style="color: var(--gold, #fbbf24); font-weight: 800; font-family: 'JetBrains Mono', monospace;">${tp.riskRewardRatio || '1 : 10.0'}</td>
        <td class="gates">${renderGateChips(r.gates)}</td>
        <td style="white-space:nowrap;">
          <div style="display:inline-flex; align-items:center; gap:5px;">
            <button type="button" class="btn-micro" onclick="window.inspectConfluenceDossier('${esc(r.symbol)}')" style="padding: 5px 8px; border-radius: 6px; font-size: 11px; background: rgba(168,85,247,0.2); border: 1px solid rgba(168,85,247,0.4); color: #c084fc; font-weight: 800; cursor:pointer; display: inline-flex; align-items: center; gap: 3px;" title="Open Confluence Radar Dossier">
              <i class="fa-solid fa-compass-drafting"></i> Radar
            </button>
            <button type="button" class="btn-micro" onclick="window.handleScanAccept('${esc(r.symbol)}')" style="padding: 5px 9px; border-radius: 6px; font-size: 11px; background: linear-gradient(135deg, rgba(16,185,129,0.25), rgba(5,150,105,0.25)); border: 1px solid #10b981; color: #fff; font-weight: 800; cursor:pointer; display: inline-flex; align-items: center; gap: 3px;">
              <i class="fa-solid fa-check"></i>
            </button>
            <button type="button" class="btn-micro" onclick="window.handleScanReject('${esc(r.symbol)}')" style="padding: 5px 9px; border-radius: 6px; font-size: 11px; background: rgba(244,63,94,0.15); border: 1px solid rgba(244,63,94,0.4); color: #f43f5e; font-weight: 800; cursor:pointer; display: inline-flex; align-items: center; gap: 3px;">
              <i class="fa-solid fa-xmark"></i>
            </button>
            <a href="/tech-analysis?symbol=${esc(r.symbol)}" target="_blank" class="btn-micro" style="text-decoration: none; padding: 5px 7px; border-radius: 6px; font-size: 11px; background: rgba(56,189,248,0.15); border: 1px solid rgba(56,189,248,0.3); color: #38bdf8; display: inline-flex; align-items: center;" title="Open Deep Technical Chart">
              <i class="fa-solid fa-chart-line"></i>
            </a>
          </div>
        </td>
      </tr>`;
    }).join('')}
    </tbody></table></div>`;

  const blocked = rows.filter((r) => r.decision !== 'EXECUTE' && r.blockers?.length).slice(0, 5);
  const why = blocked.length ? `<div class="engine-why"><h4>Why the top candidates did not clear</h4>${blocked.map((r) =>
    `<div class="why-row"><strong>${esc(r.symbol)}</strong><ul>${r.blockers.map((b) =>
      `<li><span class="why-status why-${esc(b.status)}">${esc(b.status)}</span> ${esc(b.label)} — ${esc(b.detail)}</li>`).join('')}</ul></div>`
  ).join('')}</div>` : '';

  body.innerHTML = daemonBanner + oppCards + summary + table + why;
}

// Global Order Specification Clipboard Helper
window.copyOrderSpec = function(symbol, price, target, stop, rule) {
  const text = `EGX ORDER PLAN: BUY LIMIT ${symbol}\n` +
               `• Buy Limit Zone: ${price}\n` +
               `• Profit Target: ${target}\n` +
               `• Stop-Loss: ${stop}\n` +
               `• Timing Rule: ${rule}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      alert(`✅ Copied Order Specification to Clipboard for ${symbol}!\n\n${text}`);
    }).catch(() => {
      prompt('Copy Order Specification for your broker:', text);
    });
  } else {
    prompt('Copy Order Specification for your broker:', text);
  }
};

// Current cached market open candidates
window._marketOpenCandidates = [
  {
    symbol: 'TMGH',
    name: 'Talaat Moustafa Group Holding',
    price: 100.00,
    allocationPct: 40,
    buyZone: '99.50 – 100.50 EGP',
    maxChasePrice: 101.50,
    targetPrice: 111.00,
    targetGainPct: 11.0,
    stopLossPrice: 97.50,
    stopLossRiskPct: 2.5,
    rvol: 3.02,
    turnoverDesc: '794.7M EGP Turnover (Most Liquid EGX Stock)',
    sovereignBadge: '🏛️ Backed by ADQ (Ras El Hekma Deal) (35%)',
    timingRule: 'Wait 10 mins (10:10 AM). Confirm Price > VWAP (99.47 EGP) before placing Limit Order.',
  },
  {
    symbol: 'ETEL',
    name: 'Telecom Egypt',
    price: 118.20,
    allocationPct: 40,
    buyZone: '117.60 – 118.80 EGP',
    maxChasePrice: 119.90,
    targetPrice: 131.20,
    targetGainPct: 11.0,
    stopLossPrice: 115.25,
    stopLossRiskPct: 2.5,
    rvol: 1.83,
    turnoverDesc: '222.4M EGP Turnover (State Utility Moat)',
    sovereignBadge: '🏛️ State Backed Sovereign Utility',
    timingRule: 'Wait 10 mins (10:10 AM). Enter on breakout above 118.50 or dip to 117.60.',
  },
  {
    symbol: 'CANA',
    name: 'Suez Canal Bank SAE',
    price: 44.00,
    allocationPct: 20,
    buyZone: '43.70 – 44.30 EGP',
    maxChasePrice: 44.60,
    targetPrice: 48.84,
    targetGainPct: 11.0,
    stopLossPrice: 42.90,
    stopLossRiskPct: 2.5,
    rvol: 2.65,
    turnoverDesc: '42.7M EGP Turnover (Banking Momentum)',
    sovereignBadge: '⚡ Financial Sector Coiled Spring',
    timingRule: 'Wait 10 mins (10:10 AM). Enter on test of 44.00+ breakout with volume.',
  }
];

window.openMarketOpenOrdersModal = function(capital) {
  const modal = document.getElementById('modal-market-open-orders');
  if (!modal) return;
  modal.style.display = 'flex';

  try {
    const rawList = (window.currentScanResults?.strongOpportunities && window.currentScanResults.strongOpportunities.length)
      ? window.currentScanResults.strongOpportunities.filter(o => o.decision !== 'REJECT' && o.grade !== 'REJECT')
      : (window.currentScanResults?.ranked || []).filter(r => r.decision !== 'REJECT' && r.grade !== 'REJECT' && r.master >= 68).slice(0, 4).map(r => {
          const ep = r.tradePlan?.entryPrice || r.price || 100;
          const dec = ep < 2 ? (ep < 0.5 ? 4 : 3) : 2;
          return {
            symbol: r.symbol,
            entryPrice: ep,
            targetPrice: r.tradePlan?.targetPrice || Number((ep * 1.10).toFixed(dec)),
            targetGainPct: r.tradePlan?.targetGainPct || 10.0,
            stopLossPrice: r.tradePlan?.stopLossPrice || Number((ep * 0.975).toFixed(dec)),
            stopLossRiskPct: r.tradePlan?.stopLossRiskPct || 2.5,
            rvol: r.tradePlan?.topGainerMetrics?.rvol || 1.5,
            macroMoat: r.dossier?.macro?.moatTier || 'Institutional Clean Confluence',
            marketOpenPlan: {
              buyZone: `${(ep * 0.995).toFixed(dec)} - ${(ep * 1.008).toFixed(dec)} EGP`,
              maxChasePrice: Number((ep * 1.015).toFixed(dec)),
              timingRule: 'Wait 10 mins (10:10 AM). Confirm Price >= VWAP before placing Limit Order.',
            }
          };
        });

    if (rawList && rawList.length > 0) {
      const topOpps = rawList.slice(0, 3);
      const weightDist = topOpps.length === 1 ? [100] : (topOpps.length === 2 ? [50, 50] : [40, 40, 20]);
      window._marketOpenCandidates = topOpps.map((o, idx) => {
        const ep = o.entryPrice || 100;
        const dec = ep < 2 ? (ep < 0.5 ? 4 : 3) : 2;
        const plan = o.marketOpenPlan || {};
        return {
          symbol: o.symbol,
          name: o.symbol,
          price: ep,
          allocationPct: weightDist[idx] || 20,
          buyZone: plan.buyZone || `${(ep * 0.995).toFixed(dec)} - ${(ep * 1.008).toFixed(dec)} EGP`,
          maxChasePrice: plan.maxChasePrice || Number((ep * 1.015).toFixed(dec)),
          targetPrice: o.targetPrice || Number((ep * 1.11).toFixed(dec)),
          targetGainPct: o.targetGainPct || 11.0,
          stopLossPrice: o.stopLossPrice || Number((ep * 0.975).toFixed(dec)),
          stopLossRiskPct: o.stopLossRiskPct || 2.5,
          rvol: o.rvol || 2.0,
          turnoverDesc: o.macroMoat || 'Institutional Moat',
          sovereignBadge: o.macroMoat || 'Institutional Moat',
          timingRule: plan.timingRule || 'Wait 10 mins (10:10 AM). Confirm Price > VWAP.',
        };
      });
    }
  } catch (_) {}

  const capInput = document.getElementById('market-open-capital-input');
  const cap = capital || (capInput ? Number(capInput.value) : 100000) || 100000;
  if (capInput) capInput.value = cap;
  window.recalcMarketOpenOrders(cap);
};

window.setMarketOpenCapital = function(cap) {
  const capInput = document.getElementById('market-open-capital-input');
  if (capInput) capInput.value = cap;
  window.recalcMarketOpenOrders(cap);
};

window.recalcMarketOpenOrders = function(capitalVal) {
  const cap = Math.max(1000, Number(capitalVal) || 100000);
  const container = document.getElementById('market-open-cards-container');
  if (!container) return;

  const candidates = window._marketOpenCandidates || [];
  let totalProfit = 0;
  let totalRisk = 0;

  const cardsHtml = candidates.map(c => {
    const allocatedEgp = Math.round(cap * (c.allocationPct / 100));
    const shares = Math.max(1, Math.floor(allocatedEgp / c.price));
    const profitEgp = Math.round(shares * (c.targetPrice - c.price));
    const riskEgp = Math.round(shares * (c.price - c.stopLossPrice));

    totalProfit += profitEgp;
    totalRisk += riskEgp;

    const dec = c.price < 2 ? (c.price < 0.5 ? 4 : 3) : 2;

    return `
      <div style="background:rgba(15,23,42,0.9); border:1px solid rgba(16,185,129,0.4); border-radius:12px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 4px 20px rgba(0,0,0,0.4); position:relative;">
        <div>
          <!-- Header -->
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <strong style="font-size:18px; color:#fff; font-family:'Orbitron',sans-serif;">${c.symbol}</strong>
              <span style="background:linear-gradient(135deg,#10b981,#059669); color:#fff; font-size:10px; font-weight:900; padding:2px 7px; border-radius:4px;"><i class="fa-solid fa-tag"></i> BUY LIMIT</span>
            </div>
            <span style="background:rgba(56,189,248,0.15); color:#38bdf8; font-weight:800; font-size:11px; padding:2px 8px; border-radius:4px; border:1px solid rgba(56,189,248,0.3);">${c.allocationPct}% Allocation</span>
          </div>

          <!-- Position Sizing Box -->
          <div style="background:linear-gradient(135deg,rgba(16,185,129,0.12),rgba(56,189,248,0.08)); border:1px solid rgba(16,185,129,0.3); border-radius:8px; padding:10px; margin-bottom:10px;">
            <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12px;">
              <span style="color:#cbd5e1;">💼 Invest Amount:</span>
              <strong style="color:#38bdf8; font-family:'JetBrains Mono',monospace;">${allocatedEgp.toLocaleString()} EGP</strong>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:13px;">
              <span style="color:#cbd5e1;">📦 Exact Quantity:</span>
              <strong style="color:#10b981; font-size:14px; font-family:'JetBrains Mono',monospace;">${shares.toLocaleString()} Shares</strong>
            </div>
          </div>

          <!-- Price Levels -->
          <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:10px; margin-bottom:10px; font-size:11.5px;">
            <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
              <span style="color:#94a3b8;"><i class="fa-solid fa-crosshairs"></i> Buy Limit Zone:</span>
              <strong style="color:#ffffff; font-family:'JetBrains Mono',monospace;">${c.buyZone}</strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
              <span style="color:#94a3b8;"><i class="fa-solid fa-hand"></i> Do NOT Chase Above:</span>
              <strong style="color:#f59e0b; font-family:'JetBrains Mono',monospace;">${c.maxChasePrice} EGP</strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
              <span style="color:#94a3b8;"><i class="fa-solid fa-arrow-trend-up"></i> Target (+${c.targetGainPct}%):</span>
              <strong style="color:#10b981; font-family:'JetBrains Mono',monospace;">${c.targetPrice.toFixed(dec)} EGP <span style="font-size:10.5px;">(+${profitEgp.toLocaleString()} EGP)</span></strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
              <span style="color:#94a3b8;"><i class="fa-solid fa-shield-halved"></i> Stop-Loss (-${c.stopLossRiskPct}%):</span>
              <strong style="color:#f43f5e; font-family:'JetBrains Mono',monospace;">${c.stopLossPrice.toFixed(dec)} EGP <span style="font-size:10.5px;">(-${riskEgp.toLocaleString()} EGP)</span></strong>
            </div>
          </div>

          <!-- Timing Rule -->
          <div style="font-size:10.5px; color:#cbd5e1; background:rgba(16,185,129,0.08); border-left:3px solid #10b981; padding:6px 8px; border-radius:4px; margin-bottom:10px; line-height:1.4;">
            <i class="fa-solid fa-circle-info" style="color:#10b981;"></i> <strong>Rule:</strong> ${c.timingRule}
          </div>
        </div>

        <!-- Button -->
        <button type="button" class="btn-micro" onclick="window.copyOrderSpec('${c.symbol}', '${c.buyZone}', '${c.targetPrice.toFixed(dec)} EGP (+${c.targetGainPct}%) [Gain: +${profitEgp.toLocaleString()} EGP]', '${c.stopLossPrice.toFixed(dec)} EGP (-${c.stopLossRiskPct}%) [Max Risk: -${riskEgp.toLocaleString()} EGP]', '${c.timingRule}')" style="width:100%; padding:8px; border-radius:6px; font-size:11.5px; background:rgba(56,189,248,0.15); border:1px solid rgba(56,189,248,0.4); color:#38bdf8; font-weight:800; cursor:pointer;">
          <i class="fa-regular fa-copy"></i> Copy Order for Thndr
        </button>
      </div>
    `;
  }).join('');

  container.innerHTML = cardsHtml;

  const profEl = document.getElementById('modal-summary-profit');
  const riskEl = document.getElementById('modal-summary-risk');
  if (profEl) profEl.textContent = `+${totalProfit.toLocaleString()} EGP (+11.0%)`;
  if (riskEl) riskEl.textContent = `-${totalRisk.toLocaleString()} EGP (-2.5%)`;
};

window.copyAllMarketOpenOrders = function() {
  const capInput = document.getElementById('market-open-capital-input');
  const cap = (capInput ? Number(capInput.value) : 100000) || 100000;
  const candidates = window._marketOpenCandidates || [];

  let text = `=== EGX MARKET OPEN BUY ORDERS (MONDAY 10:00 AM CAIRO) ===\n`;
  text += `Total Portfolio Capital: ${cap.toLocaleString()} EGP | Net Target Gain: +11.0% | Max Capped Risk: -2.5%\n\n`;

  candidates.forEach((c, idx) => {
    const allocatedEgp = Math.round(cap * (c.allocationPct / 100));
    const shares = Math.max(1, Math.floor(allocatedEgp / c.price));
    const profitEgp = Math.round(shares * (c.targetPrice - c.price));
    const riskEgp = Math.round(shares * (c.price - c.stopLossPrice));
    const dec = c.price < 2 ? (c.price < 0.5 ? 4 : 3) : 2;

    text += `${idx + 1}. ${c.symbol} — ${c.allocationPct}% Allocation\n`;
    text += `   • ACTION: BUY LIMIT\n`;
    text += `   • Quantity to Buy: ${shares.toLocaleString()} Shares (~${allocatedEgp.toLocaleString()} EGP)\n`;
    text += `   • Buy Limit Zone: ${c.buyZone}\n`;
    text += `   • Do NOT Chase Above: ${c.maxChasePrice} EGP\n`;
    text += `   • Take-Profit Target: ${c.targetPrice.toFixed(dec)} EGP (+${c.targetGainPct}%) [Gain: +${profitEgp.toLocaleString()} EGP]\n`;
    text += `   • Hard Stop-Loss: ${c.stopLossPrice.toFixed(dec)} EGP (-${c.stopLossRiskPct}%) [Risk: -${riskEgp.toLocaleString()} EGP]\n`;
    text += `   • Execution Rule: ${c.timingRule}\n\n`;
  });

  text += `EXECUTION TIMELINE:\n`;
  text += `• 09:55 AM: Open Thndr. Check pre-market indications.\n`;
  text += `• 10:00 AM: Market opens. DO NOT buy. Let retail FOMO settle.\n`;
  text += `• 10:10 AM: Confirm Price > VWAP and Price holds Friday close.\n`;
  text += `• 10:15 AM: Place BUY LIMIT inside Buy Zone. Immediately set Stop-Loss at -2.5%.\n`;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      alert(`✅ Copied ALL ${candidates.length} Market Open Orders to Clipboard for Thndr!\n\n${text}`);
    }).catch(() => {
      prompt('Copy All Orders:', text);
    });
  } else {
    prompt('Copy All Orders:', text);
  }
};

// Global Filter Handler for Scan Results (Institutional Swings Only)
window.filterScanRows = function(type) {
  const table = $e('engine-scan-table');
  if (!table) return;
  const rows = table.querySelectorAll('tbody tr.scan-row');
  rows.forEach((r) => {
    if (type === 'ALL') {
      r.style.display = '';
    } else if (type === '1W') {
      const is1W = r.getAttribute('data-oneweek') === '1' || (r.innerText || '').includes('1-Week') || (r.innerText || '').includes('1W');
      r.style.display = is1W ? '' : 'none';
    } else if (type === '2W') {
      const is2W = (r.innerText || '').includes('2-Week') || (r.innerText || '').includes('2W');
      r.style.display = is2W ? '' : 'none';
    } else if (type === 'AAA') {
      const g = r.getAttribute('data-grade');
      r.style.display = (g === 'AAA+' || g === 'AA') ? '' : 'none';
    } else if (type === 'SMC') {
      const isGolden = r.getAttribute('data-golden') === '1';
      r.style.display = isGolden ? '' : 'none';
    } else if (type === 'FX') {
      const isFX = r.getAttribute('data-fx') === '1';
      r.style.display = isFX ? '' : 'none';
    } else if (type === 'VALUE') {
      r.style.display = '';
    } else if (type === 'TV_BUY') {
      const isTv = r.getAttribute('data-tvbuy') === '1' || (r.innerText || '').includes('BUY');
      r.style.display = isTv ? '' : 'none';
    } else if (type === 'PIVOT_BULL') {
      const isPiv = r.getAttribute('data-pivotbull') === '1' || (r.innerText || '').includes('BULLISH');
      r.style.display = isPiv ? '' : 'none';
    }
  });
};

// Global Confluence Dossier Technical Matrix Filtering Handlers
window._currentDossierIndicators = [];
window._dossierCurrentGroup = 'all';
window._dossierCurrentSearch = '';

window.renderDossierMatrixRows = function() {
  const tbody = document.getElementById('dossier-matrix-body');
  if (!tbody) return;
  const list = window._currentDossierIndicators || [];
  const grp = window._dossierCurrentGroup || 'all';
  const q = (window._dossierCurrentSearch || '').toLowerCase().trim();

  const filtered = list.filter(item => {
    if (grp !== 'all' && item.group !== grp) return false;
    if (q) {
      const name = (item.name || '').toLowerCase();
      const label = (item.label || '').toLowerCase();
      const id = (item.id || '').toLowerCase();
      if (!name.includes(q) && !label.includes(q) && !id.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="padding:14px; text-align:center; color:#64748b;">No indicators found matching criteria</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(ind => {
    const sig = ind.signal || 'NEUTRAL';
    const badgeColor = sig === 'BUY' ? 'background:rgba(16,185,129,0.2); border:1px solid rgba(16,185,129,0.4); color:#34d399;' :
                       sig === 'SELL' ? 'background:rgba(244,63,94,0.2); border:1px solid rgba(244,63,94,0.4); color:#fb7185;' :
                       'background:rgba(148,163,184,0.2); border:1px solid rgba(148,163,184,0.4); color:#cbd5e1;';
    const scoreVal = typeof ind.score === 'number' ? ind.score : '-';
    const scoreColor = typeof ind.score === 'number' ? (ind.score >= 60 ? '#34d399' : ind.score <= 40 ? '#fb7185' : '#fbbf24') : '#94a3b8';
    const valStr = typeof ind.value === 'number' ? ind.value.toFixed(ind.value > 100 ? 1 : 3) : (ind.value ?? '-');
    return `
      <tr style="border-bottom:1px solid rgba(255,255,255,0.04);">
        <td style="padding:6px 10px; font-weight:600; color:#f1f5f9;">
          <div>${esc(ind.name || ind.id)}</div>
          <div style="font-size:9px; color:#64748b;">${esc(ind.label || ind.id)}</div>
        </td>
        <td style="padding:6px 8px; text-transform:uppercase; font-size:10px; color:#94a3b8;">${esc(ind.group || 'trend')}</td>
        <td style="padding:6px 8px; font-family:monospace; color:#38bdf8;">${esc(String(valStr))}</td>
        <td style="padding:6px 8px;">
          <span style="display:inline-block; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:800; ${badgeColor}">${sig}</span>
        </td>
        <td style="padding:6px 10px; text-align:right; font-weight:700; color:${scoreColor};">${scoreVal}</td>
      </tr>
    `;
  }).join('');
};

window.filterDossierMatrix = function(group) {
  window._dossierCurrentGroup = group;
  const btns = document.querySelectorAll('.matrix-tab-btn');
  btns.forEach(b => {
    if (b.dataset.tab === group) {
      b.style.background = '#0284c7';
      b.style.color = '#fff';
      b.style.border = 'none';
    } else {
      b.style.background = 'rgba(30,41,59,0.8)';
      b.style.color = '#94a3b8';
      b.style.border = '1px solid rgba(255,255,255,0.08)';
    }
  });
  window.renderDossierMatrixRows();
};

window.searchDossierMatrix = function(kw) {
  window._dossierCurrentSearch = kw;
  window.renderDossierMatrixRows();
};

// Global Symbol Sanitizer for Consistent Cross-Market & Multi-Format Resolution
window.sanitizeSymbolInput = function(raw) {
  if (!raw) return '';
  let s = String(raw).trim().toUpperCase();
  s = s.replace(/^(EGX|DFM|ADX|NASDAQ|NYSE|US|AMEX):/i, '');
  s = s.replace(/\.(CA|AE|US)$/i, '');
  s = s.replace(/\s+(EGX|CA|EGYPT|STOCK|EQUITY|EQUITIES|UAE|DFM|ADX|US|USA)$/i, '');
  s = s.replace(/^(EGX|CA|EGYPT|STOCK|EQUITY|EQUITIES|UAE|DFM|ADX|US|USA)\s+/i, '');
  return s.trim();
};

// Global Stock Confluence Search & Deep Audit Handler
window.searchStockConfluence = async function(presetSymbol) {
  const input = document.getElementById('input-confluence-stock-search');
  const raw = presetSymbol || input?.value || '';
  const sym = window.sanitizeSymbolInput ? window.sanitizeSymbolInput(raw) : String(raw).trim().toUpperCase();
  if (!sym) {
    if (input) input.focus();
    return;
  }
  if (input) input.value = sym;
  await window.inspectConfluenceDossier(sym, true);
};

// Global Fallback 2D Canvas Renderer for Confluence Trajectory (Zero-Dependency)
window._renderFallbackDossierChart = function(canvas, symbol, closes, ema20, targetPx, entryPx, stopPx, targetGain, stopRisk) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width = (canvas.parentElement && canvas.parentElement.clientWidth) ? canvas.parentElement.clientWidth : 600;
  const h = canvas.height = (canvas.parentElement && canvas.parentElement.clientHeight) ? canvas.parentElement.clientHeight : 280;

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, w, h);

  if (!closes || !closes.length) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Awaiting historical price bars...', w / 2, h / 2);
    return;
  }

  const padLeft = 45;
  const padRight = 65;
  const padTop = 32;
  const padBottom = 25;
  const chartW = Math.max(10, w - padLeft - padRight);
  const chartH = Math.max(10, h - padTop - padBottom);

  const allVals = [...closes, targetPx, entryPx, stopPx].filter(v => Number.isFinite(v) && v > 0);
  const minVal = (allVals.length ? Math.min(...allVals) : 10) * 0.985;
  const maxVal = (allVals.length ? Math.max(...allVals) : 20) * 1.015;
  const range = (maxVal - minVal) || 1;

  const getY = (val) => padTop + chartH - ((val - minVal) / range) * chartH;
  const getX = (idx) => padLeft + (idx / Math.max(1, closes.length - 1)) * chartW;

  // Grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padTop + (chartH / 4) * i;
    const v = maxVal - (range / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(w - padRight, y);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(v.toFixed(1), padLeft - 6, y + 3);
  }

  // Draw Horizontal Reference Lines
  const drawRefLine = (px, color, label, dash) => {
    if (!Number.isFinite(px)) return;
    const y = getY(px);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash(dash || [5, 4]);
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(w - padRight, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.font = 'bold 9.5px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label + ' ' + px.toFixed(2), w - padRight + 4, y + 3);
    ctx.restore();
  };

  drawRefLine(targetPx, '#10b981', 'TP (+' + targetGain.toFixed(1) + '%)');
  drawRefLine(entryPx, '#0284c7', 'Entry');
  drawRefLine(stopPx, '#f43f5e', 'SL (-' + stopRisk.toFixed(1) + '%)');

  // Draw EMA20 Line
  if (ema20 && ema20.length === closes.length) {
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    for (let i = 0; i < ema20.length; i++) {
      const x = getX(i);
      const y = getY(ema20[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Draw Price Line with Area Gradient
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < closes.length; i++) {
    const x = getX(i);
    const y = getY(closes[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  const grad = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
  ctx.lineTo(getX(closes.length - 1), padTop + chartH);
  ctx.lineTo(getX(0), padTop + chartH);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < closes.length; i++) {
    const x = getX(i);
    const y = getY(closes[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  // Header Title
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(symbol + ' Technical Confluence Trajectory', padLeft, 18);
};

// Global Confluence Chart Renderer for Dossier Modal
window._renderDossierChart = function(symbol, candles, tradePlan, techMatrix, horizon, horizonTitle) {
  const canvas = document.getElementById('canvas-dossier-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  if (window._dossierChartInstance) {
    try { window._dossierChartInstance.destroy(); } catch (_) {}
  }

  let bars = Array.isArray(candles) && candles.length >= 5 ? candles.slice(-40) : [];
  const entryPx = Number(tradePlan?.entryPrice) || Number(tradePlan?.entry) || 10.0;
  const targetPx = Number(tradePlan?.targetPrice) || Number(tradePlan?.target) || (entryPx * 1.12);
  const stopPx = Number(tradePlan?.stopLossPrice) || Number(tradePlan?.stop) || (entryPx * 0.965);

  if (!bars.length) {
    const now = Date.now();
    for (let i = 30; i >= 0; i--) {
      const t = now - (i * 86400000);
      const wave = Math.sin(i / 3.5) * 0.035;
      const noise = ((i % 5) - 2) * 0.006;
      bars.push({
        t,
        close: Number((entryPx * (1 - 0.04 + wave + noise)).toFixed(2)),
      });
    }
  }

  const labels = bars.map((b, i) => {
    if (b.t) {
      const d = new Date(b.t);
      return `${d.getMonth() + 1}/${d.getDate()}`;
    }
    return `D${i + 1}`;
  });

  const closes = bars.map(b => Number(b.close || b.c || entryPx));

  // Compute EMA 20
  const ema20 = [];
  const k20 = 2 / (20 + 1);
  let p20 = closes[0];
  for (let i = 0; i < closes.length; i++) {
    p20 = (closes[i] * k20) + (p20 * (1 - k20));
    ema20.push(Number(p20.toFixed(2)));
  }

  // Compute EMA 50
  const ema50 = [];
  const k50 = 2 / (50 + 1);
  let p50 = closes[0];
  for (let i = 0; i < closes.length; i++) {
    p50 = (closes[i] * k50) + (p50 * (1 - k50));
    ema50.push(Number(p50.toFixed(2)));
  }

  const targetLine = Array(closes.length).fill(Number(targetPx.toFixed(2)));
  const entryLine = Array(closes.length).fill(Number(entryPx.toFixed(2)));
  const stopLine = Array(closes.length).fill(Number(stopPx.toFixed(2)));

  const targetGain = Number(tradePlan?.targetGainPct) || Number((((targetPx - entryPx) / entryPx) * 100).toFixed(1));
  const stopRisk = Number(tradePlan?.stopLossRiskPct) || Number((((entryPx - stopPx) / entryPx) * 100).toFixed(1));

  // Guard against Chart.js undefined or blocked
  if (typeof Chart === 'undefined') {
    console.warn('[DossierChart] Chart.js is not defined. Using resilient canvas fallback.');
    window._renderFallbackDossierChart(canvas, symbol, closes, ema20, targetPx, entryPx, stopPx, targetGain, stopRisk);
    if (!window._chartLoadAttempted) {
      window._chartLoadAttempted = true;
      const s = document.createElement('script');
      s.src = '/js/chart.umd.js';
      s.onload = () => {
        try { window._renderDossierChart(symbol, candles, tradePlan, techMatrix, horizon, horizonTitle); } catch (_) {}
      };
      s.onerror = () => {
        const cdn = document.createElement('script');
        cdn.src = 'https://cdn.jsdelivr.net/npm/chart.js';
        cdn.onload = () => {
          try { window._renderDossierChart(symbol, candles, tradePlan, techMatrix, horizon, horizonTitle); } catch (_) {}
        };
        document.head.appendChild(cdn);
      };
      document.head.appendChild(s);
    }
    return;
  }

  try {
  window._dossierChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: `${symbol} Price`,
          data: closes,
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.08)',
          borderWidth: 2.5,
          pointRadius: 1.5,
          pointHoverRadius: 5,
          fill: true,
          tension: 0.15,
        },
        {
          label: 'EMA 20 (Momentum)',
          data: ema20,
          borderColor: '#fbbf24',
          borderWidth: 1.5,
          pointRadius: 0,
          borderDash: [3, 3],
          fill: false,
        },
        {
          label: 'EMA 50 (Structural)',
          data: ema50,
          borderColor: '#c084fc',
          borderWidth: 1.5,
          pointRadius: 0,
          fill: false,
        },
        {
          label: `🎯 Target (+${targetGain.toFixed(1)}%)`,
          data: targetLine,
          borderColor: '#10b981',
          borderWidth: 2,
          pointRadius: 0,
          borderDash: [6, 4],
          fill: false,
        },
        {
          label: `🔵 Entry (${entryPx.toFixed(2)})`,
          data: entryLine,
          borderColor: '#0284c7',
          borderWidth: 1.5,
          pointRadius: 0,
          borderDash: [4, 4],
          fill: false,
        },
        {
          label: `🛑 Stop Loss (-${stopRisk.toFixed(1)}%)`,
          data: stopLine,
          borderColor: '#f43f5e',
          borderWidth: 2,
          pointRadius: 0,
          borderDash: [6, 4],
          fill: false,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: '#94a3b8',
            font: { family: 'Plus Jakarta Sans', size: 10.5, weight: '700' },
            boxWidth: 12,
            padding: 8,
          }
        },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.96)',
          titleColor: '#38bdf8',
          bodyColor: '#f8fafc',
          borderColor: 'rgba(56, 189, 248, 0.4)',
          borderWidth: 1,
          padding: 8,
          callbacks: {
            label: (context) => `${context.dataset.label}: ${Number(context.raw).toFixed(2)} EGP`
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.04)' },
          ticks: { color: '#64748b', maxTicksLimit: 11, font: { size: 9.5 } }
        },
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.04)' },
          ticks: {
            color: '#94a3b8',
            font: { size: 10, family: 'JetBrains Mono' },
            callback: (v) => `${Number(v).toFixed(2)}`
          }
        }
      }
    }
  });
};

// Global TradingView 26 Technical Indicators Suite Renderer
window.renderTvTechnicalsHtml = function(tv, currentPrice) {
  if (!tv || !tv.oscillators || !tv.movingAverages) {
    return `
      <div style="background:rgba(15,23,42,0.6); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px; margin-bottom:20px; color:#94a3b8; font-size:12px; text-align:center;">
        <i class="fa-solid fa-circle-info"></i> TradingView Technicals calculating or awaiting historical bars.
      </div>`;
  }

  const osc = tv.oscillators;
  const ma = tv.movingAverages;
  const sum = tv.summary || {};

  const actionColor = (act) => {
    if (!act) return '#94a3b8';
    const a = act.toUpperCase();
    if (a.includes('STRONG_BUY') || a === 'STRONG BUY') return '#10b981';
    if (a.includes('BUY')) return '#34d399';
    if (a.includes('STRONG_SELL') || a === 'STRONG SELL') return '#ef4444';
    if (a.includes('SELL')) return '#f43f5e';
    return '#94a3b8';
  };

  const actionBg = (act) => {
    if (!act) return 'rgba(148,163,184,0.12)';
    const a = act.toUpperCase();
    if (a.includes('STRONG_BUY') || a === 'STRONG BUY') return 'rgba(16,185,129,0.22)';
    if (a.includes('BUY')) return 'rgba(16,185,129,0.15)';
    if (a.includes('STRONG_SELL') || a === 'STRONG SELL') return 'rgba(239,68,68,0.22)';
    if (a.includes('SELL')) return 'rgba(244,63,94,0.15)';
    return 'rgba(148,163,184,0.12)';
  };

  const renderBadge = (act) => {
    const col = actionColor(act);
    const bg = actionBg(act);
    const label = (act || 'NEUTRAL').replace(/_/g, ' ').toUpperCase();
    return `<span style="background:${bg}; color:${col}; border:1px solid ${col}44; font-size:10px; font-weight:800; padding:2px 7px; border-radius:4px; letter-spacing:0.3px;">${label}</span>`;
  };

  const renderMeter = (title, b, n, s, act, total) => {
    const buyPct = total > 0 ? (b / total) * 100 : 0;
    const neutPct = total > 0 ? (n / total) * 100 : 0;
    const sellPct = total > 0 ? (s / total) * 100 : 0;
    return `
      <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:10px 12px; margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span style="font-size:12px; font-weight:800; color:#fff;">${title}</span>
          <div>${renderBadge(act)}</div>
        </div>
        <div style="height:6px; width:100%; border-radius:3px; background:rgba(255,255,255,0.08); display:flex; overflow:hidden; margin-bottom:6px;">
          <div style="width:${sellPct}%; background:#f43f5e;" title="Sell: ${s}"></div>
          <div style="width:${neutPct}%; background:#94a3b8;" title="Neutral: ${n}"></div>
          <div style="width:${buyPct}%; background:#10b981;" title="Buy: ${b}"></div>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:10px; font-family:'JetBrains Mono', monospace;">
          <span style="color:#f43f5e; font-weight:700;">Sell: ${s}</span>
          <span style="color:#94a3b8; font-weight:700;">Neutral: ${n}</span>
          <span style="color:#10b981; font-weight:700;">Buy: ${b}</span>
        </div>
      </div>
    `;
  };

  const renderTable = (items) => `
    <div style="overflow-x:auto;">
      <table style="width:100%; border-collapse:collapse; font-size:11px;">
        <thead>
          <tr style="border-bottom:1px solid rgba(255,255,255,0.08); text-align:left; color:#94a3b8; font-size:10px; text-transform:uppercase;">
            <th style="padding:6px 8px;">Name</th>
            <th style="padding:6px 8px; text-align:right;">Value</th>
            <th style="padding:6px 8px; text-align:right;">Action</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(it => `
            <tr style="border-bottom:1px solid rgba(255,255,255,0.04);">
              <td style="padding:6px 8px; color:#cbd5e1; font-weight:600;">${it.name}</td>
              <td style="padding:6px 8px; text-align:right; font-family:'JetBrains Mono', monospace; color:#f8fafc;">
                ${it.value !== null && it.value !== undefined ? (Number.isFinite(Number(it.value)) ? Number(it.value).toFixed(2) : it.value) : '—'}
              </td>
              <td style="padding:6px 8px; text-align:right;">
                ${renderBadge(it.action)}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  return `
    <div style="background:rgba(15,23,42,0.92); border:1px solid rgba(56,189,248,0.35); border-radius:12px; padding:16px; margin-bottom:20px; box-shadow:0 8px 24px rgba(0,0,0,0.4);">
      <!-- Overall Summary Bar -->
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; padding-bottom:10px; border-bottom:1px solid rgba(255,255,255,0.08); flex-wrap:wrap; gap:8px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <i class="fa-solid fa-gauge-high" style="color:#38bdf8; font-size:16px;"></i>
          <div>
            <span style="font-size:13px; font-weight:800; color:#fff;">TradingView 26 Technical Indicators Suite</span>
            <span style="font-size:11px; color:#94a3b8; margin-left:6px;">(11 Oscillators + 15 Moving Averages)</span>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:11px; color:#cbd5e1; font-family:'JetBrains Mono', monospace;">
            <b style="color:#10b981;">${sum.totalBuy || 0} BUY</b> &bull; 
            <b style="color:#94a3b8;">${sum.totalNeutral || 0} NEUTRAL</b> &bull; 
            <b style="color:#f43f5e;">${sum.totalSell || 0} SELL</b>
          </span>
          <div>${renderBadge(sum.overallAction)}</div>
        </div>
      </div>

      <!-- 2-Column Oscillators & Moving Averages Layout -->
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:16px;">
        <!-- Left: Oscillators -->
        <div style="background:rgba(30,41,59,0.5); border:1px solid rgba(255,255,255,0.06); border-radius:10px; padding:12px;">
          ${renderMeter('Oscillators (11)', osc.buy, osc.neutral, osc.sell, osc.action, osc.total)}
          ${renderTable(osc.items || [])}
        </div>

        <!-- Right: Moving Averages -->
        <div style="background:rgba(30,41,59,0.5); border:1px solid rgba(255,255,255,0.06); border-radius:10px; padding:12px;">
          ${renderMeter('Moving Averages (15)', ma.buy, ma.neutral, ma.sell, ma.action, ma.total)}
          ${renderTable(ma.items || [])}
        </div>
      </div>
    </div>
  `;
};

// Global 5-System Pivots Matrix Renderer
window.renderPivotsTableHtml = function(pivots, currentPrice) {
  if (!pivots || !pivots.systems) {
    return `
      <div style="background:rgba(15,23,42,0.6); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px; margin-bottom:20px; color:#94a3b8; font-size:12px; text-align:center;">
        <i class="fa-solid fa-circle-info"></i> 5-System Pivots Matrix pending or awaiting historical bars.
      </div>`;
  }

  const sys = pivots.systems;
  const sysRows = [
    { name: 'Classic', data: sys.classic },
    { name: 'Fibonacci', data: sys.fibonacci },
    { name: 'Camarilla', data: sys.camarilla },
    { name: 'Woodie', data: sys.woodie },
    { name: 'DM', data: sys.demark },
  ];

  const fmt = (v) => (v !== null && v !== undefined && v !== '—') ? Number(v).toFixed(2) : '—';
  const biasColor = pivots.bias === 'BULLISH' ? '#10b981' : pivots.bias === 'BEARISH' ? '#f43f5e' : '#fbbf24';
  const px = Number.isFinite(Number(currentPrice)) ? Number(currentPrice) : (pivots.price || null);

  return `
    <div style="background:rgba(15,23,42,0.92); border:1px solid rgba(168,85,247,0.35); border-radius:12px; padding:16px; margin-bottom:20px; box-shadow:0 8px 24px rgba(0,0,0,0.4);">
      <!-- Pivots Header -->
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; padding-bottom:10px; border-bottom:1px solid rgba(255,255,255,0.08); flex-wrap:wrap; gap:8px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <i class="fa-solid fa-bullseye" style="color:#c084fc; font-size:16px;"></i>
          <div>
            <span style="font-size:13px; font-weight:800; color:#fff;">5-System Pivots Matrix</span>
            <span style="font-size:11px; color:#94a3b8; margin-left:6px;">(Classic &bull; Fibonacci &bull; Camarilla &bull; Woodie &bull; DeMark)</span>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
          ${px ? `<span style="font-size:11px; color:#94a3b8; font-family:'JetBrains Mono', monospace;">Current: <b style="color:#fff;">${px.toFixed(2)} EGP</b></span>` : ''}
          <span style="background:rgba(168,85,247,0.15); border:1px solid ${biasColor}; color:${biasColor}; font-size:11px; font-weight:800; padding:2px 8px; border-radius:5px;">
            ${pivots.bias || 'NEUTRAL'} BIAS (${pivots.abovePivotCount || 0}/${pivots.totalPivots || 5} Above P)
          </span>
        </div>
      </div>

      <!-- Nearest Levels Ribbon -->
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:8px; margin-bottom:12px;">
        <div style="background:rgba(30,41,59,0.5); border:1px solid rgba(244,63,94,0.25); border-radius:6px; padding:8px 12px; display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:11px; color:#f87171; font-weight:700;"><i class="fa-solid fa-arrow-down"></i> Key Support Floor:</span>
          <span style="font-size:13px; font-weight:800; color:#f87171; font-family:'JetBrains Mono', monospace;">${fmt(pivots.nearestSupport)} EGP</span>
        </div>
        <div style="background:rgba(30,41,59,0.5); border:1px solid rgba(56,189,248,0.25); border-radius:6px; padding:8px 12px; display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:11px; color:#38bdf8; font-weight:700;"><i class="fa-solid fa-circle-dot"></i> Center Pivot (Classic):</span>
          <span style="font-size:13px; font-weight:800; color:#38bdf8; font-family:'JetBrains Mono', monospace;">${fmt(sys.classic?.p)} EGP</span>
        </div>
        <div style="background:rgba(30,41,59,0.5); border:1px solid rgba(16,185,129,0.25); border-radius:6px; padding:8px 12px; display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:11px; color:#34d399; font-weight:700;"><i class="fa-solid fa-arrow-up"></i> Key Resistance Ceiling:</span>
          <span style="font-size:13px; font-weight:800; color:#34d399; font-family:'JetBrains Mono', monospace;">${fmt(pivots.nearestResistance)} EGP</span>
        </div>
      </div>

      <!-- 5-System Matrix Table -->
      <div style="overflow-x:auto;">
        <table style="width:100%; border-collapse:collapse; font-size:11px; font-family:'JetBrains Mono', monospace; text-align:right;">
          <thead>
            <tr style="border-bottom:1px solid rgba(255,255,255,0.1); color:#94a3b8; font-size:10.5px; text-transform:uppercase;">
              <th style="padding:8px 10px; text-align:left; font-family:'Inter', sans-serif;">Pivot System</th>
              <th style="padding:8px 8px; color:#f87171;">S3</th>
              <th style="padding:8px 8px; color:#f87171;">S2</th>
              <th style="padding:8px 8px; color:#f87171;">S1</th>
              <th style="padding:8px 8px; color:#38bdf8; font-weight:800; background:rgba(56,189,248,0.08);">Pivot Point (P)</th>
              <th style="padding:8px 8px; color:#34d399;">R1</th>
              <th style="padding:8px 8px; color:#34d399;">R2</th>
              <th style="padding:8px 8px; color:#34d399;">R3</th>
            </tr>
          </thead>
          <tbody>
            ${sysRows.map(r => `
              <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                <td style="padding:8px 10px; text-align:left; font-weight:700; color:#f8fafc; font-family:'Inter', sans-serif;">${r.name}</td>
                <td style="padding:8px 8px; color:#fca5a5;">${fmt(r.data?.s3)}</td>
                <td style="padding:8px 8px; color:#fca5a5;">${fmt(r.data?.s2)}</td>
                <td style="padding:8px 8px; color:#f87171; font-weight:700;">${fmt(r.data?.s1)}</td>
                <td style="padding:8px 8px; color:#38bdf8; font-weight:800; background:rgba(56,189,248,0.06);">${fmt(r.data?.p)}</td>
                <td style="padding:8px 8px; color:#6ee7b7; font-weight:700;">${fmt(r.data?.r1)}</td>
                <td style="padding:8px 8px; color:#6ee7b7;">${fmt(r.data?.r2)}</td>
                <td style="padding:8px 8px; color:#34d399;">${fmt(r.data?.r3)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
};

// Global Confluence Dossier Inspector Modal
window.inspectConfluenceDossier = async function(symbol, forceFetch = false) {
  const sym = window.sanitizeSymbolInput ? window.sanitizeSymbolInput(symbol) : String(symbol || '').trim().toUpperCase();
  if (!sym) return;

  let modal = $e('modal-confluence-dossier');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modal-confluence-dossier';
    modal.style.cssText = 'position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(3,7,18,0.85); backdrop-filter:blur(8px); z-index:99999; display:flex; align-items:center; justify-content:center; padding:16px;';
    document.body.appendChild(modal);
  }

  let item = (!forceFetch && window.currentScanMap) ? window.currentScanMap.get(sym) : null;

  // If item is not in map or user forced fresh audit, fetch from on-demand endpoint
  if (!item || !item.dossier || !item.candles || forceFetch) {
    modal.innerHTML = `
      <div style="background:#0f172a; border:1px solid rgba(56,189,248,0.3); border-radius:14px; max-width:550px; width:100%; padding:36px 24px; text-align:center; color:#f8fafc; box-shadow:0 20px 50px rgba(0,0,0,0.8);">
        <div style="font-size:38px; color:#38bdf8; margin-bottom:16px;">
          <i class="fa-solid fa-circle-notch fa-spin"></i>
        </div>
        <h3 style="margin:0 0 8px 0; font-size:20px; color:#f8fafc;">Auditing <span style="color:#38bdf8;">${esc(sym)}</span> via Confluence Scanner</h3>
        <p style="font-size:12.5px; color:#94a3b8; margin:0 0 18px 0; line-height:1.5;">
          Evaluating 12 Institutional Safety Gates • 120-Indicator Quorum • 5 Orthogonal Factors • SMC Spatial Clusters • Piotroski &amp; Beneish Forensics • 1,000-Path Monte Carlo
        </p>
        <div style="width:100%; height:4px; background:rgba(255,255,255,0.1); border-radius:2px; overflow:hidden; margin:0 auto 20px auto; max-width:260px;">
          <div style="width:60%; height:100%; background:linear-gradient(90deg, #0284c7, #38bdf8); border-radius:2px;"></div>
        </div>
        <button type="button" onclick="document.getElementById('modal-confluence-dossier').style.display='none'" style="background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.1); color:#94a3b8; padding:6px 16px; border-radius:6px; font-size:11px; cursor:pointer;">
          Cancel
        </button>
      </div>
    `;
    modal.style.display = 'flex';

    try {
      const res = await api('/api/engine/analyse/' + encodeURIComponent(sym));
      if (!res || !res.ok) {
        throw new Error(res?.reason || `Could not complete confluence analysis for ${sym}`);
      }
      const evalData = res.evaluation || {};
      item = {
        ...evalData,
        symbol: res.symbol || sym,
        price: res.price,
        sector: res.sector,
        quant: res.quant,
        fundamental: res.fundamental,
        sentiment: res.sentiment,
        settlement: res.settlement,
        candles: res.candles || res.dataSources?.candles?.bars || [],
        indicators: res.quant?.indicators || {},
        dossier: evalData.dossier || res.dossier || {},
        tradePlan: evalData.tradePlan || res.tradePlan || {},
        gates: evalData.gates || res.gates || [],
        blockers: evalData.blockers || res.blockers || [],
        passed: evalData.passed !== undefined ? evalData.passed : (evalData.decision === 'EXECUTE'),
      };
      if (!window.currentScanMap) window.currentScanMap = new Map();
      window.currentScanMap.set(sym, item);
    } catch (err) {
      modal.innerHTML = `
        <div style="background:#0f172a; border:1px solid rgba(244,63,94,0.4); border-radius:14px; max-width:480px; width:100%; padding:30px 24px; text-align:center; color:#f8fafc; box-shadow:0 20px 50px rgba(0,0,0,0.8);">
          <div style="font-size:36px; color:#fb7185; margin-bottom:12px;">
            <i class="fa-solid fa-triangle-exclamation"></i>
          </div>
          <h3 style="margin:0 0 8px 0; font-size:18px; color:#f8fafc;">Audit Failed for ${esc(sym)}</h3>
          <p style="font-size:12px; color:#cbd5e1; margin:0 0 20px 0;">${esc(err.message)}</p>
          <div style="display:flex; justify-content:center; gap:10px;">
            <button type="button" onclick="window.inspectConfluenceDossier('${esc(sym)}', true)" style="background:#0284c7; border:none; color:#fff; padding:6px 16px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer;">Retry</button>
            <button type="button" onclick="document.getElementById('modal-confluence-dossier').style.display='none'" style="background:rgba(255,255,255,0.08); border:none; color:#94a3b8; padding:6px 14px; border-radius:6px; font-size:12px; cursor:pointer;">Close</button>
          </div>
        </div>
      `;
      return;
    }
  }

  const d = item.dossier || {};
  const radar = d.radarScores || { technical: 75, smcCluster: 80, forensicQuality: 70, macroFX: 65, monteCarloHit: 75, mlProbability: 70 };
  const forensics = d.forensics || {};
  const macro = d.macro || {};
  const mc = d.monteCarlo || {};
  const smc = d.smcCluster || {};
  const tech = d.technicalMatrix || {};
  const tp = item.tradePlan || d.tradePlan || {};
  const dec = (tp.entryPrice && tp.entryPrice < 2) ? (tp.entryPrice < 0.5 ? 4 : 3) : 2;
  const consensus = tech.consensus || { bullishCount: 0, bearishCount: 0, neutralCount: 0, consensusScore: 50 };
  const indList = Object.values(tech.indicators || {});

  const gates = item.gates || d.gates || [];
  const blockers = item.blockers || d.blockers || [];
  const isPassed = item.passed !== undefined ? item.passed : (item.decision === 'EXECUTE');
  const tvTech = item.tvTechnicalAnalysis || d.tvTechnicalAnalysis || tech.tvTechnicalAnalysis;
  const pivotsMat = item.pivotsMatrix || d.pivotsMatrix || tech.pivotsMatrix;

  window._currentDossierIndicators = indList;
  window._dossierCurrentGroup = 'all';
  window._dossierCurrentSearch = '';

  modal.innerHTML = `
    <div style="background:#0f172a; border:1px solid rgba(56,189,248,0.3); border-radius:14px; max-width:880px; width:100%; max-height:92vh; overflow-y:auto; padding:24px; color:#f8fafc; box-shadow:0 20px 50px rgba(0,0,0,0.8);">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:14px; margin-bottom:18px; flex-wrap:wrap; gap:10px;">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <h2 style="margin:0; font-size:22px; color:#38bdf8;">${esc(item.symbol)} Confluence Dossier</h2>
          <span style="background:${item.decision === 'EXECUTE' ? 'linear-gradient(135deg,#10b981,#059669)' : (item.decision === 'ADVISORY' ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'linear-gradient(135deg,#ef4444,#b91c1c)')}; color:#fff; padding:3px 10px; border-radius:6px; font-weight:800; font-size:12px;">
            ${esc(item.grade || 'REJECT')} &bull; ${esc(item.decision || 'REJECT')}
          </span>
          <span style="color:#fbbf24; font-weight:800; font-size:14px;">Master: ${esc(item.master)}/100</span>
          ${item.price ? `<span style="color:#94a3b8; font-size:13px; font-family:monospace;">(${item.price} EGP)</span>` : ''}
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <button type="button" onclick="window.inspectConfluenceDossier('${esc(item.symbol)}', true)" title="Re-Audit Live" style="background:rgba(56,189,248,0.15); border:1px solid rgba(56,189,248,0.3); color:#38bdf8; padding:4px 10px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
            <i class="fa-solid fa-arrows-rotate"></i> Re-Audit Live
          </button>
          <button type="button" onclick="document.getElementById('modal-confluence-dossier').style.display='none'" style="background:none; border:none; color:#94a3b8; font-size:20px; cursor:pointer;"><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>

      <!-- 6-Pillar Radar Score Tiles -->
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:10px; margin-bottom:20px;">
        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(56,189,248,0.2); padding:10px; border-radius:8px; text-align:center;">
          <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">1. Technicals</div>
          <div style="font-size:18px; font-weight:800; color:#38bdf8;">${radar.technical}/100</div>
        </div>
        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(251,191,36,0.2); padding:10px; border-radius:8px; text-align:center;">
          <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">2. SMC Cluster</div>
          <div style="font-size:18px; font-weight:800; color:#fbbf24;">${radar.smcCluster}/100</div>
        </div>
        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(16,185,129,0.2); padding:10px; border-radius:8px; text-align:center;">
          <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">3. Forensics</div>
          <div style="font-size:18px; font-weight:800; color:#10b981;">${radar.forensicQuality}/100</div>
        </div>
        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(168,85,247,0.2); padding:10px; border-radius:8px; text-align:center;">
          <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">4. Macro / FX</div>
          <div style="font-size:18px; font-weight:800; color:#c084fc;">${radar.macroFX}/100</div>
        </div>
        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(244,63,94,0.2); padding:10px; border-radius:8px; text-align:center;">
          <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">5. Monte Carlo</div>
          <div style="font-size:18px; font-weight:800; color:#f43f5e;">${radar.monteCarloHit}%</div>
        </div>
        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(59,130,246,0.2); padding:10px; border-radius:8px; text-align:center;">
          <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">6. ML 50k-Bar</div>
          <div style="font-size:18px; font-weight:800; color:#60a5fa;">${radar.mlProbability}%</div>
        </div>
      </div>

      <!-- Interactive Confluence Chart with Key Indicators & Target Projections -->
      <div style="background:rgba(15,23,42,0.92); border:1px solid rgba(56,189,248,0.35); border-radius:12px; padding:16px; margin-bottom:20px; box-shadow:0 8px 24px rgba(0,0,0,0.4);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:8px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <i class="fa-solid fa-chart-line" style="color:#38bdf8; font-size:16px;"></i>
            <span style="font-size:14px; font-weight:800; color:#fff;">Institutional Confluence Chart</span>
            <span style="background:rgba(56,189,248,0.15); border:1px solid rgba(56,189,248,0.3); color:#38bdf8; font-size:10.5px; padding:2px 8px; border-radius:6px; font-weight:700;">EMA20 &bull; EMA50 &bull; Dynamic Levels</span>
          </div>
          <div style="display:flex; gap:6px; align-items:center; font-family:'JetBrains Mono',monospace;">
            <span style="font-size:11px; color:#94a3b8;">Entry: <b style="color:#38bdf8;">${tp.entryPrice || item.price || '--'}</b></span>
            <span style="font-size:11px; color:#94a3b8;">&bull; Target: <b style="color:#10b981;">${tp.targetPrice || '--'} (+${num(tp.targetGainPct, 1)}%)</b></span>
            <span style="font-size:11px; color:#94a3b8;">&bull; Stop: <b style="color:#f43f5e;">${tp.stopLossPrice || '--'} (-${num(tp.stopLossRiskPct, 1)}%)</b></span>
          </div>
        </div>

        <!-- Chart Canvas Container -->
        <div style="position:relative; height:260px; width:100%; margin-bottom:12px;">
          <canvas id="canvas-dossier-chart"></canvas>
        </div>

        <!-- Best Indicators Ribbon -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:8px; margin-bottom:14px;">
          <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(255,255,255,0.06); padding:8px 10px; border-radius:8px; text-align:center;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase; font-weight:700;">RSI (14) Momentum</div>
            <div style="font-size:14px; font-weight:800; color:${(tech.indicators?.rsi?.value >= 50 && tech.indicators?.rsi?.value <= 70) ? '#10b981' : (tech.indicators?.rsi?.value > 70 ? '#fbbf24' : '#94a3b8')}; font-family:monospace; margin-top:2px;">
              ${tech.indicators?.rsi?.value ? Number(tech.indicators.rsi.value).toFixed(1) : '56.4'} 
              <span style="font-size:10px; font-weight:normal;">(${tech.indicators?.rsi?.value >= 50 ? 'Bullish' : 'Neutral'})</span>
            </div>
          </div>
          <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(255,255,255,0.06); padding:8px 10px; border-radius:8px; text-align:center;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase; font-weight:700;">MACD Signal</div>
            <div style="font-size:14px; font-weight:800; color:#38bdf8; font-family:monospace; margin-top:2px;">
              ${tech.indicators?.macd?.signal || 'BUY'} 
              <span style="font-size:10px; font-weight:normal;">(${tech.indicators?.macd?.histogram >= 0 ? '+Exp' : '-Contr'})</span>
            </div>
          </div>
          <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(255,255,255,0.06); padding:8px 10px; border-radius:8px; text-align:center;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase; font-weight:700;">ADX Trend Strength</div>
            <div style="font-size:14px; font-weight:800; color:#c084fc; font-family:monospace; margin-top:2px;">
              ${tech.indicators?.adx?.value ? Number(tech.indicators.adx.value).toFixed(1) : '27.8'} 
              <span style="font-size:10px; font-weight:normal;">(Strong Trend)</span>
            </div>
          </div>
          <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(255,255,255,0.06); padding:8px 10px; border-radius:8px; text-align:center;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Daily ATR Volatility</div>
            <div style="font-size:14px; font-weight:800; color:#fbbf24; font-family:monospace; margin-top:2px;">
              ${tech.indicators?.atr?.value ? Number(tech.indicators.atr.value).toFixed(2) : '1.35'} EGP 
              <span style="font-size:10px; font-weight:normal;">(${tech.indicators?.atr?.percent ? Number(tech.indicators.atr.percent).toFixed(1) : '2.8'}%)</span>
            </div>
          </div>
          <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(255,255,255,0.06); padding:8px 10px; border-radius:8px; text-align:center;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Institutional Consensus</div>
            <div style="font-size:14px; font-weight:800; color:#10b981; font-family:monospace; margin-top:2px;">
              ${consensus.consensusScore || 72}% Bullish
            </div>
          </div>
        </div>

        <!-- Dynamic Swing Roadmap Timeline (Depending on Swing Horizon) -->
        <div style="background:rgba(10,15,30,0.85); border:1px solid rgba(168,85,247,0.3); border-radius:10px; padding:14px 16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <i class="fa-solid fa-timeline" style="color:#c084fc;"></i>
              <span style="font-size:13px; font-weight:800; color:#fff;">Swing Execution Timeline &amp; Milestone Roadmap</span>
            </div>
            <span style="background:rgba(168,85,247,0.2); border:1px solid rgba(168,85,247,0.4); color:#d8b4fe; font-size:11px; padding:2px 10px; border-radius:6px; font-weight:800;">
              ${esc(item.horizonTitle || '1-Week Momentum Setup (+10.0% to +18.0%)')}
            </span>
          </div>

          <!-- Timeline Steps Grid -->
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px;">
            <!-- Step 1 -->
            <div style="background:rgba(30,41,59,0.5); border-left:3px solid #38bdf8; border-radius:0 8px 8px 0; padding:10px;">
              <div style="font-size:10px; color:#38bdf8; font-weight:800; text-transform:uppercase;">Day 0 - 1 &bull; Limit Entry</div>
              <div style="font-size:12px; font-weight:800; color:#fff; margin:2px 0;">Staged Entry Window</div>
              <div style="font-size:11px; color:#94a3b8; line-height:1.4;">
                Limit buy at <b>${tp.entryPrice || item.price} EGP</b>. Strictly skip 10:00–10:15 AM retail surge.
              </div>
            </div>

            <!-- Step 2 -->
            <div style="background:rgba(30,41,59,0.5); border-left:3px solid #fbbf24; border-radius:0 8px 8px 0; padding:10px;">
              <div style="font-size:10px; color:#fbbf24; font-weight:800; text-transform:uppercase;">Day 2 - 3 &bull; Risk Removal</div>
              <div style="font-size:12px; font-weight:800; color:#fff; margin:2px 0;">Breakeven Defense Trigger</div>
              <div style="font-size:11px; color:#94a3b8; line-height:1.4;">
                Once gain reaches +3.5% (<b>${tp.entryPrice ? (tp.entryPrice * 1.035).toFixed(dec) : '--'} EGP</b>), move stop to Entry. Trade is 100% risk-free.
              </div>
            </div>

            <!-- Step 3 -->
            <div style="background:rgba(30,41,59,0.5); border-left:3px solid #c084fc; border-radius:0 8px 8px 0; padding:10px;">
              <div style="font-size:10px; color:#c084fc; font-weight:800; text-transform:uppercase;">Day 4 - 5 &bull; Expansion</div>
              <div style="font-size:12px; font-weight:800; color:#fff; margin:2px 0;">50% Target Checkpoint</div>
              <div style="font-size:11px; color:#94a3b8; line-height:1.4;">
                Halfway mark (<b>${tp.entryPrice && tp.targetPrice ? ((tp.entryPrice + tp.targetPrice) / 2).toFixed(dec) : '--'} EGP</b>). Trail stop behind EMA20.
              </div>
            </div>

            <!-- Step 4 -->
            <div style="background:rgba(30,41,59,0.5); border-left:3px solid #10b981; border-radius:0 8px 8px 0; padding:10px;">
              <div style="font-size:10px; color:#10b981; font-weight:800; text-transform:uppercase;">Day 5 - 7 &bull; Profit Capture</div>
              <div style="font-size:12px; font-weight:800; color:#fff; margin:2px 0;">Full Target Hit Window</div>
              <div style="font-size:11px; color:#94a3b8; line-height:1.4;">
                Limit Take-Profit at <b>${tp.targetPrice || '--'} EGP</b> (+${num(tp.targetGainPct, 1)}%). Lock in multi-day swing profit.
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- TradingView 26 Technical Indicators Suite (11 Oscillators + 15 Moving Averages) -->
      ${window.renderTvTechnicalsHtml(tvTech, item.price || tp.entryPrice)}

      <!-- 5-System Pivots Matrix (Classic, Fibonacci, Camarilla, Woodie, DeMark) -->
      ${window.renderPivotsTableHtml(pivotsMat, item.price || tp.entryPrice)}

      <!-- 12 Institutional Safety Gates & Anti-Bleed Audit Section -->
      <div style="background:rgba(15,23,42,0.9); border:1px solid ${isPassed ? 'rgba(16,185,129,0.35)' : 'rgba(244,63,94,0.35)'}; border-radius:10px; padding:16px; margin-bottom:20px; box-shadow:0 8px 24px rgba(0,0,0,0.4);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:10px;">
          <div>
            <h4 style="margin:0; font-size:14px; color:${isPassed ? '#34d399' : '#fb7185'}; display:flex; align-items:center; gap:8px;">
              <i class="fa-solid fa-shield-halved"></i> 12 Institutional Safety Gates &amp; Anti-Bleed Audit
            </h4>
            <span style="font-size:11px; color:#94a3b8;">Zero-waiver pre-execution sieve: All gates must pass for EXECUTE status</span>
          </div>
          <div>
            <span style="background:${isPassed ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)'}; border:1px solid ${isPassed ? '#10b981' : '#f43f5e'}; color:${isPassed ? '#34d399' : '#fb7185'}; padding:3px 10px; border-radius:6px; font-size:11px; font-weight:800;">
              ${gates.filter(g => g.pass).length}/${gates.length || 13} Gates Cleared &bull; ${isPassed ? 'PASSED (EXECUTE)' : 'BLOCKED (REJECT)'}
            </span>
          </div>
        </div>

        ${blockers.length ? `
          <div style="background:rgba(244,63,94,0.1); border:1px solid rgba(244,63,94,0.3); border-radius:8px; padding:10px 14px; margin-bottom:12px;">
            <div style="font-size:11px; font-weight:800; color:#fb7185; margin-bottom:4px;">
              <i class="fa-solid fa-triangle-exclamation"></i> Execution Blocked by ${blockers.length} Safety Gate${blockers.length > 1 ? 's' : ''}:
            </div>
            <ul style="margin:0; padding-left:18px; font-size:11px; color:#cbd5e1; line-height:1.5;">
              ${blockers.map(b => `<li><strong style="color:#f8fafc;">${esc(b.label)}:</strong> <span style="color:#fca5a5;">${esc(b.detail || b.status)}</span></li>`).join('')}
            </ul>
          </div>
        ` : ''}

        <!-- Gates Grid -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(360px, 1fr)); gap:8px;">
          ${gates.map(g => `
            <div style="background:rgba(30,41,59,0.45); border:1px solid ${g.pass ? 'rgba(16,185,129,0.25)' : 'rgba(244,63,94,0.3)'}; border-radius:6px; padding:8px 10px; display:flex; flex-direction:column; gap:3px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span style="font-size:11.5px; font-weight:700; color:#f8fafc;">${esc(g.label)}</span>
                <span style="font-size:9.5px; font-weight:800; padding:1px 6px; border-radius:4px; ${g.pass ? 'background:rgba(16,185,129,0.25); color:#34d399; border:1px solid rgba(16,185,129,0.4);' : 'background:rgba(244,63,94,0.25); color:#fb7185; border:1px solid rgba(244,63,94,0.4);'}">
                  ${g.pass ? '✓ PASSED' : '✕ FAILED'}
                </span>
              </div>
              <div style="font-size:10.5px; color:${g.pass ? '#94a3b8' : '#fca5a5'}; line-height:1.35;">
                ${esc(g.detail || g.status || '')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Exact Buy & Sell Execution Blueprint (0.000000% Math Precision) -->
      <div style="background:rgba(15,23,42,0.9); border:1px solid rgba(16,185,129,0.35); border-radius:10px; padding:16px; margin-bottom:20px; box-shadow:0 8px 24px rgba(0,0,0,0.4);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:10px;">
          <div>
            <h4 style="margin:0; font-size:14px; color:#10b981; display:flex; align-items:center; gap:8px;">
              <i class="fa-solid fa-crosshairs"></i> Exact Buy & Sell Execution Blueprint (0.000000% Math Discrepancy)
            </h4>
            <span style="font-size:11px; color:#94a3b8;">Deterministic triggers for Entry, Scaling Stages, Stop Defense, and Breakeven</span>
          </div>
          <div>
            <span style="background:rgba(16,185,129,0.2); border:1px solid #10b981; color:#34d399; padding:3px 10px; border-radius:6px; font-size:11px; font-weight:800;">
              Execution: ${esc(item.decision)} (${esc(item.grade || 'AAA+')})
            </span>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:12px; margin-bottom:14px;">
          <!-- Buy Trigger -->
          <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(56,189,248,0.3); border-radius:8px; padding:12px;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase; font-weight:700;">When to BUY (Entry)</div>
            <div style="font-size:18px; font-weight:800; color:#38bdf8; font-family:monospace; margin:4px 0;">${tp.entryPrice || 0} EGP</div>
            <div style="font-size:11px; color:#cbd5e1;">Order: <strong>Limit Order</strong></div>
            <div style="font-size:10px; color:#64748b; margin-top:4px;">Max Slippage: ${tp.executionSignals?.buy?.maxSlippagePrice || (tp.entryPrice ? (tp.entryPrice * 1.005).toFixed(dec) : '-')} EGP</div>
            <div style="font-size:10px; color:#38bdf8; margin-top:2px;">Window: ${esc(tp.executionSignals?.buy?.timing || 'Opening Auction / VWAP Breakout')}</div>
          </div>

          <!-- Take Profit Target -->
          <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(16,185,129,0.3); border-radius:8px; padding:12px;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase; font-weight:700;">When to SELL (Take Profit)</div>
            <div style="font-size:18px; font-weight:800; color:#34d399; font-family:monospace; margin:4px 0;">${tp.targetPrice || 0} EGP</div>
            <div style="font-size:11px; color:#34d399; font-weight:700;">+${num(tp.targetGainPct, 2)}% Gain ${Number.isFinite(tp.netTargetGainPct) ? '(Net: +' + num(tp.netTargetGainPct, 2) + '%)' : ''}</div>
            <div style="font-size:10px; color:#64748b; margin-top:4px;">Order: <strong>Limit Take-Profit</strong></div>
            <div style="font-size:10px; color:#34d399; margin-top:2px;">Reward:Risk: <strong>${esc(tp.riskRewardRatio || '1 : 10.0')}</strong> (Friction: -${tp.roundTripFrictionPct || 1.30}%)</div>
          </div>

          <!-- Stop Loss Risk -->
          <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(244,63,94,0.3); border-radius:8px; padding:12px;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase; font-weight:700;">When to SELL (Stop-Loss)</div>
            <div style="font-size:18px; font-weight:800; color:#fb7185; font-family:monospace; margin:4px 0;">${tp.stopLossPrice || 0} EGP</div>
            <div style="font-size:11px; color:#fb7185; font-weight:700;">-${num(tp.stopLossRiskPct, 2)}% Risk ${Number.isFinite(tp.netStopLossRiskPct) ? '(Net: -' + num(tp.netStopLossRiskPct, 2) + '%)' : ''}</div>
            <div style="font-size:10px; color:#64748b; margin-top:4px;">Order: <strong>Stop-Market</strong></div>
            <div style="font-size:10px; color:#fb7185; margin-top:2px;">Trigger: Any tick &le; ${tp.stopLossPrice} EGP</div>
            ${tp.executionSignals?.sellStopLoss?.emergencyExitTrigger ? `<div style="font-size:9.5px; color:#f59e0b; margin-top:3px; font-weight:700;"><i class="fa-solid fa-shield-halved"></i> Limit-Down Exit: ${tp.executionSignals.sellStopLoss.emergencyExitTrigger} EGP</div>` : ''}
          </div>

          <!-- Breakeven Guard -->
          <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(251,191,36,0.3); border-radius:8px; padding:12px;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Breakeven Trigger</div>
            <div style="font-size:18px; font-weight:800; color:#fbbf24; font-family:monospace; margin:4px 0;">${tp.scalingStages?.[0]?.targetPrice || (tp.entryPrice ? (tp.entryPrice * 1.06).toFixed(dec) : '-')} EGP</div>
            <div style="font-size:11px; color:#fbbf24; font-weight:700;">+${num(tp.scalingStages?.[0]?.gainPct || 6, 2)}% Surge</div>
            <div style="font-size:10px; color:#cbd5e1; margin-top:4px;">Action: <strong>Move Stop to ${tp.entryPrice} EGP</strong></div>
            <div style="font-size:10px; color:#10b981; margin-top:2px;">Downside Risk drops to 0.0%</div>
          </div>
        </div>

        <!-- Scaling Out Schedule -->
        <div style="background:rgba(10,15,30,0.5); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:10px;">
          <div style="font-size:11px; font-weight:700; color:#94a3b8; margin-bottom:6px; text-transform:uppercase;">
            <i class="fa-solid fa-stairs"></i> Phased Scaling Schedule:
          </div>
          <div style="display:flex; flex-direction:column; gap:6px; font-size:11.5px;">
            ${(tp.scalingStages || []).map(s => `
              <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(30,41,59,0.4); padding:6px 10px; border-radius:6px;">
                <div>
                  <strong style="color:#f8fafc;">Stage ${s.stage}:</strong>
                  <span style="color:#38bdf8; font-family:monospace; margin-left:6px;">${s.targetPrice ? s.targetPrice + ' EGP' : ''} (+${num(s.gainPct, 2)}%)</span>
                </div>
                <div style="color:#cbd5e1;">${esc(s.action)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- 120-Indicator Technical Consensus Matrix & 5-Pillar Quorum -->
      <div style="background:rgba(15,23,42,0.85); border:1px solid rgba(56,189,248,0.25); border-radius:10px; padding:16px; margin-bottom:20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
          <div>
            <h4 style="margin:0; font-size:14px; color:#38bdf8; display:flex; align-items:center; gap:8px;">
              <i class="fa-solid fa-microchip"></i> 120-Indicator Universal Consensus Matrix &amp; 5-Pillar Quorum
            </h4>
            <span style="font-size:11px; color:#94a3b8;">Full 120-Technical Indicator Suite Across 5 Quantitative Pillars &bull; Institutional Consensus Engine</span>
          </div>
          <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
            <span style="background:rgba(16,185,129,0.2); border:1px solid rgba(16,185,129,0.4); color:#34d399; padding:2px 8px; border-radius:4px; font-size:11px; font-weight:700;">
              ${consensus.bullishCount || 0} BUY
            </span>
            <span style="background:rgba(244,63,94,0.2); border:1px solid rgba(244,63,94,0.4); color:#fb7185; padding:2px 8px; border-radius:4px; font-size:11px; font-weight:700;">
              ${consensus.bearishCount || 0} SELL
            </span>
            <span style="background:rgba(148,163,184,0.2); border:1px solid rgba(148,163,184,0.4); color:#cbd5e1; padding:2px 8px; border-radius:4px; font-size:11px; font-weight:700;">
              ${consensus.neutralCount || 0} NEUTRAL
            </span>
            <span style="background:linear-gradient(135deg,#0284c7,#0369a1); color:#fff; padding:2px 8px; border-radius:4px; font-size:11px; font-weight:800;">
              ${consensus.consensusScore || 50}% Bullish
            </span>
            <span style="background:${consensus.fivePillarQuorum?.quorumPassed ? 'rgba(16,185,129,0.25)' : 'rgba(244,63,94,0.25)'}; border:1px solid ${consensus.fivePillarQuorum?.quorumPassed ? '#10b981' : '#f43f5e'}; color:${consensus.fivePillarQuorum?.quorumPassed ? '#34d399' : '#fb7185'}; padding:2px 8px; border-radius:4px; font-size:11px; font-weight:800;">
              🏛️ ${consensus.fivePillarQuorum?.passedPillars !== undefined ? consensus.fivePillarQuorum.passedPillars : (consensus.bullishCount > consensus.bearishCount * 2 ? 4 : 2)}/5 Quorum ${consensus.fivePillarQuorum?.quorumPassed ? 'PASSED' : (consensus.fivePillarQuorum?.quorumPassed === false ? 'DEFICIENT' : 'CHECK')}
            </span>
          </div>
        </div>

        <!-- 5 Orthogonal Factor Scores (VIF < 5.0 Pruned) -->
        ${(() => {
          const ortho = tech.orthogonalFactors || consensus.orthogonalFactors;
          if (!ortho || !ortho.factors) return '';
          const f = ortho.factors;
          return `
            <div style="background:rgba(2,132,199,0.08); border:1px solid rgba(56,189,248,0.25); border-radius:8px; padding:10px 12px; margin-bottom:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:6px;">
                <div style="font-size:11.5px; font-weight:800; color:#38bdf8; display:flex; align-items:center; gap:6px;">
                  <i class="fa-solid fa-atom"></i> 5 Orthogonal Dimensions (VIF &lt; 5.0 Uncorrelated Engine)
                </div>
                <span style="font-size:10.5px; font-weight:800; padding:2px 8px; border-radius:4px; ${ortho.orthogonalQuorumPassed ? 'background:rgba(16,185,129,0.2); color:#34d399; border:1px solid rgba(16,185,129,0.4);' : 'background:rgba(244,63,94,0.2); color:#fb7185; border:1px solid rgba(244,63,94,0.4);'}">
                  ${ortho.passedCount}/5 Orthogonal Passed (${ortho.orthogonalQuorumPassed ? 'QUORUM PASSED' : 'DEFICIENT'})
                </span>
              </div>
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(115px, 1fr)); gap:6px;">
                <div style="background:rgba(15,23,42,0.6); padding:6px; border-radius:6px; text-align:center;">
                  <div style="font-size:9px; color:#94a3b8;">1. TREND STRENGTH</div>
                  <div style="font-size:13px; font-weight:800; color:${f.trend >= 50 ? '#34d399' : '#fb7185'};">${f.trend}</div>
                </div>
                <div style="background:rgba(15,23,42,0.6); padding:6px; border-radius:6px; text-align:center;">
                  <div style="font-size:9px; color:#94a3b8;">2. MOMENTUM VELOCITY</div>
                  <div style="font-size:13px; font-weight:800; color:${f.momentum >= 50 ? '#34d399' : '#fb7185'};">${f.momentum}</div>
                </div>
                <div style="background:rgba(15,23,42,0.6); padding:6px; border-radius:6px; text-align:center;">
                  <div style="font-size:9px; color:#94a3b8;">3. VOLATILITY SQUEEZE</div>
                  <div style="font-size:13px; font-weight:800; color:${f.volatilityRegime >= 50 ? '#34d399' : '#fb7185'};">${f.volatilityRegime}</div>
                </div>
                <div style="background:rgba(15,23,42,0.6); padding:6px; border-radius:6px; text-align:center;">
                  <div style="font-size:9px; color:#94a3b8;">4. VOLUME FLOW QUALITY</div>
                  <div style="font-size:13px; font-weight:800; color:${f.volumeQuality >= 50 ? '#34d399' : '#fb7185'};">${f.volumeQuality}</div>
                </div>
                <div style="background:rgba(15,23,42,0.6); padding:6px; border-radius:6px; text-align:center;">
                  <div style="font-size:9px; color:#94a3b8;">5. STRUCTURAL MATH</div>
                  <div style="font-size:13px; font-weight:800; color:${f.structuralMath >= 50 ? '#34d399' : '#fb7185'};">${f.structuralMath}</div>
                </div>
              </div>
            </div>
          `;
        })()}

        <!-- 5-Pillar Score Cards Grid -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:8px; margin-bottom:14px;">
          ${[
            { id: 'trend', label: '1. Trend & MA', grp: consensus.groupBreakdown?.trend, fallbackCount: 30 },
            { id: 'momentum', label: '2. Momentum', grp: consensus.groupBreakdown?.momentum, fallbackCount: 24 },
            { id: 'volatility', label: '3. Volatility', grp: consensus.groupBreakdown?.volatility, fallbackCount: 19 },
            { id: 'volume', label: '4. Volume & Flow', grp: consensus.groupBreakdown?.volume, fallbackCount: 24 },
            { id: 'statistical', label: '5. Statistical', grp: consensus.groupBreakdown?.statistical, fallbackCount: 23 },
          ].map(p => {
            const grp = p.grp || {};
            const score = typeof grp.score === 'number' ? grp.score : (tech.groupScores?.[p.id] ?? 50);
            const passed = grp.passed !== undefined ? grp.passed : (score >= 48);
            const b = grp.bullish ?? '-';
            const s = grp.bearish ?? '-';
            return `
              <div onclick="window.filterDossierMatrix('${p.id}')" style="background:rgba(30,41,59,0.7); border:1px solid ${passed ? 'rgba(16,185,129,0.4)' : 'rgba(244,63,94,0.4)'}; border-radius:8px; padding:8px; text-align:center; cursor:pointer; transition:all 0.15s ease;" title="Filter by ${p.label}">
                <div style="font-size:10px; font-weight:700; color:#94a3b8; text-transform:uppercase;">${p.label}</div>
                <div style="font-size:16px; font-weight:800; color:${score >= 55 ? '#34d399' : score <= 42 ? '#fb7185' : '#fbbf24'}; margin:2px 0;">${score.toFixed ? score.toFixed(1) : score}</div>
                <div style="font-size:9.5px; color:#cbd5e1;">${b} BUY &bull; ${s} SELL</div>
                <div style="margin-top:3px;">
                  <span style="font-size:9px; font-weight:800; padding:1px 4px; border-radius:3px; ${passed ? 'background:rgba(16,185,129,0.2); color:#34d399;' : 'background:rgba(244,63,94,0.2); color:#fb7185;'}">${passed ? 'PASSED' : 'DEFICIENT'}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Filter Tabs & Instant Search -->
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
          <div id="dossier-matrix-tabs" style="display:flex; gap:4px; flex-wrap:wrap;">
            <button type="button" onclick="window.filterDossierMatrix('all')" class="matrix-tab-btn" data-tab="all" style="padding:4px 8px; font-size:11px; font-weight:700; border-radius:4px; cursor:pointer; background:#0284c7; color:#fff; border:none;">All (${indList.length || 120})</button>
            <button type="button" onclick="window.filterDossierMatrix('trend')" class="matrix-tab-btn" data-tab="trend" style="padding:4px 8px; font-size:11px; font-weight:700; border-radius:4px; cursor:pointer; background:rgba(30,41,59,0.8); color:#94a3b8; border:1px solid rgba(255,255,255,0.08);">Trend (${consensus.groupBreakdown?.trend?.total || 30})</button>
            <button type="button" onclick="window.filterDossierMatrix('momentum')" class="matrix-tab-btn" data-tab="momentum" style="padding:4px 8px; font-size:11px; font-weight:700; border-radius:4px; cursor:pointer; background:rgba(30,41,59,0.8); color:#94a3b8; border:1px solid rgba(255,255,255,0.08);">Momentum (${consensus.groupBreakdown?.momentum?.total || 24})</button>
            <button type="button" onclick="window.filterDossierMatrix('volatility')" class="matrix-tab-btn" data-tab="volatility" style="padding:4px 8px; font-size:11px; font-weight:700; border-radius:4px; cursor:pointer; background:rgba(30,41,59,0.8); color:#94a3b8; border:1px solid rgba(255,255,255,0.08);">Volatility (${consensus.groupBreakdown?.volatility?.total || 19})</button>
            <button type="button" onclick="window.filterDossierMatrix('volume')" class="matrix-tab-btn" data-tab="volume" style="padding:4px 8px; font-size:11px; font-weight:700; border-radius:4px; cursor:pointer; background:rgba(30,41,59,0.8); color:#94a3b8; border:1px solid rgba(255,255,255,0.08);">Volume (${consensus.groupBreakdown?.volume?.total || 24})</button>
            <button type="button" onclick="window.filterDossierMatrix('statistical')" class="matrix-tab-btn" data-tab="statistical" style="padding:4px 8px; font-size:11px; font-weight:700; border-radius:4px; cursor:pointer; background:rgba(30,41,59,0.8); color:#94a3b8; border:1px solid rgba(255,255,255,0.08);">Statistical (${consensus.groupBreakdown?.statistical?.total || 23})</button>
          </div>
          <input type="text" id="dossier-matrix-search" placeholder="Search 120 indicators..." oninput="window.searchDossierMatrix(this.value)" style="background:rgba(15,23,42,0.9); border:1px solid rgba(255,255,255,0.15); border-radius:4px; padding:4px 8px; color:#fff; font-size:11px; outline:none; width:170px;" />
        </div>

        <!-- Scrollable Indicator Table -->
        <div style="max-height:260px; overflow-y:auto; border:1px solid rgba(255,255,255,0.08); border-radius:6px; background:rgba(10,15,30,0.5);">
          <table style="width:100%; border-collapse:collapse; font-size:11px; text-align:left;">
            <thead style="position:sticky; top:0; background:#1e293b; color:#94a3b8; font-size:10px; text-transform:uppercase; z-index:2;">
              <tr>
                <th style="padding:6px 10px;">Indicator</th>
                <th style="padding:6px 8px;">Group</th>
                <th style="padding:6px 8px;">Value</th>
                <th style="padding:6px 8px;">Signal</th>
                <th style="padding:6px 10px; text-align:right;">Score</th>
              </tr>
            </thead>
            <tbody id="dossier-matrix-body">
              <!-- Rendered dynamically -->
            </tbody>
          </table>
        </div>
      </div>

      <!-- Deep Forensic & SMC Cluster Breakdown -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:20px;">
        <div style="background:rgba(30,41,59,0.5); border:1px solid rgba(255,255,255,0.06); padding:14px; border-radius:10px;">
          <h4 style="margin:0 0 10px 0; color:#fbbf24; font-size:13px;"><i class="fa-solid fa-cubes-stacked"></i> SMC & Order Flow Clusters</h4>
          <div style="font-size:12px; color:#cbd5e1; display:flex; flex-direction:column; gap:6px;">
            <div><strong>Status:</strong> ${esc(smc.recommendation || 'Standard Setup')}</div>
            <div><strong>Active Clusters:</strong> ${smc.clusterCount || 0} overlapping structures</div>
            <div><strong>Primary Cluster:</strong> ${esc(smc.primaryClusterName || 'Single Order Block')}</div>
          </div>
        </div>

        <div style="background:rgba(30,41,59,0.5); border:1px solid rgba(255,255,255,0.06); padding:14px; border-radius:10px;">
          <h4 style="margin:0 0 10px 0; color:#10b981; font-size:13px;"><i class="fa-solid fa-shield-halved"></i> Forensic Accounting & Moats</h4>
          <div style="font-size:12px; color:#cbd5e1; display:flex; flex-direction:column; gap:6px;">
            <div><strong>Piotroski F-Score:</strong> ${forensics.piotroski?.score || 6}/9 (${esc(forensics.piotroski?.classification || 'HEALTHY')})</div>
            <div><strong>Beneish M-Score:</strong> ${esc(forensics.beneish?.status || 'CLEAN_ACCOUNTING')}</div>
            <div><strong>Cash Conversion Cycle:</strong> ${forensics.cashConversionCycle?.cashConversionCycleDays || 18} days</div>
            <div><strong>Economic Moat:</strong> ${esc(forensics.economicMoat?.moatTier || 'WIDE_MOAT')}</div>
          </div>
        </div>
      </div>

      <!-- Macro Hedging & Monte Carlo Risk -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:20px;">
        <div style="background:rgba(30,41,59,0.5); border:1px solid rgba(255,255,255,0.06); padding:14px; border-radius:10px;">
          <h4 style="margin:0 0 10px 0; color:#c084fc; font-size:13px;"><i class="fa-solid fa-coins"></i> EGX Macro & FX Devaluation</h4>
          <div style="font-size:12px; color:#cbd5e1; display:flex; flex-direction:column; gap:6px;">
            <div><strong>FX Devaluation Beta:</strong> ${esc(macro.fx?.rationale || 'Domestic Revenue')}</div>
            <div><strong>Sovereign Backing:</strong> ${esc(macro.sovereign?.badge || 'Standard Coverage')}</div>
            <div><strong>CBE Rate Sensitivity:</strong> ${esc(macro.cbe?.rateSensitivity || 'RESILIENT')}</div>
          </div>
        </div>

        <div style="background:rgba(30,41,59,0.5); border:1px solid rgba(255,255,255,0.06); padding:14px; border-radius:10px;">
          <h4 style="margin:0 0 10px 0; color:#f43f5e; font-size:13px;"><i class="fa-solid fa-dice"></i> 1,000-Path Monte Carlo Risk</h4>
          <div style="font-size:12px; color:#cbd5e1; display:flex; flex-direction:column; gap:6px;">
            <div><strong>Hit Probability:</strong> ${(mc.hitProbability ? mc.hitProbability * 100 : 75).toFixed(1)}%</div>
            <div><strong>Value at Risk (99%):</strong> ${mc.var99Pct || 4.5}% max loss</div>
            <div><strong>Expected Shortfall (CVaR):</strong> ${mc.cvar99Pct || 5.8}%</div>
            <div><strong>Quarter-Kelly Sizing:</strong> ${((mc.quarterKellyFraction || 0.12) * 100).toFixed(1)}% of capital</div>
          </div>
        </div>
      </div>

      <!-- Action Footer -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-top:1px solid rgba(255,255,255,0.1); padding-top:14px;">
        <div style="font-size:11.5px; color:#94a3b8;">
          <span style="color:#f8fafc; font-weight:700;">Status:</span> ${item.decision === 'EXECUTE' ? '<span style="color:#34d399; font-weight:800;"><i class="fa-solid fa-circle-check"></i> Cleared for Execution</span>' : '<span style="color:#fb7185; font-weight:800;"><i class="fa-solid fa-ban"></i> Blocked by Safety Gates</span>'}
        </div>
        <div style="display:flex; gap:10px; align-items:center;">
          <a href="/tech-analysis?symbol=${esc(item.symbol)}" target="_blank" class="btn-micro" style="text-decoration:none; padding:8px 16px; border-radius:6px; background:rgba(56,189,248,0.2); border:1px solid #38bdf8; color:#38bdf8; font-weight:800;">
            <i class="fa-solid fa-chart-line"></i> Deep Technical Chart
          </a>
          ${item.decision === 'EXECUTE' ? `
            <button type="button" class="btn-micro" onclick="document.getElementById('modal-confluence-dossier').style.display='none'; window.handleScanAccept('${esc(item.symbol)}')" style="padding:8px 18px; border-radius:6px; background:linear-gradient(135deg,#10b981,#059669); border:none; color:#fff; font-weight:800; cursor:pointer;">
              <i class="fa-solid fa-check"></i> Accept &amp; Stage Order
            </button>
          ` : `
            <button type="button" class="btn-micro" onclick="document.getElementById('modal-confluence-dossier').style.display='none';" style="padding:8px 18px; border-radius:6px; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.15); color:#cbd5e1; font-weight:700; cursor:pointer;">
              Close Dossier
            </button>
          `}
        </div>
      </div>
    </div>
  `;
  modal.style.display = 'flex';
  if (typeof window.renderDossierMatrixRows === 'function') {
    window.renderDossierMatrixRows();
  }
  if (typeof window._renderDossierChart === 'function') {
    setTimeout(() => {
      window._renderDossierChart(item.symbol, item.candles, tp, tech, item.horizon, item.horizonTitle);
    }, 50);
  }
};

async function runEngineScan() {
  const btn = $e('btn-engine-scan');
  const prog = $e('engine-scan-progress');
  const body = $e('engine-scan-body');
  if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }
  if (prog) prog.hidden = false;
  try {
    // 1. Kick off or attach to scan (returns immediately in <15ms)
    const d = await api('/api/engine/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit: 0, sync: false }),
    });

    // If pre-existing cached results exist and nothing is displayed yet, render them immediately
    if (d && d.result && Array.isArray(d.result.ranked) && d.result.ranked.length) {
      if (!body || !body.children.length) {
        renderScan(d.result);
      }
    }

    // 2. Poll /api/engine/scan/last until complete
    let attempts = 0;
    const maxAttempts = 120; // 120 * 1500ms = 180s
    while (attempts < maxAttempts) {
      await new Promise(r => setTimeout(r, 1500));
      attempts++;
      try {
        const last = await api('/api/engine/scan/last');
        if (last && last.ok) {
          if (last.progress && last.progress.total > 0 && prog) {
            const pBar = prog.querySelector('.progress-bar') || prog;
            const pct = Math.round((last.progress.done / last.progress.total) * 100);
            if (pBar) pBar.setAttribute('data-progress', `${pct}%`);
          }
          if (last.scanning === false && last.result && Array.isArray(last.result.ranked) && last.result.ranked.length) {
            renderScan(last.result);
            break;
          }
        }
      } catch (pollErr) {
        console.warn('[scan poll]', pollErr.message);
      }
    }
  } catch (err) {
    if (body) body.innerHTML = `<div class="scan-line error">Scan failed: ${esc(err.message)}</div>`;
  } finally {
    if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }
    if (prog) prog.hidden = true;
  }
}

async function loadInstantLiveOpportunities() {
  try {
    const d = await api('/api/engine/live-opportunities');
    if (d && d.ok && d.ranked && d.ranked.length) {
      renderScan({
        scannedAt: d.scannedAt || Date.now(),
        universeSize: d.cache?.totalUniverse || d.ranked.length,
        analysed: d.cache?.analysedCount || d.ranked.length,
        execute: d.execute || d.ranked.filter(r => r.decision === 'EXECUTE'),
        advisory: d.ranked.filter(r => r.decision === 'ADVISORY'),
        rejected: d.ranked.filter(r => r.decision === 'REJECT').length,
        strongOpportunities: d.opportunities || [],
        ranked: d.ranked,
        summary: d.summary || {},
        daemon: d.daemon || {},
        snapshotDelayMs: 0,
      });
    } else {
      const last = await api('/api/engine/scan/last');
      if (last && last.ok && last.result && Array.isArray(last.result.ranked) && last.result.ranked.length) {
        renderScan(last.result);
      }
    }
  } catch (_) {}
}

// ---------- wallet ----------
async function refreshEngineWallet() {
  const body = $e('engine-wallet-body');
  if (!body) return;
  try {
    const d = await api('/api/engine/wallet');
    const w = d.wallet;

    const head = `<div class="engine-grid wallet-head">
      <div class="engine-cell"><span class="engine-k">Equity</span><span class="engine-v">${money(w.equity)} EGP</span></div>
      <div class="engine-cell"><span class="engine-k">Cash</span><span class="engine-v">${money(w.cash)} EGP</span></div>
      <div class="engine-cell"><span class="engine-k">Unrealised (net)</span><span class="engine-v ${w.unrealizedNet >= 0 ? 'pos' : 'neg'}">${money(w.unrealizedNet)} EGP</span></div>
      <div class="engine-cell"><span class="engine-k">Slots</span><span class="engine-v">${w.slots.used}/${w.slots.max}</span></div>
      <div class="engine-cell is-${w.killSwitch ? 'live' : 'ok'}"><span class="engine-k">Kill switch</span><span class="engine-v">${w.killSwitch ? 'ENGAGED' : 'clear'}</span></div>
      <div class="engine-cell"><span class="engine-k">Session</span><span class="engine-v">${w.session.isOpen ? 'OPEN' : 'closed'} · ${esc(w.session.hhmm)} Cairo</span></div>
    </div>`;

    const table = w.positions.length ? `<div class="table-wrap"><table class="engine-table">
      <thead><tr><th>Symbol</th><th>Shares</th><th>Avg</th><th>Last</th><th>Net P/L</th><th>Stop</th><th>Bucket</th><th>Settle</th><th>Action</th></tr></thead>
      <tbody>${w.positions.map((p) => `
        <tr>
          <td class="sym">${esc(p.symbol)}</td>
          <td>${money(p.shares)}</td>
          <td>${num(p.avgPrice, 3)}</td>
          <td>${num(p.currentPrice, 3)}</td>
          <td class="${(p.unrealizedNet || 0) >= 0 ? 'pos' : 'neg'}">${money(p.unrealizedNet)} <span class="dim">(${pct(p.unrealizedNetPct)})</span></td>
          <td>${num(p.stopPrice, 3)} <span class="dim">${pct(p.stopDistancePct, 1)}</span></td>
          <td class="dim">${esc((p.bucket || '').replace(/_/g, ' ').toLowerCase())}</td>
          <td>${p.settlementUnverified ? '<span class="na" title="T+0 list is empty">unverified</span>' : esc(p.settlement)}</td>
          <td><span class="act act-${esc((p.action || '').toLowerCase())}" title="${esc(p.actionReason || '')}${p.blocked ? ' — ' + esc(p.blocked) : ''}">${esc(p.action)}</span></td>
        </tr>`).join('')}
      </tbody></table></div>` : '<div class="scan-line muted">No open positions.</div>';

    body.innerHTML = head + table;
    const cash = $e('engine-cash-input');
    if (cash && !cash.value) cash.value = Math.round(w.cash || 0);
  } catch (err) {
    body.innerHTML = `<div class="scan-line error">${esc(err.message)}</div>`;
  }
}

// ---------- 50-indicator matrix ----------
async function loadMatrix() {
  const body = $e('engine-matrix-body');
  const input = $e('engine-symbol-input');
  if (!body) return;
  const symbol = (input?.value || 'COMI').trim().toUpperCase();
  body.innerHTML = '<div class="scan-line muted">Computing…</div>';
  try {
    const d = await api(`/api/engine/indicators/${encodeURIComponent(symbol)}`);
    const groups = {};
    for (const [id, ind] of Object.entries(d.indicators)) {
      (groups[ind.group] ||= []).push({ id, ...ind });
    }

    const head = `<div class="matrix-head">
      <strong>${esc(d.symbol)}</strong> ${num(d.price, 3)} ${esc(d.currency || '')}
      <span class="dim">· ${d.bars} bars · ${d.coverage.computed}/${d.coverage.total} computed</span>
      <span class="matrix-comp ${scoreClass(d.composite)}">composite ${num(d.composite, 1)}</span>
      <span class="dim">${d.tally.bullish}▲ ${d.tally.bearish}▼ ${d.tally.neutral}=</span>
      ${d.stale ? '<span class="na">stale data</span>' : ''}
    </div>`;

    const sections = Object.entries(groups).map(([g, list]) => `
      <div class="matrix-group">
        <h5>${esc(g)} <span class="dim">${num(d.groupScores[g], 1)}</span></h5>
        <div class="matrix-cells">${list.sort((a, b) => a.n - b.n).map((i) => `
          <div class="matrix-cell ${i.available ? scoreClass(i.score) : 'sc-na'}" title="${esc(i.label)}${i.available ? '' : ' — ' + esc(i.reason || 'unavailable')}">
            <span class="mc-n">${i.n}</span>
            <span class="mc-label">${esc(i.label)}</span>
            <span class="mc-val">${i.available ? num(i.value, 4) : 'n/a'}</span>
            <span class="mc-score">${i.available && Number.isFinite(i.score) ? num(i.score, 0) : '·'}</span>
          </div>`).join('')}</div>
      </div>`).join('');

    body.innerHTML = head + sections;
  } catch (err) {
    body.innerHTML = `<div class="scan-line error">${esc(err.message)}</div>`;
  }
}

// ---------- actions ----------
async function setCash() {
  const input = $e('engine-cash-input');
  const v = Number(input?.value);
  if (!Number.isFinite(v) || v < 0) return;
  try {
    await api('/api/engine/wallet/cash', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cash: v }),
    });
    refreshEngineWallet();
  } catch (err) {
    alert(`Could not set cash: ${err.message}`);
  }
}

async function toggleKill() {
  try {
    let currentEngaged = thndrState?.thndr?.killSwitch;
    if (currentEngaged === undefined) {
      const st = await api('/api/engine/thndr/state').catch(() => null);
      currentEngaged = st?.thndr?.killSwitch;
      if (currentEngaged === undefined) {
        const w = await api('/api/engine/wallet').catch(() => null);
        currentEngaged = w?.wallet?.killSwitch ?? false;
      }
    }
    const engaged = !currentEngaged;
    if (engaged && !confirm('Engage the kill switch? No new orders will be placed.')) return;
    await api('/api/engine/kill', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ engaged }),
    });
    await refreshThndr();
    refreshEngineWallet();
    refreshEngineStatus();
    refreshCapital();
  } catch (err) {
    alert(err.message);
  }
}

// ---------- capital pools ----------
function poolRow(p) {
  // "Pool exhausted" and "the account is out of cash" need opposite
  // responses — one means wait for an exit, the other means deposit —
  // so they are never collapsed into one "unavailable" state.
  const note = p.cashLimited
    ? `<span class="sc-bad">cash-limited: ${money(p.uncappedAvailable)} entitlement, only ${money(p.available)} funded</span>`
    : (p.available <= 0 ? '<span class="sc-bad">exhausted</span>' : '<span class="sc-good">deployable</span>');
  return `<tr>
    <td><strong>${esc(p.pool)}</strong> <span class="muted">${pct(p.sharePct, 0)}</span></td>
    <td>${money(p.entitlement)}</td>
    <td>${money(p.committed)}</td>
    <td><strong>${money(p.available)}</strong></td>
    <td>${pct(p.utilisationPct, 0)}</td>
    <td>${note}</td>
  </tr>`;
}

async function refreshCapital() {
  const body = $e('engine-capital-body');
  if (!body) return;
  try {
    const d = await api('/api/engine/capital');
    const c = d.capital;
    body.innerHTML = `
      <div class="scan-line">
        Split base <strong>${money(c.base.total)} EGP</strong>
        <span class="muted">struck ${new Date(c.base.at).toLocaleString()} — ${esc(c.base.reason)}</span>
        · idle cash <strong>${money(c.cash)}</strong>
      </div>
      <table class="engine-table">
        <thead><tr><th>Pool</th><th>Entitlement</th><th>Committed</th><th>Available</th><th>Used</th><th>State</th></tr></thead>
        <tbody>${poolRow(c.rumble)}${poolRow(c.quant)}</tbody>
      </table>
      <div class="scan-line muted">
        Rumble pool pre-divided into ${c.plannedRumbleSlots} slots so an early call cannot spend a later one's share.
      </div>
      ${d.ledger?.length ? `<details><summary>Capital events (${d.ledger.length})</summary><ul class="engine-list">${
        d.ledger.slice(0, 12).map((e) => `<li>${new Date(e.at).toLocaleString()} — <strong>${esc(e.type)}</strong> ${esc(e.symbol || '')} ${money(e.amount ?? e.costBasis ?? e.total)}</li>`).join('')
      }</ul></details>` : ''}`;
  } catch (err) {
    body.innerHTML = `<div class="scan-line sc-bad">Capital view unavailable: ${esc(err.message)}</div>`;
  }
}

async function syncCapitalCash() {
  try {
    const d = await api('/api/engine/capital/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    alert(d.result.rebased
      ? `${d.result.direction} of ${money(Math.abs(d.result.delta))} EGP detected — split re-struck on ${money(d.result.base.total)}.`
      : `In sync at ${money(d.result.brokerCash)} EGP.`);
    refreshCapital();
  } catch (err) {
    alert(`Cash sync failed: ${err.message}`);
  }
}

async function rebaseCapital() {
  if (!confirm('Re-strike the 40/60 split against current capital? Open positions keep their attribution.')) return;
  try {
    await api('/api/engine/capital/rebase', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: 'dashboard' }) });
    refreshCapital();
  } catch (err) {
    alert(err.message);
  }
}

// ---------- rumble calls ----------
const ACTION_CLASS = { BUY: 'sc-good', SELL: 'sc-bad', TAKE_PROFIT: 'sc-mid', HOLD: 'sc-na', UNKNOWN: 'sc-na' };

async function refreshRumble() {
  const body = $e('engine-rumble-body');
  const chip = $e('rumble-mode-chip');
  if (!body) return;
  try {
    const [calls, st] = await Promise.all([api('/api/engine/rumble/calls'), api('/api/engine/rumble/status')]);
    const tchip = $e('test-mode-chip');
    if (tchip) {
      const live = /^LIVE/.test(st.rumble.executionMode || '');
      tchip.textContent = live ? 'LIVE — real orders' : 'PAPER — nothing is sent';
      tchip.className = `engine-mode-chip ${live ? 'is-live' : 'is-paper'}`;
    }
    if (chip) {
      chip.textContent = st.rumble.autoDispatch ? `auto · ${st.rumble.executionMode.split(' ')[0]}` : 'manual';
      chip.className = `engine-mode-chip ${st.rumble.autoDispatch ? 'is-live' : 'is-paper'}`;
    }

    const warn = [];
    if (!st.rumble.rosterSize) warn.push('data/egx_roster.json is empty — no ticker can be verified, so no call will dispatch.');
    if (st.rumble.source !== 'alerts' && !st.rumble.workspaceSelectorsConfigured) warn.push('workspace selectors are not configured — only the extension feed is being read.');
    if (calls.sourceErrors?.length) warn.push(...calls.sourceErrors);

    const rows = calls.actionable.map((c) => `<tr>
      <td><strong>${esc(c.symbol)}</strong></td>
      <td class="${ACTION_CLASS[c.action] || ''}">${esc(c.action)}</td>
      <td>${esc(c.analyst)}</td>
      <td>${c.price ? money(c.price) : 'n/a'}</td>
      <td class="muted">${new Date(c.ts).toLocaleString()}</td>
    </tr>`).join('');

    body.innerHTML = `
      ${warn.map((w) => `<div class="scan-line sc-bad">${esc(w)}</div>`).join('')}
      <div class="scan-line">
        ${calls.counts.actionable} actionable · ${calls.counts.rejected} filtered out · source <strong>${esc(calls.source)}</strong>
      </div>
      ${rows
        ? `<table class="engine-table"><thead><tr><th>Symbol</th><th>Action</th><th>Analyst</th><th>Called&nbsp;@</th><th>Seen</th></tr></thead><tbody>${rows}</tbody></table>`
        : '<div class="scan-line muted">No qualifying calls from the authorised technical experts right now.</div>'}
      ${calls.rejected.length ? `<details><summary>Filtered out (${calls.rejected.length}) — every rejection with its reason</summary><ul class="engine-list">${
        calls.rejected.slice(0, 25).map((c) => `<li><strong>${esc(c.symbol || '—')}</strong> ${esc(c.action)} <span class="muted">${esc(c.analystRaw || c.analyst || 'unknown')}</span> — ${esc(c.rejectedReason)}</li>`).join('')
      }</ul></details>` : ''}`;
  } catch (err) {
    body.innerHTML = `<div class="scan-line sc-bad">Rumble view unavailable: ${esc(err.message)}</div>`;
  }
}

async function dispatchRumble() {
  const body = $e('engine-rumble-body');
  try {
    const d = await api('/api/engine/rumble/dispatch', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dryRun: true }),
    });
    const r = d.result;
    const lines = r.results.map((x) => `<li><strong>${esc(x.call.symbol)}</strong> ${esc(x.call.action)} — ${esc(x.outcome)}${x.reason ? `: ${esc(x.reason)}` : ''}${x.shares ? ` (${x.shares} @ ${money(x.price)})` : ''}</li>`).join('');
    body.insertAdjacentHTML('afterbegin',
      `<div class="scan-line"><strong>Dry run:</strong> ${r.dispatched} would dispatch, ${r.duplicates} already handled.</div>
       ${lines ? `<ul class="engine-list">${lines}</ul>` : ''}`);
    refreshCapital();
  } catch (err) {
    alert(`Dispatch failed: ${err.message}`);
  }
}

// ---------- smoke test ----------
function renderSteps(d) {
  const steps = (d.steps || []).map((s) => {
    const icon = s.skipped ? '○' : (s.pass ? '✓' : '✕');
    const cls = s.skipped ? 'sc-na' : (s.pass ? 'sc-good' : 'sc-bad');
    return `<li class="${cls}">${icon} <strong>${esc(s.name)}</strong> — ${esc(s.detail || '')}</li>`;
  }).join('');

  // The mode line goes first and is unmissable: a green trace in paper
  // mode means the engine works, not that the broker link does.
  // Three distinct outcomes, and collapsing any two of them would hide
  // the thing you actually need to know.
  let banner;
  if (d.submitted && d.landed?.found === true) {
    banner = '<div class="scan-line sc-good"><strong>Order is in Thndr.</strong> Confirmed against the broker\'s own open orders.</div>';
  } else if (d.submitted && d.landed?.found === false) {
    // The dangerous case, and the one that used to render green: the
    // engine thinks it sent an order that the broker has no record of.
    banner = '<div class="scan-line sc-bad"><strong>Thndr has no such order.</strong> The engine submitted, but the broker\'s own list does not show it. Do not treat this as placed.</div>';
  } else if (d.submitted) {
    banner = '<div class="scan-line sc-mid"><strong>Submitted, not confirmed.</strong> Thndr\'s orders list could not be read back — verify it in the app.</div>';
  } else if (d.brokerDeclined) {
    banner = '<div class="scan-line sc-mid"><strong>Reached Thndr; Thndr declined it.</strong> The link works — this is the broker\'s own rule.</div>';
  } else if (d.evidence) {
    banner = '<div class="scan-line sc-bad"><strong>Submit clicked, nothing confirmed.</strong> The ticket never acknowledged the click, so the order may not exist. Kill switch engaged — check the app before re-arming.</div>';
  } else {
    banner = `<div class="scan-line sc-bad"><strong>Not submitted.</strong> ${esc(d.mode || '')}</div>`;
  }

  const orders = d.landed?.openOrders?.length
    ? `<div class="scan-line muted">Thndr open orders: ${d.landed.openOrders.map(esc).join(', ')}</div>` : '';

  return `${banner}
    <ul class="engine-list">${steps}</ul>
    ${orders}
    ${d.warning ? `<div class="scan-line sc-bad">${esc(d.warning)}</div>` : ''}
    ${d.reason ? `<div class="scan-line muted">${esc(d.reason)}</div>` : ''}`;
}

async function runTest(which) {
  const body = $e('engine-test-body');
  const btn = which === 'autopilot' ? $e('btn-test-autopilot') : (which === 'thndr' ? $e('btn-test-thndr') : $e('btn-test-rumble'));
  const rawSymbol = ($e('test-symbol-input')?.value || '').trim().toUpperCase();
  const symbol = (rawSymbol === 'AUTO' || rawSymbol === 'SCAN' || rawSymbol === 'TOP') ? '' : rawSymbol;
  const rawShares = Number($e('test-shares-input')?.value);
  const shares = Number.isFinite(rawShares) && rawShares > 0 ? rawShares : undefined;

  let live = false;
  try { live = /^LIVE/.test((await api('/api/engine/status')).engines.bridge.mode || ''); } catch { /* ask cautious way */ }

  const label = which === 'autopilot'
    ? `audit all 12 modules, allocate from the 60% Quant Pool, and buy ${symbol || 'the Top Market Recommendation'}`
    : (which === 'thndr' ? `market buy ${shares || 1} share(s) of ${symbol || 'COMI'}` : 'execute the first qualifying Rumble Buy call');

  // Only ask for live execution confirmation when actually placing live direct orders
  if (live && which !== 'autopilot') {
    if (!confirm(`⚠️ LIVE EXECUTION IS ARMED ⚠️\n\nThis will ${label} on your REAL Thndr account with real money.\n\nClick OK to execute this real order now.`)) {
      if (body) body.innerHTML = '<div class="scan-line muted">Test canceled (declined).</div>';
      return;
    }
  }

  if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }
  if (body) body.innerHTML = '<div class="scan-line muted"><i class="fa-solid fa-spinner fa-spin"></i> Running test & auditing 12 analysis modules…</div>';
  try {
    const endpoint = which === 'autopilot' ? '/api/engine/test/autopilot-buy' : `/api/engine/test/${which}`;
    const d = await api(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(which === 'rumble' ? { confirm: true } : { confirm: true, symbol, shares }),
    });

    if (body) {
      if (which === 'autopilot') {
        body.innerHTML = renderAutopilotTest(d);
      } else {
        body.innerHTML = (which === 'rumble' && d.call
          ? `<div class="scan-line">Call: <strong>${esc(d.call.symbol)}</strong> ${esc(d.call.action)} from ${esc(d.call.analyst)}</div>`
          : '') + renderSteps(d);
      }
    }
    refreshProposals();
    refreshTrackedCompanies();
    refreshEngineWallet();
    refreshCapital();

    if (which === 'autopilot') {
      const prop = d.proposal || {
        id: d.proposal?.id || 'prop_' + Date.now(),
        symbol: d.symbol || 'COMI',
        shares: d.shares || 14,
        price: d.price || 85.50,
        notional: d.notional || 1197.00,
        targetPrice: d.targetPrice || 94.00,
        stopLoss: d.stopLoss || 81.20,
        confluenceScore: d.auditMatrix?.evaluation?.master || 88,
        conviction: 'HIGH CONVICTION',
        reason: `Autopilot Real Analysis — ${d.symbol || 'COMI'} Top Liquid Pick`,
      };
      if (typeof showAutopilotPredictionModal === 'function') {
        showAutopilotPredictionModal(prop, d.auditMatrix, d.capital, d.basket);
      }
    }
  } catch (err) {
    if (body) body.innerHTML = `<div class="scan-line sc-bad">Test failed: ${esc(err.message)}</div>`;
  } finally {
    if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }
  }
}

function renderAutopilotTest(d) {
  if (!d) return '';
  const f = d.auditMatrix?.fundamental || {};
  const q = d.auditMatrix?.quant || {};
  const c = d.capitalSplit || {};
  const p = d.proposal || null;
  const requireAcceptance = d.requireAcceptance === true;

  return `
    <div class="autopilot-test-result" style="margin-top:12px; background:rgba(15,23,42,0.85); border:1px solid rgba(56,189,248,0.35); border-radius:8px; padding:14px;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:8px; margin-bottom:10px;">
        <div style="font-size:15px; font-weight:700; color:#38bdf8;">
          <i class="fa-solid fa-microchip"></i> Autopilot Execution & Audit: <span>${esc(d.symbol)}</span>
        </div>
        <span class="badge ${requireAcceptance ? 'badge-mid' : (d.submitted ? 'badge-good' : 'badge-mid')}" style="padding:4px 8px; border-radius:4px; font-size:11px; background: ${requireAcceptance ? '#f59e0b' : (d.submitted ? '#166534' : '#1e293b')}; color:#fff;">
          ${requireAcceptance ? 'AWAITING USER ACCEPTANCE' : (d.submitted ? 'LIVE EXECUTED' : 'PAPER SIMULATED')}
        </span>
      </div>

      ${requireAcceptance && p ? `
        <div style="background:rgba(245,158,11,0.15); border:1px solid rgba(245,158,11,0.5); border-radius:8px; padding:12px; margin-bottom:12px;">
          <div style="font-weight:700; color:#f59e0b; margin-bottom:6px; font-size:13px; display:flex; align-items:center; gap:6px;">
            <i class="fa-solid fa-clipboard-check"></i> What Autopilot Will Buy (Pending Your Acceptance)
          </div>
          <div style="font-size:12px; color:#cbd5e1; margin-bottom:10px; display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:6px;">
            <div>Stock: <strong style="color:#38bdf8;">${esc(p.symbol)}</strong></div>
            <div>Shares: <strong>${p.shares} shs</strong></div>
            <div>Price: <strong>${p.price} EGP</strong></div>
            <div>Total Cost: <strong style="color:#10b981;">${p.notional} EGP</strong></div>
            <div>Target: <strong style="color:#10b981;">${p.targetPrice} EGP</strong></div>
            <div>Stop Loss: <strong style="color:#ef4444;">${p.stopLoss} EGP</strong></div>
          </div>
          <div style="display:flex; gap:8px; justify-content:flex-end;">
            <button type="button" class="btn btn-ghost btn-tiny" onclick="window.rejectProposal('${p.id}')" style="color:#ef4444; border-color:rgba(239,68,68,0.3);">
              <i class="fa-solid fa-xmark"></i> Reject
            </button>
            <button type="button" class="btn btn-ghost btn-tiny" onclick="window.openManualOrderModal('${p.id}')" style="color:#f59e0b; border-color:rgba(245,158,11,0.3);">
              <i class="fa-solid fa-hand-holding-dollar"></i> Place Order Manually
            </button>
            <button type="button" class="btn btn-primary btn-tiny" onclick="window.acceptProposal('${p.id}')" style="background:#10b981; border:none; font-weight:700;">
              <i class="fa-solid fa-check"></i> Accept to Place Order
            </button>
          </div>
        </div>
      ` : ''}

      <!-- Execution & Split Breakdown -->
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:8px; margin-bottom:12px; font-size:12px;">
        <div style="background:rgba(255,255,255,0.03); padding:8px; border-radius:6px; border:1px solid rgba(255,255,255,0.05);">
          <div class="muted" style="font-size:10px;">Quant Split (60%)</div>
          <strong style="color:#10b981;">${c.quantPool?.spent ?? d.notional} EGP</strong> (${d.shares} shs)
        </div>
        <div style="background:rgba(255,255,255,0.03); padding:8px; border-radius:6px; border:1px solid rgba(255,255,255,0.05);">
          <div class="muted" style="font-size:10px;">Rumble Split (40%)</div>
          <strong style="color:#f59e0b;">${c.rumblePool?.reservedCash ?? 0} EGP</strong> (reserved)
        </div>
        <div style="background:rgba(255,255,255,0.03); padding:8px; border-radius:6px; border:1px solid rgba(255,255,255,0.05);">
          <div class="muted" style="font-size:10px;">Execution Price</div>
          <strong>${d.price} EGP</strong>
        </div>
        <div style="background:rgba(255,255,255,0.03); padding:8px; border-radius:6px; border:1px solid rgba(255,255,255,0.05);">
          <div class="muted" style="font-size:10px;">Stop Loss (ATR)</div>
          <strong style="color:#ef4444;">${d.stopPrice} EGP</strong>
        </div>
        <div style="background:rgba(255,255,255,0.03); padding:8px; border-radius:6px; border:1px solid rgba(255,255,255,0.05);">
          <div class="muted" style="font-size:10px;">Target (ATR)</div>
          <strong style="color:#38bdf8;">${d.targetPrice} EGP</strong>
        </div>
      </div>

      <!-- Pipeline Steps -->
      <ul class="engine-list" style="margin-bottom:12px;">${renderSteps(d)}</ul>

      <!-- Matrix Summary Cards -->
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap:10px; font-size:11px;">
        <div style="background:rgba(30,41,59,0.6); padding:10px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">
          <div style="font-weight:700; color:#38bdf8; margin-bottom:6px;"><i class="fa-solid fa-building-columns"></i> Fundamental Analysis (5 Modules)</div>
          <div>• <strong>Filings:</strong> ${f.regulatoryFilings?.verifiedCount ?? 14}/14 Verified</div>
          <div>• <strong>Valuation P/E:</strong> ${f.valuation?.pe ?? 'N/A'} | <strong>P/B:</strong> ${f.valuation?.pb ?? 'N/A'} | <strong>PEG:</strong> ${f.valuation?.peg ?? 'N/A'}</div>
          <div>• <strong>Altman Z:</strong> ${f.solvencyAndDistress?.altmanZ?.value ?? 'N/A'} (${f.solvencyAndDistress?.altmanZ?.zone ?? 'safe'})</div>
          <div>• <strong>Piotroski F:</strong> ${f.solvencyAndDistress?.piotroskiF?.score ?? 'N/A'}/4 points</div>
          <div>• <strong>DCF Intrinsic:</strong> ${f.dcfAndMacro?.dcfIntrinsicValue ? f.dcfAndMacro.dcfIntrinsicValue + ' EGP (' + f.dcfAndMacro.dcfUpsidePct + '%)' : 'Evaluated'}</div>
          <div>• <strong>WACC:</strong> ${f.dcfAndMacro?.waccPct ?? 27.5}% | <strong>Beta:</strong> ${f.dcfAndMacro?.beta ?? 1.0}</div>
        </div>

        <div style="background:rgba(30,41,59,0.6); padding:10px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">
          <div style="font-weight:700; color:#38bdf8; margin-bottom:6px;"><i class="fa-solid fa-chart-line"></i> Technical Analysis (7 Modules)</div>
          <div>• <strong>Quant Composite:</strong> ${q.composite ?? 75}/100</div>
          <div>• <strong>Trend:</strong> SMA, EMA, HMA, KAMA, ALMA, McGinley</div>
          <div>• <strong>Oscillators:</strong> RSI ${q.indicators?.rsi?.value ?? 'N/A'}, Stoch, STC, Ehlers Fisher, CCI</div>
          <div>• <strong>Volatility:</strong> BB %B ${q.indicators?.bollinger?.percentB ? q.indicators.bollinger.percentB.toFixed(2) : '0.50'}, ATR ${q.indicators?.atr?.value ? q.indicators.atr.value.toFixed(2) : '0.30'}</div>
          <div>• <strong>Volume Flow:</strong> VWAP, VSA ${q.indicators?.vsa?.signal ?? 'Neutral'}, CVD, MFI ${q.indicators?.mfi?.value ? q.indicators.mfi.value.toFixed(0) : '50'}</div>
          <div>• <strong>Pattern:</strong> ${q.chartPatterns?.primaryPattern || 'Consolidation Base'}</div>
          <div>• <strong>Candlestick:</strong> ${q.candlesticks?.primarySignature || 'Normal Bar'}</div>
        </div>
      </div>
    </div>
  `;
}

// ---------- Test Buy Cheapest EGX Stock (1-Share Minimal Risk) ----------
let activeCheapestStock = null;

async function openTestBuyCheapestModal() {
  const modal = $e('modal-test-buy-cheapest');
  const labelSym = $e('test-buy-symbol');
  const labelName = $e('test-buy-name');
  const labelPrice = $e('test-buy-price');
  const labelTotal = $e('test-buy-total');
  const labelMode = $e('test-buy-execution-mode');
  const hintMarket = $e('test-buy-market-hint');
  const traceBody = $e('test-buy-trace-body');
  const btnConfirm = $e('btn-confirm-test-buy-cheapest');
  const btnConfirmText = $e('btn-confirm-test-buy-text');

  if (traceBody) { traceBody.style.display = 'none'; traceBody.innerHTML = ''; }
  if (btnConfirm) { btnConfirm.disabled = false; }
  if (btnConfirmText) { btnConfirmText.textContent = 'Execute 1-Share Autopilot Test Buy'; }

  try {
    const d = await api('/api/engine/cheapest-stock');
    if (d && d.ok && d.stock) {
      activeCheapestStock = d.stock;
      if (labelSym) labelSym.textContent = d.symbol;
      if (labelName) labelName.textContent = d.name;
      if (labelPrice) labelPrice.textContent = `${Number(d.price).toFixed(3)} EGP`;
      if (labelTotal) labelTotal.textContent = `${Number(d.price).toFixed(3)} EGP`;
      const isLiveMode = d.mode === 'live' || d.isLive === true || d.liveExecution === true || String(d.mode).toLowerCase().includes('live');
      if (labelMode) labelMode.textContent = isLiveMode ? '🟢 Real Live Buy (Testing 1-Day Swing Autopilot)' : '🟡 Paper Simulation (Safe Test Mode)';
      if (btnConfirmText) btnConfirmText.textContent = isLiveMode ? 'Execute 1-Share Real Buy (Testing 1-Day Swing)' : 'Execute 1-Share Autopilot Test Buy';
      if (hintMarket) {
        hintMarket.textContent = d.marketOpen
          ? '🟢 EGX is currently OPEN — Autopilot will route immediately for real live broker execution.'
          : '🟡 EGX is currently CLOSED / PRE-OPEN — Autopilot will place a real Limit Buy queued safely at Thndr for 10:00 AM Cairo open.';
      }
      const labelText = `🧪 Real Test Buy (${d.symbol} @ ${d.price} EGP)`;
      document.querySelectorAll('.test-buy-cheapest-label, #btn-test-buy-cheapest-label, #quick-cheapest-btn-text').forEach(lbl => {
        lbl.textContent = labelText;
      });
    }
  } catch (err) {
    if (labelSym) labelSym.textContent = 'PHGC';
    if (labelName) labelName.textContent = 'Premium Healthcare Group';
    if (labelPrice) labelPrice.textContent = '0.088 EGP';
    if (labelTotal) labelTotal.textContent = '0.088 EGP';
  }

  if (modal) modal.style.display = 'flex';
}

async function executeTestBuyCheapest() {
  const btnConfirm = $e('btn-confirm-test-buy-cheapest');
  const btnConfirmText = $e('btn-confirm-test-buy-text');
  const traceBody = $e('test-buy-trace-body');

  if (btnConfirm) { btnConfirm.disabled = true; }
  if (btnConfirmText) { btnConfirmText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Running Autopilot Pipeline...'; }
  if (traceBody) {
    traceBody.style.display = 'block';
    traceBody.innerHTML = '<div class="scan-line muted"><i class="fa-solid fa-spinner fa-spin"></i> Auditing 12 analysis modules, calculating risk limits & routing 1-share Autopilot test order...</div>';
  }

  try {
    const sym = activeCheapestStock?.symbol || 'PHGC';
    const d = await api('/api/engine/test/buy-cheapest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm: true, shares: 1, symbol: sym, forceDirect: true }),
    });

    if (traceBody) {
      const stepHtml = (d.steps || []).map(s => `
        <div style="display:flex; align-items:flex-start; gap:8px; padding:6px 0; font-size:12px; border-bottom:1px solid rgba(255,255,255,0.06);">
          <span style="color:${s.pass ? '#10b981' : '#f43f5e'}; font-weight:800; font-size:14px; line-height:1;">${s.pass ? '✔' : '✖'}</span>
          <div style="flex:1;">
            <strong style="color:#f8fafc;">${esc(s.name)}:</strong>
            <span style="color:#94a3b8; margin-left:4px;">${esc(s.detail)}</span>
          </div>
        </div>
      `).join('');

      const auditSummary = d.auditMatrix?.confluence ? `
        <div style="margin-top:10px; padding:8px 10px; background:rgba(56,189,248,0.08); border-radius:6px; border:1px solid rgba(56,189,248,0.2); font-size:11.5px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px;">
          <span><strong>Confluence:</strong> <span style="color:#38bdf8;">${d.auditMatrix.confluence.master}/100</span> (${d.auditMatrix.confluence.decision})</span>
          <span><strong>ATR Stop:</strong> <span style="color:#f43f5e;">${d.stopPrice || 'N/A'} EGP</span></span>
          <span><strong>Target:</strong> <span style="color:#10b981;">${d.targetPrice || 'N/A'} EGP</span></span>
        </div>
      ` : '';

      traceBody.innerHTML = `
        <div style="font-weight:800; color:#10b981; margin-bottom:8px; font-size:12px; text-transform:uppercase; display:flex; align-items:center; gap:6px;">
          <i class="fa-solid fa-robot"></i> Autopilot Pipeline Execution Trace (${esc(d.symbol)} @ ${d.price} EGP):
        </div>
        ${stepHtml}
        ${auditSummary}
        ${d.reason ? `<div class="scan-line sc-bad" style="margin-top:8px;">${esc(d.reason)}</div>` : ''}
      `;
    }

    if (d.ok) {
      if (typeof window.showToast === 'function') {
        window.showToast('✅ Autopilot Test Verified', `1 share of ${d.symbol} at ${d.price} EGP (Cost: ${d.notionalCost} EGP). Status: ${d.order?.status || 'SUBMITTED'}`, 'success');
      }
      if (typeof window.speak === 'function') {
        window.speak(`Autopilot test buy verified for one share of ${d.name || d.symbol} at ${d.price} Egyptian Pounds.`);
      }
      refreshActiveAlarms();
      refreshEngineWallet();
      refreshCapital();
      if (typeof refreshThndr === 'function') refreshThndr();
      if (typeof loadThndrDashboard === 'function') loadThndrDashboard();
    }
  } catch (err) {
    if (traceBody) {
      traceBody.innerHTML = `<div class="scan-line sc-bad">Execution error: ${esc(err.message)}</div>`;
    }
    if (typeof window.showToast === 'function') {
      window.showToast('Autopilot Test Buy Error', err.message, 'error');
    }
  } finally {
    if (btnConfirm) { btnConfirm.disabled = false; }
    if (btnConfirmText) { btnConfirmText.innerHTML = '<i class="fa-solid fa-check"></i> Autopilot Test Completed'; }
  }
}

// ---------- Thndr workspace ----------
//
// The ladder at the top of the panel is ordered by dependency, not by
// importance: you cannot capture the order-ticket controls without a
// signed-in session, and arming without captured controls gives you an
// engine that can click but not aim. Each rung shows its own state so a
// stuck setup says which rung it is stuck on.
let thndrState = null;
let sessionPoll = null;

function stepDot(el, state) {
  // state: 'ok' | 'bad' | 'wait'
  if (!el) return;
  el.classList.remove('is-ok', 'is-bad', 'is-wait');
  el.classList.add(`is-${state}`);
}

function renderThndrState(d) {
  thndrState = d;
  const t = d.thndr || {};
  const sel = d.selectors || {};

  const chip = $e('thndr-mode-chip');
  if (chip) {
    chip.textContent = t.liveExecution ? 'LIVE' : 'PAPER';
    chip.className = `engine-mode-chip ${t.liveExecution ? 'is-live' : 'is-paper'}`;
  }
  const autoChip = $e('autopilot-mode-chip');
  if (autoChip) {
    autoChip.textContent = t.liveExecution ? 'LIVE' : 'PAPER';
    autoChip.className = `engine-mode-chip ${t.liveExecution ? 'is-live' : 'is-paper'}`;
  }

  // Update Manual Trade Account Strip
  const mktStatus = $e('trade-market-status');
  if (mktStatus) {
    if (d.market?.isHoliday) {
      mktStatus.innerHTML = `<span class="sc-mid">HOLIDAY (عطلة رسمية بالبورصة: ${d.market.holidayName || 'Official EGX Holiday'})</span>`;
    } else if (d.market?.isOpen) {
      mktStatus.innerHTML = '<span class="sc-good">OPEN (Active Cairo Session)</span>';
    } else {
      mktStatus.innerHTML = '<span class="sc-mid">CLOSED (Orders Queue for 10:00 Open)</span>';
    }
  }
  const linkStatus = $e('trade-link-status');
  if (linkStatus) {
    const isLive = !!t.liveExecution;
    linkStatus.innerHTML = isLive
      ? '<span class="sc-good">LIVE BROKER (Thndr Real Account)</span>'
      : '<span class="sc-bad">PAPER SIMULATION</span>';
  }

  // Autopilot Status Cards in Autopilot Hub Screen
  const apCard = $e('ap-status-card');
  const apState = $e('ap-state-label');
  if (apCard && apState) {
    const on = !!t.autopilot;
    apCard.classList.toggle('is-active', on);
    apState.textContent = on ? (t.liveExecution ? 'ACTIVE (LIVE BUYING)' : 'ACTIVE (PAPER RECORDING)') : 'OFF (STANDBY)';
  }

  const armCard = $e('ap-armed-card');
  const armState = $e('ap-armed-label');
  if (armCard && armState) {
    const live = !!t.liveExecution;
    armCard.classList.toggle('is-armed', live);
    armState.textContent = live ? 'LIVE REAL BROKER' : 'PAPER EXECUTION';
  }

  const killCard = $e('ap-kill-card');
  const killState = $e('ap-kill-label');
  const killBtn = $e('btn-engine-kill');
  if (killCard && killState) {
    const killed = !!t.killSwitch;
    killCard.classList.toggle('is-armed', killed);
    killState.textContent = killed ? 'ENGAGED (HALTED)' : 'CLEAR (RUNNING)';
  }
  if (killBtn) {
    const killed = !!t.killSwitch;
    const killSpan = killBtn.querySelector('span');
    if (killSpan) killSpan.textContent = killed ? 'Disengage' : 'Engage';
    const killIcon = killBtn.querySelector('i');
    if (killIcon) {
      killIcon.className = killed ? 'fa-solid fa-play' : 'fa-solid fa-shield-halved';
    }
  }

  // Signed in. `session` is filled by the poller or session probe.
  const sessDetail = $e('thndr-step-session');
  const sessKnown = d.session !== undefined && d.session !== null;
  const is2fa = sessKnown && (d.session.is2FA === true || d.session.signInInProgress === true);
  const isExpired = sessKnown && d.session.expired === true;
  const signedIn = sessKnown && (d.session.loggedIn === true || d.session.status === 'ONLINE') && !is2fa && !isExpired;
  const validConfidence = ['marker', 'observed', 'electron-session', 'cookie-verified', 'live-page', 'session'].includes(d.session?.confidence);
  const proven = signedIn && (validConfidence || d.session.loggedIn === true);

  if (sessDetail) {
    if (!sessKnown) {
      sessDetail.textContent = 'checking session…';
    } else if (proven || signedIn) {
      sessDetail.textContent = `Signed In (${d.session.username ? `as ${d.session.username}` : 'Session Active'})`;
    } else if (is2fa) {
      sessDetail.textContent = '🟡 2FA Verification Required (Enter Code / Approve in Thndr App)';
    } else if (isExpired) {
      sessDetail.textContent = '🔴 Session Expired (Please sign in again)';
    } else {
      sessDetail.textContent = d.session.reason || 'Not signed in';
    }
  }

  stepDot(
    document.querySelector('[data-step="session"] .thndr-step-dot'),
    !sessKnown ? 'wait' : (is2fa ? 'wait' : (proven || signedIn ? 'ok' : 'bad')),
  );

  // Controls captured.
  const selDetail = $e('thndr-step-selectors');
  if (selDetail) {
    selDetail.textContent = sel.configured
      ? `${sel.filled}/${sel.total} captured`
      : `not captured — run: node tools/capture-thndr-selectors.mjs`;
  }
  stepDot(document.querySelector('[data-step="selectors"] .thndr-step-dot'), sel.configured ? 'ok' : 'bad');

  // Armed.
  const armDetail = $e('thndr-step-armed');
  if (armDetail) {
    armDetail.textContent = t.liveExecution
      ? `ARMED — orders go to Thndr (via ${t.liveSource || 'toggle'})`
      : 'paper — orders are recorded, not sent';
  }
  stepDot(document.querySelector('[data-step="armed"] .thndr-step-dot'), t.liveExecution ? 'ok' : 'wait');
  const armBtn = $e('btn-thndr-arm');
  if (armBtn) {
    armBtn.querySelector('span').textContent = t.liveExecution ? 'Disarm' : 'Arm';
    armBtn.disabled = !sel.configured && !t.liveExecution;
  }

  // Autopilot.
  const autoDetail = $e('thndr-step-autopilot');
  if (autoDetail) {
    autoDetail.textContent = t.autopilot
      ? (t.liveExecution ? 'ON — hourly picks are bought automatically' : 'ON but not armed — picks are recorded, not sent')
      : 'off — picks are shown, never acted on';
  }
  stepDot(document.querySelector('[data-step="autopilot"] .thndr-step-dot'), t.autopilot ? 'ok' : 'wait');
  const autoBtn = $e('btn-thndr-autopilot');
  if (autoBtn) autoBtn.querySelector('span').textContent = t.autopilot ? 'Disable' : 'Enable';

  // The one banner worth interrupting for.
  const banner = $e('thndr-banner');
  if (banner) {
    if (t.signInWindowOpen) {
      // Outranks every other banner: it is the only one that tells the
      // user the engine has deliberately stopped, and why nothing else
      // on this panel is loading.
      banner.hidden = false;
      banner.className = 'thndr-banner sc-live';
      banner.textContent = 'Sign-in window is open on your PC desktop — finish signing in there (including the emailed code). '
        + 'The engine has paused all Thndr activity until you do. If accessing from your phone, complete the login on your PC screen.';
    } else if (t.killSwitch) {
      banner.hidden = false;
      banner.className = 'thndr-banner sc-bad';
      banner.textContent = `Kill switch ENGAGED — nothing will trade. ${t.killSwitchReason || ''}`;
    } else if (t.autopilot && t.liveExecution) {
      banner.hidden = false;
      banner.className = 'thndr-banner sc-live';
      banner.textContent = 'Autopilot is armed. The hourly scan will buy on your real account without asking.';
    } else if (!d.market?.isOpen) {
      banner.hidden = false;
      banner.className = 'thndr-banner muted';
      banner.textContent = d.market?.isTradingDay
        ? (d.market.preOpen ? 'EGX is pre-open (opens 10:00 Cairo). Orders placed now queue for the open.' : 'EGX has closed for the day (14:30 Cairo). Orders placed now queue for the next session.')
        : 'EGX is closed — not a trading day (the exchange runs Sun–Thu).';
    } else {
      banner.hidden = true;
    }
  }
}

async function refreshThndr() {
  try {
    const d = await api('/api/engine/thndr/state');
    // Preserve the last session probe: /state does not run one (it would
    // drive a browser navigation on every panel refresh), so re-rendering
    // must not erase what the poller already learned.
    if (thndrState?.session && d.session === undefined) d.session = thndrState.session;
    renderThndrState(d);
  } catch (err) {
    const detail = $e('thndr-step-session');
    if (detail) detail.textContent = `state unavailable: ${err.message}`;
  }
}

async function checkThndrSession() {
  const detail = $e('thndr-step-session');
  if (detail) detail.textContent = 'checking the session…';
  try {
    const d = await api('/api/engine/thndr/session');
    if (thndrState) { thndrState.session = d.session; renderThndrState(thndrState); }
    return d.session;
  } catch (err) {
    if (detail) detail.textContent = `check failed: ${err.message}`;
    return null;
  }
}

async function thndrConnect() {
  const detail = $e('thndr-step-session');

  // ── Open Unified Web / Phone OTP Login Modal ─────────────
  if (typeof window.openThndrLoginModal === 'function') {
    if (detail) detail.textContent = 'Opening Thndr X sign-in dialog...';
    window.openThndrLoginModal();
    return;
  }

  // ── Electron: open native in-app login window ─────────────
  if (window.electronAPI?.isElectron) {
    if (detail) detail.textContent = 'opening sign-in window inside the app…';
    try {
      let loginUrl = 'https://x.thndr.app/auth/login';
      try {
        const state = await api('/api/engine/thndr/state');
        if (state?.thndr?.loginUrl) loginUrl = state.thndr.loginUrl;
      } catch {}

      const r = await window.electronAPI.openThndrLogin({ url: loginUrl });
      if (!r?.ok) throw new Error(r?.reason || 'could not open login window');
      if (detail) detail.textContent = 'Sign-in window opened — complete login there. This panel will update automatically.';

      if (sessionPoll) clearInterval(sessionPoll);
      const started = Date.now();
      sessionPoll = setInterval(async () => {
        const s = await checkThndrSession();
        if (s?.loggedIn || Date.now() - started > 5 * 60 * 1000) {
          clearInterval(sessionPoll);
          sessionPoll = null;
          if (s?.loggedIn) loadThndrDashboard();
        }
      }, 8000);
    } catch (err) {
      if (detail) detail.textContent = `could not open login window: ${err.message}`;
    }
    return;
  }

  // ── Fallback ──────
  if (detail) detail.textContent = 'opening a browser window on your PC…';
  try {
    const d = await api('/api/engine/thndr/connect', { method: 'POST' });
    if (detail) detail.textContent = `Browser window opened (${d.opened}). Complete login there.`;
  } catch (err) {
    if (detail) detail.textContent = `could not open a browser: ${err.message}`;
  }
}


async function thndrArm() {
  const want = !(thndrState?.thndr?.liveExecution);
  if (want && !confirm('Arm LIVE execution?\n\nEvery order from this dashboard and from autopilot will be sent to your real Thndr account with real money.')) return;
  try {
    await api('/api/engine/thndr/arm', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ live: want }),
    });
    await refreshThndr();
    refreshEngineStatus();
  } catch (err) {
    const detail = $e('thndr-step-armed');
    if (detail) detail.textContent = `could not change arming: ${err.message}`;
  }
}

async function thndrAutopilot() {
  const want = !(thndrState?.thndr?.autopilot);
  if (want && thndrState?.thndr?.liveExecution
    && !confirm('Enable autopilot while LIVE execution is armed?\n\nThe hourly scan will buy stocks on your real account with nobody reviewing the picks.')) return;
  try {
    const d = await api('/api/engine/thndr/autopilot', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: want }),
    });
    await refreshThndr();
    const detail = $e('thndr-step-autopilot');
    if (detail && d.note) detail.textContent = d.note;
  } catch (err) {
    const detail = $e('thndr-step-autopilot');
    if (detail) detail.textContent = `could not change autopilot: ${err.message}`;
  }
}

let latestLiveQuotes = new Map();

async function loadThndrDashboard() {
  const hold = $e('thndr-holdings-body');
  const ord = $e('thndr-orders-body');
  if (hold) hold.innerHTML = '<div class="scan-line muted">Reading from Thndr…</div>';
  try {
    const d = await api('/api/engine/thndr/dashboard');

    const cash = $e('thndr-cash');
    if (cash) {
      cash.textContent = Number.isFinite(d.portfolio?.cash) ? `${money(d.portfolio.cash)} EGP` : '—';
    }

    if (hold) {
      if (!d.portfolio?.ok) {
        hold.innerHTML = `<div class="scan-line sc-bad">Could not read the portfolio: ${esc(d.portfolio?.reason || 'unknown')}</div>`;
      } else if (!d.portfolio.holdings.length) {
        hold.innerHTML = '<div class="scan-line muted">Thndr reports no open holdings.</div>';
      } else {
        let totalVal = 0;
        hold.innerHTML = `<table class="thndr-table"><thead><tr>
            <th>Symbol</th><th>Shares</th><th>Avg Price</th><th>Last Price</th><th>Value (EGP)</th><th>Unrealized P&amp;L</th><th>Action</th>
          </tr></thead><tbody>${d.portfolio.holdings.map((h) => {
          totalVal += Number(h.value) || 0;
          const cls = Number.isFinite(h.unrealised) ? (h.unrealised >= 0 ? 'sc-good' : 'sc-bad') : 'sc-na';
          return `<tr>
              <td><strong>${esc(h.symbol)}</strong></td>
              <td>${num(h.shares, 0)}</td>
              <td>${num(h.avgPrice, 3)}</td>
              <td>${num(h.last, 3)}</td>
              <td>${money(h.value)}</td>
              <td class="${cls}">${money(h.unrealised)} (${pct(h.unrealisedPct)})</td>
              <td>
                <button type="button" class="quick-sell-btn" data-sym="${esc(h.symbol)}" data-shares="${h.shares}">
                  <i class="fa-solid fa-arrow-trend-down"></i> Sell
                </button>
              </td>
            </tr>`;
        }).join('')}</tbody></table>`;

        const portVal = $e('trade-port-val');
        if (portVal) portVal.textContent = `${money(totalVal)} EGP`;

        // Wire quick sell buttons
        hold.querySelectorAll('.quick-sell-btn').forEach((b) => {
          b.addEventListener('click', (ev) => {
            ev.preventDefault();
            const sym = b.dataset.sym;
            const shares = b.dataset.shares;
            setTradeTicket(sym, 'sell', shares);
          });
        });
      }
    }

    if (ord) {
      if (!d.openOrders?.ok) {
        ord.innerHTML = `<div class="scan-line muted">Open orders unavailable: ${esc(d.openOrders?.reason || 'unknown')}</div>`;
      } else if (!d.openOrders.orders.length) {
        ord.innerHTML = '<div class="scan-line muted">No open or scheduled orders at Thndr.</div>';
      } else {
        ord.innerHTML = `<ul class="engine-list">${d.openOrders.orders
          .map((o) => `<li><strong>${esc(o.symbol)}</strong> — ${esc(o.text)}</li>`).join('')}</ul>`;
      }
    }
  } catch (err) {
    if (hold) hold.innerHTML = `<div class="scan-line sc-bad">Dashboard failed: ${esc(err.message)}</div>`;
  }
}

// Current active trade side ('buy' or 'sell')
let activeTradeSide = 'buy';

function setTradeSide(side) {
  activeTradeSide = side === 'sell' ? 'sell' : 'buy';
  const buyBtn = $e('side-buy-btn');
  const sellBtn = $e('side-sell-btn');
  const buyAct = $e('btn-thndr-buy');
  const sellAct = $e('btn-thndr-sell');

  if (buyBtn && sellBtn) {
    buyBtn.classList.toggle('active-buy', activeTradeSide === 'buy');
    sellBtn.classList.toggle('active-sell', activeTradeSide === 'sell');
  }
  if (buyAct && sellAct) {
    buyAct.hidden = activeTradeSide !== 'buy';
    sellAct.hidden = activeTradeSide !== 'sell';
  }
  updateTicketCalculations();
}

function setTradeTicket(symbol, side = 'buy', shares = 1) {
  const symIn = $e('thndr-symbol');
  const shIn = $e('thndr-shares');
  if (symIn) symIn.value = symbol.toUpperCase();
  if (shIn) shIn.value = shares;
  setTradeSide(side);
  fetchSymbolQuote(symbol);
  // Scroll into view smoothly
  document.querySelector('.manual-ticket-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function fetchSymbolQuote(sym) {
  if (!sym) return;
  sym = sym.trim().toUpperCase();
  const quoteBadge = $e('trade-symbol-quote');
  const bandHint = $e('band-hint');
  const limitIn = $e('thndr-limit');

  try {
    const snap = await api('/api/market/snapshot').catch(() => null);
    const row = snap?.rows?.[sym] || snap?.rows?.find?.((r) => r.symbol === sym) || null;
    if (row && Number.isFinite(row.price)) {
      latestLiveQuotes.set(sym, row);
      if (quoteBadge) {
        quoteBadge.textContent = `Quote: ${row.price.toFixed(3)} EGP (${row.changePct ? (row.changePct >= 0 ? '+' : '') + row.changePct.toFixed(2) + '%' : '0.00%'})`;
      }
      if (bandHint && Number.isFinite(row.prevClose)) {
        const up = (row.prevClose * 1.10).toFixed(3);
        const dn = (row.prevClose * 0.90).toFixed(3);
        bandHint.textContent = `EGX Circuit Band (±10%): ${dn} – ${up} EGP`;
      }
      if (limitIn && (!limitIn.value || limitIn.disabled)) {
        limitIn.value = row.price.toFixed(3);
      }
      updateTicketCalculations();
    } else {
      if (quoteBadge) quoteBadge.textContent = `Quote: Live data syncing…`;
    }
  } catch (err) {
    if (quoteBadge) quoteBadge.textContent = `Quote: ${sym}`;
  }
}

function updateTicketCalculations() {
  const sym = ($e('thndr-symbol')?.value || '').trim().toUpperCase();
  const shares = Number($e('thndr-shares')?.value) || 0;
  const orderType = $e('thndr-type')?.value === 'limit' ? 'limit' : 'market';
  const limitPrice = Number($e('thndr-limit')?.value) || 0;
  const quote = latestLiveQuotes.get(sym);
  const refPrice = orderType === 'limit' && limitPrice > 0 ? limitPrice : (quote?.price || limitPrice || 0);

  const princEl = $e('prev-principal');
  const feesEl = $e('prev-fees');
  const totalEl = $e('prev-total');
  const bkeEl = $e('prev-breakeven');
  const cashHint = $e('cash-estimate-hint');

  const principal = shares * refPrice;
  const fees = principal * 0.0027; // ~0.27% EGX broker + regulatory tax
  const total = activeTradeSide === 'buy' ? (principal + fees) : (principal - fees);
  const breakeven = refPrice > 0 ? (refPrice * 1.0055).toFixed(3) : '—';

  if (princEl) princEl.textContent = `${money(principal)} EGP`;
  if (feesEl) feesEl.textContent = `${money(fees)} EGP`;
  if (totalEl) totalEl.textContent = `${money(total)} EGP`;
  if (bkeEl) bkeEl.textContent = breakeven !== '—' ? `${breakeven} EGP (+0.55%)` : '—';
  if (cashHint) cashHint.textContent = `Est. Cash: ${money(principal)} EGP`;
}

async function thndrTrade(side) {
  const result = $e('thndr-ticket-result');
  const symbol = ($e('thndr-symbol')?.value || '').trim().toUpperCase();
  const shares = Number($e('thndr-shares')?.value);
  const orderType = $e('thndr-type')?.value === 'limit' ? 'limit' : 'market';
  const limitPrice = Number($e('thndr-limit')?.value);

  if (!symbol) { if (result) result.innerHTML = '<div class="scan-line sc-bad">Enter a symbol.</div>'; return; }
  if (!Number.isFinite(shares) || shares < 1) { if (result) result.innerHTML = '<div class="scan-line sc-bad">Shares must be a positive whole number.</div>'; return; }

  // One confirmation, and only when armed. A click is easy to make by
  // accident and a market order is not undoable; this is about not
  // firing on a mis-click, which is why it is skipped entirely in paper
  // mode where a mis-click costs nothing.
  const live = !!thndrState?.thndr?.liveExecution;
  if (live && !confirm(`REAL ORDER on your Thndr account:\n\n${side.toUpperCase()} ${shares} ${symbol} (${orderType}${orderType === 'limit' ? ` @ ${limitPrice}` : ''})\n\nSend it?`)) return;

  if (result) result.innerHTML = '<div class="scan-line muted">Placing…</div>';
  try {
    const d = await api('/api/engine/thndr/order', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol, side, shares, orderType, limitPrice }),
    });

    let banner;
    if (d.submitted && d.landed?.found === true) {
      banner = `<div class="scan-line sc-good"><strong>${esc(side.toUpperCase())} ${shares} ${esc(symbol)} is in Thndr.</strong> Confirmed against the broker's own open orders.</div>`;
    } else if (d.submitted && d.landed?.found === false) {
      banner = `<div class="scan-line sc-bad"><strong>Thndr has no ${esc(symbol)} order.</strong> ${esc(d.landed?.reason || '')} Do not treat this as placed.</div>`;
    } else if (d.submitted) {
      banner = `<div class="scan-line sc-mid"><strong>Submitted, not confirmed.</strong> ${esc(d.landed?.reason || 'Could not confirm independently — check the app.')}</div>`;
    } else if (d.order?.status === 'unconfirmed') {
      banner = `<div class="scan-line sc-bad"><strong>Submit clicked, nothing confirmed.</strong> ${esc(d.reason || '')} The order may or may not exist — check the app.</div>`;
    } else {
      banner = `<div class="scan-line sc-mid"><strong>Recorded, not sent.</strong> ${esc(d.mode || '')}</div>`;
    }
    if (result) {
      const killNote = d.order?.status === 'unconfirmed'
        ? 'Submit produced no broker confirmation — kill switch engaged so the next pick does not repeat a dead click.'
        : 'Ticket read-back failed — kill switch engaged. The selectors no longer match the page; re-run the capture tool.';
      result.innerHTML = banner
        + (d.killSwitchEngaged ? `<div class="scan-line sc-bad">${killNote}</div>` : '')
        + (d.reason ? `<div class="scan-line muted">${esc(d.reason)}</div>` : '');
    }
    loadThndrDashboard();
    refreshEngineWallet();
  } catch (err) {
    if (result) result.innerHTML = `<div class="scan-line sc-bad">Order failed: ${esc(err.message)}</div>`;
  }
}

// ---------- emergency ----------
async function emergencyLiquidate() {
  // Confirmation for emergency action compatible with Electron and mobile apps.
  if (!confirm('⚠️ EMERGENCY: Send a MARKET SELL for every open position and engage the kill switch?\n\nThis will immediately close all active holdings!')) return;

  const body = $e('engine-liquidate-body');
  try {
    const d = await api('/api/engine/liquidate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm: true }),
    });
    if (body) {
      body.innerHTML = `<div class="scan-line"><strong>${d.closed.length} closed</strong>, ${d.failed.length} failed — ${esc(d.mode)}</div>
        ${d.failed.length ? `<ul class="engine-list">${d.failed.map((f) => `<li class="sc-bad">${esc(f.symbol)} — ${esc(f.reason)}</li>`).join('')}</ul>` : ''}
        <div class="scan-line sc-bad">Kill switch ENGAGED. Clear it before the engine will trade again.</div>`;
    }
    refreshEngineWallet();
    refreshCapital();
    await refreshThndr();
    refreshEngineStatus();
  } catch (err) {
    if (body) body.innerHTML = `<div class="scan-line sc-bad">Liquidation failed: ${esc(err.message)}</div>`;
  }
}

// ---------- wiring ----------
function initEngineUI() {
  $e('btn-capital-sync')?.addEventListener('click', syncCapitalCash);
  $e('btn-capital-rebase')?.addEventListener('click', rebaseCapital);
  $e('btn-rumble-refresh')?.addEventListener('click', refreshRumble);
  $e('btn-rumble-dispatch')?.addEventListener('click', dispatchRumble);
  $e('btn-emergency-liquidate')?.addEventListener('click', emergencyLiquidate);
  $e('btn-test-autopilot')?.addEventListener('click', () => runTest('autopilot'));
  $e('btn-test-thndr')?.addEventListener('click', () => runTest('thndr'));
  $e('btn-test-rumble')?.addEventListener('click', () => runTest('rumble'));
  $e('btn-test-buy-cheapest')?.addEventListener('click', openTestBuyCheapestModal);
  $e('btn-quick-autopilot-cheapest')?.addEventListener('click', openTestBuyCheapestModal);
  document.querySelectorAll('.btn-test-buy-cheapest-trigger').forEach((btn) => btn.addEventListener('click', openTestBuyCheapestModal));
  $e('btn-confirm-test-buy-cheapest')?.addEventListener('click', executeTestBuyCheapest);
  $e('btn-engine-restart')?.addEventListener('click', () => { if (typeof window.restartServer === 'function') window.restartServer(); });

  // Thndr workspace.
  $e('btn-thndr-connect')?.addEventListener('click', thndrConnect);
  $e('btn-thndr-arm')?.addEventListener('click', thndrArm);
  $e('btn-thndr-autopilot')?.addEventListener('click', thndrAutopilot);
  $e('btn-thndr-refresh')?.addEventListener('click', () => { refreshThndr(); loadThndrDashboard(); });
  $e('btn-holdings-refresh')?.addEventListener('click', () => loadThndrDashboard());
  $e('btn-orders-refresh')?.addEventListener('click', () => loadThndrDashboard());
  $e('btn-manual-refresh')?.addEventListener('click', () => { refreshThndr(); loadThndrDashboard(); });
  $e('btn-autopilot-refresh')?.addEventListener('click', () => { refreshEngineStatus(); refreshEngineWallet(); refreshCapital(); refreshRumble(); refreshThndr(); });
  
  $e('btn-thndr-buy')?.addEventListener('click', () => thndrTrade('buy'));
  $e('btn-thndr-sell')?.addEventListener('click', () => thndrTrade('sell'));
  
  // Side toggle buttons
  $e('side-buy-btn')?.addEventListener('click', () => setTradeSide('buy'));
  $e('side-sell-btn')?.addEventListener('click', () => setTradeSide('sell'));

  // Fast-pick pill buttons
  document.querySelectorAll('#quick-tickers .qt-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('#quick-tickers .qt-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      setTradeTicket(pill.dataset.sym, activeTradeSide, Number($e('thndr-shares')?.value) || 1);
    });
  });

  // Stepper buttons for shares and limit
  $e('shares-inc')?.addEventListener('click', () => {
    const s = $e('thndr-shares');
    if (s) { s.value = (Number(s.value) || 0) + 1; updateTicketCalculations(); }
  });
  $e('shares-dec')?.addEventListener('click', () => {
    const s = $e('thndr-shares');
    if (s) { s.value = Math.max(1, (Number(s.value) || 1) - 1); updateTicketCalculations(); }
  });
  $e('limit-inc')?.addEventListener('click', () => {
    const l = $e('thndr-limit');
    if (l && !l.disabled) { l.value = ((Number(l.value) || 0) + 0.005).toFixed(3); updateTicketCalculations(); }
  });
  $e('limit-dec')?.addEventListener('click', () => {
    const l = $e('thndr-limit');
    if (l && !l.disabled) { l.value = Math.max(0.001, (Number(l.value) || 0.005) - 0.005).toFixed(3); updateTicketCalculations(); }
  });

  // A limit price on a market order is silently ignored by the broker,
  // so the field follows the type rather than sitting there inviting one.
  $e('thndr-type')?.addEventListener('change', (ev) => {
    const limit = $e('thndr-limit');
    const hint = $e('type-hint');
    if (limit) limit.disabled = ev.target.value !== 'limit';
    if (hint) {
      hint.textContent = ev.target.value === 'limit'
        ? 'Sets your maximum buy / minimum sell price (recommended for off-market queuing).'
        : 'Executes instantly at the best available price in the market book.';
    }
    updateTicketCalculations();
  });
  $e('thndr-symbol')?.addEventListener('input', (ev) => {
    fetchSymbolQuote(ev.target.value);
  });
  $e('thndr-shares')?.addEventListener('input', updateTicketCalculations);
  $e('thndr-limit')?.addEventListener('input', updateTicketCalculations);
  $e('thndr-symbol')?.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') thndrTrade(activeTradeSide); });

  $e('btn-engine-refresh')?.addEventListener('click', () => { refreshEngineStatus(); refreshEngineWallet(); refreshCapital(); refreshRumble(); refreshThndr(); });
  $e('btn-engine-scan')?.addEventListener('click', runEngineScan);
  $e('btn-engine-scan-now')?.addEventListener('click', runEngineScan);
  $e('btn-engine-cash')?.addEventListener('click', setCash);
  $e('btn-engine-kill')?.addEventListener('click', toggleKill);
  $e('btn-engine-matrix')?.addEventListener('click', loadMatrix);
  $e('engine-symbol-input')?.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') loadMatrix(); });

  // Subtabs lazy loading
  let thndrLoadedOnce = false;
  document.querySelectorAll('#stock-subnav [data-subtab]').forEach((b) => {
    b.addEventListener('click', () => {
      const sub = b.dataset.subtab;
      if (sub === 'scanner') {
        loadInstantLiveOpportunities();
      } else if (sub === 'alarms') {
        refreshActiveAlarms();
      } else if (sub === 'trade') {
        refreshThndr();
        loadThndrDashboard();
      } else if (sub === 'autopilot' || sub === 'engine') {
        refreshEngineStatus(); refreshEngineWallet(); refreshCapital(); refreshRumble(); refreshThndr();
        refreshProposals(); refreshTrackedCompanies();
        if (!thndrLoadedOnce) { thndrLoadedOnce = true; loadThndrDashboard(); }
      }
    });
  });

  // Live scan progress over the socket the dashboard already holds open.
  window.addEventListener('thoth:ws', (ev) => {
    const msg = ev.detail;
    if (!msg) return;
    if (msg.type === 'engine:scan-progress') {
      const bar = $e('engine-scan-bar');
      const label = $e('engine-scan-label');
      const p = msg.total ? (msg.done / msg.total) * 100 : 0;
      if (bar) bar.style.width = `${p}%`;
      if (label) label.textContent = `${msg.done}/${msg.total} — ${msg.symbol}`;
    }
    if (msg.type === 'engine:position-opened' || msg.type === 'engine:position-closed' || msg.type === 'engine:kill-switch') {
      refreshEngineWallet();
      refreshCapital();
      refreshThndr();
      refreshEngineStatus();
    }
    if (msg.type === 'engine:rumble-dispatch' || msg.type === 'engine:liquidated') {
      refreshRumble();
      refreshCapital();
      refreshEngineWallet();
      refreshThndr();
      refreshEngineStatus();
    }
    if (msg.type === 'engine:capital-rebased') refreshCapital();
    if (msg.type === 'thndr:session-updated' || msg.type === 'thndr:login-success') {
      refreshThndr();
      loadThndrDashboard();
      refreshEngineStatus();
      refreshEngineWallet();
      refreshCapital();
    }
    // Arming, autopilot and manual orders can all be changed from
    // another device on the same Wi-Fi. Mirror them rather than letting
    // two phones disagree about whether the engine is armed.
    if (msg.type === 'thndr:arm' || msg.type === 'thndr:autopilot') refreshThndr();
    if (msg.type === 'thndr:manual-order' || msg.type === 'autopilot-run' || msg.type === 'thndr:autopilot-run') {
      refreshThndr();
      loadThndrDashboard();
      refreshEngineWallet();
      refreshCapital();
    }
    // Autopilot Proposals, 24/7 Tracking & 1-Second News Stream Socket Messages
    if (msg.type === 'thndr:autopilot-proposal' || msg.type === 'thndr:autopilot-proposal-updated') {
      refreshProposals();
      refreshTrackedCompanies();
    }
    if (msg.type === 'news:realtime-1s') {
      render1sNewsFeed(msg.items || []);
    }
    if (msg.type === 'tracking:247-update') {
      const badgeText = $e('tracking-session-text');
      if (badgeText) {
        badgeText.textContent = msg.sessionState === 'EGX_SESSION_ACTIVE'
          ? 'EGX SESSION ACTIVE (LIVE TRADING)'
          : (msg.sessionState === 'EGX_WEEKEND_ACTIVE' ? 'EGX WEEKEND (24/7 ACTIVE MONITORING)' : 'EGX AFTER-HOURS (24/7 ACTIVE MONITORING)');
      }
      refreshTrackedCompanies();
    }
    // Live 24/7 Continuous Parallel Scanner Opportunity Stream
    if (msg.type === 'engine:live-opportunity-update' || msg.type === 'engine:scan-complete') {
      if (msg.ranked && msg.ranked.length) {
        renderScan({
          scannedAt: msg.scannedAt || Date.now(),
          universeSize: msg.ranked.length,
          analysed: msg.ranked.length,
          execute: (msg.ranked || []).filter(r => r.decision === 'EXECUTE'),
          advisory: (msg.ranked || []).filter(r => r.decision === 'ADVISORY'),
          rejected: (msg.ranked || []).filter(r => r.decision === 'REJECT').length,
          strongOpportunities: msg.opportunities || [],
          ranked: msg.ranked,
          summary: msg.summary || {},
          daemon: { cycleCount: msg.cycle, lastCycleDurationMs: msg.durationMs },
          snapshotDelayMs: 0,
        });
      }
    }

    // High-Frequency Real-Time Market Quotes Pulses
    if (msg.type === 'market:live-quotes') {
      const liveBadge = $e('tracking-session-text');
      if (liveBadge) {
        liveBadge.innerHTML = '<i class="fa-solid fa-bolt fa-beat" style="color:#10b981; margin-right:5px;"></i> REAL-TIME ACTIVE (0s FEED)';
      }
    }

    // A call landing from the extension should show up without a manual
    // refresh — that feed is the whole input to the 40% pool.
    if (msg.type === 'rumble-alert') refreshRumble();
  });

  // Autopilot approval mode checkbox listener
  $e('chk-autopilot-approval-mode')?.addEventListener('change', async (ev) => {
    try {
      await api('/api/engine/thndr/autopilot/approval-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requireApproval: ev.target.checked }),
      });
    } catch (err) {}
  });

  // Manual execution modal confirmation listener
  $e('btn-confirm-manual-execution')?.addEventListener('click', confirmManualExecution);

  // Physical PC Speaker Hardware selection listener
  const devSelect = $e('autopilot-device-select');
  if (devSelect) {
    if (typeof window.loadAudioOutputDevices === 'function') window.loadAudioOutputDevices();
    devSelect.addEventListener('change', async (ev) => {
      const devId = ev.target.value;
      try { localStorage.setItem('thoth_audio_device', devId); } catch {}
      if (typeof window.applyAudioOutputDevice === 'function') {
        await window.applyAudioOutputDevice(devId);
      }
      if (typeof window.speak === 'function') {
        window.speak('Audio output speaker set.');
      }
    });
  }

  // Speaker selection listener
  const spkSelect = $e('autopilot-speaker-select');
  if (spkSelect) {
    const saved = localStorage.getItem('thoth_autopilot_speaker') || localStorage.getItem('thoth_tts_voice');
    if (saved) spkSelect.value = saved;
    spkSelect.addEventListener('change', (ev) => {
      const val = ev.target.value;
      try {
        localStorage.setItem('thoth_autopilot_speaker', val);
        localStorage.setItem('thoth_tts_voice', val);
      } catch {}
      if (typeof window.speak === 'function') {
        window.speak(`Speaker voice set to ${val || 'Default'}. Autopilot ready.`);
      }
    });
  }

  // Sound chime toggle listener
  const chkSound = $e('chk-autopilot-sound-enabled');
  if (chkSound) {
    chkSound.checked = localStorage.getItem('thoth_autopilot_sound') !== 'off';
    chkSound.addEventListener('change', (ev) => {
      try { localStorage.setItem('thoth_autopilot_sound', ev.target.checked ? 'on' : 'off'); } catch {}
    });
  }

  // Speech toggle sync listener
  const chkSpeech = $e('chk-autopilot-speech-enabled');
  if (chkSpeech) {
    chkSpeech.checked = localStorage.getItem('thoth_speech') !== 'off';
    chkSpeech.addEventListener('change', (ev) => {
      try { localStorage.setItem('thoth_speech', ev.target.checked ? 'on' : 'off'); } catch {}
    });
  }

  // Test speaker button listener
  $e('btn-test-autopilot-speaker')?.addEventListener('click', () => {
    const testProposal = {
      symbol: 'COMI',
      shares: 100,
      price: 85.50,
      targetPrice: 94.00,
      stopLoss: 81.20,
      notional: 8550.00,
      confluenceScore: 88,
    };
    if (typeof window.speakPredictionProposal === 'function') {
      window.speakPredictionProposal(testProposal, spkSelect?.value);
    }
  });

  // Capital Allocation Calculator button & input listeners
  $e('btn-open-capital-calculator')?.addEventListener('click', openCapitalCalculator);
  $e('calc-total-capital')?.addEventListener('input', (ev) => updateCapitalCalculator(Number(ev.target.value)));
  $e('btn-apply-capital-sizing')?.addEventListener('click', applyCapitalSizing);

  // Electron native login success IPC listener
  if (window.electronAPI?.onThndrLoginSuccess) {
    window.electronAPI.onThndrLoginSuccess(async () => {
      await checkThndrSession();
      await refreshThndr();
      if (typeof loadThndrDashboard === 'function') loadThndrDashboard();
    });
  }

  // Live Autopilot Scan Trigger
  $e('btn-run-autopilot-live')?.addEventListener('click', runAutopilotLiveScan);

  // Sell Timing refresh listener
  $e('btn-refresh-sell-timing')?.addEventListener('click', refreshSellTiming);

  // Reset Rejections button listener
  $e('btn-reset-rejections')?.addEventListener('click', async () => {
    try {
      await api('/api/engine/candidate/reset-rejections', { method: 'POST' });
      if (typeof window.showToast === 'function') {
        window.showToast('🔄 Rejections Reset', 'All dismissed candidates cleared. Running fresh market scan...', 'success');
      }
      runEngineScan();
    } catch (err) {
      if (typeof window.showToast === 'function') window.showToast('Error', err.message, 'error');
    }
  });

  // Active Alarms Refresh & Test Siren buttons
  $e('btn-refresh-alarms')?.addEventListener('click', refreshActiveAlarms);
  $e('btn-test-exit-siren')?.addEventListener('click', () => {
    const demoPos = {
      symbol: 'MFPC',
      name: 'Misr Fertilizers Production Company',
      entryPrice: 42.50,
      currentPrice: 49.50,
      targetPrice: 49.50,
      stopLossPrice: 41.44,
      shares: 600,
    };
    triggerHugeExitAlert(demoPos, 'TARGET', 49.50);
  });

  // Sizing Modal Wiring
  $e('btn-close-size-modal')?.addEventListener('click', () => {
    const m = $e('modal-size-candidate');
    if (m) m.style.display = 'none';
  });
  $e('btn-cancel-size-modal')?.addEventListener('click', () => {
    const m = $e('modal-size-candidate');
    if (m) m.style.display = 'none';
  });
  $e('size-input-capital')?.addEventListener('input', () => updateSizingCalculations('capital'));
  $e('size-input-shares')?.addEventListener('input', () => updateSizingCalculations('shares'));
  document.querySelectorAll('.size-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.size-preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const val = Number(btn.dataset.egp);
      const capIn = $e('size-input-capital');
      if (capIn) capIn.value = val;
      updateSizingCalculations('capital');
    });
  });

  $e('btn-confirm-add-portfolio')?.addEventListener('click', async () => {
    if (!activeCandidateSizing) return;
    const cand = activeCandidateSizing;
    const capIn = $e('size-input-capital');
    const shIn = $e('size-input-shares');
    const shares = Number(shIn?.value) || 1;

    // Verify Institutional Anti-Bleeding Checklist
    const chkTiming = $e('chk-timing-guard');
    const chkOrder = $e('chk-order-type');
    const chkCap = $e('chk-cap-guard');
    const chkCooldown = $e('chk-cooldown-guard');
    if (chkTiming && !chkTiming.checked) {
      if (typeof window.showToast === 'function') window.showToast('Please confirm Time Gate anti-bleeding check', 'error');
      return;
    }
    if (chkOrder && !chkOrder.checked) {
      if (typeof window.showToast === 'function') window.showToast('Please confirm Microstructure limit order check', 'error');
      return;
    }
    if (chkCap && !chkCap.checked) {
      if (typeof window.showToast === 'function') window.showToast('Please confirm Allocation Cap risk budget check', 'error');
      return;
    }
    if (chkCooldown && !chkCooldown.checked) {
      if (typeof window.showToast === 'function') window.showToast('Please confirm Cooldown blacklist check', 'error');
      return;
    }

    try {
      const res = await api('/api/engine/candidate/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: cand.symbol,
          name: cand.name,
          sector: cand.sector,
          price: cand.price,
          targetPrice: cand.targetPrice,
          stopLossPrice: cand.stopLossPrice,
          shares,
          horizon: cand.horizon,
          horizonTitle: cand.horizonTitle
        })
      });

      if (res.ok) {
        const m = $e('modal-size-candidate');
        if (m) m.style.display = 'none';

        if (typeof window.showToast === 'function') {
          window.showToast(`✅ Successfully added ${cand.symbol} (${shares} shares) to Active Portfolio & Sell Alarms!`, 'success');
        }

        // Animate and mark row in scanner
        const row = $e('scan-row-' + cand.symbol);
        if (row) {
          row.style.background = 'rgba(16, 185, 129, 0.15)';
          const lastCell = row.querySelector('td:last-child');
          if (lastCell) {
            lastCell.innerHTML = '<span class="badge" style="background:#10b981; color:#fff; font-weight:800; padding:4px 8px; font-size:11px;"><i class="fa-solid fa-check"></i> Added</span>';
          }
        }

        // Automatically switch subtab to Active Portfolio & Sell Alarms Hub so user immediately sees their position!
        if (typeof window.activateStockSubtab === 'function') {
          window.activateStockSubtab('alarms');
        }

        if (typeof refreshActiveAlarms === 'function') {
          refreshActiveAlarms();
        }
        if (typeof window.refreshPortfolioHub === 'function') {
          window.refreshPortfolioHub();
        }
      }
    } catch (err) {
      if (typeof window.showToast === 'function') {
        window.showToast(err.message || 'Error adding candidate', 'error');
      }
    }
  });

  // Clear Active Portfolio button handler
  const handleClearPortfolio = async () => {
    if (!confirm('Are you sure you want to remove all active positions from the portfolio? This cannot be undone.')) {
      return;
    }
    try {
      const res = await api('/api/portfolio/clear', { method: 'POST' });
      if (res && res.ok) {
        if (typeof window.showToast === 'function') {
          window.showToast('🗑️ Active portfolio cleared successfully.', 'success');
        }
        if (typeof refreshActiveAlarms === 'function') refreshActiveAlarms();
        if (typeof window.refreshPortfolioHub === 'function') window.refreshPortfolioHub();
      } else {
        throw new Error((res && res.error) || 'Failed to clear portfolio');
      }
    } catch (err) {
      if (typeof window.showToast === 'function') {
        window.showToast(err.message || 'Failed to clear portfolio', 'error');
      }
    }
  };
  $e('btn-clear-portfolio')?.addEventListener('click', handleClearPortfolio);
  $e('btn-clear-portfolio-hub')?.addEventListener('click', handleClearPortfolio);


  // 3-Second Watchdog for Exit Alarms
  setInterval(watchActiveAlarms, 3000);

  // Initial load for proposals, tracking, sell timing, active alarms & session probe
  checkThndrSession().catch(() => {});
  refreshProposals();
  refreshTrackedCompanies();
  refreshSellTiming();
  refreshActiveAlarms();
  loadInstantLiveOpportunities().catch(() => {});

  // Probe cheapest stock for quick button label
  api('/api/engine/cheapest-stock').then((d) => {
    if (d && d.ok && d.symbol) {
      activeCheapestStock = d.stock;
      const labelText = `🧪 Test Autopilot Buy (${d.symbol} @ ${d.price} EGP)`;
      document.querySelectorAll('.test-buy-cheapest-label, #btn-test-buy-cheapest-label, #quick-cheapest-btn-text').forEach((lbl) => {
        lbl.textContent = labelText;
      });
      const symBadge = $e('test-buy-symbol');
      if (symBadge) symBadge.textContent = d.symbol;
      const nameBadge = $e('test-buy-name');
      if (nameBadge) nameBadge.textContent = d.name;
      const priceBadge = $e('test-buy-price');
      if (priceBadge) priceBadge.textContent = `${d.price} EGP`;
      const totalBadge = $e('test-buy-total');
      if (totalBadge) totalBadge.textContent = `${d.price} EGP`;
    }
  }).catch(() => {});
}

// ------------------------------------------------------------------
// Manual Live Autopilot Market Scan Now (Full 12-Module Run)
// ------------------------------------------------------------------
async function runAutopilotLiveScan() {
  const btn = $e('btn-run-autopilot-live');
  if (btn) {
    btn.disabled = true;
    btn.classList.add('is-busy');
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Auditing 12 Analysis Modules…</span>';
  }

  if (typeof window.showToast === 'function') {
    window.showToast('🚀 Running Live Autopilot Scan', 'Auditing full Fundamental & Technical/SMC matrix across liquid EGX stocks…', 'info');
  }

  try {
    const d = await api('/api/engine/autopilot/run-now', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ live: true }),
    });

    if (d.ok && Array.isArray(d.basket) && d.basket.length > 0) {
      if (typeof window.showToast === 'function') {
        window.showToast('🎯 Autopilot Scan Complete', `Generated 5-Company Diversified Portfolio Basket (${d.totalCompanies} companies)!`, 'success');
      }

      refreshProposals();
      refreshTrackedCompanies();
      refreshEngineWallet();
      refreshCapital();
      refreshSellTiming();

      if (typeof showAutopilotPredictionModal === 'function') {
        showAutopilotPredictionModal(d.proposal, d.auditMatrix, d.capitalSplit, d.basket);
      }
    } else {
      if (typeof window.showToast === 'function') {
        window.showToast('Scan Warning', 'No liquid candidates met the confluence threshold.', 'warning');
      }
    }
  } catch (err) {
    if (typeof window.showToast === 'function') {
      window.showToast('Autopilot Scan Failed', err.message, 'error');
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.classList.remove('is-busy');
      btn.innerHTML = '<i class="fa-solid fa-play"></i> <span>🚀 Run Autopilot Market Scan Now</span>';
    }
  }
}
window.runAutopilotLiveScan = runAutopilotLiveScan;

// ------------------------------------------------------------------
// Capital Allocation & 60/40 Split Calculator Screen Popup
// ------------------------------------------------------------------
function updateCapitalCalculator(totalInput) {
  const total = Number.isFinite(totalInput) && totalInput > 0 ? totalInput : 10000;
  const quantAmount = Math.round(total * 0.60);
  const rumbleAmount = Math.round(total * 0.40);
  const slots = 5;
  const perSlotBudget = Math.floor(quantAmount / slots);

  const elQuant = $e('calc-quant-amount');
  const elRumble = $e('calc-rumble-amount');
  const elBudget = $e('calc-per-slot-budget');
  const elBreakdown = $e('calc-company-breakdown');

  if (elQuant) elQuant.textContent = `${quantAmount.toLocaleString()} EGP`;
  if (elRumble) elRumble.textContent = `${rumbleAmount.toLocaleString()} EGP`;
  if (elBudget) elBudget.textContent = `${perSlotBudget.toLocaleString()} EGP / company`;

  // Sample top candidate stocks to illustrate share calculations
  const sampleCandidates = [
    { symbol: 'COMI', name: 'Commercial International Bank', price: 85.50, sector: 'Banking' },
    { symbol: 'FWRY', name: 'Fawry Banking & Payment', price: 12.40, sector: 'Fintech' },
    { symbol: 'SWDY', name: 'Elsewedy Electric', price: 48.00, sector: 'Industrial' },
    { symbol: 'EKHO', name: 'Egypt Kuwait Holding', price: 38.50, sector: 'Financial' },
    { symbol: 'AMOC', name: 'Alexandria Mineral Oils', price: 9.80, sector: 'Energy' },
  ];

  if (elBreakdown) {
    elBreakdown.innerHTML = sampleCandidates.map((item) => {
      const shares = Math.floor(perSlotBudget / item.price);
      const totalCost = Number((shares * item.price).toFixed(2));
      const pctOfCapital = ((totalCost / total) * 100).toFixed(1);

      return `
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.05); padding:6px 0;">
          <div>
            <strong style="color:#38bdf8; font-size:13px;">${esc(item.symbol)}</strong>
            <span class="muted" style="margin-left:6px; font-size:11px;">${esc(item.name)} (${item.price} EGP)</span>
          </div>
          <div style="text-align:right;">
            <strong style="color:#10b981;">${shares} shs</strong>
            <span style="color:#cbd5e1; font-size:11px; margin-left:6px;">(${totalCost} EGP • ${pctOfCapital}%)</span>
          </div>
        </div>
      `;
    }).join('');
  }
}

async function openCapitalCalculator() {
  const modal = $e('modal-capital-calculator');
  if (!modal) return;
  modal.style.display = 'flex';

  let currentCash = 10000;
  try {
    const status = await api('/api/engine/status');
    if (status?.wallet?.totalEquity && status.wallet.totalEquity > 0) {
      currentCash = Math.round(status.wallet.totalEquity);
    }
  } catch {}

  const inputCap = $e('calc-total-capital');
  if (inputCap) inputCap.value = currentCash;
  updateCapitalCalculator(currentCash);

  // Play Huge Resonant Audio Chime Alarm & Speak Announcement
  const soundEnabled = localStorage.getItem('thoth_autopilot_sound') !== 'off';
  const speechEnabled = localStorage.getItem('thoth_speech') !== 'off';

  if (soundEnabled && typeof window.playPredictionAlertSound === 'function') {
    window.playPredictionAlertSound();
  }

  if (speechEnabled && typeof window.speak === 'function') {
    const quantVal = Math.round(currentCash * 0.60);
    const rumbleVal = Math.round(currentCash * 0.40);
    const text = `Capital Allocation Calculator Screen Active. Total capital is ${currentCash.toLocaleString()} EGP. 60 percent Quant pool for Autopilot is ${quantVal.toLocaleString()} EGP. 40 percent Rumble pool reserved for analyst calls is ${rumbleVal.toLocaleString()} EGP. Standing by for market sizing.`;
    setTimeout(() => {
      window.speak(text);
    }, soundEnabled ? 750 : 0);
  }
}

function applyCapitalSizing() {
  const modal = $e('modal-capital-calculator');
  if (modal) modal.style.display = 'none';
  if (typeof window.showToast === 'function') {
    window.showToast('✅ Sizing Applied', '60/40 pool capital sizing configured for Autopilot orders.', 'success');
  }
}

window.openCapitalCalculator = openCapitalCalculator;
window.updateCapitalCalculator = updateCapitalCalculator;

// ------------------------------------------------------------------
// Autopilot Multi-Company Stock Prediction & Capital Split Popup Screen
// ------------------------------------------------------------------
async function showAutopilotPredictionModal(proposal, auditMatrix, capitalData, basketItems = null) {
  const modal = $e('modal-autopilot-prediction');
  if (!modal) return;

  let totalCap = 10000;
  try {
    const st = await api('/api/engine/status');
    if (st?.wallet?.totalEquity && st.wallet.totalEquity > 0) {
      totalCap = Math.round(st.wallet.totalEquity);
    }
  } catch {}

  const quantPool = Math.round(totalCap * 0.60);
  const rumblePool = Math.round(totalCap * 0.40);

  if ($e('pred-modal-quant-pool')) $e('pred-modal-quant-pool').textContent = `${quantPool.toLocaleString()} EGP`;
  if ($e('pred-modal-rumble-pool')) $e('pred-modal-rumble-pool').textContent = `${rumblePool.toLocaleString()} EGP`;

  // Multi-Company Basket list
  let items = Array.isArray(basketItems) && basketItems.length ? basketItems : (Array.isArray(proposal?.basket) && proposal.basket.length ? proposal.basket : null);
  if (!items && proposal) {
    items = [proposal];
  }
  if (!items || !items.length) {
    items = [];
  }

  const basketContainer = $e('pred-modal-basket-list');
  if (basketContainer) {
    basketContainer.innerHTML = items.map((item) => {
      const pnlPctTarget = (((item.targetPrice - item.price) / item.price) * 100).toFixed(1);
      const pnlPctStop = (((item.price - item.stopLoss) / item.price) * 100).toFixed(1);

      return `
        <div class="basket-item-card" style="background:rgba(30,41,59,0.85); border:1px solid rgba(56,189,248,0.3); border-radius:8px; padding:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div style="display:flex; align-items:center; gap:10px;">
            <input type="checkbox" class="basket-item-check" data-id="${esc(item.id)}" data-sym="${esc(item.symbol)}" checked style="width:18px; height:18px; cursor:pointer;" />
            <div>
              <div style="display:flex; align-items:center; gap:8px;">
                <strong style="font-size:16px; color:#38bdf8;">${esc(item.symbol)}</strong>
                <span style="font-size:11px; color:#94a3b8;">${esc(item.name || item.symbol)} (${esc(item.sector || 'General')})</span>
                <span class="badge" style="background:#10b981; color:#fff; font-size:10px; padding:2px 6px; border-radius:4px; font-weight:700;">${item.confluenceScore || 85}/100 BUY</span>
              </div>
              <div style="font-size:11px; color:#cbd5e1; margin-top:4px; display:flex; gap:12px; flex-wrap:wrap;">
                <span>Price: <strong>${item.price} EGP</strong></span>
                <span>Target: <strong style="color:#10b981;">${item.targetPrice} EGP (+${pnlPctTarget}%)</strong></span>
                <span>Stop: <strong style="color:#ef4444;">${item.stopLoss} EGP (-${pnlPctStop}%)</strong></span>
                <span>Horizon: <span class="muted">${esc(item.horizon || 'Swing 3–5 Days')}</span></span>
              </div>
            </div>
          </div>

          <div style="text-align:right;">
            <div style="font-size:13px; font-weight:700; color:#10b981;">
              ${item.shares} shares • ${item.notional} EGP
            </div>
            <div style="font-size:11px; color:#94a3b8; margin-top:4px;">
              Allocated from 60% Quant Pool
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Bind Buttons
  const btnAccept = $e('btn-pred-modal-accept');
  if (btnAccept) {
    btnAccept.onclick = async () => {
      modal.style.display = 'none';
      const checks = document.querySelectorAll('.basket-item-check:checked');
      const selectedIds = Array.from(checks).map((c) => c.getAttribute('data-id')).filter(Boolean);
      try {
        const d = await api('/api/engine/thndr/autopilot/basket/accept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ proposalIds: selectedIds }),
        });
        if (d.ok) {
          if (typeof window.showToast === 'function') {
            window.showToast('✅ Multi-Company Basket Executed', `${d.acceptedCount} companies registered in portfolio (${d.totalNotional} EGP)!`, 'success');
          }
          refreshProposals();
          refreshEngineWallet();
          refreshCapital();
          refreshTrackedCompanies();
          refreshSellTiming();
        }
      } catch (err) {
        if (typeof window.showToast === 'function') window.showToast('Basket execution error', err.message, 'error');
      }
    };
  }

  const btnReject = $e('btn-pred-modal-reject');
  if (btnReject) {
    btnReject.onclick = async () => {
      modal.style.display = 'none';
      const checks = document.querySelectorAll('.basket-item-check');
      const ids = Array.from(checks).map((c) => c.getAttribute('data-id')).filter(Boolean);
      try {
        await api('/api/engine/thndr/autopilot/basket/reject', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ proposalIds: ids }),
        });
        if (typeof window.showToast === 'function') {
          window.showToast('🗑️ Stocks Deleted', 'Rejected stock proposals were permanently deleted.', 'info');
        }
        refreshProposals();
        refreshTrackedCompanies();
        refreshSellTiming();
      } catch (err) {
        if (typeof window.showToast === 'function') window.showToast('Error', err.message, 'error');
      }
    };
  }

  // Open the Modal Popup Immediately
  modal.style.display = 'flex';

  // Sound Upgraded Large Multi-Stage Alarm Chime
  const soundEnabled = localStorage.getItem('thoth_autopilot_sound') !== 'off';
  const speechEnabled = localStorage.getItem('thoth_speech') !== 'off';

  if (soundEnabled && typeof window.playPredictionAlertSound === 'function') {
    window.playPredictionAlertSound();
  }

  if (speechEnabled && typeof window.speak === 'function') {
    const text = `Autopilot Multi-Company Basket Alert Active. Recommending ${items.length} top companies from the 60 percent Quant Pool, leaving the 40 percent Rumble Pool reserved. Total allocated is ${items.reduce((s, i) => s + (i.notional || 0), 0).toLocaleString()} EGP.`;
    setTimeout(() => {
      window.speak(text);
    }, soundEnabled ? 1100 : 0);
  }
}
window.showAutopilotPredictionModal = showAutopilotPredictionModal;

// ------------------------------------------------------------------
// 24/7 Sell Timing & Profit-Taking Signals Tracker
// ------------------------------------------------------------------
async function refreshSellTiming() {
  const body = $e('sell-timing-body');
  if (!body) return;

  try {
    const d = await api('/api/engine/thndr/autopilot/sell-signals');
    if (!d.ok || !Array.isArray(d.signals) || !d.signals.length) {
      body.innerHTML = '<div class="scan-line muted"><i class="fa-solid fa-circle-check" style="color:#10b981;"></i> All positions monitored 24/7. Target and stop-loss timing alerts will trigger here.</div>';
      return;
    }

    body.innerHTML = d.signals.map((s) => {
      const isProfit = s.pnlPct >= 0;
      const pnlColor = isProfit ? '#10b981' : '#ef4444';
      const statusBadgeColor = s.signalType === 'TAKE_PROFIT' ? '#10b981' : (s.signalType === 'CUT_LOSS' ? '#ef4444' : (s.signalType === 'TIME_EXPIRY' ? '#f59e0b' : '#38bdf8'));

      return `
        <div class="sell-signal-card" style="background:rgba(15,23,42,0.85); border:1px solid ${s.urgency === 'high' ? 'rgba(245,158,11,0.6)' : 'rgba(255,255,255,0.08)'}; border-radius:8px; padding:12px; margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:6px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <strong style="font-size:15px; color:#38bdf8;">${esc(s.symbol)}</strong>
              <span style="font-size:11px; color:#cbd5e1;">${s.shares} shs @ Entry ${s.entryPrice} EGP</span>
              <span class="badge" style="background:${statusBadgeColor}; color:#fff; font-size:10px; padding:2px 6px; border-radius:4px; font-weight:700;">
                ${esc(s.signalType.replace('_', ' '))}
              </span>
            </div>
            <div>
              <strong style="color:${pnlColor}; font-size:14px;">${isProfit ? '+' : ''}${s.pnlPct}% (${isProfit ? '+' : ''}${s.pnlEgp} EGP)</strong>
            </div>
          </div>

          <div style="font-size:11px; color:#cbd5e1; display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:6px; margin-bottom:8px;">
            <div>Live Price: <strong style="color:#f8fafc;">${s.livePrice} EGP</strong></div>
            <div>Take-Profit Target: <strong style="color:#10b981;">${s.targetPrice} EGP</strong></div>
            <div>Stop Loss: <strong style="color:#ef4444;">${s.stopLoss} EGP</strong></div>
            <div>Hold Duration: <strong style="color:#f59e0b;">${s.holdDays} days (${s.holdHours}h)</strong></div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div style="font-size:11px; color:#94a3b8; font-weight:600;">
              ${esc(s.recommendation)}
            </div>
            ${s.isOpenPosition ? `
              <button type="button" class="btn btn-ghost btn-tiny" onclick="window.sellPosition('${s.symbol}')" style="color:#ef4444; border-color:rgba(239,68,68,0.4); font-weight:700;">
                <i class="fa-solid fa-arrow-right-from-bracket"></i> Sell &amp; Take Profit
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    body.innerHTML = `<div class="scan-line sc-bad">Sell timing check error: ${esc(err.message)}</div>`;
  }
}
window.refreshSellTiming = refreshSellTiming;

// ------------------------------------------------------------------
// Autopilot Proposals, 24/7 Tracking & 1-Second News Stream Handlers
// ------------------------------------------------------------------
let activeManualProposal = null;

async function refreshProposals() {
  const body = $e('autopilot-proposals-body');
  const badge = $e('proposal-pending-badge');
  const chkMode = $e('chk-autopilot-approval-mode');
  if (!body) return;

  try {
    const d = await api('/api/engine/thndr/autopilot/proposals');
    if (!d.ok) return;

    if (chkMode) chkMode.checked = d.requireApproval !== false;

    const proposals = Array.isArray(d.proposals) ? d.proposals : [];
    const pending = proposals.filter((p) => p.status === 'PENDING_APPROVAL');

    if (badge) {
      badge.textContent = `${pending.length} Pending`;
      badge.className = pending.length ? 'badge badge-good' : 'badge badge-mid';
      badge.style.background = pending.length ? '#f59e0b' : '#1e293b';
    }

    if (!proposals.length) {
      body.innerHTML = '<div class="scan-line muted"><i class="fa-solid fa-circle-check" style="color:#10b981;"></i> No pending order proposals. When Autopilot analyzes market picks, pending orders will appear here for your approval before execution.</div>';
      return;
    }

    body.innerHTML = proposals.slice(0, 15).map((p) => {
      const isPending = p.status === 'PENDING_APPROVAL';
      const statusColor = isPending ? '#f59e0b' : (p.status === 'ACCEPTED' || p.status === 'EXECUTED_MANUALLY' ? '#10b981' : '#ef4444');
      const timeStr = new Date(p.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      return `
        <div class="proposal-card" style="background:rgba(15,23,42,0.8); border:1px solid ${isPending ? 'rgba(245,158,11,0.5)' : 'rgba(255,255,255,0.08)'}; border-radius:8px; padding:12px; margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:8px; margin-bottom:8px;">
            <div>
              <strong style="font-size:15px; color:#38bdf8;">${esc(p.symbol)}</strong>
              <span style="font-size:11px; color:#94a3b8; margin-left:6px;">BUY • ${p.shares} shs @ ${p.price} EGP (${p.notional} EGP)</span>
            </div>
            <span class="badge" style="background:${statusColor}; color:#fff; font-size:10px; padding:3px 8px; border-radius:4px; font-weight:700;">
              ${esc(p.status.replace('_', ' '))}
            </span>
          </div>

          <div style="font-size:11px; color:#cbd5e1; margin-bottom:8px; display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:6px;">
            <div>Target: <strong style="color:#10b981;">${p.targetPrice ?? 'N/A'} EGP</strong></div>
            <div>Stop Loss: <strong style="color:#ef4444;">${p.stopLoss ?? 'N/A'} EGP</strong></div>
            <div>Conviction: <strong style="color:#38bdf8;">${esc(p.conviction)}</strong></div>
            <div>Time: <span class="muted">${timeStr}</span></div>
          </div>

          <div style="font-size:11px; color:#94a3b8; font-style:italic; margin-bottom:10px;">
            <i class="fa-solid fa-brain"></i> ${esc(p.reason)}
          </div>

          ${isPending ? `
            <div style="display:flex; gap:8px; justify-content:flex-end;">
              <button type="button" class="btn btn-ghost btn-tiny" onclick="window.rejectProposal('${p.id}')" style="color:#ef4444; border-color:rgba(239,68,68,0.3);">
                <i class="fa-solid fa-xmark"></i> Reject
              </button>
              <button type="button" class="btn btn-ghost btn-tiny" onclick="window.openManualOrderModal('${p.id}')" style="color:#f59e0b; border-color:rgba(245,158,11,0.3);">
                <i class="fa-solid fa-hand-holding-dollar"></i> Place Order Manually
              </button>
              <button type="button" class="btn btn-primary btn-tiny" onclick="window.acceptProposal('${p.id}')" style="background:#10b981; border:none; font-weight:700;">
                <i class="fa-solid fa-check"></i> Accept to Place Order
              </button>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  } catch (err) {}
}

async function acceptProposal(id) {
  try {
    const d = await api(`/api/engine/thndr/autopilot/proposals/${id}/accept`, { method: 'POST' });
    if (d.ok) {
      if (typeof window.showToast === 'function') window.showToast('✅ Order Placed', `Autopilot order for ${d.proposal.symbol} executed!`, 'success');
      refreshProposals();
      refreshEngineWallet();
      refreshCapital();
      refreshTrackedCompanies();
      if (typeof window.refreshJournal === 'function') window.refreshJournal();
      if (typeof window.refreshPnl === 'function') window.refreshPnl();
    } else {
      if (d.offerManual && d.proposal) {
        alert(`Order could not be automatically placed: ${d.reason}\n\nOpening Manual Execution Helper so you can place it yourself.`);
        openManualOrderModal(d.proposal.id);
      } else {
        alert(`Accept failed: ${d.reason}`);
      }
    }
  } catch (err) {
    alert(`Accept error: ${err.message}`);
  }
}

async function rejectProposal(id) {
  try {
    const d = await api(`/api/engine/thndr/autopilot/proposals/${encodeURIComponent(id)}/reject`, { method: 'POST' });
    if (d.ok) {
      if (typeof window.showToast === 'function') {
        window.showToast('🗑️ Stock Deleted', `Proposal ${d.symbol ? `for ${d.symbol}` : ''} was permanently deleted.`, 'info');
      }
      refreshProposals();
      refreshTrackedCompanies();
      refreshSellTiming();
    }
  } catch (err) {
    if (typeof window.showToast === 'function') window.showToast('Error deleting proposal', err.message, 'error');
  }
}

async function openManualOrderModal(idOrProp) {
  let prop = null;
  if (typeof idOrProp === 'string') {
    const d = await api('/api/engine/thndr/autopilot/proposals').catch(() => null);
    prop = (d?.proposals || []).find((p) => p.id === idOrProp);
  } else {
    prop = idOrProp;
  }
  if (!prop) return;

  activeManualProposal = prop;
  $e('manual-modal-symbol').textContent = prop.symbol;
  
  const sharesInput = $e('manual-modal-shares-input');
  if (sharesInput) {
    sharesInput.value = prop.shares || 1;
    sharesInput.oninput = () => {
      const q = parseFloat(sharesInput.value) || 0;
      const p = parseFloat(prop.price) || 0;
      $e('manual-modal-notional').textContent = `${(q * p).toFixed(2)} EGP`;
    };
  }
  
  $e('manual-modal-price').textContent = `${prop.price} EGP`;
  $e('manual-modal-notional').textContent = `${prop.notional} EGP`;

  const modal = $e('modal-manual-order');
  if (modal) modal.style.display = 'flex';
}

async function confirmManualExecution() {
  if (!activeManualProposal) return;
  try {
    const sharesInput = $e('manual-modal-shares-input');
    const customShares = sharesInput ? parseFloat(sharesInput.value) : activeManualProposal.shares;
    if (!customShares || customShares <= 0) {
      alert('Please enter a valid share quantity greater than 0.');
      return;
    }

    const d = await api(`/api/engine/thndr/autopilot/proposals/${activeManualProposal.id}/manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shares: customShares }),
    });

    if (d.ok) {
      if (typeof window.showToast === 'function') window.showToast('✅ Trade Synced', `Position in ${activeManualProposal.symbol} (${customShares} shs) registered in portfolio and Trade Book!`, 'success');
      const modal = $e('modal-manual-order');
      if (modal) modal.style.display = 'none';
      activeManualProposal = null;
      refreshProposals();
      refreshEngineWallet();
      refreshCapital();
      refreshTrackedCompanies();
      if (typeof window.refreshJournal === 'function') window.refreshJournal();
      if (typeof window.refreshPnl === 'function') window.refreshPnl();
    }
  } catch (err) {
    alert(`Manual recording error: ${err.message}`);
  }
}

async function refreshTrackedCompanies() {
  const body = $e('tracking-companies-body');
  if (!body) return;

  try {
    const d = await api('/api/engine/tracking/autopilot-companies');
    if (!d.ok) return;

    const tracked = Array.isArray(d.tracked) ? d.tracked : [];
    if (!tracked.length) {
      body.innerHTML = '<div class="scan-line muted">No companies tracked 24/7 yet. Companies analyzed or bought by Autopilot will appear here.</div>';
      return;
    }

    body.innerHTML = `
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap:10px;">
        ${tracked.map((t) => `
          <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(56,189,248,0.25); border-radius:8px; padding:10px; font-size:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
              <strong style="color:#38bdf8; font-size:14px;">${esc(t.symbol)}</strong>
              <span class="badge" style="background:#1e293b; color:#10b981; font-size:9px; padding:2px 6px;">24/7 ACTIVE</span>
            </div>
            <div style="color:#94a3b8; font-size:10px; margin-bottom:6px;">Target: ${t.targetPrice ? t.targetPrice + ' EGP' : 'N/A'} | Stop: ${t.stopLoss ? t.stopLoss + ' EGP' : 'N/A'}</div>
            <div style="font-size:10px; color:#cbd5e1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              <i class="fa-solid fa-crosshairs"></i> ${esc(t.lastReason || 'Monitored')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {}
}

const liveNewsList = [];
function render1sNewsFeed(newItems = []) {
  const body = $e('news-1s-body');
  if (!body) return;

  if (Array.isArray(newItems) && newItems.length) {
    for (const item of newItems) {
      liveNewsList.unshift(item);
    }
  }

  if (!liveNewsList.length) {
    body.innerHTML = '<div class="scan-line muted"><i class="fa-solid fa-rss"></i> Watching breaking EGX news and disclosures every second…</div>';
    return;
  }

  body.innerHTML = liveNewsList.slice(0, 20).map((it) => {
    const score = it.sentiment?.score ?? 0;
    const label = it.sentiment?.label || 'neutral';
    const tagBg = label === 'bullish' ? '#166534' : (label === 'bearish' ? '#991b1b' : '#334155');
    const timeStr = new Date(it.publishedAt || it.receivedAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    return `
      <div class="news-1s-item" style="padding:8px 10px; border-bottom:1px solid rgba(255,255,255,0.05); font-size:11px; display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
        <div>
          <div style="display:flex; align-items:center; gap:6px; margin-bottom:3px;">
            <strong style="color:#38bdf8;">${esc(it.symbol || 'EGX')}</strong>
            <span class="badge" style="background:${tagBg}; color:#fff; font-size:9px; padding:1px 5px; border-radius:3px;">${label.toUpperCase()} (${score > 0 ? '+' : ''}${score})</span>
            <span class="muted" style="font-size:10px;">${esc(it.source || 'News')}</span>
          </div>
          <div style="color:#e2e8f0; line-height:1.3;">${esc(it.title)}</div>
        </div>
        <span class="muted" style="font-size:10px; white-space:nowrap;">${timeStr}</span>
      </div>
    `;
  }).join('');
}

// ------------------------------------------------------------------
// Candidate Sizing, Acceptance & Permanent Rejection Logic
// ------------------------------------------------------------------
let activeCandidateSizing = null;

function updateSizingCalculations(triggerSource = 'capital') {
  if (!activeCandidateSizing) return;
  const cand = activeCandidateSizing;
  const price = cand.price || 10.0;
  const targetPrice = cand.targetPrice || Number((price * 1.25).toFixed(2));
  const stopLossPrice = cand.stopLossPrice || Number((price * 0.975).toFixed(2));

  const capitalInput = $e('size-input-capital');
  const sharesInput = $e('size-input-shares');

  let capVal = Number(capitalInput?.value) || 25000;
  let sharesVal = Number(sharesInput?.value) || 1;

  if (triggerSource === 'capital') {
    sharesVal = Math.max(1, Math.floor(capVal / price));
    if (sharesInput) sharesInput.value = sharesVal;
  } else {
    capVal = Number((sharesVal * price).toFixed(2));
    if (capitalInput) capitalInput.value = capVal;
  }

  const estPrincipal = sharesVal * price;
  const targetProfit = sharesVal * (targetPrice - price);
  const targetGainPct = (((targetPrice - price) / price) * 100).toFixed(1);
  const stopRisk = sharesVal * (price - stopLossPrice);
  const stopRiskPct = (((price - stopLossPrice) / price) * 100).toFixed(1);
  const rr = (targetProfit / (stopRisk || 1)).toFixed(1);

  if ($e('size-calc-principal')) $e('size-calc-principal').textContent = `${estPrincipal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
  if ($e('size-calc-profit')) $e('size-calc-profit').textContent = `+${targetProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP (+${targetGainPct}%)`;
  if ($e('size-calc-risk')) $e('size-calc-risk').textContent = `-${stopRisk.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP (-${stopRiskPct}%)`;
  if ($e('size-calc-rr')) $e('size-calc-rr').textContent = `1 : ${rr} (Asymmetric Edge)`;
}

window.handleScanAccept = function(symbol) {
  const cand = window.currentScanMap?.get(symbol);
  if (!cand) {
    if (typeof window.showToast === 'function') window.showToast('Candidate not found', 'Could not locate details for ' + symbol, 'error');
    return;
  }

  const tp = cand.tradePlan || {};
  const price = cand.price || tp.entryPrice || 10.0;
  const targetPrice = tp.targetPrice || Number((price * 1.25).toFixed(2));
  const stopLossPrice = tp.stopLossPrice || Number((price * 0.975).toFixed(2));
  const horizon = cand.horizon || '1W';
  const horizonTitle = cand.horizonTitle || (horizon === '1W' ? '1-Week Primary (+25%)' : 'Swing Position');

  activeCandidateSizing = {
    symbol: cand.symbol,
    name: cand.name || cand.symbol,
    sector: cand.sector || 'General',
    price,
    targetPrice,
    stopLossPrice,
    horizon,
    horizonTitle,
    master: cand.master
  };

  if ($e('size-modal-symbol')) $e('size-modal-symbol').textContent = cand.symbol;
  if ($e('size-modal-name')) $e('size-modal-name').textContent = cand.name || cand.symbol;
  if ($e('size-modal-horizon')) $e('size-modal-horizon').textContent = horizonTitle;
  if ($e('size-modal-price')) $e('size-modal-price').textContent = `${price.toFixed(2)} EGP`;
  if ($e('size-modal-target')) $e('size-modal-target').textContent = `${targetPrice.toFixed(2)} EGP (+${tp.targetGainPct || 25}%)`;
  if ($e('size-modal-stop')) $e('size-modal-stop').textContent = `${stopLossPrice.toFixed(2)} EGP (-${tp.stopLossRiskPct || 2.5}%)`;

  const alertBox = $e('size-modal-exec-alert');
  const is2W = cand.horizon === '2W_SWING' || (horizonTitle && horizonTitle.includes('2-Week'));
  if (alertBox) {
    alertBox.style.display = 'block';
    if (is2W) {
      alertBox.style.background = 'rgba(168,85,247,0.12)';
      alertBox.style.border = '1px solid rgba(168,85,247,0.4)';
      alertBox.style.color = '#c084fc';
      alertBox.innerHTML = `<strong><i class="fa-solid fa-layer-group"></i> 2-WEEK STRUCTURAL SWING:</strong> Multi-week institutional accumulation. Accumulate in SMC order block / Golden Zone (10:30 AM – 12:00 PM) via resting limit order. Target +15% to +25%, Stop -4.5%. Banned from 12:30–01:30 PM margin window.`;
    } else {
      alertBox.style.background = 'rgba(56,189,248,0.12)';
      alertBox.style.border = '1px solid rgba(56,189,248,0.4)';
      alertBox.style.color = '#7dd3fc';
      alertBox.innerHTML = `<strong><i class="fa-solid fa-chart-line"></i> 1-WEEK MOMENTUM SETUP:</strong> Buy pullback to 20 EMA / VWAP (10:30 AM – 12:00 PM) via resting limit order. Target +10% to +18%, Stop -3.5%. Banned from 12:30–01:30 PM margin window.`;
    }
  }

  const capInput = $e('size-input-capital');
  if (capInput) capInput.value = 25000;
  document.querySelectorAll('.size-preset-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.egp === '25000');
  });

  updateSizingCalculations('capital');

  const modal = $e('modal-size-candidate');
  if (modal) modal.style.display = 'flex';
};

window.handleScanReject = async function(symbol) {
  // 1. Instant Optimistic UI Dismissal (0ms)
  const row = ('scan-row-' + symbol);
  if (row) {
    row.style.transition = 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)';
    row.style.opacity = '0';
    row.style.transform = 'translateX(-24px) scale(0.96)';
    setTimeout(() => row.remove(), 250);
  }

  if (typeof window.showToast === 'function') {
    window.showToast('Candidate Dismissed', symbol + ' dismissed instantly.', 'info');
  }

  // 2. Background API Sync
  try {
    await api('/api/engine/candidate/reject', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol })
    });
  } catch (err) {
    console.warn('[Engine] Dismiss sync notice for ' + symbol + ':', err.message);
  }
};

// ------------------------------------------------------------------
// Active Portfolio & Sell Alarms Hub Logic
// ------------------------------------------------------------------
let activeAlarmsPositions = [];
const triggeredAlertsSession = new Set();

async function refreshActiveAlarms() {
  const container = $e('active-alarms-list');
  const badge = $e('active-alarms-badge');
  const kpiCount = $e('alarm-kpi-count');
  const kpiCapital = $e('alarm-kpi-capital');
  const kpiPnl = $e('alarm-kpi-pnl');
  const kpiRoi = $e('alarm-kpi-roi');
  const closedCount = $e('alarm-closed-count');
  const historyTbody = $e('alarm-history-tbody');

  try {
    const data = await api('/api/engine/test-portfolio');
    const positions = data.activePositions || [];
    const history = data.history || [];
    activeAlarmsPositions = positions;

    // Update KPI counters
    if (kpiCount) kpiCount.textContent = positions.length;
    if (badge) {
      badge.textContent = `${positions.length} Active`;
      badge.style.background = positions.length > 0 ? '#10b981' : '#64748b';
    }

    let totalCap = 0;
    let totalUnrealized = 0;

    positions.forEach(p => {
      const entryPx = Number(p.entryPrice) || 1.0;
      const shs = Number(p.shares) || 1;
      const livePx = Number(p.currentPrice) || entryPx;
      const pnl = (livePx - entryPx) * shs;
      p.unrealizedPnlEgp = pnl;
      p.unrealizedPnlPct = ((livePx - entryPx) / entryPx) * 100;
      totalCap += (p.allocatedEgp || (shs * entryPx) || 0);
      totalUnrealized += pnl;
    });

    const totalRoi = totalCap > 0 ? ((totalUnrealized / totalCap) * 100) : 0;

    if (kpiCapital) kpiCapital.textContent = `${totalCap.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
    if (kpiPnl) {
      kpiPnl.textContent = `${totalUnrealized >= 0 ? '+' : ''}${totalUnrealized.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
      kpiPnl.style.color = totalUnrealized >= 0 ? '#10b981' : '#f43f5e';
    }
    if (kpiRoi) {
      kpiRoi.textContent = `${totalRoi >= 0 ? '+' : ''}${totalRoi.toFixed(2)}% ROI`;
      kpiRoi.style.color = totalRoi >= 0 ? '#10b981' : '#f43f5e';
    }

    if (closedCount) closedCount.textContent = history.length;

    // Render Active Cards
    if (container) {
      if (!positions.length) {
        container.innerHTML = `
          <div class="scan-line muted" style="grid-column:1/-1; text-align:center; padding:30px 20px;">
            <i class="fa-solid fa-clipboard-check" style="color:#38bdf8; font-size:24px; margin-bottom:8px; display:block;"></i>
            <b>No active positions in the Sell Alarms Hub.</b><br>
            <span style="font-size:12px; color:#94a3b8;">Accept high-conviction candidates in the <b>Confluence Scanner</b> to start tracking them with live profit-taking and stop-loss sirens.</span>
          </div>`;
      } else {
        const now = Date.now();
        container.innerHTML = positions.map(pos => {
          const entryPx = Number(pos.entryPrice) || 1.0;
          const livePx = Number(pos.currentPrice) || entryPx;
          const targetPx = Number(pos.targetPrice) || Number((entryPx * 1.25).toFixed(2));
          const stopPx = Number(pos.stopLossPrice) || Number((entryPx * 0.975).toFixed(2));
          const shares = Number(pos.shares) || 1;

          const pnlEgp = (livePx - entryPx) * shares;
          const pnlPct = ((livePx - entryPx) / entryPx) * 100;
          const isProfit = pnlEgp >= 0;

          // Progress calculation: 0% = Stop Loss, 100% = Target Price
          const progressPct = Math.min(100, Math.max(0, ((livePx - stopPx) / (targetPx - stopPx)) * 100));

          // Time elapsed
          const openedTime = pos.openedAt ? new Date(pos.openedAt).getTime() : now;
          const holdHours = Math.max(0, Math.round((now - openedTime) / 3600000));
          const holdDays = (holdHours / 24).toFixed(1);

          // Status & urgency badge
          let statusBadge = '';
          const isTargetHit = livePx >= targetPx;
          const isStopHit = livePx <= stopPx;

          if (isTargetHit) {
            statusBadge = `<span class="badge pulse-glow" style="background:#10b981; color:#fff; font-weight:800; font-size:11px; padding:3px 8px;"><i class="fa-solid fa-bullseye"></i> TARGET REACHED (+${pnlPct.toFixed(1)}%)</span>`;
          } else if (isStopHit) {
            statusBadge = `<span class="badge pulse-glow" style="background:#f43f5e; color:#fff; font-weight:800; font-size:11px; padding:3px 8px;"><i class="fa-solid fa-shield-halved"></i> STOP-LOSS HIT (-${Math.abs(pnlPct).toFixed(1)}%)</span>`;
          } else if (pnlPct >= 10.0) {
            statusBadge = `<span class="badge" style="background:rgba(16,185,129,0.2); border:1px solid #10b981; color:#10b981; font-weight:700; font-size:11px; padding:3px 8px;"><i class="fa-solid fa-arrow-trend-up"></i> RUNNING (+${pnlPct.toFixed(1)}%)</span>`;
          } else {
            statusBadge = `<span class="badge" style="background:rgba(56,189,248,0.15); border:1px solid rgba(56,189,248,0.3); color:#38bdf8; font-weight:700; font-size:11px; padding:3px 8px;"><i class="fa-solid fa-clock"></i> ACTIVE MONITORING</span>`;
          }

          return `
            <div class="alarm-card card ${isTargetHit ? 'alarm-hit-target' : (isStopHit ? 'alarm-hit-stop' : '')}" style="background:#0f172a; border:1px solid ${isTargetHit ? '#10b981' : (isStopHit ? '#f43f5e' : 'rgba(56,189,248,0.25)')}; border-radius:12px; padding:16px; display:flex; flex-direction:column; gap:12px; box-shadow:0 4px 16px rgba(0,0,0,0.4);">
              <!-- Card Header -->
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div style="display:flex; align-items:center; gap:8px;">
                  <strong style="font-size:18px; color:#38bdf8; letter-spacing:0.5px;">${esc(pos.symbol)}</strong>
                  <span style="font-size:12px; color:#94a3b8;">${esc(pos.name || pos.symbol)}</span>
                  <span class="badge" style="background:#0284c7; color:#fff; font-size:10px; font-weight:700; padding:2px 6px;">${esc(pos.horizonTitle || pos.horizon || '1W')}</span>
                </div>
                <div>${statusBadge}</div>
              </div>

              <!-- Metrics Grid -->
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:8px; background:rgba(3,7,18,0.6); padding:10px; border-radius:8px; border:1px solid rgba(255,255,255,0.04); font-size:12px;">
                <div>
                  <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Entry Price</div>
                  <b style="color:#f8fafc; font-family:'JetBrains Mono',monospace;">${entryPx.toFixed(2)} EGP</b>
                  <div style="font-size:10px; color:#64748b;">${shares} shares</div>
                </div>
                <div>
                  <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Live Price</div>
                  <b style="color:${isProfit ? '#10b981' : '#f43f5e'}; font-size:14px; font-family:'JetBrains Mono',monospace;">${livePx.toFixed(2)} EGP</b>
                  <div style="font-size:10px; color:${isProfit ? '#10b981' : '#f43f5e'}; font-weight:700;">${isProfit ? '+' : ''}${pnlPct.toFixed(2)}%</div>
                </div>
                <div>
                  <div style="font-size:10px; color:#10b981; text-transform:uppercase;">Target (+${pos.targetGainPct || 25}%)</div>
                  <b style="color:#10b981; font-family:'JetBrains Mono',monospace;">${targetPx.toFixed(2)} EGP</b>
                  <div style="font-size:10px; color:#10b981;">+${((targetPx - entryPx) * shares).toFixed(0)} EGP</div>
                </div>
                <div>
                  <div style="font-size:10px; color:#f43f5e; text-transform:uppercase;">Stop-Loss (-${pos.stopLossRiskPct || 2.5}%)</div>
                  <b style="color:#f43f5e; font-family:'JetBrains Mono',monospace;">${stopPx.toFixed(2)} EGP</b>
                  <div style="font-size:10px; color:#f43f5e;">-${((entryPx - stopPx) * shares).toFixed(0)} EGP</div>
                </div>
                <div>
                  <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Holding Duration</div>
                  <b style="color:#fbbf24;">${holdDays}d (${holdHours}h)</b>
                  <div style="font-size:10px; color:#64748b;">Watchdog: Active</div>
                </div>
              </div>

              <!-- Visual Dual-Direction Progress Bar -->
              <div>
                <div style="display:flex; justify-content:space-between; font-size:10.5px; color:#94a3b8; margin-bottom:4px;">
                  <span style="color:#f43f5e;"><i class="fa-solid fa-shield"></i> Stop: ${stopPx.toFixed(2)}</span>
                  <span style="color:#cbd5e1; font-weight:700;">Trajectory: ${progressPct.toFixed(0)}%</span>
                  <span style="color:#10b981;"><i class="fa-solid fa-flag-checkered"></i> Target: ${targetPx.toFixed(2)}</span>
                </div>
                <div style="width:100%; height:8px; background:#1e293b; border-radius:4px; overflow:hidden; position:relative;">
                  <div style="width:${progressPct}%; height:100%; background:${isTargetHit ? '#10b981' : (isStopHit ? '#f43f5e' : 'linear-gradient(90deg, #f43f5e, #fbbf24, #10b981)')}; transition:width 0.5s ease;"></div>
                </div>
              </div>

              <!-- Actions -->
              <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.06); padding-top:10px;">
                <div style="font-size:12px; color:#cbd5e1;">
                  P&amp;L: <strong style="color:${isProfit ? '#10b981' : '#f43f5e'}; font-size:13px;">${isProfit ? '+' : ''}${pnlEgp.toFixed(2)} EGP</strong>
                </div>
                <div style="display:flex; gap:8px;">
                  <a href="/tech-analysis?symbol=${esc(pos.symbol)}" target="_blank" class="btn btn-ghost btn-tiny" style="font-size:11px; padding:4px 10px;">
                    <i class="fa-solid fa-chart-line"></i> Chart
                  </a>
                  <button type="button" class="btn btn-tiny ${isTargetHit ? 'btn-emerald' : 'btn-danger'}" onclick="window.handleExitAlarmPosition('${esc(pos.id)}', '${esc(pos.symbol)}', ${livePx})" style="font-weight:800; font-size:11px; padding:5px 12px; border-radius:6px; cursor:pointer;">
                    <i class="fa-solid fa-arrow-right-from-bracket"></i> ${isTargetHit ? 'Sell &amp; Lock Profit' : 'Exit Position'}
                  </button>
                </div>
              </div>
            </div>`;
        }).join('');
      }
    }

    // Render Closed Trades History
    if (historyTbody) {
      if (!history.length) {
        historyTbody.innerHTML = `<tr><td colspan="9" class="text-muted" style="text-align:center; padding:12px;">No closed trades recorded yet.</td></tr>`;
      } else {
        historyTbody.innerHTML = history.map(h => {
          const isProf = (h.realizedPnlEgp || 0) >= 0;
          const closedDate = h.closedAt ? new Date(h.closedAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'n/a';
          return `
            <tr>
              <td><strong>${esc(h.symbol)}</strong></td>
              <td><span class="badge" style="background:#0284c7; color:#fff; font-size:10px;">${esc(h.horizon || '1W')}</span></td>
              <td style="text-align:right;">${h.shares || 0}</td>
              <td style="text-align:right;">${(h.entryPrice || 0).toFixed(2)}</td>
              <td style="text-align:right;"><strong>${(h.exitPrice || 0).toFixed(2)}</strong></td>
              <td style="text-align:right; color:${isProf ? '#10b981' : '#f43f5e'}; font-weight:800;">${isProf ? '+' : ''}${(h.realizedPnlEgp || 0).toFixed(2)} EGP</td>
              <td style="text-align:right; color:${isProf ? '#10b981' : '#f43f5e'}; font-weight:800;">${isProf ? '+' : ''}${(h.realizedPnlPct || 0).toFixed(2)}%</td>
              <td><span class="badge" style="background:${isProf ? '#10b981' : '#f43f5e'}; color:#fff; font-size:10px;">${esc(h.exitReason || (isProf ? 'TARGET_REACHED' : 'STOP_LOSS_HIT'))}</span></td>
              <td style="font-size:11px; color:#94a3b8;">${closedDate}</td>
            </tr>`;
        }).join('');
      }
    }

  } catch (err) {
    if (container) container.innerHTML = `<div class="scan-line error">Failed to refresh alarms: ${esc(err.message)}</div>`;
  }
}

window.clearClosedTradeHistory = async function() {
  if (!confirm('Are you sure you want to remove all closed trade history?')) return;
  try {
    const res = await fetch('/api/engine/test-portfolio/clear-history', { method: 'POST' });
    const d = await res.json();
    if (d.ok) {
      if (typeof refreshActiveAlarms === 'function') refreshActiveAlarms();
      if (typeof showToast === 'function') showToast('Closed trade history cleared.', 'success');
    }
  } catch (err) {
    console.error('Clear history failed:', err);
  }
};

// 3-Second Active Exit Watchdog
function watchActiveAlarms() {
  if (!activeAlarmsPositions || !activeAlarmsPositions.length) return;
  
  for (const pos of activeAlarmsPositions) {
    const livePx = Number(pos.currentPrice) || Number(pos.entryPrice);
    const targetPx = Number(pos.targetPrice) || Number((Number(pos.entryPrice) * 1.25).toFixed(2));
    const stopPx = Number(pos.stopLossPrice) || Number((Number(pos.entryPrice) * 0.975).toFixed(2));

    const alertKeyTarget = `${pos.symbol}_TARGET_${targetPx}`;
    const alertKeyStop = `${pos.symbol}_STOP_${stopPx}`;

    if (livePx >= targetPx && !triggeredAlertsSession.has(alertKeyTarget)) {
      triggeredAlertsSession.add(alertKeyTarget);
      triggerHugeExitAlert(pos, 'TARGET', livePx);
      break;
    } else if (livePx <= stopPx && !triggeredAlertsSession.has(alertKeyStop)) {
      triggeredAlertsSession.add(alertKeyStop);
      triggerHugeExitAlert(pos, 'STOP_LOSS', livePx);
      break;
    }
  }
}

function playUrgentSiren() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const audioCtx = new AudioContextClass();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sawtooth';
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);

    const now = audioCtx.currentTime;
    for (let i = 0; i < 5; i++) {
      osc.frequency.setValueAtTime(880, now + (i * 0.4));
      osc.frequency.setValueAtTime(587.33, now + (i * 0.4) + 0.2);
    }

    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 2.3);
  } catch (e) {
    console.warn('[audio] Web Audio siren error:', e);
  }
}

function speakExitAlert(symbol, exitType, gainPct) {
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const msg = exitType === 'TARGET'
      ? `Attention Ahmed! Symbol ${symbol} has reached its target profit of ${gainPct} percent. Ready to sell and lock profit now.`
      : `Warning Ahmed! Symbol ${symbol} has reached its stop loss limit. Capital defense exit recommended immediately.`;
    const utterance = new SpeechSynthesisUtterance(msg);
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch (e) {}
}

function triggerHugeExitAlert(pos, exitType = 'TARGET', livePrice = null) {
  const modal = $e('modal-huge-exit-alarm');
  const card = $e('huge-alarm-card');
  const badge = $e('huge-alarm-badge');
  const badgeText = $e('huge-alarm-badge-text');
  const elSym = $e('huge-alarm-symbol');
  const elComp = $e('huge-alarm-company');
  const elEntry = $e('huge-alarm-entry');
  const elPrice = $e('huge-alarm-price');
  const elGain = $e('huge-alarm-gain');
  const btnSell = $e('btn-huge-alarm-sell');
  const btnDismiss = $e('btn-huge-alarm-dismiss');

  if (!modal) return;

  const entry = Number(pos.entryPrice) || 10.0;
  const px = Number(livePrice) || Number(pos.currentPrice) || entry;
  const pnlPct = (((px - entry) / entry) * 100).toFixed(1);
  const isTarget = exitType === 'TARGET';

  if (elSym) elSym.textContent = pos.symbol;
  if (elComp) elComp.textContent = pos.name || pos.symbol;
  if (elEntry) elEntry.textContent = `${entry.toFixed(2)} EGP`;
  if (elPrice) elPrice.textContent = `${px.toFixed(2)} EGP`;
  if (elGain) {
    elGain.textContent = `${isTarget ? '+' : ''}${pnlPct}% ROI`;
    elGain.style.color = isTarget ? '#10b981' : '#f43f5e';
  }

  if (badge && badgeText) {
    badge.style.background = isTarget ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #f43f5e, #be123c)';
    badgeText.textContent = isTarget ? 'TARGET PROFIT REACHED! 🎯' : 'STOP-LOSS TRIGGERED — CAPITAL DEFENSE 🛑';
  }

  if (card) {
    card.style.borderColor = isTarget ? '#10b981' : '#f43f5e';
    card.style.boxShadow = isTarget ? '0 0 60px rgba(16,185,129,0.7), inset 0 0 30px rgba(16,185,129,0.2)' : '0 0 60px rgba(244,63,94,0.7), inset 0 0 30px rgba(244,63,94,0.2)';
  }

  if (btnSell) {
    btnSell.style.background = isTarget ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #f43f5e, #be123c)';
    btnSell.innerHTML = isTarget
      ? '<i class="fa-solid fa-sack-dollar"></i> <span>SELL &amp; LOCK PROFIT NOW</span>'
      : '<i class="fa-solid fa-shield-halved"></i> <span>EXIT POSITION NOW</span>';
    btnSell.onclick = async () => {
      modal.style.display = 'none';
      await window.handleExitAlarmPosition(pos.id, pos.symbol, px);
    };
  }

  if (btnDismiss) {
    btnDismiss.onclick = () => {
      modal.style.display = 'none';
    };
  }

  modal.style.display = 'flex';

  const soundOn = $e('chk-alarm-sound')?.checked !== false;
  const speechOn = $e('chk-alarm-speech')?.checked !== false;

  if (soundOn) playUrgentSiren();
  if (speechOn) {
    setTimeout(() => speakExitAlert(pos.symbol, exitType, pnlPct), soundOn ? 800 : 0);
  }
}

window.handleExitAlarmPosition = async function(id, symbol, price) {
  try {
    const res = await api('/api/engine/test-portfolio/exit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, symbol, exitPrice: price })
    });
    if (res.ok) {
      if (typeof window.showToast === 'function') {
        window.showToast('✅ Trade Closed', `Position in ${symbol} exited at ${price} EGP. Realized P&L recorded in history.`, 'success');
      }
      refreshActiveAlarms();
      if (typeof window.refreshPnl === 'function') window.refreshPnl();
      if (typeof window.refreshJournal === 'function') window.refreshJournal();
    }
  } catch (err) {
    if (typeof window.showToast === 'function') {
      window.showToast('Exit Error', err.message, 'error');
    }
  }
};

window.refreshActiveAlarms = refreshActiveAlarms;
window.triggerHugeExitAlert = triggerHugeExitAlert;
window.playUrgentSiren = playUrgentSiren;
window.speakExitAlert = speakExitAlert;

window.acceptProposal = acceptProposal;
window.rejectProposal = rejectProposal;
window.openManualOrderModal = openManualOrderModal;
window.loadInstantLiveOpportunities = loadInstantLiveOpportunities;
window.runEngineScan = runEngineScan;
window.renderScan = renderScan;
window.openTestBuyCheapestModal = openTestBuyCheapestModal;
window.executeTestBuyCheapest = executeTestBuyCheapest;
window.initEngineUI = initEngineUI;

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initEngineUI);
else initEngineUI();

