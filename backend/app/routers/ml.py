from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import MLPredictIn, MLPredictOut, MLTrainIn
from ..services import analytics_service, ml_service

router = APIRouter(prefix="/ml", tags=["machine-learning"])


@router.get("/status")
def status(current_user: User = Depends(get_current_user)) -> dict:
    return ml_service.model_status(current_user.id)


@router.post("/train")
def train(
    payload: MLTrainIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    trades = analytics_service.closed_trades(db, current_user.id, payload.account_id)
    try:
        meta = ml_service.train_model(trades, current_user.id)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    return {"status": "trained", **meta, "features": ml_service.NUMERIC + ml_service.CATEGORICAL}


@router.post("/predict-win", response_model=MLPredictOut)
def predict_win(
    payload: MLPredictIn,
    current_user: User = Depends(get_current_user),
) -> dict:
    row = {
        "planned_rr": payload.planned_rr,
        "lot_size": payload.lot_size,
        "hour_of_day": float(payload.hour_of_day),
        "day_of_week": float(payload.day_of_week),
        "direction": payload.direction,
        "session": payload.session,
        "emotion": payload.emotion,
        "symbol": payload.symbol.upper().split(".")[0],
    }
    try:
        return ml_service.predict(current_user.id, row)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.get("/model-info")
def model_info(current_user: User = Depends(get_current_user)) -> dict:
    found = ml_service.load_model(current_user.id)
    if found is None:
        raise HTTPException(status_code=404, detail="No model trained yet")
    names = found["feature_names"]
    coefficients = found["model"].coef_[0].tolist()
    weights = sorted(
        [{"feature": name, "weight": round(value, 4)} for name, value in zip(names, coefficients)],
        key=lambda item: abs(item["weight"]),
        reverse=True,
    )
    return {
        "meta": found["meta"],
        "intercept": round(float(found["model"].intercept_[0]), 4),
        "weights": weights[:20],
        "trained_for": datetime.now().isoformat(),
    }
