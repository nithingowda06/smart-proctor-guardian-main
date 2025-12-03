import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  Camera, 
  Mic, 
  Monitor, 
  Shield, 
  CheckCircle, 
  AlertTriangle, 
  Clock,
  Eye,
  Brain,
  Lock
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { sessionService } from "@/services/sessionService";
import { examService, questionService } from "@/services/databaseService";
import StudentVideoStream from "@/components/LiveStreaming/StudentVideoStream";

interface SystemCheckResult {
  name: string;
  status: "checking" | "passed" | "failed";
  description: string;
  icon: React.ComponentType<any>;
}

const StudentPortal = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState<"welcome" | "permission-request" | "system-check" | "ready">("welcome");
  const [systemChecks, setSystemChecks] = useState<SystemCheckResult[]>([
    { name: "Camera Access", status: "checking", description: "Checking camera permissions", icon: Camera },
    { name: "Microphone Access", status: "checking", description: "Checking microphone permissions", icon: Mic },
    { name: "Screen Share", status: "checking", description: "Checking screen sharing capabilities", icon: Monitor },
    { name: "Network Connection", status: "checking", description: "Testing connection stability", icon: Shield },
  ]);
  const [currentCheckIndex, setCurrentCheckIndex] = useState(0);
  const [allChecksPassed, setAllChecksPassed] = useState(false);
  const [showPermissionDialog, setShowPermissionDialog] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement>(null);
  const [sessionId, setSessionId] = useState<string | null>(localStorage.getItem("sessionId"));
  const [proctorCallActive, setProctorCallActive] = useState(false);

  // Prefer sessionStorage (tab-specific) but fallback to localStorage
  const examCode = sessionStorage.getItem("examCode") || localStorage.getItem("examCode");
  const rawExamData = sessionStorage.getItem("examData") || localStorage.getItem("examData") || "{}";
  const examData = JSON.parse(rawExamData);
  const [questionCount, setQuestionCount] = useState<number>(0);
  const [durationMinutes, setDurationMinutes] = useState<number>(examData?.duration || 120);
  const [examMeta, setExamMeta] = useState<{ id?: number|string; title?: string; subject?: string; duration?: number; code?: string } | null>(examData || null);
  const studentId = localStorage.getItem("studentId");

  useEffect(() => {
    if (!examCode) {
      navigate("/login");
    }
  }, [examCode, navigate]);

  // Listen for proctor call to start/stop live camera even before exam
  useEffect(() => {
    const handleCall = (raw?: string | null) => {
      try {
        const payload = raw ? JSON.parse(raw) : JSON.parse(localStorage.getItem('proctor_call') || 'null');
        if (!payload || payload.studentId !== studentId) return;
        if (payload.action === 'start') setProctorCallActive(true);
        if (payload.action === 'stop') setProctorCallActive(false);
      } catch {}
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'proctor_call') handleCall(e.newValue);
    };
    window.addEventListener('storage', onStorage);
    // Check existing value on mount (in case same-tab set)
    handleCall(null);
    return () => window.removeEventListener('storage', onStorage);
  }, [studentId]);

  // Ensure exam metadata and question count are fresh for the current examCode
  useEffect(() => {
    (async () => {
      try {
        if (!examCode) return;

        // Always fetch latest meta for the current code to avoid stale storage
        const resp = await examService.getExamByCode(examCode);
        const meta = resp
          ? { id: resp.id, title: resp.title, subject: resp.subject, duration: resp.duration, code: resp.code }
          : null;

        if (meta) {
          setExamMeta(meta);
          setDurationMinutes(Number(meta.duration || 0));
          try {
            sessionStorage.setItem("examData", JSON.stringify(meta));
            localStorage.setItem("examData", JSON.stringify(meta));
          } catch {}

          // Prefer backend for questions; if zero, also check local fallback
          try {
            const qs = await questionService.getQuestionsByExamId(Number(meta.id));
            let count = Array.isArray(qs) ? qs.length : 0;
            if (count === 0) {
              try {
                const rawQs = localStorage.getItem("questions");
                const allQs = rawQs ? JSON.parse(rawQs) : [];
                const filtered = Array.isArray(allQs)
                  ? allQs.filter((q: any) => String(q.examId) === String(meta.id))
                  : [];
                count = Math.max(count, filtered.length);
              } catch {}
            }
            setQuestionCount(count);
          } catch (err) {
            // Fallback to localStorage if backend not available
            try {
              const rawQs = localStorage.getItem("questions");
              const allQs = rawQs ? JSON.parse(rawQs) : [];
              const filtered = Array.isArray(allQs)
                ? allQs.filter((q: any) => String(q.examId) === String(meta.id))
                : [];
              setQuestionCount(filtered.length);
            } catch {}
          }
        }
      } catch (e) {
        console.error("Failed to refresh exam data:", e);
      }
    })();
  }, [examCode]);

  // Attach/detach the camera stream to the inline preview
  useEffect(() => {
    const vid = cameraVideoRef.current;
    if (!vid) return;
    if (cameraStream) {
      try {
        vid.srcObject = cameraStream;
        vid.play().catch(() => {});
      } catch {}
    } else {
      try {
        (vid as HTMLVideoElement & { srcObject: MediaStream | null }).srcObject = null;
      } catch {}
    }
  }, [cameraStream]);

  // Recompute question count when questions change in localStorage or when examMeta is updated
  useEffect(() => {
    const recomputeFromLocal = () => {
      try {
        if (!examMeta?.id) return;
        const rawQs = localStorage.getItem("questions");
        const allQs = rawQs ? JSON.parse(rawQs) : [];
        const filtered = Array.isArray(allQs)
          ? allQs.filter((q: any) => String(q.examId) === String(examMeta.id))
          : [];
        setQuestionCount(filtered.length);
      } catch {}
    };

    recomputeFromLocal();
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'questions') recomputeFromLocal();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [examMeta?.id]);

  const requestPermissions = () => {
    setShowPermissionDialog(true);
  };

  const handlePermissionGranted = async () => {
    try {
      // Request camera permission first
      const videoStream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 1280, height: 720 } 
      });
      videoStream.getTracks().forEach(track => track.stop());
      
      // Request microphone permission
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStream.getTracks().forEach(track => track.stop());
      
      setShowPermissionDialog(false);
      runSystemChecks();

      // Ensure a pending session exists in backend so we can attach system checks
      // Use existing sessionId if already created; otherwise create a new one.
      try {
        if (!sessionId && examData?.title) {
          (async () => {
            try {
              const sId = await sessionService.createSession(
                localStorage.getItem("studentName") || "Student",
                localStorage.getItem("studentId") || "unknown",
                examData.title
              );
              setSessionId(sId);
              localStorage.setItem("sessionId", sId);
              // Mark session as waiting
              await sessionService.updateSession(sId, { status: 'waiting' });
            } catch (e) {
              // Non-fatal: continue without backend if not configured
              console.error("Failed to create pending session:", e);
            }
          })();
        }
      } catch (e) {
        // Non-fatal: continue without backend if not configured
        console.error("Failed to create pending session:", e);
      }
    } catch (error) {
      console.error("Permission request failed:", error);
      toast({
        title: "Permission Denied",
        description: "Camera and microphone access are required to proceed with the exam.",
        variant: "destructive",
      });
    }
  };

  const handlePermissionDenied = () => {
    setShowPermissionDialog(false);
    toast({
      title: "Permissions Required",
      description: "Camera and microphone access are required to proceed with the exam.",
      variant: "destructive",
    });
  };

  const runSystemChecks = async () => {
    setCurrentStep("system-check");
    // Work on a local copy to avoid stale state when computing final results
    const results = systemChecks.map((c) => ({ ...c, status: "checking" as const }));
    setSystemChecks(results);

    for (let i = 0; i < results.length; i++) {
      setCurrentCheckIndex(i);
      const check = results[i];

      let passed = false;

      try {
        switch (check.name) {
          case "Camera Access":
            try {
              // Request camera and show live preview
              const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
                audio: false
              });
              setCameraStream(stream);
              // Wait for the video element to start playing
              await new Promise<void>((resolve, reject) => {
                const vid = cameraVideoRef.current;
                if (!vid) return resolve();
                const onPlaying = () => {
                  vid.removeEventListener('playing', onPlaying);
                  resolve();
                };
                const onError = () => {
                  vid.removeEventListener('error', onError);
                  resolve();
                };
                vid.addEventListener('playing', onPlaying, { once: true });
                vid.addEventListener('error', onError, { once: true });
                // Fallback timeout in case events don't fire
                setTimeout(() => resolve(), 1500);
              });
              passed = true; // We got a stream and preview attempted to play
            } catch (error) {
              console.error("Camera access failed:", error);
              passed = false;
            }
            break;
            
          case "Microphone Access":
            try {
              const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              stream.getTracks().forEach(track => track.stop());
              passed = true;
            } catch (error) {
              console.error("Microphone access failed:", error);
              passed = false;
            }
            break;
            
          case "Screen Share":
            try {
              if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
                // Test if screen sharing is available (don't actually start it)
                passed = true;
              } else {
                passed = false;
              }
            } catch (error) {
              console.error("Screen sharing not supported:", error);
              passed = false;
            }
            break;
            
          case "Network Connection":
            try {
              // Test network connectivity
              passed = navigator.onLine;
            } catch (error) {
              console.error("Network check failed:", error);
              passed = navigator.onLine;
            }
            break;
            
          default:
            passed = true;
        }
        
        // Add small delay for user experience
        await new Promise(resolve => setTimeout(resolve, 200));
        
      } catch (error) {
        console.error(`System check failed for ${check.name}:`, error);
        passed = false;
      }
      
      // Update local results and sync to state
      results[i] = { ...results[i], status: passed ? "passed" : "failed" };
      setSystemChecks([...results]);

      // Persist each system check result as an activity (if session exists)
      if (sessionId) {
        try {
          sessionService
            .recordActivity(
              sessionId,
              'system_check',
              `${check.name} ${passed ? 'passed' : 'failed'}`,
              { check: check.name, passed }
            )
            .catch((e) => {
              console.error('Failed to persist system check:', e);
            });
        } catch (e) {
          console.error('Failed to persist system check:', e);
        }
      }

      // If we just finished the camera check, stop the preview stream before proceeding
      if (check.name === "Camera Access" && cameraStream) {
        try {
          cameraStream.getTracks().forEach(t => t.stop());
        } finally {
          setCameraStream(null);
        }
      }
      
      if (!passed) {
        toast({
          title: "System Check Failed",
          description: `${check.name} check failed. Please ensure proper permissions and try again.`,
          variant: "destructive",
        });
      }
    }
    // Ensure progress bar shows completion
    setCurrentCheckIndex(results.length - 1);

    const allPassed = results.every(check => check.status === "passed");
    setAllChecksPassed(allPassed);

    // Baseline risk metric (low risk if all checks passed)
    if (sessionId) {
      try {
        const baseline = allPassed ? 5 : 20; // simple baseline
        await sessionService.recordRiskMetric(sessionId, { overall_score: baseline });
      } catch (e) {
        console.error('Failed to record baseline risk metric:', e);
      }
    }

    if (allPassed) {
      // Stop camera stream tidy-up before navigating
      if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
        setCameraStream(null);
      }
      setCurrentStep("ready");
      toast({
        title: "System Check Complete",
        description: "All checks passed. You're ready to start the exam.",
      });
      // Auto-navigate to the exam after a brief pause
      setTimeout(() => {
        startExam();
      }, 1000);
    } else {
      toast({
        title: "System Check Incomplete",
        description: "Some checks failed. Please grant permissions and retry.",
        variant: "destructive",
      });
    }
  };

  const startExam = () => {
    navigate("/student/exam");
  };

  const retryChecks = () => {
    setSystemChecks(prev => prev.map(check => ({ ...check, status: "checking" })));
    setCurrentCheckIndex(0);
    setAllChecksPassed(false);
    requestPermissions();
  };

  const getStatusIcon = (status: SystemCheckResult["status"]) => {
    switch (status) {
      case "checking":
        return <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent" />;
      case "passed":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "failed":
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
    }
  };

  const getStatusColor = (status: SystemCheckResult["status"]) => {
    switch (status) {
      case "checking": return "secondary";
      case "passed": return "default";
      case "failed": return "destructive";
    }
  };

  if (currentStep === "welcome") {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        {/* Hidden/live streaming when proctor calls */}
        {proctorCallActive && (
          <div className="hidden">
            <StudentVideoStream sessionId={sessionId} studentId={studentId} isExamActive={true} />
          </div>
        )}
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">Welcome to Your Exam</h1>
          <p className="text-muted-foreground mb-2">
            <strong>{examMeta?.title || examData.title || "Unknown Exam"}</strong> - {examMeta?.subject || examData.subject || "General"}
          </p>
          <p className="text-sm text-muted-foreground">
            Exam Code: <strong>{examCode}</strong>
          </p>
        </div>

        {/* Exam Information */}
        <Card className="glass-3d tilt">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="icon-3d"><Shield className="h-5 w-5 text-primary" /></span>
              Exam Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 rounded-lg glass-3d tilt">
                <div className="icon-3d mx-auto mb-2"><Clock className="h-5 w-5 text-primary" /></div>
                <div className="font-semibold">Duration</div>
                <div className="text-sm text-muted-foreground">{durationMinutes} {durationMinutes === 1 ? 'minute' : 'minutes'}</div>
              </div>
              <div className="text-center p-4 rounded-lg glass-3d tilt">
                <div className="icon-3d mx-auto mb-2"><Brain className="h-5 w-5 text-primary" /></div>
                <div className="font-semibold">Questions</div>
                <div className="text-sm text-muted-foreground">{questionCount} {questionCount === 1 ? 'question' : 'questions'}</div>
              </div>
              <div className="text-center p-4 rounded-lg glass-3d tilt">
                <div className="icon-3d mx-auto mb-2"><Lock className="h-5 w-5 text-primary" /></div>
                <div className="font-semibold">Security</div>
                <div className="text-sm text-muted-foreground">AI Proctored</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Proctoring Information */}
        <Card className="glass-3d tilt">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="icon-3d"><Eye className="h-5 w-5 text-primary" /></span>
              AI Proctoring Features
            </CardTitle>
            <CardDescription>
              This exam uses advanced AI monitoring to ensure academic integrity
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <span className="icon-3d mt-0.5"><Camera className="h-5 w-5 text-primary" /></span>
                <div>
                  <div className="font-medium">Face Detection</div>
                  <div className="text-sm text-muted-foreground">
                    Continuous monitoring of your presence and identity
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="icon-3d mt-0.5"><Brain className="h-5 w-5 text-primary" /></span>
                <div>
                  <div className="font-medium">Behavior Analysis</div>
                  <div className="text-sm text-muted-foreground">
                    AI analysis of focus patterns and suspicious activities
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="icon-3d mt-0.5"><Monitor className="h-5 w-5 text-primary" /></span>
                <div>
                  <div className="font-medium">Screen Monitoring</div>
                  <div className="text-sm text-muted-foreground">
                    Detection of tab switching and unauthorized applications
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="icon-3d mt-0.5"><Shield className="h-5 w-5 text-primary" /></span>
                <div>
                  <div className="font-medium">Security Enforcement</div>
                  <div className="text-sm text-muted-foreground">
                    Fullscreen mode and copy/paste restrictions
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Important Notes */}
        <Alert className="note-3d">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <strong>Important:</strong> Before starting, ensure you're in a quiet, well-lit environment with a stable internet connection. 
            Position your camera to clearly show your face and workspace.
          </AlertDescription>
        </Alert>

        {/* Start Button */}
        <div className="flex justify-center">
          <Button onClick={requestPermissions} size="lg" className="px-8 btn-3d">
            Begin System Check
          </Button>
        </div>

        {/* Permission Dialog */}
        <Dialog open={showPermissionDialog} onOpenChange={setShowPermissionDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Permission Required
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="text-sm">
                To proceed, your browser will ask for permissions. Please click Allow.
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-primary" />
                  <span className="text-sm"><strong>Camera:</strong> Monitor your presence and identity</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mic className="h-4 w-4 text-primary" />
                  <span className="text-sm"><strong>Microphone:</strong> Detect audio anomalies</span>
                </div>
              </div>
              <div className="text-sm text-muted-foreground">
                To ensure exam security and integrity, we need access to your camera and microphone for AI proctoring.
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={handlePermissionDenied}>
                Cancel
              </Button>
              <Button onClick={handlePermissionGranted}>
                Grant Permissions
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  if (currentStep === "system-check") {
    return (
      <div className="p-6 max-w-2xl mx-auto space-y-6">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">System Check</h1>
          <p className="text-muted-foreground">
            Verifying your system meets the requirements for proctored assessment
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>System Requirements Check</CardTitle>
            <CardDescription>
              Please wait while we verify your system configuration
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {systemChecks.map((check, index) => (
              <div key={check.name} className="p-3 border rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <check.icon className="h-5 w-5 text-primary" />
                    <div>
                      <div className="font-medium">{check.name}</div>
                      <div className="text-sm text-muted-foreground">{check.description}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getStatusIcon(check.status)}
                    <Badge variant={getStatusColor(check.status)}>
                      {check.status === "checking" && index === currentCheckIndex ? "Checking..." : 
                       check.status === "passed" ? "Passed" : 
                       check.status === "failed" ? "Failed" : "Pending"}
                    </Badge>
                  </div>
                </div>

                {/* Inline camera preview when Camera Access is the active check */}
                {check.name === 'Camera Access' && index === currentCheckIndex && (
                  <div className="mt-3">
                    <div className="text-xs text-muted-foreground mb-2">Live preview</div>
                    <video
                      ref={cameraVideoRef}
                      className="w-full h-40 object-cover rounded-md border"
                      autoPlay
                      muted
                      playsInline
                    />
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-center">
          <Progress value={(currentCheckIndex + 1) / systemChecks.length * 100} className="w-full max-w-md" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div className="text-center mb-8">
        <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
        <h1 className="text-3xl font-bold mb-2">System Check Complete</h1>
        <p className="text-muted-foreground">
          All requirements verified. You're ready to start your exam.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ready to Begin</CardTitle>
          <CardDescription>
            Your system has passed all security and technical requirements
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {systemChecks.map((check) => (
              <div key={check.name} className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">{check.name}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          <strong>Final Reminder:</strong> Once you start the exam, AI monitoring will begin immediately. 
          Any violations may result in exam termination.
        </AlertDescription>
      </Alert>

      <div className="flex gap-4 justify-center">
        <Button variant="outline" onClick={requestPermissions}>
          Re-run Checks
        </Button>
        <Button onClick={startExam} size="lg" className="px-8">
          Start Exam
        </Button>
      </div>
    </div>
  );
};

export default StudentPortal;