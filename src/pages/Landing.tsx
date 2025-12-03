import { useState } from "react";
import { Link } from "react-router-dom";
import { Shield, Monitor, Lock, Bot, Users, BarChart2, Database, Cpu, Github, Twitter, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import ParticleBackground from "@/components/ParticleBackground";
import { useRevealOnScroll } from "@/hooks/useRevealOnScroll";
import "@/styles/landing.css";
import RolePanels from "@/components/cta/RolePanels";
import GuardianEye from "@/components/ai/GuardianEye";

// (features removed) — replacing static section with dual-portal layout

export default function Landing() {
  useRevealOnScroll();
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupRole, setSignupRole] = useState<'student'|'proctor'>("student");
  const [signingUp, setSigningUp] = useState(false);

  async function handleCtaSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!signupEmail || !signupPassword) return;
    setSigningUp(true);
    try {
      const raw = (import.meta as any).env?.VITE_DB_API_URL || 'http://localhost:3002/api';
      const base = raw.replace(/\/api\/?$/, '');
      const url = signupRole === 'student' ? `${base}/auth/student/register` : `${base}/auth/teacher/register`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: signupEmail, password: signupPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Signup failed');
      // basic UX: clear and show minimal confirmation visually by button text
      setSignupPassword("");
    } catch (err) {
      console.error('CTA signup error', err);
    } finally {
      setSigningUp(false);
    }
  }
  return (
    <div className="min-h-screen bg-soft-gradient dark:bg-[#0b1220] text-slate-900 dark:text-slate-100">
      {/* Hero */}
      <header className="relative overflow-hidden hero-corner-glows">
        {/* Blue → Violet gradient backdrop */}
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-[#3B82F6]/20 via-transparent to-[#8B5CF6]/25" />
        <ParticleBackground />

        <div className="max-w-6xl mx-auto px-4 pt-16 pb-16">
          <div className="flex flex-col md:flex-row items-center gap-10">
            {/* Left: Headline and CTAs */}
            <div className="flex-1 text-center md:text-left reveal opacity-0 translate-y-4 transition-all duration-700">
              <div className="mt-2 flex items-center justify-center md:justify-start gap-3">
                <GuardianEye />
                <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] bg-clip-text text-transparent">
                  Smart Proctor Guardian
                </h1>
              </div>
              <p className="mt-4 text-slate-600 dark:text-slate-300 max-w-xl md:max-w-2xl">
                AI-powered online exam proctoring with real-time monitoring, automated violation detection, and comprehensive analytics.
              </p>

              <div className="mt-8 flex items-center md:justify-start justify-center gap-3">
                <Link to="/login">
                  <Button className="px-6 py-5 rounded-full font-medium shadow-md hover:shadow-lg transition bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] text-white border-0">
                    Student Login
                  </Button>
                </Link>
                <Link to="/proctor-login">
                  <Button variant="outline" className="px-6 py-5 rounded-full font-medium shadow-sm hover:shadow-md transition border-slate-300/70 dark:border-slate-700/60 bg-white/60 dark:bg-slate-900/50 backdrop-blur">
                    Proctor Login
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right: Futuristic Illustration / 3D card */}
            <div className="flex-1 w-full reveal opacity-0 translate-y-4 transition-all duration-700 delay-150">
              <div className="relative mx-auto md:mx-0 max-w-md rounded-3xl p-6 backdrop-blur bg-white/40 dark:bg-slate-900/40 border border-white/40 dark:border-slate-800 shadow-xl">
                <div className="absolute -top-8 -right-8 h-24 w-24 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#8B5CF6] blur-2xl opacity-50" />
                <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-gradient-to-tr from-[#8B5CF6] to-[#3B82F6] blur-2xl opacity-40" />
                <div className="relative flex flex-col items-center gap-4">
                  <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#8B5CF6] text-white flex items-center justify-center shadow-lg">
                    <Cpu className="h-10 w-10" />
                  </div>
                  <p className="text-center text-sm text-slate-600 dark:text-slate-300 max-w-sm">
                    Intelligent monitoring with face detection, voice activity, and behavioral analytics. Built for integrity at scale.
                  </p>
                  <div className="grid grid-cols-3 gap-3 w-full">
                    {[
                      { Icon: Monitor, label: 'Live' },
                      { Icon: Lock, label: 'Secure' },
                      { Icon: Bot, label: 'AI' },
                    ].map(({ Icon, label }) => (
                      <div key={label} className="rounded-xl border border-white/50 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 backdrop-blur p-3 flex items-center justify-center gap-2">
                        <span className="text-xs text-slate-700 dark:text-slate-300">{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Dual Portal section (replacing Live Intelligence Preview) */}
      <section className="max-w-6xl mx-auto px-4 py-14">
        <div className="reveal opacity-0 translate-y-4 transition-all duration-700">
          <RolePanels />
        </div>

        {/* Guidelines Panel */}
        <div className="reveal opacity-0 translate-y-4 transition-all duration-700 mt-8">
          <div className="glass-card rounded-2xl p-5">
            <h3 className="font-semibold">Before You Continue</h3>
            <ul className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-slate-700 dark:text-slate-300">
              <li>✅ Use your official college email ID only.</li>
              <li>🔒 Create a strong password (8+ with numbers & symbols).</li>
              <li>🪪 Upload a clear photo of your college ID card (PNG/JPG ≤ 2 MB).</li>
              <li>🏫 Enter your correct college name for verification.</li>
              <li>📧 You’ll get an email once the admin approved your account.</li>
              <li>🕒 Avoid duplicate accounts — one email per student.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Footer removed as requested */}

      {/* Reveal styles */}
      <style>{`
        .reveal.reveal-show { opacity: 1 !important; transform: translateY(0) !important; }
      `}</style>
    </div>
  );
}
