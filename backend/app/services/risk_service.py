from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Account, Trade, User
from .analytics_service import account_balance, close_time, closed_trades
from .trade_math import open_risk_money, risk_percent_of_balance


def guardrails(db: Session, user: User) -> list[dict]:
    accounts = list(db.scalars(select(Account).where(Account.user_id == user.id).order_by(Account.id)))
    now = datetime.now(timezone.utc)
    today = now.date()
    week_start = (now - timedelta(days=today.weekday())).date()
    results = []

    for account in accounts:
        balance = account_balance(db, account)
        closed = closed_trades(db, user.id, account.id)
        todays_trades = [t for t in closed if close_time(t).date() == today]
        weekly_trades = [t for t in closed if close_time(t).date() >= week_start]
        day_pnl = round(sum(float(t.pnl or 0) for t in todays_trades), 2)
        week_pnl = round(sum(float(t.pnl or 0) for t in weekly_trades), 2)
        daily_limit = round(balance * account.max_daily_loss_percent / 100, 2)
        daily_used = round(abs(min(day_pnl, 0)) / daily_limit * 100, 1) if daily_limit else 0.0

        open_trades = list(
            db.scalars(
                select(Trade).where(Trade.account_id == account.id, Trade.status == "open")
            )
        )
        open_risk = round(sum(open_risk_money(t) for t in open_trades), 2)
        open_risk_percent = round(open_risk / balance * 100, 2) if balance else 0.0

        alerts: list[dict] = []
        status = "ok"

        if daily_limit and day_pnl <= -daily_limit:
            alerts.append(
                {
                    "level": "critical",
                    "message": f"Daily loss limit hit ({day_pnl:.2f} of -{daily_limit:.2f}). Stop trading today.",
                }
            )
            status = "locked"
        elif daily_limit and day_pnl <= -0.7 * daily_limit:
            alerts.append(
                {
                    "level": "warning",
                    "message": f"70% of the daily loss budget is used ({day_pnl:.2f}).",
                }
            )
            status = "watch"

        for trade in open_trades:
            trade_risk = risk_percent_of_balance(trade, balance)
            if trade_risk > account.max_risk_percent:
                alerts.append(
                    {
                        "level": "warning",
                        "message": f"{trade.symbol} risks {trade_risk}% of balance, above the {account.max_risk_percent}% rule.",
                    }
                )
                status = "watch" if status == "ok" else status

        if open_risk_percent > account.max_risk_percent * 3:
            alerts.append(
                {
                    "level": "warning",
                    "message": f"Open exposure is {open_risk_percent}% of balance across {len(open_trades)} trades.",
                }
            )
            status = "watch" if status == "ok" else status

        if not alerts:
            alerts.append({"level": "ok", "message": "All risk limits respected."})

        results.append(
            {
                "account_id": account.id,
                "account_name": account.name,
                "status": status,
                "balance": balance,
                "day_pnl": day_pnl,
                "week_pnl": week_pnl,
                "daily_loss_limit": daily_limit,
                "daily_budget_used_percent": daily_used,
                "open_trades": len(open_trades),
                "open_risk": open_risk,
                "open_risk_percent": open_risk_percent,
                "max_risk_percent": account.max_risk_percent,
                "max_daily_loss_percent": account.max_daily_loss_percent,
                "alerts": alerts,
            }
        )
    return results
