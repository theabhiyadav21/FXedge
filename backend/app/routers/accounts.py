from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Account, Trade, User
from ..schemas import AccountIn, AccountOut, AccountUpdate
from ..services.analytics_service import account_balance
from ..services.trade_math import open_risk_money

router = APIRouter(prefix="/accounts", tags=["accounts"])


def decorate(db: Session, account: Account) -> AccountOut:
    balance = account_balance(db, account)
    open_rows = list(
        db.scalars(select(Trade).where(Trade.account_id == account.id, Trade.status == "open"))
    )
    data = AccountOut.model_validate(account)
    data.balance = balance
    data.equity = round(balance + sum(float(t.pnl or 0) for t in open_rows), 2)
    data.open_trades = len(open_rows)
    return data


@router.get("", response_model=list[AccountOut])
def list_accounts(
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[AccountOut]:
    accounts = db.scalars(
        select(Account).where(Account.user_id == current_user.id).order_by(Account.id)
    )
    return [decorate(db, account) for account in accounts]


@router.post("", response_model=AccountOut, status_code=status.HTTP_201_CREATED)
def create_account(
    payload: AccountIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AccountOut:
    if payload.is_default:
        db.query(Account).filter(Account.user_id == current_user.id).update({"is_default": False})
    account = Account(user_id=current_user.id, **payload.model_dump())
    db.add(account)
    db.commit()
    db.refresh(account)
    return decorate(db, account)


@router.patch("/{account_id}", response_model=AccountOut)
def update_account(
    account_id: int,
    payload: AccountUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AccountOut:
    account = db.get(Account, account_id)
    if account is None or account.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Account not found")
    data = payload.model_dump(exclude_unset=True)
    if data.get("is_default"):
        db.query(Account).filter(
            Account.user_id == current_user.id, Account.id != account.id
        ).update({"is_default": False})
    for field, value in data.items():
        setattr(account, field, value)
    db.commit()
    db.refresh(account)
    return decorate(db, account)


@router.delete("/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    account_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    account = db.get(Account, account_id)
    if account is None or account.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Account not found")
    remaining = db.scalar(
        select(func.count(Account.id)).where(Account.user_id == current_user.id)
    )
    if remaining <= 1:
        raise HTTPException(status_code=400, detail="At least one account is required")
    db.delete(account)
    db.commit()
