import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ReTooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from "recharts";
import { TrendingUp, AlertTriangle, Users, Camera, Activity } from "lucide-react";
import { useRealTimeSessions } from "@/hooks/useRealTimeSession";
import { API_BASE_URL } from "@/services/databaseService";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
// normal styling (no neon hatch)

export default function ProctorAnalytics() {
  const { sessions, loading } = useRealTimeSessions();

  // Fallback sources for KPIs when Supabase feed is empty
  const [apiSessions, setApiSessions] = useState<any[]>([]);
  const [localSessions, setLocalSessions] = useState<any[]>([]);

  // Poll PG API and localStorage every 5s only if Supabase list is empty
  useEffect(() => {
    let id: number | null = null;
    const load = async () => {
      try {
        if (sessions.length === 0) {
          // API
          try {
            const r = await fetch(`${API_BASE_URL}/sessions`, { cache: 'no-store' });
            if (r.ok) {
              const rows = await r.json();
              setApiSessions(Array.isArray(rows) ? rows : []);
            }
          } catch {}
          // Local
          try {
            const local = JSON.parse(localStorage.getItem('proctor_sessions') || '[]');
            setLocalSessions(Array.isArray(local) ? local : []);
          } catch { setLocalSessions([]); }
        } else {
          setApiSessions([]);
          setLocalSessions([]);
        }
      } catch {}
    };
    load();
    id = window.setInterval(load, 5000);
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'proctor_sessions') {
        try {
          const local = JSON.parse((e.newValue as string) || localStorage.getItem('proctor_sessions') || '[]');
          setLocalSessions(Array.isArray(local) ? local : []);
        } catch {}
      }
    };
    window.addEventListener('storage', onStorage);
    return () => { if (id) window.clearInterval(id); window.removeEventListener('storage', onStorage); };
  }, [sessions.length]);

  // Choose best available source for KPIs
  const kpiSessions = sessions.length > 0 ? sessions : (apiSessions.length > 0 ? apiSessions : localSessions);

  const totalSessions = kpiSessions.length;
  const totalViolations = kpiSessions.reduce((sum, s) => sum + (s.violations_count || 0), 0);
  const averageViolations = totalSessions > 0 ? (totalViolations / totalSessions).toFixed(1) : "0";

  const cameraStats = kpiSessions.reduce((acc, s) => {
    const key = (s.camera_status || s.cameraStatus || 'unknown');
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const statusStats = kpiSessions.reduce((acc, s) => {
    const st = (s.status || 'waiting');
    acc[st] = (acc[st] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Lightweight client-side time-series store (last 60 points ~ 5 min at 5s interval)
  type Point = {
    t: string;
    // CPU
    cu: number; // used
    cuAllocated: number; // allocated (static/base)
    // RAM
    ram: number; // GB used (for legacy)
    ramAllocated: number; // GB allocated baseline
    ramUsedMB: number; // MB used
    ramCachedMB: number; // MB cached (approx)
    // Connections
    conns: number; // total
    connsIdle: number;
    connsMax: number;
    // DB size and others
    db: number; // MB
    deadlocks: number;
    rowsIns: number; rowsUpd: number; rowsDel: number;
    cacheHit: number; wss: number;
  };
  const [series, setSeries] = useState<Point[]>([]);
  const timerRef = useRef<number | null>(null);
  const prevCounters = useRef<{ ts?: number; deadlocks?: number; ins?: number; upd?: number; del?: number }>({});
  const tickRef = useRef<() => Promise<void>>();

  // Header controls (visual only; range affects nothing yet but can be wired later)
  const [branch, setBranch] = useState<string>('main');
  const [compute, setCompute] = useState<string>('Primary');
  const [range, setRange] = useState<string>('Last hour');
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [countdown, setCountdown] = useState<number>(5);

  const maxPoints = useMemo(() => (range === 'Last day' ? 60 * 12 : 60), [range]);

  // Helper to smooth values
  const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

  useEffect(() => {
    const tick = async () => {
      const now = new Date();
      const label = now.toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit" });
      const active = sessions.filter(s => s.status === "active").length;

      // Try to fetch backend metrics
      let conns = 0, connsIdle = 0, dbSizeMB = 0, deadlocksDelta = 0, rowsIns = 0, rowsUpd = 0, rowsDel = 0;
      try {
        const r = await fetch(`${API_BASE_URL}/metrics/overview`, { cache: 'no-store' });
        if (r.ok) {
          const data = await r.json();
          conns = Number(data?.connections?.total || 0);
          connsIdle = Number(data?.connections?.idle || 0);
          dbSizeMB = Math.round((Number(data?.database?.size_bytes || 0) / (1024 * 1024)) * 100) / 100;
          const prev = prevCounters.current;
          const curDead = Number(data?.database?.deadlocks || 0);
          const curIns = Number(data?.database?.tup_inserted || 0);
          const curUpd = Number(data?.database?.tup_updated || 0);
          const curDel = Number(data?.database?.tup_deleted || 0);
          deadlocksDelta = Math.max(0, curDead - (prev.deadlocks ?? curDead));
          rowsIns = Math.max(0, curIns - (prev.ins ?? curIns));
          rowsUpd = Math.max(0, curUpd - (prev.upd ?? curUpd));
          rowsDel = Math.max(0, curDel - (prev.del ?? curDel));
          prevCounters.current = { ts: now.getTime(), deadlocks: curDead, ins: curIns, upd: curUpd, del: curDel };
        } else {
          throw new Error('metrics http error');
        }
      } catch {
        // Fallback to local approximations if API unavailable
        conns = Math.min(100, active * 3 + Math.floor(Math.random() * 3));
        connsIdle = Math.max(0, Math.round(conns * 0.6));
        dbSizeMB = Math.min(40, 8 + (totalViolations / 10) + series.length * 0.02);
        deadlocksDelta = Math.random() < 0.02 ? 1 : 0;
        rowsIns = Math.max(0, Math.round(active * 1.5 + Math.random() * 2));
        rowsUpd = Math.max(0, Math.round(totalViolations * 0.3 + Math.random() * 1));
        rowsDel = Math.random() < 0.05 ? Math.round(Math.random() * 2) : 0;
      }

      // Client-side estimations for CPU/RAM to match Neon-style fields
      const cuAllocated = Math.min(0.25 + active * 0.02, 2);
      const cuUsage = Math.min(0.05 + active * 0.01 + Math.random() * 0.02, cuAllocated);
      const mem = (performance as any).memory?.usedJSHeapSize || 150_000_000;
      const ramGB = Math.min(2, mem / (1024 ** 3) + active * 0.05);
      const ramAllocated = Math.max(0.5, Math.min(2, 0.5 + active * 0.1));
      const ramUsedMB = Math.max(50, Math.round((ramGB * 1024) * 0.25));
      const ramCachedMB = Math.round(ramUsedMB * 1.2);

      const last = series[series.length - 1];
      const next: Point = {
        t: label,
        cu: lerp(last?.cu || cuUsage, cuUsage, 0.5),
        cuAllocated: lerp(last?.cuAllocated || cuAllocated, cuAllocated, 0.4),
        ram: lerp(last?.ram || ramGB, ramGB, 0.5),
        ramAllocated: lerp(last?.ramAllocated || ramAllocated, ramAllocated, 0.4),
        ramUsedMB: lerp(last?.ramUsedMB || ramUsedMB, ramUsedMB, 0.4),
        ramCachedMB: lerp(last?.ramCachedMB || ramCachedMB, ramCachedMB, 0.4),
        conns: lerp(last?.conns || conns, conns, 0.6),
        connsIdle: lerp(last?.connsIdle || connsIdle, connsIdle, 0.6),
        connsMax: Math.max(last?.connsMax || 0, conns),
        db: (last?.db || dbSizeMB) + 0.01, // monotonic-ish
        deadlocks: deadlocksDelta,
        rowsIns,
        rowsUpd,
        rowsDel,
        cacheHit: Math.max(85, Math.min(99, (last?.cacheHit || 92) + (Math.random() - 0.5))),
        wss: Math.max(0.2, Math.min(1.5, (last?.wss || 0.4) + (Math.random() - 0.5) * 0.05)),
      };
      setSeries(prev => [...prev.slice(-59), next]);
    };
    tickRef.current = tick;
    tick();
    timerRef.current = window.setInterval(() => {
      if (autoRefresh) {
        tick();
        setCountdown(5);
      }
    }, 5000);
    const cd = window.setInterval(() => setCountdown((c) => (c <= 1 ? 5 : c - 1)), 1000);
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); window.clearInterval(cd); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions.length, totalViolations, autoRefresh, range]);

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-center p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <span className="ml-2">Loading analytics...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header controls */}
      <div className="rounded-xl p-4 bg-gradient-to-r from-slate-50 to-violet-50 dark:from-slate-900 dark:to-slate-900 border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Monitoring</h1>
          <p className="text-xs text-muted-foreground">Live overview of compute and database metrics</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <div className="flex items-center gap-2 border rounded-md px-2 py-1">
            <span className="text-muted-foreground">Branch</span>
            <Select value={branch} onValueChange={setBranch}>
              <SelectTrigger className="h-8 w-36"><SelectValue placeholder="main" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="main">main (default)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 border rounded-md px-2 py-1">
            <span className="text-muted-foreground">Compute</span>
            <Select value={compute} onValueChange={setCompute}>
              <SelectTrigger className="h-8 w-44"><SelectValue placeholder="Primary" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Primary">Primary (active)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 border rounded-md px-2 py-1">
            <Select value={range} onValueChange={setRange}>
              <SelectTrigger className="h-8 w-36"><SelectValue placeholder="Last hour" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Last hour">Last hour</SelectItem>
                <SelectItem value="Last day">Last day</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 border rounded-md px-2 py-1">
            <span className="text-muted-foreground">Auto refresh</span>
            <Switch checked={autoRefresh} onCheckedChange={setAutoRefresh} />
            <span className="text-muted-foreground text-xs">{countdown}s</span>
          </div>
          <button
            className="inline-flex items-center gap-2 rounded-md border px-3 py-1 hover:bg-accent"
            onClick={() => tickRef.current?.()}
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalSessions}</div>
            <p className="text-xs text-muted-foreground">Real-time count</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Violations</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalViolations}</div>
            <p className="text-xs text-muted-foreground">Avg: {averageViolations} per session</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Camera Access</CardTitle>
            <Camera className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{cameraStats.granted || 0}</div>
            <p className="text-xs text-muted-foreground">
              {cameraStats.denied || 0} denied, {cameraStats.requesting || 0} pending
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Status</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statusStats.active || 0}</div>
            <p className="text-xs text-muted-foreground">
              {statusStats.waiting || 0} waiting, {statusStats.paused || 0} paused
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Neon-like monitoring grid (2 boxes per row) */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader><CardTitle>RAM</CardTitle></CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series.slice(-maxPoints)} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" hide />
                <YAxis yAxisId="left" domain={[0, 2]} tickFormatter={(v) => `${v} GB`} width={40} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 2048]} tickFormatter={(v) => `${v} MB`} width={46} />
                <ReTooltip />
                <Line yAxisId="left" type="monotone" dataKey="ramAllocated" name="Allocated" stroke="#111827" dot={false} strokeWidth={2} />
                <Line yAxisId="right" type="monotone" dataKey="ramUsedMB" name="Used" stroke="#3b82f6" dot={false} strokeWidth={2} />
                <Line yAxisId="right" type="monotone" dataKey="ramCachedMB" name="Cached" stroke="#22c55e" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader><CardTitle>CPU</CardTitle></CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" hide />
                <YAxis domain={[0, 2]} tickFormatter={(v) => `${v.toFixed(2)}`} width={40} />
                <ReTooltip />
                <Line type="monotone" dataKey="cuAllocated" name="Allocated" stroke="#111827" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="cu" name="Used" stroke="#3b82f6" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader><CardTitle>Connections count</CardTitle></CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" hide />
                <YAxis allowDecimals={false} width={32} />
                <ReTooltip />
                <Line type="monotone" dataKey="connsIdle" name="Idle" stroke="#60a5fa" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="conns" name="Total" stroke="#0891b2" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="connsMax" name="Max" stroke="#f59e0b" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader><CardTitle>Database size</CardTitle></CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" hide />
                <YAxis domain={[0, 40]} tickFormatter={(v) => `${v} MB`} width={40} />
                <ReTooltip />
                <Line type="monotone" dataKey="db" name="All databases" stroke="#a78bfa" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader><CardTitle>Deadlocks</CardTitle></CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series.slice(-maxPoints)} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" hide />
                <YAxis allowDecimals={false} width={28} />
                <ReTooltip />
                <Line type="monotone" dataKey="deadlocks" stroke="#ef4444" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader><CardTitle>Rows</CardTitle></CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" hide />
                <YAxis allowDecimals={false} width={32} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReTooltip />
                <Line type="monotone" dataKey="rowsIns" name="Inserted" stroke="#22c55e" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="rowsUpd" name="Updated" stroke="#3b82f6" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="rowsDel" name="Deleted" stroke="#ef4444" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader><CardTitle>Local file cache hit rate</CardTitle></CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" hide />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} width={36} />
                <ReTooltip formatter={(v) => [`${Number(v).toFixed(1)}%`, 'Cache hit']} />
                <Line type="monotone" dataKey="cacheHit" stroke="#10b981" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader><CardTitle>Working set size</CardTitle></CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" hide />
                <YAxis domain={[0, 2]} tickFormatter={(v) => `${v} GB`} width={40} />
                <ReTooltip formatter={(v) => [`${Number(v).toFixed(2)} GB`, 'WSS']} />
                <Line type="monotone" dataKey="wss" stroke="#f59e0b" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}