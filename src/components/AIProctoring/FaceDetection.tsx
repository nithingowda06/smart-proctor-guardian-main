import { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as blazeface from '@tensorflow-models/blazeface';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Eye, AlertTriangle, CheckCircle, Users } from 'lucide-react';
import { sessionService } from '@/services/sessionService';

interface FaceDetectionProps {
  onViolation: (type: string, message: string) => void;
  isActive: boolean;
  sessionId?: string | null;
  onStateChange?: (state: { status: 'loading' | 'active' | 'violation' | 'normal'; faceCount: number; cameraError?: string | null }) => void;
  onSnapshot?: (dataUrl: string) => void;
  // When mode is 'verification', take only a single snapshot once a single face is confirmed, then never again
  mode?: 'verification' | 'monitoring';
  // Optional: when in monitoring mode, periodically capture snapshots at this interval (ms)
  captureIntervalMs?: number;
}

interface Detection {
  timestamp: number;
  faceCount: number;
  confidence: number;
  violations: string[];
}

export const FaceDetection = ({ onViolation, isActive, sessionId, onStateChange, onSnapshot, mode = 'monitoring', captureIntervalMs }: FaceDetectionProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [model, setModel] = useState<blazeface.BlazeFaceModel | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [currentStatus, setCurrentStatus] = useState<'loading' | 'active' | 'violation' | 'normal'>('loading');
  const [faceCount, setFaceCount] = useState(0);
  const [lastViolationTime, setLastViolationTime] = useState(0);
  const lastTypeTimeRef = useRef<Record<string, number>>({});
  const noFaceStreakRef = useRef(0);
  const multiFaceStreakRef = useRef(0);
  const singleFaceStreakRef = useRef(0);
  const VIOLATION_STREAK = 8; // require ~8 consecutive frames (~0.5s at 15fps)
  const CLEAR_STREAK = 8; // require consistent single-face to clear status
  const TYPE_COOLDOWN_MS = 15000; // don't emit same type more often than every 15s
  const [cameraError, setCameraError] = useState<string | null>(null);
  const animationFrameRef = useRef<number>();
  const [hasCapturedInitial, setHasCapturedInitial] = useState(false);
  const capturedOnceRef = useRef(false);
  const lastFrameRef = useRef<number>(0);
  const targetIntervalMs = 66; // ~15 FPS
  const periodicCaptureTimerRef = useRef<number | null>(null);

  // Capture current frame from canvas; optionally download and log
  const captureSnapshot = async (download: boolean = false) => {
    if (!canvasRef.current) throw new Error('Canvas not ready');
    const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.92);

    if (download) {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `snapshot_${new Date().toISOString()}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    if (sessionId) {
      try {
        // Upload to Supabase Storage and persist DB record
        const url = await sessionService.saveSnapshot(sessionId, dataUrl);
        // Also record activity with the storage URL (avoid bloating DB with base64)
        await sessionService.recordActivity(
          sessionId,
          'camera_change',
          'Snapshot captured',
          { storage_url: url }
        );
      } catch (error) {
        console.error('Failed to log snapshot activity:', error);
      }
    }

    // Notify parent
    if (onSnapshot) {
      try { onSnapshot(dataUrl); } catch {}
    }

    return dataUrl;
  };

  useEffect(() => {
    const initializeModel = async () => {
      try {
        // Prefer WebGL backend for better performance
        try {
          await tf.setBackend('webgl');
        } catch (_) {
          // fallback silently
        }
        await tf.ready();
        console.log('Loading BlazeFace model...');
        const loadedModel = await blazeface.load();
        setModel(loadedModel);
        setIsLoading(false);
        console.log('BlazeFace model loaded successfully');

        // Warm up the model with a dummy tensor to avoid first-frame jank
        try {
          const warmup = tf.zeros([128, 128, 3]) as tf.Tensor3D;
          await loadedModel.estimateFaces(warmup, false);
          warmup.dispose();
        } catch {}
      } catch (error) {
        console.error('Error loading model:', error);
        setIsLoading(false);
      }
    };

    initializeModel();
  }, []);

  useEffect(() => {
    if (!isActive || !model) return;

    const startDetection = async () => {
      try {
        setCameraError(null);
        console.log('Requesting camera access...');
        
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            width: { ideal: 320 },
            height: { ideal: 240 },
            frameRate: { ideal: 15, max: 20 },
            facingMode: 'user'
          } 
        });
        
        console.log('Camera access granted');
        
        // Update camera status in real-time
        if (sessionId) {
          try {
            await sessionService.updateCameraStatus(sessionId, 'granted');
          } catch (error) {
            console.error('Failed to update camera status:', error);
          }
        }
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          setCurrentStatus('active');
          if (onStateChange) onStateChange({ status: 'active', faceCount: 0, cameraError: null });
          detectFaces();
        }
      } catch (error) {
        console.error('Error accessing camera:', error);
        let errorMessage = 'Camera access denied. Please allow camera permissions and refresh the page.';
        
        if (error instanceof Error) {
          if (error.name === 'NotAllowedError') {
            errorMessage = 'Camera permission denied. Please allow camera access and refresh the page.';
          } else if (error.name === 'NotFoundError') {
            errorMessage = 'No camera found. Please connect a camera and refresh the page.';
          } else if (error.name === 'NotReadableError') {
            errorMessage = 'Camera is already in use by another application.';
          }
        }
        
        setCameraError(errorMessage);
        setCurrentStatus('violation');
        if (onStateChange) onStateChange({ status: 'violation', faceCount: 0, cameraError: errorMessage });
        
        // Update camera status in real-time
        if (sessionId) {
          try {
            await sessionService.updateCameraStatus(sessionId, 'denied');
          } catch (error) {
            console.error('Failed to update camera status:', error);
          }
        }
      }
    };

    startDetection();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, [isActive, model]);

  // Periodic snapshot capture for live monitoring
  useEffect(() => {
    const shouldCapture = isActive && mode === 'monitoring' && !!captureIntervalMs && captureIntervalMs > 0;
    if (!shouldCapture) {
      if (periodicCaptureTimerRef.current) {
        window.clearInterval(periodicCaptureTimerRef.current);
        periodicCaptureTimerRef.current = null;
      }
      return;
    }
    // Clamp interval to sane bounds (1s min, 10s max)
    const interval = Math.min(10000, Math.max(1000, captureIntervalMs!));
    periodicCaptureTimerRef.current = window.setInterval(() => {
      // Best-effort capture; ignore errors
      captureSnapshot(false).catch(() => {});
    }, interval);

    return () => {
      if (periodicCaptureTimerRef.current) {
        window.clearInterval(periodicCaptureTimerRef.current);
        periodicCaptureTimerRef.current = null;
      }
    };
  }, [isActive, mode, captureIntervalMs]);

  const detectFaces = async () => {
    if (!model || !videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx || video.readyState !== 4) {
      animationFrameRef.current = requestAnimationFrame(detectFaces);
      return;
    }

    // Ensure canvas matches video dimensions for real-time display
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }

    try {
      const now = performance.now();
      // Throttle detection to target FPS
      if (now - lastFrameRef.current < targetIntervalMs) {
        animationFrameRef.current = requestAnimationFrame(detectFaces);
        return;
      }
      lastFrameRef.current = now;
      const startTime = performance.now();
      
      // Real-time face detection
      const predictions = await model.estimateFaces(video, false);
      
      // Clear and redraw for real-time updates
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const currentTime = Date.now();
      const violations: string[] = [];
      
      // Real-time violation detection with hysteresis
      if (predictions.length === 0) {
        noFaceStreakRef.current += 1;
        multiFaceStreakRef.current = 0;
        singleFaceStreakRef.current = 0;
        if (noFaceStreakRef.current >= VIOLATION_STREAK) {
          violations.push('No face detected');
          setCurrentStatus('violation');
          if (onStateChange) onStateChange({ status: 'violation', faceCount: 0, cameraError });
          const last = lastTypeTimeRef.current['no_face'] || 0;
          if (currentTime - last > TYPE_COOLDOWN_MS) {
            onViolation('no_face', 'No face detected in frame');
            lastTypeTimeRef.current['no_face'] = currentTime;
            setLastViolationTime(currentTime);
          }
        }
      } else if (predictions.length > 1) {
        multiFaceStreakRef.current += 1;
        noFaceStreakRef.current = 0;
        singleFaceStreakRef.current = 0;
        if (multiFaceStreakRef.current >= VIOLATION_STREAK) {
          violations.push('Multiple faces detected');
          setCurrentStatus('violation');
          if (onStateChange) onStateChange({ status: 'violation', faceCount: predictions.length, cameraError });
          const last = lastTypeTimeRef.current['multiple_faces'] || 0;
          if (currentTime - last > TYPE_COOLDOWN_MS) {
            onViolation('multiple_faces', `${predictions.length} faces detected`);
            lastTypeTimeRef.current['multiple_faces'] = currentTime;
            setLastViolationTime(currentTime);
          }
        }
      } else {
        singleFaceStreakRef.current += 1;
        noFaceStreakRef.current = 0;
        multiFaceStreakRef.current = 0;
        if (singleFaceStreakRef.current >= CLEAR_STREAK) {
          setCurrentStatus('normal');
          if (onStateChange) onStateChange({ status: 'normal', faceCount: 1, cameraError });
        }
        // Auto-capture once depending on mode
        // In 'verification' mode, strictly capture only once and never again (guard with ref)
        // In 'monitoring' mode, allow a single initial capture at start
        const shouldAttemptCapture = !capturedOnceRef.current && !hasCapturedInitial && isActive && predictions.length === 1;
        if (shouldAttemptCapture) {
          try {
            capturedOnceRef.current = true; // guard immediately to prevent multiple frames capturing
            const url = await captureSnapshot(false); // silent capture (no download)
            // onSnapshot already invoked in captureSnapshot
            setHasCapturedInitial(true);
          } catch (e) {
            console.error('Auto snapshot failed:', e);
          }
        }
      }

      // Update face count in real-time
      setFaceCount(predictions.length);

      // Real-time face detection visualization
      predictions.forEach((prediction) => {
        const start = prediction.topLeft as [number, number];
        const end = prediction.bottomRight as [number, number];
        const size = [end[0] - start[0], end[1] - start[1]];

        // Real-time bounding box - green for single face, red for multiple
        ctx.strokeStyle = predictions.length === 1 ? '#22c55e' : '#ef4444';
        ctx.lineWidth = 3;
        ctx.strokeRect(start[0], start[1], size[0], size[1]);

        // Real-time confidence display
        const confidence = (prediction.probability?.[0] || 0) * 100;
        ctx.fillStyle = predictions.length === 1 ? '#22c55e' : '#ef4444';
        ctx.font = 'bold 16px Arial';
        ctx.fillText(`${confidence.toFixed(1)}%`, start[0], start[1] - 10);

        // Real-time landmark tracking
        if (prediction.landmarks && Array.isArray(prediction.landmarks)) {
          ctx.fillStyle = '#3b82f6';
          (prediction.landmarks as number[][]).forEach((landmark) => {
            ctx.beginPath();
            ctx.arc(landmark[0], landmark[1], 3, 0, 2 * Math.PI);
            ctx.fill();
          });
        }
      });

      // Real-time performance monitoring
      const processingTime = performance.now() - startTime;
      // console.log(`Detection: ${processingTime.toFixed(1)}ms, Faces: ${predictions.length}`);

      // Store detection data for real-time analytics
      const detection: Detection = {
        timestamp: currentTime,
        faceCount: predictions.length,
        confidence: predictions[0]?.probability?.[0] || 0,
        violations
      };

      // Keep only recent detections for real-time performance
      setDetections(prev => [...prev.slice(-20), detection]);

    } catch (error) {
      console.error('Real-time detection error:', error);
    }

    // Continue real-time processing
    animationFrameRef.current = requestAnimationFrame(detectFaces);
  };

  const getStatusColor = () => {
    switch (currentStatus) {
      case 'loading': return 'secondary';
      case 'normal': return 'default';
      case 'violation': return 'destructive';
      default: return 'secondary';
    }
  };

  const getStatusIcon = () => {
    switch (currentStatus) {
      case 'loading': return <Eye className="h-4 w-4" />;
      case 'normal': return <CheckCircle className="h-4 w-4" />;
      case 'violation': return <AlertTriangle className="h-4 w-4" />;
      default: return <Eye className="h-4 w-4" />;
    }
  };

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Eye className="h-5 w-5" />
            <span>AI Face Detection</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center p-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            <span className="ml-2">Loading AI Model...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Eye className="h-5 w-5" />
            <span>AI Face Detection</span>
          </div>
          <Badge variant={getStatusColor()} className="flex items-center space-x-1">
            {getStatusIcon()}
            <span>{currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}</span>
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Live Video Feed */}
        <div className="relative">
          <video
            ref={videoRef}
            className="hidden"
            autoPlay
            muted
            playsInline
          />
          <canvas
            ref={canvasRef}
            className="w-full h-48 object-cover rounded-lg border"
          />
          
          {/* Overlay Info */}
          <div className="absolute top-2 left-2 bg-black/80 text-white px-2 py-1 rounded text-sm">
            Faces: {faceCount}
          </div>
        </div>

        {/* Status Alerts */}
        {cameraError && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{cameraError}</AlertDescription>
          </Alert>
        )}
        
        {currentStatus === 'violation' && !cameraError && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              {faceCount === 0 ? 'Please ensure your face is visible in the camera' : 
               faceCount > 1 ? 'Multiple faces detected - only one person allowed' : 
               'Violation detected'}
            </AlertDescription>
          </Alert>
        )}

        {/* Real-time Stats */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-primary">{faceCount}</div>
            <div className="text-sm text-muted-foreground">Faces</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-primary">
              {detections.length > 0 ? (detections[detections.length - 1].confidence * 100).toFixed(0) : '0'}%
            </div>
            <div className="text-sm text-muted-foreground">Confidence</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end">
          <button
            type="button"
            className="px-3 py-2 text-sm rounded-md border hover:bg-muted"
            onClick={() => captureSnapshot(false)}
          >
            Capture Snapshot
          </button>
        </div>
      </CardContent>
    </Card>
  );
}