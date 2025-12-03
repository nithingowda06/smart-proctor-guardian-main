import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { FaceDetection } from "@/components/AIProctoring/FaceDetection";
import { FaceMeshDetection } from "@/components/AIProctoring/FaceMeshDetection";
import { AdvancedWarningSystem } from "@/components/AIProctoring/AdvancedWarningSystem";
import { BehaviorAnalysis } from "@/components/AIProctoring/BehaviorAnalysis";
import { SecurityMonitor } from "@/components/AIProctoring/SecurityMonitor";
import { AnalyticsDashboard } from "@/components/AIProctoring/AnalyticsDashboard";
import StudentVideoStream from "@/components/LiveStreaming/StudentVideoStream";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Clock, 
  AlertTriangle, 
  Eye, 
  Shield, 
  ChevronLeft, 
  ChevronRight,
  Flag,
  Send,
  StopCircle,
  LogOut,
  Power
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { sessionService } from "@/services/sessionService";
import { 
  questionService,
  examService,
  dbSessionService,
  violationService,
  snapshotService,
  answerService,
  activityService,
} from "@/services/databaseService";

interface Question {
  id: number;
  question: string;
  options: string[];
  selectedAnswer?: string;
  flagged?: boolean;
  correctAnswer?: string;
}

interface Violation {
  timestamp: number;
  type: string;
  message: string;
  severity: "low" | "medium" | "high";
}

const StudentExam = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  // Supabase session id is kept in state; PG/Neon backend session id stored in a ref for writes
  const neonSessionIdRef = useRef<string | null>(null);
  const pgSessionIdRef = useRef<string | null>(null);
  const [isMonitoringActive, setIsMonitoringActive] = useState(true);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(120 * 60); // default 120 minutes in seconds
  const [examStarted, setExamStarted] = useState(false);
  const [precheckState, setPrecheckState] = useState<{ 
    status: 'loading' | 'active' | 'violation' | 'normal'; 
    faceCount: number; 
    cameraError?: string | null;
    eyeGazeDirection?: string;
    isTalking?: boolean;
    eyebrowsRaised?: boolean;
  }>({ status: 'loading', faceCount: 0, cameraError: null });
  const [currentFaceState, setCurrentFaceState] = useState<{
    faceCount: number;
    eyeGazeDirection?: string;
    isTalking?: boolean;
    eyebrowsRaised?: boolean;
  }>({ faceCount: 0, eyeGazeDirection: 'center', isTalking: false, eyebrowsRaised: false });
  const [codeInput, setCodeInput] = useState("");
  const [codeLoading, setCodeLoading] = useState(false);

  const applyExamByCode = async (code: string) => {
    if (!code) return;
    setCodeLoading(true);
    try {
      const ex = await examService.getExamByCode(code.trim());
      const examData = {
        id: String(ex.id),
        title: ex.title,
        code: ex.code,
        subject: ex.subject ?? '',
        duration: Number(ex.duration ?? 0)
      };
      localStorage.setItem('examData', JSON.stringify(examData));
      localStorage.setItem('examCode', ex.code);
      setExamMeta(examData);
      // Load questions from Neon for this exam id
      try {
        const qs = await questionService.getQuestionsByExamId(Number(ex.id));
        const mapped: Question[] = (qs || []).map((q: any, idx: number) => ({
          id: q.id ?? idx + 1,
          question: q.question_text || q.title || `Question ${idx + 1}`,
          options: Array.isArray(q.options) ? q.options : [],
          correctAnswer: q.correct_answer || q.correctAnswer,
        }));
        setQuestions(mapped);
      } catch (e) {
        console.warn('Failed to load questions from Neon; falling back to localStorage', e);
        try {
          const rawQs = localStorage.getItem('questions');
          const allQs = rawQs ? JSON.parse(rawQs) : [];
          const filtered = Array.isArray(allQs)
            ? allQs.filter((q: any) => String(q.examId) === String(ex.id))
            : [];
          const mappedLocal: Question[] = filtered.map((q: any, idx: number) => ({
            id: idx + 1,
            question: q.questionText || q.title || `Question ${idx + 1}`,
            options: Array.isArray(q.options) ? q.options : [],
            correctAnswer: q.correctAnswer,
          }));
          setQuestions(mappedLocal);
        } catch {}
      }
      // Nudge question refresh listeners
      const q = localStorage.getItem('questions');
      window.dispatchEvent(new StorageEvent('storage', { key: 'questions', newValue: q }));
      toast({ title: 'Exam selected', description: `${ex.title} (${ex.code}) loaded` });
    } catch (e: any) {
      toast({ title: 'Invalid code', description: e?.message || 'Exam not found', variant: 'destructive' });
    } finally {
      setCodeLoading(false);
    }
  };
  const [hasSnapshot, setHasSnapshot] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [studentName, setStudentName] = useState("");
  const mediaStreamRef = useRef<MediaStream | null>(null);
  // Use sessionStorage for multi-tab support (declare early)
  const studentId = sessionStorage.getItem("studentId") || localStorage.getItem("studentId");
  const examCode = sessionStorage.getItem("examCode") || localStorage.getItem("examCode");
  // Pre-exam live streaming: use raw studentId so Proctor and Student match ids
  const pendingSessionId = studentId || null;
  const [preExamLive, setPreExamLive] = useState(false);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [examMeta, setExamMeta] = useState<{ id?: string; title?: string; code?: string; subject?: string; duration?: number } | null>(null);

  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<number>>(new Set());
  const lastViolationRef = useRef<Record<string, number>>({});

  // (moved studentId/examCode declarations above)

  useEffect(() => {
    if (!studentId || !examCode) {
      navigate("/login");
      return;
    }

    // Set student name from sessionStorage or localStorage
    const storedName = sessionStorage.getItem("studentName") || localStorage.getItem("studentName") || `Student ${studentId}`;
    setStudentName(storedName);
    
    // Store in sessionStorage for this tab
    if (studentId) sessionStorage.setItem("studentId", studentId);
    if (examCode) sessionStorage.setItem("examCode", examCode);
    if (storedName) sessionStorage.setItem("studentName", storedName);

    // Load exam metadata and questions for the current exam code
    (async () => {
      try {
        const rawExam = localStorage.getItem("examData");
        const meta = rawExam ? JSON.parse(rawExam) : null;
        setExamMeta(meta);
        if (meta?.duration && Number.isFinite(meta.duration)) {
          setTimeRemaining(meta.duration * 60);
        }

        // Try backend first
        let final: Question[] = [];
        try {
          if (meta?.id) {
            const qs = await questionService.getQuestionsByExamId(Number(meta.id));
            if (Array.isArray(qs) && qs.length > 0) {
              final = qs.map((q: any, idx: number) => ({
                id: q.id ?? idx + 1,
                question: q.question_text || q.questionText || q.title || `Question ${idx + 1}`,
                options: Array.isArray(q.options) ? q.options : (typeof q.options === 'string' ? JSON.parse(q.options || '[]') : []),
              }));
            }
          }
        } catch (error) {
          console.error('Failed to fetch questions from backend:', error);
        }

        // Fallback to localStorage or merge if backend empty
        if (final.length === 0) {
          const rawQs = localStorage.getItem("questions");
          const allQs = rawQs ? JSON.parse(rawQs) : [];
          const filtered = Array.isArray(allQs) && meta?.id
            ? allQs.filter((q: any) => String(q.examId) === String(meta.id))
            : [];
          final = filtered.map((q: any, idx: number) => ({
            id: idx + 1,
            question: q.questionText || q.title || `Question ${idx + 1}`,
            options: Array.isArray(q.options) ? q.options : [],
            correctAnswer: q.correctAnswer,
          }));
        }

        setQuestions(final);
      } catch {}
    })();
  }, [studentId, examCode, navigate]);

  // Always require fresh approval when arriving at pre-exam screen
  useEffect(() => {
    if (!examStarted && studentId) {
      try { localStorage.removeItem(`proctor_approval:${studentId}`); } catch {}
      setIsApproved(false);
    }
  }, [examStarted, studentId]);

  // Refresh questions when localStorage 'questions' changes
  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key !== 'questions') return;
      try {
        const rawExam = localStorage.getItem("examData");
        const meta = rawExam ? JSON.parse(rawExam) : null;
        
        const rawQs = localStorage.getItem("questions");
        const allQs = rawQs ? JSON.parse(rawQs) : [];
        const filtered = Array.isArray(allQs) && meta?.id
          ? allQs.filter((q: any) => String(q.examId) === String(meta.id))
          : [];
        const mapped: Question[] = filtered.map((q: any, idx: number) => ({
          id: idx + 1,
          question: q.questionText || q.title || `Question ${idx + 1}`,
          options: Array.isArray(q.options) ? q.options : [],
        }));
        setQuestions(mapped);
      } catch {}
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  // Listen for proctor approval changes
  useEffect(() => {
    const readApproval = () => {
      if (!studentId) return false;
      return localStorage.getItem(`proctor_approval:${studentId}`) === 'approved';
    };
    setIsApproved(readApproval());
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key !== `proctor_approval:${studentId}` && e.key !== 'proctor_captures') return;
      setIsApproved(readApproval());
      // also if captures updated and belong to this student, set hasSnapshot
      try {
        const captures = JSON.parse(localStorage.getItem('proctor_captures') || '[]');
        const mine = captures.find((c: any) => c.studentId === studentId);
        if (mine) setHasSnapshot(true);
      } catch {}
    };
    window.addEventListener('storage', onStorage);
    // Polling fallback for environments where storage events are unreliable
    const poll = setInterval(() => {
      setIsApproved(readApproval());
    }, 1000);
    return () => {
      window.removeEventListener('storage', onStorage);
      clearInterval(poll);
    };
  }, [studentId]);

  // Auto-start pre-exam live stream once proctor approves (works even if proctor clicked Live instead of Camera)
  useEffect(() => {
    if (!examStarted && isApproved && studentId) {
      setPreExamLive(true);
    }
  }, [isApproved, examStarted, studentId]);

  // Force-start streaming when the exam actually starts (during-exam live)
  useEffect(() => {
    if (examStarted && studentId) {
      try {
        const payload = { action: 'start', studentId, ts: Date.now() };
        localStorage.setItem('proctor_call', JSON.stringify(payload));
        window.dispatchEvent(new StorageEvent('storage', { key: 'proctor_call', newValue: JSON.stringify(payload) }));
      } catch {}
      setPreExamLive(true);

      // Also upsert into proctor_sessions with ACTIVE status and full details
      try {
        const sessionsKey = 'proctor_sessions';
        const sessExisting = JSON.parse(localStorage.getItem(sessionsKey) || '[]');
        const now = new Date().toISOString();
        const displayName = (sessionStorage.getItem('studentName') || localStorage.getItem('studentName')) || (studentId ? `Student ${studentId}` : 'Unknown');
        const email = (sessionStorage.getItem('studentEmail') || localStorage.getItem('studentEmail')) || undefined;
        const code = examCode || (sessionStorage.getItem('examCode') || localStorage.getItem('examCode')) || '';
        const examTitle = (typeof examMeta?.title === 'string' && examMeta.title) || (sessionStorage.getItem('examTitle') || localStorage.getItem('examTitle')) || 'Exam';
        const sid = sessionId || studentId; // ensure non-empty
        const updatedItem = {
          id: sid,
          sessionId: sid,
          studentId: studentId,
          studentName: displayName,
          studentEmail: email,
          examCode: code,
          examName: examTitle,
          status: 'active',
          startedAt: now,
        };
        const filtered = Array.isArray(sessExisting) ? sessExisting.filter((s: any) => s.studentId !== studentId) : [];
        const next = [updatedItem, ...filtered];
        localStorage.setItem(sessionsKey, JSON.stringify(next));
        window.dispatchEvent(new StorageEvent('storage', { key: sessionsKey, newValue: JSON.stringify(next) }));
      } catch {}
    }
  }, [examStarted, studentId]);

  // Listen for proctor live camera request (pre-exam)
  useEffect(() => {
    const onCall = (e: StorageEvent) => {
      if (e.key !== 'proctor_call') return;
      try {
        const payload = JSON.parse((e.newValue as string) || '{}');
        if (payload?.action === 'start' && payload?.studentId && studentId && payload.studentId === studentId) {
          setPreExamLive(true);
        }
      } catch {}
    };
    window.addEventListener('storage', onCall);
    // Polling fallback in case event was missed
    const poll = setInterval(() => {
      try {
        const raw = localStorage.getItem('proctor_call');
        if (!raw) return;
        const payload = JSON.parse(raw);
        if (payload?.action === 'start' && payload?.studentId && studentId && payload.studentId === studentId) {
          // Only react to fresh requests (last 20s)
          if (!payload.ts || Date.now() - Number(payload.ts) < 20000) {
            setPreExamLive(true);
          }
        }
      } catch {}
    }, 1000);
    return () => { window.removeEventListener('storage', onCall); clearInterval(poll); };
  }, [studentId]);

  // Save snapshot to localStorage for Proctor Dashboard
  const handleSnapshot = (dataUrl: string) => {
    // Guard: only one verification snapshot before exam start
    if (!examStarted && hasSnapshot) return;
    try {
      const key = 'proctor_captures';
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      const item = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        dataUrl,
        studentId: studentId || 'unknown',
        studentName,
        studentEmail: (sessionStorage.getItem('studentEmail') || localStorage.getItem('studentEmail')) || null,
        examCode: examCode || 'unknown',
        sessionId: sessionId || pendingSessionId
      };
      const updated = [item, ...existing].slice(0, 100); // cap size
      localStorage.setItem(key, JSON.stringify(updated));
      // Notify other tabs (Proctor Dashboard) using storage event by re-setting
      window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(updated) }));
      // Extra nudge for some browsers: delayed dispatch with url and storageArea
      setTimeout(() => {
        window.dispatchEvent(new StorageEvent('storage', {
          key,
          oldValue: null,
          newValue: JSON.stringify(updated),
          url: window.location.href,
          storageArea: localStorage
        }));
      }, 100);

      // Ensure the Proctor Dashboard sees this student for approval even before exam start
      // Clear any stale approval from a previous attempt and force pending_approval
      try { if (studentId) localStorage.removeItem(`proctor_approval:${studentId}`); } catch {}
      setIsApproved(false);
      try {
        const sessionsKey = 'proctor_sessions';
        const sessExisting = JSON.parse(localStorage.getItem(sessionsKey) || '[]');
        const localId = sessionId || pendingSessionId || (studentId || 'unknown');
        const sessionItem = {
          id: localId,
          sessionId: sessionId || localId,
          studentId: studentId || 'unknown',
          studentName: studentName || (studentId ? `Student ${studentId}` : 'Unknown'),
          studentEmail: (sessionStorage.getItem('studentEmail') || localStorage.getItem('studentEmail')) || undefined,
          examCode: examCode || 'unknown',
          status: 'pending_approval',
          startedAt: item.timestamp,
        };
        const filtered = Array.isArray(sessExisting) ? sessExisting.filter((s: any) => s.studentId !== sessionItem.studentId) : [];
        const sessUpdated = [sessionItem, ...filtered];
        localStorage.setItem(sessionsKey, JSON.stringify(sessUpdated));
        window.dispatchEvent(new StorageEvent('storage', { key: sessionsKey, newValue: JSON.stringify(sessUpdated) }));
      } catch {}
      // Persist to Neon snapshots (optional, does not affect dashboard)
      try {
        if (neonSessionIdRef.current) {
          snapshotService.createSnapshot({
            session_id: neonSessionIdRef.current,
            student_id: studentId || 'unknown',
            student_name: studentName,
            exam_code: examCode || 'unknown',
            image_data: dataUrl,
          }).catch(() => {});
        }
      } catch {}
      setHasSnapshot(true);
      toast({ title: 'Snapshot captured', description: 'Sent to proctor for approval.' });
    } catch (e) {
      console.error('Failed to store snapshot:', e);
    }
  };

  // Timer effect
  useEffect(() => {
    if (!examStarted) return;
    
    const timer = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [examStarted]);

  const handleViolation = (type: string, message: string) => {
    // Debounce duplicate violation types to reduce noisy toasts
    const now = Date.now();
    const last = lastViolationRef.current[type] || 0;
    const COOLDOWN = 15000; // 15s per type
    if (now - last < COOLDOWN) {
      return;
    }
    lastViolationRef.current[type] = now;
    const violation: Violation = {
      timestamp: Date.now(),
      type,
      message,
      severity: type.includes("Multiple") || type.includes("Tab") ? "high" : "medium"
    };
    
    setViolations(prev => [...prev, violation]);

    // Persist violation to localStorage for Proctor Dashboard consumption
    (async () => {
      try {
        const key = 'proctor_violations';
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        const item = {
          id: crypto.randomUUID(),
          studentId: studentId || 'unknown',
          studentName: studentName || (studentId ? `Student ${studentId}` : 'Unknown'),
          examCode: examCode || 'unknown',
          type,
          message,
          timestamp: new Date().toISOString(),
          severity: violation.severity,
          status: 'new' as const,
        };
        const updated = [item, ...existing].slice(0, 200);
        localStorage.setItem(key, JSON.stringify(updated));
        window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(updated) }));
      } catch {}

      // Record violation to Neon if session exists
      if (neonSessionIdRef.current) {
        try {
          await violationService.createViolation({
            session_id: neonSessionIdRef.current,
            student_id: studentId || 'unknown',
            student_name: studentName,
            exam_code: examCode || 'unknown',
            type: type.toLowerCase().replace(/\s+/g, '_'),
            message,
            severity: violation.severity,
            status: 'new',
          });
          await activityService.createActivity({
            session_id: neonSessionIdRef.current,
            activity_type: 'violation',
            description: `Security violation: ${message}`,
            metadata: { type, severity: violation.severity },
          });
        } catch (error) {
          console.error('Failed to record violation to Neon:', error);
        }
      }

      // Auto-terminate exam after 5 high severity violations
      const highSeverityCount = (prev => prev.filter(v => v.severity === "high").length)([
        ...violations,
        violation,
      ]);
      if (highSeverityCount >= 5) {
        if (neonSessionIdRef.current) {
          try {
            await dbSessionService.updateSession(neonSessionIdRef.current, { status: 'terminated', ended_at: new Date().toISOString() });
            await activityService.createActivity({ session_id: neonSessionIdRef.current, activity_type: 'exam_end', description: 'Exam terminated due to violations' });
          } catch {}
        }
        // Update local proctor session status
        try {
          const key = 'proctor_sessions';
          const existing = JSON.parse(localStorage.getItem(key) || '[]');
          const updated = Array.isArray(existing) ? existing.map((s: any) => 
            (s.studentId === (studentId || 'unknown')) 
              ? { ...s, status: 'terminated', endedAt: new Date().toISOString() } 
              : s
          ) : [];
          localStorage.setItem(key, JSON.stringify(updated));
          window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(updated) }));
        } catch {}

        toast({
          title: "Exam Terminated",
          description: "Too many security violations detected. Your exam has been terminated.",
          variant: "destructive",
        });
        setTimeout(() => navigate("/student"), 3000);
      }
    })();
    
    toast({
      title: "Security Alert",
      description: message,
      variant: "destructive",
    });
  };

  const startExam = () => {
    // UI-first: mark exam started immediately
    setExamStarted(true);
    setIsMonitoringActive(true);

    toast({
      title: "Exam Started",
      description: "AI monitoring is now active. Good luck!",
    });

    // Mark exam active for Proctor Dashboard visibility (fast local update)
    try {
      if (studentId) {
        const key = `proctor_exam_active:${studentId}`;
        localStorage.setItem(key, '1');
        // Notify listeners (ProctorSessions) to immediately reflect Active
        window.dispatchEvent(new StorageEvent('storage', { key, newValue: '1' }));
      }
    } catch {}

    // Background: create and update backend sessions without blocking UI
    (async () => {
      try {
        // Try to create real-time session (Supabase)
        const newSessionId = await sessionService.createSession(
          studentName,
          studentId || "unknown",
          examMeta?.title || "Exam"
        );

        setSessionId(newSessionId);

        // Update session to active
        await sessionService.updateSession(newSessionId, { status: 'active' });
        await sessionService.recordActivity(newSessionId, 'exam_start', 'Student started the exam');

        // Also create a backend (Postgres) session to attach answers/violations/activities
        try {
          const created = await dbSessionService.createSession({
            student_name: studentName || (studentId ? `Student ${studentId}` : 'Unknown'),
            student_id: studentId || 'unknown',
            exam_id: examMeta?.id ? Number(examMeta.id) : undefined,
            exam_title: examMeta?.title || examCode || 'Exam',
            status: 'active',
          });
          // Neon/PG returns an object with id; accept string/number
          const pgId = String(created?.id ?? created);
          pgSessionIdRef.current = pgId;
          neonSessionIdRef.current = pgId; // reuse for existing calls that used this ref
        } catch (e) {
          console.warn('Failed to create backend session; answers will not be persisted to DB until available.', e);
        }

        // Persist or update local proctor session for dashboard synchronization
        try {
          const key = 'proctor_sessions';
          const existing = JSON.parse(localStorage.getItem(key) || '[]');
          const sessionItem = {
            id: newSessionId || `local_${Date.now()}`,
            sessionId: newSessionId,
            studentId: studentId || 'unknown',
            studentName: studentName || (studentId ? `Student ${studentId}` : 'Unknown'),
            examCode: examCode || 'unknown',
            status: 'active' as const,
            startedAt: new Date().toISOString(),
          };
          // Replace any existing session for this studentId
          const filtered = Array.isArray(existing) ? existing.filter((s: any) => s.studentId !== sessionItem.studentId) : [];
          const updated = [sessionItem, ...filtered];
          localStorage.setItem(key, JSON.stringify(updated));
          window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(updated) }));
        } catch {}
      } catch (error) {
        // If session creation fails (e.g., Supabase not configured), still keep exam running
        console.error('Failed to start exam session; continuing without backend session:', error);

        toast({
          title: "Exam Started (Limited)",
          description: "Monitoring is active, but session logging is disabled (backend not configured).",
        });

        // Still create a local session record so Proctor Dashboard can see the student
        try {
          const key = 'proctor_sessions';
          const existing = JSON.parse(localStorage.getItem(key) || '[]');
          const localId = `local_${Date.now()}`;
          const sessionItem = {
            id: localId,
            sessionId: localId, // Use local id for WebRTC signaling so Proctor can subscribe
            studentId: studentId || 'unknown',
            studentName: studentName || (studentId ? `Student ${studentId}` : 'Unknown'),
            examCode: examCode || 'unknown',
            status: 'active' as const,
            startedAt: new Date().toISOString(),
          };
          const filtered = Array.isArray(existing) ? existing.filter((s: any) => s.studentId !== sessionItem.studentId) : [];
          const updated = [sessionItem, ...filtered];
          localStorage.setItem(key, JSON.stringify(updated));
          window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(updated) }));
        } catch {}
      }
    })();
  };

  const handleAnswerChange = (questionId: number, answer: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
    // Persist to backend immediately if a PG session exists
    const sid = pgSessionIdRef.current;
    if (sid) {
      const qObj = questions.find(q => q.id === questionId);
      answerService.saveAnswer({
        session_id: sid,
        question_id: questionId,
        answer,
        // @ts-ignore send extra field consumed by backend
        question_text: qObj?.question,
      }).catch(() => {});
    }
  };

  const toggleFlag = (questionId: number) => {
    setFlaggedQuestions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
      }
      return newSet;
    });
  };

  const handleStopExam = async () => {
    if (!window.confirm('Are you sure you want to stop the exam? Your progress will be saved but you cannot resume.')) {
      return;
    }

    const answeredQuestions = Object.keys(answers).length;
    const totalQuestions = questions.length;
    
    if (sessionId) {
      try {
        await sessionService.updateSession(sessionId, { 
          status: 'stopped', 
          ended_at: new Date().toISOString() 
        });
        await sessionService.recordActivity(
          sessionId, 
          'exam_stop', 
          `Exam stopped by student. Answered ${answeredQuestions}/${totalQuestions} questions.`,
          { answeredQuestions, totalQuestions, answers, violations: violations.length }
        );
      } catch (error) {
        console.error('Failed to record exam stop:', error);
      }
    }
    
    setIsMonitoringActive(false);
    stopCameraAndMicrophone();

    // Clear exam active flag
    try {
      if (studentId) {
        const key = `proctor_exam_active:${studentId}`;
        localStorage.removeItem(key);
        window.dispatchEvent(new StorageEvent('storage', { key, newValue: null }));
      }
    } catch {}
    
    toast({
      title: "Exam Stopped",
      description: `Your progress has been saved. Answered ${answeredQuestions}/${totalQuestions} questions.`,
      variant: "default",
    });
    
    setTimeout(() => {
      navigate("/student");
    }, 1500);
  };

  const handleLogout = async () => {
    if (examStarted) {
      if (!window.confirm('Logging out will stop your exam. Are you sure?')) {
        return;
      }
      await handleStopExam();
    } else {
      stopCameraAndMicrophone();
    }

    // Clear session data
    sessionStorage.clear();
    localStorage.removeItem('studentId');
    localStorage.removeItem('studentName');
    localStorage.removeItem('studentEmail');
    localStorage.removeItem('examCode');
    localStorage.removeItem('examData');

    // Clear exam active flag
    try {
      if (studentId) {
        const key = `proctor_exam_active:${studentId}`;
        localStorage.removeItem(key);
        window.dispatchEvent(new StorageEvent('storage', { key, newValue: null }));
      }
    } catch {}
    
    toast({
      title: "Logged Out",
      description: "You have been successfully logged out.",
    });
    
    navigate("/login");
  };

  const handleStopAccess = () => {
    if (!window.confirm("Are you sure you want to stop camera and microphone access?")) {
      return;
    }

    stopCameraAndMicrophone();

    toast({
      title: "Access Stopped",
      description: "Camera and microphone have been stopped.",
      variant: "destructive"
    });
  };

  const stopCameraAndMicrophone = () => {
    // Stop all media tracks from ref
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => {
        track.stop();
        console.log(`Stopped ${track.kind} track from ref`);
      });
      mediaStreamRef.current = null;
    }

    // Stop all video elements and their streams
    const videoElements = document.querySelectorAll('video');
    videoElements.forEach(video => {
      if (video.srcObject) {
        const stream = video.srcObject as MediaStream;
        stream.getTracks().forEach(track => {
          track.stop();
          console.log(`Stopped ${track.kind} track from video element`);
        });
        video.srcObject = null;
      }
    });

    // Stop monitoring to trigger cleanup in components
    setIsMonitoringActive(false);
    
    console.log('All camera and microphone access stopped');

    // Safety: also clear the exam active flag if stopping access while in exam flow
    try {
      if (studentId) {
        const key = `proctor_exam_active:${studentId}`;
        if (localStorage.getItem(key)) {
          localStorage.removeItem(key);
          window.dispatchEvent(new StorageEvent('storage', { key, newValue: null }));
        }
      }
    } catch {}
  };

  const handleSubmitExam = async () => {
    const answeredQuestions = Object.keys(answers).length;
    const totalQuestions = questions.length;
    // Compute correctness-based score when correctAnswer is available
    const correctCount = questions.reduce((acc, q) => acc + (q.correctAnswer && answers[q.id] === q.correctAnswer ? 1 : 0), 0);
    const scorePct = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    
    if (sessionId) {
      try {
        await sessionService.updateSession(sessionId, { 
          status: 'completed', 
          ended_at: new Date().toISOString() 
        });
        await sessionService.recordActivity(
          sessionId, 
          'exam_end', 
          `Exam completed. Answered ${answeredQuestions}/${totalQuestions} questions.`,
          { answeredQuestions, totalQuestions, answers }
        );
      } catch (error) {
        console.error('Failed to record exam completion:', error);
      }
    }
    
    // Save result to localStorage for proctor dashboard
    try {
      const result = {
        id: `result_${Date.now()}`,
        sessionId: pgSessionIdRef.current || sessionId || undefined,
        studentName: studentName || `Student ${studentId}`,
        examName: examMeta?.title || examCode || 'Exam',
        scorePct,
        status: scorePct >= 70 ? 'Passed' : scorePct >= 50 ? 'Under Review' : 'Failed',
        submittedAt: new Date().toISOString()
      };
      
      const existingResults = JSON.parse(localStorage.getItem('proctor_results') || '[]');
      existingResults.push(result);
      localStorage.setItem('proctor_results', JSON.stringify(existingResults));
      console.log('Result saved:', result);
    } catch (error) {
      console.error('Failed to save result:', error);
    }
    
    toast({
      title: "Exam Submitted",
      description: `You answered ${answeredQuestions} out of ${totalQuestions} questions. Score: ${scorePct}%`,
    });

    // Update local proctor session to completed for dashboard synchronization
    try {
      const key = 'proctor_sessions';
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      const updated = Array.isArray(existing)
        ? existing.map((s: any) =>
            (s.studentId === (studentId || 'unknown'))
              ? { ...s, status: 'completed', endedAt: new Date().toISOString() }
              : s
          )
        : [];
      localStorage.setItem(key, JSON.stringify(updated));
      window.dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(updated) }));
    } catch (error) {
      console.error('Failed to update session status:', error);
    }

    // Record final answers snapshot to backend if available
    try {
      const sid = pgSessionIdRef.current;
      if (sid) {
        // push all answers to ensure consistency
        for (const q of questions) {
          const ans = answers[q.id] ?? '';
          await answerService.saveAnswer({
            session_id: sid,
            question_id: q.id,
            answer: ans,
            // @ts-ignore extra field for backend auto-create
            question_text: q.question,
          });
        }
        await dbSessionService.updateSession(sid, { status: 'completed', ended_at: new Date().toISOString() });
        // Save result to localStorage for proctor dashboard
        try {
          const result = {
            id: `result_${Date.now()}`,
            sessionId: sid,
            studentName: studentName || `Student ${studentId}`,
            examName: examMeta?.title || examCode || 'Exam',
            scorePct,
            status: scorePct >= 70 ? 'Passed' : scorePct >= 50 ? 'Under Review' : 'Failed',
            submittedAt: new Date().toISOString()
          };
          
          const existingResults = JSON.parse(localStorage.getItem('proctor_results') || '[]');
          existingResults.push(result);
          localStorage.setItem('proctor_results', JSON.stringify(existingResults));
          console.log('Result saved:', result);
        } catch (error) {
          console.error('Failed to save result:', error);
        }
      }
    } catch {}

    // Stop exam and close WebSocket
    setExamStarted(false);
    setIsMonitoringActive(false);
    stopCameraAndMicrophone();
    console.log('[StudentExam] Exam ended, WebSocket will close');
    
    // Simulate submission delay
    setTimeout(() => {
      navigate("/student");
    }, 2000);

    // Clear exam active flag
    try {
      if (studentId) {
        const key = `proctor_exam_active:${studentId}`;
        localStorage.removeItem(key);
        window.dispatchEvent(new StorageEvent('storage', { key, newValue: null }));
      }
    } catch {}
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const getTimeColor = () => {
    if (timeRemaining < 300) return "text-red-500"; // Less than 5 minutes
    if (timeRemaining < 900) return "text-orange-500"; // Less than 15 minutes
    return "text-green-500";
  };

  const currentQ = questions[currentQuestion] || null;
  const progress = questions.length > 0 ? ((currentQuestion + 1) / questions.length) * 100 : 0;
  const answeredCount = Object.keys(answers).length;

  if (!examStarted) {
    const canStartFace = precheckState.faceCount === 1 && !precheckState.cameraError && precheckState.status !== 'loading';
    const canStartAll = canStartFace && hasSnapshot && isApproved;
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6 student-bg rounded-xl">
        {/* Hidden pre-exam live streaming to proctor when requested */}
        <div style={{ display: 'none' }} aria-hidden>
          <StudentVideoStream
            sessionId={preExamLive ? pendingSessionId : null}
            studentId={studentId}
            isExamActive={preExamLive}
          />
        </div>
        {/* Logout Button for Pre-Exam Screen */}
        <div className="flex justify-end mb-4">
          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            className="border-red-500 text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Logout
          </Button>
        </div>
        
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">Ready to Begin</h1>
          <p className="text-muted-foreground">
            Click start when you're ready to begin your proctored exam
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <Input
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Enter exam code (e.g., 12PY)"
              className="w-48"
            />
            <Button size="sm" onClick={() => applyExamByCode(codeInput)} disabled={codeLoading}>
              {codeLoading ? 'Loading…' : 'Load Exam'}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* AI Monitoring Components */}
          <div className="space-y-4 glass-3d tilt p-2 rounded-lg">
            {/* Activate camera preview before exam start with Face Mesh */}
            <FaceMeshDetection 
              onViolation={handleViolation} 
              isActive={true}
              mode="verification"
              sessionId={sessionId}
              onStateChange={(s) => {
                setPrecheckState(s);
                setCurrentFaceState({
                  faceCount: s.faceCount,
                  eyeGazeDirection: s.eyeGazeDirection,
                  isTalking: s.isTalking,
                  eyebrowsRaised: s.eyebrowsRaised
                });
              }}
              onSnapshot={handleSnapshot}
            />
          </div>
          
          <div className="space-y-4 glass-3d tilt p-3 rounded-lg">
            <BehaviorAnalysis onViolation={handleViolation} isActive={false} />
          </div>
          
          <div className="space-y-4 glass-3d tilt p-3 rounded-lg">
            <SecurityMonitor onViolation={handleViolation} isActive={false} />
          </div>
        </div>
        <Alert>
          <Eye className="h-4 w-4" />
          <AlertDescription>
            {precheckState.cameraError
              ? `Camera error: ${precheckState.cameraError}`
              : precheckState.faceCount === 0
                ? 'Face not detected. Please align your face in the frame to start.'
                : precheckState.faceCount > 1
                  ? 'Cannot start: multiple faces detected.'
                  : 'Face check passed.'}
            {hasSnapshot ? ' Snapshot captured.' : ' Waiting for snapshot...'}
            {isApproved ? ' Proctor approved.' : ' Waiting for proctor approval...'}
          </AlertDescription>
        </Alert>

        <div className="flex flex-col items-center justify-center gap-2">
          <Button size="lg" disabled={!canStartAll} onClick={startExam} className="btn-3d px-8">
            Start Exam
          </Button>
          {!canStartAll && (
            <div className="text-sm text-muted-foreground">
              {!canStartFace && <div>Ensure exactly one face is visible.</div>}
              {!hasSnapshot && <div>Snapshot not captured yet.</div>}
              {!isApproved && <div>Awaiting proctor approval.</div>}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hidden live streaming component to send camera to proctor (pre-exam and during exam) */}
      <div style={{ display: 'none' }} aria-hidden>
        <StudentVideoStream
          sessionId={(examStarted ? (sessionId || studentId) : (sessionId || (preExamLive ? pendingSessionId : null)))}
          studentId={studentId}
          isExamActive={examStarted || preExamLive}
        />
      </div>
      {/* Header */}
      <div className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="font-bold">{examMeta?.title || 'Exam'}</h1>
              <p className="text-sm text-muted-foreground">
                Student: {studentId} | Code: {examCode}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Stop Exam Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleStopExam}
              className="border-orange-500 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950"
            >
              <StopCircle className="h-4 w-4 mr-2" />
              Stop Exam
            </Button>
            
            {/* Stop Access Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleStopAccess}
              className="border-purple-500 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950"
            >
              <Power className="h-4 w-4 mr-2" />
              Stop Access
            </Button>
            
            {/* Logout Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="border-red-500 text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
            <div className="text-right">
              <div className={`text-lg font-mono font-bold ${getTimeColor()}`}>
                {formatTime(timeRemaining)}
              </div>
              <div className="text-xs text-muted-foreground">Time Remaining</div>
            </div>
            
            <div className="text-right">
              <div className="text-lg font-bold">
                {answeredCount}/{questions.length}
              </div>
              <div className="text-xs text-muted-foreground">Answered</div>
            </div>
            
            {violations.length > 0 && (
              <Badge variant="destructive">
                {violations.length} Violation{violations.length !== 1 ? 's' : ''}
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div className="flex">
        {/* Main Exam Content */}
        <div className="flex-1 p-6">
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Progress */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>
                  {questions.length > 0 ? (
                    <>Question {currentQuestion + 1} of {questions.length}</>
                  ) : (
                    <>No questions available</>
                  )}
                </span>
                <span>{Math.round(progress)}% Complete</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>

            {/* Question Card */}
            {currentQ ? (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">
                      Question {currentQ.id}
                    </CardTitle>
                    <Button
                      variant={flaggedQuestions.has(currentQ.id) ? "default" : "outline"}
                      size="sm"
                      onClick={() => toggleFlag(currentQ.id)}
                    >
                      <Flag className="h-4 w-4 mr-1" />
                      {flaggedQuestions.has(currentQ.id) ? "Flagged" : "Flag"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="text-lg">{currentQ.question}</div>
                  
                  <RadioGroup
                    value={answers[currentQ.id] || ""}
                    onValueChange={(value) => handleAnswerChange(currentQ.id, value)}
                  >
                    {currentQ.options.map((option, index) => (
                      <div key={index} className="flex items-center space-x-2">
                        <RadioGroupItem value={option} id={`q${currentQ.id}-${index}`} />
                        <Label htmlFor={`q${currentQ.id}-${index}`} className="flex-1 cursor-pointer">
                          {option}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </CardContent>
               </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">No questions available</CardTitle>
                  <CardDescription>
                    This exam has no questions yet. Please contact your instructor or try again later.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="outline" onClick={() => navigate('/student')}>Back</Button>
                </CardContent>
              </Card>
            )}

            {/* Navigation */}
            {questions.length > 0 && (
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                onClick={() => setCurrentQuestion(prev => Math.max(0, prev - 1))}
                disabled={currentQuestion === 0}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
              </Button>

              <div className="flex items-center gap-2">
                {questions.map((_, index) => (
                  <Button
                    key={index}
                    variant={index === currentQuestion ? "default" : answers[questions[index].id] ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => setCurrentQuestion(index)}
                    className="w-8 h-8 p-0"
                  >
                    {index + 1}
                    {flaggedQuestions.has(questions[index].id) && (
                      <Flag className="h-3 w-3 absolute -top-1 -right-1" />
                    )}
                  </Button>
                ))}
              </div>

              {currentQuestion === questions.length - 1 ? (
                <Button onClick={handleSubmitExam} className="bg-green-600 hover:bg-green-700">
                  <Send className="h-4 w-4 mr-1" />
                  Submit Exam
                </Button>
              ) : (
                <Button
                  onClick={() => setCurrentQuestion(prev => Math.min(questions.length - 1, prev + 1))}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              )}
            </div>
            )}
          </div>
        </div>

        {/* AI Monitoring Sidebar - Enhanced */}
        <div className="w-96 border-l bg-gradient-to-b from-muted/30 to-muted/10 p-4 space-y-4 overflow-y-auto">
          <div className="text-center">
            <h3 className="font-semibold mb-2 text-lg">🛡️ AI Monitoring</h3>
            <div className="flex items-center justify-center gap-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse shadow-lg shadow-green-500/50"></div>
              <span className="text-sm text-muted-foreground font-medium">Active</span>
            </div>
          </div>

          <div className="space-y-3">
            {/* Start WebRTC camera streaming while exam is active */}
            <StudentVideoStream sessionId={sessionId} studentId={studentId} isExamActive={examStarted} />
            
            {/* Advanced Warning System */}
            <AdvancedWarningSystem 
              violations={violations} 
              currentState={currentFaceState}
              maxViolations={5}
            />
            
            {/* Face Mesh Detection with advanced tracking */}
            <FaceMeshDetection 
              onViolation={handleViolation} 
              isActive={isMonitoringActive} 
              sessionId={sessionId} 
              onSnapshot={handleSnapshot}
              onStateChange={(s) => {
                setCurrentFaceState({
                  faceCount: s.faceCount,
                  eyeGazeDirection: s.eyeGazeDirection,
                  isTalking: s.isTalking,
                  eyebrowsRaised: s.eyebrowsRaised
                });
              }}
              // Capture a snapshot every 3 seconds for live monitoring
              captureIntervalMs={3000}
            />
            <BehaviorAnalysis onViolation={handleViolation} isActive={isMonitoringActive} />
            <SecurityMonitor onViolation={handleViolation} isActive={isMonitoringActive} />
          </div>
        </div>
      </div>
    </div>
  );
}
;

export default StudentExam;