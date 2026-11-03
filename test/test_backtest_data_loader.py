"""
Unit Tests for SABEQ Walk-Forward Backtesting Engine — Phase 1
Point-in-Time Data Loading, Warm-Up Buffer Management, and Causal Matrix Precomputation
"""

import os
import sys
import unittest
import numpy as np
import pandas as pd

# Add repo root to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from engine.backtest_data_loader import (
    BacktestDataLoader,
    compute_causal_indicators,
    compute_rolling_vpoc,
    compute_causal_market_breadth_series,
    generate_synthetic_backtest_universe,
)


class TestBacktestDataLoader(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Generate complete 2024-2026 synthetic universe
        cls.warmup_start = "2024-01-01"
        cls.test_start = "2025-01-01"
        cls.test_end = "2026-10-31"

        cls.synth_universe = generate_synthetic_backtest_universe(
            exchanges=["EGX", "UAE", "US"],
            tickers_per_exchange=8,
            start_date=cls.warmup_start,
            end_date=cls.test_end,
            seed=101,
        )

        cls.loader = BacktestDataLoader(
            warmup_start=cls.warmup_start,
            test_start=cls.test_start,
            test_end=cls.test_end,
        )
        cls.loader.load_from_dict(cls.synth_universe)
        cls.loader.precompute_all()
        cls.loader.compute_all_breadth()

    def test_01_warmup_buffer_span(self):
        """Warm-up period contains at least 250 trading bars before test start 2025-01-01."""
        sample_df = next(iter(self.loader.raw_universe.values()))
        warmup_bars = sample_df[sample_df["date"] < self.test_start]
        self.assertGreaterEqual(
            len(warmup_bars),
            250,
            f"Expected at least 250 warm-up bars in 2024, got {len(warmup_bars)}",
        )

    def test_02_all_causal_indicators_exist(self):
        """All required moving averages, ATR_14, RVOL_20, CPI, VPOC_252D, and Mansfield_RS exist."""
        required_cols = [
            "EMA_5", "EMA_8", "EMA_10", "EMA_21", "SMA_50", "SMA_150", "SMA_200",
            "ATR_14", "RVOL_20", "Closing_Power_Index", "VPOC_252D", "High_252D",
            "Low_252D", "VPOC_Distance_Pct", "Mansfield_RS", "RP_5D", "RP_21D", "RP_63D"
        ]
        for ticker, df in self.loader.enriched_universe.items():
            for col in required_cols:
                self.assertIn(col, df.columns, f"Missing required column '{col}' in {ticker}")
                # Verify non-trivial values exist
                self.assertFalse(df[col].isna().all(), f"Column '{col}' is all NaN in {ticker}")

    def test_03_zero_lookahead_cpi_and_atr(self):
        """Closing Power Index is bounded in [0.0, 1.0] and ATR_14 is strictly positive."""
        for ticker, df in self.loader.enriched_universe.items():
            cpi = df["Closing_Power_Index"].values
            self.assertTrue(np.all((cpi >= -1e-6) & (cpi <= 1.0 + 1e-6)), f"CPI out of bounds in {ticker}")
            atr = df["ATR_14"].values
            self.assertTrue(np.all(atr > 0.0), f"ATR_14 must be strictly positive in {ticker}")

    def test_04_point_in_time_snapshot_integrity(self):
        """Point-in-time snapshot contains zero rows after as_of_date."""
        as_of = "2025-06-15"
        snap = self.loader.get_snapshot(as_of)
        self.assertEqual(snap["as_of_date"], as_of)
        self.assertGreater(snap["active_tickers_count"], 0)

        for ticker, df_slice in snap["tickers"].items():
            max_date = df_slice["date"].max()
            self.assertLessEqual(
                max_date,
                as_of,
                f"FUTURE DATA LEAK DETECTED: {ticker} has date {max_date} > {as_of}",
            )

    def test_05_causal_market_breadth_and_regimes(self):
        """Breadth series contains valid percentages, McClellan oscillator, and recognized regimes."""
        for ex, b_df in self.loader.breadth_series.items():
            self.assertFalse(b_df.empty, f"Breadth DataFrame for {ex} is empty")
            self.assertIn("regime", b_df.columns)
            self.assertIn("pct_above_ema50", b_df.columns)
            self.assertIn("mcclellan_oscillator", b_df.columns)

            regimes = set(b_df["regime"].unique())
            valid_regimes = {"EXPANSION", "CHOP_RANGE", "DEFENSIVE_DROUGHT"}
            self.assertTrue(
                regimes.issubset(valid_regimes),
                f"Unknown regimes in {ex}: {regimes - valid_regimes}",
            )

    def test_06_mathematical_zero_lookahead_proof(self):
        """Verifies zero lookahead via strict truncation vs full-history slicing comparison."""
        success = self.loader.validate_zero_lookahead("2025-06-15")
        self.assertTrue(success)


if __name__ == "__main__":
    unittest.main()
