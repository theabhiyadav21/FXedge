import { Link2, Loader2, Lock, Search } from "lucide-react";

const QUALITIES = [
  { value: "best", label: "Best available" },
  { value: "1080", label: "1080p" },
  { value: "720", label: "720p" },
  { value: "480", label: "480p" },
  { value: "360", label: "360p" },
];

export default function UrlPanel({
  url,
  onUrlChange,
  mode,
  onModeChange,
  quality,
  onQualityChange,
  onFetch,
  loading,
  platform,
  cookiesConfigured,
}) {
  const canFetch = url.trim().length > 7 && !loading;
  const needsLogin = platform?.login && !cookiesConfigured;

  return (
    <section className="panel p-5 shadow-glow sm:p-6">
      <form onSubmit={onFetch}>
        <div className="flex items-center justify-between">
          <span className="label">01 — paste the link</span>
          <span className="chip">yt-dlp engine</span>
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Link2
              size={16}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              value={url}
              onChange={(event) => onUrlChange(event.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="field pl-11"
              spellCheck={false}
              autoComplete="off"
              inputMode="url"
            />
          </div>
          <button type="submit" disabled={!canFetch} className="btn-primary sm:w-40">
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Reading
              </>
            ) : (
              <>
                <Search size={16} />
                Fetch
              </>
            )}
          </button>
        </div>
      </form>

      {needsLogin ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-lime/25 bg-lime/5 p-3 text-[11px] leading-relaxed text-lime/90">
          <Lock size={13} className="mt-0.5 shrink-0" />
          <span>
            {platform.label} needs a signed-in session. Set
            <span className="font-mono"> YTDLP_COOKIES_FILE </span>
            on the server to unlock it.
          </span>
        </p>
      ) : null}

      <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="label mr-1">format</span>
          <div className="flex rounded-xl border border-line bg-ink/70 p-1">
            {["video", "audio"].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => onModeChange(value)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  mode === value
                    ? "bg-accent text-white shadow-glow"
                    : "text-muted hover:text-white"
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="label mr-1">quality</span>
          <select
            value={mode === "audio" ? "best" : quality}
            onChange={(event) => onQualityChange(event.target.value)}
            disabled={mode === "audio"}
            className="rounded-xl border border-line bg-ink/70 px-3 py-2 text-xs font-semibold text-white outline-none transition focus:border-accent/70 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {mode === "audio" ? (
              <option value="best">192 kbps mp3</option>
            ) : (
              QUALITIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))
            )}
          </select>
        </div>
      </div>
    </section>
  );
}
