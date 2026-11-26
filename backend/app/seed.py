import random
from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from .config import settings
from .database import Base, SessionLocal, engine
from .models import Account, Strategy, Trade, User
from .security import hash_password
from .services.trade_math import pip_size, pip_value_per_lot, planned_rr, r_multiple

SYMBOLS = {
    "EURUSD": 1.0850,
    "GBPUSD": 1.2720,
    "USDJPY": 151.40,
    "XAUUSD": 2330.0,
    "AUDUSD": 0.6610,
    "USDCAD": 1.3580,
    "NAS100": 18250.0,
}
STRATEGIES = [
    ("London Breakout", "Trade the first clean break of the Asian range after the London open."),
    ("Order Block Reversal", "Wait for a liquidity sweep into an unmitigated order block on H1."),
    ("Trend Pullback", "Enter on the 50% retracement of the last impulse in the direction of the daily trend."),
    ("News Momentum", "Fade the first overreaction candle after a high impact economic release."),
]
EMOTIONS = ["confident", "neutral", "fearful", "greedy", "fomo", "revenge"]
SESSIONS = ["asian", "london", "newyork"]


def build_price(symbol: str) -> float:
    base = SYMBOLS[symbol]
    if "JPY" in symbol:
        return round(base + random.uniform(-1.2, 1.2), 3)
    if symbol.startswith("XAU") or symbol == "NAS100":
        return round(base + random.uniform(-40, 40), 2)
    return round(base + random.uniform(-0.02, 0.02), 5)


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        existing = db.scalar(select(User).where(User.email == "demo@fxedge.app"))
        if existing:
            print("Demo user already exists: demo@fxedge.app / demo1234")
            return
        user = User(
            email="demo@fxedge.app",
            username="demo",
            hashed_password=hash_password("demo1234"),
            full_name="Demo Trader",
            bio="Systematic intraday trader. London session only. Risk 1% per idea.",
            is_public=True,
        )
        db.add(user)
        db.flush()

        account = Account(
            user_id=user.id,
            name="FTMO Challenge",
            broker="FTMO",
            currency="USD",
            starting_balance=10000.0,
            max_risk_percent=1.0,
            max_daily_loss_percent=5.0,
            is_default=True,
        )
        second = Account(
            user_id=user.id,
            name="Personal Swing",
            broker="IC Markets",
            currency="USD",
            starting_balance=5000.0,
            max_risk_percent=2.0,
            max_daily_loss_percent=6.0,
            is_default=False,
        )
        db.add_all([account, second])
        db.flush()

        strategies = [
            Strategy(user_id=user.id, name=name, description=description)
            for name, description in STRATEGIES
        ]
        db.add_all(strategies)
        db.flush()

        random.seed(2026)
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        balance = account.starting_balance

        for index in range(150):
            symbol = random.choice(list(SYMBOLS))
            direction = random.choice(["long", "short"])
            entry = build_price(symbol)
            pip = pip_size(symbol)
            pip_value = pip_value_per_lot(symbol)
            stop_pips = random.randint(15, 50)
            rr_target = round(random.uniform(1.4, 4.0), 1)
            sign = 1 if direction == "long" else -1
            stop = round(entry - sign * stop_pips * pip, 5)
            target = round(entry + sign * stop_pips * rr_target * pip, 5)
            lots = round(random.choice([0.2, 0.3, 0.5, 0.5, 0.8, 1.0]), 2)

            win = random.random() < 0.55
            if win:
                achieved = round(random.uniform(0.7, min(rr_target, 3.6)), 2)
            else:
                achieved = -round(random.choice([0.4, 0.6, 1.0, 1.0, 1.0, 1.2]), 2)
            exit_price = round(entry + sign * achieved * stop_pips * pip, 5)
            pnl = round(achieved * stop_pips * pip_value * lots, 2)
            balance += pnl

            days_ago = random.randint(0, 110)
            hour = random.choices([3, 8, 9, 10, 14, 15, 16], weights=[1, 3, 4, 3, 2, 2, 1])[0]
            opened = (now - timedelta(days=days_ago)).replace(
                hour=hour, minute=random.randint(0, 59), second=0, microsecond=0
            )
            hold_minutes = random.randint(25, 400)
            closed = opened + timedelta(minutes=hold_minutes)
            session = "asian" if hour < 7 else ("london" if hour < 12 else "newyork")

            trade = Trade(
                user_id=user.id,
                account_id=account.id if index % 5 != 0 else second.id,
                strategy_id=random.choice(strategies).id if random.random() > 0.15 else None,
                symbol=symbol,
                direction=direction,
                entry_price=entry,
                exit_price=exit_price,
                stop_loss=stop,
                take_profit=target,
                lot_size=lots,
                status="closed",
                pnl=pnl,
                session=session,
                emotion=random.choices(
                    EMOTIONS, weights=[4, 5, 2, 2, 2, 1]
                )[0],
                notes=random.choice(
                    [
                        "Clean setup, followed the plan.",
                        "Entered slightly early, price came back before running.",
                        "Moved stop to breakeven too fast.",
                        "Textbook liquidity sweep into the block.",
                        "No clear reason to enter, chased the candle.",
                    ]
                ),
                tags=random.choice(["A+", "B", "news", "reversal", "continuation"]),
                opened_at=opened,
                closed_at=closed,
            )
            trade.planned_rr = planned_rr(direction, entry, stop, target)
            trade.r_multiple = r_multiple(direction, entry, stop, exit_price)
            db.add(trade)

        for index in range(6):
            symbol = random.choice(list(SYMBOLS))
            direction = random.choice(["long", "short"])
            entry = build_price(symbol)
            pip = pip_size(symbol)
            sign = 1 if direction == "long" else -1
            stop_pips = random.randint(20, 45)
            db.add(
                Trade(
                    user_id=user.id,
                    account_id=account.id,
                    strategy_id=random.choice(strategies).id,
                    symbol=symbol,
                    direction=direction,
                    entry_price=entry,
                    stop_loss=round(entry - sign * stop_pips * pip, 5),
                    take_profit=round(entry + sign * stop_pips * 2.5 * pip, 5),
                    lot_size=0.2,
                    status="open",
                    session="london",
                    emotion="confident",
                    opened_at=now - timedelta(hours=random.randint(1, 20)),
                    planned_rr=2.5,
                )
            )

        db.commit()
        print("Demo data ready")
        print("Login: demo@fxedge.app / demo1234")
        print("Public profile: /u/demo")
    finally:
        db.close()


if __name__ == "__main__":
    main()
