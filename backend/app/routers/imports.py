from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, get_owned_account
from ..models import Trade, User
from ..schemas import TradeOut
from ..services.csv_service import parse_csv
from ..services.trade_math import estimate_pnl, planned_rr, r_multiple

router = APIRouter(prefix="/import", tags=["import"])

MAX_BYTES = 5 * 1024 * 1024


@router.post("/csv")
async def import_csv(
    account_id: int = Form(...),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    account = get_owned_account(db, current_user, account_id)
    content = await file.read()
    if len(content) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds the 5 MB limit")
    try:
        parsed = parse_csv(content)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error

    existing = {
        (trade.symbol, trade.opened_at, round(trade.entry_price, 5))
        for trade in db.scalars(select(Trade).where(Trade.account_id == account.id))
    }
    created: list[Trade] = []
    duplicates = 0
    failures = list(parsed["errors"])

    for row in parsed["rows"]:
        key = (row["symbol"], row["opened_at"], round(row["entry_price"], 5))
        if key in existing:
            duplicates += 1
            continue
        existing.add(key)
        status = "closed" if row["exit_price"] is not None else "open"
        trade = Trade(
            user_id=current_user.id,
            account_id=account.id,
            symbol=row["symbol"],
            direction=row["direction"],
            entry_price=row["entry_price"],
            exit_price=row["exit_price"],
            stop_loss=row["stop_loss"],
            take_profit=row["take_profit"],
            lot_size=row["lot_size"],
            status=status,
            pnl=row["pnl"],
            session=row["session"],
            emotion=row["emotion"],
            opened_at=row["opened_at"],
            closed_at=row["closed_at"] or (row["opened_at"] if status == "closed" else None),
        )
        trade.planned_rr = planned_rr(
            trade.direction, trade.entry_price, trade.stop_loss, trade.take_profit
        )
        if trade.status == "closed":
            if trade.pnl is None:
                trade.pnl = estimate_pnl(
                    trade.symbol, trade.direction, trade.entry_price, trade.exit_price, trade.lot_size
                )
            trade.r_multiple = r_multiple(
                trade.direction, trade.entry_price, trade.stop_loss, trade.exit_price
            )
        db.add(trade)
        created.append(trade)

    db.commit()
    for trade in created:
        db.refresh(trade)
    return {
        "imported": len(created),
        "duplicates": duplicates,
        "skipped": parsed["skipped"],
        "columns": parsed["detected_columns"],
        "errors": failures[:10],
        "items": [TradeOut.model_validate(trade) for trade in created[:25]],
        "imported_at": datetime.now(timezone.utc).isoformat(),
    }
