import { AlertTriangle, Clock, Download, Loader2, Radio } from "lucide-react";
import { formatDuration } from "../lib/format";
import { platformLabel } from "../lib/platforms";

export default function MediaPreview({ media, platforms, onDownload, downloading, error }) {
  return (
    <section className="panel overflow-hidden">
      <div className="grid gap-0 sm:grid-cols-[220px_1fr]">
        <div className="relative aspect-video bg-raised sm:aspect-auto">
          {media.thumbnail ? (
            <img
              src={media.thumbnail}
              alt=""
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-full min-h-32 items-center justify-center bg-gradient-to-br from-accent/30 to-lime/10">
              <Radio size={28} className="text-white/70" />
            </div>
          )}
          {media.duration ? (
            <span className="absolute bottom-2 right-2 rounded-md bg-ink/85 px-1.5 py-0.5 font-mono text-[10px] text-white">
              {formatDuration(media.duration)}
            </span>
          ) : null}
        </div>

        <div className="flex flex-col justify-between gap-4 p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip border-accent/40 text-accent">
                {platformLabel(platforms, media.platform) || "media"}
              </span>
              {media.is_live ? <span className="chip text-lime">live</span> : null}
            </div>
            <h2 className="mt-3 line-clamp-2 text-lg font-semibold leading-snug text-white">
              {media.title}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {media.uploader || "Unknown creator"}
              {media.heights?.length ? ` · up to ${Math.max(...media.heights)}p` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onDownload}
              disabled={downloading}
              className="btn-lime"
            >
              {downloading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Queuing
                </>
              ) : (
                <>
                  <Download size={16} />
                  Grab it
                </>
              )}
            </button>
            <span className="chip">
              <Clock size={12} />
              60 min link
            </span>
          </div>

          {error ? (
            <p className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
