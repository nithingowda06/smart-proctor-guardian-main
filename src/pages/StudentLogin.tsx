import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Laptop2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import "@/styles/landing.css";

export default function StudentLogin() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState({
    examCode: "",
    studentName: "",
    studentId: "",
    email: "",
    password: "",
  });

  async function handleLogin() {
    const email = form.email.toLowerCase();
    const password = form.password;
    const rawBase = (import.meta as any).env?.VITE_DB_API_URL || "http://localhost:3002/api";
    const apiBase = rawBase.replace(/\/api\/?$/, "");

    const res = await fetch(`${apiBase}/auth/student/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || "Login failed");
    }
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.examCode || !form.studentName || !form.studentId || !form.email || !form.password) {
      toast({ title: "Missing Information", description: "Please complete all fields", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      await handleLogin();
      // Force role to student for this login path, regardless of account metadata
      const role = "student" as const;

      localStorage.setItem("userRole", role);
      localStorage.setItem("examCode", form.examCode);
      localStorage.setItem("studentName", form.studentName);
      localStorage.setItem("studentId", form.studentId);
      localStorage.setItem("studentEmail", form.email);
      sessionStorage.setItem("userRole", role);
      sessionStorage.setItem("loginTimestamp", new Date().toISOString());

      toast({ title: "Login Successful", description: "Welcome student!" });
      navigate("/student", { replace: true });
    } catch (err: any) {
      console.error("Student login error (Neon)", err);
      const friendly = err?.message || "Login failed. Please try again.";
      toast({ title: "Login Failed", description: friendly, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden">
      {/* Student gradient background (blue→cyan) */}
      <div className="absolute inset-0 -z-10" style={{
        background: "linear-gradient(135deg, #e0f2fe, #e0f7fa, #eff6ff)",
      }} />
      {/* Corner glows */}
      <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full blur-3xl opacity-40 bg-gradient-to-br from-sky-400 to-cyan-300" />
      <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full blur-3xl opacity-35 bg-gradient-to-br from-cyan-400 to-sky-300" />

      <div className="w-full max-w-md slide-in">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-500 text-white shadow">
            <Laptop2 className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight bg-gradient-to-r from-sky-600 via-sky-500 to-cyan-500 bg-clip-text text-transparent">
            Student Login
          </h1>
          <p className="text-slate-600 text-sm">Access your exam securely</p>
        </div>

        <Card className="w-full glass-card backdrop-blur-md shadow-lg">
          <CardHeader>
            <CardTitle>Welcome back</CardTitle>
            <CardDescription>Sign in to start your exam</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="examCode">Exam Code</Label>
                <Input id="examCode" placeholder="e.g., OS2024" value={form.examCode} onChange={(e) => setForm({ ...form, examCode: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="studentName">Full Name</Label>
                <Input id="studentName" placeholder="Your name" value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="studentId">Student ID</Label>
                <Input id="studentId" placeholder="Your ID" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="you@university.edu" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" placeholder="Enter your password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
              </div>
              <Button type="submit" className="w-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-md hover:shadow-lg">
                {isLoading ? "Signing in..." : "Start Exam"}
              </Button>
              <div className="text-sm text-center text-slate-600">
                <span>Are you a proctor? </span>
                <Link to="/proctor-login" className="text-sky-600 hover:underline">Log in here</Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
