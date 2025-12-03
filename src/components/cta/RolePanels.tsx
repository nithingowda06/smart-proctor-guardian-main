import { Link } from "react-router-dom";
import { GraduationCap, Shield } from "lucide-react";

export default function RolePanels() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Student */}
      <div className="rounded-2xl p-6 bg-gradient-to-br from-sky-50 to-cyan-50 dark:from-sky-900/20 dark:to-cyan-900/20 border border-sky-200/60 dark:border-sky-800/60">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-500 text-white flex items-center justify-center shadow">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold">Student Portal</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">Join secure, AI‑monitored exams with integrity.</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Link to="/student-signup" className="px-4 py-2 rounded-full text-white bg-gradient-to-r from-sky-500 to-cyan-500 shadow hover:shadow-md">
            Student Sign Up
          </Link>
        </div>
        <div className="mt-2 text-xs text-slate-500">Switch Portal → <Link to="/proctor-login" className="underline">Proctor</Link></div>
      </div>

      {/* Proctor */}
      <div className="rounded-2xl p-6 bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-900/20 dark:to-indigo-900/20 border border-violet-200/60 dark:border-violet-800/60">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white flex items-center justify-center shadow">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold">Proctor Portal</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">Monitor sessions, alerts, and analytics in real time.</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Link to="/proctor-signup" className="px-4 py-2 rounded-full text-white bg-gradient-to-r from-violet-500 to-indigo-500 shadow hover:shadow-md">
            Proctor Sign Up
          </Link>
        </div>
        <div className="mt-2 text-xs text-slate-500">Switch Portal → <Link to="/student-login" className="underline">Student</Link></div>
      </div>
    </div>
  );
}
