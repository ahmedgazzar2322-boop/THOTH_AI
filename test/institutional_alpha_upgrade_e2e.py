"""
SABEQ Institutional Alpha Upgrade (v4.0)
End-to-End Master Pipeline Integration Test
Executes a realistic tri-market (EGX, UAE, US) batch across 37 sectors through all 7 Alpha Layers.
"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import time

# Ensure project root is on sys.path
project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if project_root not in sys.path:
    sys.path.insert(0, project_root)

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

import numpy as np
import pandas as pd
from engine import (
    DEFAULT_EXCHANGE_BENCHMARKS,
    INSTITUTIONAL_SECTORS_37,
    InstitutionalAlphaEngine,
    grade_open_signals,
    recalibrate_factor_weights,
)


def run_e2e_tri_market_test() -> None:
    print("=" * 80)
    print(">>> SABEQ v4.0 INSTITUTIONAL ALPHA UPGRADE: END-TO-END TRI-MARKET PIPELINE TEST")
    print("=" * 80)

    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as tmp_db:
        test_db = tmp_db.name
    with tempfile.NamedTemporaryFile(suffix=".json", delete=False) as tmp_cfg:
        test_cfg = tmp_cfg.name

    try:
        engine = InstitutionalAlphaEngine(db_path=test_db, config_path=test_cfg)
        np.random.seed(2026)
        n_days = 120
        dates = pd.date_range("2026-06-01", periods=n_days, freq="B")

        # -----------------------------------------------------------------
        # STEP 1: Pre-Compute Cross-Sectional Contexts for EGX, UAE, and US
        # -----------------------------------------------------------------
        print("\n[Step 1] Preparing Exchange Contexts (Breadth & Multi-Sector RS)...")

        markets_config = {
            "EGX": {
                "benchmark": "EGX30",
                "tickers": ["COMI", "SWDY", "TMGH", "HRHO", "ETEL", "CIEB", "ABUK", "EKHO", "ORAS", "FWRY"],
                "sectors": ["EGX_BANKS", "EGX_METALS_CABLES_INDUSTRIALS", "EGX_REAL_ESTATE", "EGX_NBFS_FINTECH", "EGX_TELECOM_TECH_MEDIA", "EGX_BANKS", "EGX_PETROCHEM_FERTILIZERS", "EGX_PETROCHEM_FERTILIZERS", "EGX_CONTRACTING_ENGINEERING", "EGX_NBFS_FINTECH"],
            },
            "UAE": {
                "benchmark": "DFMGI",
                "tickers": ["EMAAR", "FAB", "ADNOCDIST", "SALIK", "DEWA", "ALDAR", "AIRARABIA", "TECOM", "ENBD", "DIB"],
                "sectors": ["UAE_REAL_ESTATE_REITS", "UAE_BANKS", "UAE_ADNOC_ENERGY", "UAE_MONOPOLY_UTILITIES_TOLLS", "UAE_MONOPOLY_UTILITIES_TOLLS", "UAE_REAL_ESTATE_REITS", "UAE_AVIATION_LOGISTICS_MARINE", "UAE_TELECOM_AI_SPACE_TECH", "UAE_BANKS", "UAE_BANKS"],
            },
            "US": {
                "benchmark": "SPY",
                "tickers": ["NVDA", "JPM", "XOM", "LLY", "CAT", "FCX", "PLTR", "GE", "NEE", "AMZN"],
                "sectors": ["US_TECH_SEMIS_AI", "US_BANKS_INSURERS_FINANCIALS", "US_ENERGY_OIL_URANIUM", "US_BIOTECH_LIFESCIENCES", "US_AEROSPACE_DEFENSE_INDUSTRIALS", "US_MATERIALS_GOLD_MINING", "US_TECH_SEMIS_AI", "US_AEROSPACE_DEFENSE_INDUSTRIALS", "US_UTILITIES_NUCLEAR_POWER", "US_CONSUMER_DISCRETIONARY_LEISURE"],
            },
        }

        ohlcv_store: Dict[str, pd.DataFrame] = {}

        for ex, cfg in markets_config.items():
            t_list = cfg["tickers"]
            s_list = cfg["sectors"]
            sec_map = {t: s_list[i] for i, t in enumerate(t_list)}

            # Generate synthetic correlated price panel
            mkt_drift = 0.0008 if ex != "US" else 0.0005
            mkt_ret = np.random.normal(mkt_drift, 0.012, size=(n_days, 1))
            stk_rets = 0.6 * mkt_ret + 0.4 * np.random.normal(0.0002, 0.015, size=(n_days, len(t_list)))
            closes_df = pd.DataFrame(50.0 * np.exp(np.cumsum(stk_rets, axis=0)), index=dates, columns=t_list)

            # Pre-compute breadth and sector ranking
            ctx = engine.prepare_exchange_context(
                exchange=ex,
                universe_closes=closes_df,
                sector_mapping=sec_map,
            )
            print(f"  * {ex}: Regime={ctx['regime']} ({ctx['pct_above_ema20']:.1f}% > EMA20) | {ctx['precomputation_time_ms']:.2f} ms")

            # Store OHLCV for individual candidate evaluation
            for t in t_list:
                c = closes_df[t]
                h = c * (1.0 + np.abs(np.random.normal(0.008, 0.004, size=n_days)))
                l = c * (1.0 - np.abs(np.random.normal(0.008, 0.004, size=n_days)))
                o = (h + l) / 2.0
                v = np.random.lognormal(14.0, 0.6, size=n_days)
                ohlcv_store[f"{ex}_{t}"] = pd.DataFrame({"open": o, "high": h, "low": l, "close": c, "volume": v}, index=dates)

        # -----------------------------------------------------------------
        # STEP 2: Evaluate 4 Targeted Candidate Archetypes
        # -----------------------------------------------------------------
        print("\n[Step 2] Evaluating 4 Institutional Candidate Archetypes...")

        candidates_to_test = [
            # Candidate 1: EGX Bank Leader (CIB / COMI) — Ideal Setup (Clean Air Pocket + Institutional Flow)
            {
                "archetype": "EGX Institutional #1 Leader (Air Pocket Boost)",
                "raw": {
                    "ticker": "COMI",
                    "exchange": "EGX",
                    "sector_id": "EGX_BANKS",
                    "horizon": "1W",
                    "setup_type": "breakout",
                    "base_score": 84.0,
                    "entry": float(ohlcv_store["EGX_COMI"]["close"].iloc[-1]),
                    "stop_loss": float(ohlcv_store["EGX_COMI"]["close"].iloc[-1] * 0.965),
                    "target_1": float(ohlcv_store["EGX_COMI"]["close"].iloc[-1] * 1.07),
                    "target_2": float(ohlcv_store["EGX_COMI"]["close"].iloc[-1] * 1.15),
                },
                "df": ohlcv_store["EGX_COMI"].copy(),
            },
            # Candidate 2: UAE Energy Stock (ADNOCDIST) — Macro Commodity Catchup
            {
                "archetype": "UAE Energy Stock (Macro Catchup Catalyst)",
                "raw": {
                    "ticker": "ADNOCDIST",
                    "exchange": "UAE",
                    "sector_id": "UAE_ADNOC_ENERGY",
                    "horizon": "2W",
                    "setup_type": "pullback",
                    "base_score": 79.0,
                    "entry": float(ohlcv_store["UAE_ADNOCDIST"]["close"].iloc[-1]),
                    "stop_loss": float(ohlcv_store["UAE_ADNOCDIST"]["close"].iloc[-1] * 0.96),
                    "target_1": float(ohlcv_store["UAE_ADNOCDIST"]["close"].iloc[-1] * 1.08),
                    "target_2": float(ohlcv_store["UAE_ADNOCDIST"]["close"].iloc[-1] * 1.16),
                },
                "df": ohlcv_store["UAE_ADNOCDIST"].copy(),
            },
            # Candidate 3: EGX Trap Stock (SWDY) — Trapped Supply HVN Overhead Wall Veto
            {
                "archetype": "EGX Wall Trap Stock (HVN Overhead Wall Veto)",
                "raw": {
                    "ticker": "SWDY",
                    "exchange": "EGX",
                    "sector_id": "EGX_METALS_CABLES_INDUSTRIALS",
                    "horizon": "1W",
                    "setup_type": "breakout",
                    "base_score": 76.0,
                    "entry": float(ohlcv_store["EGX_SWDY"]["close"].iloc[-1]),
                    "stop_loss": float(ohlcv_store["EGX_SWDY"]["close"].iloc[-1] * 0.95),
                    "target_1": float(ohlcv_store["EGX_SWDY"]["close"].iloc[-1] * 1.05),
                    "target_2": float(ohlcv_store["EGX_SWDY"]["close"].iloc[-1] * 1.10),
                },
                "df": ohlcv_store["EGX_SWDY"].copy(),
                "mod_wall": True,
            },
            # Candidate 4: US Tech Stock (NVDA) — Toxic Dilution / Regulatory Veto
            {
                "archetype": "US Stock with Toxic Dilution / Exhaustion Veto",
                "raw": {
                    "ticker": "NVDA",
                    "exchange": "US",
                    "sector_id": "US_TECH_SEMIS_AI",
                    "horizon": "1W",
                    "setup_type": "breakout",
                    "base_score": 75.0,
                    "entry": float(ohlcv_store["US_NVDA"]["close"].iloc[-1]),
                    "stop_loss": float(ohlcv_store["US_NVDA"]["close"].iloc[-1] * 0.96),
                    "target_1": float(ohlcv_store["US_NVDA"]["close"].iloc[-1] * 1.06),
                    "target_2": float(ohlcv_store["US_NVDA"]["close"].iloc[-1] * 1.12),
                },
                "df": ohlcv_store["US_NVDA"].copy(),
                "mod_climax": True,
            },
        ]

        evaluated_payloads = []

        for cand in candidates_to_test:
            raw = cand["raw"]
            df_in = cand["df"]

            # Apply Scenario Modifications
            if cand.get("mod_wall"):
                c_now = df_in["close"].iloc[-1]
                wall_p = c_now * 1.020
                df_in.loc[df_in.index[-15:-5], "high"] = wall_p * 1.004
                df_in.loc[df_in.index[-15:-5], "low"] = wall_p * 0.996
                df_in.loc[df_in.index[-15:-5], "close"] = wall_p
                df_in.loc[df_in.index[-15:-5], "volume"] = df_in["volume"].max() * 6.0

            if cand.get("mod_climax"):
                # Parabolic extension + outside reversal
                df_in.loc[df_in.index[-12:-1], "close"] = df_in["close"].iloc[-15] * np.linspace(1.05, 1.25, 11)
                c_ext = df_in["close"].iloc[-2]
                df_in.loc[df_in.index[-1], "open"] = c_ext * 1.04
                df_in.loc[df_in.index[-1], "high"] = c_ext * 1.06
                df_in.loc[df_in.index[-1], "low"] = c_ext * 0.98
                df_in.loc[df_in.index[-1], "close"] = c_ext * 0.985
                df_in.loc[df_in.index[-1], "volume"] = df_in["volume"].mean() * 4.0

            t0 = time.perf_counter()
            res = engine.evaluate_candidate(raw, df_in)
            t_ms = (time.perf_counter() - t0) * 1000.0

            evaluated_payloads.append((cand["archetype"], res, t_ms))

        # -----------------------------------------------------------------
        # STEP 3: Display Standardized Payloads
        # -----------------------------------------------------------------
        print("\n" + "=" * 80)
        print(">>> FINAL ENRICHED STANDARDIZED PAYLOADS (UI / PDF / EXCEL CARDS)")
        print("=" * 80)

        for arch_title, payload, t_ms in evaluated_payloads:
            print(f"\n[{arch_title}] — Latency: {t_ms:.2f} ms")
            print(f"  Ticker & Market   : {payload.ticker} ({payload.exchange}) | {payload.sector_id}")
            print(f"  Regime & Horizon  : {payload.market_regime_tag} | {payload.horizon} ({payload.setup_type.upper()})")
            print(f"  Prices & Risk Corridor:")
            print(f"    - Entry: {payload.entry_price:.2f} | Stop: {payload.stop_loss:.2f} | T1: {payload.target_1:.2f} | T2: {payload.target_2:.2f}")
            print(f"  Institutional Score: {payload.institutional_conviction_score:.1f} / 99.9 (Base: {payload.base_sector_score})")
            print(f"  Volume Profile    : {payload.volume_profile_status}")
            print(f"  Smart Money Flow  : {payload.smart_money_flow_state}")
            print(f"  Sector Leadership : {payload.sector_rs_rank_label}")
            print(f"  Cross-Asset Arb   : {payload.cross_asset_catalyst}")
            print(f"  Veto Decision     : Vetoed={payload.is_vetoed} (Reason: {payload.veto_reason or 'None'})")
            print(f"  Arabic User Badge : {payload.arabic_summary_badge}")

        # Assertions
        # 1. COMI must pass with high conviction
        assert evaluated_payloads[0][1].is_vetoed is False, "COMI should pass without veto"
        assert evaluated_payloads[0][1].institutional_conviction_score >= 80.0

        # 2. SWDY wall trap must be vetoed
        assert evaluated_payloads[2][1].is_vetoed is True, "SWDY wall trap must be vetoed"
        assert "HVN" in evaluated_payloads[2][1].veto_reason

        # 3. NVDA climax must be vetoed
        assert evaluated_payloads[3][1].is_vetoed is True, "NVDA climax must be vetoed"
        assert "EXHAUSTION" in evaluated_payloads[3][1].veto_reason

        # -----------------------------------------------------------------
        # STEP 4: Test Closed-Loop Self-Learning Recalibration on Ledger
        # -----------------------------------------------------------------
        print("\n" + "=" * 80)
        print(">>> STEP 4: CLOSED-LOOP SELF-LEARNING TELEMETRY VERIFICATION")
        print("=" * 80)

        # Grade signals with forward price simulator
        forward_dict = {
            "COMI": ohlcv_store["EGX_COMI"].tail(10),
            "ADNOCDIST": ohlcv_store["UAE_ADNOCDIST"].tail(10),
        }
        n_graded = grade_open_signals(test_db, forward_dict)
        print(f"  * Telemetry Signals Graded: {n_graded}")

        # Recalibrate factor weights
        recal_out = recalibrate_factor_weights(
            db_path=test_db,
            config_path=test_cfg,
            min_sample_threshold=2,  # lowered for unit test verification
            learning_rate=0.15,
        )
        print(f"  * Self-Learning Weight Recalibration Status: {recal_out['status']}")
        print(f"  * Total Active Buckets Recalibrated: {recal_out['total_buckets']}")

        # Print Sample JSON Payload
        sample_json = json.dumps(evaluated_payloads[0][1].to_dict(), indent=2, ensure_ascii=False)
        print("\n[Sample Full Enriched Output Payload for UI / Exporters]:")
        print(sample_json[:950] + "\n  ... [truncated for display]")

    finally:
        if os.path.exists(test_db):
            os.remove(test_db)
        if os.path.exists(test_cfg):
            os.remove(test_cfg)

    print("\n" + "=" * 80)
    print(">>> SABEQ INSTITUTIONAL ALPHA UPGRADE (v4.0) END-TO-END TEST PASSED!")
    print("=" * 80)


if __name__ == "__main__":
    run_e2e_tri_market_test()
