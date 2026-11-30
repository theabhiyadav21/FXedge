import asyncio
import logging
import shutil

from .config import settings
from .store import ACTIVE_STATES, store
from .ytdlp_service import SourceError, download

logger = logging.getLogger("snag.worker")
_semaphore = asyncio.Semaphore(settings.max_concurrent_jobs)
_tasks: set[asyncio.Task] = set()


def _apply_progress(job_id: str, payload: dict) -> None:
    changes = {"percent": payload.get("percent", 0.0)}
    if payload.get("status"):
        changes["status"] = payload["status"]
    if "speed" in payload:
        changes["speed"] = payload.get("speed")
    if "eta" in payload:
        changes["eta"] = payload.get("eta")
    store.update(job_id, **changes)


async def _execute(job_id: str) -> None:
    job = store.get(job_id)
    if not job:
        return
    async with _semaphore:
        job = store.get(job_id)
        if not job:
            return
        store.update(job_id, status="downloading", percent=0.0, error=None)
        try:
            result = await asyncio.wait_for(
                asyncio.to_thread(
                    download,
                    job_id,
                    job.url,
                    job.mode,
                    job.quality,
                    lambda payload: _apply_progress(job_id, payload),
                ),
                timeout=settings.job_timeout_seconds,
            )
            store.update(
                job_id,
                status="completed",
                percent=100.0,
                speed=None,
                eta=None,
                title=result["title"],
                filename=result["filename"],
                filesize=result["filesize"],
            )
        except asyncio.TimeoutError:
            _fail(job_id, "The download took too long and was stopped by the server timeout.")
        except SourceError as exc:
            _fail(job_id, str(exc))
        except Exception as exc:
            logger.exception("job %s crashed", job_id)
            _fail(job_id, f"Unexpected failure: {exc}"[:300])


def _fail(job_id: str, message: str) -> None:
    store.update(job_id, status="failed", error=message, speed=None, eta=None, percent=0.0)
    _cleanup(job_id)


def _cleanup(job_id: str) -> None:
    target = settings.download_dir / job_id
    if target.exists():
        shutil.rmtree(target, ignore_errors=True)


def enqueue(job_id: str) -> None:
    task = asyncio.create_task(_execute(job_id))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)


async def cleanup_loop() -> None:
    while True:
        await asyncio.sleep(settings.cleanup_interval_seconds)
        ttl = settings.file_ttl_minutes * 60
        for job in store.expired(ttl):
            _cleanup(job.id)
            store.remove(job.id)


def can_accept() -> bool:
    return store.active_count() < settings.max_queued_jobs


def cancel(job_id: str) -> bool:
    job = store.get(job_id)
    if not job or job.status not in ACTIVE_STATES:
        return False
    store.update(job_id, status="canceled", speed=None, eta=None, percent=0.0)
    return True
