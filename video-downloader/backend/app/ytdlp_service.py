import importlib.util
import re
import shutil
from pathlib import Path
from typing import Any, Callable

import yt_dlp

from .config import settings
from .platforms import detect_platform

ProgressFn = Callable[[dict], None]
_UNSET = object()
_ffmpeg_cache: object = _UNSET


class SourceError(Exception):
    pass


def ffmpeg_path() -> str | None:
    global _ffmpeg_cache
    if _ffmpeg_cache is not _UNSET:
        return _ffmpeg_cache
    resolved = shutil.which(settings.ffmpeg_path)
    if not resolved:
        try:
            import imageio_ffmpeg

            resolved = imageio_ffmpeg.get_ffmpeg_exe()
        except Exception:
            resolved = None
    _ffmpeg_cache = resolved
    return resolved


def ffmpeg_available() -> bool:
    return ffmpeg_path() is not None


def impersonation_target():
    if importlib.util.find_spec("curl_cffi") is None:
        return None
    try:
        from yt_dlp.networking.impersonate import ImpersonateTarget

        return ImpersonateTarget("chrome")
    except Exception:
        return None


def ytdlp_version() -> str:
    return getattr(yt_dlp.version, "__version__", "unknown")


def _base_opts() -> dict[str, Any]:
    opts: dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "noprogress": True,
        "noplaylist": True,
        "nocheckcertificate": False,
        "socket_timeout": settings.socket_timeout,
        "retries": 3,
        "fragment_retries": 3,
        "extractor_retries": 2,
        "concurrent_fragment_downloads": 4,
        "cachedir": str(settings.cache_dir),
        "geo_bypass": True,
    }
    if settings.proxy:
        opts["proxy"] = settings.proxy
    if settings.cookies_file and Path(settings.cookies_file).is_file():
        opts["cookiefile"] = settings.cookies_file
    location = ffmpeg_path()
    if location:
        opts["ffmpeg_location"] = location
    target = impersonation_target()
    if target is not None:
        opts["impersonate"] = target
    return opts


def _height_clause(quality: str) -> str:
    return "" if quality in {"best", ""} else f"[height<={quality}]"


def format_selector(mode: str, quality: str) -> str:
    height = _height_clause(quality)
    has_ffmpeg = ffmpeg_available()
    if mode == "audio":
        if has_ffmpeg:
            return "ba/b"
        return "ba[ext=m4a]/ba/b"
    if has_ffmpeg:
        return f"bv*{height}+ba/b{height}/bv*+ba/b"
    return f"b{height}[ext=mp4]/b{height}/b[ext=mp4]/b"


def _friendly_error(exc: Exception, url: str = "") -> str:
    text = str(exc)
    low = text.lower()
    platform = detect_platform(url)
    pid = platform["id"] if platform else "generic"

    gated = ("login required", "http error 401", "empty media response", "unable to extract")
    if pid == "instagram" and any(word in low for word in gated):
        return "Instagram needs a signed-in session. Add cookies via YTDLP_COOKIES_FILE and restart the API."
    if pid == "x" and ("no video" in low or "no media" in low):
        return "This X post has no video."
    if pid == "x" and any(word in low for word in gated):
        return "X needs cookies for this post. Set YTDLP_COOKIES_FILE to a cookies.txt export."

    if "sign in to confirm" in low or "not a bot" in low:
        return (
            "The platform is blocking this server's IP address. Run it from a home connection, "
            "or configure YTDLP_COOKIES_FILE / YTDLP_PROXY on the server."
        )
    if "requested format is not available" in low:
        return (
            "This source only serves separate video and audio streams and ffmpeg is missing on "
            "this server, so they cannot be merged. Install ffmpeg or use the Docker image."
        )
    if "unsupported url" in low:
        return "This link is not supported by the extractor. Check the URL or update yt-dlp."
    if "max-filesize" in low or "larger than max" in low:
        return f"The file is bigger than the {settings.max_filesize_mb} MB limit set on this server."
    if "private video" in low or "login required" in low or "members-only" in low:
        return "This media is private or requires an account. Add cookies to the server to access it."
    if "http error 403" in low or "403: forbidden" in low:
        return (
            "The source refused the request (403). It blocks datacenter traffic or hotlink "
            "downloads. Try another host, or add cookies / a proxy."
        )
    if "http error 404" in low or "not found" in low:
        return "That media no longer exists or the link is wrong."
    if "timed out" in low or "timeout" in low:
        return "The source stopped responding. Try again in a moment."
    if "is not a valid url" in low:
        return "That does not look like a valid link."
    cleaned = re.sub(r"\x1b\[[0-9;]*m", "", text).strip()
    return cleaned[:400] or "The download failed for an unknown reason."


def probe(url: str) -> dict:
    try:
        with yt_dlp.YoutubeDL(_base_opts() | {"skip_download": True}) as ydl:
            info = ydl.extract_info(url, download=False)
    except Exception as exc:
        raise SourceError(_friendly_error(exc, url)) from exc

    if info.get("_type") == "playlist":
        entries = [entry for entry in info.get("entries") or [] if entry]
        if not entries:
            raise SourceError("That playlist has no downloadable entries")
        info = entries[0]

    platform = detect_platform(url)
    heights = sorted(
        {f.get("height") for f in info.get("formats") or [] if isinstance(f.get("height"), int)}
    )

    return {
        "id": info.get("id"),
        "title": info.get("title") or "Untitled",
        "thumbnail": info.get("thumbnail"),
        "duration": info.get("duration"),
        "uploader": info.get("uploader") or info.get("channel") or info.get("uploader_id"),
        "webpage_url": info.get("webpage_url") or url,
        "is_live": bool(info.get("is_live")),
        "heights": [h for h in heights if h],
        "platform": platform["id"] if platform else "generic",
        "ffmpeg": ffmpeg_available(),
    }


def _hook(payload: dict, on_progress: ProgressFn) -> None:
    if not on_progress:
        return
    if payload.get("status") == "downloading":
        total = payload.get("total_bytes") or payload.get("total_bytes_estimate") or 0
        done = payload.get("downloaded_bytes") or 0
        percent = (done / total * 100) if total else 0.0
        on_progress(
            {
                "status": "downloading",
                "percent": round(min(percent, 99.0), 1),
                "speed": payload.get("speed"),
                "eta": payload.get("eta"),
            }
        )
    elif payload.get("status") == "finished":
        on_progress({"status": "processing", "percent": 99.0, "speed": None, "eta": None})


def _pick_output(job_dir: Path) -> Path:
    files = [
        path
        for path in job_dir.iterdir()
        if path.is_file() and path.suffix not in {".part", ".ytdl", ".temp", ".json"}
    ]
    if not files:
        raise SourceError("The source returned no downloadable file")
    return max(files, key=lambda path: path.stat().st_mtime)


def download(job_id: str, url: str, mode: str, quality: str, on_progress: ProgressFn) -> dict:
    job_dir = settings.download_dir / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    opts: dict[str, Any] = _base_opts() | {
        "format": format_selector(mode, quality),
        "outtmpl": str(job_dir / "%(title).140B [%(id)s].%(ext)s"),
        "max_filesize": settings.max_filesize_bytes,
        "progress_hooks": [lambda payload: _hook(payload, on_progress)],
    }

    if mode == "audio" and ffmpeg_available():
        opts["postprocessors"] = [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": "192",
            }
        ]
    elif mode == "video" and ffmpeg_available():
        opts["merge_output_format"] = "mp4"

    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=True)
            if info and info.get("_type") == "playlist":
                entries = [entry for entry in info.get("entries") or [] if entry]
                if entries:
                    info = entries[0]
    except SourceError:
        raise
    except Exception as exc:
        raise SourceError(_friendly_error(exc, url)) from exc

    target = _pick_output(job_dir)
    return {
        "title": (info or {}).get("title") or target.stem,
        "filename": target.name,
        "path": str(target),
        "filesize": target.stat().st_size,
    }
