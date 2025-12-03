import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Shield } from "lucide-react";

export default function ProctorSignup() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    confirm: "",
    college: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [candidateFile, setCandidateFile] = useState<File | null>(null);
  const [candidatePreview, setCandidatePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  };

  const onCandidateFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setCandidateFile(f);
    setCandidatePreview(f ? URL.createObjectURL(f) : null);
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.fullName || !form.email || !form.password || !form.confirm || !form.college) {
      toast({ title: "Missing info", description: "Please fill all fields", variant: "destructive" });
      return;
    }
    if (form.password !== form.confirm) {
      toast({ title: "Password mismatch", description: "Passwords do not match", variant: "destructive" });
      return;
    }
    if (!file) {
      toast({ title: "ID card required", description: "Please upload your faculty ID card", variant: "destructive" });
      return;
    }

    if (!candidateFile) {
      toast({ title: "Candidate photo required", description: "Please upload a clear photo of yourself", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const email = form.email.toLowerCase();

      const rawBase = (import.meta as any).env?.VITE_DB_API_URL || "http://localhost:3002/api";
      const baseRoot = rawBase.replace(/\/api\/?$/, "");
      
      console.log('Using API base URL (Proctor):', baseRoot);
      console.log('Full registration URL (Proctor):', `${baseRoot}/auth/teacher/register`);

      const registerRes = await fetch(`${baseRoot}/auth/teacher/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password: form.password,
          full_name: form.fullName,
        }),
      });
      const registerData = await registerRes.json();
      if (!registerRes.ok) {
        throw new Error(registerData?.error || "Registration failed");
      }

      const toDataUrl = (f: File) =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error("Failed to read file"));
          reader.readAsDataURL(f);
        });

      const idCardUrl = await toDataUrl(file);
      const candidatePhotoUrl = await toDataUrl(candidateFile);

      const res = await fetch(`${baseRoot}/accounts/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supabase_user_id: null,
          role: "proctor",
          full_name: form.fullName,
          email,
          college: form.college,
          id_card_url: idCardUrl,
          candidate_photo_url: candidatePhotoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Registration failed");

      toast({ title: "Registration submitted!", description: "Awaiting approval.", variant: "default" });
      navigate("/proctor-login");
    } catch (err: any) {
      const friendly = err?.message || "Something went wrong";
      toast({ title: "Signup failed", description: friendly, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden">
      <div className="absolute inset-0 -z-10" style={{ background: "linear-gradient(135deg,#ede9fe,#e0e7ff,#f5f3ff)" }} />
      <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full blur-3xl opacity-35 bg-gradient-to-br from-violet-400 to-indigo-300" />
      <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full blur-3xl opacity-35 bg-gradient-to-br from-indigo-400 to-violet-300" />

      <Card className="w-full max-w-lg glass-card backdrop-blur-md shadow-lg">
        <CardHeader>
          <CardTitle>Proctor Signup</CardTitle>
          <CardDescription>Create your account. Admin approval required.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input id="fullName" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="college">Institution</Label>
                <Input id="college" value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">Confirm Password</Label>
                <Input id="confirm" type="password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required />
              </div>
            </div>
            <div className="space-y-2">
              <Label>ID Card Image</Label>
              <div className="flex items-center gap-3">
                <Input type="file" accept="image/*" onChange={onFile} />
                <div className="h-10 w-10 rounded-md bg-slate-200 flex items-center justify-center overflow-hidden">
                  {preview ? (
                    // eslint-disable-next-line jsx-a11y/alt-text
                    <img src={preview} className="h-10 w-10 object-cover rounded" />
                  ) : (
                    <Shield className="h-5 w-5 text-slate-500" />
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Candidate Photo</Label>
              <div className="flex items-center gap-3">
                <Input type="file" accept="image/*" onChange={onCandidateFile} />
                <div className="h-10 w-10 rounded-md bg-slate-200 flex items-center justify-center overflow-hidden">
                  {candidatePreview ? (
                    // eslint-disable-next-line jsx-a11y/alt-text
                    <img src={candidatePreview} className="h-10 w-10 object-cover rounded" />
                  ) : (
                    <Shield className="h-5 w-5 text-slate-500" />
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Link to="/proctor-login" className="text-sm text-violet-700 hover:underline">Back to Login</Link>
              <Button type="submit" disabled={loading} className="rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 text-white">
                {loading ? "Submitting..." : "Submit for Approval"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
