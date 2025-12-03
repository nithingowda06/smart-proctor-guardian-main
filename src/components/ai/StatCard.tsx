type Props = {
  title: string;
  value: string;
  trend?: string;
  hint?: string;
};

export default function StatCard({ title, value, trend, hint }: Props) {
  return (
    <div className="glass-card rounded-2xl p-4 shadow-sm hover:shadow-lg transition hover:-translate-y-0.5">
      <div className="text-xs text-slate-600 dark:text-slate-300 mb-1">{title}</div>
      <div className="text-2xl font-semibold">{value}</div>
      {trend && <div className="text-xs text-emerald-600 mt-1">{trend}</div>}
      {hint && <div className="text-[11px] text-slate-500 mt-2">{hint}</div>}
      <div className="mt-3 h-8 w-full bg-gradient-to-r from-[#3B82F6]/10 to-[#8B5CF6]/10 rounded animate-pulse" />
    </div>
  );
}
