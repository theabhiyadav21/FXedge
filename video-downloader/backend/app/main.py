import asyncio
import contextlib
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from . import worker
from .config import settings
from .platforms import PLATFORMS
from .schemas import JobCreate, JobView, ProbeRequest
from .store import store
from .ytdlp_service import (
    SourceError,
    ffmpeg_available,
    probe,
    ytdlp_version,
)

MEDIA_TYPES = {
    ".mp4": "video/mp4",
    ".mkv": "video/x-matroska",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".m4a": "audio/mp4",
    ".mp3": "audio/mpeg",
    ".opus": "audio/opus",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
}


@asynccontextmanager
async def lifespan(_: FastAPI):
    cleanup = asyncio.create_task(worker.cleanup_loop())
    yield
    cleanup.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await cleanup


app = FastAPI(
    title="SNAG API",
    version="1.0.0",
    description="All-in-one social media downloader engine built on yt-dlp and ffmpeg.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "SNAG",
        "version": app.version,
        "ytdlp": ytdlp_version(),
        "ffmpeg": ffmpeg_available(),
    }


@app.get("/api/info")
def info() -> dict:
    return {
        "ytdlp": ytdlp_version(),
        "ffmpeg": ffmpeg_available(),
        "max_filesize_mb": settings.max_filesize_mb,
        "max_concurrent_jobs": settings.max_concurrent_jobs,
        "file_ttl_minutes": settings.file_ttl_minutes,
        "proxy_configured": bool(settings.proxy),
        "cookies_configured": bool(settings.cookies_file),
        "qualities": ["best", "1080", "720", "480", "360"],
    }


@app.get("/api/platforms")
def platforms() -> dict:
    return {"platforms": PLATFORMS, "cookies_configured": bool(settings.cookies_file)}


@app.post("/api/probe")
def probe_media(payload: ProbeRequest) -> dict:
    try:
        return probe(payload.url)
    except SourceError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/jobs", response_model=JobView)
async def create_job(payload: JobCreate) -> dict:
    if not worker.can_accept():
        raise HTTPException(status_code=429, detail="The queue is full, try again in a minute")
    job = store.create(payload.url, payload.mode, payload.quality)
    worker.enqueue(job.id)
    return job.view()


@app.get("/api/jobs", response_model=list[JobView])
def list_jobs(limit: int = 20) -> list[dict]:
    return [job.view() for job in store.all()[: max(1, min(limit, 100))]]


@app.get("/api/jobs/{job_id}", response_model=JobView)
def get_job(job_id: str) -> dict:
    job = store.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job.view()


@app.get("/api/jobs/{job_id}/file")
def download_file(job_id: str) -> FileResponse:
    job = store.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.status != "completed" or not job.filename:
        raise HTTPException(status_code=409, detail="This job has no finished file")
    path = settings.download_dir / job_id / job.filename
    if not path.is_file():
        raise HTTPException(status_code=410, detail="The file expired and was removed")
    media_type = MEDIA_TYPES.get(Path(job.filename).suffix.lower(), "application/octet-stream")
    return FileResponse(path, media_type=media_type, filename=job.filename)


@app.delete("/api/jobs/{job_id}")
async def delete_job(job_id: str) -> dict:
    job = store.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    worker.cancel(job_id)
    folder = settings.download_dir / job_id
    if folder.exists():
        for child in folder.iterdir():
            child.unlink(missing_ok=True)
        folder.rmdir()
    store.remove(job_id)
    return {"deleted": job_id}
