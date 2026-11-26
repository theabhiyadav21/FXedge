import math


def pip_size(symbol: str) -> float:
    code = symbol.upper()
    if "JPY" in code:
        return 0.01
    if code.startswith("XAU"):
        return 0.1
    if code.startswith("XAG"):
        return 0.01
    if any(index in code for index in ("US30", "NAS100", "SPX500", "GER40", "UK100")):
        return 1.0
    return 0.0001


def pip_value_per_lot(symbol: str) -> float:
    code = symbol.upper()
    if "JPY" in code:
        return 6.8
    if code.startswith("XAU"):
        return 10.0
    if code.startswith("XAG"):
        return 50.0
    if any(index in code for index in ("US30", "NAS100", "SPX500", "GER40", "UK100")):
        return 1.0
    return 10.0


def planned_rr(direction: str, entry: float, stop: float | None, target: float | None) -> float | None:
    if stop is None or target is None:
        return None
    risk = abs(entry - stop)
    if risk <= 0:
        return None
    if direction == "long":
        reward = target - entry
    else:
        reward = entry - target
    if reward <= 0:
        return None
    return round(reward / risk, 2)


def risk_amount(
    balance: float,
    risk_percent: float,
    entry: float,
    stop: float,
    pip: float,
    pip_value: float,
) -> float:
    stop_pips = abs(entry - stop) / pip
    lots = (balance * risk_percent / 100) / max(stop_pips * pip_value, 1e-9)
    return round(lots * stop_pips * pip_value, 2)


def estimate_pnl(symbol: str, direction: str, entry: float, exit_price: float, lots: float) -> float:
    pip = pip_size(symbol)
    value = pip_value_per_lot(symbol)
    sign = 1 if direction == "long" else -1
    pips = ((exit_price - entry) * sign) / pip
    return round(pips * value * lots, 2)


def r_multiple(direction: str, entry: float, stop: float | None, exit_price: float | None) -> float | None:
    if stop is None or exit_price is None:
        return None
    risk = abs(entry - stop)
    if risk <= 0:
        return None
    sign = 1 if direction == "long" else -1
    return round(((exit_price - entry) * sign) / risk, 2)


def open_risk_money(trade, stop: float | None = None) -> float:
    level = stop if stop is not None else trade.stop_loss
    if level is None:
        return 0.0
    pip = pip_size(trade.symbol)
    value = pip_value_per_lot(trade.symbol)
    pips = abs(trade.entry_price - level) / pip
    return round(pips * value * trade.lot_size, 2)


def risk_percent_of_balance(trade, balance: float, stop: float | None = None) -> float:
    if balance <= 0:
        return 0.0
    return round(open_risk_money(trade, stop) / balance * 100, 2)


def safe_div(numerator: float, denominator: float, fallback: float = 0.0) -> float:
    if denominator == 0 or math.isnan(denominator):
        return fallback
    return numerator / denominator
