import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Users, 
  AlertTriangle, 
  Eye, 
  Clock, 
  TrendingUp, 
  Activity,
  Shield,
  Camera,
  Brain,
  Monitor,
  Play,
  Pause,
  FileText,
  Plus,
  Edit,
  Trash2,
  Copy,
  Search,
  Download,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Terminal,
  Server,
  Database,
  Cpu,
  MessageSquare,
  Power,
  Megaphone,
  RefreshCw,
  Settings2,
  Video
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { examService, API_BASE_URL, questionService } from "@/services/databaseService";
import ProctorVideoReceiver from "@/components/LiveStreaming/ProctorVideoReceiver";
import QuickGlance from "@/components/ui/QuickGlance";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

interface Student {
  id: string;
  name: string;
  examCode: string;
  status: "active" | "flagged" | "completed" | "disconnected";
  violationCount: number;
  focusScore: number;
  timeElapsed: number;
  totalTime: number;
  lastActivity: string;
  riskLevel: "low" | "medium" | "high";
}

interface ViolationAlert {
  id: string;
  studentId: string;
  studentName: string;
  type: string;
  message: string;
  timestamp: string;
  severity: "low" | "medium" | "high";
  status: "new" | "acknowledged" | "investigating" | "resolved";
}

interface Question {
  id: string;
  title: string;
  type: "multiple-choice" | "essay" | "short-answer";
  subject: string;
  examId: string;
  options?: string[];
  correctAnswer?: string;
  points: number;
  expectedAnswer?: string;
  questionText: string;
  neonId?: number; // Postgres id (optional)
}

interface Exam {
  id: string;
  title: string;
  subject: string;
  description: string;
  duration: number;
  code?: string;
  isActive: boolean;
  createdAt: string;
  questionCount: number;
}

const ProctorDashboard = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [exams, setExams] = useState<Exam[]>([]);

  // Load exams from Neon (Postgres) instead of localStorage/demo seed
  useEffect(() => {
    const load = async () => {
      try {
        const rows = await examService.getAllExams();
        // Map backend shape to UI shape with safe fallbacks
        const mapped: Exam[] = rows.map((r: any) => ({
          id: String(r.id),
          title: r.title,
          subject: r.subject ?? "",
          description: r.description ?? "",
          duration: Number(r.duration ?? 0),
          code: r.code ?? undefined,
          isActive: Boolean(r.is_active ?? false),
          createdAt: r.created_at ?? new Date().toISOString(),
          questionCount: 0, // will be computed elsewhere if needed
        }));
        setExams(mapped);
      } catch (e) {
        console.error("Failed to load exams from API", e);
      }
    };

  // Helper: upsert sessions from a captures array and persist
  const upsertSessionsFromCaptures = (caps: any[]) => {
    try {
      const current: ProctorSession[] = (() => {
        try { return JSON.parse(localStorage.getItem('proctor_sessions') || '[]'); } catch { return []; }
      })();
      const byStudent = new Map<string, ProctorSession>();
      for (const s of current) byStudent.set(s.studentId, s);
      for (const c of (Array.isArray(caps) ? caps : [])) {
        if (!c?.studentId) continue;
        if (!byStudent.has(c.studentId)) {
          byStudent.set(c.studentId, {
            id: c.sessionId || `pending_${c.studentId}`,
            sessionId: c.sessionId || null,
            studentId: c.studentId,
            studentName: c.studentName || c.studentId,
            examCode: c.examCode || '',
            status: 'pending_approval',
            startedAt: c.timestamp,
          } as ProctorSession);
        }
      }
      const merged = Array.from(byStudent.values());
      setSessions(merged);
      try {
        localStorage.setItem('proctor_sessions', JSON.stringify(merged));
        window.dispatchEvent(new StorageEvent('storage', { key: 'proctor_sessions', newValue: JSON.stringify(merged) }));
      } catch {}
    } catch {}
  };
    load();
  }, []);

  // No localStorage persistence; source of truth is Neon via API

  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [showCreateExamDialog, setShowCreateExamDialog] = useState(false);
  const [newExam, setNewExam] = useState({
    title: "",
    subject: "",
    description: "",
    duration: 120,
  });

  // Helper to refetch exams from backend
  const refetchExams = async () => {
    try {
      const rows = await examService.getAllExams();
      const mapped: Exam[] = rows.map((r: any) => ({
        id: String(r.id),
        title: r.title,
        subject: r.subject ?? "",
        description: r.description ?? "",
        duration: Number(r.duration ?? 0),
        code: r.code ?? undefined,
        isActive: Boolean(r.is_active ?? false),
        createdAt: r.created_at ?? new Date().toISOString(),
        questionCount: 0,
      }));
      setExams(mapped);
    } catch (e) {
      console.error('Failed to refetch exams', e);
    }
  };

  // Toggle Active/Inactive for an exam
  const handleToggleExamActive = async (examId: string, nextActive: boolean) => {
    try {
      const url = `${API_BASE_URL}/exams/${examId}/active`;
      await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: nextActive })
      });
      // optimistic
      setExams(prev => prev.map(e => e.id === examId ? { ...e, isActive: nextActive } : e));
      await refetchExams();
      toast({ title: nextActive ? 'Exam Activated' : 'Exam Deactivated', description: nextActive ? 'Students can use this exam code.' : 'Exam code is now disabled.' });
    } catch (e: any) {
      toast({ title: 'Failed to update exam', description: e?.message || 'Please try again.', variant: 'destructive' });
    }
  };

  const [students, setStudents] = useState<Student[]>([]);

  // Load violations from localStorage when available to replace demo data
  useEffect(() => {
    try {
      const raw = localStorage.getItem('proctor_violations');
      if (raw) {
        const parsed = JSON.parse(raw) as any[];
        const mapped: ViolationAlert[] = parsed.map((v) => ({
          id: v.id || `${v.studentId}-${v.timestamp}`,
          studentId: v.studentId,
          studentName: v.studentName || v.studentId,
          type: v.type,
          message: v.message,
          timestamp: typeof v.timestamp === 'number' ? new Date(v.timestamp).toISOString() : v.timestamp,
          severity: v.severity || 'medium',
          status: v.status || 'new'
        }));
        setViolations(mapped);
      }
    } catch {}
  }, []);

  const [violations, setViolations] = useState<ViolationAlert[]>([]);

  const [questions, setQuestions] = useState<Question[]>(() => {
    try {
      const stored = localStorage.getItem('questions');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Helper to recompute question counts per exam from localStorage/questions state
  const recomputeQuestionCounts = (qs?: Question[]) => {
    try {
      const source: Question[] = qs ?? (JSON.parse(localStorage.getItem('questions') || '[]'));
      const counts: Record<string, number> = {};
      if (Array.isArray(source)) {
        for (const q of source) {
          const eid = String(q.examId || '');
          if (!eid) continue;
          counts[eid] = (counts[eid] || 0) + 1;
        }
      }
      setExams(prev => prev.map(e => ({ ...e, questionCount: counts[String(e.id)] || 0 })));
    } catch {}
  };

  // Recompute when questions state changes or exams list loads
  useEffect(() => {
    if (exams.length > 0) {
      recomputeQuestionCounts(questions);
    }
  }, [questions, exams.length]);

  // Hydrate questions from Neon on load so data survives across logout/login
  useEffect(() => {
    const hydrate = async () => {
      try {
        if (!exams || exams.length === 0) return;
        const all: Question[] = [];
        for (const ex of exams) {
          try {
            const rows = await questionService.getQuestionsByExamId(Number(ex.id));
            if (Array.isArray(rows)) {
              for (const r of rows) {
                all.push({
                  id: String(r.id ?? `Q_${ex.id}_${(r.order_index ?? 0)}`),
                  title: r.question_text || r.title || 'Question',
                  type: 'multiple-choice',
                  subject: ex.subject ?? '',
                  examId: String(ex.id),
                  options: Array.isArray(r.options) ? r.options : (typeof r.options === 'string' ? JSON.parse(r.options || '[]') : []),
                  correctAnswer: r.correct_answer ?? undefined,
                  points: 1,
                  expectedAnswer: undefined,
                  questionText: r.question_text || r.title || '',
                  neonId: r.id,
                } as any);
              }
            }
          } catch {}
        }
        if (all.length > 0) {
          setQuestions(all);
          try {
            localStorage.setItem('questions', JSON.stringify(all));
            window.dispatchEvent(new StorageEvent('storage', { key: 'questions', newValue: JSON.stringify(all) }));
          } catch {}
        }
      } catch (e) {
        console.error('Failed to hydrate questions from Neon', e);
      }
    };
    hydrate();
  }, [exams.length]);

  // Live snapshot feed (from StudentExam via localStorage key 'proctor_captures')
  type CaptureItem = { id: string; timestamp: string; dataUrl: string; studentId: string; studentName: string; examCode: string; sessionId?: string | null };
  const [captures, setCaptures] = useState<CaptureItem[]>(() => {
    try { return JSON.parse(localStorage.getItem('proctor_captures') || '[]'); } catch { return []; }
  });

  // Proctor sessions (source of truth for active students)
  type ProctorSession = {
    id: string;
    sessionId: string | null;
    studentId: string;
    studentName: string;
    examCode: string;
    status: 'active' | 'completed' | 'terminated' | 'disconnected' | string;
    startedAt?: string;
    endedAt?: string;
  };
  const [sessions, setSessions] = useState<ProctorSession[]>(() => {
    try { return JSON.parse(localStorage.getItem('proctor_sessions') || '[]'); } catch { return []; }
  });

  // Manual refresh helper (also used by the header refresh button)
  const refreshSessionsNow = () => {
    try {
      const sessRaw = localStorage.getItem('proctor_sessions') || '[]';
      const capRaw = localStorage.getItem('proctor_captures') || '[]';
      const sess: ProctorSession[] = JSON.parse(sessRaw) || [];
      const caps: any[] = JSON.parse(capRaw) || [];

      const byStudent = new Map<string, ProctorSession>();
      for (const s of sess) byStudent.set(s.studentId, s);
      for (const c of caps) {
        if (!c?.studentId) continue;
        if (!byStudent.has(c.studentId)) {
          byStudent.set(c.studentId, {
            id: c.sessionId || `pending_${c.studentId}`,
            sessionId: c.sessionId || null,
            studentId: c.studentId,
            studentName: c.studentName || c.studentId,
            examCode: c.examCode || '',
            status: 'pending_approval',
            startedAt: c.timestamp,
          } as ProctorSession);
        }
      }
      const merged = Array.from(byStudent.values());
      setSessions(merged);
      try {
        localStorage.setItem('proctor_sessions', JSON.stringify(merged));
        window.dispatchEvent(new StorageEvent('storage', { key: 'proctor_sessions', newValue: JSON.stringify(merged) }));
      } catch {}
      setCaptures(Array.isArray(caps) ? caps : []);
    } catch {}
  };

  // Ensure we show data immediately on open (no waiting for events/polls)
  useEffect(() => {
    const refreshFromStorage = () => {
      try {
        const sessRaw = localStorage.getItem('proctor_sessions') || '[]';
        const capRaw = localStorage.getItem('proctor_captures') || '[]';
        const sess: ProctorSession[] = JSON.parse(sessRaw) || [];
        const caps: any[] = JSON.parse(capRaw) || [];

        // Upsert sessions from captures if missing (pending approval)
        const byStudent = new Map<string, ProctorSession>();
        for (const s of sess) byStudent.set(s.studentId, s);
        for (const c of caps) {
          if (!c?.studentId) continue;
          if (!byStudent.has(c.studentId)) {
            byStudent.set(c.studentId, {
              id: c.sessionId || `pending_${c.studentId}`,
              sessionId: c.sessionId || null,
              studentId: c.studentId,
              studentName: c.studentName || c.studentId,
              examCode: c.examCode || '',
              status: 'pending_approval',
              startedAt: c.timestamp,
            } as ProctorSession);
          }
        }

        const merged = Array.from(byStudent.values());
        setSessions(merged);
        try {
          localStorage.setItem('proctor_sessions', JSON.stringify(merged));
          window.dispatchEvent(new StorageEvent('storage', { key: 'proctor_sessions', newValue: JSON.stringify(merged) }));
        } catch {}

        // Also reflect captures immediately
        setCaptures(Array.isArray(caps) ? caps : []);
      } catch {}
    };
    // Run shortly after mount so localStorage is hot
    const id = setTimeout(refreshFromStorage, 300);
    return () => clearTimeout(id);
  }, []);

  // Keep in sync with storage events (even same-tab updates since we dispatch manually)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.key) return;
      if (e.key === 'proctor_captures') {
        try {
          const next = JSON.parse((e.newValue as string) || localStorage.getItem('proctor_captures') || '[]');
          setCaptures(next);
          // Immediately upsert sessions so sidebar updates without manual refresh
          upsertSessionsFromCaptures(next);
        } catch {}
      }
      if (e.key === 'questions') {
        // Update local state if needed and recompute counts
        try {
          const next = JSON.parse((e.newValue as string) || localStorage.getItem('questions') || '[]');
          if (Array.isArray(next)) setQuestions(next);
          recomputeQuestionCounts(next);
        } catch {}
      }
      if (e.key === 'proctor_violations') {
        try {
          const raw = (e.newValue as string) || localStorage.getItem('proctor_violations') || '[]';
          const parsed = JSON.parse(raw) as any[];
          const mapped: ViolationAlert[] = parsed.map((v) => ({
            id: v.id || `${v.studentId}-${v.timestamp}`,
            studentId: v.studentId,
            studentName: v.studentName || v.studentId,
            type: v.type,
            message: v.message,
            timestamp: typeof v.timestamp === 'number' ? new Date(v.timestamp).toISOString() : v.timestamp,
            severity: v.severity || 'medium',
            status: v.status || 'new'
          }));
          setViolations(mapped);
        } catch {}
      }
      if (e.key === 'proctor_sessions') {
        try {
          const next = JSON.parse((e.newValue as string) || localStorage.getItem('proctor_sessions') || '[]');
          setSessions(Array.isArray(next) ? next : []);
        } catch {}
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Auto-refresh pulls (in case same-tab writes without storage event or external updates)
  const [lastPullAt, setLastPullAt] = useState<number>(Date.now());
  const [newSinceLastView, setNewSinceLastView] = useState<number>(0);
  useEffect(() => {
    const id = setInterval(() => {
      try {
        const next = JSON.parse(localStorage.getItem('proctor_captures') || '[]');
        if (Array.isArray(next)) {
          // count new items since last pull
          const countNew = next.filter((c: any) => new Date(c.timestamp).getTime() > lastPullAt).length;
          if (countNew > 0) setNewSinceLastView((prev) => prev + countNew);
          setCaptures(next);
          setLastPullAt(Date.now());
          // Keep sessions in sync during polling too
          upsertSessionsFromCaptures(next);
        }
      } catch {}
    }, 2000);
    return () => clearInterval(id);
  }, [lastPullAt]);

  const [showAddQuestionDialog, setShowAddQuestionDialog] = useState(false);
  const [newQuestion, setNewQuestion] = useState<Partial<Question>>({
    title: "",
    type: "multiple-choice",
    subject: "",
    examId: "",
    points: 1,
    options: ["", ""],
    correctAnswer: "",
    expectedAnswer: "",
    questionText: ""
  });

  // Initialize sensible defaults when opening the Add Question dialog
  useEffect(() => {
    if (showAddQuestionDialog) {
      setNewQuestion({
        title: "",
        type: "multiple-choice",
        subject: selectedExam?.subject || "",
        examId: selectedExam?.id || "",
        points: 1,
        options: ["", ""],
        correctAnswer: "",
        expectedAnswer: "",
        questionText: "",
      });
    }
  }, [showAddQuestionDialog, selectedExam]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "text-green-600";
      case "flagged": return "text-red-600";
      case "completed": return "text-blue-600";
      case "disconnected": return "text-gray-600";
      default: return "text-gray-600";
    }
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case "low": return "bg-green-100 text-green-800";
      case "medium": return "bg-yellow-100 text-yellow-800";
      case "high": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "low": return "bg-blue-100 text-blue-800";
      case "medium": return "bg-yellow-100 text-yellow-800";
      case "high": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusBadge = (status: ViolationAlert["status"]) => {
    switch (status) {
      case 'new': return 'bg-purple-100 text-purple-800';
      case 'acknowledged': return 'bg-blue-100 text-blue-800';
      case 'investigating': return 'bg-orange-100 text-orange-800';
      case 'resolved': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const relativeTime = (iso: string) => {
    const now = Date.now();
    const t = new Date(iso).getTime();
    const s = Math.max(0, Math.round((now - t) / 1000));
    if (s < 60) return `${s}s ago`;
    const m = Math.round(s / 60);
    if (m < 60) return `${m}m ago`;
    const h = Math.round(m / 60);
    return `${h}h ago`;
  };

  const handleCreateExam = async () => {
    if (!newExam.title || !newExam.subject) return;
    try {
      await examService.createExam({
        title: newExam.title,
        code: newExam.subject.toUpperCase(), // temporary; code can be generated later
        subject: newExam.subject.toUpperCase(),
        duration: newExam.duration,
        description: newExam.description,
        is_active: true,
        created_by: "proctor",
      } as any);
      setNewExam({ title: "", subject: "", description: "", duration: 120 });
      setShowCreateExamDialog(false);
      // refetch list to reflect DB
      const rows = await examService.getAllExams();
      const mapped: Exam[] = rows.map((r: any) => ({
        id: String(r.id),
        title: r.title,
        subject: r.subject ?? "",
        description: r.description ?? "",
        duration: Number(r.duration ?? 0),
        code: r.code ?? undefined,
        isActive: Boolean(r.is_active ?? false),
        createdAt: r.created_at ?? new Date().toISOString(),
        questionCount: 0,
      }));
      setExams(mapped);
    } catch (e: any) {
      toast({ title: "Create failed", description: e?.message || "Could not create exam", variant: "destructive" });
    }
  };
  const handleAddQuestion = async () => {
    if (!selectedExam) {
      toast({
        title: "No Exam Selected",
        description: "Please select an exam first to add questions.",
        variant: "destructive",
      });
      return;
    }

    if (newQuestion.title && newQuestion.questionText) {
      const localId = `Q${Date.now()}`;
      const baseQuestion: Question = {
        id: localId,
        title: newQuestion.title,
        type: newQuestion.type as "multiple-choice" | "essay" | "short-answer",
        subject: selectedExam.subject,
        examId: selectedExam.id,
        points: newQuestion.points || 1,
        questionText: newQuestion.questionText,
        options: newQuestion.type === "multiple-choice" ? newQuestion.options?.filter(opt => opt.trim() !== '') : undefined,
        correctAnswer: newQuestion.type === "multiple-choice" ? newQuestion.correctAnswer : undefined,
        expectedAnswer: newQuestion.type === "essay" ? newQuestion.expectedAnswer : undefined,
      };

      // Persist to Neon first to get db id
      let neonId: number | undefined = undefined;
      try {
        const created = await questionService.createQuestion({
          exam_id: Number(selectedExam.id),
          question_text: baseQuestion.questionText,
          options: baseQuestion.options || [],
          correct_answer: baseQuestion.correctAnswer,
          order_index: 0,
        });
        neonId = created?.id;
      } catch (e) {
        console.error('Failed to persist question to Neon (will keep local only):', e);
      }

      const question: Question = { ...baseQuestion, neonId };

      setQuestions(prev => {
        const updated = [...prev, question];
        try {
          localStorage.setItem('questions', JSON.stringify(updated));
          window.dispatchEvent(new StorageEvent('storage', { key: 'questions', newValue: JSON.stringify(updated) }));
        } catch {}
        return updated;
      });
      
      // Update exam question count
      setExams(prev => prev.map(exam => 
        exam.id === selectedExam.id 
          ? { ...exam, questionCount: exam.questionCount + 1 }
          : exam
      ));
      
      setNewQuestion({
        title: "",
        type: "multiple-choice",
        subject: "",
        examId: "",
        points: 1,
        options: ["", "", "", ""],
        correctAnswer: "",
        expectedAnswer: "",
        questionText: ""
      });
      setShowAddQuestionDialog(false);

      toast({
        title: "Question Added",
        description: `Question added to ${selectedExam.title}`,
      });
    }
  };

  const handleGenerateExamCode = async (examId: string) => {
    const exam = exams.find(e => e.id === examId);
    if (!exam) return;
    const code = `${exam.subject}${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    try {
      await fetch(`${API_BASE_URL}/exams/${examId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: exam.title,
          code,
          subject: exam.subject,
          duration: exam.duration,
          description: exam.description,
          is_active: true,
        }),
      });
      const rows = await examService.getAllExams();
      const mapped: Exam[] = rows.map((r: any) => ({
        id: String(r.id),
        title: r.title,
        subject: r.subject ?? "",
        description: r.description ?? "",
        duration: Number(r.duration ?? 0),
        code: r.code ?? undefined,
        isActive: Boolean(r.is_active ?? false),
        createdAt: r.created_at ?? new Date().toISOString(),
        questionCount: 0,
      }));
      setExams(mapped);
      toast({ title: "Exam Code Generated", description: `Code for ${exam.title}: ${code}` });
    } catch (e: any) {
      toast({ title: "Update failed", description: e?.message || "Could not update exam", variant: "destructive" });
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    const question = questions.find(q => q.id === questionId);
    if (question) {
      // Attempt Neon delete if neonId exists
      if (typeof question.neonId === 'number') {
        try { await questionService.deleteQuestion(question.neonId); } catch (e) { console.error('Failed to delete from Neon:', e); }
      }

      setQuestions(prev => {
        const updated = prev.filter(q => q.id !== questionId);
        try {
          localStorage.setItem('questions', JSON.stringify(updated));
          window.dispatchEvent(new StorageEvent('storage', { key: 'questions', newValue: JSON.stringify(updated) }));
        } catch {}
        return updated;
      });
      
      // Update exam question count
      setExams(prev => prev.map(exam => 
        exam.id === question.examId 
          ? { ...exam, questionCount: Math.max(0, exam.questionCount - 1) }
          : exam
      ));
      
      toast({
        title: "Question Deleted",
        description: "Question has been removed from the exam.",
      });
    }
  };

  const handleDeleteExam = async (examId: string) => {
    if (!window.confirm("Delete this exam? This may remove related questions in the DB.")) return;
    try {
      await fetch(`${API_BASE_URL}/exams/${examId}`, {
        method: 'DELETE',
      });
      const rows = await examService.getAllExams();
      const mapped: Exam[] = rows.map((r: any) => ({
        id: String(r.id),
        title: r.title,
        subject: r.subject ?? "",
        description: r.description ?? "",
        duration: Number(r.duration ?? 0),
        code: r.code ?? undefined,
        isActive: Boolean(r.is_active ?? false),
        createdAt: r.created_at ?? new Date().toISOString(),
        questionCount: 0,
      }));
      setExams(mapped);
      toast({ title: "Exam Deleted", description: "Removed from Neon database.", variant: "destructive" });
    } catch (e: any) {
      toast({ title: "Delete failed", description: e?.message || "Could not delete exam", variant: "destructive" });
    }
  };

  const handleDeleteViolation = (violationId: string) => {
    setViolations(prev => {
      const updated = prev.filter(v => v.id !== violationId);
      try { localStorage.setItem('proctor_violations', JSON.stringify(updated)); } catch {}
      return updated;
    });

    toast({
      title: "Violation Deleted",
      description: "Violation record has been removed.",
    });
  };

  const handleDeleteSession = (sessionId: string) => {
    if (!window.confirm("Are you sure you want to delete this session?")) {
      return;
    }

    setSessions(prev => {
      const updated = prev.filter(s => s.id !== sessionId);
      try { localStorage.setItem('proctor_sessions', JSON.stringify(updated)); } catch {}
      return updated;
    });

    toast({
      title: "Session Deleted",
      description: "Session has been removed.",
      variant: "destructive"
    });
  };

  const handleDeleteCapture = (captureId: string) => {
    // Remove the capture and any deduped-equivalent variants (same signature used in deduping)
    const signatureOf = (c: any) => `${c.studentId || c.studentName || 'unknown'}|${(c.dataUrl || '').slice(0, 120)}`;
    const target = captures.find(c => c.id === captureId);
    setCaptures(prev => {
      const sigsToRemove = new Set<string>();
      if (target) sigsToRemove.add(signatureOf(target));
      const updated = prev.filter(c => {
        const sig = signatureOf(c);
        return !(c.id === captureId || sigsToRemove.has(sig));
      });
      try {
        localStorage.setItem('proctor_captures', JSON.stringify(updated));
        // Notify other tabs and any listeners in this tab
        window.dispatchEvent(new StorageEvent('storage', { key: 'proctor_captures', newValue: JSON.stringify(updated) }));
      } catch {}
      return updated;
    });

    toast({
      title: "Capture Deleted",
      description: "Snapshot and similar variants removed.",
    });
  };

  const handleDeleteSelectedCaptures = () => {
    if (selectedCaptureIds.size === 0) return;
    
    if (!window.confirm(`Delete ${selectedCaptureIds.size} selected snapshot(s)?`)) {
      return;
    }

    // Remove all selected and their deduped-equivalent variants
    const signatureOf = (c: any) => `${c.studentId || c.studentName || 'unknown'}|${(c.dataUrl || '').slice(0, 120)}`;
    setCaptures(prev => {
      // Build set of signatures for items being removed
      const sigsToRemove = new Set<string>();
      for (const c of prev) {
        if (selectedCaptureIds.has(c.id)) sigsToRemove.add(signatureOf(c));
      }
      const updated = prev.filter(c => {
        const sig = signatureOf(c);
        return !(selectedCaptureIds.has(c.id) || sigsToRemove.has(sig));
      });
      try {
        localStorage.setItem('proctor_captures', JSON.stringify(updated));
        window.dispatchEvent(new StorageEvent('storage', { key: 'proctor_captures', newValue: JSON.stringify(updated) }));
      } catch {}
      return updated;
    });

    setSelectedCaptureIds(new Set());

    toast({
      title: "Captures Deleted",
      description: `${selectedCaptureIds.size} snapshot(s) and similar variants removed.`,
      variant: "destructive"
    });
  };

  const handleDeleteSelectedViolations = () => {
    if (selectedViolationIds.size === 0) return;
    
    if (!window.confirm(`Delete ${selectedViolationIds.size} selected violation(s)?`)) {
      return;
    }

    setViolations(prev => {
      const updated = prev.filter(v => !selectedViolationIds.has(v.id));
      try { localStorage.setItem('proctor_violations', JSON.stringify(updated)); } catch {}
      return updated;
    });

    setSelectedViolationIds(new Set());

    toast({
      title: "Violations Deleted",
      description: `${selectedViolationIds.size} violation(s) removed.`,
      variant: "destructive"
    });
  };

  const handleDeleteResult = (resultId: string) => {
    setResults(prev => {
      const next = prev.filter(r => r.id !== resultId);
      try {
        localStorage.setItem('proctor_results', JSON.stringify(next));
      } catch {}
      return next;
    });

    toast({
      title: "Result Deleted",
      description: "Student result has been removed.",
    });
  };

  const handleDeleteStudent = (studentId: string) => {
    if (!window.confirm("Are you sure you want to remove this student from monitoring?")) {
      return;
    }

    // Remove from sessions
    setSessions(prev => {
      const updated = prev.filter(s => s.studentId !== studentId);
      try { localStorage.setItem('proctor_sessions', JSON.stringify(updated)); } catch {}
      return updated;
    });

    // Remove associated captures
    setCaptures(prev => {
      const updated = prev.filter(c => c.studentId !== studentId);
      try { localStorage.setItem('proctor_captures', JSON.stringify(updated)); } catch {}
      return updated;
    });

    // Remove associated violations
    setViolations(prev => {
      const updated = prev.filter(v => v.studentId !== studentId);
      try { localStorage.setItem('proctor_violations', JSON.stringify(updated)); } catch {}
      return updated;
    });

    toast({
      title: "Student Removed",
      description: "Student and all associated data have been removed.",
      variant: "destructive"
    });
  };

  const updateNewQuestionOption = (index: number, value: string) => {
    const newOptions = [...(newQuestion.options || ["", "", "", ""])];
    newOptions[index] = value;
    setNewQuestion(prev => ({ ...prev, options: newOptions }));
  };

  const selectedExamQuestions = selectedExam ? questions.filter(q => q.examId === selectedExam.id) : [];

  // Student Results (sample data)
  type ResultStatus = 'Passed' | 'Failed' | 'Under Review';
  type StudentResult = {
    id: string;
    studentName: string;
    examName: string;
    scorePct: number;
    status: ResultStatus;
    submittedAt: string; // ISO
  };
  const [results, setResults] = useState<StudentResult[]>(() => {
    try {
      const stored = localStorage.getItem('proctor_results');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Auto-refresh results every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      try {
        const stored = localStorage.getItem('proctor_results');
        if (stored) {
          const newResults = JSON.parse(stored);
          setResults(newResults);
        }
      } catch (error) {
        console.error('Failed to load results:', error);
      }
    }, 5000); // Check every 5 seconds

    return () => clearInterval(interval);
  }, []);

  const getResultStatusBadge = (status: ResultStatus) => {
    switch (status) {
      case 'Passed':
        return 'bg-green-100 text-green-800';
      case 'Failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  // Student monitoring state
  const [approvedStudents, setApprovedStudents] = useState<Set<string>>(() => {
    // Load approved students from localStorage on init
    const approved = new Set<string>();
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith('proctor_approval:') && localStorage.getItem(key) === 'approved') {
        const studentId = key.replace('proctor_approval:', '');
        approved.add(studentId);
      }
    }
    return approved;
  });
  const [viewingStudent, setViewingStudent] = useState<string | null>(null);
  const [cameraStudent, setCameraStudent] = useState<string | null>(null);

  const isApproved = (studentId: string) => approvedStudents.has(studentId);
  
  const setApproval = (studentId: string, approved: boolean) => {
    setApprovedStudents(prev => {
      const next = new Set(prev);
      if (approved) {
        next.add(studentId);
        // Update localStorage so student can detect approval
        localStorage.setItem(`proctor_approval:${studentId}`, 'approved');
        // Notify other tabs/windows
        window.dispatchEvent(new StorageEvent('storage', { 
          key: `proctor_approval:${studentId}`, 
          newValue: 'approved' 
        }));
        toast({
          title: "Student Approved",
          description: "Student can continue with the exam.",
        });
      } else {
        next.delete(studentId);
        // Remove from localStorage
        localStorage.removeItem(`proctor_approval:${studentId}`);
        // Notify other tabs/windows
        window.dispatchEvent(new StorageEvent('storage', { 
          key: `proctor_approval:${studentId}`, 
          newValue: null 
        }));
        toast({
          title: "Approval Revoked",
          description: "Student approval has been removed.",
          variant: "destructive"
        });
      }
      return next;
    });
  };

  const handleViewStudent = (studentId: string) => {
    // Try to open latest capture for this student in the modal viewer
    const idx = dedupedSortedCaptures.findIndex(c => c.studentId === studentId);
    if (idx >= 0) {
      openModalAt(idx);
      toast({ title: 'Latest Snapshot', description: 'Opened latest capture for this student.' });
      return;
    }
    // Fallback: toggle inline view state (if no captures available)
    setViewingStudent(studentId);
    toast({ title: 'No snapshots yet', description: 'Waiting for first snapshot. Inline view toggled.' });
  };

  const handleCameraStudent = (studentId: string) => {
    setCameraStudent(studentId);
    // Broadcast a call start to the student's browser (StudentPortal will listen and start streaming)
    try {
      const payload = { action: 'start', studentId, ts: Date.now() };
      localStorage.setItem('proctor_call', JSON.stringify(payload));
      window.dispatchEvent(new StorageEvent('storage', { key: 'proctor_call', newValue: JSON.stringify(payload) }));
    } catch {}
    toast({ title: 'Starting live camera', description: 'Request sent to student to start streaming.' });
  };

  const handleStopMonitoring = () => {
    if (!window.confirm("Stop all monitoring and return to dashboard?")) {
      return;
    }

    // Clear all viewing states
    setViewingStudent(null);
    setCameraStudent(null);
    
    // Clear all data
    setCaptures([]);
    setViolations([]);
    setSessions([]);
    
    // Clear localStorage
    localStorage.removeItem('proctor_captures');
    localStorage.removeItem('proctor_violations');
    localStorage.removeItem('proctor_sessions');

    toast({
      title: "Monitoring Stopped",
      description: "All monitoring has been stopped and data cleared.",
      variant: "destructive"
    });

    // Navigate to dashboard
    navigate("/proctor");
  };

  // ===== Teacher/Admin Debugging Panel State =====
  type LogLevel = 'info' | 'warn' | 'error';
  interface DebugLog {
    id: string;
    ts: string; // ISO
    level: LogLevel;
    source: string;
    message: string;
  }
  const [debugOpen, setDebugOpen] = useState<boolean>(false);
  const [debugMode, setDebugMode] = useState<boolean>(() => (localStorage.getItem('proctor_debug_mode') === 'true'));
  const [logs, setLogs] = useState<DebugLog[]>([]);
  const [logSearch, setLogSearch] = useState('');
  const [logLevelFilter, setLogLevelFilter] = useState<'all' | LogLevel>('all');

  useEffect(() => {
    localStorage.setItem('proctor_debug_mode', String(debugMode));
  }, [debugMode]);

  // Simulated log generator when debug mode is ON
  useEffect(() => {
    if (!debugMode) return;
    const sources = ['session', 'camera', 'microphone', 'ai', 'system'];
    const levels: LogLevel[] = ['info', 'warn', 'error'];
    const id = setInterval(() => {
      const level = levels[Math.floor(Math.random() * levels.length)];
      const src = sources[Math.floor(Math.random() * sources.length)];
      const msgBySource: Record<string, string[]> = {
        session: ['Student connected', 'Student disconnected', 'Heartbeat timeout', 'Session updated'],
        camera: ['Camera granted', 'Camera blocked', 'Frame dropped', 'Low light warning'],
        microphone: ['Mic granted', 'Mic blocked', 'Silence detected', 'Noise spike detected'],
        ai: ['Face detected', 'Multiple faces detected', 'Gaze off-screen', 'Model timeout'],
        system: ['Storage event received', 'LocalStorage write', 'Unhandled error', 'Warning: high memory']
      };
      const msg = msgBySource[src][Math.floor(Math.random() * msgBySource[src].length)];
      setLogs(prev => [{ id: crypto.randomUUID(), ts: new Date().toISOString(), level, source: src, message: msg }, ...prev].slice(0, 300));
    }, 2500);
    return () => clearInterval(id);
  }, [debugMode]);

  const filteredLogs = logs.filter(l => {
    const levelOk = logLevelFilter === 'all' ? true : l.level === logLevelFilter;
    const q = logSearch.trim().toLowerCase();
    const text = `${l.level} ${l.source} ${l.message}`.toLowerCase();
    return levelOk && (q === '' || text.includes(q));
  });

  const exportLogs = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `proctor-logs-${Date.now()}.json`;
    a.click(); URL.revokeObjectURL(url);
  };

  // Student Session Controls helpers
  const [selectedSessionIds, setSelectedSessionIds] = useState<Set<string>>(new Set());
  const toggleSessionSelect = (sid: string) => {
    setSelectedSessionIds(prev => {
      const n = new Set(prev);
      if (n.has(sid)) n.delete(sid); else n.add(sid);
      return n;
    });
  };
  const updateSessions = (mutate: (s: ProctorSession[]) => ProctorSession[]) => {
    const next = mutate(sessions);
    setSessions(next);
    localStorage.setItem('proctor_sessions', JSON.stringify(next));
    window.dispatchEvent(new StorageEvent('storage', { key: 'proctor_sessions', newValue: JSON.stringify(next) }));
  };

  const forceDisconnect = (ids: string[]) => {
    updateSessions(prev => prev.map(s => ids.includes(s.id) ? { ...s, status: 'terminated', endedAt: new Date().toISOString() } : s));
    toast({ title: 'Force disconnect issued', description: `${ids.length} student(s) disconnected.` });
  };
  const sendMessageToStudents = (ids: string[]) => {
    const payload = { ids, message: 'Please check your camera position.', ts: Date.now() };
    localStorage.setItem('broadcast_to_students', JSON.stringify(payload));
    window.dispatchEvent(new StorageEvent('storage', { key: 'broadcast_to_students', newValue: JSON.stringify(payload) }));
    toast({ title: 'Message sent', description: `Sent to ${ids.length} student(s).` });
  };
  const overrideViolationFlags = (ids: string[]) => {
    const existing = JSON.parse(localStorage.getItem('proctor_violations') || '[]');
    const filtered = existing.filter((v: any) => !ids.includes(v.studentId));
    localStorage.setItem('proctor_violations', JSON.stringify(filtered));
    window.dispatchEvent(new StorageEvent('storage', { key: 'proctor_violations', newValue: JSON.stringify(filtered) }));
    toast({ title: 'Violation flags cleared', description: `Cleared for ${ids.length} student(s).` });
  };
  const extendExamTime = (ids: string[], minutes: number) => {
    const key = 'session_time_extensions';
    const map = JSON.parse(localStorage.getItem(key) || '{}');
    ids.forEach(id => { map[id] = (map[id] || 0) + minutes; });
    localStorage.setItem(key, JSON.stringify(map));
    toast({ title: 'Time extended', description: `${minutes} min added for ${ids.length} student(s).` });
  };

  // Live camera preview for a session
  const [previewSessionId, setPreviewSessionId] = useState<string | null>(null);
  const latestCaptureForSession = (sid: string | null) => sid ? captures.find(c => c.sessionId === sid) : undefined;

  // System Health Monitoring (mock)
  const [systemHealth, setSystemHealth] = useState({
    cpu: 22,
    memory: 48,
    network: 12,
    dbStatus: 'connected' as 'connected' | 'degraded' | 'down',
    aiLatencyMs: 180,
    wsConnections: 3
  });
  useEffect(() => {
    const id = setInterval(() => {
      setSystemHealth(h => ({
        cpu: Math.min(99, Math.max(1, Math.round(h.cpu + (Math.random() * 10 - 5)))),
        memory: Math.min(99, Math.max(1, Math.round(h.memory + (Math.random() * 6 - 3)))),
        network: Math.min(200, Math.max(1, Math.round(h.network + (Math.random() * 20 - 10)))),
        dbStatus: (['connected','connected','degraded','connected','connected','down'] as const)[Math.floor(Math.random()*6)],
        aiLatencyMs: Math.min(1500, Math.max(50, Math.round(h.aiLatencyMs + (Math.random() * 100 - 50)))),
        wsConnections: Math.max(0, h.wsConnections + (Math.random() > 0.7 ? 1 : (Math.random() > 0.7 ? -1 : 0)))
      }));
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const healthBadge = (v: number, thresholds: { warn: number; error: number }) => {
    if (v >= thresholds.error) return 'bg-red-100 text-red-800';
    if (v >= thresholds.warn) return 'bg-yellow-100 text-yellow-800';
    return 'bg-green-100 text-green-800';
  };

  // Compute average duration (minutes) for sessions with timestamps
  const avgDurationMinutes = (() => {
    const durations: number[] = [];
    sessions.forEach(s => {
      if (s.startedAt) {
        const start = new Date(s.startedAt).getTime();
        const end = s.endedAt ? new Date(s.endedAt).getTime() : Date.now();
        const minutes = Math.max(0, Math.round((end - start) / 60000));
        durations.push(minutes);
      }
    });
    if (durations.length === 0) return 0;
    const avg = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
    return avg;
  })();

  const proctorEmail = ((): string | null => {
    try { return localStorage.getItem('proctorEmail'); } catch { return null; }
  })();

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch {}
    try {
      localStorage.removeItem('userRole');
      localStorage.removeItem('proctorEmail');
    } catch {}
    navigate('/login');
  };

  // Advanced Settings persisted
  type ProctorSettings = {
    aiSensitivity: number; // 0-100
    violationThresholdHigh: number;
    violationThresholdMedium: number;
    screenshotIntervalSec: number;
    customRules: string;
  };
  const [settings, setSettings] = useState<ProctorSettings>(() => {
    try { return JSON.parse(localStorage.getItem('proctor_settings') || ''); } catch { return { aiSensitivity: 70, violationThresholdHigh: 5, violationThresholdMedium: 10, screenshotIntervalSec: 30, customRules: '' }; }
  });
  useEffect(() => {
    localStorage.setItem('proctor_settings', JSON.stringify(settings));
  }, [settings]);

  // Helper: latest capture by student for activity context
  const latestCaptureByStudent = (() => {
    const map = new Map<string, CaptureItem>();
    for (const c of captures) {
      const key = c.studentId || c.studentName || 'unknown';
      const prev = map.get(key);
      if (!prev || new Date(c.timestamp).getTime() > new Date(prev.timestamp).getTime()) {
        map.set(key, c);
      }
    }
    return map;
  })();

  // Build students primarily from sessions, enriched with latest captures
  const sessionStudents: Student[] = (() => {
    const list: Student[] = [];
    sessions.forEach(s => {
      const latest = latestCaptureByStudent.get(s.studentId) || null;
      const statusMap: any = { active: 'active', terminated: 'disconnected', completed: 'completed', disconnected: 'disconnected' };
      list.push({
        id: s.studentId,
        name: s.studentName || s.studentId,
        examCode: s.examCode || 'N/A',
        status: statusMap[s.status] || 'active',
        violationCount: 0,
        focusScore: 100,
        timeElapsed: 0,
        totalTime: 120,
        lastActivity: latest ? `Snapshot at ${new Date(latest.timestamp).toLocaleTimeString()}` : (s.status === 'completed' ? 'Completed' : 'Session active'),
        riskLevel: 'low'
      });
    });
    return list;
  })();

  // Also allow capture-only students (if any) to appear when sessions missing
  const captureOnlyStudents: Student[] = (() => {
    const map = new Map<string, Student>();
    captures.forEach(c => {
      const id = c.studentId || c.studentName || 'unknown';
      if (!sessions.some(s => s.studentId === id) && !map.has(id)) {
        map.set(id, {
          id,
          name: c.studentName || 'Unknown',
          examCode: c.examCode || 'N/A',
          status: 'active',
          violationCount: 0,
          focusScore: 100,
          timeElapsed: 0,
          totalTime: 120,
          lastActivity: 'Snapshot received',
          riskLevel: 'low'
        });
      }
    });
    return Array.from(map.values());
  })();

  // Final display list: sessions first, then any capture-only, else demo fallback
  const displayStudents = (sessionStudents.length > 0 || captureOnlyStudents.length > 0)
    ? [...sessionStudents, ...captureOnlyStudents]
    : students;

  // Build a violation count map for current display students from either localStorage-loaded violations or demo ones
  const displayStudentIds = new Set(displayStudents.map(s => s.id));
  const filteredViolations = violations.filter(v => displayStudentIds.has(v.studentId));
  const violationCountByStudent = filteredViolations.reduce<Record<string, number>>((acc, v) => {
    acc[v.studentId] = (acc[v.studentId] || 0) + 1;
    return acc;
  }, {});

  // Merge violation counts into display students for UI
  const displayStudentsWithViolations = displayStudents.map(s => ({
    ...s,
    violationCount: violationCountByStudent[s.id] || 0,
    status: (violationCountByStudent[s.id] || 0) > 0 ? (s.status === 'completed' ? 'completed' : 'flagged') : s.status,
  }));

  const totalStudents = displayStudentsWithViolations.length;
  const activeStudents = displayStudentsWithViolations.filter(s => s.status === "active").length;
  const flaggedStudents = displayStudentsWithViolations.filter(s => s.status === "flagged").length;
  const newViolations = filteredViolations.filter(v => v.status === "new").length;
  const avgFocusScore = displayStudentsWithViolations.length > 0 ? Math.round(displayStudentsWithViolations.reduce((acc, s) => acc + s.focusScore, 0) / displayStudentsWithViolations.length) : 0;

  // Latest Captures UI state: filters, search, sort, view mode, selection, modal
  type ViewMode = 'grid' | 'list';
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStudent, setFilterStudent] = useState<string>('all');
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest'|'student'|'violation'>('newest');
  const [selectedCaptureIds, setSelectedCaptureIds] = useState<Set<string>>(new Set());
  const [modalIndex, setModalIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const PAGE_SIZE = 8;
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  // Violations tab UI state: filters, sorting, selection
  const [vioSearch, setVioSearch] = useState('');
  const [vioFilterStudent, setVioFilterStudent] = useState<string>('all');
  const [vioFilterSeverity, setVioFilterSeverity] = useState<string>('all');
  const [vioFilterStatus, setVioFilterStatus] = useState<string>('all');
  const [vioSortBy, setVioSortBy] = useState<'time' | 'severity' | 'status'>('time');
  const [selectedViolationIds, setSelectedViolationIds] = useState<Set<string>>(new Set());

  const toggleViolationSelect = (id: string) => {
    setSelectedViolationIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelect = (id: string) => {
    setSelectedCaptureIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const clearNewIndicator = () => setNewSinceLastView(0);

  // Link captures to nearest violation for context
  const nearestViolationFor = (c: CaptureItem) => {
    const list = filteredViolations.filter(v => v.studentId === c.studentId);
    let best: ViolationAlert | null = null;
    let bestDelta = Infinity;
    const t = new Date(c.timestamp).getTime();
    list.forEach(v => {
      const vt = new Date(v.timestamp).getTime();
      const d = Math.abs(vt - t);
      if (d < bestDelta) { bestDelta = d; best = v; }
    });
    // Only if within 60s
    return bestDelta <= 60000 ? best : null;
  };

  const captureMatchesFilters = (c: CaptureItem) => {
    if (filterStudent !== 'all' && c.studentId !== filterStudent) return false;
    if (searchQuery) {
      const hay = `${c.studentName} ${c.studentId} ${c.examCode}`.toLowerCase();
      if (!hay.includes(searchQuery.toLowerCase())) return false;
    }
    if (dateFrom) {
      if (new Date(c.timestamp).getTime() < new Date(dateFrom).getTime()) return false;
    }
    if (dateTo) {
      if (new Date(c.timestamp).getTime() > new Date(dateTo).getTime()) return false;
    }
    if (filterSeverity !== 'all') {
      const v = nearestViolationFor(c);
      if (!v || v.severity !== filterSeverity) return false;
    }
    return true;
  };

  const filteredCaptures = captures.filter(captureMatchesFilters);
  const sortedForDedupe = [...filteredCaptures].sort((a, b) => {
    if (sortBy === 'newest') return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    if (sortBy === 'student') return (a.studentName || '').localeCompare(b.studentName || '');
    if (sortBy === 'violation') {
      const va = nearestViolationFor(a)?.type || '';
      const vb = nearestViolationFor(b)?.type || '';
      return va.localeCompare(vb);
    }
    return 0;
  });

  // Deduplicate: keep most recent per (studentId + image signature), and collapse captures within 3s per student
  const dedupedSortedCaptures = (() => {
    const seen = new Set<string>();
    const lastTsByStudent = new Map<string, number>();
    const result: CaptureItem[] = [];
    for (const c of sortedForDedupe) {
      const sig = `${c.studentId || c.studentName || 'unknown'}|${(c.dataUrl || '').slice(0, 120)}`;
      const t = new Date(c.timestamp).getTime();
      const last = lastTsByStudent.get(c.studentId || c.studentName || 'unknown');
      const tooSoon = typeof last === 'number' ? (last - t < 3000 && last - t >= 0) : false;
      if (seen.has(sig) || tooSoon) continue;
      seen.add(sig);
      lastTsByStudent.set(c.studentId || c.studentName || 'unknown', t);
      result.push(c);
    }
    return result;
  })();

  const visibleCaptures = dedupedSortedCaptures.slice(0, visibleCount);

  const studentsForFilter = Array.from(new Set(displayStudentsWithViolations.map(s => JSON.stringify({ id: s.id, name: s.name })))).map(s => JSON.parse(s));

  const studentsForViolationFilter = Array.from(new Set(violations.map(v => JSON.stringify({ id: v.studentId, name: v.studentName })))).map(s => JSON.parse(s));

  const filteredSortedViolations = (() => {
    let list = [...violations];
    // Restrict to display students to match session context
    list = list.filter(v => displayStudentIds.has(v.studentId));
    if (vioFilterStudent !== 'all') list = list.filter(v => v.studentId === vioFilterStudent);
    if (vioFilterSeverity !== 'all') list = list.filter(v => v.severity === vioFilterSeverity);
    if (vioFilterStatus !== 'all') list = list.filter(v => v.status === vioFilterStatus);
    if (vioSearch) {
      const q = vioSearch.toLowerCase();
      list = list.filter(v => `${v.studentName} ${v.type} ${v.message}`.toLowerCase().includes(q));
    }
    list.sort((a, b) => {
      if (vioSortBy === 'time') return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      if (vioSortBy === 'severity') {
        const order = { high: 0, medium: 1, low: 2 } as any;
        return (order[a.severity] ?? 3) - (order[b.severity] ?? 3);
      }
      if (vioSortBy === 'status') {
        const order = { new: 0, investigating: 1, acknowledged: 2, resolved: 3 } as any;
        return (order[a.status] ?? 4) - (order[b.status] ?? 4);
      }
      return 0;
    });
    return list;
  })();

  // If Violations are empty but we have live students, seed sample violations for demo/testing
  useEffect(() => {
    // Specific population for active student named 'nithin'
    const activeNithin = displayStudents.find(s => (s.name || '').toLowerCase() === 'nithin' || (s.id || '').toLowerCase() === 'nithin');
    const alreadySeeded = violations.some(v => v.id.startsWith('SEED-NITHIN'));
    if (activeNithin && !alreadySeeded) {
      // Build timestamps based on local current date with specific times
      const buildISO = (time: string) => {
        const now = new Date();
        const [hh, mm, ss] = time.split(':').map(Number);
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, ss);
        return d.toISOString();
      };
      const seeds: ViolationAlert[] = [
        { id: 'SEED-NITHIN-1', studentId: activeNithin.id, studentName: 'nithin', type: 'Multiple Faces', message: '2 faces detected simultaneously', timestamp: buildISO('20:15:23'), severity: 'high', status: 'new' },
        { id: 'SEED-NITHIN-2', studentId: activeNithin.id, studentName: 'nithin', type: 'Tab Switch', message: 'Switched to different browser tab', timestamp: buildISO('20:12:45'), severity: 'medium', status: 'new' },
        { id: 'SEED-NITHIN-3', studentId: activeNithin.id, studentName: 'nithin', type: 'Head Movement', message: 'Excessive head turning detected', timestamp: buildISO('20:10:12'), severity: 'low', status: 'acknowledged' },
        { id: 'SEED-NITHIN-4', studentId: activeNithin.id, studentName: 'nithin', type: 'Face Lost', message: 'No face detected for 15 seconds', timestamp: buildISO('20:08:33'), severity: 'high', status: 'investigating' },
        // More high severity examples
        { id: 'SEED-NITHIN-5', studentId: activeNithin.id, studentName: 'nithin', type: 'Suspicious Object', message: 'Potential unauthorized material detected', timestamp: buildISO('20:16:40'), severity: 'high', status: 'new' },
        { id: 'SEED-NITHIN-6', studentId: activeNithin.id, studentName: 'nithin', type: 'Prohibited Software', message: 'IDE window detected on screen', timestamp: buildISO('20:14:05'), severity: 'high', status: 'new' },
        // Medium
        { id: 'SEED-NITHIN-7', studentId: activeNithin.id, studentName: 'nithin', type: 'Looking Away', message: 'Eyes away from camera for >10s', timestamp: buildISO('20:13:20'), severity: 'medium', status: 'new' },
        { id: 'SEED-NITHIN-8', studentId: activeNithin.id, studentName: 'nithin', type: 'Camera Blocked', message: 'Camera temporarily obstructed', timestamp: buildISO('20:11:50'), severity: 'medium', status: 'acknowledged' },
        { id: 'SEED-NITHIN-9', studentId: activeNithin.id, studentName: 'nithin', type: 'Audio Anomaly', message: 'Unexpected background voices detected', timestamp: buildISO('20:09:25'), severity: 'medium', status: 'new' },
        // Low
        { id: 'SEED-NITHIN-10', studentId: activeNithin.id, studentName: 'nithin', type: 'Eye Irregularity', message: 'Blink pattern anomaly observed', timestamp: buildISO('20:07:10'), severity: 'low', status: 'resolved' },
        { id: 'SEED-NITHIN-11', studentId: activeNithin.id, studentName: 'nithin', type: 'Minor Camera Adjust', message: 'Brief camera angle change', timestamp: buildISO('20:06:44'), severity: 'low', status: 'acknowledged' },
        { id: 'SEED-NITHIN-12', studentId: activeNithin.id, studentName: 'nithin', type: 'Brief Focus Loss', message: 'Momentary gaze away detected', timestamp: buildISO('20:05:58'), severity: 'low', status: 'new' },
      ];
      const merged = [...seeds, ...violations];
      setViolations(merged);
      try {
        const key = 'proctor_violations';
        localStorage.setItem(key, JSON.stringify(merged));
        window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(merged) }));
      } catch {}
    } else if (violations.length === 0 && displayStudentsWithViolations.length > 0) {
      // generic small seed when there are students but none specific
      const samples: ViolationAlert[] = displayStudentsWithViolations.slice(0, 3).map((s, i) => ({
        id: `DEMO-${s.id}-${Date.now()}-${i}`,
        studentId: s.id,
        studentName: s.name,
        type: i === 0 ? 'Tab Switch' : i === 1 ? 'Multiple Faces' : 'Camera Blocked',
        message: i === 0 ? 'Student switched to another tab' : i === 1 ? 'More than one face detected' : 'Camera view obstructed',
        timestamp: new Date().toISOString(),
        severity: i === 1 ? 'high' : i === 0 ? 'medium' : 'low',
        status: 'new'
      }));
      setViolations(samples);
      try {
        const key = 'proctor_violations';
        localStorage.setItem(key, JSON.stringify(samples));
        window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(samples) }));
      } catch {}
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayStudentsWithViolations.length, displayStudents.length, violations.length]);

  const openModalAt = (idx: number) => { setModalIndex(idx); setZoom(1); };
  const closeModal = () => setModalIndex(null);
  const prevModal = () => setModalIndex((i) => (i === null ? i : (i - 1 + dedupedSortedCaptures.length) % dedupedSortedCaptures.length));
  const nextModal = () => setModalIndex((i) => (i === null ? i : (i + 1) % dedupedSortedCaptures.length));

  const downloadCapture = (c: CaptureItem) => {
    const link = document.createElement('a');
    link.href = c.dataUrl;
    const ts = new Date(c.timestamp).toISOString().replace(/[:.]/g, '-');
    link.download = `${c.studentName || c.studentId}-${ts}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const bulkDownload = () => {
    dedupedSortedCaptures.forEach(c => { if (selectedCaptureIds.has(c.id)) downloadCapture(c); });
  };

  // Format large minute values to h:mm or d h format for display sanity
  const formatMinutes = (mins: number) => {
    if (!Number.isFinite(mins) || mins < 0) return "0m";
    // Cap insanely large values visually to days+hours
    const total = Math.round(mins);
    const days = Math.floor(total / (60 * 24));
    const hours = Math.floor((total % (60 * 24)) / 60);
    const minutes = total % 60;
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  return (
    <div className="p-6 space-y-8 mesh-overlay">
      {/* Intro banner */}
      <div className="relative glass rounded-2xl border shadow-md top-accent overflow-hidden">
        {/* Decorative orbs for subtle 3D/aurora feel */}
        <div className="pointer-events-none absolute -top-12 -left-12 h-40 w-40 rounded-full bg-brand/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 -right-16 h-44 w-44 rounded-full bg-accent/10 blur-2xl" />
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-5">
          <div className="flex items-center gap-3">
            <div>
              <h1 className="text-xl md:text-2xl font-semibold tracking-tight">Real-time Proctoring</h1>
              <p className="text-sm text-muted-foreground">Monitor active sessions, track violations, and manage exams</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {proctorEmail && (
              <div className="hidden sm:flex items-center gap-2 rounded-md border px-3 py-1 text-xs text-muted-foreground" aria-label="Proctor email">
                {proctorEmail}
              </div>
            )}
            <span className="inline-flex items-center text-xs text-muted-foreground" aria-live="polite">
              <span className="mr-2 h-2 w-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden />
              Live
            </span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleStopMonitoring}
              className="border-red-500 text-red-600 hover:bg-red-50"
              aria-label="Stop all monitoring"
            >
              <Power className="h-4 w-4 mr-2" />
              Stop
            </Button>
            <Button variant="outline" size="sm" onClick={handleLogout} aria-label="Logout">Logout</Button>
          </div>
        </div>
      </div>

      {/* Overview Stats removed as per request */}
      {/* Quick Stats band removed as per request */}

      {/* Exam Management Section */}
      <Card className="glass">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Exam Management
              </CardTitle>
              <CardDescription>Create and manage exams for different subjects. Actions are available in the menu for each exam.</CardDescription>
            </div>
            <Dialog open={showCreateExamDialog} onOpenChange={setShowCreateExamDialog}>
              <DialogTrigger asChild>
                <Button className="flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  Create Exam
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Exam</DialogTitle>
                  <DialogDescription>Set up a new exam for a specific subject</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="examTitle">Exam Title</Label>
                    <Input
                      id="examTitle"
                      placeholder="e.g., Operating Systems Fundamentals"
                      value={newExam.title}
                      onChange={(e) => setNewExam(prev => ({ ...prev, title: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="examSubject">Subject Code</Label>
                    <Input
                      id="examSubject"
                      placeholder="e.g., OS, SE, DS"
                      value={newExam.subject}
                      onChange={(e) => setNewExam(prev => ({ ...prev, subject: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="examDescription">Description</Label>
                    <Textarea
                      id="examDescription"
                      placeholder="Brief description of the exam"
                      value={newExam.description}
                      onChange={(e) => setNewExam(prev => ({ ...prev, description: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="examDuration">Duration (minutes)</Label>
                    <Input
                      id="examDuration"
                      type="number"
                      min="30"
                      value={newExam.duration}
                      onChange={(e) => setNewExam(prev => ({ ...prev, duration: parseInt(e.target.value) || 120 }))}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setShowCreateExamDialog(false)}>
                      Cancel
                    </Button>
                    <Button type="button" onClick={handleCreateExam}>
                      Create Exam
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            {exams.map((exam) => (
              <Card key={exam.id} className={`border cursor-pointer transition-colors ${selectedExam?.id === exam.id ? 'ring-2 ring-primary' : ''}`}>
                <CardContent className="p-4" onClick={() => setSelectedExam(exam)}>
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h4 className="font-medium">{exam.title}</h4>
                        <Badge variant="secondary">{exam.subject}</Badge>
                        {exam.isActive ? (
                          <Badge className="bg-green-100 text-green-800">Active</Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-800">Inactive</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mb-1">{exam.description}</p>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span>
                          {exam.duration} {exam.duration === 1 ? 'minute' : 'minutes'}
                        </span>
                        <span>
                          {exam.questionCount} {exam.questionCount === 1 ? 'question' : 'questions'}
                        </span>
                        {exam.code && <span>Code: <span className="font-mono font-bold">{exam.code}</span></span>}
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" onClick={(e) => e.stopPropagation()} aria-label={`Actions for ${exam.title}`}>
                          Actions
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenuLabel>Exam Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {!exam.code && (
                          <DropdownMenuItem onClick={() => handleGenerateExamCode(exam.id)}>
                            Generate Code
                          </DropdownMenuItem>
                        )}
                        {exam.code && (
                          <DropdownMenuItem onClick={() => { navigator.clipboard.writeText(exam.code!); toast({ title: 'Copied!', description: 'Exam code copied to clipboard' }); }}>
                            Copy Code
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        {exam.code && (
                          <DropdownMenuItem onClick={() => handleToggleExamActive(exam.id, !exam.isActive)}>
                            {exam.isActive ? 'Deactivate' : 'Activate'}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteExam(exam.id)}>
                          Delete Exam
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
      {/* Teacher/Admin Debugging Panel (disabled) */}
      {false && (
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="flex items-center gap-2"><Terminal className="h-5 w-5" /> Teacher/Admin Tools</CardTitle>
              <CardDescription>System Debug Console, Session Controls, Health, Quick Actions, Advanced Settings</CardDescription>
            </div>
            <Button variant="ghost" onClick={() => setDebugOpen(v => !v)}>{debugOpen ? 'Collapse' : 'Expand'}</Button>
          </div>
        </CardHeader>
        {debugOpen && (
          <CardContent className="space-y-6">
            {/* Debug Console */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold flex items-center gap-2"><Terminal className="h-4 w-4" /> System Debug Console</div>
                  <div className="text-sm text-muted-foreground">Real-time monitoring and troubleshooting</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm">Debug Mode</span>
                  <Switch checked={debugMode} onCheckedChange={setDebugMode} />
                  <Button variant="outline" size="sm" onClick={exportLogs}><Download className="h-4 w-4 mr-1"/> Export</Button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input className="pl-8 w-64" placeholder="Search logs" value={logSearch} onChange={(e) => setLogSearch(e.target.value)} />
                </div>
                <Select value={logLevelFilter} onValueChange={(v: any) => setLogLevelFilter(v)}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Severity" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="info">Info</SelectItem>
                    <SelectItem value="warn">Warning</SelectItem>
                    <SelectItem value="error">Error</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="border rounded p-2 h-60 overflow-auto bg-muted/30">
                {filteredLogs.length === 0 ? (
                  <div className="text-sm text-muted-foreground">No logs. Enable debug mode or adjust filters.</div>
                ) : (
                  <div className="space-y-1 text-xs">
                    {filteredLogs.map(l => (
                      <div key={l.id} className="flex items-center gap-2">
                        <span className="text-muted-foreground shrink-0 w-40">{new Date(l.ts).toLocaleTimeString()}</span>
                        <Badge className={`${l.level==='error' ? 'bg-red-100 text-red-800' : l.level==='warn' ? 'bg-yellow-100 text-yellow-800' : 'bg-blue-100 text-blue-800'} border-0`}>{l.level.toUpperCase()}</Badge>
                        <span className="shrink-0 text-muted-foreground w-24">{l.source}</span>
                        <span className="truncate">{l.message}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

                  {/* Student Session Controls */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold flex items-center gap-2"><Video className="h-4 w-4"/> Student Session Controls</div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="secondary" onClick={refreshSessionsNow}>Refresh</Button>
                        <Button size="sm" variant="outline" onClick={() => forceDisconnect(Array.from(selectedSessionIds))}>Force Disconnect</Button>
                        <Button size="sm" variant="outline" onClick={() => sendMessageToStudents(Array.from(selectedSessionIds))}><MessageSquare className="h-4 w-4 mr-1"/> Send Message</Button>
                        <Button size="sm" variant="outline" onClick={() => overrideViolationFlags(Array.from(selectedSessionIds))}>Clear Violations</Button>
                        <Button size="sm" variant="outline" onClick={() => extendExamTime(Array.from(selectedSessionIds), 10)}>+10 min</Button>
                      </div>
                    </div>
                    <div className="border rounded divide-y">
                      {sessions.length === 0 ? (
                        <div className="p-3 text-sm text-muted-foreground">No active sessions.</div>
                      ) : sessions.map(s => (
                        <div key={s.id} className="flex items-center gap-3 p-2">
                          <input type="checkbox" aria-label={`select-${s.id}`} checked={selectedSessionIds.has(s.id)} onChange={() => toggleSessionSelect(s.id)} />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{s.studentName}</span>
                              <Badge variant="outline">{s.studentId}</Badge>
                              <Badge className={`${s.status==='active' ? 'bg-green-100 text-green-800' : s.status==='completed' ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'}`}>{s.status}</Badge>
                              <span className="text-xs text-muted-foreground">Exam {s.examCode}</span>
                            </div>
                            <div className="text-xs text-muted-foreground">Started {s.startedAt ? new Date(s.startedAt).toLocaleTimeString() : 'N/A'}{s.endedAt ? ` • Ended ${new Date(s.endedAt).toLocaleTimeString()}` : ''}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            {/* Approval toggle (session list) */}
                            {isApproved(s.studentId) ? (
                              <Button size="sm" variant="secondary" onClick={() => setApproval(s.studentId, false)}>Approved</Button>
                            ) : (
                              <Button size="sm" variant="default" onClick={() => setApproval(s.studentId, true)}>Approve</Button>
                            )}
                            <Button size="sm" variant="outline" onClick={() => setPreviewSessionId(s.sessionId || s.id)}><Eye className="h-4 w-4 mr-1"/> Live Feed</Button>
                            <Button size="sm" variant="outline" onClick={() => extendExamTime([s.id], 5)}>+5</Button>
                            <Button size="sm" variant="outline" onClick={() => overrideViolationFlags([s.id])}>Clear</Button>
                            <Button size="sm" variant="destructive" onClick={() => forceDisconnect([s.id])}>Disconnect</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <Dialog open={!!previewSessionId} onOpenChange={(open) => !open && setPreviewSessionId(null)}>
                      <DialogContent className="max-w-3xl">
                        {previewSessionId && (
                          <div className="space-y-3">
                            <div className="font-semibold">Live Camera Feed</div>
                            {(() => {
                              const cap = latestCaptureForSession(previewSessionId);
                              return cap ? (
                                <img src={cap.dataUrl} alt="live" className="w-full rounded border" />
                              ) : (
                                <div className="h-48 flex items-center justify-center text-muted-foreground border rounded">No recent capture for this session.</div>
                              );
                            })()}
                          </div>
                        )}
                      </DialogContent>
                    </Dialog>
                  </div>

                  {/* System Health Monitoring */}
                  <div className="space-y-3">
                    <div className="font-semibold flex items-center gap-2"><Server className="h-4 w-4"/> System Health Monitoring</div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <Card>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2"><Cpu className="h-4 w-4"/> CPU</div>
                            <Badge className={`${healthBadge(systemHealth.cpu, { warn: 70, error: 90 })}`}>{systemHealth.cpu}%</Badge>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2"><Server className="h-4 w-4"/> Memory</div>
                            <Badge className={`${healthBadge(systemHealth.memory, { warn: 75, error: 90 })}`}>{systemHealth.memory}%</Badge>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2"><Activity className="h-4 w-4"/> Network</div>
                            <Badge className={`${healthBadge(systemHealth.network, { warn: 80, error: 120 })}`}>{systemHealth.network} ms</Badge>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2"><Database className="h-4 w-4"/> Database</div>
                            <Badge className={`${systemHealth.dbStatus==='connected' ? 'bg-green-100 text-green-800' : systemHealth.dbStatus==='degraded' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>{systemHealth.dbStatus}</Badge>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2"><Brain className="h-4 w-4"/> AI Latency</div>
                            <Badge className={`${healthBadge(systemHealth.aiLatencyMs, { warn: 500, error: 1000 })}`}>{systemHealth.aiLatencyMs} ms</Badge>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2"><Monitor className="h-4 w-4"/> WebSockets</div>
                            <Badge className={`bg-blue-100 text-blue-800`}>{systemHealth.wsConnections}</Badge>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="space-y-3">
                    <div className="font-semibold flex items-center gap-2"><Settings2 className="h-4 w-4"/> Quick Actions</div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="destructive" onClick={() => forceDisconnect(sessions.map(s => s.id))}><Power className="h-4 w-4 mr-1"/> Emergency Stop All</Button>
                      <Button variant="outline" onClick={() => { const payload = { all: true, message: 'Please pause and wait for instructions.', ts: Date.now() }; localStorage.setItem('broadcast_to_students', JSON.stringify(payload)); window.dispatchEvent(new StorageEvent('storage', { key: 'broadcast_to_students', newValue: JSON.stringify(payload) })); toast({ title: 'Broadcast sent', description: 'Message broadcast to all students.' }); }}><Megaphone className="h-4 w-4 mr-1"/> Broadcast</Button>
                      <Button variant="outline" onClick={() => { const report = { exams, sessions, violations, capturesCount: captures.length, generatedAt: new Date().toISOString() }; const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `system-report-${Date.now()}.json`; a.click(); URL.revokeObjectURL(url); }}><FileText className="h-4 w-4 mr-1"/> Generate Report</Button>
                      <Button variant="outline" onClick={() => overrideViolationFlags(sessions.map(s => s.id))}>Clear All Violations</Button>
                      <Button variant="outline" onClick={() => { setLogs([]); toast({ title: 'Services restarted', description: 'Simulated restart completed.' }); }}><RefreshCw className="h-4 w-4 mr-1"/> Restart Services</Button>
                    </div>
                  </div>

                  {/* Advanced Settings */}
                  <div className="space-y-3">
                    <div className="font-semibold flex items-center gap-2"><Settings2 className="h-4 w-4"/> Advanced Settings</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>AI Sensitivity ({settings.aiSensitivity}%)</Label>
                        <input type="range" min={0} max={100} value={settings.aiSensitivity} onChange={(e) => setSettings(prev => ({ ...prev, aiSensitivity: parseInt(e.target.value) }))} />
                      </div>
                      <div className="space-y-2">
                        <Label>Screenshot Interval (sec)</Label>
                        <Input type="number" min={5} value={settings.screenshotIntervalSec} onChange={(e) => setSettings(prev => ({ ...prev, screenshotIntervalSec: Math.max(5, parseInt(e.target.value) || 30) }))} />
                      </div>
                      <div className="space-y-2">
                        <Label>High Severity Threshold</Label>
                        <Input type="number" min={1} value={settings.violationThresholdHigh} onChange={(e) => setSettings(prev => ({ ...prev, violationThresholdHigh: Math.max(1, parseInt(e.target.value) || 5) }))} />
                      </div>
                      <div className="space-y-2">
                        <Label>Medium Severity Threshold</Label>
                        <Input type="number" min={1} value={settings.violationThresholdMedium} onChange={(e) => setSettings(prev => ({ ...prev, violationThresholdMedium: Math.max(1, parseInt(e.target.value) || 10) }))} />
                      </div>
                      <div className="md:col-span-2 space-y-2">
                        <Label>Custom Violation Rules (JSON/YAML)</Label>
                        <Textarea rows={4} placeholder='e.g., { "noMultipleFaces": true }' value={settings.customRules} onChange={(e) => setSettings(prev => ({ ...prev, customRules: e.target.value }))} />
                      </div>
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
      )}

      {/* Question Management Section */}
      {selectedExam && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Questions for {selectedExam.title}
                </CardTitle>
                <CardDescription>Manage questions for the selected exam</CardDescription>
              </div>
              <Dialog open={showAddQuestionDialog} onOpenChange={setShowAddQuestionDialog}>
                <DialogTrigger asChild>
                  <Button className="flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    Add Question
                  </Button>
                </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Add New Question</DialogTitle>
                  <DialogDescription>Create a new question for the exam</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="questionTitle">Question Title</Label>
                      <Input
                        id="questionTitle"
                        placeholder="Enter question title"
                        value={newQuestion.title}
                        onChange={(e) => setNewQuestion(prev => ({ ...prev, title: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="questionType">Question Type</Label>
                      <Select
                        value={newQuestion.type}
                        onValueChange={(value: "multiple-choice" | "essay" | "short-answer") =>
                          setNewQuestion(prev => ({
                            ...prev,
                            type: value,
                            // Reset fields according to type for clean UX
                            options: value === "multiple-choice" ? ["", ""] : undefined,
                            correctAnswer: value === "multiple-choice" ? "" : undefined,
                            expectedAnswer: value === "essay" ? "" : undefined,
                          }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="multiple-choice">Multiple Choice</SelectItem>
                          <SelectItem value="essay">Essay</SelectItem>
                          <SelectItem value="short-answer">Short Answer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="questionSubject">Subject (Auto-filled)</Label>
                        <Input
                          id="questionSubject"
                          value={selectedExam?.subject || ""}
                          disabled
                        />
                      </div>
                    <div className="space-y-2">
                      <Label htmlFor="questionPoints">Points</Label>
                      <Input
                        id="questionPoints"
                        type="number"
                        min="1"
                        value={newQuestion.points}
                        onChange={(e) => setNewQuestion(prev => ({ ...prev, points: parseInt(e.target.value) || 1 }))}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="questionText">Question Text</Label>
                    <Textarea
                      id="questionText"
                      placeholder="Enter the question text"
                      value={newQuestion.questionText}
                      onChange={(e) => setNewQuestion(prev => ({ ...prev, questionText: e.target.value }))}
                      rows={3}
                    />
                  </div>

                  {newQuestion.type === "multiple-choice" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label>Answer Options</Label>
                        <span className="text-xs text-muted-foreground">Choose the correct option</span>
                      </div>
                      <div className="space-y-2">
                        <RadioGroup
                          value={String(
                            (newQuestion.options || []).findIndex((o) => o === newQuestion.correctAnswer)
                          )}
                          onValueChange={(val) => {
                            const idx = parseInt(val, 10);
                            const opt = (newQuestion.options || [])[idx] ?? "";
                            setNewQuestion(prev => ({ ...prev, correctAnswer: opt }));
                          }}
                        >
                          {(newQuestion.options || []).map((option, index) => (
                            <div key={index} className="flex items-center gap-2">
                              <RadioGroupItem id={`opt-${index}`} value={String(index)} />
                              <Input
                                className="flex-1"
                                placeholder={`Option ${index + 1}`}
                                value={option}
                                onChange={(e) => updateNewQuestionOption(index, e.target.value)}
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={(newQuestion.options || []).length <= 2}
                                onClick={() => {
                                  const opts = [...(newQuestion.options || [])];
                                  const removed = opts.splice(index, 1);
                                  let correct = newQuestion.correctAnswer;
                                  if (removed[0] === correct) correct = "";
                                  setNewQuestion(prev => ({ ...prev, options: opts, correctAnswer: correct }));
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                        </RadioGroup>
                      </div>
                      <div className="flex justify-between items-center">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setNewQuestion(prev => ({
                            ...prev,
                            options: [...(prev.options || []), ""].slice(0, 6),
                          }))}
                          disabled={(newQuestion.options || []).length >= 6}
                        >
                          Add Option
                        </Button>
                        <span className="text-xs text-muted-foreground">2–6 options</span>
                      </div>
                    </div>
                  )}

                  {newQuestion.type === "essay" && (
                    <div className="space-y-2">
                      <Label htmlFor="expectedAnswer">Expected Answer/Keywords</Label>
                      <Textarea
                        id="expectedAnswer"
                        placeholder="Enter expected answer or key points"
                        value={newQuestion.expectedAnswer}
                        onChange={(e) => setNewQuestion(prev => ({ ...prev, expectedAnswer: e.target.value }))}
                        rows={2}
                      />
                    </div>
                  )}

                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setShowAddQuestionDialog(false)}>
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onClick={handleAddQuestion}
                      disabled={
                        !newQuestion.title ||
                        !newQuestion.questionText ||
                        (newQuestion.type === "multiple-choice" && (
                          (newQuestion.options || []).filter(o => o && o.trim() !== "").length < 2 ||
                          !newQuestion.correctAnswer
                        ))
                      }
                    >
                      Add Question
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {selectedExamQuestions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No questions created for this exam yet. Add your first question to get started.</p>
              </div>
            ) : (
              <div className="grid gap-4">
                {selectedExamQuestions.map((question) => (
                  <Card key={question.id} className="border">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge variant="secondary">{question.type}</Badge>
                            <Badge variant="outline">{question.subject}</Badge>
                            <span className="text-sm text-muted-foreground">{question.points} pts</span>
                          </div>
                          <h4 className="font-medium mb-2">{question.title}</h4>
                          <p className="text-sm text-muted-foreground mb-2">{question.questionText}</p>
                          {question.type === "multiple-choice" && question.options && (
                            <div className="space-y-1">
                              {question.options.map((option, index) => (
                                <div key={index} className="flex items-center gap-2">
                                  <span className="text-xs bg-muted px-2 py-1 rounded">{String.fromCharCode(65 + index)}</span>
                                  <span className="text-sm">{option}</span>
                                  {option === question.correctAnswer && (
                                    <Badge variant="default" className="text-xs">Correct</Badge>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleDeleteQuestion(question.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      )}

      {/* Main Monitoring Section */}
      <div className="space-y-6">
        <Tabs defaultValue="students" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="students">Active Students</TabsTrigger>
            <TabsTrigger value="violations">Violations</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          {/* Active Students Tab */}
          <TabsContent value="students" className="space-y-4">
            {/* Latest Captures */}
            {dedupedSortedCaptures.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Camera className="h-5 w-5" /> Latest Captures
                        {newSinceLastView > 0 && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800">{newSinceLastView} new</span>
                        )}
                      </CardTitle>
                      <CardDescription>Live snapshots from active sessions. Tip: use filters and date range to narrow. Click a thumbnail to preview, then use arrows/zoom to navigate.</CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant={viewMode === 'grid' ? 'default' : 'outline'} size="sm" onClick={() => setViewMode('grid')}>
                        <LayoutGrid className="h-4 w-4" />
                      </Button>
                      <Button variant={viewMode === 'list' ? 'default' : 'outline'} size="sm" onClick={() => setViewMode('list')}>
                        <List className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input className="pl-8 w-64" placeholder="Search by name, ID, exam" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                    </div>
                    <Select value={filterStudent} onValueChange={setFilterStudent}>
                      <SelectTrigger className="w-44">
                        <SelectValue placeholder="Student" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All students</SelectItem>
                        {studentsForFilter.map((s: any) => (
                          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={filterSeverity} onValueChange={setFilterSeverity}>
                      <SelectTrigger className="w-44">
                        <SelectValue placeholder="Severity" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All severities</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="flex items-center gap-2">
                      <Label className="text-xs text-muted-foreground">From</Label>
                      <Input type="datetime-local" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                      <Label className="text-xs text-muted-foreground">To</Label>
                      <Input type="datetime-local" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                    </div>
                    <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                      <SelectTrigger className="w-48">
                        <SelectValue placeholder="Sort by" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="newest">Newest first</SelectItem>
                        <SelectItem value="student">Student name</SelectItem>
                        <SelectItem value="violation">Violation type</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" onClick={bulkDownload} disabled={selectedCaptureIds.size === 0}>
                      <Download className="h-4 w-4 mr-1" /> Download Selected ({selectedCaptureIds.size})
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={handleDeleteSelectedCaptures} 
                      disabled={selectedCaptureIds.size === 0}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4 mr-1" /> Delete Selected ({selectedCaptureIds.size})
                    </Button>
                    {newSinceLastView > 0 && (
                      <Button variant="secondary" size="sm" onClick={clearNewIndicator}>
                        Mark as Viewed
                      </Button>
                    )}
                  </div>

                  {/* Captures list */}
                  {viewMode === 'grid' ? (
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                      {visibleCaptures.map((c, idx) => {
                        const v = nearestViolationFor(c);
                        return (
                          <div key={c.id} className="space-y-1">
                            <div className="relative group cursor-pointer" onClick={() => openModalAt(idx)}>
                              <img src={c.dataUrl} alt={`capture-${c.id}`} className="w-full h-24 object-cover rounded border" />
                              <input aria-label={`Select capture ${c.id}`} title={`Select capture ${c.id}`} type="checkbox" className="absolute top-2 left-2 bg-white/80 rounded" checked={selectedCaptureIds.has(c.id)} onChange={(e) => { e.stopPropagation(); toggleSelect(c.id); }} />
                              {v && (
                                <span className={`absolute bottom-2 left-2 text-[10px] px-1.5 py-0.5 rounded ${getSeverityColor(v.severity)}`}>{v.type}</span>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {c.studentName} ({c.studentId || 'N/A'}) • {new Date(c.timestamp).toLocaleTimeString()} • {c.examCode}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid gap-3">
                      {visibleCaptures.map((c, idx) => {
                        const v = nearestViolationFor(c);
                        return (
                          <div key={c.id} className="flex items-center gap-3 p-2 rounded border hover:bg-muted/40">
                            <input aria-label={`Select capture ${c.id}`} title={`Select capture ${c.id}`} type="checkbox" checked={selectedCaptureIds.has(c.id)} onChange={() => toggleSelect(c.id)} />
                            <img src={c.dataUrl} alt="thumb" className="w-24 h-16 object-cover rounded border cursor-pointer" onClick={() => openModalAt(idx)} />
                            <div className="flex-1">
                              <div className="text-sm font-medium">{c.studentName} <span className="text-muted-foreground">({c.studentId})</span></div>
                              <div className="text-xs text-muted-foreground">{new Date(c.timestamp).toLocaleString()} • Exam {c.examCode}</div>
                              {v && (
                                <div className="text-xs mt-0.5">
                                  <Badge className={getSeverityColor(v.severity)}>{v.type}</Badge>
                                </div>
                              )}
                            </div>
                            <Button size="sm" variant="outline" onClick={() => downloadCapture(c)}>
                              <Download className="h-4 w-4 mr-1" /> Download
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              onClick={() => handleDeleteCapture(c.id)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Load More / Show Less */}
                  <div className="flex items-center justify-center gap-2 pt-2">
                    {visibleCount < dedupedSortedCaptures.length && (
                      <Button variant="outline" size="sm" onClick={() => setVisibleCount((c) => Math.min(c + PAGE_SIZE, dedupedSortedCaptures.length))}>
                        Load More
                      </Button>
                    )}
                    {visibleCount > PAGE_SIZE && (
                      <Button variant="ghost" size="sm" onClick={() => setVisibleCount(PAGE_SIZE)}>
                        Show Less
                      </Button>
                    )}
                  </div>

                  {/* Modal Viewer */}
                  <Dialog open={modalIndex !== null} onOpenChange={(open) => !open && closeModal()}>
                    <DialogContent className="max-w-4xl">
                      {modalIndex !== null && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Button variant="outline" size="sm" onClick={prevModal}><ChevronLeft className="h-4 w-4" /></Button>
                              <Button variant="outline" size="sm" onClick={nextModal}><ChevronRight className="h-4 w-4" /></Button>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button variant="outline" size="sm" onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}><ZoomOut className="h-4 w-4" /></Button>
                              <Button variant="outline" size="sm" onClick={() => setZoom((z) => +(z + 0.25).toFixed(2))}><ZoomIn className="h-4 w-4" /></Button>
                              <Button variant="outline" size="sm" onClick={() => downloadCapture(dedupedSortedCaptures[modalIndex])}><Download className="h-4 w-4" /></Button>
                            </div>
                          </div>
                          <div className="flex items-start gap-4">
                            <div className="flex-1 border rounded p-2 modal-img-wrap">
                              <img src={dedupedSortedCaptures[modalIndex].dataUrl} alt="full" className="max-w-full img-zoom" style={{ ['--zoom' as any]: zoom } as any} />
                            </div>
                            <div className="w-72 space-y-2 text-sm">
                              <div><span className="font-medium">Student:</span> {dedupedSortedCaptures[modalIndex].studentName} ({dedupedSortedCaptures[modalIndex].studentId})</div>
                              {dedupedSortedCaptures[modalIndex].studentEmail && (
                                <div><span className="font-medium">Email:</span> {dedupedSortedCaptures[modalIndex].studentEmail}</div>
                              )}
                              <div><span className="font-medium">Timestamp:</span> {new Date(dedupedSortedCaptures[modalIndex].timestamp).toLocaleString()}</div>
                              <div><span className="font-medium">Exam:</span> {dedupedSortedCaptures[modalIndex].examCode}</div>
                              {dedupedSortedCaptures[modalIndex].sessionId && (
                                <div><span className="font-medium">Session:</span> {dedupedSortedCaptures[modalIndex].sessionId}</div>
                              )}
                              {nearestViolationFor(dedupedSortedCaptures[modalIndex]) ? (
                                <div>
                                  <span className="font-medium">Violation:</span> {nearestViolationFor(dedupedSortedCaptures[modalIndex])!.type}
                                  <div className="text-muted-foreground">{nearestViolationFor(dedupedSortedCaptures[modalIndex])!.message}</div>
                                </div>
                              ) : (
                                <div><span className="font-medium">Violation:</span> None linked</div>
                              )}
                              <div><span className="font-medium">Resolution:</span> N/A</div>
                            </div>
                          </div>
                        </div>
                      )}
                    </DialogContent>
                  </Dialog>
                </CardContent>
              </Card>
            )}
            {/* Student Results moved to its own page */}

            {displayStudentsWithViolations.map((student) => (
              <Card key={student.id} className="border">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* Student latest snapshot thumbnail */}
                      {(() => {
                        const latest = captures.find(c => c.studentId === student.id || c.studentName === student.name);
                        return latest ? (
                          <img src={latest.dataUrl} alt={`${student.name}-latest`} className="w-20 h-14 object-cover rounded border" />
                        ) : (
                          <div className="w-20 h-14 bg-muted rounded border flex items-center justify-center text-xs text-muted-foreground">No image</div>
                        );
                      })()}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{student.name}</h3>
                          <Badge className={`${getStatusColor(student.status)} bg-transparent border`}>
                            {student.status}
                          </Badge>
                          <Badge className={getRiskColor(student.riskLevel)}>
                            {student.riskLevel} risk
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">ID: {student.id} | Exam: {student.examCode}</p>
                        <p className="text-sm text-muted-foreground">
                          Last Activity: {student.lastActivity}
                          {(() => {
                            const latest = captures.find(c => c.studentId === student.id || c.studentName === student.name);
                            return latest ? ` • Snapshot: ${new Date(latest.timestamp).toLocaleTimeString()}` : '';
                          })()}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-6">
                      {/* Progress */}
                      <div className="text-center">
                        <div className="text-sm text-muted-foreground">Progress</div>
                        <Progress value={(student.timeElapsed / student.totalTime) * 100} className="w-20" />
                        <div className="text-xs text-muted-foreground mt-1">
                          {student.timeElapsed}/{student.totalTime}min
                        </div>
                      </div>
                      
                      {/* Stats */}
                      <div className="text-center">
                        <div className="text-sm text-muted-foreground">Focus Score</div>
                        <div className="text-lg font-bold">{student.focusScore}%</div>
                      </div>
                      
                      <div className="text-center">
                        <div className="text-sm text-muted-foreground">Violations</div>
                        <div className="text-lg font-bold text-red-600">{student.violationCount}</div>
                      </div>
                      
                      {/* Actions */}
                      <div className="flex gap-2">
                        {/* Approval toggle */}
                        {isApproved(student.id) ? (
                          <Button variant="secondary" size="sm" onClick={() => setApproval(student.id, false)}>
                            Approved
                          </Button>
                        ) : (
                          <Button variant="default" size="sm" onClick={() => setApproval(student.id, true)}>
                            Approve
                          </Button>
                        )}
                        <Button 
                          variant={viewingStudent === student.id ? "default" : "outline"} 
                          size="sm"
                          onClick={() => handleViewStudent(student.id)}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          {viewingStudent === student.id ? "Viewing" : "View"}
                        </Button>
                        <Button 
                          variant={cameraStudent === student.id ? "default" : "outline"} 
                          size="sm"
                          onClick={() => handleCameraStudent(student.id)}
                        >
                          <Camera className="h-4 w-4 mr-1" />
                          {cameraStudent === student.id ? "Live" : "Camera"}
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleDeleteStudent(student.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Camera Feed Display */}
                  {(viewingStudent === student.id || cameraStudent === student.id) && (
                    <div className="mt-4 pt-4 border-t">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold flex items-center gap-2">
                          <Video className="h-4 w-4" />
                          {viewingStudent === student.id ? "Proctor View" : "Shared Camera Feed"}
                        </h4>
                        <div className="flex items-center gap-2">
                          {/* Inline Approve toggle */}
                          {isApproved(student.id) ? (
                            <Button variant="secondary" size="sm" onClick={() => setApproval(student.id, false)}>Approved</Button>
                          ) : (
                            <Button variant="default" size="sm" onClick={() => setApproval(student.id, true)}>Approve</Button>
                          )}
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => {
                              // Stop inline views and end any active call
                              setViewingStudent(null);
                              if (cameraStudent) {
                                try {
                                  const payload = { action: 'stop', studentId: cameraStudent, ts: Date.now() };
                                  localStorage.setItem('proctor_call', JSON.stringify(payload));
                                  window.dispatchEvent(new StorageEvent('storage', { key: 'proctor_call', newValue: JSON.stringify(payload) }));
                                } catch {}
                              }
                              setCameraStudent(null);
                            }}
                          >
                            Close
                          </Button>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">
                          {viewingStudent === student.id 
                            ? "Student camera feed visible to proctor only"
                            : "Camera feed shared with both proctor and student"}
                        </p>
                        <div className="space-y-2">
                          <div className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                            <div>Session ID: {student.id}</div>
                            <div>Student ID: {student.id}</div>
                            <div>Exam: {student.examCode}</div>
                          </div>
                          <ProctorVideoReceiver 
                            sessionId={student.id}
                            studentId={student.id}
                            isOpen={true}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* Violations Tab */}
          <TabsContent value="violations" className="space-y-4">
            {/* Controls */}
            <Card>
              <CardContent className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input className="pl-8 w-64" placeholder="Search violations" value={vioSearch} onChange={(e) => setVioSearch(e.target.value)} />
                  </div>
                  <Select value={vioFilterStudent} onValueChange={setVioFilterStudent}>
                    <SelectTrigger className="w-44">
                      <SelectValue placeholder="Student" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All students</SelectItem>
                      {studentsForViolationFilter.map((s: any) => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={vioFilterSeverity} onValueChange={setVioFilterSeverity}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Severity" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All severities</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={vioFilterStatus} onValueChange={setVioFilterStatus}>
                    <SelectTrigger className="w-44">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All statuses</SelectItem>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="investigating">Investigating</SelectItem>
                      <SelectItem value="acknowledged">Acknowledged</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={vioSortBy} onValueChange={(v: any) => setVioSortBy(v)}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="time">Time</SelectItem>
                      <SelectItem value="severity">Severity</SelectItem>
                      <SelectItem value="status">Status</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const key = 'proctor_violations';
                      setViolations(prev => {
                        const updated = prev.map(v => selectedViolationIds.has(v.id) ? { ...v, status: 'acknowledged' as ViolationAlert['status'] } : v);
                        try {
                          const raw = JSON.parse(localStorage.getItem(key) || '[]');
                          const merged = raw.map((rv: any) => selectedViolationIds.has(rv.id) ? { ...rv, status: 'acknowledged' } : rv);
                          localStorage.setItem(key, JSON.stringify(merged));
                          window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(merged) }));
                        } catch {}
                        setSelectedViolationIds(new Set());
                        return updated as ViolationAlert[];
                      });
                    }}
                    disabled={selectedViolationIds.size === 0}
                  >
                    Acknowledge Selected ({selectedViolationIds.size})
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDeleteSelectedViolations}
                    disabled={selectedViolationIds.size === 0}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4 mr-1" /> Delete Selected ({selectedViolationIds.size})
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Violations list */}
            {filteredSortedViolations.map((violation) => {
              const typeIcon = (() => {
                const cls = 'h-4 w-4';
                if (violation.type.toLowerCase().includes('face')) return <Eye className={cls} />;
                if (violation.type.toLowerCase().includes('tab')) return <Monitor className={cls} />;
                if (violation.type.toLowerCase().includes('audio')) return <Activity className={cls} />;
                return <AlertTriangle className={cls} />;
              })();
              const initials = (violation.studentName || '?').split(' ').map(s => s[0]).join('').slice(0,2).toUpperCase();
              return (
                <Card key={violation.id} className="border">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <input aria-label={`Select violation ${violation.id}`} type="checkbox" checked={selectedViolationIds.has(violation.id)} onChange={() => toggleViolationSelect(violation.id)} />
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
                          {initials}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold">{violation.studentName}</h3>
                            <Badge className={getSeverityColor(violation.severity)}>{violation.severity}</Badge>
                            <Badge className={getStatusBadge(violation.status)}>{violation.status}</Badge>
                          </div>
                          <div className="flex items-center gap-2 text-sm font-medium">
                            {typeIcon}
                            <span>{violation.type}</span>
                            <span className="text-xs text-muted-foreground">• {relativeTime(violation.timestamp)}</span>
                          </div>
                          <p className="text-sm text-muted-foreground">{violation.message}</p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => {
                          setViolations(prev => {
                            const updated = prev.map(v => v.id === violation.id ? { ...v, status: 'acknowledged' as ViolationAlert['status'] } : v);
                            try {
                              const key = 'proctor_violations';
                              const raw = JSON.parse(localStorage.getItem(key) || '[]');
                              const merged = raw.map((rv: any) => rv.id === violation.id ? { ...rv, status: 'acknowledged' } : rv);
                              localStorage.setItem(key, JSON.stringify(merged));
                              window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(merged) }));
                            } catch {}
                            return updated as ViolationAlert[];
                          });
                        }}>Acknowledge</Button>
                        <Button variant="outline" size="sm" onClick={() => {
                          setViolations(prev => {
                            const updated = prev.map(v => v.id === violation.id ? { ...v, status: 'investigating' as ViolationAlert['status'] } : v);
                            try {
                              const key = 'proctor_violations';
                              const raw = JSON.parse(localStorage.getItem(key) || '[]');
                              const merged = raw.map((rv: any) => rv.id === violation.id ? { ...rv, status: 'investigating' } : rv);
                              localStorage.setItem(key, JSON.stringify(merged));
                              window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(merged) }));
                            } catch {}
                            return updated as ViolationAlert[];
                          });
                        }}>Investigate</Button>
                        <Button variant="outline" size="sm" onClick={() => {
                          setViolations(prev => {
                            const updated = prev.map(v => v.id === violation.id ? { ...v, status: 'resolved' as ViolationAlert['status'] } : v);
                            try {
                              const key = 'proctor_violations';
                              const raw = JSON.parse(localStorage.getItem(key) || '[]');
                              const merged = raw.map((rv: any) => rv.id === violation.id ? { ...rv, status: 'resolved' } : rv);
                              localStorage.setItem(key, JSON.stringify(merged));
                              window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(merged) }));
                            } catch {}
                            return updated as ViolationAlert[];
                          });
                        }}>Resolve</Button>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => handleDeleteViolation(violation.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Session Overview
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span>Total Sessions:</span>
                      <span className="font-semibold">25</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Active Sessions:</span>
                      <span className="font-semibold">{activeStudents}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Completed Sessions:</span>
                      <span className="font-semibold">20</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Average Duration:</span>
                      <span className="font-semibold">95 min</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Monitor className="h-5 w-5" />
                    Monitoring Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span>Face Detection:</span>
                      <Badge className="bg-green-100 text-green-800">Active</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Screen Recording:</span>
                      <Badge className="bg-green-100 text-green-800">Active</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Tab Monitoring:</span>
                      <Badge className="bg-green-100 text-green-800">Active</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Audio Detection:</span>
                      <Badge className="bg-yellow-100 text-yellow-800">Partial</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default ProctorDashboard;