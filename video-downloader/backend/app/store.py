import time
import uuid
from dataclasses import asdict, dataclass, field
from threading import Lock

ACTIVE_STATES = {"queued", "downloading", "processing"}


@dataclass
class Job:
    id: str
    url: str
    mode: str
    quality: str
    status: str = "queued"
    percent: float = 0.0
    speed: float | None = None
    eta: int | None = None
    title: str | None = None
    thumbnail: str | None = None
    filename: str | None = None
    filesize: int | None = None
    error: str | None = None
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)

    def view(self) -> dict:
        return asdict(self)


class JobStore:
    def __init__(self, limit: int = 200) -> None:
        self._jobs: dict[str, Job] = {}
        self._order: list[str] = []
        self._limit = limit
        self._lock = Lock()

    def create(self, url: str, mode: str, quality: str) -> Job:
        job = Job(id=uuid.uuid4().hex[:12], url=url, mode=mode, quality=quality)
        with self._lock:
            self._jobs[job.id] = job
            self._order.append(job.id)
            while len(self._order) > self._limit:
                dropped = self._order.pop(0)
                self._jobs.pop(dropped, None)
        return job

    def get(self, job_id: str) -> Job | None:
        return self._jobs.get(job_id)

    def all(self) -> list[Job]:
        with self._lock:
            return [self._jobs[job_id] for job_id in reversed(self._order) if job_id in self._jobs]

    def update(self, job_id: str, **changes) -> Job | None:
        job = self._jobs.get(job_id)
        if not job:
            return None
        for key, value in changes.items():
            if hasattr(job, key):
                setattr(job, key, value)
        job.updated_at = time.time()
        return job

    def remove(self, job_id: str) -> Job | None:
        with self._lock:
            job = self._jobs.pop(job_id, None)
            if job_id in self._order:
                self._order.remove(job_id)
        return job

    def active_count(self) -> int:
        return sum(1 for job in self._jobs.values() if job.status in ACTIVE_STATES)

    def expired(self, ttl_seconds: int) -> list[Job]:
        cutoff = time.time() - ttl_seconds
        return [
            job
            for job in self._jobs.values()
            if job.status not in ACTIVE_STATES and job.updated_at < cutoff
        ]


store = JobStore()
