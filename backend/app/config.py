import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    def __init__(self) -> None:
        self.app_name = "FXedge"
        self.secret_key = os.getenv("SECRET_KEY", "fxedge-development-secret-key-change-me")
        self.algorithm = "HS256"
        self.access_token_minutes = int(os.getenv("ACCESS_TOKEN_MINUTES", "1440"))
        self.database_url = os.getenv(
            "DATABASE_URL", f"sqlite:///{(BASE_DIR / 'fxedge.db').as_posix()}"
        )
        if self.database_url.startswith("postgres://"):
            self.database_url = self.database_url.replace("postgres://", "postgresql://", 1)
        self.model_dir = BASE_DIR / "models"
        raw_origins = os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        )
        self.cors_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
        self.min_train_trades = 20


settings = Settings()
