import React, { useEffect, useRef, useState } from 'react';

interface ProctorVideoReceiverProps {
  sessionId?: string | null;
  studentId?: string | null;
  isOpen: boolean;
}

const ProctorVideoReceiver: React.FC<ProctorVideoReceiverProps> = ({ sessionId, studentId, isOpen }) => {
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'waiting' | 'connected' | 'error'>('idle');
  const [debugInfo, setDebugInfo] = useState<string>('');

  const WS_URL = (import.meta as any).env?.VITE_SIGNALING_SERVER_URL || 'ws://localhost:8081';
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

  console.log('[Proctor] Initializing with:', { sessionId, studentId, isOpen, WS_URL });

  useEffect(() => {
    if (!isOpen || !sessionId) {
      console.log('[Proctor] Not starting - isOpen:', isOpen, 'sessionId:', sessionId);
      return;
    }
    
    console.log('[Proctor] Effect running - starting connection');
    let cancelled = false;

    const start = async () => {
      try {
        console.log('[Proctor] Starting connection...');
        setStatus('connecting');
        setDebugInfo('Connecting to signaling server...');
        
        wsRef.current = new WebSocket(WS_URL);
        
        wsRef.current.onopen = () => {
          const joinMsg = { type: 'join', role: 'proctor', sessionId, studentId };
          console.log('[Proctor] WebSocket opened, sending join:', joinMsg);
          wsRef.current?.send(JSON.stringify(joinMsg));
          setStatus('waiting');
          setDebugInfo('Waiting for student stream...');
        };
        
        wsRef.current.onerror = (error) => {
          console.error('[Proctor] WebSocket error:', error);
          setDebugInfo('WebSocket connection error');
          setStatus('error');
        };
        
        wsRef.current.onclose = (event) => {
          console.log('[Proctor] WebSocket closed:', event.code, event.reason);
          setDebugInfo(`Connection closed: ${event.code}`);
          if (!cancelled) {
            setStatus('error');
          }
        };
        
        wsRef.current.onmessage = handleSignal;

        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        pcRef.current = pc;
        pc.ontrack = (ev) => {
          const stream = ev.streams?.[0];
          if (remoteVideoRef.current && stream) {
            remoteVideoRef.current.srcObject = stream;
            setStatus('connected');
          }
        };
        pc.onicecandidate = (ev) => {
          if (ev.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'ice-candidate', candidate: ev.candidate, target: `student_${sessionId}` }));
          }
        };
        pc.onconnectionstatechange = () => {
          const cs = pc.connectionState;
          console.log('[Proctor] Peer connection state:', cs);
          if (cs === 'connected') {
            setStatus('connected');
            setDebugInfo('Connected!');
          } else if (cs === 'failed' || cs === 'disconnected') {
            setStatus('error');
            setDebugInfo(`Connection ${cs}`);
          }
        };
      } catch (e) {
        console.error('Proctor receiver start error', e);
        setStatus('error');
      }
    };

    start();

    return () => {
      cancelled = true;
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, sessionId]);

  const handleSignal = async (event: MessageEvent) => {
    const data = JSON.parse(event.data);
    console.log('[Proctor] Received message:', data.type, data);
    const pc = pcRef.current;
    if (!pc) {
      console.warn('[Proctor] No peer connection available');
      return;
    }
    try {
      if (data.type === 'offer' && data.offer) {
        console.log('[Proctor] Received offer, creating answer...');
        setDebugInfo('Received offer, negotiating...');
        await pc.setRemoteDescription(data.offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        const answerMsg = { type: 'answer', answer, target: `student_${sessionId}` };
        console.log('[Proctor] Sending answer:', answerMsg);
        wsRef.current?.send(JSON.stringify(answerMsg));
        setDebugInfo('Answer sent, waiting for connection...');
      } else if (data.type === 'ice-candidate' && data.candidate) {
        console.log('[Proctor] Adding ICE candidate');
        await pc.addIceCandidate(data.candidate);
      } else if (data.type === 'joined') {
        console.log('[Proctor] Successfully joined session');
        setDebugInfo('Joined session, waiting for offer...');
      }
    } catch (e) {
      console.error('[Proctor] Signaling error:', e);
      setDebugInfo(`Error: ${e}`);
    }
  };

  const cleanup = () => {
    try { pcRef.current?.close(); } catch {}
    pcRef.current = null;
    try { wsRef.current?.close(); } catch {}
    wsRef.current = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setStatus('idle');
  };

  return (
    <div className="w-full space-y-2">
      <div className="relative w-full aspect-video bg-black rounded-md overflow-hidden">
        <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-contain" />
        <div className="absolute top-2 left-2 px-2 py-1 rounded text-xs bg-black/60 text-white flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${status === 'connected' ? 'bg-red-500 animate-pulse' : status === 'waiting' ? 'bg-yellow-400' : status === 'connecting' ? 'bg-orange-400' : status === 'error' ? 'bg-red-700' : 'bg-gray-500'}`}></span>
          <span>{status === 'connected' ? 'Live' : status === 'waiting' ? 'Waiting…' : status === 'connecting' ? 'Connecting…' : status === 'error' ? 'Error' : 'Idle'}</span>
        </div>
        {debugInfo && (
          <div className="absolute bottom-2 left-2 right-2 px-2 py-1 rounded text-xs bg-black/80 text-white">
            {debugInfo}
          </div>
        )}
      </div>
      <div className="text-xs text-muted-foreground">
        Check browser console (F12) for detailed logs
      </div>
    </div>
  );
};

export default ProctorVideoReceiver;
