import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, History, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { formatBytes, qualityLabel } from "../lib/format";

const STATUS_STYLE = {
  completed: "border-lime/40 text-lime",
  failed: "border-danger/40 text-danger",
  canceled: "border-line text-muted",
  queued: "border-accent/40 text-accent",
  downloading: "border-accent/40 text-accent",
  processing: "border-accent/40 text-accent",
};

export default function RecentJobs({ onReuse }) {
  const queryClient = useQueryClient();

  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => api.get("/jobs?limit=8"),
    refetchInterval: 4000,
  });

  const remove = useMutation({
    mutationFn: (id) => api.del(`/jobs/${id}`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["jobs"] }),
  });

  return (
    <section className="panel p-5">
      <div className="flex items-center justify-between">
        <span className="label flex items-center gap-2">
          <History size={12} />
          recent transfers
        </span>
        <span className="font-mono text-[10px] text-muted">{jobs.length} in memory</span>
      </div>

      {isLoading ? (
        <p className="mt-4 text-xs text-muted">Loading…</p>
      ) : jobs.length === 0 ? (
        <p className="mt-4 text-xs text-muted">
          Nothing yet. Paste a link above and the transfer shows up here.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {jobs.map((job) => (
            <li key={job.id} className="flex items-center gap-3 py-3">
              <span
                className={`chip shrink-0 border ${STATUS_STYLE[job.status] || "border-line"}`}
              >
                {job.status}
              </span>
              <button
                type="button"
                onClick={() => onReuse(job.url)}
                className="min-w-0 flex-1 text-left"
                title={job.url}
              >
                <p className="truncate text-sm text-white">{job.title || job.url}</p>
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                  {job.mode} · {qualityLabel(job.quality)}
                  {job.filesize ? ` · ${formatBytes(job.filesize)}` : ""}
                </p>
              </button>
              {job.status === "completed" ? (
                <a
                  href={api.fileUrl(job.id)}
                  download
                  className="rounded-lg border border-line p-2 text-muted transition hover:border-lime/60 hover:text-lime"
                  aria-label="Download"
                >
                  <ArrowDownToLine size={14} />
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => remove.mutate(job.id)}
                className="rounded-lg border border-line p-2 text-muted transition hover:border-danger/60 hover:text-danger"
                aria-label="Delete"
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
