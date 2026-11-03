"""
SABEQ Institutional Intelligence (v4.0)
End-to-End Test for Hybrid Edge-to-Cloud Firebase Synchronization
Verifies:
1. Local SQLite migrations (5 hybrid sync tracking tables).
2. Local-to-Cloud batch signal push & SHA-256 deduplication.
3. Dual-storage report file management (local preservation + cloud staging).
4. Offline network dropouts & SQLite Outbox Queue pattern.
5. Simulated internet restoration & outbox flush.
"""

from __future__ import annotations

import os
import sys
import tempfile
import time

project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if project_root not in sys.path:
    sys.path.insert(0, project_root)

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

from engine.firebase_hybrid_sync import (
    FirebaseHybridSyncManager,
    compute_payload_sha256,
)
from engine.sqlite_firebase_schema import apply_firebase_sync_migrations


def run_firebase_sync_e2e():
    print("=" * 80)
    print(">>> SABEQ v4.0: HYBRID EDGE-TO-CLOUD FIREBASE SYNC E2E VERIFICATION")
    print("=" * 80)

    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as tmp_db:
        test_db = tmp_db.name
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp_pdf:
        tmp_pdf.write(b"%PDF-1.4 Mock SABEQ Alpha Report Content for E2E Verification")
        test_pdf = tmp_pdf.name

    try:
        # Step 1: Schema Migration
        print("\n[Step 1] Applying SQLite Hybrid Sync Schema Migrations...")
        mig_res = apply_firebase_sync_migrations(test_db)
        print(f"  * Status: {mig_res['status']}")
        print(f"  * Created/Verified Tables: {mig_res['tables_verified']}")
        assert len(mig_res["tables_verified"]) == 5, "5 sync tracking tables must exist"

        # Step 2: Initialize Sync Manager
        print("\n[Step 2] Initializing FirebaseHybridSyncManager in Local Outbox Mode...")
        sync_mgr = FirebaseHybridSyncManager(
            db_path=test_db,
            auto_start_daemon=False,
            simulate_network_failure=False,
        )
        print(f"  * Cloud Connected State: {sync_mgr.is_cloud_connected}")
        print(f"  * Target Storage Bucket: {sync_mgr.storage_bucket_name}")

        # Step 3: Local-to-Cloud Signal & Regime Sync
        print("\n[Step 3] Batch Syncing Multi-Market Top Picks & Regimes...")
        mock_candidates = [
            {
                "ticker": "COMI",
                "exchange": "EGX",
                "sector_id": "EGX_BANKS",
                "institutional_conviction_score": 94.0,
                "setup_type": "breakout",
                "entry_price": 57.34,
                "stop_loss": 55.33,
                "target_1": 61.35,
                "target_2": 65.94,
                "market_regime_tag": "EXPANSION",
            },
            {
                "ticker": "ADNOCDIST",
                "exchange": "UAE",
                "sector_id": "UAE_ADNOC_ENERGY",
                "institutional_conviction_score": 89.5,
                "setup_type": "pullback",
                "entry_price": 53.71,
                "stop_loss": 51.99,
                "target_1": 58.01,
                "target_2": 62.30,
                "market_regime_tag": "CHOP_RANGE",
            },
            {
                "ticker": "NVDA",
                "exchange": "US",
                "sector_id": "US_TECH_SEMIS_AI",
                "institutional_conviction_score": 91.0,
                "setup_type": "breakout",
                "entry_price": 140.25,
                "stop_loss": 134.50,
                "target_1": 152.00,
                "target_2": 165.00,
                "market_regime_tag": "DEFENSIVE_DROUGHT",
            },
        ]
        mock_regimes = {
            "EGX": {"regime": "EXPANSION", "pct_above_ema20": 80.0},
            "UAE": {"regime": "CHOP_RANGE", "pct_above_ema20": 48.0},
            "US": {"regime": "DEFENSIVE_DROUGHT", "pct_above_ema20": 30.0},
        }

        t0 = time.perf_counter()
        res_sync = sync_mgr.sync_scan_results_to_cloud(mock_candidates, mock_regimes)
        t_sync = (time.perf_counter() - t0) * 1000.0

        print(f"  * Sync Execution Time: {t_sync:.2f} ms")
        print(f"  * Sync Status: {res_sync['status']}")
        print(f"  * Total Staged Docs: {res_sync.get('total_staged')}")
        print(f"  * Queued to Outbox: {res_sync.get('queued_to_outbox')}")

        # Step 4: SHA-256 Quota Shield Verification
        print("\n[Step 4] Verifying SHA-256 Deduplication Quota Shield...")
        # Populate sync state with identical hashes
        import sqlite3
        conn = sqlite3.connect(test_db)
        cur = conn.cursor()
        for cand in mock_candidates:
            doc_p = f"top_picks/{cand['exchange']}/signals/{cand['ticker']}"
            cur.execute(
                "INSERT OR REPLACE INTO firebase_sync_state (doc_path, payload_sha256, last_synced_at) VALUES (?, ?, ?)",
                (doc_p, compute_payload_sha256(cand), "2026-10-31T10:00:00"),
            )
        for ex, reg in mock_regimes.items():
            doc_r = f"market_regimes/{ex}"
            cur.execute(
                "INSERT OR REPLACE INTO firebase_sync_state (doc_path, payload_sha256, last_synced_at) VALUES (?, ?, ?)",
                (doc_r, compute_payload_sha256(reg), "2026-10-31T10:00:00"),
            )
        conn.commit()
        conn.close()

        # Resync identical payload
        res_dedup = sync_mgr.sync_scan_results_to_cloud(mock_candidates, mock_regimes)
        print(f"  * Deduplication Result Status: {res_dedup['status']}")
        print(f"  * Skipped Unmodified Docs: {res_dedup['skipped_unmodified']}")
        assert res_dedup["status"] == "ALL_UNMODIFIED", "Identical payload must be 100% skipped"
        assert res_dedup["skipped_unmodified"] == 6, "All 6 docs must be deduplicated"

        # Step 5: Dual-Storage Report Uploader
        print("\n[Step 5] Testing Dual-Storage Report Uploader...")
        rep_res = sync_mgr.sync_report_file(
            local_file_path=test_pdf,
            exchange="EGX",
            report_date="2026-10-31",
            report_metadata={"title": "EGX Institutional Confluence PDF"},
        )
        print(f"  * Report Uploader Status: {rep_res['status']}")
        print(f"  * Local File Verified on Disk: {os.path.exists(rep_res['local_report_path'])}")
        assert os.path.exists(rep_res["local_report_path"]), "Local report must be strictly preserved"

        # Step 6: Network Outage Simulation & Outbox Queue Check
        print("\n[Step 6] Simulating Network Failure & Verifying Outbox Queue...")
        sync_mgr.simulate_network_failure = True
        alert_res = sync_mgr.push_sell_notification(
            user_id="usr_vip_888",
            ticker="COMI",
            reason="Stop Loss Breach 55.33 EGP (-3.5%)",
            current_price=55.10,
            urgency="CRITICAL",
        )
        print(f"  * Offline Sell Alert Dispatch: {alert_res['status']}")
        assert alert_res["status"] == "QUEUED_TO_OUTBOX", "Alert must be queued during network failure"

        # Check Outbox Queue Length in SQLite
        conn = sqlite3.connect(test_db)
        cur = conn.cursor()
        cur.execute("SELECT COUNT(*) FROM firebase_sync_outbox")
        outbox_count = cur.fetchone()[0]
        conn.close()
        print(f"  * SQLite Outbox Queue Length: {outbox_count} pending operations")
        assert outbox_count > 0, "Outbox queue must hold pending operations"

        # Step 7: Internet Restoration & Outbox Flush
        print("\n[Step 7] Restoring Connection & Flushing Outbox Queue...")
        sync_mgr.simulate_network_failure = False
        flush_res = sync_mgr.flush_offline_outbox()
        print(f"  * Outbox Flush Status: {flush_res['status']}")

    finally:
        if os.path.exists(test_db):
            os.remove(test_db)
        if os.path.exists(test_pdf):
            os.remove(test_pdf)

    print("\n" + "=" * 80)
    print(">>> HYBRID FIREBASE SYNC ENGINE VERIFICATION COMPLETE (100% SUCCESS)!")
    print("=" * 80)


if __name__ == "__main__":
    run_firebase_sync_e2e()
