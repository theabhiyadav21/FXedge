from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, get_owned_account
from ..models import Strategy, Trade, User
from ..schemas import TradeClose, TradeIn, TradeOut, TradeUpdate
from ..services.trade_math import estimate_pnl, planned_rr, r_multiple

router = APIRouter(prefix="/trades", tags=["trades"])


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def apply_derived(trade: Trade) -> None:
    trade.planned_rr = planned_rr(
        trade.direction, trade.entry_price, trade.stop_loss, trade.take_profit
    )
    if trade.status == "closed":
        if trade.closed_at is None:
            trade.closed_at = utcnow()
        if trade.pnl is None and trade.exit_price is not None:
            trade.pnl = estimate_pnl(
                trade.symbol, trade.direction, trade.entry_price, trade.exit_price, trade.lot_size
            )
        trade.r_multiple = r_multiple(
            trade.direction, trade.entry_price, trade.stop_loss, trade.exit_price
        )
    else:
        trade.pnl = None
        trade.r_multiple = None


def owned_trade(db: Session, user: User, trade_id: int) -> Trade:
    trade = db.get(Trade, trade_id)
    if trade is None or trade.user_id != user.id:
        raise HTTPException(status_code=404, detail="Trade not found")
    return trade


@router.get("")
def list_trades(
    account_id: int | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    symbol: str | None = None,
    strategy_id: int | None = None,
    session: str | None = None,
    direction: str | None = None,
    search: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    conditions = [Trade.user_id == current_user.id]
    if account_id is not None:
        conditions.append(Trade.account_id == account_id)
    if status_filter:
        conditions.append(Trade.status == status_filter)
    if symbol:
        conditions.append(Trade.symbol.ilike(f"%{symbol}%"))
    if strategy_id is not None:
        conditions.append(Trade.strategy_id == strategy_id)
    if session:
        conditions.append(Trade.session == session)
    if direction:
        conditions.append(Trade.direction == direction)
    if search:
        pattern = f"%{search}%"
        conditions.append(
            or_(Trade.symbol.ilike(pattern), Trade.notes.ilike(pattern), Trade.tags.ilike(pattern))
        )
    total = db.scalar(select(func.count(Trade.id)).where(*conditions)) or 0
    rows = db.scalars(
        select(Trade)
        .where(*conditions)
        .order_by(Trade.opened_at.desc(), Trade.id.desc())
        .offset(offset)
        .limit(limit)
    )
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "items": [TradeOut.model_validate(trade) for trade in rows],
    }


@router.post("", response_model=TradeOut, status_code=status.HTTP_201_CREATED)
def create_trade(
    payload: TradeIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Trade:
    get_owned_account(db, current_user, payload.account_id)
    if payload.strategy_id is not None:
        strategy = db.get(Strategy, payload.strategy_id)
        if strategy is None or strategy.user_id != current_user.id:
            raise HTTPException(status_code=404, detail="Strategy not found")
    data = payload.model_dump()
    trade = Trade(
        user_id=current_user.id,
        **data,
        opened_at=payload.opened_at or utcnow(),
    )
    if trade.status == "closed" and payload.closed_at is None and trade.closed_at is None:
        trade.closed_at = utcnow()
    apply_derived(trade)
    db.add(trade)
    db.commit()
    db.refresh(trade)
    return trade


@router.patch("/{trade_id}", response_model=TradeOut)
def update_trade(
    trade_id: int,
    payload: TradeUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Trade:
    trade = owned_trade(db, current_user, trade_id)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(trade, field, value)
    apply_derived(trade)
    db.commit()
    db.refresh(trade)
    return trade


@router.post("/{trade_id}/close", response_model=TradeOut)
def close_trade(
    trade_id: int,
    payload: TradeClose,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Trade:
    trade = owned_trade(db, current_user, trade_id)
    trade.exit_price = payload.exit_price
    trade.closed_at = payload.closed_at or utcnow()
    trade.status = "closed"
    trade.pnl = payload.pnl
    apply_derived(trade)
    db.commit()
    db.refresh(trade)
    return trade


@router.delete("/{trade_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trade(
    trade_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    trade = owned_trade(db, current_user, trade_id)
    db.delete(trade)
    db.commit()
