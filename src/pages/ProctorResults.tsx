import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { API_BASE_URL } from "@/services/databaseService";

type ResultStatus = 'Passed' | 'Failed' | 'Under Review';

type StudentResult = {
  id: string;
  sessionId?: string; // session id to fetch answers
  studentName: string;
  examName: string;
  scorePct: number;
  status: ResultStatus;
  submittedAt: string; // ISO
};

function getStatusBadge(status: ResultStatus) {
  switch (status) {
    case 'Passed':
      return 'bg-green-100 text-green-800';
    case 'Failed':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-yellow-100 text-yellow-800';
  }
}

export default function ProctorResults() {
  const [results, setResults] = useState<StudentResult[]>([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [selectedRow, setSelectedRow] = useState<StudentResult | null>(null);
  const [answers, setAnswers] = useState<Array<{ id: number; question_id: number; question_title?: string; question_body?: string; answer: string; is_flagged: boolean }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [triedBackfill, setTriedBackfill] = useState(false);

  // Lazy-load jsPDF from CDN once
  const ensureJsPDF = async () => {
    const w = window as any;
    if (w.jspdf || w.jsPDF || (w.jspdfUMD && w.jspdfUMD.jsPDF)) return w.jspdfUMD?.jsPDF || w.jsPDF || w.jspdf?.jsPDF;
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load jsPDF'));
      document.head.appendChild(s);
    });
    const w2 = window as any;
    return w2.jspdfUMD?.jsPDF || w2.jsPDF || w2.jspdf?.jsPDF;
  };

  const downloadReport = async (row: StudentResult) => {
    try {
      const jsPDF = await ensureJsPDF();
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 40;
      let y = margin;

      // Fetch details
      const sessionId = row.sessionId || row.id;
      const [answersRes, violRes] = await Promise.all([
        fetch(`${API_BASE_URL}/answers/session/${sessionId}`),
        fetch(`${API_BASE_URL}/violations/session/${sessionId}`)
      ]);
      const answers = answersRes.ok ? await answersRes.json() : [];
      const violations = violRes.ok ? await violRes.json() : [];

      // Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text('Student Exam Report', margin, y); y += 18;
      doc.setLineWidth(1);
      doc.setDrawColor(36, 99, 235);
      doc.line(margin, y, 555, y); y += 18;

      // Student Information
      doc.setFontSize(12); doc.setFont('helvetica', 'bold');
      doc.text('Student Information', margin, y); y += 14;
      doc.setFont('helvetica', 'normal');
      doc.text(`Name: ${row.studentName || 'Unknown'}`, margin, y);
      doc.text(`Status: ${row.status}`, 320, y); y += 14;
      doc.text(`Student ID: ${'n/a'}`, margin, y);
      doc.text(`Email: ${'unknown@email.com'}`, 320, y); y += 18;
      doc.setDrawColor(36, 99, 235); doc.line(margin, y, 555, y); y += 18;

      // Exam Details
      doc.setFont('helvetica', 'bold'); doc.text('Exam Details', margin, y); y += 14;
      doc.setFont('helvetica', 'normal');
      doc.text(`Exam: ${row.examName}`, margin, y);
      doc.text(`Date: ${new Date(row.submittedAt).toLocaleString()}`, 320, y); y += 14;
      doc.text(`Code: ${'N/A'}`, margin, y);
      doc.text(`Duration: ${'N/A'}`, 320, y); y += 18;
      doc.setDrawColor(36, 99, 235); doc.line(margin, y, 555, y); y += 18;

      // Performance Summary
      doc.setFont('helvetica', 'bold'); doc.text('Performance Summary', margin, y); y += 14;
      doc.setFont('helvetica', 'normal');
      doc.text(`Score: ${row.scorePct}%`, margin, y);
      const totalQs = answers.length || 0;
      const correct = 0; // backend may not return correctness; keeping 0/total placeholder
      doc.text(`Questions Answered: ${totalQs}`, 320, y); y += 18;
      doc.setDrawColor(36, 99, 235); doc.line(margin, y, 555, y); y += 18;

      // Violations
      doc.setFont('helvetica', 'bold'); doc.text(`Violations (${violations.length})`, margin, y); y += 14;
      doc.setFont('helvetica', 'normal');
      if (violations.length === 0) {
        doc.text('No violations recorded', margin, y); y += 14;
      } else {
        const headerY = y;
        doc.text('#', margin, headerY);
        doc.text('Type', margin + 20, headerY);
        doc.text('Severity', margin + 140, headerY);
        doc.text('Message', margin + 220, headerY);
        doc.text('Time', margin + 430, headerY);
        y += 12;
        violations.slice(0, 10).forEach((v: any, idx: number) => {
          const t = new Date(v.timestamp || v.created_at || Date.now()).toLocaleTimeString();
          doc.text(String(idx + 1), margin, y);
          doc.text(String(v.type || '—'), margin + 20, y);
          doc.text(String(v.severity || '—').toUpperCase(), margin + 140, y);
          doc.text(String(v.message || '—').slice(0, 34), margin + 220, y);
          doc.text(t, margin + 430, y);
          y += 12;
        });
      }
      y += 6; doc.setDrawColor(36, 99, 235); doc.line(margin, y, 555, y); y += 18;

      // Answer Summary
      doc.setFont('helvetica', 'bold'); doc.text('Answer Summary', margin, y); y += 14;
      doc.setFont('helvetica', 'normal');
      if (answers.length === 0) {
        doc.text('No answers found for this session.', margin, y); y += 14;
      } else {
        answers.slice(0, 12).forEach((a: any, idx: number) => {
          const qTitle = a.question_title || `Question #${a.question_id}`;
          doc.text(`${idx + 1}. ${qTitle}`, margin, y); y += 12;
          doc.text(`Answer: ${a.answer || '—'}`, margin + 14, y); y += 12;
        });
      }

      // Footer
      y = Math.max(y + 20, 760);
      doc.setFontSize(9);
      doc.text(`Generated on ${new Date().toLocaleString()}`, margin, y);
      doc.text('Smart Proctor Guardian - Exam Monitoring System', margin, y + 14);

      doc.save(`${row.studentName || 'student'}_${row.examName || 'exam'}_report.pdf`);
    } catch (e) {
      console.error('PDF generation failed', e);
      alert('Failed to generate PDF');
    }
  };

  // Load from localStorage (same source used in dashboard auto-refresh)
  useEffect(() => {
    try {
      const stored = localStorage.getItem('proctor_results');
      setResults(stored ? JSON.parse(stored) : []);
    } catch {
      setResults([]);
    }
  }, []);

  // Fetch answers when dialog opens with a session id
  useEffect(() => {
    const fetchAnswers = async (sessionId: string) => {
      try {
        setLoading(true);
        setError(null);
        const r = await fetch(`${API_BASE_URL}/answers/session/${sessionId}`, { cache: 'no-store' });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = await r.json();
        if (Array.isArray(data) && data.length > 0) {
          setAnswers(data);
          setTriedBackfill(true);
        } else {
          setAnswers([]);
          // Attempt backfill once if we don't have answers and row lacks sessionId
          if (!triedBackfill && selectedRow) {
            try {
              const res = await fetch(`${API_BASE_URL}/sessions`);
              if (res.ok) {
                const all = await res.json();
                const submittedTs = Date.parse(selectedRow.submittedAt);
                const candidates = (all || []).filter((s: any) => (s.student_name || s.studentName) === selectedRow.studentName);
                // pick the one with ended_at/start close to submittedAt
                let best: any = null;
                let bestDiff = Number.MAX_SAFE_INTEGER;
                for (const s of candidates) {
                  const t = Date.parse(s.ended_at || s.started_at || s.created_at || 0);
                  const diff = Math.abs((isNaN(t) ? submittedTs : t) - submittedTs);
                  if (diff < bestDiff) { best = s; bestDiff = diff; }
                }
                if (best?.id) {
                  const sid = String(best.id);
                  setSelectedSessionId(sid);
                  // persist into localStorage results
                  try {
                    const raw = localStorage.getItem('proctor_results');
                    const list = raw ? JSON.parse(raw) : [];
                    const updated = Array.isArray(list) ? list.map((r: any) => r.id === selectedRow.id ? { ...r, sessionId: sid } : r) : list;
                    localStorage.setItem('proctor_results', JSON.stringify(updated));
                    setResults(updated);
                  } catch {}
                  // refetch with new session id
                  const r2 = await fetch(`${API_BASE_URL}/answers/session/${sid}`, { cache: 'no-store' });
                  const d2 = r2.ok ? await r2.json() : [];
                  setAnswers(Array.isArray(d2) ? d2 : []);
                }
              }
            } catch {}
            setTriedBackfill(true);
          }
        }
      } catch (e: any) {
        setError(e?.message || 'Failed to load answers');
        setAnswers([]);
      } finally {
        setLoading(false);
      }
    };
    if (open && selectedSessionId) {
      fetchAnswers(selectedSessionId);
    }
  }, [open, selectedSessionId, triedBackfill, selectedRow]);

  // Basic search filter
  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    if (!qq) return results;
    return results.filter(r =>
      r.studentName.toLowerCase().includes(qq) ||
      r.examName.toLowerCase().includes(qq) ||
      String(r.scorePct).includes(qq) ||
      r.status.toLowerCase().includes(qq)
    );
  }, [results, q]);

  const handleDelete = (id: string) => {
    setResults(prev => {
      const next = prev.filter(r => r.id !== id);
      try { localStorage.setItem('proctor_results', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="glass rounded-2xl border shadow-md top-accent">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <h1 className="text-xl md:text-2xl font-semibold tracking-tight">Student Results</h1>
            <p className="text-sm text-muted-foreground">Submitted exam results and scores</p>
          </div>
          <div className="flex items-center gap-2">
            <Input aria-label="Search results" placeholder="Search name, exam, status..." className="h-9 w-56" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Results</CardTitle>
          <CardDescription>Manage student submissions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="w-full overflow-x-auto">
            <div className="min-w-[720px]">
              <div className="grid grid-cols-12 px-3 py-2 text-xs text-muted-foreground border-b">
                <div className="col-span-3">Student Name</div>
                <div className="col-span-3">Exam Name</div>
                <div className="col-span-2">Score</div>
                <div className="col-span-2">Status</div>
                <div className="col-span-2">Submitted / Report</div>
              </div>
              <div className="divide-y">
                {filtered.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    <p className="text-sm">No results to display.</p>
                  </div>
                ) : (
                  filtered.map(r => (
                    <div key={r.id} className="grid grid-cols-12 items-center px-3 py-3 hover:bg-muted/40">
                      <div className="col-span-3 font-medium">{r.studentName}</div>
                      <div className="col-span-3 truncate">{r.examName}</div>
                      <div className="col-span-2"><span className="font-semibold">{r.scorePct}%</span></div>
                      <div className="col-span-2">
                        <Badge className={`${getStatusBadge(r.status)} border-0`}>{r.status}</Badge>
                      </div>
                      <div className="col-span-2 text-sm text-muted-foreground flex items-center gap-2">
                        <span>{new Date(r.submittedAt).toLocaleString()}</span>
                        <Button size="sm" variant="outline" onClick={() => downloadReport(r)} aria-label={`Download PDF for ${r.studentName}`}>
                          PDF
                        </Button>
                      </div>
                      <div className="col-span-12 mt-2 md:col-span-0 md:mt-0 flex md:block justify-start gap-2">
                        <Dialog open={open && selectedSessionId === (r.sessionId || r.id)} onOpenChange={setOpen}>
                          <DialogTrigger asChild>
                            <Button
                              size="sm"
                              variant="secondary"
                              aria-label={`View details for ${r.studentName}`}
                              onClick={() => { setSelectedRow(r); setSelectedSessionId(r.sessionId || r.id); setTriedBackfill(false); setOpen(true); }}
                            >
                              View Details
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
                            <DialogHeader>
                              <DialogTitle>Answers</DialogTitle>
                            </DialogHeader>
                            {!selectedSessionId ? (
                              <div className="text-sm text-muted-foreground">No session selected.</div>
                            ) : loading ? (
                              <div className="text-sm text-muted-foreground">Loading answers…</div>
                            ) : error ? (
                              <div className="text-sm text-red-600">{error}</div>
                            ) : answers.length === 0 ? (
                              <div className="text-sm text-muted-foreground">No answers found for this session.</div>
                            ) : (
                              <div className="space-y-4">
                                {answers.map((a, idx) => (
                                  <div key={a.id} className="rounded-md border p-3">
                                    <div className="text-xs text-muted-foreground mb-1">Question {idx + 1}</div>
                                    <div className="font-medium mb-1">{a.question_title || `Question #${a.question_id}`}</div>
                                    {a.question_body && (
                                      <div className="text-sm text-muted-foreground mb-2 whitespace-pre-wrap">{a.question_body}</div>
                                    )}
                                    <div className="mt-2">
                                      <div className="text-xs text-muted-foreground">Answer</div>
                                      <div className="whitespace-pre-wrap text-sm bg-muted/40 rounded px-2 py-1">{a.answer || "—"}</div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>
                        <Button size="sm" variant="ghost" onClick={() => handleDelete(r.id)} className="text-red-600 hover:text-red-700 hover:bg-red-50" aria-label={`Delete result for ${r.studentName}`}>
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Per-row dialogs rendered inline above */}
    </div>
  );
}
