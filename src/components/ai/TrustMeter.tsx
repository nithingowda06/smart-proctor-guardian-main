import { useEffect, useRef } from "react";

type Props = {
  value?: number; // 0-100
  label?: string;
};

export default function TrustMeter({ value = 88, label = "Integrity Score" }: Props) {
  const circleRef = useRef<SVGCircleElement | null>(null);

  useEffect(() => {
    const circle = circleRef.current;
    if (!circle) return;
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    circle.style.strokeDasharray = `${circumference}`;
    const clamped = Math.max(0, Math.min(100, value));
    const offset = circumference - (clamped / 100) * circumference;
    circle.style.strokeDashoffset = `${offset}`;
  }, [value]);

  return (
    <div className="relative flex flex-col items-center justify-center p-4 rounded-2xl glass-card w-full max-w-xs">
      <div className="relative">
        <svg width="140" height="140" viewBox="0 0 140 140" className="block">
          <defs>
            <linearGradient id="tm-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
          <circle cx="70" cy="70" r="56" stroke="url(#tm-grad)" strokeOpacity="0.15" strokeWidth="12" fill="none" />
          <circle
            ref={circleRef}
            cx="70" cy="70" r="56" stroke="url(#tm-grad)" strokeWidth="12" fill="none"
            strokeLinecap="round" transform="rotate(-90 70 70)" style={{ strokeDasharray: 0, strokeDashoffset: 0, transition: "stroke-dashoffset 1.2s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-2xl font-bold">{value}%</div>
          <div className="text-xs text-slate-600 dark:text-slate-300">{label}</div>
        </div>
        <div className="absolute inset-0 rounded-full animate-pulse" style={{ boxShadow: "0 0 40px rgba(99,102,241,0.25) inset" }} />
      </div>
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Updated live from session telemetry</p>
    </div>
  );
}
