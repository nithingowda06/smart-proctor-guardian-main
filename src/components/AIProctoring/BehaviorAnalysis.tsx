import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Brain, Eye, AlertTriangle, Activity } from 'lucide-react';

interface BehaviorAnalysisProps {
  onViolation: (type: string, message: string) => void;
  isActive: boolean;
}

interface BehaviorMetric {
  timestamp: number;
  lookAwayCount: number;
  headMovements: number;
  focusScore: number;
  suspiciousActivity: string[];
}

export const BehaviorAnalysis = ({ onViolation, isActive }: BehaviorAnalysisProps) => {
  const [metrics, setMetrics] = useState<BehaviorMetric[]>([]);
  const [currentFocusScore, setCurrentFocusScore] = useState(100);
  const [riskLevel, setRiskLevel] = useState<'low' | 'medium' | 'high'>('low');
  const [totalViolations, setTotalViolations] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout>();
  const startTimeRef = useRef<number>(Date.now());

  // Simulate advanced behavior analysis
  useEffect(() => {
    if (!isActive) return;

    intervalRef.current = setInterval(() => {
      // Simulate real behavior analysis
      const lookAwayCount = Math.floor(Math.random() * 3);
      const headMovements = Math.floor(Math.random() * 5);
      const suspiciousActivity: string[] = [];

      // Simulate detection logic
      if (lookAwayCount > 1) suspiciousActivity.push('Frequent looking away');
      if (headMovements > 3) suspiciousActivity.push('Excessive head movement');
      
      // Random chance of detecting tab switching or suspicious keyboard activity
      if (Math.random() < 0.1) suspiciousActivity.push('Tab switching detected');
      if (Math.random() < 0.05) suspiciousActivity.push('Copy/paste activity');

      // Calculate focus score
      const focusScore = Math.max(0, 100 - (lookAwayCount * 10) - (headMovements * 5) - (suspiciousActivity.length * 15));
      setCurrentFocusScore(focusScore);

      // Determine risk level
      let newRiskLevel: 'low' | 'medium' | 'high' = 'low';
      if (focusScore < 70) newRiskLevel = 'medium';
      if (focusScore < 50) newRiskLevel = 'high';
      setRiskLevel(newRiskLevel);

      // Trigger violations
      suspiciousActivity.forEach(activity => {
        onViolation('behavior', activity);
        setTotalViolations(prev => prev + 1);
      });

      // Store metrics
      const metric: BehaviorMetric = {
        timestamp: Date.now(),
        lookAwayCount,
        headMovements,
        focusScore,
        suspiciousActivity
      };

      setMetrics(prev => [...prev.slice(-20), metric]);
    }, 2000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isActive, onViolation]);

  const getRiskColor = () => {
    switch (riskLevel) {
      case 'low': return 'default';
      case 'medium': return 'secondary';
      case 'high': return 'destructive';
    }
  };

  const getProgressColor = () => {
    if (currentFocusScore >= 80) return 'bg-green-500';
    if (currentFocusScore >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const sessionDuration = Math.floor((Date.now() - startTimeRef.current) / 1000 / 60);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Brain className="h-5 w-5" />
            <span>AI Behavior Analysis</span>
          </div>
          <Badge variant={getRiskColor()}>
            Risk: {riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1)}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Focus Score */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium">Focus Score</span>
            <span className="text-sm text-muted-foreground">{currentFocusScore}%</span>
          </div>
          <Progress value={currentFocusScore} className="h-3" />
        </div>

        {/* Real-time Stats */}
        <div className="grid grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-primary">{sessionDuration}</div>
            <div className="text-xs text-muted-foreground">Minutes</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-primary">{totalViolations}</div>
            <div className="text-xs text-muted-foreground">Violations</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-primary">
              {metrics.length > 0 ? metrics[metrics.length - 1].lookAwayCount : 0}
            </div>
            <div className="text-xs text-muted-foreground">Look Away</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-primary">
              {metrics.length > 0 ? metrics[metrics.length - 1].headMovements : 0}
            </div>
            <div className="text-xs text-muted-foreground">Head Move</div>
          </div>
        </div>

        {/* Recent Activity */}
        {metrics.length > 0 && metrics[metrics.length - 1].suspiciousActivity.length > 0 && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Recent suspicious activity: {metrics[metrics.length - 1].suspiciousActivity.join(', ')}
            </AlertDescription>
          </Alert>
        )}

        {/* Behavior Indicators */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Live Monitoring</h4>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center justify-between p-2 bg-muted rounded">
              <span className="text-xs">Eye Tracking</span>
              <Activity className="h-4 w-4 text-green-500 animate-pulse" />
            </div>
            <div className="flex items-center justify-between p-2 bg-muted rounded">
              <span className="text-xs">Head Position</span>
              <Activity className="h-4 w-4 text-blue-500 animate-pulse" />
            </div>
            <div className="flex items-center justify-between p-2 bg-muted rounded">
              <span className="text-xs">Browser Activity</span>
              <Activity className="h-4 w-4 text-purple-500 animate-pulse" />
            </div>
            <div className="flex items-center justify-between p-2 bg-muted rounded">
              <span className="text-xs">Audio Analysis</span>
              <Activity className="h-4 w-4 text-orange-500 animate-pulse" />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};