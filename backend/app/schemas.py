from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class SignupIn(BaseModel):
    email: EmailStr
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=6, max_length=128)
    full_name: str | None = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    username: str
    full_name: str | None = None
    bio: str | None = None
    is_public: bool
    created_at: datetime


class UserUpdate(BaseModel):
    full_name: str | None = None
    bio: str | None = None
    is_public: bool | None = None


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class AccountIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    broker: str | None = "Manual"
    currency: str = "USD"
    starting_balance: float = Field(default=10000, gt=0)
    max_risk_percent: float = Field(default=1.0, gt=0, le=100)
    max_daily_loss_percent: float = Field(default=5.0, gt=0, le=100)
    is_default: bool = False


class AccountUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    broker: str | None = None
    currency: str | None = None
    starting_balance: float | None = Field(default=None, gt=0)
    max_risk_percent: float | None = Field(default=None, gt=0, le=100)
    max_daily_loss_percent: float | None = Field(default=None, gt=0, le=100)
    is_default: bool | None = None


class AccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    broker: str | None
    currency: str
    starting_balance: float
    max_risk_percent: float
    max_daily_loss_percent: float
    is_default: bool
    created_at: datetime
    balance: float = 0.0
    equity: float = 0.0
    open_trades: int = 0


class StrategyIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    description: str | None = None


class StrategyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    created_at: datetime
    trades: int = 0
    win_rate: float = 0.0
    net_pnl: float = 0.0


class TradeIn(BaseModel):
    account_id: int
    strategy_id: int | None = None
    symbol: str = Field(min_length=1, max_length=20)
    direction: Literal["long", "short"]
    entry_price: float = Field(gt=0)
    exit_price: float | None = Field(default=None, gt=0)
    stop_loss: float | None = Field(default=None, gt=0)
    take_profit: float | None = Field(default=None, gt=0)
    lot_size: float = Field(default=0.1, gt=0)
    status: Literal["open", "closed"] = "open"
    pnl: float | None = None
    session: str | None = "london"
    emotion: str | None = "neutral"
    notes: str | None = None
    tags: str | None = None
    opened_at: datetime | None = None
    closed_at: datetime | None = None


class TradeUpdate(BaseModel):
    strategy_id: int | None = None
    symbol: str | None = Field(default=None, min_length=1, max_length=20)
    direction: Literal["long", "short"] | None = None
    entry_price: float | None = Field(default=None, gt=0)
    exit_price: float | None = Field(default=None, gt=0)
    stop_loss: float | None = Field(default=None, gt=0)
    take_profit: float | None = Field(default=None, gt=0)
    lot_size: float | None = Field(default=None, gt=0)
    status: Literal["open", "closed"] | None = None
    pnl: float | None = None
    session: str | None = None
    emotion: str | None = None
    notes: str | None = None
    tags: str | None = None
    opened_at: datetime | None = None
    closed_at: datetime | None = None


class TradeClose(BaseModel):
    exit_price: float = Field(gt=0)
    closed_at: datetime | None = None
    pnl: float | None = None


class TradeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    account_id: int
    strategy_id: int | None
    symbol: str
    direction: str
    entry_price: float
    exit_price: float | None
    stop_loss: float | None
    take_profit: float | None
    lot_size: float
    status: str
    pnl: float | None
    r_multiple: float | None
    planned_rr: float | None
    session: str | None
    emotion: str | None
    notes: str | None
    tags: str | None
    opened_at: datetime
    closed_at: datetime | None
    created_at: datetime


class PositionSizeIn(BaseModel):
    balance: float = Field(gt=0)
    risk_percent: float = Field(gt=0, le=100)
    entry_price: float = Field(gt=0)
    stop_price: float = Field(gt=0)
    pip_size: float = Field(default=0.0001, gt=0)
    pip_value_per_lot: float = Field(default=10.0, gt=0)
    lot_step: float = Field(default=0.01, gt=0)
    max_lot: float = Field(default=100.0, gt=0)


class RiskRewardIn(BaseModel):
    entry_price: float = Field(gt=0)
    stop_price: float = Field(gt=0)
    target_price: float = Field(gt=0)
    direction: Literal["long", "short"] = "long"


class BreakevenIn(BaseModel):
    entry_price: float = Field(gt=0)
    direction: Literal["long", "short"] = "long"
    spread_pips: float = Field(default=0.0, ge=0)
    commission_per_lot: float = Field(default=0.0, ge=0)
    lot_size: float = Field(default=0.1, gt=0)
    pip_size: float = Field(default=0.0001, gt=0)
    pip_value_per_lot: float = Field(default=10.0, gt=0)


class ExpectancyIn(BaseModel):
    win_rate: float = Field(ge=0, le=100)
    avg_win_r: float = Field(gt=0)
    avg_loss_r: float = Field(gt=0)


class PipValueIn(BaseModel):
    lots: float = Field(gt=0)
    pip_size: float = Field(default=0.0001, gt=0)
    contract_size: float = Field(default=100000, gt=0)
    quote_to_account_rate: float = Field(default=1.0, gt=0)


class MonteCarloIn(BaseModel):
    account_id: int
    simulations: int = Field(default=2000, ge=100, le=20000)
    trades_per_simulation: int = Field(default=100, ge=10, le=1000)
    risk_percent: float | None = Field(default=None, gt=0, le=20)
    starting_balance: float | None = Field(default=None, gt=0)


class MLTrainIn(BaseModel):
    account_id: int | None = None


class MLPredictIn(BaseModel):
    symbol: str = "EURUSD"
    direction: Literal["long", "short"] = "long"
    lot_size: float = Field(default=0.1, gt=0)
    planned_rr: float = Field(default=2.0, gt=0)
    session: str = "london"
    emotion: str = "neutral"
    hour_of_day: int = Field(default=10, ge=0, le=23)
    day_of_week: int = Field(default=1, ge=0, le=6)


class PredictiveDriver(BaseModel):
    feature: str
    impact: float


class MLPredictOut(BaseModel):
    probability: float
    verdict: str
    drivers: list[PredictiveDriver]
    trained_at: str
    samples: int
    accuracy: float
