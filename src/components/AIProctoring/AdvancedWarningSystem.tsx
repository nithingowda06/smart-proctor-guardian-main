import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  AlertTriangle, 
  Eye, 
  Users, 
  MessageSquare, 
  Monitor, 
  Clock,
  ShieldAlert,
  CheckCircle2,
  XCircle
} from 'lucide-react';

interface Warning {
  id: string;
  type: 'no_face' | 'multiple_faces' | 'looking_away' | 'talking' | 'tab_switch' | 'other';
  message: string;
  timestamp: number;
  severity: 'low' | 'medium' | 'high';
  acknowledged: boolean;
}

interface AdvancedWarningSystemProps {
  violations: Array<{
    timestamp: number;
    type: string;
    message: string;
    severity: 'low' | 'medium' | 'high';
  }>;
  currentState?: {
    faceCount: number;
    eyeGazeDirection?: string;
    isTalking?: boolean;
    eyebrowsRaised?: boolean;
  };
  maxViolations?: number;
}

export const AdvancedWarningSystem = ({ 
  violations, 
  currentState,
  maxViolations = 5 
}: AdvancedWarningSystemProps) => {
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [violationProgress, setViolationProgress] = useState(0);

  useEffect(() => {
    // Convert violations to warnings
    const newWarnings: Warning[] = violations.map((v, idx) => ({
      id: `${v.timestamp}-${idx}`,
      type: v.type.toLowerCase().replace(/\s+/g, '_') as any,
      message: v.message,
      timestamp: v.timestamp,
      severity: v.severity,
      acknowledged: false
    }));
    setWarnings(newWarnings);

    // Calculate progress
    const highSeverityCount = violations.filter(v => v.severity === 'high').length;
    const progress = (highSeverityCount / maxViolations) * 100;
    setViolationProgress(Math.min(progress, 100));
  }, [violations, maxViolations]);

  const getWarningIcon = (type: string) => {
    switch (type) {
      case 'no_face': return <Eye className="h-4 w-4" />;
      case 'multiple_faces': return <Users className="h-4 w-4" />;
      case 'looking_away': return <Eye className="h-4 w-4" />;
      case 'talking': return <MessageSquare className="h-4 w-4" />;
      case 'tab_switch': return <Monitor className="h-4 w-4" />;
      default: return <AlertTriangle className="h-4 w-4" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'low': return 'bg-yellow-500';
      case 'medium': return 'bg-orange-500';
      case 'high': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getProgressColor = () => {
    if (violationProgress < 40) return 'bg-green-500';
    if (violationProgress < 70) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const recentWarnings = warnings.slice(-5).reverse();
  const highSeverityCount = warnings.filter(w => w.severity === 'high').length;

  return (
    <Card className="w-full border-2 border-orange-200 dark:border-orange-900 shadow-lg">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="h-5 w-5 text-orange-500" />
            <span>Warning System</span>
          </div>
          <Badge variant={violationProgress > 70 ? 'destructive' : violationProgress > 40 ? 'default' : 'secondary'}>
            {highSeverityCount}/{maxViolations}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Violation Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Violation Level</span>
            <span className={`font-semibold ${violationProgress > 70 ? 'text-red-500' : violationProgress > 40 ? 'text-yellow-500' : 'text-green-500'}`}>
              {violationProgress.toFixed(0)}%
            </span>
          </div>
          <div className="relative">
            <Progress value={violationProgress} className="h-3" />
            <div className={`absolute inset-0 h-3 rounded-full ${getProgressColor()} transition-all`} 
                 style={{ width: `${violationProgress}%`, opacity: 0.8 }} />
          </div>
          {violationProgress > 70 && (
            <Alert variant="destructive" className="py-2">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                Critical: Approaching maximum violations. Exam may be terminated.
              </AlertDescription>
            </Alert>
          )}
        </div>

        {/* Current State Indicators */}
        {currentState && (
          <div className="grid grid-cols-2 gap-2">
            <div className={`flex items-center gap-2 p-2 rounded-lg border ${currentState.faceCount === 1 ? 'bg-green-50 dark:bg-green-950 border-green-300' : 'bg-red-50 dark:bg-red-950 border-red-300'}`}>
              {currentState.faceCount === 1 ? (
                <CheckCircle2 className="h-4 w-4 text-green-600" />
              ) : (
                <XCircle className="h-4 w-4 text-red-600" />
              )}
              <div className="text-xs">
                <div className="font-semibold">Face: {currentState.faceCount}</div>
                <div className="text-muted-foreground">
                  {currentState.faceCount === 1 ? 'OK' : currentState.faceCount === 0 ? 'Missing' : 'Multiple'}
                </div>
              </div>
            </div>

            <div className={`flex items-center gap-2 p-2 rounded-lg border ${currentState.eyeGazeDirection === 'center' ? 'bg-green-50 dark:bg-green-950 border-green-300' : 'bg-yellow-50 dark:bg-yellow-950 border-yellow-300'}`}>
              <Eye className={`h-4 w-4 ${currentState.eyeGazeDirection === 'center' ? 'text-green-600' : 'text-yellow-600'}`} />
              <div className="text-xs">
                <div className="font-semibold">Gaze</div>
                <div className="text-muted-foreground capitalize">{currentState.eyeGazeDirection || 'center'}</div>
              </div>
            </div>

            <div className={`flex items-center gap-2 p-2 rounded-lg border ${!currentState.isTalking ? 'bg-green-50 dark:bg-green-950 border-green-300' : 'bg-yellow-50 dark:bg-yellow-950 border-yellow-300'}`}>
              <MessageSquare className={`h-4 w-4 ${!currentState.isTalking ? 'text-green-600' : 'text-yellow-600'}`} />
              <div className="text-xs">
                <div className="font-semibold">Speech</div>
                <div className="text-muted-foreground">{currentState.isTalking ? 'Detected' : 'Silent'}</div>
              </div>
            </div>

            <div className={`flex items-center gap-2 p-2 rounded-lg border ${!currentState.eyebrowsRaised ? 'bg-green-50 dark:bg-green-950 border-green-300' : 'bg-blue-50 dark:bg-blue-950 border-blue-300'}`}>
              <span className="text-lg">{currentState.eyebrowsRaised ? '😮' : '😐'}</span>
              <div className="text-xs">
                <div className="font-semibold">Expression</div>
                <div className="text-muted-foreground">{currentState.eyebrowsRaised ? 'Surprised' : 'Neutral'}</div>
              </div>
            </div>
          </div>
        )}

        {/* Recent Warnings List */}
        <div className="space-y-2">
          <div className="text-sm font-semibold text-muted-foreground">Recent Warnings</div>
          {recentWarnings.length === 0 ? (
            <div className="text-center py-4 text-sm text-muted-foreground">
              <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-500" />
              No violations detected
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {recentWarnings.map((warning) => (
                <Alert 
                  key={warning.id} 
                  variant={warning.severity === 'high' ? 'destructive' : 'default'}
                  className="py-2"
                >
                  <div className="flex items-start gap-2">
                    <div className={`mt-0.5 ${warning.severity === 'high' ? 'text-red-600' : warning.severity === 'medium' ? 'text-orange-600' : 'text-yellow-600'}`}>
                      {getWarningIcon(warning.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <AlertDescription className="text-xs">
                        <div className="font-semibold">{warning.message}</div>
                        <div className="text-muted-foreground flex items-center gap-2 mt-1">
                          <Clock className="h-3 w-3" />
                          {new Date(warning.timestamp).toLocaleTimeString()}
                          <Badge variant="outline" className="text-xs px-1 py-0">
                            {warning.severity}
                          </Badge>
                        </div>
                      </AlertDescription>
                    </div>
                  </div>
                </Alert>
              ))}
            </div>
          )}
        </div>

        {/* Warning Summary */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t">
          <div className="text-center">
            <div className="text-lg font-bold text-red-500">{warnings.filter(w => w.severity === 'high').length}</div>
            <div className="text-xs text-muted-foreground">High</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-orange-500">{warnings.filter(w => w.severity === 'medium').length}</div>
            <div className="text-xs text-muted-foreground">Medium</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-yellow-500">{warnings.filter(w => w.severity === 'low').length}</div>
            <div className="text-xs text-muted-foreground">Low</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
