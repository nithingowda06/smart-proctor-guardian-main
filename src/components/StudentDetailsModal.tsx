import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useRealTimeSession } from "@/hooks/useRealTimeSession";

interface StudentDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
  sessionId?: string | null;
  studentName?: string;
}

export default function StudentDetailsModal({ open, onOpenChange, studentId, sessionId, studentName }: StudentDetailsModalProps) {
  const [captures, setCaptures] = useState<any[]>([]);
  const [localViolations, setLocalViolations] = useState<any[]>([]);
  const [localActivities, setLocalActivities] = useState<any[]>([]);

  const { session, violations, activities } = useRealTimeSession(sessionId || undefined);

  // Local proctor_sessions fallback
  const [localSession, setLocalSession] = useState<any | null>(null);
  useEffect(() => {
    const loadSess = () => {
      try {
        const sess = JSON.parse(localStorage.getItem('proctor_sessions') || '[]');
        if (Array.isArray(sess)) {
          const foundBySession = sessionId ? sess.find((s: any) => s.sessionId === sessionId) : null;
          const foundByStudent = sess.find((s: any) => s.studentId === studentId);
          setLocalSession(foundBySession || foundByStudent || null);
        }
      } catch {}
    };
    loadSess();
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'proctor_sessions') loadSess();
    };
    window.addEventListener('storage', onStorage);
    const poll = setInterval(loadSess, 2000);
    return () => { window.removeEventListener('storage', onStorage); clearInterval(poll); };
  }, [studentId, sessionId]);

  // Load local fallbacks
  useEffect(() => {
    const loadLocal = () => {
      try {
        const caps = JSON.parse(localStorage.getItem('proctor_captures') || '[]');
        setCaptures(Array.isArray(caps) ? caps.filter((c: any) => c.studentId === studentId) : []);
      } catch {}
      try {
        const vios = JSON.parse(localStorage.getItem('proctor_violations') || '[]');
        setLocalViolations(Array.isArray(vios) ? vios.filter((v: any) => v.studentId === studentId) : []);
      } catch {}
      try {
        const acts = JSON.parse(localStorage.getItem('proctor_activities') || '[]');
        setLocalActivities(Array.isArray(acts) ? acts.filter((a: any) => a.studentId === studentId) : []);
      } catch {}
    };
    loadLocal();
    const onStorage = (e: StorageEvent) => {
      if (!e.key) return;
      if (['proctor_captures', 'proctor_violations', 'proctor_activities'].includes(e.key)) loadLocal();
    };
    window.addEventListener('storage', onStorage);
    const poll = setInterval(loadLocal, 2000);
    return () => {
      window.removeEventListener('storage', onStorage);
      clearInterval(poll);
    };
  }, [studentId]);

  // Normalize status using local fallback and approval flag
  const normalizeStatus = (s?: string) => {
    if (!s) return undefined;
    if (s === 'approved') return 'active';
    if (s === 'pending_approval') return 'waiting';
    return s;
  };
  const sessionStatus = normalizeStatus(session?.status) || normalizeStatus(localSession?.status) || 'unknown';
  const startedAt = session?.started_at || localSession?.startedAt || undefined;
  const endedAt = session?.ended_at || localSession?.endedAt || undefined;

  const allViolations = (violations && violations.length > 0) ? violations : localViolations;
  const allActivities = (activities && activities.length > 0) ? activities : localActivities;

  const durationText = useMemo(() => {
    const start = startedAt ? new Date(startedAt) : undefined;
    const end = endedAt ? new Date(endedAt) : new Date();
    if (!start) return '—';
    const diff = end.getTime() - start.getTime();
    const mins = Math.floor(diff / 60000);
    const hrs = Math.floor(mins / 60);
    if (hrs > 0) return `${hrs}h ${mins % 60}m`;
    return `${mins}m`;
  }, [startedAt, endedAt]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Student Details{studentName ? ` - ${studentName}` : ''}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-muted-foreground">Student</div>
                  <div className="font-medium">{studentName || studentId}</div>
                  <div className="text-xs text-muted-foreground">ID: {studentId}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-muted-foreground">Session Status</div>
                  <Badge variant={sessionStatus === 'active' ? 'default' : sessionStatus === 'completed' ? 'secondary' : 'outline'}>
                    {sessionStatus}
                  </Badge>
                  <div className="text-xs text-muted-foreground mt-1">Duration: {durationText}</div>
                </div>
              </div>

              <Separator />

              <div>
                <div className="text-sm font-medium mb-2">Violations</div>
                <div className="space-y-2 max-h-48 overflow-auto pr-1">
                  {allViolations.length === 0 && (
                    <div className="text-sm text-muted-foreground">No violations recorded</div>
                  )}
                  {allViolations.map((v: any) => (
                    <div key={v.id} className="flex items-center justify-between text-sm border rounded-md p-2">
                      <div className="font-medium">{v.type}</div>
                      <div className="text-muted-foreground flex-1 px-2 truncate">{v.message || v.description}</div>
                      <div className="text-xs text-muted-foreground">{new Date(v.timestamp || v.created_at || Date.now()).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-sm font-medium mb-2">Activity Timeline</div>
                <div className="space-y-2 max-h-48 overflow-auto pr-1">
                  {allActivities.length === 0 && (
                    <div className="text-sm text-muted-foreground">No activities recorded</div>
                  )}
                  {allActivities.map((a: any) => (
                    <div key={a.id} className="flex items-center justify-between text-sm border rounded-md p-2">
                      <div className="font-medium">{a.type}</div>
                      <div className="text-muted-foreground flex-1 px-2 truncate">{a.description}</div>
                      <div className="text-xs text-muted-foreground">{new Date(a.timestamp || a.created_at || Date.now()).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="text-sm font-medium mb-2">Captured Screenshots</div>
              <div className="grid grid-cols-2 gap-2 max-h-[520px] overflow-auto pr-1">
                {captures.slice(0, 60).map((c) => (
                  <img key={c.id} src={c.dataUrl} alt="snapshot" className="w-full h-24 object-cover rounded border" />
                ))}
                {captures.length === 0 && (
                  <div className="col-span-2 text-sm text-muted-foreground">No captures yet</div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <Separator className="my-2" />
        <div className="text-xs text-muted-foreground">Data combines Supabase real-time (if configured) with localStorage fallbacks.</div>
      </DialogContent>
    </Dialog>
  );
}
