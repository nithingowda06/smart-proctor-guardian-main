import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Shield, Eye, Brain, AlertTriangle } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import LoginHero from "@/components/LoginHero";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { mapSupabaseAuthError } from "@/services/authService";

const Login = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  // Student login state
  const [studentCredentials, setStudentCredentials] = useState({
    examCode: "",
    studentName: "",
    studentId: "",
    email: "",
    password: "",
  });

  // Proctor login state
  const [proctorCredentials, setProctorCredentials] = useState({
    email: "",
    password: "",
  });

  // Sign up state
  const [signup, setSignup] = useState({
    email: "",
    password: "",
    role: "student" as "student" | "proctor",
  });

  // Helper to ensure student exists or reset password (for dev/testing convenience)
  async function ensureStudentUser(email: string) {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password: "temp" });
      if (error?.message?.toLowerCase().includes("invalid login credentials")) {
        console.warn(`Student ${email} does not exist or wrong password`);
        const { error: signupError } = await supabase.auth.signUp({
          email,
          password: "DefaultPass123!",
          options: { data: { role: "student" } },
        });
        if (signupError) console.error("Signup failed", signupError);
        else console.log(`Test student ${email} created`);
      }
    } catch (e) {
      console.error("ensureStudentUser error", e);
    }
  }

  // Forgot password handler for student login
  async function handleForgotPassword(email: string) {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + "/reset-password",
      });
      if (error) throw error;
      toast({ title: "Password Reset", description: "Check your email to reset your password.", variant: "default" });
    } catch (err: any) {
      console.error("Reset password error", err);
      const friendly = mapSupabaseAuthError(err);
      toast({ title: "Error", description: friendly, variant: "destructive" });
    }
  }

  // Generic login helper as requested (student / proctor)
  async function handleLogin(credentials: { email: string; password: string }, role: "student" | "proctor") {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: credentials.email.toLowerCase(),
        password: credentials.password,
      });
      if (error) throw error;

      const session = await supabase.auth.getSession();
      console.log(`${role} session:`, session);

      toast({ title: "Login Successful", description: `Welcome ${role}!`, variant: "default" });
    } catch (err: any) {
      console.error(`Supabase login error (${role})`, err);

      let friendly = mapSupabaseAuthError(err);
      if (err.message?.toLowerCase().includes("email not confirmed")) {
        friendly = "Please verify your email before logging in. Check your inbox for the confirmation link.";
      }

      toast({ title: "Login Failed", description: friendly, variant: "destructive" });
      throw err; // rethrow so callers can decide follow-up behavior
    }
  }

  // Signup helper as requested
  async function handleSignup(signup: { email: string; password: string; role: string }) {
    try {
      const { error } = await supabase.auth.signUp({
        email: signup.email.toLowerCase(),
        password: signup.password,
        options: { data: { role: signup.role } },
      });
      if (error) throw error;

      toast({ title: "Signup Successful", description: "Check your email to confirm your account.", variant: "default" });
    } catch (err: any) {
      console.error("Supabase signup error", err);

      let friendly = mapSupabaseAuthError(err);
      if (err.message?.toLowerCase().includes("email not confirmed")) {
        friendly = "Please verify your email before logging in. Check your inbox for the confirmation link.";
      }

      toast({ title: "Signup Failed", description: friendly, variant: "destructive" });
      throw err;
    }
  }

  const onStudentLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentCredentials.examCode || !studentCredentials.studentName || !studentCredentials.studentId || !studentCredentials.email || !studentCredentials.password) {
      toast({
        title: "Missing Information", 
        description: "Please fill in all required fields (including password)",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    
    try {
      // Get exams from localStorage (in real app, fetch from Supabase)
      const storedExams = localStorage.getItem('exams');
      const exams = storedExams ? JSON.parse(storedExams) : [];
      
      // Find exam by code
      const examData = exams.find((exam: any) => exam.code === studentCredentials.examCode && exam.isActive);
      
      if (!examData) {
        toast({
          title: "Invalid Exam Code",
          description: "Please check your exam code and try again. Make sure the exam is active.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Use generic login helper
      await handleLogin({ email: studentCredentials.email, password: studentCredentials.password }, 'student');

      // Determine role from current user
      const { data: userResp } = await supabase.auth.getUser();
      const role = (userResp?.user?.user_metadata as any)?.role || (userResp?.user?.app_metadata as any)?.role || 'student';

      // Store in both localStorage (persistent) and sessionStorage (tab-specific for multi-login)
      localStorage.setItem("userRole", role || 'student');
      localStorage.setItem("examCode", studentCredentials.examCode);
      localStorage.setItem("examData", JSON.stringify(examData));
      localStorage.setItem("studentName", studentCredentials.studentName);
      localStorage.setItem("studentId", studentCredentials.studentId);
      localStorage.setItem("studentEmail", studentCredentials.email);
      
      // Also store in sessionStorage for multi-tab support
      sessionStorage.setItem("userRole", role || 'student');
      sessionStorage.setItem("examCode", studentCredentials.examCode);
      sessionStorage.setItem("examData", JSON.stringify(examData));
      sessionStorage.setItem("studentName", studentCredentials.studentName);
      sessionStorage.setItem("studentId", studentCredentials.studentId);
      sessionStorage.setItem("studentEmail", studentCredentials.email);
      sessionStorage.setItem("loginTimestamp", new Date().toISOString());

      setTimeout(() => {
        navigate(role === 'proctor' ? "/proctor-dashboard" : "/student-dashboard");
        setIsLoading(false);
      }, 1000);

    } catch (error: any) {
      // helper already handled toast; just ensure loading state resets
      setIsLoading(false);
    }
  };

  const onProctorLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proctorCredentials.email || !proctorCredentials.password) {
      toast({
        title: "Missing Information",
        description: "Please enter both email and password",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      await handleLogin({ email: proctorCredentials.email, password: proctorCredentials.password }, 'proctor');
      const { data: userResp } = await supabase.auth.getUser();
      const role = (userResp?.user?.user_metadata as any)?.role || (userResp?.user?.app_metadata as any)?.role || 'proctor';
      localStorage.setItem("userRole", role);
      localStorage.setItem("proctorEmail", proctorCredentials.email);
      navigate(role === 'proctor' ? "/proctor-dashboard" : "/student-dashboard");
    } catch (err: any) {
      // helper already handled toast
    } finally {
      setIsLoading(false);
    }
  };

  const onSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signup.email || !signup.password || !signup.role) {
      toast({ title: "Missing Information", description: "Please enter email, password, and select a role.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      await handleSignup({ email: signup.email, password: signup.password, role: signup.role });
    } catch (err: any) {
      // helper already handled toast
    } finally {
      setIsLoading(false);
    }
  };

  const handleRipple = (e: React.MouseEvent<HTMLButtonElement>) => {
    const button = e.currentTarget;
    const circle = document.createElement("span");
    const diameter = Math.max(button.clientWidth, button.clientHeight);
    const radius = diameter / 2;
    circle.style.width = circle.style.height = `${diameter}px`;
    circle.style.left = `${e.clientX - (button.getBoundingClientRect().left + radius)}px`;
    circle.style.top = `${e.clientY - (button.getBoundingClientRect().top + radius)}px`;
    button.appendChild(circle);
    circle.classList.add("ripple");
    const span = document.createElement("span");
    circle.appendChild(span);
    setTimeout(() => circle.remove(), 600);
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden">
      {/* Gradient Background */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-indigo-50 via-sky-50 to-white dark:from-[#0b1220] dark:via-[#0f172a] dark:to-[#0b1324]" />
      <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full blur-3xl opacity-30 bg-gradient-to-br from-indigo-400 to-cyan-300 dark:from-indigo-700 dark:to-cyan-600" />
      <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full blur-3xl opacity-30 bg-gradient-to-br from-purple-400 to-pink-300 dark:from-purple-700 dark:to-pink-600" />

        <div className="grid lg:grid-cols-2 w-full max-w-6xl items-stretch">
        <LoginHero />      <div className="w-full max-w-4xl slide-in">
        {/* Header */}
        <div className="relative text-center mb-8">
          <div className="absolute right-0 -top-2"><ThemeToggle /></div>
          <div className="flex items-center justify-center gap-3 mb-3">
            <div className="p-2 rounded-lg glass">
              <Shield className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 bg-clip-text text-transparent tracking-tight">
              Smart Proctor Guardian
            </h1>
          </div>
          <p className="text-muted-foreground text-base md:text-lg">
            Secure, real-time AI proctoring for academic integrity
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="flex items-center gap-3 p-4 rounded-lg border glass hover-lift gradient-border">
            <div className="h-10 w-10 rounded-lg icon-gradient-green flex items-center justify-center text-white">
              <Eye className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold">Live Monitoring</h3>
              <p className="text-sm text-muted-foreground">Real-time face detection</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 rounded-lg border glass hover-lift gradient-border">
            <div className="h-10 w-10 rounded-lg icon-gradient-blue flex items-center justify-center text-white">
              <Brain className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold">AI Analysis</h3>
              <p className="text-sm text-muted-foreground">Behavior pattern detection</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 rounded-lg border glass hover-lift gradient-border">
            <div className="h-10 w-10 rounded-lg icon-gradient-red flex items-center justify-center text-white">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold">Security Alerts</h3>
              <p className="text-sm text-muted-foreground">Instant violation detection</p>
            </div>
          </div>
        </div>

        {/* Login Forms */}
        <Card className="w-full max-w-md mx-auto glass border backdrop-blur-md">
          <CardHeader>
            <CardTitle>Access SecureExam</CardTitle>
            <CardDescription>
              Choose your access method to continue
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="login">
              <TabsList className="grid w-full grid-cols-2 rounded-xl p-1 bg-muted/50">
                <TabsTrigger value="login" className="flex items-center gap-2 data-[state=active]:bg-background rounded-lg">
                  <Eye className="h-4 w-4" />
                  Login
                </TabsTrigger>
                <TabsTrigger value="signup" className="flex items-center gap-2 data-[state=active]:bg-background rounded-lg">
                  <Brain className="h-4 w-4" />
                  Sign Up
                </TabsTrigger>
              </TabsList>

              <TabsContent value="login" className="space-y-6">
                {/* Student Login */}
                <form onSubmit={onStudentLoginSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="examCode">Exam Code</Label>
                    <Input
                      id="examCode"
                      placeholder="Enter exam access code (e.g., OS2024)"
                      value={studentCredentials.examCode}
                      onChange={(e) => 
                        setStudentCredentials(prev => ({ ...prev, examCode: e.target.value }))
                      }
                      required
                      className="transition-transform focus:scale-[1.02]"
                    />
                    <p className="text-xs text-muted-foreground">Provided by your instructor</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="studentName">Full Name</Label>
                    <Input
                      id="studentName"
                      placeholder="Enter your full name"
                      value={studentCredentials.studentName}
                      onChange={(e) => 
                        setStudentCredentials(prev => ({ ...prev, studentName: e.target.value }))
                      }
                      required
                      className="transition-transform focus:scale-[1.02]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="studentId">Student ID</Label>
                    <Input
                      id="studentId"
                      placeholder="Enter your student ID"
                      value={studentCredentials.studentId}
                      onChange={(e) => 
                        setStudentCredentials(prev => ({ ...prev, studentId: e.target.value }))
                      }
                      required
                      className="transition-transform focus:scale-[1.02]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="studentEmail">Email</Label>
                    <Input
                      id="studentEmail"
                      type="email"
                      placeholder="Enter your email address"
                      value={studentCredentials.email}
                      onChange={(e) => 
                        setStudentCredentials(prev => ({ ...prev, email: e.target.value }))
                      }
                      required
                      className="transition-transform focus:scale-[1.02]"
                    />
                    <p className="text-xs text-muted-foreground">We’ll use this for exam notifications</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="studentPassword">Password</Label>
                    <Input
                      id="studentPassword"
                      type="password"
                      placeholder="Enter your password"
                      value={studentCredentials.password}
                      onChange={(e) =>
                        setStudentCredentials(prev => ({ ...prev, password: e.target.value }))
                      }
                      required
                      className="transition-transform focus:scale-[1.02]"
                    />
                    <div className="flex items-center justify-end">
                      <button type="button" className="text-xs text-primary hover:underline"
                        onClick={() => handleForgotPassword(studentCredentials.email)}>
                        Forgot password?
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full btn-gradient text-white ripple" onMouseDown={handleRipple} disabled={isLoading}>
                    {isLoading ? "Accessing..." : "Start Exam"}
                  </Button>
                </form>
                {/* Proctor Login link */}
                <div className="pt-4 border-t text-center text-sm text-muted-foreground">
                  <span>Teacher / Proctor? </span>
                  <Link to="/proctor-login" className="text-primary hover:underline">Go to Proctor Login</Link>
                </div>
              </TabsContent>

              <TabsContent value="signup" className="space-y-4">
                <form onSubmit={onSignupSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signupEmail">Email</Label>
                    <Input
                      id="signupEmail"
                      type="email"
                      placeholder="you@university.edu"
                      value={signup.email}
                      onChange={(e) => setSignup(prev => ({ ...prev, email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signupPassword">Password</Label>
                    <Input
                      id="signupPassword"
                      type="password"
                      placeholder="Create a password"
                      value={signup.password}
                      onChange={(e) => setSignup(prev => ({ ...prev, password: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Role</Label>
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name="role"
                          value="student"
                          checked={signup.role === 'student'}
                          onChange={() => setSignup(prev => ({ ...prev, role: 'student' }))}
                        />
                        Student
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name="role"
                          value="proctor"
                          checked={signup.role === 'proctor'}
                          onChange={() => setSignup(prev => ({ ...prev, role: 'proctor' }))}
                        />
                        Teacher / Proctor
                      </label>
                    </div>
                  </div>
                  <Button type="submit" className="w-full btn-gradient text-white" disabled={isLoading}>
                    {isLoading ? "Creating account..." : "Create Account"}
                  </Button>
                  <p className="text-xs text-muted-foreground">After sign up, please log in.</p>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center mt-8 text-sm text-muted-foreground">
          <p>© 2024 SecureExam Pro. Advanced proctoring for academic integrity.</p>
        </div>
      </div>
    </div>
    </div>
    );
};

export default Login;
