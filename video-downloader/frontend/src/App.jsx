import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Github, Loader2, Sparkles } from "lucide-react";
import { api } from "./lib/api";
import UrlPanel from "./components/UrlPanel";
import MediaPreview from "./components/MediaPreview";
import ActiveJob from "./components/ActiveJob";
import RecentJobs from "./components/RecentJobs";
import SystemStrip from "./components/SystemStrip";
import PlatformStrip from "./components/PlatformStrip";
import { detectPlatform } from "./lib/platforms";

const EXAMPLE = "https://www.youtube.com/watch?v=aqz-KE-bpKQ";

export default function App() {
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState("video");
  const [quality, setQuality] = useState("best");
  const [media, setMedia] = useState(null);
  const [jobId, setJobId] = useState(null);
  const queryClient = useQueryClient();

  const { data: platformInfo } = useQuery({
    queryKey: ["platforms"],
    queryFn: () => api.get("/platforms"),
    staleTime: 60000,
  });

  const platforms = platformInfo?.platforms || [];
  const platform = detectPlatform(platforms, url);

  const probe = useMutation({
    mutationFn: (value) => api.post("/probe", { url: value }),
    onSuccess: (data) => {
      setMedia(data);
      setJobId(null);
    },
  });

  const createJob = useMutation({
    mutationFn: () => api.post("/jobs", { url, mode, quality }),
    onSuccess: (job) => {
      setJobId(job.id);
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
  });

  const handleFetch = (event) => {
    event.preventDefault();
    const value = url.trim();
    if (value.length < 8) return;
    setMedia(null);
    setJobId(null);
    probe.mutate(value);
  };

  const handleReuse = (link) => {
    setUrl(link);
    setMedia(null);
    setJobId(null);
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-line/70 bg-ink/60 backdrop-blur">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent shadow-glow">
              <Sparkles size={17} className="text-white" />
            </div>
            <div>
              <p className="font-mono text-sm font-bold tracking-[0.3em] text-white">SNAG</p>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
                media grabber
              </p>
            </div>
          </div>
          <a
            href="https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md"
            target="_blank"
            rel="noreferrer"
            className="chip transition hover:border-accent/50 hover:text-white"
          >
            <Github size={12} />
            1000+ sites
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 pb-20">
        <section className="py-10 sm:py-14">
          <p className="label">all-in-one downloader</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
            Pull the video.
            <span className="text-accent"> Skip the clutter.</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            Paste a link, pick a format, get the file. YouTube, Instagram, X, TikTok, Facebook,
            Reddit and 1000+ extractors underneath. Save only what you own or have permission to
            download.
          </p>
          <div className="mt-5">
            <PlatformStrip platforms={platforms} activeId={media?.platform || platform?.id} />
          </div>
        </section>

        <div className="space-y-4">
          <UrlPanel
            url={url}
            onUrlChange={setUrl}
            mode={mode}
            onModeChange={setMode}
            quality={quality}
            onQualityChange={setQuality}
            onFetch={handleFetch}
            loading={probe.isPending}
            platform={platform}
            cookiesConfigured={platformInfo?.cookies_configured}
          />

          {probe.isPending ? (
            <section className="panel animate-pulse p-5">
              <div className="flex gap-4">
                <div className="h-20 w-32 rounded-lg bg-raised" />
                <div className="flex-1 space-y-3 py-1">
                  <div className="h-3 w-2/3 rounded bg-raised" />
                  <div className="h-3 w-1/3 rounded bg-raised" />
                </div>
              </div>
            </section>
          ) : null}

          {probe.isError ? (
            <section className="panel flex items-start gap-3 border-danger/30 p-4">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-danger" />
              <div className="text-xs leading-relaxed text-danger">
                <p className="font-semibold">{probe.error.message}</p>
                <button
                  type="button"
                  onClick={() => handleReuse(EXAMPLE)}
                  className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted underline decoration-dotted hover:text-white"
                >
                  try a sample link
                </button>
              </div>
            </section>
          ) : null}

          {media ? (
            <MediaPreview
              media={media}
              platforms={platforms}
              onDownload={() => createJob.mutate()}
              downloading={createJob.isPending}
              error={createJob.error?.message}
            />
          ) : null}

          {jobId ? (
            <ActiveJob
              jobId={jobId}
              onDismiss={() => {
                setJobId(null);
                queryClient.invalidateQueries({ queryKey: ["jobs"] });
              }}
            />
          ) : null}

          {createJob.isPending && !jobId ? (
            <p className="flex items-center gap-2 pl-1 font-mono text-[11px] text-muted">
              <Loader2 size={12} className="animate-spin" />
              queuing job…
            </p>
          ) : null}

          <RecentJobs onReuse={handleReuse} />
          <SystemStrip />
        </div>
      </main>

      <footer className="border-t border-line/70 py-6">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-1 px-4 font-mono text-[10px] uppercase tracking-[0.18em] text-muted sm:flex-row sm:justify-between">
          <span>SNAG · yt-dlp + ffmpeg</span>
          <span>files auto-delete after the ttl</span>
        </div>
      </footer>
    </div>
  );
}
