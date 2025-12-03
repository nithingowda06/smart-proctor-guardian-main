import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Shield } from "lucide-react";
import "@/styles/landing.css";

const ProctorLogin = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [credentials, setCredentials] = useState({ email: "", password: "" });

  async function handleLogin() {
    const email = credentials.email.toLowerCase();
    const password = credentials.password;
    const rawBase = (import.meta as any).env?.VITE_DB_API_URL || "http://localhost:3002/api";
    const apiBase = rawBase.replace(/\/api\/?$/, "");

    try {
      const res = await fetch(`${apiBase}/auth/teacher/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Login failed");
      }

      const role = "proctor" as const;

      // Store in both localStorage and sessionStorage for multi-tab support
      localStorage.setItem("userRole", role);
      localStorage.setItem("proctorEmail", email);
      
      sessionStorage.setItem("userRole", role);
      sessionStorage.setItem("proctorEmail", email);
      sessionStorage.setItem("loginTimestamp", new Date().toISOString());

      toast({ title: "Login Successful", description: "Welcome proctor!" });
      navigate("/proctor-dashboard");
    } catch (err: any) {
      console.error("Proctor login error (Neon)", err);
      const friendly = err?.message || "Login failed. Please try again.";
      toast({ title: "Login Failed", description: friendly, variant: "destructive" });
      throw err;
    }
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credentials.email || !credentials.password) {
      toast({ title: "Missing Information", description: "Please enter both email and password", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      await handleLogin();
    } catch {
      // handled in helper
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden">
      {/* Proctor gradient background (violet→indigo) */}
      <div className="absolute inset-0 -z-10" style={{
        background: "linear-gradient(135deg, #ede9fe, #e0e7ff, #f5f3ff)",
      }} />
      {/* Corner glows */}
      <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full blur-3xl opacity-40 bg-gradient-to-br from-violet-400 to-indigo-300" />
      <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full blur-3xl opacity-35 bg-gradient-to-br from-indigo-400 to-violet-300" />

      <div className="w-full max-w-md slide-in">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight bg-gradient-to-r from-violet-600 via-indigo-600 to-indigo-500 bg-clip-text text-transparent">
            Proctor Login
          </h1>
          <p className="text-slate-600 text-sm">Access the proctor dashboard</p>
        </div>

        <Card className="w-full glass-card backdrop-blur-md shadow-lg">
          <CardHeader>
            <CardTitle>Teacher / Proctor</CardTitle>
            <CardDescription>Sign in with your proctor account</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="proctor@university.edu" value={credentials.email} onChange={(e) => setCredentials({ ...credentials, email: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" placeholder="Enter your password" value={credentials.password} onChange={(e) => setCredentials({ ...credentials, password: e.target.value })} required />
              </div>
              <Button type="submit" className="w-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow-md hover:shadow-lg" disabled={isLoading}>
                {isLoading ? "Signing in..." : "Access Dashboard"}
              </Button>
              <div className="text-sm text-center text-slate-600">
                <span>Student? </span>
                <Link to="/student-login" className="text-violet-600 hover:underline">Log in here</Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ProctorLogin;
