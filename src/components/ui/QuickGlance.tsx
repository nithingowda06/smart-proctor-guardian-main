import { Activity, AlertTriangle, Clock } from "lucide-react";

export default function QuickGlance({
  liveSessions,
  violations24h,
  avgDurationMinutes,
}: {
  liveSessions: number;
  violations24h: number;
  avgDurationMinutes: number;
}) {
  const formatMinutes = (mins: number) => {
    if (!Number.isFinite(mins) || mins < 0) return "0m";
    const total = Math.round(mins);
    const days = Math.floor(total / (60 * 24));
    const hours = Math.floor((total % (60 * 24)) / 60);
    const minutes = total % 60;
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  return (
    <aside
      className="hidden xl:block w-full max-w-xs ml-auto sticky top-20"
      aria-label="Quick glance summary"
    >
      <div className="glass rounded-2xl border shadow-md top-accent p-4 space-y-3">
        <h3 className="text-sm font-semibold tracking-tight">Quick Glance</h3>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Activity className="h-4 w-4 text-emerald-600" /> Live sessions
            </div>
            <div className="font-semibold">{liveSessions}</div>
          </div>
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <AlertTriangle className="h-4 w-4 text-red-600" /> Violations (24h)
            </div>
            <div className="font-semibold">{violations24h}</div>
          </div>
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="h-4 w-4 text-indigo-600" /> Avg Duration
            </div>
            <div className="font-semibold">{formatMinutes(avgDurationMinutes)}</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
