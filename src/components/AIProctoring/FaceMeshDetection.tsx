import { useEffect, useRef, useState } from 'react';
import { FaceMesh, Results } from '@mediapipe/face_mesh';
import { Camera } from '@mediapipe/camera_utils';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';
import { FACEMESH_TESSELATION, FACEMESH_RIGHT_EYE, FACEMESH_LEFT_EYE, FACEMESH_RIGHT_EYEBROW, FACEMESH_LEFT_EYEBROW, FACEMESH_LIPS } from '@mediapipe/face_mesh';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Eye, AlertTriangle, CheckCircle, Users, MessageSquare } from 'lucide-react';
import { sessionService } from '@/services/sessionService';

interface FaceMeshDetectionProps {
  onViolation: (type: string, message: string) => void;
  isActive: boolean;
  sessionId?: string | null;
  onStateChange?: (state: { 
    status: 'loading' | 'active' | 'violation' | 'normal'; 
    faceCount: number; 
    cameraError?: string | null;
    eyeGazeDirection?: string;
    isTalking?: boolean;
    eyebrowsRaised?: boolean;
  }) => void;
  onSnapshot?: (dataUrl: string) => void;
  mode?: 'verification' | 'monitoring';
  captureIntervalMs?: number;
}

interface Detection {
  timestamp: number;
  faceCount: number;
  eyeGazeDirection: string;
  isTalking: boolean;
  eyebrowsRaised: boolean;
  violations: string[];
}

export const FaceMeshDetection = ({ 
  onViolation, 
  isActive, 
  sessionId, 
  onStateChange, 
  onSnapshot, 
  mode = 'monitoring', 
  captureIntervalMs 
}: FaceMeshDetectionProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [faceMesh, setFaceMesh] = useState<FaceMesh | null>(null);
  const [camera, setCamera] = useState<Camera | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [currentStatus, setCurrentStatus] = useState<'loading' | 'active' | 'violation' | 'normal'>('loading');
  const [faceCount, setFaceCount] = useState(0);
  const [eyeGazeDirection, setEyeGazeDirection] = useState<string>('center');
  const [isTalking, setIsTalking] = useState(false);
  const [eyebrowsRaised, setEyebrowsRaised] = useState(false);
  const [lastViolationTime, setLastViolationTime] = useState(0);
  const lastTypeTimeRef = useRef<Record<string, number>>({});
  const noFaceStreakRef = useRef(0);
  const multiFaceStreakRef = useRef(0);
  const singleFaceStreakRef = useRef(0);
  const lookingAwayStreakRef = useRef(0);
  const talkingStreakRef = useRef(0);
  const VIOLATION_STREAK = 15; // ~1 second at 15fps (generic)
  const LOOK_AWAY_STREAK = 30; // ~2 seconds for gaze to reduce false positives
  const CLEAR_STREAK = 8;
  const TYPE_COOLDOWN_MS = 15000;
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [hasCapturedInitial, setHasCapturedInitial] = useState(false);
  const capturedOnceRef = useRef(false);
  const periodicCaptureTimerRef = useRef<number | null>(null);
  const previousMouthHeight = useRef<number>(0);
  const previousEyebrowHeight = useRef<number>(0);
  const [snapInProgress, setSnapInProgress] = useState(false);
  const [snapOkTs, setSnapOkTs] = useState<number | null>(null);
  const [snapError, setSnapError] = useState<string | null>(null);

  // Simple calibration to account for user/device bias
  const calibrationRef = useRef<{ collecting: boolean; samples: number[]; bias: number }>({ collecting: true, samples: [], bias: 0 });
  const gazeHistoryRef = useRef<string[]>([]);

  // Calculate eye gaze direction based on iris position (with calibration & deadzone)
  const calculateEyeGaze = (landmarks: any[]) => {
    if (!landmarks || landmarks.length === 0) return 'center';
    
    // Left eye indices: 33 (outer), 133 (inner), 468 (iris center)
    // Right eye indices: 263 (outer), 362 (inner), 473 (iris center)
    const leftEyeOuter = landmarks[33];
    const leftEyeInner = landmarks[133];
    const leftIris = landmarks[468];
    
    const rightEyeOuter = landmarks[263];
    const rightEyeInner = landmarks[362];
    const rightIris = landmarks[473];
    
    if (!leftIris || !rightIris) return 'center';
    
    // Calculate relative position of iris within eye
    const leftEyeWidth = Math.abs(leftEyeOuter.x - leftEyeInner.x);
    const leftIrisOffset = (leftIris.x - leftEyeInner.x) / leftEyeWidth;
    
    const rightEyeWidth = Math.abs(rightEyeOuter.x - rightEyeInner.x);
    const rightIrisOffset = (rightIris.x - rightEyeInner.x) / rightEyeWidth;
    
    let avgOffset = (leftIrisOffset + rightIrisOffset) / 2;

    // Collect calibration samples during first ~1.5s assuming center gaze
    if (calibrationRef.current.collecting) {
      calibrationRef.current.samples.push(avgOffset);
      if (calibrationRef.current.samples.length >= 30) {
        const sum = calibrationRef.current.samples.reduce((a, b) => a + b, 0);
        calibrationRef.current.bias = sum / calibrationRef.current.samples.length - 0.5;
        calibrationRef.current.collecting = false;
      }
    }

    // Apply calibration bias and clamp
    const corrected = Math.min(1, Math.max(0, avgOffset - calibrationRef.current.bias));
    
    // Determine gaze direction
    // Deadzone for small drifts
    if (corrected >= 0.45 && corrected <= 0.55) return 'center';
    if (corrected < 0.4) return 'left';
    if (corrected > 0.6) return 'right';
    
    
    return 'center';
  };

  // Detect if mouth is open (talking)
  const detectTalking = (landmarks: any[]) => {
    if (!landmarks || landmarks.length === 0) return false;
    
    // Upper lip: 13, Lower lip: 14
    const upperLip = landmarks[13];
    const lowerLip = landmarks[14];
    
    if (!upperLip || !lowerLip) return false;
    
    const mouthHeight = Math.abs(upperLip.y - lowerLip.y);
    
    // Detect significant mouth movement
    const mouthMovement = Math.abs(mouthHeight - previousMouthHeight.current);
    previousMouthHeight.current = mouthHeight;
    
    // Threshold for talking detection
    return mouthHeight > 0.02 || mouthMovement > 0.005;
  };

  // Detect raised eyebrows
  const detectEyebrowsRaised = (landmarks: any[]) => {
    if (!landmarks || landmarks.length === 0) return false;
    
    // Left eyebrow: 70, Right eyebrow: 300
    // Left eye top: 159, Right eye top: 386
    const leftEyebrow = landmarks[70];
    const rightEyebrow = landmarks[300];
    const leftEyeTop = landmarks[159];
    const rightEyeTop = landmarks[386];
    
    if (!leftEyebrow || !rightEyebrow || !leftEyeTop || !rightEyeTop) return false;
    
    const leftDistance = Math.abs(leftEyebrow.y - leftEyeTop.y);
    const rightDistance = Math.abs(rightEyebrow.y - rightEyeTop.y);
    const avgDistance = (leftDistance + rightDistance) / 2;
    
    const distanceChange = Math.abs(avgDistance - previousEyebrowHeight.current);
    previousEyebrowHeight.current = avgDistance;
    
    // Threshold for raised eyebrows
    return avgDistance > 0.04 || distanceChange > 0.01;
  };

  // Capture snapshot
  const captureSnapshot = async (download: boolean = false) => {
    if (!canvasRef.current) throw new Error('Canvas not ready');
    const canvas = canvasRef.current;
    // If nothing has been drawn yet, draw current video frame
    if (videoRef.current) {
      const ctx = canvas.getContext('2d');
      try {
        if (ctx) {
          const w = videoRef.current.videoWidth || 640;
          const h = videoRef.current.videoHeight || 480;
          canvas.width = w; canvas.height = h;
          ctx.drawImage(videoRef.current, 0, 0, w, h);
        }
      } catch {}
    }
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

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
        const url = await sessionService.saveSnapshot(sessionId, dataUrl);
        await sessionService.recordActivity(
          sessionId,
          'camera_change',
          'Face mesh snapshot captured',
          { storage_url: url }
        );
      } catch (error) {
        console.error('Failed to log snapshot activity:', error);
      }
    }

    if (onSnapshot) {
      try { onSnapshot(dataUrl); } catch {}
    }

    return dataUrl;
  };

  // Initialize FaceMesh
  useEffect(() => {
    const initializeFaceMesh = async () => {
      try {
        console.log('Loading FaceMesh model...');
        const mesh = new FaceMesh({
          locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
          }
        });

        mesh.setOptions({
          maxNumFaces: 2,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5
        });

        mesh.onResults(onResults);
        setFaceMesh(mesh);
        setIsLoading(false);
        console.log('FaceMesh model loaded successfully');
      } catch (error) {
        console.error('Error loading FaceMesh model:', error);
        setIsLoading(false);
      }
    };

    initializeFaceMesh();
  }, []);

  // Start camera when active
  useEffect(() => {
    if (!isActive || !faceMesh || !videoRef.current) return;

    const startCamera = async () => {
      try {
        setCameraError(null);
        console.log('Requesting camera access...');
        
        const cam = new Camera(videoRef.current!, {
          onFrame: async () => {
            if (videoRef.current && faceMesh) {
              await faceMesh.send({ image: videoRef.current });
            }
          },
          width: 640,
          height: 480
        });

        await cam.start();
        setCamera(cam);
        setCurrentStatus('active');
        if (onStateChange) onStateChange({ 
          status: 'active', 
          faceCount: 0, 
          cameraError: null,
          eyeGazeDirection: 'center',
          isTalking: false,
          eyebrowsRaised: false
        });

        if (sessionId) {
          try {
            await sessionService.updateCameraStatus(sessionId, 'granted');
          } catch (error) {
            console.error('Failed to update camera status:', error);
          }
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
        if (onStateChange) onStateChange({ 
          status: 'violation', 
          faceCount: 0, 
          cameraError: errorMessage,
          eyeGazeDirection: 'center',
          isTalking: false,
          eyebrowsRaised: false
        });

        if (sessionId) {
          try {
            await sessionService.updateCameraStatus(sessionId, 'denied');
          } catch (error) {
            console.error('Failed to update camera status:', error);
          }
        }
      }
    };

    startCamera();

    return () => {
      if (camera) {
        camera.stop();
      }
    };
  }, [isActive, faceMesh]);

  // Periodic snapshot capture
  useEffect(() => {
    const shouldCapture = isActive && mode === 'monitoring' && !!captureIntervalMs && captureIntervalMs > 0;
    if (!shouldCapture) {
      if (periodicCaptureTimerRef.current) {
        window.clearInterval(periodicCaptureTimerRef.current);
        periodicCaptureTimerRef.current = null;
      }
      return;
    }
    
    const interval = Math.min(10000, Math.max(1000, captureIntervalMs!));
    periodicCaptureTimerRef.current = window.setInterval(() => {
      captureSnapshot(false).catch(() => {});
    }, interval);

    return () => {
      if (periodicCaptureTimerRef.current) {
        window.clearInterval(periodicCaptureTimerRef.current);
        periodicCaptureTimerRef.current = null;
      }
    };
  }, [isActive, mode, captureIntervalMs]);

  // Process face mesh results
  const onResults = (results: Results) => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = results.image.width;
    canvas.height = results.image.height;

    // Draw the image
    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);

    const currentTime = Date.now();
    const violations: string[] = [];
    const numFaces = results.multiFaceLandmarks?.length || 0;

    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
      for (const landmarks of results.multiFaceLandmarks) {
        // Draw face mesh
        drawConnectors(ctx, landmarks, FACEMESH_TESSELATION, { color: '#C0C0C070', lineWidth: 1 });
        
        // Draw eyes with different colors
        drawConnectors(ctx, landmarks, FACEMESH_RIGHT_EYE, { color: '#30FF30', lineWidth: 2 });
        drawConnectors(ctx, landmarks, FACEMESH_LEFT_EYE, { color: '#30FF30', lineWidth: 2 });
        
        // Draw eyebrows
        drawConnectors(ctx, landmarks, FACEMESH_RIGHT_EYEBROW, { color: '#FFFF00', lineWidth: 2 });
        drawConnectors(ctx, landmarks, FACEMESH_LEFT_EYEBROW, { color: '#FFFF00', lineWidth: 2 });
        
        // Draw lips
        drawConnectors(ctx, landmarks, FACEMESH_LIPS, { color: '#00FFFF', lineWidth: 2 });
        
        // Draw iris landmarks
        if (landmarks[468]) { // Left iris
          drawLandmarks(ctx, [landmarks[468]], { color: '#FF0000', radius: 3 });
        }
        if (landmarks[473]) { // Right iris
          drawLandmarks(ctx, [landmarks[473]], { color: '#FF0000', radius: 3 });
        }

        // Analyze gaze direction
        const rawGaze = calculateEyeGaze(landmarks);
        // Smooth gaze by majority vote of last 5
        gazeHistoryRef.current = [...gazeHistoryRef.current.slice(-4), rawGaze];
        const counts: Record<string, number> = {};
        for (const g of gazeHistoryRef.current) counts[g] = (counts[g] || 0) + 1;
        const gaze = Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0];
        setEyeGazeDirection(gaze);

        // Detect talking
        const talking = detectTalking(landmarks);
        setIsTalking(talking);

        // Detect eyebrows raised
        const eyebrows = detectEyebrowsRaised(landmarks);
        setEyebrowsRaised(eyebrows);

        // Check for looking away violation
        if (gaze !== 'center') {
          lookingAwayStreakRef.current += 1;
          if (lookingAwayStreakRef.current >= LOOK_AWAY_STREAK) {
            violations.push(`Looking ${gaze}`);
            const last = lastTypeTimeRef.current['looking_away'] || 0;
            if (currentTime - last > TYPE_COOLDOWN_MS) {
              onViolation('looking_away', `Student looking ${gaze}`);
              lastTypeTimeRef.current['looking_away'] = currentTime;
              setLastViolationTime(currentTime);
            }
          }
        } else {
          lookingAwayStreakRef.current = 0;
        }

        // Check for excessive talking
        if (talking) {
          talkingStreakRef.current += 1;
          if (talkingStreakRef.current >= VIOLATION_STREAK * 2) { // More lenient
            violations.push('Talking detected');
            const last = lastTypeTimeRef.current['talking'] || 0;
            if (currentTime - last > TYPE_COOLDOWN_MS) {
              onViolation('talking', 'Excessive talking detected');
              lastTypeTimeRef.current['talking'] = currentTime;
              setLastViolationTime(currentTime);
            }
          }
        } else {
          talkingStreakRef.current = 0;
        }
      }
    }

    // Face count violations
    if (numFaces === 0) {
      noFaceStreakRef.current += 1;
      multiFaceStreakRef.current = 0;
      singleFaceStreakRef.current = 0;
      if (noFaceStreakRef.current >= VIOLATION_STREAK) {
        violations.push('No face detected');
        setCurrentStatus('violation');
        if (onStateChange) onStateChange({ 
          status: 'violation', 
          faceCount: 0, 
          cameraError,
          eyeGazeDirection,
          isTalking,
          eyebrowsRaised
        });
        const last = lastTypeTimeRef.current['no_face'] || 0;
        if (currentTime - last > TYPE_COOLDOWN_MS) {
          onViolation('no_face', 'No face detected in frame');
          lastTypeTimeRef.current['no_face'] = currentTime;
          setLastViolationTime(currentTime);
        }
      }
    } else if (numFaces > 1) {
      multiFaceStreakRef.current += 1;
      noFaceStreakRef.current = 0;
      singleFaceStreakRef.current = 0;
      if (multiFaceStreakRef.current >= VIOLATION_STREAK) {
        violations.push('Multiple faces detected');
        setCurrentStatus('violation');
        if (onStateChange) onStateChange({ 
          status: 'violation', 
          faceCount: numFaces, 
          cameraError,
          eyeGazeDirection,
          isTalking,
          eyebrowsRaised
        });
        const last = lastTypeTimeRef.current['multiple_faces'] || 0;
        if (currentTime - last > TYPE_COOLDOWN_MS) {
          onViolation('multiple_faces', `${numFaces} faces detected`);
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
        if (onStateChange) onStateChange({ 
          status: 'normal', 
          faceCount: 1, 
          cameraError,
          eyeGazeDirection,
          isTalking,
          eyebrowsRaised
        });
      }

      // Auto-capture initial snapshot
      const shouldAttemptCapture = !capturedOnceRef.current && !hasCapturedInitial && isActive && numFaces === 1;
      if (shouldAttemptCapture) {
        try {
          capturedOnceRef.current = true;
          captureSnapshot(false);
          setHasCapturedInitial(true);
        } catch (e) {
          console.error('Auto snapshot failed:', e);
        }
      }
    }

    setFaceCount(numFaces);

    // Store detection data
    const detection: Detection = {
      timestamp: currentTime,
      faceCount: numFaces,
      eyeGazeDirection,
      isTalking,
      eyebrowsRaised,
      violations
    };

    setDetections(prev => [...prev.slice(-20), detection]);

    ctx.restore();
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
            <span>AI Face Mesh Detection</span>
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
            <span>AI Face Mesh Detection</span>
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
          <div className="absolute top-2 left-2 bg-black/80 text-white px-2 py-1 rounded text-xs space-y-1">
            <div>Faces: {faceCount}</div>
            <div>Gaze: {eyeGazeDirection}</div>
            {isTalking && <div className="text-cyan-400">🗣️ Talking</div>}
            {eyebrowsRaised && <div className="text-yellow-400">😮 Eyebrows</div>}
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
               eyeGazeDirection !== 'center' ? `Looking ${eyeGazeDirection} - please focus on screen` :
               'Violation detected'}
            </AlertDescription>
          </Alert>
        )}

        {/* Real-time Stats */}
        <div className="grid grid-cols-4 gap-2 text-center">
          <div>
            <div className="text-xl font-bold text-primary">{faceCount}</div>
            <div className="text-xs text-muted-foreground">Faces</div>
          </div>
          <div>
            <div className="text-xl font-bold text-blue-500">{eyeGazeDirection}</div>
            <div className="text-xs text-muted-foreground">Gaze</div>
          </div>
          <div>
            <div className={`text-xl font-bold ${isTalking ? 'text-cyan-500' : 'text-gray-400'}`}>
              {isTalking ? <MessageSquare className="h-5 w-5 mx-auto" /> : '—'}
            </div>
            <div className="text-xs text-muted-foreground">Talk</div>
          </div>
          <div>
            <div className={`text-xl font-bold ${eyebrowsRaised ? 'text-yellow-500' : 'text-gray-400'}`}>
              {eyebrowsRaised ? '😮' : '—'}
            </div>
            <div className="text-xs text-muted-foreground">Brows</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <div className="text-xs text-muted-foreground h-5">
            {snapOkTs && <span className="text-green-600">Snapshot saved</span>}
            {snapError && <span className="text-red-600">{snapError}</span>}
          </div>
          <button
            type="button"
            className={`px-3 py-2 text-sm rounded-md border ${snapInProgress ? 'opacity-60 cursor-not-allowed' : 'hover:bg-muted'}`}
            onClick={async () => {
              setSnapError(null);
              setSnapOkTs(null);
              setSnapInProgress(true);
              try {
                await captureSnapshot(false);
                setSnapOkTs(Date.now());
              } catch (e: any) {
                console.error('Manual snapshot failed:', e);
                setSnapError(e?.message || 'Snapshot failed');
              } finally {
                setSnapInProgress(false);
              }
            }}
            disabled={snapInProgress}
          >
            {snapInProgress ? 'Capturing...' : 'Capture Snapshot'}
          </button>
        </div>
      </CardContent>
    </Card>
  );
};
