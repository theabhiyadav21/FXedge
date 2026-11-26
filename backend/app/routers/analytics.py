from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import User
from ..services import analytics_service

router = APIRouter(prefix="/analytics", tags=["analytics"])

VALID_GROUPS = {"session", "symbol", "direction", "emotion", "strategy", "weekday"}


def validate_account(db: Session, user: User, account_id: int | None) -> None:
    if account_id is None:
        return
    if analytics_service.get_account(db, user.id, account_id) is None:
        raise HTTPException(status_code=404, detail="Account not found")


@router.get("/dashboard")
def dashboard(
    account_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    validate_account(db, current_user, account_id)
    return analytics_service.build_dashboard(db, current_user.id, account_id)


@router.get("/summary")
def summary(
    account_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    validate_account(db, current_user, account_id)
    return analytics_service.build_summary(db, current_user.id, account_id)


@router.get("/equity-curve")
def equity_curve(
    account_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    validate_account(db, current_user, account_id)
    return analytics_service.equity_curve(db, current_user.id, account_id)


@router.get("/r-distribution")
def r_distribution(
    account_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    validate_account(db, current_user, account_id)
    return analytics_service.r_distribution(db, current_user.id, account_id)


@router.get("/breakdown")
def breakdown(
    group_by: str = Query(default="session"),
    account_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    if group_by not in VALID_GROUPS:
        raise HTTPException(status_code=400, detail=f"group_by must be one of {sorted(VALID_GROUPS)}")
    validate_account(db, current_user, account_id)
    return analytics_service.breakdown(db, current_user.id, group_by, account_id)


@router.get("/calendar")
def calendar(
    account_id: int | None = None,
    days: int = Query(default=120, ge=30, le=365),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    validate_account(db, current_user, account_id)
    return analytics_service.calendar_heatmap(db, current_user.id, account_id, days)
