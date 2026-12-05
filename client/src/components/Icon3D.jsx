import React from 'react';
import { motion } from 'framer-motion';

function IconTile({ gradient, shadowColor, children, className = '' }) {
  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-2xl ${gradient} ${shadowColor} shadow-lg ring-1 ring-white/30 ${className}`}
      style={{
        transform: 'perspective(500px) rotateX(6deg) rotateY(-4deg)',
      }}
    >
      <div className="pointer-events-none absolute inset-x-1 top-0.5 h-1/2 rounded-t-xl bg-gradient-to-b from-white/40 to-transparent" />
      {children}
    </div>
  );
}

export function Shield3D({ size = 'md' }) {
  const dims = size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  const iconDims = size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-8 w-8' : 'h-6 w-6';
  return (
    <IconTile
      gradient="bg-gradient-to-br from-emerald-400 via-emerald-600 to-teal-700"
      shadowColor="shadow-emerald-600/30"
      className={dims}
    >
      <svg viewBox="0 0 24 24" className={`${iconDims} text-white drop-shadow`} fill="none">
        <path
          d="M12 2.5L4.5 5.75V11.5C4.5 16.45 7.7 20.95 12 22.25C16.3 20.95 19.5 16.45 19.5 11.5V5.75L12 2.5Z"
          fill="url(#shieldInner)"
          stroke="white"
          strokeWidth="1.4"
        />
        <path
          d="M9.5 12.2L11.3 14L15 10"
          stroke="#ecfdf5"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <defs>
          <linearGradient id="shieldInner" x1="4.5" y1="2.5" x2="19.5" y2="22.25" gradientUnits="userSpaceOnUse">
            <stop stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="1" stopColor="#0f172a" stopOpacity="0.22" />
          </linearGradient>
        </defs>
      </svg>
    </IconTile>
  );
}

export function Pin3D({ className = 'h-11 w-11' }) {
  return (
    <IconTile
      gradient="bg-gradient-to-br from-teal-400 via-teal-600 to-navy-800"
      shadowColor="shadow-teal-600/25"
      className={className}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 text-white drop-shadow" fill="none">
        <path
          d="M12 21C12 21 18.5 14.8 18.5 9.8C18.5 6.21 15.59 3.3 12 3.3C8.41 3.3 5.5 6.21 5.5 9.8C5.5 14.8 12 21 12 21Z"
          fill="white"
          fillOpacity="0.25"
          stroke="white"
          strokeWidth="1.6"
        />
        <circle cx="12" cy="9.8" r="2.5" fill="white" />
      </svg>
    </IconTile>
  );
}

export function Bell3D({ className = 'h-11 w-11' }) {
  return (
    <IconTile
      gradient="bg-gradient-to-br from-rose-400 via-emergency-600 to-rose-800"
      shadowColor="shadow-emergency-600/30"
      className={className}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 text-white drop-shadow" fill="none">
        <path
          d="M18 8.5A6 6 0 0 0 6 8.5C6 15 3.5 16.8 3.5 16.8H20.5C20.5 16.8 18 15 18 8.5Z"
          fill="white"
          fillOpacity="0.24"
          stroke="white"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M10.3 20A2 2 0 0 0 13.7 20" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </IconTile>
  );
}

export function Users3D({ className = 'h-11 w-11' }) {
  return (
    <IconTile
      gradient="bg-gradient-to-br from-navy-700 via-navy-900 to-slate-950"
      shadowColor="shadow-navy-900/25"
      className={className}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 text-white drop-shadow" fill="none">
        <circle cx="9.5" cy="8.5" r="3" fill="white" fillOpacity="0.3" stroke="white" strokeWidth="1.5" />
        <path
          d="M3.5 19C3.5 15.9 6.1 13.8 9.5 13.8C12.9 13.8 15.5 15.9 15.5 19"
          stroke="white"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="16.5" cy="9.5" r="2.2" stroke="#34d399" strokeWidth="1.5" />
        <path d="M16.5 14.5C18.8 14.7 20.5 16.3 20.5 18.8" stroke="#34d399" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </IconTile>
  );
}

export function Clock3D({ className = 'h-11 w-11' }) {
  return (
    <IconTile
      gradient="bg-gradient-to-br from-emerald-500 via-teal-600 to-navy-800"
      shadowColor="shadow-teal-600/25"
      className={className}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 text-white drop-shadow" fill="none">
        <circle cx="12" cy="12" r="8.2" fill="white" fillOpacity="0.2" stroke="white" strokeWidth="1.6" />
        <path d="M12 7.5V12.2L15.2 14" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </IconTile>
  );
}

export function Medical3D({ className = 'h-11 w-11' }) {
  return (
    <IconTile
      gradient="bg-gradient-to-br from-rose-500 via-red-600 to-rose-700"
      shadowColor="shadow-red-600/25"
      className={className}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 text-white drop-shadow" fill="none">
        <rect x="4" y="4" width="16" height="16" rx="4" fill="white" fillOpacity="0.18" stroke="white" strokeWidth="1.4" />
        <path d="M12 8V16M8 12H16" stroke="white" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </IconTile>
  );
}

export function Lock3D({ className = 'h-11 w-11' }) {
  return (
    <IconTile
      gradient="bg-gradient-to-br from-slate-700 via-navy-800 to-navy-950"
      shadowColor="shadow-navy-900/25"
      className={className}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 text-emerald-300 drop-shadow" fill="none">
        <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" fill="white" fillOpacity="0.18" stroke="white" strokeWidth="1.6" />
        <path d="M8 10.5V7.8A4 4 0 0 1 16 7.8V10.5" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="12" cy="15.2" r="1.4" fill="#34d399" />
      </svg>
    </IconTile>
  );
}

export function HeroShield3D() {
  return (
    <div className="relative mx-auto flex h-80 w-80 items-center justify-center sm:h-96 sm:w-96">
      {/* Ambient orbital rings */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-4 rounded-full border border-dashed border-emerald-400/40"
      />
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-10 rounded-full border border-teal-400/30"
      />
      <div className="absolute inset-12 rounded-full bg-gradient-to-tr from-emerald-500/20 via-teal-400/15 to-navy-900/10 blur-2xl" />

      {/* Main 3D Shield Card */}
      <motion.div
        animate={{ y: [-6, 6, -6], rotateY: [-6, 6, -6] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="relative z-10 flex h-56 w-48 items-center justify-center"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <svg viewBox="0 0 180 210" className="h-full w-full drop-shadow-[0_24px_35px_rgba(5,150,105,0.35)]">
          <defs>
            <linearGradient id="heroShieldBase" x1="20" y1="10" x2="160" y2="200" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="50%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
            <linearGradient id="heroShieldTrim" x1="0" y1="0" x2="180" y2="210" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="50%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
          </defs>
          <path
            d="M90 12L20 40V98C20 147 50 186 90 198C130 186 160 147 160 98V40L90 12Z"
            fill="url(#heroShieldBase)"
            stroke="url(#heroShieldTrim)"
            strokeWidth="5"
          />
          <path
            d="M90 26L34 49V98C34 139 58 171 90 182C122 171 146 139 146 98V49L90 26Z"
            fill="white"
            fillOpacity="0.06"
          />
          <circle cx="90" cy="102" r="34" fill="#10b981" fillOpacity="0.16" stroke="#34d399" strokeWidth="2" />
          <path
            d="M74 103L85 114L109 89"
            fill="none"
            stroke="#34d399"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </motion.div>

      {/* Floating telemetry pills */}
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -left-2 top-16 z-20 flex items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2 shadow-card ring-1 ring-slate-200/80 backdrop-blur dark:bg-navy-800/95 dark:ring-slate-700"
      >
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
        <span className="text-xs font-semibold text-navy-900 dark:text-white">GPS Encrypted</span>
      </motion.div>

      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
        className="absolute -right-2 bottom-16 z-20 flex items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2 shadow-card ring-1 ring-slate-200/80 backdrop-blur dark:bg-navy-800/95 dark:ring-slate-700"
      >
        <span className="h-2.5 w-2.5 rounded-full bg-emergency-500 shadow-[0_0_8px_#ef4444]" />
        <span className="text-xs font-semibold text-navy-900 dark:text-white">Smart Escalation</span>
      </motion.div>
    </div>
  );
}
