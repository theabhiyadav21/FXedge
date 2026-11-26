from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Strategy, Trade, User
from ..schemas import StrategyIn, StrategyOut

router = APIRouter(prefix="/strategies", tags=["strategies"])


def decorate(db: Session, strategy: Strategy) -> StrategyOut:
    trades = list(
        db.scalars(
            select(Trade).where(Trade.strategy_id == strategy.id, Trade.status == "closed")
        )
    )
    wins = len([t for t in trades if (t.pnl or 0) > 0])
    out = StrategyOut.model_validate(strategy)
    out.trades = len(trades)
    out.win_rate = round(wins / len(trades) * 100, 1) if trades else 0.0
    out.net_pnl = round(sum(float(t.pnl or 0) for t in trades), 2)
    return out


@router.get("", response_model=list[StrategyOut])
def list_strategies(
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[StrategyOut]:
    rows = db.scalars(
        select(Strategy).where(Strategy.user_id == current_user.id).order_by(Strategy.name)
    )
    return [decorate(db, strategy) for strategy in rows]


@router.post("", response_model=StrategyOut, status_code=status.HTTP_201_CREATED)
def create_strategy(
    payload: StrategyIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StrategyOut:
    strategy = Strategy(user_id=current_user.id, **payload.model_dump())
    db.add(strategy)
    db.commit()
    db.refresh(strategy)
    return decorate(db, strategy)


@router.patch("/{strategy_id}", response_model=StrategyOut)
def update_strategy(
    strategy_id: int,
    payload: StrategyIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StrategyOut:
    strategy = db.get(Strategy, strategy_id)
    if strategy is None or strategy.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Strategy not found")
    strategy.name = payload.name
    strategy.description = payload.description
    db.commit()
    db.refresh(strategy)
    return decorate(db, strategy)


@router.delete("/{strategy_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_strategy(
    strategy_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    strategy = db.get(Strategy, strategy_id)
    if strategy is None or strategy.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Strategy not found")
    db.query(Trade).filter(Trade.strategy_id == strategy.id).update({"strategy_id": None})
    db.delete(strategy)
    db.commit()
