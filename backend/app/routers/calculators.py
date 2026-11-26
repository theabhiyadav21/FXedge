import math

from fastapi import APIRouter

from ..schemas import (
    BreakevenIn,
    ExpectancyIn,
    PipValueIn,
    PositionSizeIn,
    RiskRewardIn,
)

router = APIRouter(prefix="/calc", tags=["calculators"])


@router.post("/position-size")
def position_size(payload: PositionSizeIn) -> dict:
    stop_distance = abs(payload.entry_price - payload.stop_price)
    if stop_distance == 0:
        return {"error": "Entry and stop cannot be identical"}
    stop_pips = stop_distance / payload.pip_size
    risk_amount = payload.balance * payload.risk_percent / 100
    raw_lots = risk_amount / (stop_pips * payload.pip_value_per_lot)
    steps = max(math.floor(raw_lots / payload.lot_step), 0)
    lots = min(steps * payload.lot_step, payload.max_lot)
    actual_risk = round(lots * stop_pips * payload.pip_value_per_lot, 2)
    return {
        "risk_amount": round(risk_amount, 2),
        "stop_distance": round(stop_distance, 5),
        "stop_pips": round(stop_pips, 1),
        "raw_lots": round(raw_lots, 3),
        "lots": round(lots, 2),
        "units": int(round(lots * 100000)),
        "actual_risk": actual_risk,
        "actual_risk_percent": round(actual_risk / payload.balance * 100, 2),
    }


@router.post("/risk-reward")
def risk_reward(payload: RiskRewardIn) -> dict:
    risk = abs(payload.entry_price - payload.stop_price)
    if risk == 0:
        return {"error": "Entry and stop cannot be identical"}
    if payload.direction == "long":
        reward = payload.target_price - payload.entry_price
        valid_stop = payload.stop_price < payload.entry_price
        valid_target = payload.target_price > payload.entry_price
    else:
        reward = payload.entry_price - payload.target_price
        valid_stop = payload.stop_price > payload.entry_price
        valid_target = payload.target_price < payload.entry_price
    ratio = round(reward / risk, 2)
    return {
        "risk_distance": round(risk, 5),
        "reward_distance": round(reward, 5),
        "ratio": ratio,
        "breakeven_win_rate": round(1 / (1 + ratio) * 100, 2) if ratio > 0 else 100.0,
        "stop_valid": valid_stop,
        "target_valid": valid_target,
        "verdict": "viable" if ratio >= 2 and valid_stop and valid_target else "review setup",
    }


@router.post("/breakeven")
def breakeven(payload: BreakevenIn) -> dict:
    spread_cost = payload.spread_pips * payload.pip_value_per_lot * payload.lot_size
    commission_cost = payload.commission_per_lot * payload.lot_size * 2
    total_cost = spread_cost + commission_cost
    cost_pips = total_cost / (payload.pip_value_per_lot * payload.lot_size)
    offset = cost_pips * payload.pip_size
    price = payload.entry_price + offset if payload.direction == "long" else payload.entry_price - offset
    return {
        "breakeven_price": round(price, 5),
        "cost_money": round(total_cost, 2),
        "cost_pips": round(cost_pips, 1),
        "spread_cost": round(spread_cost, 2),
        "commission_cost": round(commission_cost, 2),
    }


@router.post("/expectancy")
def expectancy(payload: ExpectancyIn) -> dict:
    win_rate = payload.win_rate / 100
    per_trade_r = win_rate * payload.avg_win_r - (1 - win_rate) * payload.avg_loss_r
    breakeven_rate = payload.avg_loss_r / (payload.avg_win_r + payload.avg_loss_r) * 100
    return {
        "expectancy_r": round(per_trade_r, 3),
        "expectancy_per_100_trades": round(per_trade_r * 100, 2),
        "breakeven_win_rate": round(breakeven_rate, 2),
        "edge_percent": round(payload.win_rate - breakeven_rate, 2),
        "status": "profitable" if per_trade_r > 0 else "losing",
    }


@router.post("/kelly")
def kelly(payload: ExpectancyIn) -> dict:
    win_rate = payload.win_rate / 100
    payoff = payload.avg_win_r / payload.avg_loss_r
    fraction = win_rate - (1 - win_rate) / payoff
    fraction = max(min(fraction, 1.0), 0.0)
    return {
        "kelly_fraction": round(fraction, 4),
        "kelly_percent": round(fraction * 100, 2),
        "half_kelly_percent": round(fraction * 50, 2),
        "quarter_kelly_percent": round(fraction * 25, 2),
        "payoff_ratio": round(payoff, 2),
        "recommended_risk_percent": round(min(fraction * 25, 5.0), 2),
        "note": "Fractional Kelly (25%) capped at 5% keeps drawdowns survivable.",
    }


@router.post("/pip-value")
def pip_value(payload: PipValueIn) -> dict:
    value = payload.pip_size * payload.contract_size * payload.lots * payload.quote_to_account_rate
    return {
        "pip_value": round(value, 2),
        "per_point": round(value / 10, 2),
        "per_lot": round(value / payload.lots, 2),
        "units": int(round(payload.lots * payload.contract_size)),
    }
