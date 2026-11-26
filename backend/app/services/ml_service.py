import pickle
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

from ..config import settings
from ..models import Trade
from .trade_math import planned_rr

NUMERIC = ["planned_rr", "lot_size", "hour_of_day", "day_of_week"]
CATEGORICAL = ["direction", "session", "emotion", "symbol"]
FEATURE_LABELS = {
    "planned_rr": "Planned R:R",
    "lot_size": "Lot size",
    "hour_of_day": "Hour of day",
    "day_of_week": "Day of week",
    "direction": "Direction",
    "session": "Session",
    "emotion": "Emotion",
    "symbol": "Symbol",
}


def model_path(user_id: int) -> Path:
    return settings.model_dir / f"user_{user_id}.pkl"


def trade_features(trade: Trade) -> dict:
    rr = trade.planned_rr
    if rr is None:
        rr = planned_rr(trade.direction, trade.entry_price, trade.stop_loss, trade.take_profit)
    opened = trade.opened_at or trade.created_at
    return {
        "planned_rr": float(rr if rr is not None else 1.5),
        "lot_size": float(trade.lot_size or 0.1),
        "hour_of_day": float(opened.hour),
        "day_of_week": float(opened.weekday()),
        "direction": trade.direction,
        "session": trade.session or "london",
        "emotion": trade.emotion or "neutral",
        "symbol": trade.symbol.upper().split(".")[0],
    }


def _top_categories(values: list[str], limit: int = 8) -> list[str]:
    counts = Counter(values)
    ordered = [value for value, _ in counts.most_common(limit)]
    return sorted(ordered)


def _build_matrix(rows: list[dict], categories: dict, scaler: StandardScaler | None):
    numeric = np.array([[row[name] for name in NUMERIC] for row in rows], dtype=float)
    if scaler is None:
        scaler = StandardScaler().fit(numeric)
    blocks = [scaler.transform(numeric)]
    names = list(NUMERIC)
    for feature in CATEGORICAL:
        cats = categories[feature]
        block = np.array(
            [[1.0 if row[feature] == cat else 0.0 for cat in cats] for row in rows], dtype=float
        )
        blocks.append(block)
        names.extend([f"{feature}={cat}" for cat in cats])
    return np.hstack(blocks), names, scaler


def train_model(trades: list[Trade], user_id: int) -> dict:
    if len(trades) < settings.min_train_trades:
        raise ValueError(
            f"At least {settings.min_train_trades} closed trades are required to train the model"
        )
    labels = [1 if (trade.pnl or 0) > 0 else 0 for trade in trades]
    if len(set(labels)) < 2:
        raise ValueError("Training needs both winning and losing trades")
    rows = [trade_features(trade) for trade in trades]
    categories = {feature: _top_categories([row[feature] for row in rows]) for feature in CATEGORICAL}
    matrix, feature_names, scaler = _build_matrix(rows, categories, None)
    target = np.asarray(labels)

    stratify = target if min(Counter(labels).values()) >= 2 else None
    x_train, x_test, y_train, y_test = train_test_split(
        matrix, target, test_size=0.25, random_state=42, stratify=stratify
    )
    probe = LogisticRegression(max_iter=2000, class_weight="balanced", C=1.0)
    probe.fit(x_train, y_train)
    predictions = probe.predict(x_test)
    accuracy = float(accuracy_score(y_test, predictions))
    auc = None
    if len(set(y_test)) > 1:
        auc = float(roc_auc_score(y_test, probe.predict_proba(x_test)[:, 1]))

    model = LogisticRegression(max_iter=2000, class_weight="balanced", C=1.0)
    model.fit(matrix, target)

    meta = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "samples": len(trades),
        "accuracy": round(accuracy, 4),
        "auc": round(auc, 4) if auc is not None else None,
        "win_rate": round(sum(labels) / len(labels) * 100, 2),
    }
    payload = {
        "model": model,
        "scaler": scaler,
        "categories": categories,
        "feature_names": feature_names,
        "meta": meta,
    }
    settings.model_dir.mkdir(parents=True, exist_ok=True)
    with model_path(user_id).open("wb") as handle:
        pickle.dump(payload, handle)
    return meta


def load_model(user_id: int) -> dict | None:
    path = model_path(user_id)
    if not path.exists():
        return None
    try:
        with path.open("rb") as handle:
            return pickle.load(handle)
    except (pickle.PickleError, EOFError, OSError):
        return None


def model_status(user_id: int) -> dict:
    payload = load_model(user_id)
    if payload is None:
        return {"trained": False}
    return {"trained": True, **payload["meta"]}


def predict(user_id: int, row: dict) -> dict:
    payload = load_model(user_id)
    if payload is None:
        raise ValueError("No trained model found. Train the model first.")
    matrix, names, _ = _build_matrix([row], payload["categories"], payload["scaler"])
    model: LogisticRegression = payload["model"]
    probability = float(model.predict_proba(matrix)[0][1])
    contributions = matrix[0] * model.coef_[0]
    grouped: dict[str, float] = {}
    for index, name in enumerate(names):
        base = name.split("=")[0]
        grouped[base] = grouped.get(base, 0.0) + float(contributions[index])
    drivers = sorted(
        [{"feature": FEATURE_LABELS.get(k, k), "impact": round(v, 4)} for k, v in grouped.items()],
        key=lambda item: abs(item["impact"]),
        reverse=True,
    )
    if probability >= 0.65:
        verdict = "high probability setup"
    elif probability >= 0.5:
        verdict = "slight edge"
    elif probability >= 0.35:
        verdict = "below average setup"
    else:
        verdict = "low probability setup"
    return {
        "probability": round(probability, 4),
        "verdict": verdict,
        "drivers": drivers,
        "trained_at": payload["meta"]["trained_at"],
        "samples": payload["meta"]["samples"],
        "accuracy": payload["meta"]["accuracy"],
    }
