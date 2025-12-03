import { useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ImageIcon, ShieldCheck } from "lucide-react";

export default function StudentSignup() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    confirm: "",
    college: "",
  });
  const [idCardFile, setIdCardFile] = useState<File | null>(null);
  const [idCardPreview, setIdCardPreview] = useState<string | null>(null);
  const [candidatePhotoFile, setCandidatePhotoFile] = useState<File | null>(null);
  const [candidatePhotoPreview, setCandidatePhotoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number>(0);

  const passwordStrength = useMemo(() => {
    const v = form.password;
    let score = 0;
    if (v.length >= 8) score++;
    if (/[A-Z]/.test(v)) score++;
    if (/[a-z]/.test(v)) score++;
    if (/[0-9]/.test(v)) score++;
    if (/[^A-Za-z0-9]/.test(v)) score++;
    return Math.min(5, score);
  }, [form.password]);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>, type: 'idCard' | 'candidatePhoto') => {
    const f = e.target.files?.[0] || null;
    if (f) {
      // validate type and size (≤ 2MB, image only)
      if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) {
        setErrorMsg("Please upload an image file (JPG/PNG/WEBP)");
        return;
      }
      if (f.size > 2 * 1024 * 1024) {
        setErrorMsg("File too large. Max 2 MB");
        return;
      }
    }
    setErrorMsg(null);
    
    if (type === 'idCard') {
      setIdCardFile(f);
      setIdCardPreview(f ? URL.createObjectURL(f) : null);
    } else {
      setCandidatePhotoFile(f);
      setCandidatePhotoPreview(f ? URL.createObjectURL(f) : null);
    }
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
    if (!idCardFile) {
      toast({ title: "ID card required", description: "Please upload your college ID card", variant: "destructive" });
      return;
    }
    if (!candidatePhotoFile) {
      toast({ title: "Photo required", description: "Please upload your candidate photo", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const email = form.email.toLowerCase();

      const rawBase = (import.meta as any).env?.VITE_DB_API_URL || "http://localhost:3002/api";
      const baseRoot = rawBase.replace(/\/api\/?$/, "");
      
      console.log('Using API base URL:', baseRoot);
      console.log('Full registration URL:', `${baseRoot}/auth/student/register`);

      const registerRes = await fetch(`${baseRoot}/auth/student/register`, {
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

      const [idCardUrl, candidatePhotoUrl] = await Promise.all([
        toDataUrl(idCardFile),
        toDataUrl(candidatePhotoFile)
      ]);

      const res = await fetch(`${baseRoot}/accounts/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supabase_user_id: null,
          role: "student",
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
      navigate("/student-login");
    } catch (err: any) {
      console.error("Student signup failed:", err);
      let friendly = err?.message || "Something went wrong";
      toast({ title: "Signup failed", description: friendly, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden">
      <div className="absolute inset-0 -z-10" style={{ background: "linear-gradient(135deg,#e0f2fe,#e0f7fa,#eff6ff)" }} />
      <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full blur-3xl opacity-30 bg-gradient-to-br from-sky-400 to-cyan-300" />
      <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full blur-3xl opacity-30 bg-gradient-to-br from-cyan-400 to-sky-300" />

      <Card className="w-full max-w-lg glass-card backdrop-blur-md shadow-lg">
        <CardHeader>
          <CardTitle>Student Signup</CardTitle>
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
                <Label htmlFor="college">College</Label>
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
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>College ID Card</Label>
                <div className="flex items-center gap-3">
                  <Input type="file" accept="image/*" onChange={(e) => onFile(e, 'idCard')} />
                  <div className="h-10 w-10 rounded-md bg-slate-200 flex items-center justify-center overflow-hidden">
                    {idCardPreview ? (
                      // eslint-disable-next-line jsx-a11y/alt-text
                      <img src={idCardPreview} className="h-10 w-10 object-cover rounded" />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-slate-500" />
                    )}
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Candidate Photo</Label>
                <div className="flex items-center gap-3">
                  <Input type="file" accept="image/*" onChange={(e) => onFile(e, 'candidatePhoto')} />
                  <div className="h-10 w-10 rounded-md bg-slate-200 flex items-center justify-center overflow-hidden">
                    {candidatePhotoPreview ? (
                      // eslint-disable-next-line jsx-a11y/alt-text
                      <img src={candidatePhotoPreview} className="h-10 w-10 object-cover rounded" />
                    ) : (
                      <ShieldCheck className="h-5 w-5 text-slate-500" />
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Link to="/student-login" className="text-sm text-sky-700 hover:underline">Back to Login</Link>
              <Button type="submit" disabled={loading} className="rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 text-white">
                {loading ? "Submitting..." : "Submit for Approval"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
