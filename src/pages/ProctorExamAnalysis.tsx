import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRealTimeSessions } from "@/hooks/useRealTimeSession";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as ReTooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Users, CheckCircle2, XCircle, Activity } from "lucide-react";

const COLORS = ["#22c55e", "#ef4444", "#3b82f6", "#f59e0b"];

export default function ProctorExamAnalysis() {
  const { sessions, loading } = useRealTimeSessions();

  // Heuristic for demo (adjust as needed)
  const stats = useMemo(() => {
    let attended = 0;
    let passed = 0;
    let failed = 0;
    let inProgress = 0;

    sessions.forEach((s) => {
      const attendedNow = s.status !== "waiting";
      if (attendedNow) attended += 1;

      if (s.status === "completed") {
        if ((s.violations_count || 0) >= 2) failed += 1;
        else passed += 1;
      } else if (s.status === "active" || s.status === "paused") {
        inProgress += 1;
      }
    });

    return { attended, passed, failed, inProgress };
  }, [sessions]);

  // Simple bar for Pass / Fail / In-Progress (order matches legend colors below)
  const outcomeBarData = [
    { name: "Failed", value: stats.failed, fill: "#ef4444" },
    { name: "In Progress", value: stats.inProgress, fill: "#3b82f6" },
    { name: "Passed", value: stats.passed, fill: "#22c55e" },
  ];

  const barData = [
    { label: "Attended", value: stats.attended },
    { label: "Passed", value: stats.passed },
    { label: "Failed", value: stats.failed },
  ];

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-center p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <span className="ml-2">Preparing analysis...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8">
      {/* Header with gradient pill */}
      <div className="relative overflow-hidden rounded-xl border bg-gradient-to-r from-indigo-50 via-blue-50 to-cyan-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 p-6">
        <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-gradient-to-br from-indigo-400/20 to-cyan-400/20 blur-2xl" />
        <div className="flex flex-wrap items-center justify-between gap-4 relative">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Exam Analysis</h1>
            <p className="text-muted-foreground">Live overview of attendance and outcomes</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="default" className="gap-1">
              <Users className="h-3.5 w-3.5" /> Attended: {stats.attended}
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> Passed: {stats.passed}
            </Badge>
            <Badge variant="destructive" className="gap-1">
              <XCircle className="h-3.5 w-3.5" /> Failed: {stats.failed}
            </Badge>
          </div>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="transition hover:shadow-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Attended</CardTitle>
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <div className="text-3xl font-bold">{stats.attended}</div>
            <Users className="h-6 w-6 text-indigo-500" />
          </CardContent>
        </Card>
        <Card className="transition hover:shadow-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Passed</CardTitle>
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <div className="text-3xl font-bold text-green-600">{stats.passed}</div>
            <CheckCircle2 className="h-6 w-6 text-green-500" />
          </CardContent>
        </Card>
        <Card className="transition hover:shadow-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Failed</CardTitle>
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <div className="text-3xl font-bold text-red-600">{stats.failed}</div>
            <XCircle className="h-6 w-6 text-red-500" />
          </CardContent>
        </Card>
        <Card className="transition hover:shadow-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">In Progress</CardTitle>
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <div className="text-3xl font-bold text-blue-600">{stats.inProgress}</div>
            <Activity className="h-6 w-6 text-blue-500" />
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Pass / Fail / In-Progress</CardTitle>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outcomeBarData} margin={{ top: 16, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <ReTooltip contentStyle={{ borderRadius: 8, border: '1px solid hsl(var(--border))' }} />
                <Bar dataKey="value" radius={[8, 8, 4, 4]} isAnimationActive>
                  {outcomeBarData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-2"><span className="inline-block h-2 w-2 rounded-full" style={{ background: '#ef4444' }}></span>Failed</div>
              <div className="flex items-center gap-2"><span className="inline-block h-2 w-2 rounded-full" style={{ background: '#3b82f6' }}></span>In Progress</div>
              <div className="flex items-center gap-2"><span className="inline-block h-2 w-2 rounded-full" style={{ background: '#22c55e' }}></span>Passed</div>
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Attendance & Outcomes</CardTitle>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <ReTooltip contentStyle={{ borderRadius: 8, border: '1px solid hsl(var(--border))' }} />
                <Bar dataKey="value" fill="#6366f1" radius={[10, 10, 4, 4]} isAnimationActive>
                  {/* Optional gradient fill */}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>How this is calculated</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc ml-6 text-sm text-muted-foreground space-y-1">
            <li>Attended = sessions not in "waiting" status.</li>
            <li>Pass = completed with 0–1 violations; Fail = completed with ≥2 violations (you can tweak this rule).</li>
            <li>Powered by <code>useRealTimeSessions</code> for live updates.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
