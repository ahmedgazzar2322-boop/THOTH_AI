'use strict';

/**
 * connect.js
 * 
 * Logic for the standalone Thndr Onboarding & Session Relay Portal
 */

let selectedUser = null;
let currentStep = 1;

function $(id) {
  return document.getElementById(id);
}

let pollInterval = null;
let countdownInterval = null;

function clearTimers() {
  if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
  if (countdownInterval) { clearInterval(countdownInterval); countdownInterval = null; }
}

function setStep(step) {
  currentStep = step;
  clearTimers();
  const step3b = $('step-view-3b');
  if (step3b) step3b.style.display = 'none';

  [1, 2, 3, 4].forEach((s) => {
    const view = $(`step-view-${s}`);
    const node = $(`step-node-${s}`);
    if (view) view.style.display = s === step ? 'block' : 'none';
    if (node) {
      node.classList.toggle('active', s === step);
      node.classList.toggle('completed', s < step);
    }
  });
}

async function loadProfiles() {
  const container = $('user-selection-list');
  try {
    const res = await fetch('/api/portal/users').then(r => r.json()).catch(() => null);
    if (!res || !res.ok || !Array.isArray(res.users)) {
      container.innerHTML = '<div class="notice-box">Default profile active: Ahmed</div>';
      selectedUser = 'Ahmed';
      return;
    }

    container.innerHTML = res.users.map((u, i) => {
      const isFirst = i === 0;
      if (isFirst && !selectedUser) selectedUser = u.username;
      const isLinked = !!u.isLinked;
      return `
        <div class="user-pill-option ${isFirst ? 'selected' : ''}" data-username="${u.username}">
          <div style="display:flex; align-items:center; gap:10px;">
            <div style="width:10px; height:10px; border-radius:50%; background:${u.color || '#38bdf8'};"></div>
            <div>
              <div style="font-weight:800; font-size:13px; color:#ffffff;">${u.displayName || u.username}</div>
              <div style="font-size:11px; color:#94a3b8;">@${u.username} • ${u.role === 'admin' ? 'Primary' : 'Trader'}</div>
            </div>
          </div>
          <span class="status-badge ${isLinked ? 'status-connected' : 'status-unlinked'}">
            ${isLinked ? '<i class="fa-solid fa-check"></i> Linked' : '<i class="fa-solid fa-link-slash"></i> Unlinked'}
          </span>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.user-pill-option').forEach((el) => {
      el.addEventListener('click', () => {
        container.querySelectorAll('.user-pill-option').forEach(x => x.classList.remove('selected'));
        el.classList.add('selected');
        selectedUser = el.dataset.username;
        $('input-new-user-name').value = '';
      });
    });
  } catch (e) {
    container.innerHTML = '<div class="notice-box">Unable to fetch profiles. You can enter a name below.</div>';
  }
}

// Step 1 -> Step 2
$('btn-goto-step-2')?.addEventListener('click', async () => {
  const newName = $('input-new-user-name')?.value?.trim();
  if (newName) {
    // Create new profile
    try {
      const createRes = await fetch('/api/users/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: newName, displayName: newName })
      }).then(r => r.json()).catch(() => null);

      if (createRes && createRes.ok) {
        selectedUser = createRes.user.username;
      } else {
        selectedUser = newName;
      }
    } catch {
      selectedUser = newName;
    }
  }

  if (!selectedUser) {
    alert('Please select or enter a trader profile.');
    return;
  }

  $('step2-target-profile').textContent = selectedUser;
  setStep(2);
  $('input-thndr-phone')?.focus();
});

// Step 2 -> Request OTP
$('btn-request-otp')?.addEventListener('click', async () => {
  const email = ($('input-thndr-email')?.value || $('input-thndr-phone')?.value || '').trim();
  if (!email || !email.includes('@')) {
    alert('Please enter a valid Thndr registered email address (e.g. ah2100742@gmail.com).');
    return;
  }

  const btn = $('btn-request-otp');
  const btnText = $('btn-request-otp-text');
  btn.disabled = true;
  btnText.innerHTML = '<span class="spinner"></span> Launching Headless Session on Pi...';

  try {
    btnText.innerHTML = '<span class="spinner"></span> Initializing session and sending code...';

    // Submit Email to trigger Thndr OTP (starts session automatically if needed)
    const res = await fetch('/api/portal/thndr/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: selectedUser, email })
    }).then(r => r.json()).catch(() => null);

    if (res && res.ok) {
      setStep(3);
      $('input-thndr-otp')?.focus();
    } else {
      alert(res?.error || 'Failed to trigger OTP. Please ensure Thndr login is accessible.');
    }
  } catch (err) {
    alert('Error connecting to Raspberry Pi: ' + err.message);
  } finally {
    btn.disabled = false;
    btnText.textContent = 'Send 6-Digit Verification Code';
  }
});

// Step 3 -> Verify OTP & Fetch 2FA Number Matching
$('btn-verify-otp')?.addEventListener('click', async () => {
  const otp = $('input-thndr-otp')?.value?.trim();
  if (!otp || otp.length < 4) {
    alert('Please enter the verification code received via SMS/Email.');
    return;
  }

  const btn = $('btn-verify-otp');
  const btnText = $('btn-verify-otp-text');
  btn.disabled = true;
  btnText.innerHTML = '<span class="spinner"></span> Verifying OTP &amp; Fetching 2FA Number...';

  try {
    const res = await fetch('/api/portal/thndr/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: selectedUser, otp })
    }).then(r => r.json()).catch(() => null);

    if (res && res.ok) {
      const matchNum = res.matchNumber || '--';
      const matchEl = $('portal-match-number');
      if (matchEl) matchEl.textContent = matchNum;

      // Show Step 3b (In-App Matching Screen)
      const step3 = $('step-view-3');
      const step3b = $('step-view-3b');
      if (step3) step3.style.display = 'none';
      if (step3b) step3b.style.display = 'block';

      // Start 60s countdown timer
      let secondsLeft = 60;
      const timerEl = $('portal-countdown-timer');
      if (countdownInterval) clearInterval(countdownInterval);
      countdownInterval = setInterval(() => {
        secondsLeft--;
        if (timerEl) timerEl.textContent = secondsLeft;
        if (secondsLeft <= 0) {
          clearInterval(countdownInterval);
          countdownInterval = null;
        }
      }, 1000);

      // Start polling Raspberry Pi for mobile app approval
      if (pollInterval) clearInterval(pollInterval);
      pollInterval = setInterval(async () => {
        try {
          const pollRes = await fetch(`/api/portal/thndr/poll-approval/${selectedUser}`).then(r => r.json()).catch(() => null);
          if (pollRes && pollRes.ok && pollRes.completed) {
            clearTimers();
            if (step3b) step3b.style.display = 'none';
            const finalProfile = $('final-profile-name');
            if (finalProfile) finalProfile.textContent = selectedUser;
            const finalDisplay = $('final-profile-display');
            if (finalDisplay) finalDisplay.textContent = selectedUser;
            setStep(4);
          }
        } catch (_) {}
      }, 1500);

    } else {
      alert(res?.error || 'OTP verification failed. Please re-check the code or request a new one.');
    }
  } catch (err) {
    alert('Error verifying OTP on Raspberry Pi: ' + err.message);
  } finally {
    btn.disabled = false;
    btnText.textContent = 'Verify & Fetch 2FA Number';
  }
});

// Auto-advance OTP input on Enter key
$('input-thndr-otp')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    $('btn-verify-otp')?.click();
  }
});

$('input-thndr-phone')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    $('btn-request-otp')?.click();
  }
});

// Reset session and start fresh login
$('btn-connect-reset-relogin')?.addEventListener('click', async () => {
  if (!confirm(`Reset all saved session tokens for ${selectedUser || 'Ahmed'} and start a fresh login?`)) return;
  const btn = $('btn-connect-reset-relogin');
  if (btn) btn.disabled = true;
  try {
    const res = await fetch('/api/portal/thndr/reset-and-relogin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: selectedUser || 'Ahmed' })
    }).then(r => r.json()).catch(() => null);

    if (res && res.ok) {
      alert('Session reset successfully! Enter your email or mobile to sign in fresh.');
      setStep(2);
    } else {
      alert(res?.error || 'Failed to reset session');
    }
  } catch (err) {
    alert('Reset error: ' + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
});

// Initialize on page load
loadProfiles();
