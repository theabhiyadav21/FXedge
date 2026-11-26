from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, get_owned_account
from ..models import User
from ..schemas import MonteCarloIn
from ..services import analytics_service
from ..services.montecarlo_service import simulate

router = APIRouter(prefix="/montecarlo", tags=["montecarlo"])

MIN_TRADES = 10


@router.post("/run")
def run(
    payload: MonteCarloIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    account = get_owned_account(db, current_user, payload.account_id)
    trades = analytics_service.closed_trades(db, current_user.id, account.id)
    r_values = [float(trade.r_multiple) for trade in trades if trade.r_multiple is not None]
    if len(r_values) < MIN_TRADES:
        raise HTTPException(
            status_code=400,
            detail=f"At least {MIN_TRADES} closed trades with a stop loss are required",
        )
    starting_balance = payload.starting_balance or analytics_service.account_balance(db, account)
    risk_percent = payload.risk_percent or account.max_risk_percent
    result = simulate(
        r_values=r_values,
        starting_balance=starting_balance,
        risk_percent=risk_percent,
        simulations=payload.simulations,
        trades_per_simulation=payload.trades_per_simulation,
    )
    result["sample_size"] = len(r_values)
    result["avg_r"] = round(sum(r_values) / len(r_values), 3)
    result["win_rate"] = round(len([r for r in r_values if r > 0]) / len(r_values) * 100, 2)
    return result
