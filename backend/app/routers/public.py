from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Trade, User
from ..services import analytics_service

router = APIRouter(prefix="/public", tags=["public"])


@router.get("/{username}")
def profile(username: str, db: Session = Depends(get_db)) -> dict:
    user = db.scalar(select(User).where(User.username == username.lower()))
    if user is None or not user.is_public:
        raise HTTPException(status_code=404, detail="Profile not found or private")
    summary = analytics_service.build_summary(db, user.id)
    curve = analytics_service.equity_curve(db, user.id)
    recent = list(
        db.scalars(
            select(Trade)
            .where(Trade.user_id == user.id, Trade.status == "closed")
            .order_by(Trade.closed_at.desc())
            .limit(10)
        )
    )
    return {
        "username": user.username,
        "full_name": user.full_name,
        "bio": user.bio,
        "joined": user.created_at.isoformat(),
        "summary": {
            key: summary[key]
            for key in (
                "total_trades",
                "win_rate",
                "net_pnl",
                "profit_factor",
                "avg_r",
                "expectancy_r",
                "max_drawdown_percent",
                "return_percent",
                "longest_win_streak",
            )
        },
        "equity_curve": curve[-120:],
        "r_distribution": analytics_service.r_distribution(db, user.id),
        "by_session": analytics_service.breakdown(db, user.id, "session"),
        "recent_trades": [
            {
                "symbol": trade.symbol,
                "direction": trade.direction,
                "r_multiple": trade.r_multiple,
                "pnl": trade.pnl,
                "closed_at": (trade.closed_at or trade.opened_at).isoformat(),
            }
            for trade in recent
        ],
    }
