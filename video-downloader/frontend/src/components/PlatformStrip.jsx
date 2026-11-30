export default function PlatformStrip({ platforms = [], activeId }) {
  if (!platforms.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="label mr-1">works with</span>
      {platforms.map((platform) => {
        const active = platform.id === activeId;
        return (
          <span
            key={platform.id}
            title={platform.note}
            className={`rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] transition ${
              active
                ? "border-accent bg-accent/15 text-white"
                : "border-line bg-raised text-muted"
            }`}
          >
            {platform.label}
            {platform.login ? <span className="ml-1 text-lime">•</span> : null}
          </span>
        );
      })}
    </div>
  );
}
