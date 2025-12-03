import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import ProctorVideoReceiver from "@/components/LiveStreaming/ProctorVideoReceiver";

interface LiveMonitoringModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
  sessionId?: string | null;
  studentName?: string;
}

export default function LiveMonitoringModal({ open, onOpenChange, studentId, sessionId, studentName }: LiveMonitoringModalProps) {
  const [captures, setCaptures] = useState<any[]>([]);
  const [violations, setViolations] = useState<any[]>([]);

  // Load initial data and subscribe to updates
  useEffect(() => {
    const load = () => {
      try {
        const allCaps = JSON.parse(localStorage.getItem('proctor_captures') || '[]');
        let myCaps = Array.isArray(allCaps) ? allCaps.filter((c: any) => c.studentId === studentId && (!sessionId || c.sessionId === sessionId)) : [];
        // Fallback: if no captures by studentId, try sessionId-only match
        if (myCaps.length === 0 && sessionId) {
          myCaps = Array.isArray(allCaps) ? allCaps.filter((c: any) => c.sessionId === sessionId) : [];
        }
        // Final fallback: take latest few from all
        if (myCaps.length === 0 && Array.isArray(allCaps)) {
          myCaps = allCaps.slice(0, 12);
        }
        // Sort by timestamp desc
        myCaps.sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setCaptures(myCaps);
      } catch {}
      try {
        const allVios = JSON.parse(localStorage.getItem('proctor_violations') || '[]');
        const myVios = Array.isArray(allVios) ? allVios.filter((v: any) => v.studentId === studentId) : [];
        setViolations(myVios);
      } catch {}
    };
    load();

    const onStorage = (e: StorageEvent) => {
      if (!e.key || (e.key !== 'proctor_captures' && e.key !== 'proctor_violations')) return;
      load();
    };
    window.addEventListener('storage', onStorage);

    const poll = setInterval(load, 1000);
    return () => {
      window.removeEventListener('storage', onStorage);
      clearInterval(poll);
    };
  }, [studentId, sessionId]);

  const latestCapture = useMemo(() => captures[0], [captures]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>
            Live Monitoring{studentName ? ` - ${studentName}` : ''}
          </DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardContent className="p-4 space-y-3">
              <div className="mb-1 text-sm text-muted-foreground">Live Camera Feed</div>
              <ProctorVideoReceiver sessionId={sessionId} studentId={studentId} isOpen={open} />
              <div className="text-xs text-muted-foreground">If live feed is not available, recent snapshots are shown below.</div>
              <Separator />
              <div className="text-sm text-muted-foreground">Latest Snapshot</div>
              <div className="w-full aspect-video bg-muted rounded-md border flex items-center justify-center overflow-hidden">
                {latestCapture ? (
                  <img src={latestCapture.dataUrl || latestCapture.imageData} alt="Latest snapshot" className="w-full h-full object-contain" />
                ) : (
                  <div className="text-muted-foreground">Waiting for snapshots...</div>
                )}
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                {latestCapture ? new Date(latestCapture.timestamp).toLocaleString() : ''}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-muted-foreground">Violations</div>
                    <div className="text-2xl font-bold">{violations.length}</div>
                  </div>
                  <Badge variant={violations.length > 0 ? 'destructive' : 'secondary'}>
                    {violations.length > 0 ? 'Alerts' : 'Clean'}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="text-sm font-medium mb-2">Recent Screenshots</div>
                <div className="grid grid-cols-3 gap-2 max-h-64 overflow-auto pr-1">
                  {captures.slice(0, 30).map((c) => (
                    <img key={c.id} src={c.dataUrl || c.imageData} alt="snapshot" className="w-full h-20 object-cover rounded border" />
                  ))}
                  {captures.length === 0 && (
                    <div className="col-span-3 text-sm text-muted-foreground">No captures yet</div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <Separator className="my-2" />
        <div className="text-xs text-muted-foreground">
          Note: This live view uses periodic snapshots. For true live streaming, integrate WebRTC screen/camera sharing.
        </div>
      </DialogContent>
    </Dialog>
  );
}
