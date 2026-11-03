/**
 * Sabeq Landing Page Controller
 * Zero-inline script compliance for strict Content Security Policy (CSP Level 3)
 */
(function() {
  'use strict';

  // 0. Parse SSR Hydration Data (non-executable JSON)
  try {
    const el = document.getElementById('__SSR_HYDRATION__');
    if (el && el.textContent) {
      window.__SSR_DATA__ = JSON.parse(el.textContent);
    }
  } catch (_) {}

  // 1. Remove all data and telemetry output from developer console
  try {
    const noop = function() {};
    window.console.log = noop;
    window.console.info = noop;
    window.console.debug = noop;
    window.console.dir = noop;
    window.console.dirxml = noop;
    window.console.table = noop;
    window.console.trace = noop;
  } catch (_) {}

  // 2. Meta Pixel & Advanced Attribution Tracking
  let pixelLoaded = false;

  function getMetaAdvancedMatchData(raw = {}) {
    try {
      const d = {};
      const email = (raw.email || raw.em || '').trim().toLowerCase();
      let phone = (raw.phone || raw.ph || raw.mobile || '').toString().replace(/[^0-9]/g, '');
      if (phone.startsWith('0020')) phone = phone.slice(2);
      if (!phone.startsWith('20') && (phone.startsWith('010') || phone.startsWith('011') || phone.startsWith('012') || phone.startsWith('015'))) {
        phone = '20' + phone.slice(1);
      } else if (phone.length === 10 && (phone.startsWith('10') || phone.startsWith('11') || phone.startsWith('12') || phone.startsWith('15'))) {
        phone = '20' + phone;
      }
      const fullName = (raw.displayName || raw.name || raw.fullName || '').trim();
      let fn = (raw.fn || raw.firstName || '').trim().toLowerCase();
      let ln = (raw.ln || raw.lastName || raw.surname || '').trim().toLowerCase();
      if (fullName && (!fn || !ln)) {
        const parts = fullName.split(/\s+/);
        fn = fn || (parts[0] || '').toLowerCase();
        ln = ln || (parts.slice(1).join(' ') || parts[0] || '').toLowerCase();
      }
      if (email) d.em = email;
      if (phone) d.ph = phone;
      if (fn) d.fn = fn;
      if (ln) d.ln = ln;
      if (raw.id || raw.uid) d.external_id = String(raw.id || raw.uid);
      return d;
    } catch (_) { return {}; }
  }

  function initMetaPixel() {
    if (pixelLoaded) return;
    pixelLoaded = true;

    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)}(window, document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');

    let initMatchData = {};
    try {
      const uStr = localStorage.getItem('sabeq_user') || localStorage.getItem('scanner_user');
      if (uStr) initMatchData = getMetaAdvancedMatchData(JSON.parse(uStr));
    } catch (_) {}

    if (Object.keys(initMatchData).length > 0) {
      fbq('init', '2341635746576585', initMatchData);
    } else {
      fbq('init', '2341635746576585');
    }
    fbq('track', 'PageView');
  }

  initMetaPixel();

  window.syncMetaUserData = function(user) {
    if (!user) return;
    if (!pixelLoaded) initMetaPixel();
    const data = getMetaAdvancedMatchData(user);
    if (Object.keys(data).length > 0 && typeof fbq === 'function') {
      fbq('init', '2341635746576585', data);
    }
  };

  document.addEventListener('change', function(e) {
    const t = e.target;
    if (!t || !t.value) return;
    const v = t.value.trim();
    const n = (t.name || t.id || t.type || '').toLowerCase();
    if (n.includes('email') && v.includes('@')) {
      window.syncMetaUserData({ email: v });
    } else if (n.includes('phone') || n.includes('tel') || n.includes('mobile')) {
      window.syncMetaUserData({ phone: v });
    } else if (n.includes('name')) {
      window.syncMetaUserData({ name: v });
    }
  }, true);

  // 3. UI Controls (Mobile Drawer, Instapay, Auth Display, Cookies)
  function toggleMobileDrawer(open) {
    const drawer = document.getElementById('mobileDrawer');
    const overlay = document.getElementById('mobileDrawerOverlay');
    if (!drawer || !overlay) return;
    if (open) {
      drawer.classList.add('open');
      overlay.classList.add('open');
      document.body.style.overflow = 'hidden';
    } else {
      drawer.classList.remove('open');
      overlay.classList.remove('open');
      document.body.style.overflow = '';
    }
  }
  window.toggleMobileDrawer = toggleMobileDrawer;

  function copyInstapayPhone(btn) {
    const phone = '01100093333';
    navigator.clipboard.writeText(phone).then(() => {
      if (btn) {
        const original = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-check" style="color:var(--profit);"></i> Copied';
        setTimeout(() => { btn.innerHTML = original; }, 2000);
      }
    }).catch(() => {
      prompt('Official InstaPay Number:', phone);
    });
  }
  window.copyInstapayPhone = copyInstapayPhone;

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
  window.escapeHtml = escapeHtml;

  function checkUserAuth() {
    const token = localStorage.getItem('sabeq_token') || localStorage.getItem('scanner_token');
    if (token) {
      try {
        const parts = token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
          const name = payload.displayName || payload.username || 'Authorized User';
          const isDev = (!payload.authProvider || payload.authProvider === 'local') && (
            payload.uid === 'client_dev_ahmed_hussein' ||
            payload.id === 'client_dev_ahmed_hussein' ||
            (payload.email && payload.email.toLowerCase() === 'ahmed@sabeq.org') ||
            (payload.username && payload.username.toLowerCase() === 'ahmed@sabeq.org')
          );
          
          const navActions = document.getElementById('navActions');
          if (navActions) {
            navActions.innerHTML = `
              ${isDev ? `<a href="/dashboard" class="btn btn-ghost" title="THOTH AI Dev Command Center" style="color:var(--text-secondary);"><i class="fa-solid fa-user-ninja"></i> <span>THOTH</span></a>` : ''}
              <a href="/terminal" class="btn btn-ghost" style="color:var(--accent);">
                <i class="fa-solid fa-user-check"></i>
                <span>${escapeHtml(name)}</span>
              </a>
              <a href="/terminal" class="btn btn-accent">
                <span>Sabeq Terminal</span>
                <i class="fa-solid fa-arrow-right" style="font-size:11px;"></i>
              </a>
            `;
          }

          const drawerActions = document.getElementById('drawerActions');
          if (drawerActions) {
            drawerActions.innerHTML = `
              ${isDev ? `<a href="/dashboard" class="btn btn-ghost drawer-btn" style="justify-content:center; color:var(--text-secondary); margin-bottom:6px;"><i class="fa-solid fa-user-ninja"></i> <span>THOTH AI Command</span></a>` : ''}
              <a href="/terminal" class="btn btn-ghost drawer-btn" style="color:var(--accent); justify-content:center; margin-bottom:6px;">
                <i class="fa-solid fa-user-check"></i>
                <span>${escapeHtml(name)}</span>
              </a>
              <a href="/terminal" class="btn btn-accent drawer-btn" style="justify-content:center;">
                <span>Open Sabeq Terminal</span>
                <i class="fa-solid fa-arrow-right" style="font-size:11px;"></i>
              </a>
            `;
          }

          const heroBtn = document.getElementById('heroBtnTerminal');
          if (heroBtn) {
            heroBtn.href = '/terminal';
            heroBtn.innerHTML = '<i class="fa-solid fa-chart-line"></i> <span>Open Sabeq Terminal</span>';
          }

          const bannerBtn = document.getElementById('bannerBtnTerminal');
          if (bannerBtn) {
            bannerBtn.href = '/terminal';
            bannerBtn.innerHTML = '<span>Open Sabeq Terminal</span> <i class="fa-solid fa-arrow-right"></i>';
          }

          const navTerminalLink = document.getElementById('navTerminalLink');
          if (navTerminalLink) {
            navTerminalLink.href = '/terminal';
            navTerminalLink.innerText = 'Sabeq Terminal →';
          }
        }
      } catch (_) {}
    }
  }
  window.checkUserAuth = checkUserAuth;

  function acceptCookies() {
    try { localStorage.setItem('sabeq_cookie_consent', 'accepted'); } catch (_) {}
    const b = document.getElementById('cookieConsentBanner');
    if (b) b.style.display = 'none';
  }
  window.acceptCookies = acceptCookies;

  function dismissCookies() {
    try { localStorage.setItem('sabeq_cookie_consent', 'dismissed'); } catch (_) {}
    const b = document.getElementById('cookieConsentBanner');
    if (b) b.style.display = 'none';
  }
  window.dismissCookies = dismissCookies;

  // DOM Event Wiring (replaces inline onclick)
  window.addEventListener('DOMContentLoaded', () => {
    requestAnimationFrame(() => {
      checkUserAuth();
    });

    // Close drawer on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') toggleMobileDrawer(false);
    });

    // Attach mobile navigation drawer listeners
    document.getElementById('mobileHamburgerBtn')?.addEventListener('click', () => toggleMobileDrawer(true));
    document.getElementById('mobileDrawerOverlay')?.addEventListener('click', () => toggleMobileDrawer(false));
    document.querySelectorAll('.drawer-close-btn, .drawer-nav-item, .drawer-btn').forEach(el => {
      el.addEventListener('click', () => toggleMobileDrawer(false));
    });

    // Attach cookie banner listeners
    document.getElementById('cookieAcceptBtn')?.addEventListener('click', acceptCookies);
    document.getElementById('cookieDismissBtn')?.addEventListener('click', dismissCookies);
  });

  // Show cookie banner if consent not yet given
  window.addEventListener('load', function() {
    setTimeout(function() {
      try {
        if (!localStorage.getItem('sabeq_cookie_consent')) {
          const b = document.getElementById('cookieConsentBanner');
          if (b) b.style.display = 'block';
        }
      } catch (_) {}
    }, 1500);
  });

  // Dynamic trade watchdog trigger if user has active trades
  (function() {
    try {
      if (localStorage.getItem('sabeq_user_tracked_trades') || localStorage.getItem('sabeq_token')) {
        const s = document.createElement('script');
        s.src = '/trade_watchdog.js';
        s.defer = true;
        document.body.appendChild(s);
      }
    } catch (_) {}
  })();
})();
