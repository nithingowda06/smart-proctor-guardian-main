// Animated Guardian Eye / Shield icon for hero
export default function GuardianEye() {
  return (
    <div className="relative h-14 w-14 md:h-16 md:w-16">
      {/* Outer glow */}
      <div className="absolute inset-0 rounded-full blur-xl opacity-60 bg-gradient-to-br from-[#3B82F6]/40 to-[#8B5CF6]/40 animate-pulse" />
      {/* Eye base */}
      <svg viewBox="0 0 64 64" className="relative z-[1] h-full w-full drop-shadow">
        <defs>
          <linearGradient id="ge-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        {/* Eye outline */}
        <path d="M4 32c6-10 16-16 28-16s22 6 28 16c-6 10-16 16-28 16S10 42 4 32z" fill="none" stroke="url(#ge-grad)" strokeWidth="2.5" opacity="0.9" />
        {/* Iris */}
        <circle cx="32" cy="32" r="9" fill="url(#ge-grad)" opacity="0.9" />
        {/* Pupil */}
        <circle cx="32" cy="32" r="4.5" fill="#0f172a" />
        {/* Shine */}
        <circle cx="28.5" cy="28.5" r="2" fill="#ffffff" opacity="0.9" />
      </svg>
      {/* Rotating ring */}
      <div className="absolute inset-0 z-[0] rounded-full border border-white/30 animate-[spin_8s_linear_infinite]" />
    </div>
  );
}
