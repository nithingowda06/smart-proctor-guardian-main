import { Shield, Eye, Brain, AlertTriangle } from "lucide-react";

const bullets = [
  { icon: Eye, title: "Live Monitoring", desc: "Real-time face detection" },
  { icon: Brain, title: "AI Analysis", desc: "Behavior pattern insights" },
  { icon: AlertTriangle, title: "Security Alerts", desc: "Instant violation flags" },
];

export default function LoginHero() {
  return (
    <div className="hidden lg:flex flex-col justify-between h-full p-10 bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-slate-100">
      <div>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-slate-700/60 ring-1 ring-white/10">
            <Shield className="h-6 w-6 text-sky-400" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Smart Proctor Guardian</h1>
        </div>
        <p className="mt-3 text-slate-300 max-w-sm">
          Secure, real-time proctoring with privacy-aware AI and consistent monitoring.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 mt-10">
        {bullets.map((b, i) => (
          <div key={i} className="flex items-center gap-3 p-4 rounded-lg bg-slate-800/60 ring-1 ring-white/10">
            <div className="h-10 w-10 rounded-md bg-sky-500/10 text-sky-400 flex items-center justify-center">
              <b.icon className="h-5 w-5" />
            </div>
            <div>
              <div className="font-medium">{b.title}</div>
              <div className="text-sm text-slate-400">{b.desc}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="text-xs text-slate-400/90">
        © 2024 SecureExam Pro. All rights reserved.
      </div>
    </div>
  );
}
