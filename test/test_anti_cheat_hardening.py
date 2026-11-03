"""
SABEQ Walk-Forward Backtesting Engine — Anti-Cheat & Production-Parity Hardening Test Suite
Verifies:
1. Zero-Divergence Production Parity (All 37 Sectors, All 7 Alpha Layers, All 4 Horizons).
2. Survivorship-Aware Universe Management (Delisted tickers excluded after cessation).
3. Zero-Leakage Compliance & Elimination of Lookahead Normalization Leaks.
4. Conservative Same-Bar Conflict Resolution (Pessimistic Stop priority vs. Gap-up Target).
5. Realistic Execution Timing (Date T+1 Open) & Exchange Friction (25 bps EGX, 15 bps US/UAE).
6. Sector Stop Corridor Clamping & Selective Pruning Law.
"""

from __future__ import annotations

import os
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

from engine.backtest_data_loader import (
    BacktestDataLoader,
    audit_zero_leakage_compliance,
    generate_synthetic_backtest_universe,
)
from engine.sector_analyzers import (
    SECTOR_PROFILES,
    assert_all_37_sectors_active,
    route_sector_for_ticker,
)
from engine.walk_forward_engine import (
    SABEQWalkForwardSimulator,
    SLIPPAGE_BPS,
    assert_production_parity,
    simulate_wallet_trade,
)


class TestAntiCheatHardening(unittest.TestCase):

    def test_01_production_parity_assertion(self):
        """Verifies that all 37 sectors, 7 alpha layers, and 4 horizon engines are active."""
        # Must execute without raising any RuntimeError
        assert_production_parity()
        assert_all_37_sectors_active()
        self.assertEqual(len(SECTOR_PROFILES), 37)

        egx_count = sum(1 for p in SECTOR_PROFILES.values() if p.market == "EGX")
        uae_count = sum(1 for p in SECTOR_PROFILES.values() if p.market == "UAE")
        us_count = sum(1 for p in SECTOR_PROFILES.values() if p.market == "US")

        self.assertEqual(egx_count, 15)
        self.assertEqual(uae_count, 11)
        self.assertEqual(us_count, 11)

    def test_02_survivorship_safe_universe_and_delisting(self):
        """Verifies that delisted companies become invisible after delisting date."""
        loader = BacktestDataLoader()
        self.assertGreater(len(loader.delisted_registry), 0)

        # OCIC.CA delisted end of 2013
        self.assertTrue(loader.is_ticker_delisted("OCIC.CA", "2014-06-01"))
        self.assertFalse(loader.is_ticker_delisted("OCIC.CA", "2012-06-01"))

        # SIVB (Silicon Valley Bank) delisted March 28, 2023
        self.assertTrue(loader.is_ticker_delisted("SIVB", "2023-04-01"))
        self.assertFalse(loader.is_ticker_delisted("SIVB", "2023-01-01"))

        # ARTC.AE (Arabtec) delisted Dec 17, 2020
        self.assertTrue(loader.is_ticker_delisted("ARTC.AE", "2021-01-01"))
        self.assertFalse(loader.is_ticker_delisted("ARTC.AE", "2020-01-01"))

    def test_03_zero_leakage_compliance_audit(self):
        """Verifies that audit_zero_leakage_compliance strictly catches any future date."""
        clean_df = pd.DataFrame([
            {"date": "2025-01-02", "close": 100.0},
            {"date": "2025-01-03", "close": 101.0},
        ])
        # Valid historical slice
        self.assertTrue(audit_zero_leakage_compliance(clean_df, as_of_date="2025-01-03"))

        # Future date leakage must raise ValueError
        leaked_df = pd.DataFrame([
            {"date": "2025-01-02", "close": 100.0},
            {"date": "2025-01-05", "close": 102.0},
        ])
        with self.assertRaises(ValueError):
            audit_zero_leakage_compliance(leaked_df, as_of_date="2025-01-03")

    def test_04_conservative_conflict_resolution(self):
        """
        Pessimistic Institutional Assumption:
        When both Stop and Target are touched on the same candle, Stop is hit first
        unless Open >= Target (proving an opening gap-up).
        """
        # Case A: Same candle intraday cross without gap-up (Open=100, Low=95, High=106)
        future_bars_no_gap = pd.DataFrame([
            {"date": "2025-01-02", "open": 100.0, "high": 106.0, "low": 95.0, "close": 102.0, "volume": 100000},
        ])
        cand = {
            "ticker": "COMI.CA",
            "exchange": "EGX",
            "horizon": "1D",
            "signal_date": "2025-01-01",
            "entry_price": 100.0,
            "stop_loss": 96.0,
            "target_1": 105.0,
            "target_2": 110.0,
        }
        trade_stop = simulate_wallet_trade(cand, future_bars_no_gap, exchange="EGX")
        self.assertIsNotNone(trade_stop)
        self.assertEqual(trade_stop.exit_reason, "STOP_LOSS")
        self.assertLess(trade_stop.pnl_pct, 0.0)

        # Case B: Opening Gap-up above Target 1 (Open=106 >= Target 1=105, Low=95)
        future_bars_gap = pd.DataFrame([
            {"date": "2025-01-02", "open": 106.0, "high": 107.0, "low": 95.0, "close": 96.0, "volume": 100000},
            {"date": "2025-01-03", "open": 96.0, "high": 97.0, "low": 94.0, "close": 95.0, "volume": 50000},
        ])
        trade_gap = simulate_wallet_trade(cand, future_bars_gap, exchange="EGX")
        self.assertIsNotNone(trade_gap)
        # Target 1 scaled out first at open gap
        reasons = [tr["exit_reason"] for tr in trade_gap.tranches]
        self.assertIn("TARGET_1_SCALE", reasons)

    def test_05_execution_timing_and_slippage(self):
        """Verifies Date T+1 Open execution and exact exchange slippage deduction."""
        future_bars = pd.DataFrame([
            {"date": "2025-01-02", "open": 100.0, "high": 103.0, "low": 99.0, "close": 102.0, "volume": 100000},
            {"date": "2025-01-03", "open": 102.0, "high": 104.0, "low": 101.0, "close": 103.0, "volume": 100000},
        ])
        cand = {
            "ticker": "AAPL",
            "exchange": "US",
            "horizon": "1D",
            "signal_date": "2025-01-01",
            "entry_price": 100.0,
            "stop_loss": 97.0,
            "target_1": 108.0,
            "target_2": 115.0,
        }
        trade = simulate_wallet_trade(cand, future_bars, exchange="US")
        self.assertIsNotNone(trade)
        self.assertEqual(trade.entry_date, "2025-01-02")  # T+1 execution
        # US slippage: 15 bps -> 100 * 1.0015 = 100.15
        self.assertAlmostEqual(trade.entry_price, 100.15, places=3)

    def test_06_sector_selective_pruning_and_corridor(self):
        """Verifies Selective Pruning Law and ATR Stop Corridor on 37 sectors."""
        bank_profile = route_sector_for_ticker("COMI.CA", exchange="EGX")
        self.assertEqual(bank_profile.sector_id, "EGX_BANKS")
        # Selective Pruning Law: Banking must prune Altman Z, debt shock, inventory bloat
        self.assertTrue(bank_profile.is_metric_pruned("altman_z"))
        self.assertTrue(bank_profile.is_metric_pruned("inventory_bloat"))
        self.assertTrue(bank_profile.is_metric_pruned("f27_cbe_debt_shock"))
        # Non-pruned metric
        self.assertFalse(bank_profile.is_metric_pruned("relative_strength_score"))

        # Stop Corridor Clamping
        stop_level = bank_profile.calculate_sector_corridor_stop(price=100.0, atr_val=3.0, horizon="1D")
        self.assertLess(stop_level, 100.0)
        self.assertGreater(stop_level, 80.0)

        # Anti-Climax Limit Entry Zone
        limit_entry = bank_profile.calculate_anti_climax_entry(price=100.0, atr_val=3.0)
        # Entry = 100.0 - 0.30 * 3.0 = 99.10
        self.assertAlmostEqual(limit_entry, 99.10, places=2)

    def test_07_no_time_stop_exit_above_close_cheat(self):
        """Verifies that max-hold / time-stop exits strictly execute at closing price, never above it."""
        future_bars = pd.DataFrame([
            {"date": "2025-01-02", "open": 100.0, "high": 101.0, "low": 99.5, "close": 100.5, "volume": 100000},
            {"date": "2025-01-03", "open": 100.5, "high": 101.2, "low": 100.1, "close": 100.8, "volume": 100000},
        ])
        cand = {
            "ticker": "COMI.CA",
            "exchange": "EGX",
            "horizon": "1D",
            "signal_date": "2025-01-01",
            "entry_price": 100.0,
            "stop_loss": 97.0,
            "target_1": 105.0,
            "target_2": 110.0,
            "ignore_calendar_gate": True,
        }
        trade = simulate_wallet_trade(cand, future_bars, exchange="EGX")
        self.assertIsNotNone(trade)
        # Exit reason must be MAX_HOLD_2D_EXIT
        self.assertEqual(trade.exit_reason, "MAX_HOLD_2D_EXIT")
        # Exit price must be strictly b_close * (1 - slippage): 100.8 * 0.9975 = 100.548
        expected_exit = round(100.8 * (1.0 - 0.0025), 4)
        self.assertAlmostEqual(trade.exit_price, expected_exit, places=3)
        self.assertLessEqual(trade.exit_price, 100.8)

    def test_08_ratchet_never_above_market_close(self):
        """Verifies that an intraday spike that closes in the red does NOT ratchet stop above market close."""
        # Day 1 touches +2.0% intraday (high=102.0), but closes in the red (close=99.0, low=98.8)
        # Day 2 opens at 99.0
        future_bars = pd.DataFrame([
            {"date": "2025-01-02", "open": 100.0, "high": 102.0, "low": 98.8, "close": 99.0, "volume": 100000},
            {"date": "2025-01-03", "open": 99.0, "high": 99.5, "low": 98.5, "close": 99.2, "volume": 100000},
        ])
        cand = {
            "ticker": "SWDY.CA",
            "exchange": "EGX",
            "horizon": "1D",
            "signal_date": "2025-01-01",
            "entry_price": 100.0,
            "stop_loss": 97.0,
            "target_1": 105.0,
            "target_2": 110.0,
            "ignore_calendar_gate": True,
        }
        trade = simulate_wallet_trade(cand, future_bars, exchange="EGX")
        self.assertIsNotNone(trade)
        # Stop was NOT ratcheted to 100.8 because close was 99.0 (< entry 100.0).
        # Therefore, trade did NOT get stopped out on day 2 open at 99.0!
        self.assertEqual(trade.exit_reason, "MAX_HOLD_2D_EXIT")


if __name__ == "__main__":
    unittest.main()
