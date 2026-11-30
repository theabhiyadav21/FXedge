import { useQuery } from "@tanstack/react-query";
import { Cpu, ShieldAlert, Terminal } from "lucide-react";
import { api } from "../lib/api";

export default function SystemStrip() {
  const { data, isError } = useQuery({
    queryKey: ["info"],
    queryFn: () => api.get("/info"),
    staleTime: 60000,
  });

  const engine = isError ? "offline" : data?.ytdlp || "…";

  return (
    <section className="grid gap-3 sm:grid-cols-2">
      <div className="panel p-4">
        <span className="label flex items-center gap-2">
          <Terminal size={12} />
          engine
        </span>
        <ul className="mt-3 space-y-2 font-mono text-[11px]">
          <li className="flex items-center justify-between">
            <span className="text-muted">yt-dlp</span>
            <span className="text-white">{engine}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted">ffmpeg</span>
            <span className={data?.ffmpeg ? "text-lime" : "text-danger"}>
              {data?.ffmpeg ? "detected" : "missing"}
            </span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted">size cap</span>
            <span className="text-white">{data ? `${data.max_filesize_mb} MB` : "—"}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted">file ttl</span>
            <span className="text-white">{data ? `${data.file_ttl_minutes} min` : "—"}</span>
          </li>
        </ul>
      </div>

      <div className="panel p-4">
        <span className="label flex items-center gap-2">
          <Cpu size={12} />
          notes
        </span>
        {data?.ffmpeg === false ? (
          <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-danger">
            <ShieldAlert size={13} className="mt-0.5 shrink-0" />
            ffmpeg is not installed on this server, so only single-file formats can be saved and
            audio stays in its original container.
          </p>
        ) : (
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            ffmpeg merges separate video and audio streams. With it installed you get true 4K and
            192 kbps mp3.
          </p>
        )}
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          Cloud IPs are often blocked by big platforms. If a link fails with a bot check, run the
          server at home or configure cookies / a proxy.
        </p>
      </div>
    </section>
  );
}
