import { useEffect, useRef } from "react";

/**
 * Background3D
 * Subtle animated 3D gradient blobs with a tiny parallax effect.
 * - Light mode: soft sky/indigo/pink hues
 * - Dark mode: deeper indigo/cyan/purple hues
 * - Non-intrusive and performant (pure CSS + a lightweight mouse parallax)
 */
export default function Background3D() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const onMove = (e: MouseEvent) => {
      const { innerWidth: w, innerHeight: h } = window;
      const x = (e.clientX - w / 2) / w; // -0.5 .. 0.5
      const y = (e.clientY - h / 2) / h; // -0.5 .. 0.5

      // Apply tiny translate for parallax feel
      el.style.setProperty("--parallax-x", `${x * 10}px`);
      el.style.setProperty("--parallax-y", `${y * 10}px`);
    };

    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden [perspective:1000px]"
      style={{ transform: "translateZ(0)" }}
    >
      {/* Soft radial glow backdrop */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-50 to-transparent dark:from-slate-900/60" />

      {/* Floating blurred blobs with light colors (auto-dark variants) */}
      <div
        className="absolute -top-24 -left-16 h-80 w-80 rounded-full blur-3xl opacity-75 will-change-transform"
        style={{
          background:
            "radial-gradient(closest-side, rgba(99,102,241,0.5), rgba(99,102,241,0) 70%)",
          transform: "translate(var(--parallax-x), var(--parallax-y)) translateZ(0)",
        }}
      />
      <div
        className="absolute top-10 right-[-80px] h-96 w-96 rounded-full blur-3xl opacity-65 will-change-transform"
        style={{
          background:
            "radial-gradient(closest-side, rgba(56,189,248,0.45), rgba(56,189,248,0) 70%)",
          transform: "translate(calc(var(--parallax-x) * -0.6), calc(var(--parallax-y) * -0.6)) translateZ(0)",
        }}
      />
      <div
        className="absolute bottom-[-100px] left-1/3 h-[28rem] w-[28rem] rounded-full blur-3xl opacity-60 will-change-transform"
        style={{
          background:
            "radial-gradient(closest-side, rgba(244,114,182,0.4), rgba(244,114,182,0) 70%)",
          transform: "translate(calc(var(--parallax-x) * 0.3), calc(var(--parallax-y) * 0.3)) translateZ(0)",
        }}
      />

      {/* Subtle animated gradient ring for depth */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="h-[600px] w-[600px] rounded-full opacity-20 animate-pulse-slow"
          style={{
            background:
              "conic-gradient(from 180deg at 50% 50%, rgba(56,189,248,0.15), rgba(99,102,241,0.15), rgba(244,114,182,0.15), rgba(56,189,248,0.15))",
            filter: "blur(20px)",
          }}
        />
      </div>

      {/* Extra: faint grid for 3D feel */}
      <div className="absolute inset-0 opacity-[0.06] dark:opacity-[0.08]"
        style={{
          backgroundImage:
            "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          color: "#0ea5e9",
          mixBlendMode: "soft-light",
        }}
      />

      <style>{`
        .animate-pulse-slow {
          animation: pulse-slow 6s ease-in-out infinite;
        }
        @keyframes pulse-slow {
          0%, 100% { transform: scale(1) translateZ(0); }
          50% { transform: scale(1.05) translateZ(0); }
        }
      `}</style>
    </div>
  );
}
