import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, AlertTriangle, Clock, Users, Mail } from "lucide-react";
import LiveMonitoringModal from "@/components/LiveMonitoringModal";
import StudentDetailsModal from "@/components/StudentDetailsModal";
import { supabase } from "@/lib/supabase";

interface StudentSession {
  id: string;
  sessionId?: string | null;
  studentName: string;
  studentId: string;
  email: string;
  examCode: string;
  examName: string;
  status: 'waiting' | 'active' | 'completed';
  startTime: string;
  violations: number;
}

export default function ProctorSessions() {
  const [studentSessions, setStudentSessions] = useState<StudentSession[]>([]);
  const [selected, setSelected] = useState<{ studentId: string; sessionId?: string | null; studentName?: string } | null>(null);
  const [showLive, setShowLive] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        // 1) Prefer Supabase-backed sessions so cross-origin works
        const { data: rows, error } = await supabase
          .from('exam_sessions')
          .select('id, student_id, student_name, exam_name, status, started_at, violations_count')
          .order('started_at', { ascending: false });
        if (!error && Array.isArray(rows) && rows.length > 0) {
          const normalize = (s: any): StudentSession['status'] => {
            if (s === 'active') return 'active';
            if (s === 'waiting' || s === 'pending' || s === 'pending_approval') return 'waiting';
            return 'completed';
          };
          let mappedFromDb: StudentSession[] = rows.map((r: any) => ({
            id: r.id,
            sessionId: r.id,
            studentName: r.student_name || `Student ${r.student_id}`,
            studentId: r.student_id,
            email: `${(r.student_id || 'student').toLowerCase()}@example.edu`,
            examCode: '—',
            examName: r.exam_name || 'Exam',
            status: normalize(r.status),
            startTime: r.started_at || new Date().toISOString(),
            violations: Number(r.violations_count || 0),
          }));

          // If some sessions still show as waiting, check activities for 'exam_start' to promote
          try {
            const waitingIds = mappedFromDb.filter(s => s.status === 'waiting').map(s => s.id);
            if (waitingIds.length > 0) {
              const { data: acts } = await supabase
                .from('activities')
                .select('session_id, type')
                .in('session_id', waitingIds)
                .eq('type', 'exam_start');
              if (Array.isArray(acts) && acts.length > 0) {
                const promote = new Set(acts.map(a => a.session_id));
                mappedFromDb = mappedFromDb.map(s => promote.has(s.id) ? { ...s, status: 'active' as const } : s);
              }
            }
          } catch {}

          // Apply local override flags if present (approval / active flag)
          const withOverrides: StudentSession[] = mappedFromDb.map((m) => {
            try {
              const appr = localStorage.getItem(`proctor_approval:${m.studentId}`);
              const activeFlag = localStorage.getItem(`proctor_exam_active:${m.studentId}`);
              if (appr === 'approved' || activeFlag) return { ...m, status: 'active' as const };
            } catch {}
            return m;
          });
          setStudentSessions(withOverrides);
          return; // DB became the source of truth
        }

        // 2) Fallback to localStorage sessions
        const local = JSON.parse(localStorage.getItem('proctor_sessions') || '[]');
        if (Array.isArray(local) && local.length > 0) {
          // Map local records to StudentSession shape, normalize statuses
          const mapped: StudentSession[] = local.map((s: any) => {
            const normalizedStatus: StudentSession['status'] =
              s.status === 'pending_approval' ? 'waiting' :
              (s.status === 'approved' ? 'active' : (s.status || 'active'));
            return {
              id: s.id || s.sessionId || `local_${s.studentId}`,
              sessionId: s.sessionId ?? s.id ?? null,
              studentName: s.studentName || `Student ${s.studentId}`,
              studentId: s.studentId,
              email: s.studentEmail || `${(s.studentId || 'student').toLowerCase()}@example.edu`,
              examCode: s.examCode || 'unknown',
              examName: s.examName || 'Exam',
              status: normalizedStatus,
              startTime: s.startedAt || new Date().toISOString(),
              violations: 0,
            };
          });
          // Override status using proctor_approval:<studentId> so counts are accurate
          const withApproval: StudentSession[] = mapped.map((m) => {
            try {
              const key = `proctor_approval:${m.studentId}`;
              const val = localStorage.getItem(key);
              if (val === 'approved') return { ...m, status: 'active' };
            } catch {}
            return m;
          });
          // If student is actively taking exam (flag set by StudentExam), force active
          const withActiveFlag: StudentSession[] = withApproval.map((m) => {
            try {
              const activeKey = `proctor_exam_active:${m.studentId}`;
              if (localStorage.getItem(activeKey)) return { ...m, status: 'active' };
            } catch {}
            return m;
          });
          setStudentSessions(withActiveFlag);
          return;
        }
      } catch {}
      // No local sessions; show empty state
      setStudentSessions([]);
    };
    load();

    const onStorage = (e: StorageEvent) => {
      if (
        e.key !== 'proctor_sessions' &&
        e.key !== 'proctor_violations' &&
        !(e.key && e.key.startsWith('proctor_approval:')) &&
        !(e.key && e.key.startsWith('proctor_exam_active:'))
      ) return;
      // recompute violations count as well
      try {
        const vios = JSON.parse(localStorage.getItem('proctor_violations') || '[]');
        setStudentSessions(prev => prev.map(s => ({
          ...s,
          violations: Array.isArray(vios) ? vios.filter((v: any) => v.studentId === s.studentId).length : s.violations,
        })));
      } catch {}
      load();
    };
    window.addEventListener('storage', onStorage);
    const poll = setInterval(load, 1500);

    // Supabase realtime subscription for exam_sessions
    const channel = supabase
      .channel('exam_sessions_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'exam_sessions' }, () => { load(); })
      .subscribe();
    return () => {
      window.removeEventListener('storage', onStorage);
      clearInterval(poll);
      try { supabase.removeChannel(channel); } catch {}
    };
  }, []);

  const formatDuration = (startTime: string) => {
    const start = new Date(startTime);
    const now = new Date();
    const diffMs = now.getTime() - start.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    
    if (diffHours > 0) {
      return `${diffHours}h ${diffMins % 60}m`;
    }
    return `${diffMins}m`;
  };

  const getStatusVariant = (status: string) => {
    if (status === 'active') return 'default';
    if (status === 'waiting') return 'secondary'; 
    if (status === 'completed') return 'outline';
    return 'destructive';
  };

  const getStatusColor = (status: string) => {
    if (status === 'active') return 'text-green-600';
    if (status === 'waiting') return 'text-yellow-600';
    if (status === 'completed') return 'text-blue-600';
    return 'text-red-600';
  };

  const handleMonitorLive = (session: StudentSession) => {
    setSelected({ studentId: session.studentId, sessionId: session.sessionId ?? session.id, studentName: session.studentName });
    setShowLive(true);
  };

  const handleViewDetails = (session: StudentSession) => {
    setSelected({ studentId: session.studentId, sessionId: session.sessionId ?? session.id, studentName: session.studentName });
    setShowDetails(true);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Student Sessions</h1>
          <p className="text-muted-foreground">Monitor students taking exams with your codes</p>
        </div>
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4" />
          <span className="font-medium">{studentSessions.length} Total Students</span>
        </div>
      </div>

      <div className="grid gap-4">
        {studentSessions.length === 0 ? (
          <Card className="p-8 text-center">
            <CardContent>
              <p className="text-muted-foreground">No students have used your exam codes yet</p>
            </CardContent>
          </Card>
        ) : (
          studentSessions.map((session) => (
            <Card key={session.id} className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-start gap-6">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-lg">{session.studentName}</h3>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>ID: {session.studentId}</span>
                      <div className="flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        {session.email}
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div>
                      <p className="font-medium">{session.examName}</p>
                      <p className="text-sm text-muted-foreground">Code: {session.examCode}</p>
                    </div>
                    <div className="flex gap-2">
                      <Badge variant={getStatusVariant(session.status)}>
                        <span className={`w-2 h-2 rounded-full mr-2 ${
                          session.status === 'active' ? 'bg-green-500' : 
                          session.status === 'waiting' ? 'bg-yellow-500' : 'bg-blue-500'
                        }`}></span>
                        {session.status.charAt(0).toUpperCase() + session.status.slice(1)}
                      </Badge>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-6">
                  <div className="text-sm text-right space-y-1">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>Duration: {formatDuration(session.startTime)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <AlertTriangle className={`h-3 w-3 ${session.violations > 0 ? 'text-red-500' : 'text-green-500'}`} />
                      <span>{session.violations} violations</span>
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => handleViewDetails(session)}>
                      <Eye className="h-4 w-4 mr-1" />
                      View Details
                    </Button>
                    {session.status === 'active' && (
                      <Button size="sm" className="bg-primary" onClick={() => handleMonitorLive(session)}>
                        Monitor Live
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {studentSessions.filter(s => s.status === 'active').length}
            </div>
            <p className="text-xs text-muted-foreground">Currently taking exams</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Waiting</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {studentSessions.filter(s => s.status === 'waiting').length}
            </div>
            <p className="text-xs text-muted-foreground">Preparing to start</p>
          </CardContent>
        </Card>
      </div>
      {/* Modals */}
      <LiveMonitoringModal 
        open={showLive} 
        onOpenChange={setShowLive}
        studentId={selected?.studentId || ''}
        sessionId={selected?.sessionId}
        studentName={selected?.studentName}
      />
      <StudentDetailsModal 
        open={showDetails}
        onOpenChange={setShowDetails}
        studentId={selected?.studentId || ''}
        sessionId={selected?.sessionId || null}
        studentName={selected?.studentName}
      />
    </div>
  );
}