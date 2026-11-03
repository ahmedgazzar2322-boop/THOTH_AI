'use strict';

let currentUser = 'Youssef';

function $(id) {
  return document.getElementById(id);
}

function formatEGP(val) {
  const num = Number(val) || 0;
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' EGP';
}

function formatDate(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function loadSummary() {
  try {
    const res = await fetch(`/api/expenses/summary?user=${currentUser}`).then(r => r.json()).catch(() => null);
    if (!res || !res.ok) return;

    const kpis = res.kpis || {};
    const wallet = res.wallet || {};

    const elNet = $('val-net-balance');
    if (elNet) {
      elNet.textContent = formatEGP(kpis.currentBalance);
      elNet.className = 'kpi-val ' + (kpis.currentBalance >= 0 ? 'green' : 'red');
    }
    if ($('val-initial-capital')) $('val-initial-capital').textContent = formatEGP(kpis.initialCapital);
    if ($('val-total-income')) $('val-total-income').textContent = '+' + formatEGP(kpis.totalIncome);
    if ($('val-total-expenses')) $('val-total-expenses').textContent = '-' + formatEGP(kpis.totalExpenses);
    if ($('val-savings-rate')) $('val-savings-rate').textContent = (kpis.savingsRate || 0) + '%';
    if ($('val-daily-burn')) $('val-daily-burn').textContent = formatEGP(kpis.dailyBurnRate) + '/day';
    if ($('stat-tx-count')) $('stat-tx-count').textContent = (kpis.transactionCount || 0) + ' Records';
    if ($('active-user-name')) $('active-user-name').textContent = res.user || currentUser;

    renderTransactions(res.recentTransactions || [], res.categories || []);
    renderAccounts(res.accounts || []);
    renderCategoryBreakdown(res.categoryBreakdown || []);
  } catch (err) {
    console.error('[Expenses UI] Error loading summary:', err);
  }
}

function renderTransactions(transactions, categories) {
  const listEl = $('tx-list');
  if (!transactions || !transactions.length) {
    listEl.innerHTML = `
      <div style="text-align:center; padding:30px; color:var(--text-dim);">
        <i class="fa-solid fa-folder-open" style="font-size:32px; margin-bottom:10px;"></i>
        <p>No transactions recorded yet. Click "Add Money" or "Withdraw" to record your cash flow.</p>
      </div>`;
    return;
  }

  listEl.innerHTML = transactions.map((t) => {
    const isIncome = t.type === 'INCOME';
    const isReset = t.type === 'CAPITAL_RESET';
    const cat = categories.find(c => c.id === t.category) || { name: t.category, icon: 'fa-asterisk', color: '#94a3b8' };

    let iconBg = isIncome ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)';
    let iconColor = isIncome ? '#10b981' : '#ef4444';
    if (isReset) { iconBg = 'rgba(56,189,248,0.15)'; iconColor = '#38bdf8'; }

    return `
      <div class="tx-row" data-id="${t.id}">
        <div class="tx-left">
          <div class="tx-icon-box" style="background:${iconBg}; color:${iconColor};">
            <i class="fa-solid ${cat.icon || (isIncome ? 'fa-arrow-down' : 'fa-arrow-up')}"></i>
          </div>
          <div>
            <div class="tx-title">${t.note || cat.name}</div>
            <div class="tx-meta">${formatDate(t.date)} • <span style="color:${cat.color};">${cat.name}</span> • Account: <b>${t.account}</b></div>
          </div>
        </div>
        <div class="tx-right">
          <div class="tx-amount ${isIncome ? 'income' : 'expense'}">
            ${isIncome ? '+' : (isReset ? '' : '-')}${formatEGP(t.amount)}
          </div>
          ${!isReset ? `<button type="button" class="btn-delete-tx" onclick="deleteTx('${t.id}')" title="Delete Transaction"><i class="fa-solid fa-trash-can"></i> Delete</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderAccounts(accounts) {
  const container = $('accounts-list');
  if (!accounts || !accounts.length) return;

  const icons = {
    bank: 'fa-building-columns',
    cash: 'fa-money-bill-wave',
    digital: 'fa-mobile-screen',
    broker: 'fa-chart-line'
  };

  container.innerHTML = accounts.map(a => `
    <div class="account-tile">
      <div class="account-info">
        <i class="fa-solid ${icons[a.type] || 'fa-wallet'}" style="color:var(--accent);"></i>
        <span>${a.name}</span>
      </div>
      <div class="account-balance">${formatEGP(a.balance)}</div>
    </div>
  `).join('');
}

function renderCategoryBreakdown(breakdown) {
  const container = $('categories-breakdown');
  if (!breakdown || !breakdown.length) {
    container.innerHTML = '<div style="text-align:center; padding:20px; color:var(--text-dim); font-size:12px;">No categorized expenses yet.</div>';
    return;
  }

  container.innerHTML = breakdown.slice(0, 6).map(c => `
    <div class="cat-row">
      <div class="cat-head">
        <span><i class="fa-solid ${c.icon}" style="color:${c.color}; margin-right:4px;"></i> ${c.name}</span>
        <strong>${formatEGP(c.amount)} (${c.percentage}%)</strong>
      </div>
      <div class="cat-bar-wrap">
        <div class="cat-bar-fill" style="width:${Math.min(100, c.percentage)}%; background:${c.color};"></div>
      </div>
    </div>
  `).join('');
}

window.deleteTx = async function(id) {
  if (!confirm('Are you sure you want to delete this transaction? It will automatically adjust your balance.')) return;
  try {
    const res = await fetch('/api/expenses/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, username: currentUser })
    }).then(r => r.json());

    if (res && res.ok) {
      loadSummary();
    } else {
      alert(res?.error || 'Failed to delete transaction.');
    }
  } catch (err) {
    alert('Error deleting transaction: ' + err.message);
  }
};

// Modal Triggers
$('btn-open-deposit')?.addEventListener('click', () => {
  $('modal-deposit').style.display = 'flex';
  $('dep-amount')?.focus();
});

$('btn-open-withdraw')?.addEventListener('click', () => {
  $('modal-withdraw').style.display = 'flex';
  $('wth-amount')?.focus();
});

$('btn-open-capital')?.addEventListener('click', () => {
  $('modal-capital').style.display = 'flex';
  $('cap-amount')?.focus();
});

// Submit Deposit
$('form-deposit')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const amount = $('dep-amount')?.value;
  const account = $('dep-account')?.value;
  const category = $('dep-category')?.value;
  const note = $('dep-note')?.value;

  try {
    const res = await fetch('/api/expenses/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'INCOME', amount, account, category, note, username: currentUser })
    }).then(r => r.json());

    if (res && res.ok) {
      $('modal-deposit').style.display = 'none';
      $('form-deposit').reset();
      loadSummary();
    } else {
      alert(res?.error || 'Failed to add deposit.');
    }
  } catch (err) {
    alert('Error adding deposit: ' + err.message);
  }
});

// Submit Withdraw / Expense
$('form-withdraw')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const amount = $('wth-amount')?.value;
  const account = $('wth-account')?.value;
  const category = $('wth-category')?.value;
  const note = $('wth-note')?.value;

  try {
    const res = await fetch('/api/expenses/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'EXPENSE', amount, account, category, note, username: currentUser })
    }).then(r => r.json());

    if (res && res.ok) {
      $('modal-withdraw').style.display = 'none';
      $('form-withdraw').reset();
      loadSummary();
    } else {
      alert(res?.error || 'Failed to add expense.');
    }
  } catch (err) {
    alert('Error adding expense: ' + err.message);
  }
});

// Submit Capital Reset
$('form-capital')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const amount = $('cap-amount')?.value;
  const currency = $('cap-currency')?.value;

  try {
    const res = await fetch('/api/expenses/capital', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, currency, username: currentUser })
    }).then(r => r.json());

    if (res && res.ok) {
      $('modal-capital').style.display = 'none';
      loadSummary();
    } else {
      alert(res?.error || 'Failed to save starting capital.');
    }
  } catch (err) {
    alert('Error setting capital: ' + err.message);
  }
});

// Export PDF Statement
$('btn-export-pdf')?.addEventListener('click', () => {
  window.open(`/api/expenses/export/pdf?user=${currentUser}`, '_blank');
});

// Initial load
loadSummary();
