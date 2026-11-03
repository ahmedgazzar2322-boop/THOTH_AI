/**
 * SABEQ Institutional Intelligence (v4.0)
 * Module 3: Frontend Cloud Data Layer (Firebase Modular SDK v10+)
 * High-performance edge-replicated client with offline IndexedDB persistence.
 */

// Default Sabeq Cloud Configuration
export const DEFAULT_FIREBASE_CONFIG = {
  projectId: "sabeq-intelligence",
  appId: "1:226094508271:web:f44e2ae18192ce7a9e531a",
  storageBucket: "sabeq-intelligence.firebasestorage.app",
  apiKey: "AIzaSyAcBc8xuoWbBNjmrPoqqJbSR4G3hNBMv4U",
  authDomain: "sabeq-intelligence.firebaseapp.com",
  messagingSenderId: "226094508271",
};

/**
 * SabeqCloudClient provides zero-latency client data bindings:
 * 1. Offline-first Firestore with IndexedDB caching
 * 2. Real-time Top Picks, Regime, and Sell Alert listeners
 * 3. CDN Report download handler with local Raspberry Pi fallback
 * 4. Cloud-first User Wallet tracking and InstaPay/Card receipt submissions
 */
export class SabeqCloudClient {
  constructor(config = DEFAULT_FIREBASE_CONFIG) {
    this.config = config;
    this.app = null;
    this.db = null;
    this.auth = null;
    this.storage = null;
    this.activeUnsubscribers = [];
    this.isInitialized = false;
  }

  /**
   * Initializes Firebase app and enables offline persistence.
   * Dynamically loads Firebase modular libraries if not already imported.
   */
  async initialize() {
    if (this.isInitialized) return this;

    try {
      // Import Firebase Modular SDK packages
      const { initializeApp, getApps, getApp } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");
      const { 
        initializeFirestore, 
        persistentLocalCache, 
        persistentMultipleTabManager 
      } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
      const { getAuth } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
      const { getStorage } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js");

      this.app = getApps().length === 0 ? initializeApp(this.config) : getApp();

      // Initialize Firestore with persistent IndexedDB multi-tab offline cache
      try {
        this.db = initializeFirestore(this.app, {
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager()
          })
        });
      } catch (cacheErr) {
        console.warn("[SabeqCloud] Multi-tab persistence fallback:", cacheErr);
        const { getFirestore } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
        this.db = getFirestore(this.app);
      }

      this.auth = getAuth(this.app);
      this.storage = getStorage(this.app);
      this.isInitialized = true;
      console.log("[SabeqCloud] Initialized successfully with project:", this.config.projectId);
      return this;
    } catch (err) {
      console.error("[SabeqCloud] Initialization error:", err);
      throw err;
    }
  }

  /**
   * Subscribes to real-time Institutional Top Picks for an exchange ('EGX', 'UAE', 'US').
   * Yields from local IndexedDB cache instantly (<10ms) before network resolution.
   */
  async subscribeToTopPicks(exchange = "EGX", onUpdate, onError) {
    await this.initialize();
    const { collection, onSnapshot, query, orderBy } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");

    const exClean = String(exchange).toUpperCase();
    const signalsRef = collection(this.db, "top_picks", exClean, "signals");
    const q = query(signalsRef, orderBy("institutional_conviction_score", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const picks = [];
        snapshot.forEach((doc) => {
          picks.push({ id: doc.id, ...doc.data() });
        });
        const fromCache = snapshot.metadata.fromCache;
        if (typeof onUpdate === "function") {
          onUpdate(picks, { fromCache, exchange: exClean, count: picks.length });
        }
      },
      (err) => {
        console.error(`[SabeqCloud] Top Picks listener error (${exClean}):`, err);
        if (typeof onError === "function") onError(err);
      }
    );

    this.activeUnsubscribers.push(unsubscribe);
    return unsubscribe;
  }

  /**
   * Subscribes to real-time Market Regime for an exchange.
   */
  async subscribeToMarketRegime(exchange = "EGX", onUpdate, onError) {
    await this.initialize();
    const { doc, onSnapshot } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");

    const exClean = String(exchange).toUpperCase();
    const regimeRef = doc(this.db, "market_regimes", exClean);

    const unsubscribe = onSnapshot(
      regimeRef,
      (docSnap) => {
        if (docSnap.exists()) {
          onUpdate(docSnap.data(), { fromCache: docSnap.metadata.fromCache });
        } else {
          onUpdate(null, { exists: false });
        }
      },
      (err) => {
        console.error(`[SabeqCloud] Market Regime listener error (${exClean}):`, err);
        if (typeof onError === "function") onError(err);
      }
    );

    this.activeUnsubscribers.push(unsubscribe);
    return unsubscribe;
  }

  /**
   * Subscribes to real-time Institutional Sell / Stop-Loss Alerts for a specific user.
   */
  async subscribeToUserSellAlerts(userId, onAlert, onError) {
    if (!userId) throw new Error("userId is required for alert subscription");
    await this.initialize();

    const { collection, onSnapshot, query, orderBy } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
    const alertsRef = collection(this.db, "user_alerts", userId, "notifications");
    const q = query(alertsRef, orderBy("created_at", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const alerts = [];
        snapshot.forEach((doc) => {
          alerts.push({ id: doc.id, ...doc.data() });
        });
        if (typeof onAlert === "function") {
          onAlert(alerts, { fromCache: snapshot.metadata.fromCache, unreadCount: alerts.filter(a => !a.read).length });
        }
      },
      (err) => {
        console.error(`[SabeqCloud] User Alerts listener error (${userId}):`, err);
        if (typeof onError === "function") onError(err);
      }
    );

    this.activeUnsubscribers.push(unsubscribe);
    return unsubscribe;
  }

  /**
   * Marks a user sell alert as read.
   */
  async markAlertAsRead(userId, alertId) {
    await this.initialize();
    const { doc, updateDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
    const alertRef = doc(this.db, "user_alerts", userId, "notifications", alertId);
    await updateDoc(alertRef, { read: true, read_at: new Date().toISOString() });
  }

  /**
   * Cloud-First User Wallet position upsert (Buy/Hold tracking).
   * Writes directly to Firestore; Raspberry Pi background worker pulls it within 30s.
   */
  async saveUserWalletPosition(userId, positionData) {
    if (!userId) throw new Error("userId is required");
    const ticker = String(positionData.ticker).toUpperCase().trim();
    if (!ticker) throw new Error("ticker is required");

    await this.initialize();
    const { doc, setDoc, serverTimestamp } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");

    const posRef = doc(this.db, "user_wallets", userId, "positions", ticker);
    const payload = {
      user_id: userId,
      ticker: ticker,
      exchange: String(positionData.exchange || "EGX").toUpperCase(),
      buy_price: Number(positionData.buy_price) || 0.0,
      quantity: Number(positionData.quantity) || 1.0,
      stop_loss: positionData.stop_loss ? Number(positionData.stop_loss) : null,
      target_price: positionData.target_price ? Number(positionData.target_price) : null,
      notes: positionData.notes || "",
      alert_status: "ACTIVE",
      updated_at: serverTimestamp(),
      client_timestamp: new Date().toISOString(),
    };

    await setDoc(posRef, payload, { merge: true });
    return { success: true, ticker, payload };
  }

  /**
   * Removes a stock position from user wallet.
   */
  async removeUserWalletPosition(userId, ticker) {
    if (!userId || !ticker) throw new Error("userId and ticker are required");
    await this.initialize();

    const { doc, deleteDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
    const posRef = doc(this.db, "user_wallets", userId, "positions", String(ticker).toUpperCase());
    await deleteDoc(posRef);
    return { success: true, ticker };
  }

  /**
   * Submits a subscription payment verification request (Debit/Credit Card or InstaPay only).
   */
  async submitPaymentVerification(userId, paymentDetails) {
    if (!userId) throw new Error("userId is required");
    await this.initialize();

    const method = String(paymentDetails.payment_method).toUpperCase();
    if (method !== "INSTAPAY" && method !== "CARD" && method !== "DEBIT_CREDIT_CARD") {
      throw new Error("Only 'INSTAPAY' and 'DEBIT_CREDIT_CARD' payment methods are supported");
    }

    const { collection, addDoc, serverTimestamp } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
    const paymentsRef = collection(this.db, "payments");

    const payload = {
      userId: userId,
      user_email: paymentDetails.user_email || "",
      amount_egp: Number(paymentDetails.amount_egp) || 0.0,
      payment_method: method,
      reference_number: paymentDetails.reference_number || "",
      sender_account_or_handle: paymentDetails.sender_account_or_handle || "",
      receipt_image_url: paymentDetails.receipt_image_url || null,
      status: "PENDING_PI_VERIFICATION",
      plan_requested: paymentDetails.plan_requested || "INSTITUTIONAL_MONTHLY",
      submitted_at: serverTimestamp(),
      created_at_iso: new Date().toISOString(),
    };

    const docRef = await addDoc(paymentsRef, payload);
    return { success: true, paymentId: docRef.id, payload };
  }

  /**
   * Dual-Storage Report Downloader:
   * Direct download from Firebase Cloud Storage CDN, with automatic fallback
   * to Raspberry Pi local HTTP server if in offline LAN mode.
   */
  async downloadReport(reportDoc, localPiBaseUrl = "http://raspberrypi.local:3000") {
    const cloudUrl = reportDoc?.cloud_report_url || reportDoc?.download_url;
    const localRelPath = reportDoc?.local_report_path;

    if (cloudUrl && navigator.onLine) {
      window.open(cloudUrl, "_blank");
      return { source: "CLOUD_STORAGE_CDN", url: cloudUrl };
    } else if (localRelPath) {
      const fallbackUrl = `${localPiBaseUrl.replace(/\/$/, "")}/${localRelPath.replace(/^\//, "")}`;
      window.open(fallbackUrl, "_blank");
      return { source: "LOCAL_PI_FALLBACK", url: fallbackUrl };
    } else {
      throw new Error("Report download link is unavailable in cloud and local cache");
    }
  }

  /**
   * Unsubscribes all active Firestore real-time listeners.
   */
  unsubscribeAll() {
    this.activeUnsubscribers.forEach((unsub) => {
      try {
        if (typeof unsub === "function") unsub();
      } catch (e) {}
    });
    this.activeUnsubscribers = [];
  }
}

// Export singleton instance for convenience
export const sabeqCloud = new SabeqCloudClient();
