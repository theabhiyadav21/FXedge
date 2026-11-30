import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    def __init__(self) -> None:
        self.base_dir = BASE_DIR
        self.download_dir = Path(os.getenv("DOWNLOAD_DIR", str(self.base_dir / "downloads")))
        self.cache_dir = Path(os.getenv("CACHE_DIR", str(self.base_dir / ".cache")))
        self.max_filesize_mb = int(os.getenv("MAX_FILESIZE_MB", "512"))
        self.job_timeout_seconds = int(os.getenv("JOB_TIMEOUT_SECONDS", "900"))
        self.max_concurrent_jobs = int(os.getenv("MAX_CONCURRENT_JOBS", "2"))
        self.max_queued_jobs = int(os.getenv("MAX_QUEUED_JOBS", "25"))
        self.file_ttl_minutes = int(os.getenv("FILE_TTL_MINUTES", "60"))
        self.cleanup_interval_seconds = int(os.getenv("CLEANUP_INTERVAL_SECONDS", "300"))
        self.ffmpeg_path = os.getenv("FFMPEG_PATH", "ffmpeg")
        self.proxy = (os.getenv("YTDLP_PROXY") or "").strip() or None
        self.cookies_file = (os.getenv("YTDLP_COOKIES_FILE") or "").strip() or None
        self.socket_timeout = int(os.getenv("SOCKET_TIMEOUT_SECONDS", "20"))
        self.aria2 = False
        self.allowed_origins = [
            origin.strip()
            for origin in os.getenv(
                "ALLOWED_ORIGINS",
                "http://127.0.0.1:5174,http://localhost:5174",
            ).split(",")
            if origin.strip()
        ]
        self.download_dir.mkdir(parents=True, exist_ok=True)
        self.cache_dir.mkdir(parents=True, exist_ok=True)

    @property
    def max_filesize_bytes(self) -> int:
        return self.max_filesize_mb * 1024 * 1024


settings = Settings()
