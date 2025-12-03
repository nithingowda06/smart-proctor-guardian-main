import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, AlertTriangle, CheckCircle, Activity, Brain, Shield } from 'lucide-react';

interface ViolationData {
  timestamp: number;
  type: string;
  message: string;
  severity: 'low' | 'medium' | 'high';
}

interface AnalyticsDashboardProps {
  violations: ViolationData[];
  isActive: boolean;
}

export const AnalyticsDashboard = ({ violations, isActive }: AnalyticsDashboardProps) => {
  const [timeSeriesData, setTimeSeriesData] = useState<any[]>([]);
  const [violationTypes, setViolationTypes] = useState<any[]>([]);
  const [overallRisk, setOverallRisk] = useState(0);
  const [sessionTime, setSessionTime] = useState(0);

  useEffect(() => {
    if (!isActive) return;

    const interval = setInterval(() => {
      setSessionTime(prev => prev + 1);
      
      // Generate time series data
      const now = Date.now();
      const newDataPoint = {
        time: new Date(now).toLocaleTimeString(),
        riskScore: Math.max(0, 100 - violations.length * 5),
        violations: violations.filter(v => now - v.timestamp < 60000).length,
        focusScore: Math.max(0, 100 - violations.length * 3),
      };

      setTimeSeriesData(prev => [...prev.slice(-20), newDataPoint]);
    }, 5000);

    return () => clearInterval(interval);
  }, [isActive, violations]);

  useEffect(() => {
    // Calculate violation type distribution
    const typeCount = violations.reduce((acc, violation) => {
      acc[violation.type] = (acc[violation.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const typeData = Object.entries(typeCount).map(([type, count]) => ({
      name: type.replace('_', ' ').toUpperCase(),
      value: count,
      color: getTypeColor(type)
    }));

    setViolationTypes(typeData);

    // Calculate overall risk
    const recentViolations = violations.filter(v => Date.now() - v.timestamp < 300000); // 5 minutes
    const risk = Math.min(100, recentViolations.length * 10);
    setOverallRisk(risk);
  }, [violations]);

  const getTypeColor = (type: string) => {
    const colors = {
      'no_face': '#ef4444',
      'multiple_faces': '#f97316',
      'behavior': '#eab308',
      'security': '#8b5cf6',
      'audio': '#06b6d4'
    };
    return colors[type as keyof typeof colors] || '#64748b';
  };

  const getRiskLevel = () => {
    if (overallRisk >= 70) return { level: 'HIGH', color: 'destructive', icon: AlertTriangle };
    if (overallRisk >= 40) return { level: 'MEDIUM', color: 'secondary', icon: Activity };
    return { level: 'LOW', color: 'default', icon: CheckCircle };
  };

  const riskInfo = getRiskLevel();
  const RiskIcon = riskInfo.icon;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Activity className="h-4 w-4 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Session Time</p>
                <p className="text-2xl font-bold">{formatTime(sessionTime)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <div>
                <p className="text-sm text-muted-foreground">Total Violations</p>
                <p className="text-2xl font-bold">{violations.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <RiskIcon className="h-4 w-4 text-destructive" />
              <div>
                <p className="text-sm text-muted-foreground">Risk Level</p>
                <Badge variant={riskInfo.color as "destructive" | "secondary" | "default"}>{riskInfo.level}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Brain className="h-4 w-4 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">AI Confidence</p>
                <p className="text-2xl font-bold">{Math.max(0, 100 - violations.length * 2)}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Risk Score Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Shield className="h-5 w-5" />
            <span>Real-time Risk Assessment</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span>Risk Score</span>
              <span>{overallRisk}%</span>
            </div>
            <Progress value={overallRisk} className="h-3" />
            <p className="text-sm text-muted-foreground">
              {overallRisk < 30 ? 'Assessment proceeding normally' :
               overallRisk < 70 ? 'Moderate risk detected - monitoring closely' :
               'High risk - immediate attention required'}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Time Series Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <TrendingUp className="h-4 w-4" />
              <span>Risk Trend</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={timeSeriesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="time" 
                  tick={{ fontSize: 12 }}
                  interval="preserveStartEnd"
                />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area 
                  type="monotone" 
                  dataKey="riskScore" 
                  stroke="#ef4444" 
                  fill="#ef444420" 
                  name="Risk Score"
                />
                <Area 
                  type="monotone" 
                  dataKey="focusScore" 
                  stroke="#22c55e" 
                  fill="#22c55e20" 
                  name="Focus Score"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Violation Types Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Violation Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {violationTypes.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={violationTypes}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {violationTypes.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-48 text-muted-foreground">
                No violations detected
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Violations */}
      {violations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Violations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {violations.slice(-10).reverse().map((violation, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-muted rounded">
                  <div className="flex items-center space-x-3">
                    <Badge variant={
                      violation.severity === 'high' ? ('destructive' as const) :
                      violation.severity === 'medium' ? ('secondary' as const) : ('outline' as const)
                    }>
                      {violation.type.replace('_', ' ').toUpperCase()}
                    </Badge>
                    <span className="text-sm">{violation.message}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(violation.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};