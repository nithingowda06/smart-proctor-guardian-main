import { useEffect, useRef, useState } from "react";

type Item = { text: string; level: "ok" | "warn" | "crit" };

const seed: Item[] = [
  { text: "Exam Room 11 — Secure", level: "ok" },
  { text: "Proctor AI resolved 1 alert", level: "warn" },
  { text: "Session 204 — No anomalies", level: "ok" },
  { text: "Network jitter stabilized", level: "ok" },
  { text: "Session 118 — Possible mic spike", level: "warn" },
];

export default function AlertTicker() {
  const [items, setItems] = useState<Item[]>(seed);
  const [paused, setPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  // rotate items every few seconds to simulate live feed
  useEffect(() => {
    const id = setInterval(() => {
      setItems((prev) => {
        const next = [...prev];
        next.push(next.shift()!);
        return next;
      });
    }, 3000);
    return () => clearInterval(id);
  }, []);

  const color = (lvl: Item["level"]) =>
    lvl === "ok" ? "text-emerald-600" : lvl === "warn" ? "text-amber-600" : "text-rose-600";

  return (
    <div
      aria-label="Smart alerts ticker"
      className="glass-card rounded-xl overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="px-3 py-2 text-xs uppercase tracking-wide text-slate-600 dark:text-slate-300">Live Alerts</div>
      <div className="relative h-9">
        <div
          ref={trackRef}
          className="absolute inset-0 flex items-center gap-8 whitespace-nowrap will-change-transform"
          style={{
            animation: paused ? "none" : "ticker-move 18s linear infinite",
          }}
        >
          {items.concat(items).map((it, idx) => (
            <div key={idx} className="text-sm flex items-center gap-2 min-w-max px-3">
              <span className={`h-2 w-2 rounded-full ${it.level === "ok" ? "bg-emerald-500" : it.level === "warn" ? "bg-amber-500" : "bg-rose-500"}`} />
              <span className={color(it.level)}>{it.text}</span>
            </div>
          ))}
        </div>
      </div>
      <style>{`
        @keyframes ticker-move { from { transform: translateX(0); } to { transform: translateX(-50%); } }
      `}</style>
    </div>
  );
}
