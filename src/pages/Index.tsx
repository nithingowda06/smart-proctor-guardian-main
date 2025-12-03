import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Shield, 
  Camera, 
  Monitor, 
  Clock, 
  CheckCircle, 
  UserCheck,
  BookOpen,
  Settings
} from "lucide-react";
import { FaceDetection } from "@/components/AIProctoring/FaceDetection";
import { BehaviorAnalysis } from "@/components/AIProctoring/BehaviorAnalysis";
import { SecurityMonitor } from "@/components/AIProctoring/SecurityMonitor";
import { AnalyticsDashboard } from "@/components/AIProctoring/AnalyticsDashboard";

const Index = () => {
  const [activeTab, setActiveTab] = useState("home");
  const [studentId, setStudentId] = useState("");
  const [examCode, setExamCode] = useState("");
  const [systemCheckPassed, setSystemCheckPassed] = useState(false);
  const [permissions, setPermissions] = useState({
    camera: "pending",
    microphone: "pending", 
    screenShare: "pending"
  });

  const handleStudentLogin = () => {
    if (studentId && examCode) {
      setActiveTab("system-check");
    }
  };

  const requestCameraPermission = async () => {
    try {
      setPermissions(prev => ({ ...prev, camera: "requesting" }));
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(track => track.stop()); // Stop the stream immediately
      setPermissions(prev => ({ ...prev, camera: "granted" }));
    } catch (error) {
      setPermissions(prev => ({ ...prev, camera: "denied" }));
    }
  };

  const requestMicrophonePermission = async () => {
    try {
      setPermissions(prev => ({ ...prev, microphone: "requesting" }));
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop()); // Stop the stream immediately
      setPermissions(prev => ({ ...prev, microphone: "granted" }));
    } catch (error) {
      setPermissions(prev => ({ ...prev, microphone: "denied" }));
    }
  };

  const requestScreenSharePermission = async () => {
    try {
      setPermissions(prev => ({ ...prev, screenShare: "requesting" }));
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      stream.getTracks().forEach(track => track.stop()); // Stop the stream immediately
      setPermissions(prev => ({ ...prev, screenShare: "granted" }));
    } catch (error) {
      setPermissions(prev => ({ ...prev, screenShare: "denied" }));
    }
  };

  const allPermissionsGranted = permissions.camera === "granted" && 
    permissions.microphone === "granted" && 
    permissions.screenShare === "granted";

  const handleStartAssessment = () => {
    if (allPermissionsGranted) {
      setSystemCheckPassed(true);
      setActiveTab("assessment");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        {/* Header */}
        <div className="border-b bg-card/80 backdrop-blur-sm shadow-elegant">
          <div className="container mx-auto px-4 py-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3 animate-fade-in">
                <div className="p-2 bg-gradient-primary rounded-xl shadow-glow animate-pulse-glow">
                  <Shield className="h-8 w-8 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                    SmartProctor
                  </h1>
                  <p className="text-sm text-muted-foreground font-medium">Secure Assessment Platform</p>
                </div>
              </div>
              <div className="glass rounded-full p-1 animate-scale-in">
                <TabsList className="bg-transparent border-0 grid w-fit grid-cols-4">
                  <TabsTrigger value="home" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all duration-300 hover:bg-primary/10">Home</TabsTrigger>
                  <TabsTrigger value="student" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all duration-300 hover:bg-primary/10">Student Portal</TabsTrigger>
                  <TabsTrigger value="system-check" disabled={!studentId || !examCode} className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all duration-300 hover:bg-primary/10">System Check</TabsTrigger>
                  <TabsTrigger value="assessment" disabled={!systemCheckPassed} className="data-[state=active]:bg-success data-[state=active]:text-success-foreground transition-all duration-300 hover:bg-success/10">Assessment</TabsTrigger>
                </TabsList>
              </div>
            </div>
          </div>
        </div>

        {/* Home Page */}
        <TabsContent value="home" className="mt-0">
          <div className="container mx-auto px-4 py-12">
            {/* Hero Section */}
            <div className="text-center mb-16 animate-fade-in">
              <div className="relative">
                <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight">
                  <span className="bg-gradient-hero bg-clip-text text-transparent animate-float">
                    Secure Online
                  </span>
                  <span className="bg-gradient-primary bg-clip-text text-transparent block">
                    Assessment Platform
                  </span>
                </h1>
                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-4 w-32 h-32 bg-primary/10 rounded-full blur-3xl animate-pulse-slow"></div>
              </div>
              <p className="text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed animate-slide-up">
                Advanced AI-powered proctoring ensures academic integrity while providing a seamless assessment experience with real-time monitoring and fraud detection.
              </p>
              <Button 
                size="lg" 
                variant="premium"
                onClick={() => setActiveTab("student")}
                className="text-lg px-10 py-6 animate-scale-in hover-lift"
              >
                Start Your Assessment
              </Button>
            </div>

            {/* Features Grid */}
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
              <Card className="card-enhanced hover-lift animate-fade-in">
                <CardHeader>
                  <div className="p-3 bg-gradient-primary rounded-xl w-fit mb-4 shadow-glow">
                    <Camera className="h-8 w-8 text-primary-foreground" />
                  </div>
                  <CardTitle className="text-xl">Face Detection</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base leading-relaxed">
                    Real-time facial recognition ensures the right person is taking the exam with advanced AI monitoring.
                  </CardDescription>
                </CardContent>
              </Card>

              <Card className="card-enhanced hover-lift animate-fade-in" style={{ animationDelay: '0.1s' }}>
                <CardHeader>
                  <div className="p-3 bg-gradient-security rounded-xl w-fit mb-4 shadow-security">
                    <Monitor className="h-8 w-8 text-success-foreground" />
                  </div>
                  <CardTitle className="text-xl">Screen Monitoring</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base leading-relaxed">
                    Advanced screen sharing detection prevents unauthorized browser activity and maintains integrity.
                  </CardDescription>
                </CardContent>
              </Card>

              <Card className="card-enhanced hover-lift animate-fade-in" style={{ animationDelay: '0.2s' }}>
                <CardHeader>
                  <div className="p-3 bg-gradient-hero rounded-xl w-fit mb-4 shadow-glow">
                    <Clock className="h-8 w-8 text-primary-foreground" />
                  </div>
                  <CardTitle className="text-xl">Time Management</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base leading-relaxed">
                    Precise timing controls with automatic submission and intelligent break management systems.
                  </CardDescription>
                </CardContent>
              </Card>

              <Card className="card-enhanced hover-lift animate-fade-in" style={{ animationDelay: '0.3s' }}>
                <CardHeader>
                  <div className="p-3 bg-gradient-primary rounded-xl w-fit mb-4 shadow-glow">
                    <Shield className="h-8 w-8 text-primary-foreground" />
                  </div>
                  <CardTitle className="text-xl">Secure Environment</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base leading-relaxed">
                    Browser lockdown and secure environment protocols ensure complete assessment integrity.
                  </CardDescription>
                </CardContent>
              </Card>
            </div>

            {/* Statistics */}
            <div className="bg-muted rounded-lg p-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
                <div>
                  <div className="text-3xl font-bold text-primary mb-2">50,000+</div>
                  <div className="text-muted-foreground">Assessments Completed</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-primary mb-2">99.8%</div>
                  <div className="text-muted-foreground">Security Success Rate</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-primary mb-2">500+</div>
                  <div className="text-muted-foreground">Educational Institutions</div>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Student Portal */}
        <TabsContent value="student" className="mt-0">
          <div className="container mx-auto px-4 py-12">
            <div className="max-w-md mx-auto">
              <Card>
                <CardHeader>
                  <CardTitle className="text-center">Student Login</CardTitle>
                  <CardDescription className="text-center">
                    Enter your credentials to access your assessment
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="student-id">Student ID</Label>
                    <Input
                      id="student-id"
                      placeholder="Enter your student ID"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="exam-code">Exam Code</Label>
                    <Input
                      id="exam-code"
                      placeholder="Enter exam code"
                      value={examCode}
                      onChange={(e) => setExamCode(e.target.value)}
                    />
                  </div>
                  <Button 
                    className="w-full" 
                    onClick={handleStudentLogin}
                    disabled={!studentId || !examCode}
                  >
                    Continue to System Check
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* System Check */}
        <TabsContent value="system-check" className="mt-0">
          <div className="container mx-auto px-4 py-12">
            <div className="max-w-2xl mx-auto">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Settings className="h-6 w-6" />
                    <span>System Requirements Check</span>
                  </CardTitle>
                  <CardDescription>
                    We need to verify your system meets the requirements for a secure assessment
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Camera Check */}
                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <Camera className="h-5 w-5" />
                      <div>
                        <div className="font-medium">Camera Access</div>
                        <div className="text-sm text-muted-foreground">Required for identity verification</div>
                      </div>
                    </div>
                    {permissions.camera === "pending" && (
                      <Button size="sm" onClick={requestCameraPermission}>
                        Grant Access
                      </Button>
                    )}
                    {permissions.camera === "requesting" && (
                      <Badge variant="outline">Requesting...</Badge>
                    )}
                    {permissions.camera === "granted" && (
                      <Badge variant="default">
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Granted
                      </Badge>
                    )}
                    {permissions.camera === "denied" && (
                      <Badge variant="destructive">Denied</Badge>
                    )}
                  </div>

                  {/* Microphone Check */}
                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <UserCheck className="h-5 w-5" />
                      <div>
                        <div className="font-medium">Microphone Access</div>
                        <div className="text-sm text-muted-foreground">Required for audio monitoring</div>
                      </div>
                    </div>
                    {permissions.microphone === "pending" && (
                      <Button size="sm" onClick={requestMicrophonePermission}>
                        Grant Access
                      </Button>
                    )}
                    {permissions.microphone === "requesting" && (
                      <Badge variant="outline">Requesting...</Badge>
                    )}
                    {permissions.microphone === "granted" && (
                      <Badge variant="default">
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Granted
                      </Badge>
                    )}
                    {permissions.microphone === "denied" && (
                      <Badge variant="destructive">Denied</Badge>
                    )}
                  </div>

                  {/* Screen Share */}
                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <Monitor className="h-5 w-5" />
                      <div>
                        <div className="font-medium">Screen Sharing</div>
                        <div className="text-sm text-muted-foreground">Required for screen monitoring</div>
                      </div>
                    </div>
                    {permissions.screenShare === "pending" && (
                      <Button size="sm" onClick={requestScreenSharePermission}>
                        Grant Access
                      </Button>
                    )}
                    {permissions.screenShare === "requesting" && (
                      <Badge variant="outline">Requesting...</Badge>
                    )}
                    {permissions.screenShare === "granted" && (
                      <Badge variant="default">
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Granted
                      </Badge>
                    )}
                    {permissions.screenShare === "denied" && (
                      <Badge variant="destructive">Denied</Badge>
                    )}
                  </div>

                  {allPermissionsGranted && (
                    <Alert>
                      <Shield className="h-4 w-4" />
                      <AlertDescription>
                        All system checks passed! You can now proceed to your assessment. 
                        Make sure you're in a quiet, well-lit room with stable internet connection.
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button 
                    className="w-full" 
                    onClick={handleStartAssessment}
                    disabled={!allPermissionsGranted}
                  >
                    Start Assessment
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Assessment Interface */}
        <TabsContent value="assessment" className="mt-0">
          <AssessmentInterface />
        </TabsContent>
      </Tabs>
    </div>
  );
};

const AssessmentInterface = () => {
  const [violations, setViolations] = useState<any[]>([]);

  const handleViolation = (type: string, message: string) => {
    const violation = {
      timestamp: Date.now(),
      type,
      message,
      severity: type === 'security' ? 'high' : type === 'no_face' ? 'medium' : 'low'
    };
    setViolations(prev => [...prev, violation]);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      {/* Header */}
      <div className="border-b bg-card/80 backdrop-blur-sm shadow-elegant">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-gradient-primary rounded-xl shadow-glow">
                <BookOpen className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                  Assessment in Progress
                </h1>
                <p className="text-sm text-muted-foreground">AI Proctoring Active</p>
              </div>
            </div>
            <Badge variant="destructive" className="animate-pulse">
              LIVE MONITORING
            </Badge>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        {/* AI Monitoring Dashboard */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <FaceDetection onViolation={handleViolation} isActive={true} />
          <BehaviorAnalysis onViolation={handleViolation} isActive={true} />
          <SecurityMonitor onViolation={handleViolation} isActive={true} />
        </div>

        {/* Analytics Dashboard */}
        <div className="mb-6">
          <AnalyticsDashboard violations={violations} isActive={true} />
        </div>

        {/* Assessment Content */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Advanced Mathematics Assessment</span>
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4" />
                <span className="text-sm">45:30 remaining</span>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Sample Questions */}
            <div className="space-y-4">
              <div className="p-4 border rounded-lg">
                <h3 className="font-semibold mb-2">Question 1 of 20</h3>
                <p className="mb-4">
                  Solve the differential equation: dy/dx = 2x + 3y, given that y(0) = 1
                </p>
                <div className="space-y-2">
                  <label className="flex items-center space-x-2">
                    <input type="radio" name="q1" value="a" />
                    <span>y = e^(3x) - (2x/3) - (2/9)</span>
                  </label>
                  <label className="flex items-center space-x-2">
                    <input type="radio" name="q1" value="b" />
                    <span>y = (11/9)e^(3x) - (2x/3) - (2/9)</span>
                  </label>
                  <label className="flex items-center space-x-2">
                    <input type="radio" name="q1" value="c" />
                    <span>y = e^(2x) + 3x</span>
                  </label>
                  <label className="flex items-center space-x-2">
                    <input type="radio" name="q1" value="d" />
                    <span>y = 2x^2 + 3xy</span>
                  </label>
                </div>
              </div>

              <div className="p-4 border rounded-lg">
                <h3 className="font-semibold mb-2">Question 2 of 20</h3>
                <p className="mb-4">
                  Find the limit: lim(x→∞) (3x² + 2x - 1)/(x² - 4x + 3)
                </p>
                <input 
                  type="text" 
                  placeholder="Enter your answer..." 
                  className="w-full p-2 border rounded"
                />
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="outline">Previous</Button>
              <Button>Next Question</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Index;