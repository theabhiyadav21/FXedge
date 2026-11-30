import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Download, Gauge, Loader2, X } from "lucide-react";
import { api } from "../lib/api";
import { formatBytes, formatEta, formatSpeed } from "../lib/format";

const ACTIVE = ["queued", "downloading", "processing"];

export default function ActiveJob({ jobId, onDismiss }) {
  const { data: job } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => api.get(`/jobs/${jobId}`),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && ACTIVE.includes(status) ? 1000 : false;
    },
  });

  if (!job) return null;

  const running = ACTIVE.includes(job.status);
  const done = job.status === "completed";

  return (
    <section className="panel p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="label">02 — transfer</span>
          <p className="mt-1 truncate text-sm font-semibold text-white">
            {job.title || job.url}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg border border-line p-1.5 text-muted transition hover:border-danger/50 hover:text-danger"
          aria-label="Dismiss"
        >
          <X size={14} />
        </button>
      </div>

      {running ? (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div
              className={`h-full rounded-full bg-gradient-to-r from-accent to-lime transition-all duration-500 ${
                job.percent < 100 ? "bar-live" : ""
              }`}
              style={{ width: `${Math.max(3, job.percent)}%` }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-muted">
            <span className="text-white">{job.percent.toFixed(1)}%</span>
            {formatSpeed(job.speed) ? (
              <span className="flex items-center gap-1">
                <Gauge size={11} />
                {formatSpeed(job.speed)}
              </span>
            ) : null}
            {formatEta(job.eta) ? <span>{formatEta(job.eta)}</span> : null}
            <span className="capitalize">{job.status}</span>
          </div>
        </div>
      ) : null}

      {done ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a href={api.fileUrl(job.id)} download className="btn-lime">
            <CheckCircle2 size={16} />
            Save file
          </a>
          <span className="font-mono text-[11px] text-muted">
            {formatBytes(job.filesize)} · {job.filename}
          </span>
        </div>
      ) : null}

      {job.status === "failed" ? (
        <p className="mt-4 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs leading-relaxed text-danger">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          {job.error}
        </p>
      ) : null}

      {job.status === "canceled" ? (
        <p className="mt-4 flex items-center gap-2 text-xs text-muted">
          <Loader2 size={13} />
          Canceled.
        </p>
      ) : null}
    </section>
  );
}
