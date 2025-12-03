import React, { useEffect, useRef, useState } from 'react';

interface StudentVideoStreamProps {
  sessionId: string | null;
  studentId: string | null;
  isExamActive: boolean;
}

const StudentVideoStream: React.FC<StudentVideoStreamProps> = ({ sessionId, studentId, isExamActive }) => {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'streaming' | 'error'>('idle');
  const retryTimerRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  const WS_URL = (import.meta as any).env?.VITE_SIGNALING_SERVER_URL || 'ws://localhost:8081';
  
  console.log('[Student] Component initialized:', { sessionId, studentId, isExamActive, WS_URL });
  // Parse ICE servers from env; fallback to Google STUN if not provided or malformed
  const ICE_SERVERS: RTCIceServer[] = (() => {
    try {
      const raw = (import.meta as any).env?.VITE_ICE_SERVERS;
      if (raw) {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(parsed)) return parsed as RTCIceServer[];
      }
    } catch {}
    return [{ urls: 'stun:stun.l.google.com:19302' }];
  })();

  useEffect(() => {
    console.log('[Student] Effect triggered - isExamActive:', isExamActive, 'sessionId:', sessionId);
    
    if (!isExamActive || !sessionId) {
      console.log('[Student] Not starting - cleaning up any existing connections');
      cleanup();
      return;
    }
    
    console.log('[Student] Exam is active, starting fresh stream...');
    let cancelled = false;

    const start = async () => {
      try {
        console.log('[Student] Starting stream...');
        setStatus('connecting');
        
        // Connect to signaling and wait for it to open
        wsRef.current = new WebSocket(WS_URL);
        
        // Wait for WebSocket to open
        await new Promise<void>((resolve, reject) => {
          if (!wsRef.current) return reject('No WebSocket');
          
          wsRef.current.onopen = () => {
            const joinMsg = {
              type: 'join',
              role: 'student',
              sessionId,
              studentId,
            };
            console.log('[Student] WebSocket opened, sending join:', joinMsg);
            wsRef.current?.send(JSON.stringify(joinMsg));
            resolve();
          };
          
          wsRef.current.onerror = (error) => {
            console.error('[Student] WebSocket error:', error);
            setStatus('error');
            reject(error);
          };
        });
        
        wsRef.current.onclose = () => {
          console.log('[Student] WebSocket closed');
          if (!cancelled && reconnectTimerRef.current == null) {
            // attempt reconnect after short delay
            reconnectTimerRef.current = window.setTimeout(() => {
              reconnectTimerRef.current = null;
              if (!cancelled) {
                console.log('[Student] Reconnecting WebSocket...');
                start();
              }
            }, 1000);
          }
        };
        
        wsRef.current.onmessage = handleSignal;

        // Wait a bit for join to complete
        await new Promise(resolve => setTimeout(resolve, 300));
        console.log('[Student] WebSocket ready, starting media...');

        // Get local media
        console.log('[Student] Requesting camera access...');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24 } },
          audio: false,
        });
        console.log('[Student] Camera access granted, tracks:', stream.getTracks().length);
        streamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        // Create PeerConnection
        console.log('[Student] Creating peer connection...');
        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        pcRef.current = pc;

        // Add tracks
        stream.getTracks().forEach(tr => {
          console.log('[Student] Adding track:', tr.kind);
          pc.addTrack(tr, stream);
        });

        // ICE
        pc.onicecandidate = (ev) => {
          if (ev.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
            console.log('[Student] Sending ICE candidate');
            wsRef.current.send(JSON.stringify({
              type: 'ice-candidate',
              candidate: ev.candidate,
              target: `proctor_${sessionId}`,
            }));
          }
        };

        // Wait for WebSocket to be ready before sending offer
        if (wsRef.current?.readyState !== WebSocket.OPEN) {
          console.log('[Student] Waiting for WebSocket to be ready...');
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        // Start offer
        console.log('[Student] Creating offer...');
        const sendOffer = async () => {
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            const offerMsg = { type: 'offer', offer, target: `proctor_${sessionId}` };
            console.log('[Student] Sending offer to:', offerMsg.target, 'WebSocket state:', wsRef.current?.readyState);
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify(offerMsg));
              console.log('[Student] Offer sent successfully!');
            } else {
              console.warn('[Student] WebSocket not open for offer, state:', wsRef.current?.readyState);
            }
          } catch (e) {
            console.error('[Student] Offer send error', e);
          }
        };

        await sendOffer();

        // Periodically resend offer until streaming
        if (retryTimerRef.current == null) {
          retryTimerRef.current = window.setInterval(() => {
            if (cancelled) return;
            if (pc.connectionState === 'connected' || status === 'streaming') {
              if (retryTimerRef.current) { clearInterval(retryTimerRef.current); retryTimerRef.current = null; }
              return;
            }
            console.log('[Student] Retry: resending offer…');
            sendOffer();
          }, 3000) as unknown as number;
        }
        
        if (!cancelled) setStatus('streaming');
        console.log('[Student] Now streaming!');
      } catch (e) {
        console.error('Student stream start error', e);
        setStatus('error');
      }
    };

    start();

    return () => {
      cancelled = true;
      if (retryTimerRef.current) { clearInterval(retryTimerRef.current); retryTimerRef.current = null; }
      if (reconnectTimerRef.current) { clearTimeout(reconnectTimerRef.current); reconnectTimerRef.current = null; }
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExamActive, sessionId]);

  const handleSignal = async (event: MessageEvent) => {
    const data = JSON.parse(event.data);
    console.log('[Student] Received message:', data.type, data);
    const pc = pcRef.current;
    if (!pc) {
      console.warn('[Student] No peer connection available');
      return;
    }
    try {
      if (data.type === 'answer') {
        console.log('[Student] Received answer, setting remote description...');
        await pc.setRemoteDescription(data.answer);
        console.log('[Student] Remote description set successfully');
      } else if (data.type === 'ice-candidate' && data.candidate) {
        console.log('[Student] Adding ICE candidate');
        await pc.addIceCandidate(data.candidate);
      } else if (data.type === 'joined') {
        console.log('[Student] Successfully joined session');
      }
    } catch (e) {
      console.error('[Student] Signaling error:', e);
    }
  };

  const cleanup = () => {
    console.log('[Student] Cleaning up...');
    try { 
      if (pcRef.current) {
        pcRef.current.close();
        console.log('[Student] Peer connection closed');
      }
    } catch {}
    pcRef.current = null;
    
    try { 
      if (wsRef.current) {
        wsRef.current.close();
        console.log('[Student] WebSocket closed');
      }
    } catch {}
    wsRef.current = null;
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => {
        t.stop();
        console.log('[Student] Stopped track:', t.kind);
      });
      streamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    setStatus('idle');
    console.log('[Student] Cleanup complete');
  };

  const debugResend = () => {
    if (pcRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
      console.log('[Student] DEBUG: Manually resending offer...');
      pcRef.current.createOffer().then(offer => {
        pcRef.current?.setLocalDescription(offer);
        const offerMsg = { type: 'offer', offer, target: `proctor_${sessionId}` };
        wsRef.current?.send(JSON.stringify(offerMsg));
        console.log('[Student] DEBUG: Offer resent!');
      });
    } else {
      console.log('[Student] DEBUG: Cannot resend - PC:', !!pcRef.current, 'WS state:', wsRef.current?.readyState);
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <div className={`w-2 h-2 rounded-full ${status === 'streaming' ? 'bg-red-500 animate-pulse' : status === 'connecting' ? 'bg-yellow-500' : status === 'error' ? 'bg-red-700' : 'bg-gray-400'}`}></div>
        <span>{status === 'streaming' ? 'Live monitoring active' : status === 'connecting' ? 'Connecting…' : status === 'error' ? 'Streaming error' : 'Idle'}</span>
      </div>
      <div className="text-xs text-center text-muted-foreground bg-muted/50 px-2 py-1 rounded">
        <div>Session: {sessionId || 'N/A'}</div>
        <div>Status: {status}</div>
        <div className={status === 'streaming' ? 'text-green-600 font-semibold' : 'text-orange-600'}>
          {status === 'streaming' ? '✓ Streaming to proctor' : '⚠ Not streaming'}
        </div>
        <button 
          onClick={debugResend}
          className="mt-1 px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Debug: Resend Offer
        </button>
      </div>
      {/* Hidden local preview (debug) */}
      {/* <video ref={localVideoRef} autoPlay playsInline muted style={{ width: 160, height: 120, display: 'none' }} /> */}
    </div>
  );
};

export default StudentVideoStream;
