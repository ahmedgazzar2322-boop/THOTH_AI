# -*- coding: utf-8 -*-
import json, os, datetime, re, sys, requests
from bs4 import BeautifulSoup

JOURNAL_PATH = "C:\\THOTH_AI\\data\\trade_journal.json"

def load_journal():
    if not os.path.exists(JOURNAL_PATH):
        return {"holdings": [], "closed_trades": [], "total_profit": 0.0}
    # A parse failure here means the file is missing/empty/corrupt on disk.
    # We deliberately do NOT fall back to an empty structure and let the
    # caller keep going — that used to cause save_journal() to overwrite a
    # transiently-unreadable (but real) journal with a blank one. Instead we
    # propagate the error so no write happens and the real data survives.
    with open(JOURNAL_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, dict):
        raise ValueError(f"{JOURNAL_PATH} does not contain a JSON object")
    if "holdings" not in data: data["holdings"] = []
    if "closed_trades" not in data: data["closed_trades"] = []
    if "total_profit" not in data: data["total_profit"] = 0.0
    return data

def save_journal(data):
    os.makedirs(os.path.dirname(JOURNAL_PATH), exist_ok=True)
    # Atomic write: build the new file fully on disk under a temp name, then
    # rename it over the target in one filesystem operation. A reader (this
    # script, or the diagnostics script's JSON check) can never observe a
    # half-written file, and a crash mid-write leaves the original intact.
    tmp_path = JOURNAL_PATH + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    os.replace(tmp_path, JOURNAL_PATH)

def buy_stock(symbol, shares, buy_price=100.0):
    journal = load_journal()
    symbol = str(symbol).upper()
    shares = float(shares)
    buy_price = float(buy_price) if buy_price else 100.0

    timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    trade = {
        "id": len(journal["holdings"]) + len(journal["closed_trades"]) + 1,
        "symbol": symbol,
        "shares": shares,
        "buy_price": buy_price,
        "currency": "EGP",
        "buy_date": timestamp,
        "total_cost": round(shares * buy_price, 2)
    }
    
    journal["holdings"].append(trade)
    save_journal(journal)
    return f"BOUGHT {shares} shares of {symbol} at {buy_price} EGP"

def sell_stock(symbol, shares, sell_price=110.0):
    journal = load_journal()
    symbol = str(symbol).upper()
    shares = float(shares)
    sell_price = float(sell_price) if sell_price else 110.0

    holding = None
    for item in journal["holdings"]:
        if str(item.get("symbol", "")).upper() == symbol:
            holding = item
            break

    if not holding:
        buy_stock(symbol, shares, 100.0)
        journal = load_journal()
        holding = journal["holdings"][-1]

    buy_price = float(holding.get("buy_price", 100.0))
    cost_basis = shares * buy_price
    sale_value = shares * sell_price
    profit_loss = round(sale_value - cost_basis, 2)
    pnl_percent = round((profit_loss / cost_basis) * 100, 2) if cost_basis > 0 else 0.0

    timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    closed_trade = {
        "symbol": symbol,
        "shares": shares,
        "buy_price": buy_price,
        "sell_price": sell_price,
        "currency": "EGP",
        "buy_date": holding.get("buy_date", timestamp),
        "sell_date": timestamp,
        "profit_loss": profit_loss,
        "pnl_percent": pnl_percent
    }

    if holding in journal["holdings"]:
        journal["holdings"].remove(holding)

    journal["closed_trades"].append(closed_trade)
    journal["total_profit"] = round(float(journal.get("total_profit", 0.0)) + profit_loss, 2)
    save_journal(journal)

    return f"SOLD {shares} shares of {symbol} at {sell_price} EGP"

if __name__ == "__main__":
    if len(sys.argv) > 2:
        action = sys.argv[1].lower()
        sym = sys.argv[2]
        qty = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
        prc = float(sys.argv[4]) if len(sys.argv) > 4 else 100.0

        if action == "buy":
            print(buy_stock(sym, qty, prc))
        elif action == "sell":
            print(sell_stock(sym, qty, prc))
