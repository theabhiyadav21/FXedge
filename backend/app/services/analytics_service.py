from collections import defaultdict
from datetime import datetime, timedelta, timezone
from statistics import mean, pstdev

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Account, Trade
from .trade_math import open_risk_money


def close_time(trade: Trade) -> datetime:
    return trade.closed_at or trade.opened_at or trade.created_at


def get_account(db: Session, user_id: int, account_id: int | None) -> Account | None:
    if account_id is None:
        return None
    account = db.get(Account, account_id)
    if account is None or account.user_id != user_id:
        return None
    return account


def closed_trades(db: Session, user_id: int, account_id: int | None = None) -> list[Trade]:
    stmt = select(Trade).where(Trade.user_id == user_id, Trade.status == "closed")
    if account_id is not None:
        stmt = stmt.where(Trade.account_id == account_id)
    return list(db.scalars(stmt.order_by(Trade.closed_at.asc(), Trade.id.asc())))


def starting_equity(db: Session, user_id: int, account_id: int | None = None) -> float:
    stmt = select(func.coalesce(func.sum(Account.starting_balance), 0.0)).where(
        Account.user_id == user_id
    )
    if account_id is not None:
        stmt = stmt.where(Account.id == account_id)
    return float(db.scalar(stmt) or 0.0)


def account_balance(db: Session, account: Account) -> float:
    total = db.scalar(
        select(func.coalesce(func.sum(Trade.pnl), 0.0)).where(
            Trade.account_id == account.id, Trade.status == "closed"
        )
    )
    return round(account.starting_balance + float(total or 0.0), 2)


def account_open_risk(db: Session, account_id: int) -> float:
    trades = db.scalars(
        select(Trade).where(Trade.account_id == account_id, Trade.status == "open")
    )
    return round(sum(open_risk_money(t) for t in trades), 2)


def max_drawdown(equity_points: list[float]) -> tuple[float, float]:
    peak = equity_points[0] if equity_points else 0.0
    worst = 0.0
    worst_percent = 0.0
    for value in equity_points:
        peak = max(peak, value)
        drop = value - peak
        if drop < worst:
            worst = drop
            worst_percent = drop / peak * 100 if peak else 0.0
    return round(worst, 2), round(worst_percent, 2)


def streaks(pnls: list[float]) -> dict:
    best_win = 0
    best_loss = 0
    current = 0
    current_kind = "none"
    for pnl in pnls:
        if pnl > 0:
            current = current + 1 if current_kind == "win" else 1
            current_kind = "win"
            best_win = max(best_win, current)
        elif pnl < 0:
            current = current + 1 if current_kind == "loss" else 1
            current_kind = "loss"
            best_loss = max(best_loss, current)
        else:
            current = 0
            current_kind = "none"
    return {
        "current_streak": current if current_kind != "none" else 0,
        "current_streak_type": current_kind,
        "longest_win_streak": best_win,
        "longest_loss_streak": best_loss,
    }


def build_summary(db: Session, user_id: int, account_id: int | None = None) -> dict:
    trades = closed_trades(db, user_id, account_id)
    pnls = [float(t.pnl or 0.0) for t in trades]
    wins = [p for p in pnls if p > 0]
    losses = [p for p in pnls if p < 0]
    gross_win = round(sum(wins), 2)
    gross_loss = round(abs(sum(losses)), 2)
    net = round(sum(pnls), 2)
    start_equity = starting_equity(db, user_id, account_id)
    win_rate = round(len(wins) / len(pnls) * 100, 2) if pnls else 0.0
    avg_win = round(mean(wins), 2) if wins else 0.0
    avg_loss = round(mean(losses), 2) if losses else 0.0
    profit_factor = round(gross_win / gross_loss, 2) if gross_loss else round(gross_win, 2)
    r_values = [float(t.r_multiple) for t in trades if t.r_multiple is not None]
    avg_r = round(mean(r_values), 2) if r_values else 0.0
    r_std = round(pstdev(r_values), 2) if len(r_values) > 1 else 0.0
    equity_points = [start_equity]
    for pnl in pnls:
        equity_points.append(equity_points[-1] + pnl)
    dd_value, dd_percent = max_drawdown(equity_points)
    expectancy = round(win_rate / 100 * avg_win + (1 - win_rate / 100) * avg_loss, 2)
    expectancy_r = round(
        win_rate / 100 * (mean([t.r_multiple for t in trades if (t.r_multiple or 0) > 0]) or 0)
        + (1 - win_rate / 100) * (mean([t.r_multiple for t in trades if (t.r_multiple or 0) < 0]) or 0),
        2,
    ) if r_values else 0.0
    returns = [pnl / start_equity for pnl in pnls] if start_equity else []
    sharpe = 0.0
    if len(returns) > 1 and pstdev(returns) > 0:
        sharpe = round(mean(returns) / pstdev(returns) * (len(returns) ** 0.5), 2)
    summary = {
        "total_trades": len(pnls),
        "wins": len(wins),
        "losses": len(losses),
        "breakeven": len(pnls) - len(wins) - len(losses),
        "win_rate": win_rate,
        "net_pnl": net,
        "gross_win": gross_win,
        "gross_loss": gross_loss,
        "profit_factor": profit_factor,
        "avg_win": avg_win,
        "avg_loss": avg_loss,
        "expectancy": expectancy,
        "expectancy_r": expectancy_r,
        "avg_r": avg_r,
        "r_std": r_std,
        "sharpe": sharpe,
        "starting_equity": round(start_equity, 2),
        "current_equity": round(equity_points[-1], 2),
        "return_percent": round(net / start_equity * 100, 2) if start_equity else 0.0,
        "best_trade": round(max(pnls), 2) if pnls else 0.0,
        "worst_trade": round(min(pnls), 2) if pnls else 0.0,
        "max_drawdown": dd_value,
        "max_drawdown_percent": dd_percent,
        "avg_hold_hours": round(
            mean(
                [
                    (close_time(t) - t.opened_at).total_seconds() / 3600
                    for t in trades
                    if t.opened_at and close_time(t)
                ]
            ),
            1,
        ) if trades else 0.0,
    }
    summary.update(streaks(pnls))
    return summary


def equity_curve(db: Session, user_id: int, account_id: int | None = None) -> list[dict]:
    trades = closed_trades(db, user_id, account_id)
    start = starting_equity(db, user_id, account_id)
    daily: dict[str, dict] = defaultdict(lambda: {"pnl": 0.0, "trades": 0, "wins": 0})
    for trade in trades:
        key = close_time(trade).date().isoformat()
        daily[key]["pnl"] += float(trade.pnl or 0.0)
        daily[key]["trades"] += 1
        if (trade.pnl or 0) > 0:
            daily[key]["wins"] += 1
    curve = [{"date": trades[0].opened_at.date().isoformat() if trades else datetime.now(timezone.utc).date().isoformat(), "equity": round(start, 2), "pnl": 0.0, "trades": 0}]
    equity = start
    for day in sorted(daily):
        bucket = daily[day]
        equity += bucket["pnl"]
        curve.append(
            {
                "date": day,
                "equity": round(equity, 2),
                "pnl": round(bucket["pnl"], 2),
                "trades": bucket["trades"],
                "wins": bucket["wins"],
            }
        )
    return curve


def r_distribution(db: Session, user_id: int, account_id: int | None = None) -> list[dict]:
    trades = closed_trades(db, user_id, account_id)
    buckets = [
        ("<-2R", -99.0, -2.0),
        ("-2R to -1R", -2.0, -1.0),
        ("-1R to 0R", -1.0, 0.0),
        ("0R to 1R", 0.0, 1.0),
        ("1R to 2R", 1.0, 2.0),
        ("2R to 3R", 2.0, 3.0),
        ("3R to 4R", 3.0, 4.0),
        (">4R", 4.0, 99.0),
    ]
    counts = {label: 0 for label, _, _ in buckets}
    for trade in trades:
        if trade.r_multiple is None:
            continue
        value = float(trade.r_multiple)
        for label, low, high in buckets:
            if low <= value < high:
                counts[label] += 1
                break
    total = sum(counts.values())
    return [
        {"bucket": label, "count": counts[label], "percent": round(counts[label] / total * 100, 1) if total else 0.0}
        for label, _, _ in buckets
    ]


def breakdown(db: Session, user_id: int, group_by: str, account_id: int | None = None) -> list[dict]:
    trades = closed_trades(db, user_id, account_id)
    groups: dict[str, list[Trade]] = defaultdict(list)
    for trade in trades:
        if group_by == "strategy":
            key = str(trade.strategy_id) if trade.strategy_id else "unassigned"
        elif group_by == "direction":
            key = trade.direction
        elif group_by == "symbol":
            key = trade.symbol.upper()
        elif group_by == "emotion":
            key = trade.emotion or "neutral"
        elif group_by == "weekday":
            key = close_time(trade).strftime("%a")
        else:
            key = trade.session or "london"
        groups[key].append(trade)
    rows = []
    for key, items in groups.items():
        pnls = [float(t.pnl or 0.0) for t in items]
        wins = len([p for p in pnls if p > 0])
        r_values = [float(t.r_multiple) for t in items if t.r_multiple is not None]
        rows.append(
            {
                "key": key,
                "trades": len(items),
                "wins": wins,
                "win_rate": round(wins / len(items) * 100, 1) if items else 0.0,
                "net_pnl": round(sum(pnls), 2),
                "avg_r": round(mean(r_values), 2) if r_values else 0.0,
            }
        )
    return sorted(rows, key=lambda row: row["net_pnl"], reverse=True)


def calendar_heatmap(db: Session, user_id: int, account_id: int | None = None, days: int = 120) -> list[dict]:
    trades = closed_trades(db, user_id, account_id)
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).date()
    daily: dict[str, dict] = {}
    for trade in trades:
        key = close_time(trade).date()
        if key < cutoff:
            continue
        iso = key.isoformat()
        bucket = daily.setdefault(iso, {"date": iso, "pnl": 0.0, "trades": 0, "wins": 0})
        bucket["pnl"] += float(trade.pnl or 0.0)
        bucket["trades"] += 1
        if (trade.pnl or 0) > 0:
            bucket["wins"] += 1
    return [
        {
            "date": value["date"],
            "pnl": round(value["pnl"], 2),
            "trades": value["trades"],
            "wins": value["wins"],
        }
        for value in sorted(daily.values(), key=lambda item: item["date"])
    ]


def build_dashboard(db: Session, user_id: int, account_id: int | None = None) -> dict:
    return {
        "summary": build_summary(db, user_id, account_id),
        "equity_curve": equity_curve(db, user_id, account_id),
        "r_distribution": r_distribution(db, user_id, account_id),
        "by_session": breakdown(db, user_id, "session", account_id),
        "by_symbol": breakdown(db, user_id, "symbol", account_id),
        "by_emotion": breakdown(db, user_id, "emotion", account_id),
        "by_strategy": breakdown(db, user_id, "strategy", account_id),
        "by_weekday": breakdown(db, user_id, "weekday", account_id),
        "calendar": calendar_heatmap(db, user_id, account_id),
    }
