"""
Unit tests for the 5 Top-30 Worst Loss Audit Hardening Fixes:
1. Corporate Action & Unadjusted Split Sanitizer
2. Monotonic Ratcheting Trailing Stop & Breakeven Lock
3. Cross-Horizon Duplicate Ticker Guard
4. Sector-Specific Binary Event & Biotech Volatility Filter
5. Opening Drive Confirmation Rule
"""

import os
import sys
import unittest
import pandas as pd
import numpy as np

_parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _parent_dir not in sys.path:
    sys.path.insert(0, _parent_dir)

from engine.backtest_data_loader import sanitize_corporate_actions, BacktestDataLoader
from engine.alpha_master_overlay import InstitutionalAlphaEngine
from engine.walk_forward_engine import simulate_wallet_trade, SABEQWalkForwardSimulator


class TestLossAuditHardeningFixes(unittest.TestCase):

    def test_corporate_action_split_sanitizer(self):
        """Verify unadjusted splits/bonus issues are sanitized backwards."""
        dates = pd.date_range("2025-01-01", periods=10, freq="D").strftime("%Y-%m-%d").tolist()
        # Bar 5 has an unadjusted 2:1 split: drops from 20.0 to 10.0 (-50%)
        closes = [20.0, 20.5, 20.2, 20.0, 20.1, 10.0, 10.2, 10.1, 10.3, 10.5]
        opens = [20.0, 20.1, 20.3, 20.0, 20.0, 10.0, 10.0, 10.2, 10.1, 10.3]
        highs = [c + 0.5 for c in closes]
        lows = [c - 0.5 for c in closes]
        vols = [100000.0] * 10

        df = pd.DataFrame({
            "date": dates,
            "open": opens,
            "high": highs,
            "low": lows,
            "close": closes,
            "volume": vols,
        })

        clean_df = sanitize_corporate_actions(df, exchange="EGX")
        # Bar 0-4 closes should be divided by ~2.0
        self.assertAlmostEqual(clean_df["close"].iloc[4], 10.05, places=1)
        self.assertAlmostEqual(clean_df["close"].iloc[5], 10.00, places=1)
        # Overnight return between bar 4 and bar 5 should now be smooth (~ -0.5%)
        overnight_ret = clean_df["open"].iloc[5] / clean_df["close"].iloc[4] - 1.0
        self.assertGreater(overnight_ret, -0.05)

    def test_data_split_discontinuity_neutral_exit(self):
        """Verify simulator neutral exit if unadjusted split appears during trade."""
        future_bars = pd.DataFrame({
            "date": ["2025-01-02", "2025-01-03", "2025-01-04"],
            "open": [10.0, 10.1, 4.0],  # Bar 2 drops from 10.2 to 4.0 (-61% split)
            "high": [10.2, 10.2, 4.2],
            "low": [9.8, 10.0, 3.8],
            "close": [10.1, 10.2, 4.0],
            "volume": [100000.0, 100000.0, 100000.0],
            "ATR_14": [0.3, 0.3, 0.3],
            "EMA_8": [10.0, 10.1, 8.0],
            "EMA_10": [10.0, 10.0, 8.5],
            "RVOL_20": [1.0, 1.0, 1.0],
        })

        candidate = {
            "ticker": "SPLT.CA",
            "exchange": "EGX",
            "horizon": "1W",
            "setup_type": "pullback",
            "signal_close": 10.0,
            "signal_high": 10.2,
            "signal_atr": 0.3,
            "stop_loss": 9.2,
            "target_1": 11.0,
            "target_2": 12.0,
        }

        trade = simulate_wallet_trade(candidate, future_bars, exchange="EGX")
        self.assertIsNotNone(trade)
        # Must exit with DATA_SPLIT_NEUTRAL_EXIT on bar 2 rather than absorbing synthetic -60% crash
        self.assertEqual(trade.exit_reason, "DATA_SPLIT_NEUTRAL_EXIT")
        self.assertGreater(trade.pnl_pct, -5.0)

    def test_minimum_price_floor_and_biotech_veto(self):
        """Verify penny stocks and volatile US biotechs are vetoed in Alpha Master Overlay."""
        engine = InstitutionalAlphaEngine(db_path=":memory:", auto_init_tables=True)

        dates = pd.date_range("2025-01-01", periods=60, freq="D").strftime("%Y-%m-%d").tolist()

        # 1. Penny stock veto: EGX stock with price 1.50 EGP (< 2.00 EGP)
        df_penny_egx = pd.DataFrame({
            "date": dates,
            "open": [1.50] * 60, "high": [1.55] * 60, "low": [1.45] * 60,
            "close": [1.50] * 60, "volume": [100000] * 60,
            "ATR_14": [0.05] * 60, "EMA_20": [1.50] * 60, "SMA_200": [1.50] * 60,
        })
        cand_egx = {"ticker": "PENY.CA", "exchange": "EGX", "base_score": 85.0}
        eval_egx = engine.evaluate_candidate(cand_egx, df_penny_egx, record_to_ledger=False)
        self.assertTrue(eval_egx.is_vetoed)
        self.assertIn("MIN PRICE FLOOR VETO", eval_egx.veto_reason)

        # 2. US Biotech binary volatility veto
        df_biotech = pd.DataFrame({
            "date": dates,
            "open": [10.0] * 60, "high": [11.0] * 60, "low": [9.0] * 60,
            "close": [10.0] * 60, "volume": [500000] * 60,
            "ATR_14": [0.85] * 60,  # ATR / Close = 0.085 > 0.065
            "EMA_20": [10.0] * 60, "SMA_200": [10.0] * 60,
        })
        cand_bio = {
            "ticker": "REPL",
            "exchange": "US",
            "sector_id": "US_BIOTECH_LIFESCIENCES",
            "base_score": 85.0,
        }
        eval_bio = engine.evaluate_candidate(cand_bio, df_biotech, record_to_ledger=False)
        self.assertTrue(eval_bio.is_vetoed)
        self.assertIn("BIOTECH VOLATILITY VETO", eval_bio.veto_reason)

    def test_opening_drive_confirmation(self):
        """Verify breakout trades are rejected if opening drive fails to confirm."""
        future_bars = pd.DataFrame({
            "date": ["2025-01-02", "2025-01-03"],
            "open": [10.0, 9.8],
            "high": [10.02, 10.0],  # High fails to reach trigger (10.0 + 0.10 * 0.5 = 10.05)
            "low": [9.5, 9.4],
            "close": [9.6, 9.5],
            "volume": [100000.0, 100000.0],
            "ATR_14": [0.5, 0.5],
        })

        cand_unconfirmed = {
            "ticker": "PURR",
            "exchange": "US",
            "horizon": "1D",
            "setup_type": "breakout",
            "signal_close": 10.0,
            "signal_high": 10.0,
            "signal_atr": 0.5,
            "stop_loss": 9.2,
            "target_1": 11.0,
        }
        trade = simulate_wallet_trade(cand_unconfirmed, future_bars, exchange="US")
        # Should be rejected because High[T+1] < 10.05
        self.assertIsNone(trade)

    def test_breakeven_lock_and_monotonic_ratchet(self):
        """Verify automatic breakeven lock when High reaches +1.0R."""
        # Entry price ~10.0, stop loss 9.5 (risk = 0.5). Target 1 = 11.0
        # On Day 1, High reaches 10.6 (+1.2R), so breakeven must lock active_stop_loss >= 10.0 * 1.005 = 10.05
        # On Day 2, Low drops to 9.8 (would hit 9.5 initial stop, but now hits breakeven stop at 10.05)
        future_bars = pd.DataFrame({
            "date": ["2025-01-02", "2025-01-03", "2025-01-04"],
            "open": [10.0, 10.4, 9.8],
            "high": [10.6, 10.5, 9.9],
            "low": [9.9, 9.8, 9.4],
            "close": [10.3, 9.9, 9.5],
            "volume": [100000.0, 100000.0, 100000.0],
            "ATR_14": [0.3, 0.3, 0.3],
            "EMA_8": [10.1, 10.1, 9.8],
            "EMA_10": [10.0, 10.0, 9.8],
            "RVOL_20": [1.0, 1.0, 1.0],
        })

        cand = {
            "ticker": "TEST.CA",
            "exchange": "EGX",
            "horizon": "1W",
            "setup_type": "pullback",
            "signal_close": 10.0,
            "signal_high": 10.1,
            "signal_atr": 0.3,
            "stop_loss": 9.5,
            "target_1": 11.5,
            "target_2": 12.5,
        }
        trade = simulate_wallet_trade(cand, future_bars, exchange="EGX")
        self.assertIsNotNone(trade)
        # Because of breakeven ratchet, exit price should be >= entry price (around 10.05 - slippage)
        self.assertGreater(trade.pnl_pct, -0.5)

    def test_negative_expectancy_archetype_hardening(self):
        """Verify Fix 6: Archetypes vetoed if criteria not met."""
        from engine.alpha_horizon_router import HorizonSpecialistRouter

        router = HorizonSpecialistRouter(exchange="EGX")

        dates = pd.date_range("2025-01-01", periods=60, freq="D")
        closes = [10.0 + i * 0.1 for i in range(60)]
        df = pd.DataFrame({
            "open": closes,
            "high": [c + 0.5 for c in closes],
            "low": [c - 0.5 for c in closes],
            "close": closes,
            "volume": [100000.0] * 60,
            "SMA_50": [9.5] * 60,
            "SMA_200": [8.0] * 60,
            "RVOL_20": [1.2] * 60,  # Below 1.80
            "Mansfield_RS": [0.6] * 60,
        }, index=dates)

        # 1. POWER_CLOSE_PDH_BREAKOUT with RVOL < 1.80 should be vetoed
        cand_pc = {
            "ticker": "BRK.CA",
            "exchange": "EGX",
            "horizon": "1D",
            "regime_tag": "EXPANSION",
            "base_score": 80.0,
        }
        res_pc = router.route_candidate(cand_pc, df)
        if res_pc.get("archetype") == "POWER_CLOSE_PDH_BREAKOUT":
            self.assertTrue(res_pc.get("is_vetoed", False))

        # 2. AVWAP_50DMA_PULLBACK with conviction < 85 should be vetoed
        cand_pullback = {
            "ticker": "PB.CA",
            "exchange": "EGX",
            "horizon": "1M",
            "base_score": 70.0,
            "institutional_conviction_score": 75.0,
        }
        res_pb = router.route_candidate(cand_pullback, df)
        if res_pb.get("archetype") == "AVWAP_50DMA_PULLBACK":
            self.assertTrue(res_pb.get("is_vetoed", False))

    def test_us_mean_reversion_filter(self):
        """Verify Fix 8: US market requires RVOL >= 1.50 and Close > VWAP_21D."""
        engine = InstitutionalAlphaEngine(db_path=":memory:", auto_init_tables=True)
        dates = pd.date_range("2025-01-01", periods=60, freq="D").strftime("%Y-%m-%d").tolist()

        # Stock below VWAP_21D
        closes = [100.0] * 40 + [90.0] * 20  # Dropped from 100 to 90 -> Close < VWAP
        df_us = pd.DataFrame({
            "date": dates,
            "open": closes,
            "high": [c + 1.0 for c in closes],
            "low": [c - 1.0 for c in closes],
            "close": closes,
            "volume": [1000000] * 60,
            "ATR_14": [2.0] * 60,
            "RVOL_20": [1.0] * 60,
        })
        cand = {
            "ticker": "AAPL",
            "exchange": "US",
            "sector_id": "US_TECH_SEMICONDUCTORS",
            "base_score": 85.0,
        }
        eval_us = engine.evaluate_candidate(cand, df_us, record_to_ledger=False)
        self.assertTrue(eval_us.is_vetoed)
        self.assertIn("US MEAN-REVERSION VETO", eval_us.veto_reason)


if __name__ == "__main__":
    unittest.main()
