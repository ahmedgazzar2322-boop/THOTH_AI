"""
Unit Test Suite for SABEQ Walk-Forward Backtesting Engine — Phase 3
Tests BacktestReportGenerator, Multi-Horizon Metrics, ASCII Reporting,
JSON Audit Export, and Self-Learning Closed-Loop Weight Seeder.
"""

from __future__ import annotations

import json
import os
import shutil
import sqlite3
import sys
import tempfile
import unittest

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
sys.stderr.reconfigure(encoding="utf-8", errors="replace")

_parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _parent_dir not in sys.path:
    sys.path.insert(0, _parent_dir)

import numpy as np
import pandas as pd

from engine.backtest_report_generator import (
    BacktestReportGenerator,
    compute_portfolio_equity_metrics,
    compute_trade_metrics,
    seed_self_learning_from_backtest,
)
from engine.walk_forward_backtester import run_master_backtest
from engine.walk_forward_engine import (
    DailyEquityPoint,
    SimulatedTradeRecord,
)


class TestBacktestReportGenerator(unittest.TestCase):

    def setUp(self):
        self.temp_dir = tempfile.mkdtemp(prefix="sabeq_test_report_")
        self.db_path = os.path.join(self.temp_dir, "test_backtest.db")
        self.config_path = os.path.join(self.temp_dir, "alpha_adaptive_weights.json")
        self.report_json_path = os.path.join(self.temp_dir, "test_audit.json")

    def tearDown(self):
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_compute_trade_metrics_empty(self):
        """Verifies zero-safe calculations on empty trade inputs."""
        empty_df = pd.DataFrame()
        m = compute_trade_metrics(empty_df)
        self.assertEqual(m["total_trades"], 0)
        self.assertEqual(m["wins"], 0)
        self.assertEqual(m["losses"], 0)
        self.assertEqual(m["win_rate_pct"], 0.0)
        self.assertEqual(m["profit_factor"], 0.0)
        self.assertEqual(m["expectancy_r"], 0.0)

    def test_compute_trade_metrics_standard(self):
        """Verifies exact Win Rate, Profit Factor, Expectancy R, and PnL."""
        # 6 wins (+2R, +4% each = +12R, +24%), 4 losses (-1R, -2% each = -4R, -8%)
        trades = []
        for i in range(6):
            trades.append({
                "pnl_pct": 4.0,
                "realized_r_multiple": 2.0,
                "holding_days": 3,
                "mfe_pct": 5.0,
                "mae_pct": -0.5,
            })
        for i in range(4):
            trades.append({
                "pnl_pct": -2.0,
                "realized_r_multiple": -1.0,
                "holding_days": 2,
                "mfe_pct": 0.5,
                "mae_pct": -2.2,
            })

        df = pd.DataFrame(trades)
        m = compute_trade_metrics(df)

        self.assertEqual(m["total_trades"], 10)
        self.assertEqual(m["wins"], 6)
        self.assertEqual(m["losses"], 4)
        self.assertEqual(m["win_rate_pct"], 60.0)
        self.assertEqual(m["gross_wins_r"], 12.0)
        self.assertEqual(m["gross_losses_r"], 4.0)
        self.assertEqual(m["profit_factor"], 3.0)  # 12 / 4 = 3.0
        self.assertAlmostEqual(m["expectancy_r"], 0.8)  # (12 - 4) / 10 = 0.8
        self.assertAlmostEqual(m["expectancy_pnl_pct"], 1.6)  # (24 - 8) / 10 = 1.6
        self.assertAlmostEqual(m["total_pnl_pct"], 16.0)

    def test_horizon_breakdown_all_4_horizons_explicitly_present(self):
        """
        Critical constraint: The report generator must explicitly report
        EACH individual horizon (1D, 1W, 2W, 1M) with exact wins, losses, win rate, and profit factor.
        """
        records = [
            # 1D trades (2 wins, 1 loss)
            {"horizon": "1D", "exchange": "EGX", "pnl_pct": 3.0, "realized_r_multiple": 1.5, "holding_days": 1},
            {"horizon": "1D", "exchange": "EGX", "pnl_pct": 2.0, "realized_r_multiple": 1.0, "holding_days": 2},
            {"horizon": "1D", "exchange": "EGX", "pnl_pct": -1.5, "realized_r_multiple": -1.0, "holding_days": 1},
            # 1W trades (1 win, 1 loss)
            {"horizon": "1W", "exchange": "US", "pnl_pct": 6.0, "realized_r_multiple": 2.0, "holding_days": 4},
            {"horizon": "1W", "exchange": "US", "pnl_pct": -2.5, "realized_r_multiple": -1.0, "holding_days": 3},
            # 2W trades (3 wins, 0 losses)
            {"horizon": "2W", "exchange": "UAE", "pnl_pct": 10.0, "realized_r_multiple": 2.5, "holding_days": 8},
            {"horizon": "2W", "exchange": "UAE", "pnl_pct": 8.0, "realized_r_multiple": 2.0, "holding_days": 9},
            {"horizon": "2W", "exchange": "UAE", "pnl_pct": 12.0, "realized_r_multiple": 3.0, "holding_days": 7},
            # Note: 1M has 0 trades in this dataset
        ]

        gen = BacktestReportGenerator(trades=records)
        horizons = gen.generate_horizon_breakdown()

        # All 4 horizons must be explicitly present in the dictionary
        self.assertIn("1D", horizons)
        self.assertIn("1W", horizons)
        self.assertIn("2W", horizons)
        self.assertIn("1M", horizons)

        # 1D verification
        h1d = horizons["1D"]
        self.assertEqual(h1d["total_trades"], 3)
        self.assertEqual(h1d["wins"], 2)
        self.assertEqual(h1d["losses"], 1)
        self.assertAlmostEqual(h1d["win_rate_pct"], 66.67, places=1)
        self.assertEqual(h1d["gross_wins_r"], 2.5)
        self.assertEqual(h1d["gross_losses_r"], 1.0)
        self.assertEqual(h1d["profit_factor"], 2.5)

        # 1W verification
        h1w = horizons["1W"]
        self.assertEqual(h1w["total_trades"], 2)
        self.assertEqual(h1w["wins"], 1)
        self.assertEqual(h1w["losses"], 1)
        self.assertEqual(h1w["win_rate_pct"], 50.0)
        self.assertEqual(h1w["profit_factor"], 2.0)

        # 2W verification (all wins, no losses -> profit factor 999.0)
        h2w = horizons["2W"]
        self.assertEqual(h2w["total_trades"], 3)
        self.assertEqual(h2w["wins"], 3)
        self.assertEqual(h2w["losses"], 0)
        self.assertEqual(h2w["win_rate_pct"], 100.0)
        self.assertEqual(h2w["profit_factor"], 999.0)

        # 1M verification (empty horizon)
        h1m = horizons["1M"]
        self.assertEqual(h1m["total_trades"], 0)
        self.assertEqual(h1m["wins"], 0)
        self.assertEqual(h1m["losses"], 0)
        self.assertEqual(h1m["win_rate_pct"], 0.0)
        self.assertEqual(h1m["profit_factor"], 0.0)

    def test_portfolio_equity_metrics(self):
        """Verifies portfolio time-series equity metrics."""
        dates = pd.date_range("2025-01-01", periods=10, freq="B").strftime("%Y-%m-%d").tolist()
        equity_values = [100000.0, 101000.0, 102500.0, 101800.0, 103000.0, 104200.0, 103900.0, 105500.0, 107000.0, 108500.0]

        df_eq = pd.DataFrame({"date": dates, "equity": equity_values})
        m = compute_portfolio_equity_metrics(df_eq)

        self.assertEqual(m["initial_equity"], 100000.0)
        self.assertEqual(m["final_equity"], 108500.0)
        self.assertEqual(m["total_return_pct"], 8.5)
        self.assertLess(m["max_drawdown_pct"], 0.0)  # There is a small dip from 102500 to 101800
        self.assertGreater(m["sharpe_ratio"], 0.0)

    def test_report_printing_and_json_export(self):
        """Verifies ASCII audit report output and JSON schema export."""
        trades = [
            {
                "trade_id": "T1",
                "ticker": "COMI.CA",
                "exchange": "EGX",
                "horizon": "1D",
                "archetype": "1D_INTRADAY_MOMENTUM",
                "signal_date": "2025-01-05",
                "entry_date": "2025-01-06",
                "exit_date": "2025-01-07",
                "entry_price": 50.0,
                "exit_price": 52.0,
                "initial_stop_loss": 48.5,
                "target_1": 52.5,
                "target_2": 54.0,
                "pnl_pct": 4.0,
                "realized_r_multiple": 1.33,
                "mfe_pct": 4.5,
                "mae_pct": -0.5,
                "exit_reason": "TARGET_1",
                "holding_days": 1,
                "conviction_score": 82.0,
            },
            {
                "trade_id": "T2",
                "ticker": "AAPL",
                "exchange": "US",
                "horizon": "1W",
                "archetype": "1W_POCKET_PIVOT",
                "signal_date": "2025-01-10",
                "entry_date": "2025-01-11",
                "exit_date": "2025-01-15",
                "entry_price": 200.0,
                "exit_price": 196.0,
                "initial_stop_loss": 195.0,
                "target_1": 210.0,
                "target_2": 218.0,
                "pnl_pct": -2.0,
                "realized_r_multiple": -0.80,
                "mfe_pct": 1.0,
                "mae_pct": -2.2,
                "exit_reason": "STOP_LOSS",
                "holding_days": 4,
                "conviction_score": 77.0,
            },
        ]

        gen = BacktestReportGenerator(trades=trades)
        report_text = gen.print_audit_report()

        # Check key strings in formatted table
        self.assertIn("SABEQ QUANTITATIVE WALK-FORWARD BACKTEST AUDIT REPORT", report_text)
        self.assertIn("1D (Day/O-N)", report_text)
        self.assertIn("1W (Tactical)", report_text)
        self.assertIn("2W (Bridge)", report_text)
        self.assertIn("1M (Position)", report_text)
        self.assertIn("ALL HORIZONS", report_text)

        # Export to JSON
        json_file = gen.export_audit_json(self.report_json_path)
        self.assertTrue(os.path.exists(json_file))

        with open(json_file, "r", encoding="utf-8") as f:
            data = json.load(f)

        self.assertIn("overall_summary", data)
        self.assertIn("horizon_breakdown", data)
        self.assertIn("1D", data["horizon_breakdown"])
        self.assertIn("1W", data["horizon_breakdown"])
        self.assertIn("2W", data["horizon_breakdown"])
        self.assertIn("1M", data["horizon_breakdown"])
        self.assertEqual(data["overall_summary"]["total_trades"], 2)

    def test_seed_self_learning_from_backtest(self):
        """
        Verifies that seed_self_learning_from_backtest properly records
        historical trades into sabeq_signal_ledger and triggers weight updates.
        """
        # Create a series of 25 trades across 2 months
        sample_trades = []
        months = ["2025-01", "2025-02"]
        for idx in range(25):
            m = months[idx % 2]
            day = 10 + (idx % 15)
            is_win = (idx % 3 != 0)  # ~67% win rate
            pnl = 5.0 if is_win else -2.5
            r = 1.8 if is_win else -1.0
            sample_trades.append({
                "trade_id": f"TEST_SIG_{idx:03d}",
                "ticker": f"TICK_{idx % 5}",
                "exchange": "EGX" if idx % 2 == 0 else "US",
                "horizon": "1D" if idx % 2 == 0 else "1W",
                "sector_id": "TECH",
                "regime_tag": "EXPANSION",
                "signal_date": f"{m}-{day:02d}",
                "entry_date": f"{m}-{day:02d}",
                "exit_date": f"{m}-{day+1:02d}",
                "entry_price": 100.0,
                "initial_stop_loss": 95.0,
                "target_1": 108.0,
                "target_2": 115.0,
                "pnl_pct": pnl,
                "realized_r_multiple": r,
                "mfe_pct": 6.0 if is_win else 1.0,
                "mae_pct": -1.0 if is_win else -3.0,
                "conviction_score": 78.0 + (idx % 10),
            })

        # Run seeder with min_sample_threshold=5 so recalibration activates
        res = seed_self_learning_from_backtest(
            trades=sample_trades,
            db_path=self.db_path,
            config_path=self.config_path,
            min_sample_threshold=5,
            trigger_monthly_recalibration=True,
        )

        self.assertEqual(res["status"], "SUCCESS")
        self.assertEqual(res["seeded_trades"], 25)
        self.assertGreaterEqual(res["recalibration_cycles"], 1)

        # Check SQLite table sabeq_signal_ledger
        conn = sqlite3.connect(self.db_path)
        cur = conn.cursor()
        cur.execute("SELECT COUNT(*) FROM sabeq_signal_ledger")
        count = cur.fetchone()[0]
        cur.execute("SELECT DISTINCT status FROM sabeq_signal_ledger")
        statuses = [r[0] for r in cur.fetchall()]
        conn.close()

        self.assertEqual(count, 25)
        self.assertIn("CLOSED_WIN", statuses)
        self.assertIn("CLOSED_LOSS", statuses)

        # Verify config file exists
        self.assertTrue(os.path.exists(self.config_path))
        with open(self.config_path, "r", encoding="utf-8") as f:
            cfg = json.load(f)
        self.assertIn("weights", cfg)

    def test_run_master_backtest_end_to_end(self):
        """
        Executes the entire 3-phase pipeline with synthetic tickers and verifies
        clean end-to-end execution, database persistence, and report output.
        """
        gen = run_master_backtest(
            start_date="2025-01-05",
            end_date="2025-02-15",
            exchanges=["EGX"],
            horizons=["1D", "1W"],
            db_path=self.db_path,
            initial_capital=50000.0,
            position_size_pct=0.10,
            top_n_per_horizon=2,
            synthetic_tickers=3,
            train_weights=True,
            report_json=self.report_json_path,
            config_weights_path=self.config_path,
        )

        self.assertIsInstance(gen, BacktestReportGenerator)
        self.assertTrue(os.path.exists(self.report_json_path))
        self.assertTrue(os.path.exists(self.db_path))

        # Check that backtest_trades table was populated
        conn = sqlite3.connect(self.db_path)
        cur = conn.cursor()
        cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
        tables = [r[0] for r in cur.fetchall()]
        conn.close()

        self.assertIn("backtest_trades", tables)
        self.assertIn("backtest_daily_equity", tables)
        self.assertIn("sabeq_signal_ledger", tables)


if __name__ == "__main__":
    unittest.main()
