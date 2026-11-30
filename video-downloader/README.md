# SNAG

All-in-one media downloader. Paste a link, pick a format, get the file — video up to 4K or 192 kbps MP3, driven by `yt-dlp` and `ffmpeg`.

![stack](https://img.shields.io/badge/backend-FastAPI%20%2B%20yt--dlp-8b5cf6?style=flat-square)
![stack](https://img.shields.io/badge/frontend-Vite%20%2B%20React%20%2B%20Tailwind-05050a?style=flat-square)

## What it does

- Resolves a link and shows title, thumbnail, duration, source and available heights before downloading
- Queues the transfer as a background job with live percent, speed and ETA
- Streams video as MP4 (merged with ffmpeg) or audio as MP3
- Keeps a recent-transfers list with re-run and delete
- Auto-deletes files after a TTL and enforces a size cap
- Blocks localhost and private-network URLs before they reach the extractor

## Architecture

```
React (Vite)  ──HTTP──▶  FastAPI  ──▶  job queue (asyncio)  ──▶  yt-dlp + ffmpeg
                                   └▶  in-memory job store  ──▶  downloads/<job_id>/
```

The API is stateless apart from the on-disk `downloads/` folder. Jobs live in memory, so a restart clears history — files on a mounted volume survive.

## Quick start

Backend (Python 3.11+):

```bash
cd backend
python -m venv .venv
./.venv/Scripts/python.exe -m pip install -r requirements.txt      # Windows
# source .venv/bin/activate && pip install -r requirements.txt     # macOS / Linux
./.venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8010
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Open http://127.0.0.1:5174. Docs at http://127.0.0.1:8010/docs.

`imageio-ffmpeg` ships a static ffmpeg inside the venv, so merging and MP3 conversion work without a system install. If `ffmpeg` is already on `PATH`, that one is used instead. Override with `FFMPEG_PATH`.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | uptime, yt-dlp version, ffmpeg presence |
| GET | `/api/info` | limits, TTL, proxy/cookie status |
| POST | `/api/probe` | `{url}` → title, thumbnail, heights, source |
| POST | `/api/jobs` | `{url, mode, quality}` → job |
| GET | `/api/jobs` | recent jobs |
| GET | `/api/jobs/{id}` | one job with progress |
| GET | `/api/jobs/{id}/file` | the finished file |
| DELETE | `/api/jobs/{id}` | cancel and remove the file |

`mode` is `video` or `audio`. `quality` is `best`, `1080`, `720`, `480` or `360`.

## Instagram and X

Both platforms now gate most media behind a logged-in session, so the extractor reports what it needs instead of a raw trace. To unlock them:

1. Install a "Get cookies.txt LOCALLY" browser extension and export cookies from a browser where you are signed in to the platform you want.
2. Save it as `backend/cookies/instagram.txt` or `backend/cookies/x.txt`.
3. Point `YTDLP_COOKIES_FILE` at it in `backend/.env` and restart the API. Only one platform at a time — swap the file when you switch.
4. Keep `curl_cffi` installed: it lets the engine impersonate a real Chrome TLS fingerprint, which both platforms check.

Warnings that matter:

- Cookies are live credentials. They are gitignored, never logged, and never sent to the browser.
- The account can get rate-limited or flagged for automated traffic. Use a throwaway account.
- Cookies expire in days or weeks; when downloads start failing again, export fresh ones.
- Some posts are gated by region, age or follower-only settings and will fail regardless.

Without cookies, Instagram and X posts answer with the setup instructions above instead of silently failing, and the UI shows a lock hint as soon as it recognises the host.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `ALLOWED_ORIGINS` | `http://127.0.0.1:5174,...` | CORS allow-list, comma separated |
| `MAX_FILESIZE_MB` | `512` | hard cap passed to yt-dlp |
| `MAX_CONCURRENT_JOBS` | `2` | parallel downloads |
| `MAX_QUEUED_JOBS` | `25` | reject new jobs past this |
| `JOB_TIMEOUT_SECONDS` | `900` | per-job watchdog |
| `FILE_TTL_MINUTES` | `60` | age before cleanup deletes files |
| `DOWNLOAD_DIR` | `backend/downloads` | where files land |
| `FFMPEG_PATH` | `ffmpeg` | system binary, falls back to the bundled one |
| `YTDLP_PROXY` | empty | `http://user:pass@host:port` or `socks5://…` |
| `YTDLP_COOKIES_FILE` | empty | path to a Netscape `cookies.txt` (Instagram / X sessions) |

## Deploy

### Frontend — Vercel

Root directory `frontend`, framework Vite, build `npm run build`, output `dist`. `vercel.json` already rewrites deep links. Add:

```
VITE_API_URL = https://your-api.up.railway.app
```

Vite bakes it in at build time, so redeploy after changing it.

### Backend — Railway / Fly / Render (Docker)

`backend/Dockerfile` installs ffmpeg and runs uvicorn on `$PORT`, falling back to 8000, so Railway, Render and Fly can inject their own port. Locally:

```bash
docker compose up --build
```

**Railway:** new project → deploy from repo → root directory `backend` → it picks up the Dockerfile → mount a volume at `/data` → set `ALLOWED_ORIGINS=https://your-app.vercel.app`. Then copy the public domain into Vercel as `VITE_API_URL` and redeploy the frontend.

**Render:** the blueprint at `video-downloader/render.yaml` already declares the Docker context, health check `/api/health`, the 5 GB disk at `/data` and the job limits. New → Blueprint → pick this repo → set the blueprint path to `video-downloader/render.yaml`, then fill `ALLOWED_ORIGINS` when prompted. The disk needs a paid instance type.

**Fly:** `fly launch --dockerfile backend/Dockerfile`, attach a volume at `/data`, then `fly secrets set ALLOWED_ORIGINS=...`.

### Why not Vercel for the backend

Vercel functions cap response bodies at 4.5 MB (4.5 MB for streamed-adjacent paths), time out in tens of seconds, have a read-only filesystem and no ffmpeg. A 24 MB merged MP4 cannot be produced or served there. Keep the API on a container host.

### The datacenter IP problem

YouTube, Instagram and TikTok score requests by IP class. AWS, GCP, Azure, Hetzner and most PaaS ranges are treated as bots, so a deployed copy often answers `Sign in to confirm you're not a bot` or `HTTP 403` from the first request, while the same code works from home. Options, in order of reliability:

1. **Residential proxy** — `YTDLP_PROXY`, most reliable, costs per GB
2. **Cookies** — `YTDLP_COOKIES_FILE` from a throwaway account; expires and can be flagged
3. **PO token provider** — `bgutil-ytdlp-pot-provider` plugin, extra moving part
4. **Pick sources that do not care** — Twitch, SoundCloud, Bandcamp, Reddit, direct MP4 links

The UI reports the failure with that explanation instead of a raw extractor trace.

### Storage note

Render's free tier has no persistent disk and Railway's free plan is a $1/month credit, so treat both as demos. For real use, attach a volume and keep `FILE_TTL_MINUTES` low, or push finished files to S3/R2 and serve short-lived signed URLs.

## Legal

Use this for media you own or have permission to download. Downloading from most platforms breaks their terms of service, and hosting a public instance can attract takedowns. Nothing here bypasses paywalls or removes watermarks.
