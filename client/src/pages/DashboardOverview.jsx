import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  Clock,
  MapPin,
  Radio,
  ShieldAlert,
  Users,
  Wifi,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import SOSButtonWidget from '../components/SOS/SOSButtonWidget';
import InteractiveMap from '../components/InteractiveMap';
import { Bell3D, Clock3D, Pin3D, Shield3D, Users3D } from '../components/Icon3D';

export default function DashboardOverview() {
  const { user, capabilities, refreshMe } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [activeIncident, setActiveIncident] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [activeTimer, setActiveTimer] = useState(null);
  const [currentCoords, setCurrentCoords] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const [analyticsRes, activeSosRes, contactsRes, timersRes] = await Promise.all([
        api.get('/analytics/dashboard'),
        api.get('/sos/active'),
        api.get('/contacts'),
        api.get('/timers'),
      ]);
      setAnalytics(analyticsRes.data);
      setActiveIncident(activeSosRes.data.incidents?.[0] || null);
      setContacts(contactsRes.data.contacts || []);
      const openTimer = (timersRes.data.timers || []).find((t) =>
        ['active', 'missed'].includes(t.status)
      );
      setActiveTimer(openTimer || null);
    } catch (err) {
      console.error('Failed to load dashboard overview:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if (user?.lastKnownLocation?.lat != null) {
      setCurrentCoords(user.lastKnownLocation);
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [loadDashboard, user?.lastKnownLocation]);

  // Continuous live GPS watch during active emergency
  useEffect(() => {
    if (!activeIncident || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        };
        setCurrentCoords(coords);
        try {
          await api.post(`/sos/${activeIncident._id}/location`, coords);
        } catch {
          // Non-fatal
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeIncident?._id]);

  const stats = analytics?.stats || {
    totalIncidents: 0,
    activeIncidents: 0,
    resolvedIncidents: 0,
    trustedContacts: 0,
    verifiedContacts: 0,
    safetyCheckinsCompleted: 0,
    missedCheckins: 0,
  };

  const kpis = [
    { label: 'Total Incidents', value: stats.totalIncidents, icon: Shield3D },
    { label: 'Active Incidents', value: stats.activeIncidents, icon: Bell3D },
    { label: 'Resolved Incidents', value: stats.resolvedIncidents, icon: Shield3D },
    { label: 'Trusted Contacts', value: stats.trustedContacts, icon: Users3D },
    { label: 'Check-ins Completed', value: stats.safetyCheckinsCompleted, icon: Clock3D },
    { label: 'Missed Check-ins', value: stats.missedCheckins, icon: Pin3D },
  ];

  const trend = analytics?.activityTrend || [];
  const hasTrendActivity = trend.some((d) => d.incidents > 0 || d.checkins > 0 || d.missed > 0);

  return (
    <div className="space-y-6">
      {/* Telemetry Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-sm dark:border-slate-800 dark:bg-navy-900">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Wifi className={`h-4 w-4 ${online ? 'text-emerald-600' : 'text-emergency-600'}`} />
            Network: {online ? 'Connected' : 'Offline (Fallback Mode)'}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <MapPin className={`h-4 w-4 ${currentCoords?.lat ? 'text-teal-600' : 'text-amber-500'}`} />
            {currentCoords?.lat
              ? `GPS: ${currentCoords.lat.toFixed(4)}, ${currentCoords.lng.toFixed(4)}`
              : 'GPS: Awaiting location capture'}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Radio
              className={`h-4 w-4 ${user?.locationSharing?.active ? 'text-emerald-600 animate-pulse' : 'text-slate-400'}`}
            />
            Sharing: {user?.locationSharing?.active ? 'Active' : 'Inactive'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span
            className={`rounded-full px-2.5 py-0.5 font-semibold ${
              capabilities?.sms?.configured
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            SMS: {capabilities?.sms?.configured ? 'Ready' : 'Not Configured'}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 font-semibold ${
              capabilities?.push?.configured
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            Push: {capabilities?.push?.configured ? 'Ready' : 'Not Configured'}
          </span>
        </div>
      </div>

      {/* Primary SOS + Map Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SOSButtonWidget
            activeIncident={activeIncident}
            onIncidentUpdated={() => {
              loadDashboard();
              refreshMe();
            }}
            onLocationCaptured={(coords) => setCurrentCoords(coords)}
          />
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-navy-900 dark:text-white">
                Current Position & Live Map
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {capabilities?.maps?.provider || 'Interactive Map'} • Protected by authentication
              </p>
            </div>
            <Link
              to="/dashboard/location"
              className="inline-flex items-center gap-1 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700 hover:bg-teal-100 dark:bg-teal-950/50 dark:text-teal-300"
            >
              Find Safe Places <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <InteractiveMap
            center={currentCoords}
            accuracy={currentCoords?.accuracy}
            height="280px"
            label={user?.fullName || 'Current Location'}
          />

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Link
              to="/dashboard/contacts"
              className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-emerald-400 dark:border-slate-800 dark:bg-navy-800/70"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Trusted Contacts</span>
                <Users className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-1 font-display text-lg font-bold">
                {stats.verifiedContacts}/{stats.trustedContacts} Verified
              </p>
            </Link>

            <Link
              to="/dashboard/timer"
              className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-teal-400 dark:border-slate-800 dark:bg-navy-800/70"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Safety Timer</span>
                <Clock className="h-4 w-4 text-teal-600" />
              </div>
              <p className="mt-1 truncate font-display text-sm font-bold">
                {activeTimer ? `${activeTimer.status.toUpperCase()} • ${activeTimer.destination}` : 'No Active Timer'}
              </p>
            </Link>

            <Link
              to="/dashboard/history"
              className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-navy-400 dark:border-slate-800 dark:bg-navy-800/70"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Emergency History</span>
                <ShieldAlert className="h-4 w-4 text-emergency-600" />
              </div>
              <p className="mt-1 font-display text-lg font-bold">{stats.totalIncidents} Recorded</p>
            </Link>
          </div>
        </div>
      </div>

      {/* Real Database Analytics KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {kpis.map((item, idx) => {
          const IconComp = item.icon;
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-navy-900"
            >
              <div className="flex items-center justify-between">
                <IconComp className="h-9 w-9" />
                <span className="font-display text-2xl font-extrabold text-navy-900 dark:text-white">
                  {loading ? '—' : item.value}
                </span>
              </div>
              <p className="mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {item.label}
              </p>
            </motion.div>
          );
        })}
      </div>

      {/* Analytics Chart + Trusted Contacts Quick Status */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">
                7-Day Safety Activity Trend
              </h3>
              <p className="text-xs text-slate-500">Live MongoDB activity across incidents and check-ins</p>
            </div>
            <Activity className="h-5 w-5 text-emerald-600" />
          </div>

          {hasTrendActivity ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="checkins" name="Safe Check-ins" fill="#059669" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="incidents" name="SOS Incidents" fill="#dc2626" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="missed" name="Missed Check-ins" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center dark:border-slate-700 dark:bg-navy-800/40">
              <Activity className="h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                No Safety Activity Recorded Yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Start a Safety Check-In Timer or test your contacts setup to see live analytics here.
              </p>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">
              Escalation Priority Circle
            </h3>
            <Link to="/dashboard/contacts" className="text-xs font-bold text-emerald-600 hover:underline">
              Manage
            </Link>
          </div>

          {contacts.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
              <AlertCircle className="h-8 w-8 text-amber-500" />
              <p className="mt-2 text-sm font-semibold">No Trusted Contacts Added</p>
              <p className="mt-1 text-xs text-slate-500">
                Add and verify at least one trusted contact so SOS alerts can be dispatched.
              </p>
              <Link
                to="/dashboard/contacts"
                className="mt-3 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
              >
                Add Trusted Contact
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {contacts.slice(0, 4).map((c) => (
                <div
                  key={c._id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-xs font-bold text-white dark:bg-emerald-600">
                      P{c.priority}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-navy-900 dark:text-white">{c.name}</p>
                      <p className="text-xs text-slate-500">
                        {c.relationship} • {c.mobile}
                      </p>
                    </div>
                  </div>
                  {c.verificationStatus === 'verified' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Verified
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      {c.verificationStatus}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
