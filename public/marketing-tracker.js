/**
 * Sabeq Quantitative Intelligence — Universal Marketing Attribution & Conversion Engine
 * Integrates Meta Pixel (fbq), Google Ads / GA4 (gtag), and TikTok Pixel (ttq).
 * Captures and persists UTMs, fbclid, gclid, ttclid for 100% full-funnel attribution.
 */

(function(window, document) {
  'use strict';

  // Configuration IDs (Replace or populate dynamically)
  const TRACKING_CONFIG = {
    metaPixelId: '2341635746576585',
    gaMeasurementId: 'G-7BLJY0M8QF',
    googleAdsId: 'AW-SABEQ-EG',       // Can be updated with active AW-XXXXXX ID
    tiktokPixelId: 'TT-SABEQ-EG',      // Can be updated with active TikTok Pixel ID
    cookieDomain: window.location.hostname
  };

  const STORAGE_KEY_UTM = 'sabeq_attribution_params';
  const STORAGE_KEY_USER = 'sabeq_user_match_data';

  // ---------------------------------------------------------------------------
  // 1. UTM & Click ID Extraction & Persistence
  // ---------------------------------------------------------------------------
  function parseUrlParams() {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const params = {};
      const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ttclid'];
      
      let hasAttribution = false;
      keys.forEach(k => {
        if (urlParams.has(k)) {
          params[k] = urlParams.get(k);
          hasAttribution = true;
        }
      });

      if (hasAttribution) {
        params.capturedAt = Date.now();
        params.landingUrl = window.location.href;
        localStorage.setItem(STORAGE_KEY_UTM, JSON.stringify(params));

        // Also store first-party cookies for Meta (_fbc) if fbclid is present
        if (params.fbclid) {
          const creationTime = Date.now();
          const fbcVal = `fb.1.${creationTime}.${params.fbclid}`;
          document.cookie = `_fbc=${fbcVal}; path=/; max-age=7776000; domain=${window.location.hostname}; SameSite=Lax`;
        }
      }
    } catch (_) {}
  }

  function getStoredAttribution() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_UTM);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  // ---------------------------------------------------------------------------
  // 2. Advanced Match Normalizer (Email, Phone, Name)
  // ---------------------------------------------------------------------------
  function normalizeMatchData(raw = {}) {
    const d = {};
    const email = String(raw.email || raw.em || '').trim().toLowerCase();
    let phone = String(raw.phone || raw.ph || raw.mobile || '').replace(/[^0-9]/g, '');

    // Normalize Egyptian numbers to E.164: 201xxxxxxxxx
    if (phone.startsWith('0020')) phone = phone.slice(2);
    if (!phone.startsWith('20') && (phone.startsWith('010') || phone.startsWith('011') || phone.startsWith('012') || phone.startsWith('015'))) {
      phone = '20' + phone.slice(1);
    } else if (phone.length === 10 && (phone.startsWith('10') || phone.startsWith('11') || phone.startsWith('12') || phone.startsWith('15'))) {
      phone = '20' + phone;
    }

    const fullName = String(raw.displayName || raw.name || raw.fullName || '').trim();
    let fn = String(raw.fn || raw.firstName || '').trim().toLowerCase();
    let ln = String(raw.ln || raw.lastName || raw.surname || '').trim().toLowerCase();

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
    d.country = 'eg';

    return d;
  }

  // ---------------------------------------------------------------------------
  // 3. Platform SDK Initializers
  // ---------------------------------------------------------------------------
  function initMetaPixel(matchData = {}) {
    if (window.fbq) return;

    /* eslint-disable */
    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)}(window, document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */

    if (Object.keys(matchData).length > 0) {
      window.fbq('init', TRACKING_CONFIG.metaPixelId, matchData);
    } else {
      window.fbq('init', TRACKING_CONFIG.metaPixelId);
    }
  }

  function initGoogleTag() {
    if (window.gtag || !TRACKING_CONFIG.googleAdsId || TRACKING_CONFIG.googleAdsId.includes('SABEQ')) return;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', TRACKING_CONFIG.googleAdsId, { send_page_view: false });

    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${TRACKING_CONFIG.googleAdsId}`;
    document.head.appendChild(s);
  }

  function initTikTokPixel() {
    if (window.ttq || !TRACKING_CONFIG.tiktokPixelId || TRACKING_CONFIG.tiktokPixelId.includes('SABEQ')) return;

    /* eslint-disable */
    !function (w, d, t) {
      w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};
      ttq.load(TRACKING_CONFIG.tiktokPixelId);
    }(window, document, 'ttq');
    /* eslint-enable */
  }

  // ---------------------------------------------------------------------------
  // 4. Universal High-Level Tracking Facade
  // ---------------------------------------------------------------------------
  const SabeqTracker = {
    init: function() {
      parseUrlParams();

      let matchData = {};
      try {
        const u = localStorage.getItem('sabeq_user') || localStorage.getItem('scanner_user');
        if (u) matchData = normalizeMatchData(JSON.parse(u));
      } catch (_) {}

      initMetaPixel(matchData);
      initGoogleTag();
      initTikTokPixel();

      // Fire PageView immediately upon boot
      this.pageView();
    },

    updateUserMatch: function(userData) {
      if (!userData) return;
      const clean = normalizeMatchData(userData);
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(clean));
      if (typeof window.fbq === 'function') {
        window.fbq('init', TRACKING_CONFIG.metaPixelId, clean);
      }
      if (typeof window.ttq !== 'undefined' && typeof window.ttq.identify === 'function') {
        window.ttq.identify({
          email: clean.em,
          phone_number: clean.ph,
          external_id: clean.external_id
        });
      }
    },

    getAttribution: function() {
      return getStoredAttribution();
    },

    pageView: function() {
      if (typeof window.fbq === 'function') {
        window.fbq('track', 'PageView');
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'page_view', { page_location: window.location.href });
      }
      if (typeof window.ttq !== 'undefined') {
        window.ttq.page();
      }

      // First-Party THOTH_METRICS Server Event Ingestion
      try {
        const attr = getStoredAttribution();
        let sessId = sessionStorage.getItem('thoth_sess_id');
        if (!sessId) {
          sessId = 'sess_' + Math.random().toString(36).substring(2, 12);
          sessionStorage.setItem('thoth_sess_id', sessId);
        }
        fetch('/api/metrics/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'pageview',
            data: {
              sessionId: sessId,
              urlPath: window.location.pathname,
              durationSec: 0,
              scrollDepth: 0
            }
          })
        }).catch(() => {});
      } catch (_) {}
    },

    viewContent: function(params = {}) {
      const payload = {
        content_name: params.name || 'Sabeq Institutional Quant Terminal',
        content_category: params.category || 'Trading Intelligence',
        content_ids: params.ids || ['sabeq_terminal'],
        value: Number(params.value || 0),
        currency: params.currency || 'EGP'
      };

      if (typeof window.fbq === 'function') {
        window.fbq('track', 'ViewContent', payload);
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'view_item', payload);
      }
      if (typeof window.ttq !== 'undefined') {
        window.ttq.track('ViewContent', payload);
      }
    },

    initiateCheckout: function(params = {}) {
      const payload = {
        content_name: params.planName || 'Sabeq Plan',
        content_category: params.track || 'Subscription',
        content_ids: [params.planTier || 'radar_1m'],
        num_items: 1,
        value: Number(params.value || 400),
        currency: params.currency || 'EGP'
      };

      if (typeof window.fbq === 'function') {
        window.fbq('track', 'InitiateCheckout', payload);
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'begin_checkout', payload);
      }
      if (typeof window.ttq !== 'undefined') {
        window.ttq.track('InitiateCheckout', payload);
      }
    },

    addPaymentInfo: function(params = {}) {
      const payload = {
        payment_type: params.method || 'instapay',
        content_ids: [params.planTier || 'radar_1m'],
        value: Number(params.value || 400),
        currency: params.currency || 'EGP'
      };

      if (typeof window.fbq === 'function') {
        window.fbq('track', 'AddPaymentInfo', payload);
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'add_payment_info', payload);
      }
      if (typeof window.ttq !== 'undefined') {
        window.ttq.track('AddPaymentInfo', payload);
      }
    },

    completeRegistration: function(params = {}) {
      const payload = {
        method: params.method || 'OTP',
        status: 'verified',
        content_name: 'Sabeq User Account'
      };

      if (typeof window.fbq === 'function') {
        window.fbq('track', 'CompleteRegistration', payload);
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'sign_up', payload);
      }
      if (typeof window.ttq !== 'undefined') {
        window.ttq.track('CompleteRegistration', payload);
      }
    },

    purchase: function(params = {}) {
      const payload = {
        content_name: params.planName || 'Sabeq Subscription',
        content_type: 'product',
        content_ids: [params.planTier || 'radar_1m'],
        num_items: 1,
        value: Number(params.value || 400),
        currency: params.currency || 'EGP',
        transaction_id: String(params.referenceNumber || Date.now())
      };

      if (typeof window.fbq === 'function') {
        window.fbq('track', 'Purchase', payload);
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'purchase', payload);
      }
      if (typeof window.ttq !== 'undefined') {
        window.ttq.track('CompletePayment', payload);
      }
    }
  };

  // Expose globally
  window.SabeqTracker = SabeqTracker;

  // Auto-boot on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => SabeqTracker.init());
  } else {
    SabeqTracker.init();
  }

})(window, document);
