from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import User
from ..services.risk_service import guardrails

router = APIRouter(prefix="/risk", tags=["risk"])


@router.get("/guardrails")
def get_guardrails(
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[dict]:
    return guardrails(db, current_user)
