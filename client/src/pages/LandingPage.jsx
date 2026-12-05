import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Menu,
  X,
} from 'lucide-react';
import {
  Bell3D,
  Clock3D,
  HeroShield3D,
  Lock3D,
  Medical3D,
  Pin3D,
  Shield3D,
  Users3D,
} from '../components/Icon3D';
import { api, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    title: 'Discreet SOS',
    desc: 'Trigger emergency help via configurable long-press, tap sequence, or quick countdown with accidental-cancel safety.',
    icon: Shield3D,
  },
  {
    title: 'Live Location Sharing',
    desc: 'Capture GPS coordinates with accuracy telemetry, automatic last-known fallback, and controlled share durations.',
    icon: Pin3D,
  },
  {
    title: 'Emergency Alerts',
    desc: 'Multi-channel dispatch across In-App, SMS Gateway, Email, and FCM Push with honest real-time delivery status.',
    icon: Bell3D,
  },
  {
    title: 'Trusted Contacts',
    desc: 'OTP-verified safety circle with custom priority levels. Unverified contacts never receive sensitive GPS data.',
    icon: Users3D,
  },
  {
    title: 'Safety Check-in',
    desc: 'Persistent backend journey timers with expected arrival tracking, extensions, and one-tap "I\'M SAFE" confirmation.',
    icon: Clock3D,
  },
  {
    title: 'Intelligent Escalation',
    desc: 'Acknowledgement-driven escalation notifies Priority 1 first, then automatically escalates if unacknowledged.',
    icon: Shield3D,
  },
  {
    title: 'Nearby Safe Places',
    desc: 'Locate verified nearby Police Stations, Hospitals, Medical Centres, and safe public places from live map data.',
    icon: Medical3D,
  },
  {
    title: 'Emergency Response Dashboard',
    desc: 'Role-protected Responder interface with incident timelines, live trail map, and "I AM RESPONDING" coordination.',
    icon: Lock3D,
  },
];

const WORKFLOW_STEPS = [
  { step: '01', title: 'SOS Activation', detail: 'Long press or tap sequence with cancel window' },
  { step: '02', title: 'GPS Location', detail: 'Live coordinates or last-known fallback captured' },
  { step: '03', title: 'Emergency Alert', detail: 'Dispatched to verified Priority 1 contacts' },
  { step: '04', title: 'Contact Acknowledgement', detail: 'Responders confirm "I AM RESPONDING"' },
  { step: '05', title: 'Intelligent Escalation', detail: 'Auto-escalates across priority tiers on timeout' },
  { step: '06', title: 'Resolution', detail: 'Full audit trail and incident record archived' },
];

const FAQS = [
  {
    q: 'Does GUARDIAN send fake SOS confirmations when SMS or Push is unconfigured?',
    a: 'Never. GUARDIAN transparently checks SMS (Twilio), Push (Firebase), and Email (SMTP) configuration and displays the exact per-channel delivery status alongside manual 112 and direct-call fallbacks.',
  },
  {
    q: 'Who can see my live GPS coordinates?',
    a: 'Your coordinates are protected by server-side authentication and access control. Only your verified, notification-enabled trusted contacts and authorized incident responders can view location data during an active share or emergency.',
  },
  {
    q: 'What happens if my browser closes or my phone locks?',
    a: 'Browser web apps cannot guarantee background GPS execution when closed. GUARDIAN mitigates this honestly by storing your last-known coordinates as fallback, persisting safety timers on the backend server, and preparing clean APIs for mobile companion integration.',
  },
  {
    q: 'How does Intelligent Escalation work?',
    a: 'When SOS is activated, Priority 1 verified contacts are notified immediately. If nobody clicks "I AM RESPONDING" within your configured escalation waiting window, the backend scheduler automatically escalates to Priority 2 and authorized responders.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [mobileNav, setMobileNav] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [inquiry, setInquiry] = useState({ name: '', email: '', message: '' });
  const [inquiryState, setInquiryState] = useState({ loading: false, success: '', error: '' });

  const handleInquirySubmit = async (e) => {
    e.preventDefault();
    setInquiryState({ loading: true, success: '', error: '' });
    try {
      const { data } = await api.post('/contact-inquiry', inquiry);
      setInquiryState({ loading: false, success: data.message, error: '' });
      setInquiry({ name: '', email: '', message: '' });
    } catch (err) {
      setInquiryState({ loading: false, success: '', error: extractErrorMessage(err) });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-navy-900 dark:bg-navy-950 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-navy-900/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="#home" className="flex items-center gap-3">
            <Shield3D size="sm" />
            <div>
              <span className="block font-display text-lg font-extrabold tracking-tight text-navy-900 dark:text-white">
                GUARDIAN
              </span>
              <span className="block text-[10px] font-bold tracking-widest text-emerald-600">
                THE THREAT WITHIN
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
            <a href="#home" className="hover:text-emerald-600">Home</a>
            <a href="#about" className="hover:text-emerald-600">About</a>
            <a href="#features" className="hover:text-emerald-600">Features</a>
            <a href="#how-it-works" className="hover:text-emerald-600">How It Works</a>
            <a href="#contact" className="hover:text-emerald-600">Contact</a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <Link
                to="/dashboard"
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-navy-900 transition hover:bg-slate-100 dark:text-white dark:hover:bg-navy-800"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileNav(!mobileNav)}
            className="rounded-xl p-2 text-slate-700 hover:bg-slate-100 dark:text-slate-200 md:hidden"
            aria-label="Toggle Menu"
          >
            {mobileNav ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileNav && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-navy-900 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium">
              <a href="#home" onClick={() => setMobileNav(false)}>Home</a>
              <a href="#about" onClick={() => setMobileNav(false)}>About</a>
              <a href="#features" onClick={() => setMobileNav(false)}>Features</a>
              <a href="#how-it-works" onClick={() => setMobileNav(false)}>How It Works</a>
              <a href="#contact" onClick={() => setMobileNav(false)}>Contact</a>
              <div className="mt-2 flex gap-2">
                <Link to="/login" className="flex-1 rounded-xl border border-slate-300 py-2 text-center font-semibold">
                  Login
                </Link>
                <Link to="/register" className="flex-1 rounded-xl bg-emerald-600 py-2 text-center font-bold text-white">
                  Get Started
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden py-16 sm:py-24">
        <div className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-0 h-80 w-80 rounded-full bg-teal-400/15 blur-3xl" />

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              GUARDIAN – THE THREAT WITHIN
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-navy-900 dark:text-white sm:text-5xl lg:text-6xl">
              Your Safety. <span className="text-emerald-600">Your Control.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              Stay connected, stay aware, and get help when it matters most. GUARDIAN brings discreet
              emergency assistance and trusted support together in one platform.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:-translate-y-0.5 hover:bg-emerald-700"
              >
                <span>{user ? 'Go to Dashboard' : 'Get Started'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-7 py-3.5 text-sm font-bold text-navy-900 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-900 dark:text-white dark:hover:bg-navy-800"
              >
                Explore Features
              </a>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Verified Contacts Only
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Persistent Safety Timers
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Zero Fake Alert Claims
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7 }}
          >
            <HeroShield3D />
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="border-y border-slate-200/80 bg-white py-20 dark:border-slate-800 dark:bg-navy-900/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-teal-600">Platform Capabilities</span>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-navy-900 dark:text-white sm:text-4xl">
              Engineered for Rapid, Discreet Protection
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 sm:text-base">
              Eight integrated safety modules backed by persistent MongoDB storage, role-based security, and honest telemetry.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => {
              const Icon3D = f.icon;
              return (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                  whileHover={{ y: -4 }}
                  className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card transition-shadow hover:shadow-card-hover dark:border-slate-800 dark:bg-navy-900"
                >
                  <Icon3D />
                  <h3 className="mt-5 font-display text-lg font-bold text-navy-900 dark:text-white">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{f.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">Response Lifecycle</span>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-navy-900 dark:text-white sm:text-4xl">
              How GUARDIAN Responds When Seconds Count
            </h2>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
            {WORKFLOW_STEPS.map((w) => (
              <div
                key={w.step}
                className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-navy-900 text-xs font-bold text-emerald-400 dark:bg-emerald-600 dark:text-white">
                  {w.step}
                </span>
                <h3 className="mt-3 font-display text-sm font-bold text-navy-900 dark:text-white">
                  {w.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {w.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why GUARDIAN & Privacy/Security */}
      <section id="about" className="border-y border-slate-200/80 bg-white py-20 dark:border-slate-800 dark:bg-navy-900/50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-8 dark:border-slate-800 dark:bg-navy-900">
            <div className="flex items-center gap-3">
              <Shield3D />
              <h3 className="font-display text-2xl font-bold text-navy-900 dark:text-white">
                Why GUARDIAN?
              </h3>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Many safety tools fail at critical moments—sending alerts to unverified numbers, losing timer state on refresh, or pretending an alert succeeded when a gateway failed. GUARDIAN is built on reliable database persistence, acknowledgement-driven escalation, and clear fallback pathways including 112 emergency access.
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-navy-900 p-8 text-white dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Lock3D />
              <h3 className="font-display text-2xl font-bold">Privacy & Security First</h3>
            </div>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-emerald-400" />
                Zero public GPS exposure; coordinates require verified authorization.
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Bcrypt password hashing, MongoDB-backed session revocation & audit logs.
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                User-controlled location retention, JSON data export, and zero hidden surveillance.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center font-display text-3xl font-extrabold text-navy-900 dark:text-white">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-navy-900"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-bold text-navy-900 dark:text-white"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="border-t border-slate-100 px-5 py-3.5 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Information */}
      <section id="contact" className="border-t border-slate-200 bg-white py-20 dark:border-slate-800 dark:bg-navy-900/50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-teal-600">Support & Inquiries</span>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-navy-900 dark:text-white">
              Contact GUARDIAN Safety Desk
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              Questions about deploying GUARDIAN for a campus, workplace, or community network? Reach our support desk below.
            </p>
            <div className="mt-6 space-y-3 text-sm text-slate-700 dark:text-slate-300">
              <p className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-emerald-600" /> support@guardian-safety.local
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-emergency-600" /> National Emergency Helpline (India): 112 / Women Helpline: 1091
              </p>
              <p className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-teal-600" /> Digital Safety Operations Platform
              </p>
            </div>
          </div>

          <form
            onSubmit={handleInquirySubmit}
            className="space-y-4 rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-card dark:border-slate-800 dark:bg-navy-900"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold">Full Name</label>
              <input
                type="text"
                required
                value={inquiry.name}
                onChange={(e) => setInquiry({ ...inquiry, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
                placeholder="Your name"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Email Address</label>
              <input
                type="email"
                required
                value={inquiry.email}
                onChange={(e) => setInquiry({ ...inquiry, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Message</label>
              <textarea
                rows={3}
                required
                value={inquiry.message}
                onChange={(e) => setInquiry({ ...inquiry, message: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
                placeholder="How can we help?"
              />
            </div>
            {inquiryState.success && (
              <p className="text-xs font-semibold text-emerald-600">{inquiryState.success}</p>
            )}
            {inquiryState.error && (
              <p className="text-xs font-semibold text-emergency-600">{inquiryState.error}</p>
            )}
            <button
              type="submit"
              disabled={inquiryState.loading}
              className="w-full rounded-xl bg-navy-900 py-3 text-sm font-bold text-white transition hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
            >
              {inquiryState.loading ? 'Sending...' : 'Send Inquiry'}
            </button>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-navy-900 py-10 text-slate-300 dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <Shield3D size="sm" />
            <div>
              <span className="font-display font-bold text-white">GUARDIAN – THE THREAT WITHIN</span>
              <span className="block text-slate-400">Your Safety. Your Control.</span>
            </div>
          </div>
          <p className="text-slate-400">
            &copy; {new Date().getFullYear()} GUARDIAN Safety Platform. Privacy-first digital protection.
          </p>
        </div>
      </footer>
    </div>
  );
}
