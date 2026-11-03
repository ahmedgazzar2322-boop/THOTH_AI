"""
Unit Test Suite: SABEQ Walk-Forward Backtesting Engine — Phase 2
File: test/test_walk_forward_engine.py

Verifies:
  1. No Look-Ahead Entry at T+1 Open with exchange-specific slippage (25 bps EGX, 15 bps US/UAE).
  2. Conservative Intraday Bar Conflict Resolution (Stop-Loss prioritized over Target unless Gap-Up).
  3. Strict Max Holding Limits (1D <= 2 bars, 1W <= 5 bars, 2W <= 10 bars, 1M <= 21 bars).
  4. Time-Stop triggers (1D 48h, 1W Day-3 velocity stop, 2W Day-7 dead-money stop).
  5. Mathematical precision of Realized R, PnL %, MFE %, MAE %, and SQLite persistence.
  6. End-to-end multi-horizon walk-forward simulation loop.
"""

import os
import sys
import unittest
import sqlite3
import numpy as np
import pandas as pd

# UTF-8 stdout configuration for Windows
try:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

_parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _parent_dir not in sys.path:
    sys.path.insert(0, _parent_dir)

from engine.backtest_data_loader import BacktestDataLoader, generate_synthetic_backtest_universe
from engine.walk_forward_engine import (
    SABEQWalkForwardSimulator,
    simulate_wallet_trade,
    SimulatedTradeRecord,
    SLIPPAGE_BPS,
    MAX_HOLDING_DAYS,
)


class TestSABEQWalkForwardEngine(unittest.TestCase):
    """Rigorous verification of Phase 2 Walk-Forward Execution Engine."""

    def setUp(self):
        self.test_db = "data/test_unit_wf.db"
        if os.path.exists(self.test_db):
            try:
                os.remove(self.test_db)
            except Exception:
                pass

    def tearDown(self):
        if os.path.exists(self.test_db):
            try:
                os.remove(self.test_db)
            except Exception:
                pass

    def test_01_slippage_and_entry_t_plus_1(self):
        """Verifies entry strictly executes on Date T+1 Open with accurate exchange slippage."""
        # Future bars starting on T+1 (2025-01-02)
        future_df = pd.DataFrame([
            {"date": "2025-01-02", "open": 100.0, "high": 102.0, "low": 99.0, "close": 101.0, "volume": 100000, "ATR_14": 2.0},
            {"date": "2025-01-03", "open": 101.0, "high": 103.0, "low": 100.0, "close": 102.5, "volume": 120000, "ATR_14": 2.0},
        ])

        candidate_egx = {
            "ticker": "COMI.CA",
            "exchange": "EGX",
            "horizon": "1D",
            "signal_date": "2025-01-01",
            "entry_price": 100.0,
            "stop_loss": 96.0,
            "target_1": 104.0,
            "target_2": 108.0,
        }

        trade_egx = simulate_wallet_trade(candidate_egx, future_df, exchange="EGX")
        self.assertIsNotNone(trade_egx)
        self.assertEqual(trade_egx.entry_date, "2025-01-02")
        # EGX slippage: 25 bps = 0.0025 -> 100.0 * 1.0025 = 100.25
        self.assertAlmostEqual(trade_egx.entry_price, 100.25, places=3)

        # US slippage: 15 bps = 0.0015 -> 100.0 * 1.0015 = 100.15
        candidate_us = dict(candidate_egx)
        candidate_us["exchange"] = "US"
        candidate_us["ticker"] = "NVDA"
        trade_us = simulate_wallet_trade(candidate_us, future_df, exchange="US")
        self.assertIsNotNone(trade_us)
        self.assertAlmostEqual(trade_us.entry_price, 100.15, places=3)

    def test_02_conservative_conflict_resolution(self):
        """
        Verifies conservative resolution: when both Stop and Target 1 are crossed on the same day,
        assume Stop hit first unless Open >= Target 1 (gap-up).
        """
        candidate = {
            "ticker": "FAB.AE",
            "exchange": "UAE",
            "horizon": "2W",
            "signal_date": "2025-01-01",
            "entry_price": 100.0,
            "stop_loss": 95.0,
            "target_1": 110.0,
            "target_2": 120.0,
        }

        # Case A: Normal Open (100.0), then wild candle (Low 94.0 <= 95.0, High 112.0 >= 110.0)
        # Conservative rule: Stop hit first!
        bars_case_a = pd.DataFrame([
            {"date": "2025-01-02", "open": 100.0, "high": 112.0, "low": 94.0, "close": 105.0, "volume": 50000, "ATR_14": 2.0},
        ])
        trade_a = simulate_wallet_trade(candidate, bars_case_a, exchange="UAE")
        self.assertIsNotNone(trade_a)
        self.assertIn("STOP_LOSS", trade_a.exit_reason)
        self.assertLess(trade_a.pnl_pct, 0.0)

        # Case B: Gap-up Open (111.0 >= Target 1), then intra-day drop (Low 94.0)
        # Gap-up rule: Target 1 filled at open!
        bars_case_b = pd.DataFrame([
            {"date": "2025-01-02", "open": 111.0, "high": 112.0, "low": 94.0, "close": 96.0, "volume": 50000, "ATR_14": 2.0},
        ])
        trade_b = simulate_wallet_trade(candidate, bars_case_b, exchange="UAE")
        self.assertIsNotNone(trade_b)
        self.assertTrue(any("TARGET_1" in t["exit_reason"] for t in trade_b.tranches))

    def test_03_exact_max_holding_windows(self):
        """Verifies holding windows are strictly clamped to 1D: 2, 1W: 5, 2W: 10, 1M: 21 bars."""
        # Create a neutral trending series of 30 bars where neither target nor stop is hit
        bars_30 = []
        for i in range(30):
            bars_30.append({
                "date": f"2025-02-{i+1:02d}",
                "open": 100.0 + i * 0.1,
                "high": 101.0 + i * 0.1,
                "low": 99.0 + i * 0.1,
                "close": 100.5 + i * 0.1,
                "volume": 100000,
                "ATR_14": 1.5,
                "EMA_8": 100.0,
                "EMA_10": 100.0,
                "RVOL_20": 1.0,
            })
        df_30 = pd.DataFrame(bars_30)

        for hz, max_days in [("1D", 2), ("1W", 5), ("2W", 10), ("1M", 21)]:
            cand = {
                "ticker": f"TEST_{hz}",
                "exchange": "US",
                "horizon": hz,
                "signal_date": "2025-02-01",
                "entry_price": 100.0,
                "stop_loss": 85.0,   # Wide stop
                "target_1": 150.0,   # High target
                "target_2": 200.0,
            }
            tr = simulate_wallet_trade(cand, df_30, exchange="US")
            self.assertIsNotNone(tr)
            self.assertEqual(tr.holding_days, max_days, f"Horizon {hz} did not exit on max bar {max_days}")
            self.assertIn(f"MAX_HOLD_{max_days}D_EXIT", tr.exit_reason)

    def test_04_time_stop_mechanisms(self):
        """Verifies 1W Day-3 Velocity Stop and 2W Day-7 Dead-Money Stop trigger accurately."""
        # 1W Velocity Stop Test: Bar 3 Close < EMA_8 and return < +1.0%
        bars_1w_vel = pd.DataFrame([
            {"date": "2025-01-02", "open": 100.0, "high": 101.0, "low": 99.0, "close": 100.2, "volume": 10000, "ATR_14": 1.5, "EMA_8": 101.0},
            {"date": "2025-01-03", "open": 100.2, "high": 100.8, "low": 99.2, "close": 100.1, "volume": 10000, "ATR_14": 1.5, "EMA_8": 101.0},
            {"date": "2025-01-04", "open": 100.1, "high": 100.4, "low": 98.8, "close": 99.5, "volume": 8000, "ATR_14": 1.5, "EMA_8": 101.0},
            {"date": "2025-01-05", "open": 99.5, "high": 102.0, "low": 99.0, "close": 101.5, "volume": 20000, "ATR_14": 1.5, "EMA_8": 101.0},
        ])
        cand_1w = {
            "ticker": "COMI.CA",
            "exchange": "EGX",
            "horizon": "1W",
            "signal_date": "2025-01-01",
            "entry_price": 100.0,
            "stop_loss": 95.0,
            "target_1": 108.0,
            "target_2": 115.0,
        }
        tr_1w = simulate_wallet_trade(cand_1w, bars_1w_vel, exchange="EGX")
        self.assertIsNotNone(tr_1w)
        self.assertEqual(tr_1w.exit_reason, "DAY_3_VELOCITY_TIME_STOP")
        self.assertEqual(tr_1w.exit_date, "2025-01-04")

        # 2W Dead-Money Stop Test: Bar 7 flat return (+-1.5%) and RVOL < 0.85
        bars_2w_dead = []
        for i in range(9):
            bars_2w_dead.append({
                "date": f"2025-01-{i+2:02d}",
                "open": 100.0,
                "high": 100.5,
                "low": 99.5,
                "close": 100.1,
                "volume": 5000,
                "ATR_14": 1.5,
                "EMA_10": 100.0,
                "RVOL_20": 0.50,  # low volume
            })
        df_2w_dead = pd.DataFrame(bars_2w_dead)
        cand_2w = {
            "ticker": "ETEL.CA",
            "exchange": "EGX",
            "horizon": "2W",
            "signal_date": "2025-01-01",
            "entry_price": 100.0,
            "stop_loss": 92.0,
            "target_1": 112.0,
            "target_2": 120.0,
        }
        tr_2w = simulate_wallet_trade(cand_2w, df_2w_dead, exchange="EGX")
        self.assertIsNotNone(tr_2w)
        self.assertEqual(tr_2w.exit_reason, "DAY_7_DEAD_MONEY_TIME_STOP")
        self.assertEqual(tr_2w.exit_date, "2025-01-08")

    def test_05_trade_ledger_mathematics_and_sqlite(self):
        """Verifies exact PnL %, Realized R, MFE, MAE math and SQLite write."""
        # 50% scale at Target 1 (105.0), remaining 50% exit at Target 2 (110.0)
        bars = pd.DataFrame([
            {"date": "2025-01-02", "open": 100.0, "high": 106.0, "low": 99.0, "close": 105.5, "volume": 100000, "ATR_14": 2.0},
            {"date": "2025-01-03", "open": 106.0, "high": 111.0, "low": 105.0, "close": 110.0, "volume": 150000, "ATR_14": 2.0},
        ])
        cand = {
            "ticker": "AAPL",
            "exchange": "US",
            "horizon": "1D",
            "signal_date": "2025-01-01",
            "entry_price": 100.0,
            "stop_loss": 96.0,
            "target_1": 105.0,
            "target_2": 110.0,
        }
        trade = simulate_wallet_trade(cand, bars, exchange="US")
        self.assertIsNotNone(trade)
        self.assertGreater(trade.pnl_pct, 6.0)
        self.assertGreater(trade.realized_r_multiple, 1.5)
        self.assertGreater(trade.mfe_pct, 10.0)
        self.assertLess(trade.mae_pct, 0.0)

        # Simulator SQLite export verification
        loader = BacktestDataLoader()
        sim = SABEQWalkForwardSimulator(data_loader=loader, db_path=self.test_db)
        sim._export_to_sqlite([trade], [])

        conn = sqlite3.connect(self.test_db)
        cur = conn.cursor()
        cur.execute("SELECT ticker, horizon, pnl_pct, realized_r_multiple FROM backtest_trades")
        row = cur.fetchone()
        conn.close()

        self.assertIsNotNone(row)
        self.assertEqual(row[0], "AAPL")
        self.assertEqual(row[1], "1D")
        self.assertAlmostEqual(row[2], trade.pnl_pct, places=2)

    def test_06_walk_forward_simulation_loop(self):
        """Runs the complete chronological simulation loop and validates performance metrics."""
        universe = generate_synthetic_backtest_universe(
            exchanges=["EGX"],
            tickers_per_exchange=8,
            start_date="2024-01-01",
            end_date="2025-04-30",
            seed=42,
        )
        loader = BacktestDataLoader()
        loader.load_from_dict(universe)
        loader.precompute_all()
        loader.compute_all_breadth()

        sim = SABEQWalkForwardSimulator(
            data_loader=loader,
            db_path=self.test_db,
            initial_capital=50000.0,
        )

        res = sim.run_simulation_loop(
            start_date="2025-01-01",
            end_date="2025-04-30",
            exchanges=["EGX"],
            horizons=["1D", "1W", "2W", "1M"],
            top_n_per_horizon=2,
        )

        self.assertGreater(res.total_trades, 0)
        self.assertGreater(len(res.daily_equity), 0)
        self.assertTrue(0.0 <= res.win_rate_pct <= 100.0)
        self.assertGreater(len(res.trades_by_horizon), 0)
        self.assertTrue(any(hz in res.trades_by_horizon for hz in ["1D", "1W", "2W", "1M"]))


if __name__ == "__main__":
    unittest.main()
