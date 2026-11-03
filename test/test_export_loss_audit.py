"""
Unit Tests for Loss Audit & Volatility Forensics Utility
Filename: test/test_export_loss_audit.py
"""

import os
import sys
import unittest
import sqlite3
import tempfile
import csv
import json

_parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _parent_dir not in sys.path:
    sys.path.insert(0, _parent_dir)

from engine.export_loss_audit import (
    LosingTradeRecord,
    LossAuditDatabaseAdapter,
    LossAuditReporter,
)


class TestExportLossAudit(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self.temp_dir.name, "test_loss_audit.db")
        self.csv_path = os.path.join(self.temp_dir.name, "audit.csv")
        self.json_path = os.path.join(self.temp_dir.name, "audit.json")

        # Initialize SQLite database with sample trades (winners and losers)
        conn = sqlite3.connect(self.db_path)
        cur = conn.cursor()
        cur.execute("""
            CREATE TABLE backtest_trades (
                trade_id TEXT PRIMARY KEY,
                ticker TEXT,
                exchange TEXT,
                horizon TEXT,
                archetype TEXT,
                signal_date TEXT,
                entry_date TEXT,
                exit_date TEXT,
                entry_price REAL,
                exit_price REAL,
                initial_stop_loss REAL,
                target_1 REAL,
                target_2 REAL,
                pnl_pct REAL,
                realized_r_multiple REAL,
                mfe_pct REAL,
                mae_pct REAL,
                exit_reason TEXT,
                holding_days INTEGER,
                conviction_score REAL,
                created_at TEXT
            )
        """)

        # Insert 3 losing trades and 1 winning trade
        sample_rows = [
            (
                "TRD_1", "COMI.CA", "EGX", "1W", "RIBBON_EXPANSION_BREAKOUT",
                "2025-01-05", "2025-01-06", "2025-01-09",
                100.0, 95.0, 94.0, 110.0, 120.0,
                -5.0, -0.833, 2.5, -6.0, "STOP_LOSS", 3, 85.0, "2025-01-09T00:00:00Z"
            ),
            (
                "TRD_2", "AAPL", "US", "1D", "POWER_CLOSE_PDH_BREAKOUT",
                "2025-01-10", "2025-01-11", "2025-01-13",
                200.0, 196.0, 195.0, 210.0, 220.0,
                -2.0, -0.800, 1.0, -2.5, "MAX_HOLD_2D_EXIT", 2, 90.0, "2025-01-13T00:00:00Z"
            ),
            (
                "TRD_3", "EMAAR.AE", "UAE", "2W", "BULL_FLAG_LEG2_BREAKOUT",
                "2025-02-01", "2025-02-02", "2025-02-09",
                8.0, 7.2, 7.0, 9.5, 11.0,
                -10.0, -0.800, 3.0, -10.5, "DAY_7_DEAD_MONEY_TIME_STOP", 7, 78.0, "2025-02-09T00:00:00Z"
            ),
            # Winning trade (should be filtered out by loss audit)
            (
                "TRD_4_WIN", "NVDA", "US", "1W", "STAGE2_BREAKOUT",
                "2025-02-10", "2025-02-11", "2025-02-15",
                120.0, 135.0, 115.0, 130.0, 140.0,
                12.5, 3.000, 15.0, -1.0, "TARGET_2_FULL", 4, 95.0, "2025-02-15T00:00:00Z"
            ),
        ]

        cur.executemany(
            """
            INSERT INTO backtest_trades VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            sample_rows,
        )
        conn.commit()
        conn.close()

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_01_load_losing_trades_and_metrics(self):
        """Verifies only losing trades are extracted and swing metrics are accurately calculated."""
        adapter = LossAuditDatabaseAdapter(db_path=self.db_path)
        trades = adapter.load_losing_trades()

        self.assertEqual(len(trades), 3)  # TRD_4_WIN must be excluded
        
        # Check first trade (COMI.CA)
        t1 = next(t for t in trades if t.ticker == "COMI.CA")
        self.assertEqual(t1.exchange, "EGX")
        self.assertEqual(t1.horizon, "1W")
        self.assertAlmostEqual(t1.net_swing_pct, -5.0)
        self.assertAlmostEqual(t1.max_up_swing_pct, 2.5)
        self.assertAlmostEqual(t1.max_down_swing_pct, -6.0)
        # Total swing range = abs(2.5) + abs(-6.0) = 8.5%
        self.assertAlmostEqual(t1.total_swing_range_pct, 8.5)
        self.assertAlmostEqual(t1.realized_r_multiple, -0.833)
        self.assertEqual(t1.exit_reason, "STOP_LOSS")
        self.assertEqual(t1.holding_days, 3)

    def test_02_filters_by_exchange_and_horizon(self):
        """Verifies CLI filtering logic for exchange and horizon."""
        adapter = LossAuditDatabaseAdapter(db_path=self.db_path)

        egx_trades = adapter.load_losing_trades(exchanges=["EGX"])
        self.assertEqual(len(egx_trades), 1)
        self.assertEqual(egx_trades[0].ticker, "COMI.CA")

        one_d_trades = adapter.load_losing_trades(horizons=["1D"])
        self.assertEqual(len(one_d_trades), 1)
        self.assertEqual(one_d_trades[0].ticker, "AAPL")

        large_losses = adapter.load_losing_trades(min_loss_pct=-4.0)
        self.assertEqual(len(large_losses), 2)  # -5.0% and -10.0%

    def test_03_csv_and_json_exports(self):
        """Verifies CSV and JSON reports are generated with exact required fields and Excel BOM."""
        adapter = LossAuditDatabaseAdapter(db_path=self.db_path)
        trades = adapter.load_losing_trades()

        csv_file = LossAuditReporter.export_csv(trades, self.csv_path)
        self.assertTrue(os.path.exists(csv_file))

        # Check UTF-8 BOM and headers
        with open(csv_file, "r", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            rows = list(reader)
            self.assertEqual(len(rows), 3)
            self.assertIn("total_swing_range_pct", reader.fieldnames)
            self.assertIn("net_swing_pct", reader.fieldnames)
            self.assertIn("max_up_swing_pct", reader.fieldnames)
            self.assertIn("max_down_swing_pct", reader.fieldnames)

        json_file = LossAuditReporter.export_json(trades, self.json_path)
        self.assertTrue(os.path.exists(json_file))
        with open(json_file, "r", encoding="utf-8") as f:
            data = json.load(f)
            self.assertEqual(data["metadata"]["total_losing_trades"], 3)
            self.assertEqual(len(data["trades"]), 3)

    def test_04_schema_resilience_with_aliases(self):
        """Verifies adapter handles tables with different column aliases gracefully."""
        alias_db = os.path.join(self.temp_dir.name, "alias_test.db")
        conn = sqlite3.connect(alias_db)
        cur = conn.cursor()
        cur.execute("""
            CREATE TABLE backtest_trades (
                id TEXT PRIMARY KEY,
                symbol TEXT,
                market TEXT,
                timeframe TEXT,
                setup TEXT,
                buy_date TEXT,
                sell_date TEXT,
                buy_price REAL,
                sell_price REAL,
                pnl REAL,
                mfe REAL,
                mae REAL,
                r_mult REAL,
                reason TEXT,
                hold_days INTEGER
            )
        """)
        cur.execute("""
            INSERT INTO backtest_trades VALUES (
                'T_ALT_1', 'CIB', 'EGX', '1W', 'PULLBACK',
                '2025-01-01', '2025-01-05', 50.0, 48.0, -4.0, 1.2, -4.5, -0.6, 'TIME_STOP', 4
            )
        """)
        conn.commit()
        conn.close()

        adapter = LossAuditDatabaseAdapter(db_path=alias_db)
        trades = adapter.load_losing_trades()

        self.assertEqual(len(trades), 1)
        t = trades[0]
        self.assertEqual(t.ticker, "CIB")
        self.assertEqual(t.exchange, "EGX")
        self.assertEqual(t.horizon, "1W")
        self.assertAlmostEqual(t.net_swing_pct, -4.0)
        self.assertAlmostEqual(t.total_swing_range_pct, 5.7)


if __name__ == "__main__":
    unittest.main()
