import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, PlusCircle, ShieldCheck, XCircle, AlertTriangle } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { Clock3D } from '../components/Icon3D';

function formatRemaining(ms) {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function SafetyTimerPage() {
  const [timers, setTimers] = useState([]);
  const [form, setForm] = useState({
    destination: '',
    expectedArrivalTime: '',
    durationMinutes: 30,
    notes: '',
  });
  const [nowMs, setNowMs] = useState(Date.now());
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(true);

  const loadTimers = useCallback(async () => {
    try {
      const { data } = await api.get('/timers');
      setTimers(data.timers || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTimers();
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    const poll = setInterval(loadTimers, 8000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [loadTimers]);

  const activeOrMissed = timers.find((t) => ['active', 'missed'].includes(t.status));

  const handleStart = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/timers', {
        ...form,
        durationMinutes: Number(form.durationMinutes),
      });
      setForm({ destination: '', expectedArrivalTime: '', durationMinutes: 30, notes: '' });
      setFeedback('Safety journey timer started and persisted on backend.');
      loadTimers();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleSafe = async (id) => {
    setError('');
    try {
      await api.post(`/timers/${id}/safe`);
      setFeedback('Arrival confirmed! Safety timer marked "I\'M SAFE".');
      loadTimers();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleExtend = async (id, extraMinutes) => {
    setError('');
    try {
      await api.post(`/timers/${id}/extend`, { extraMinutes });
      setFeedback(`Timer extended by ${extraMinutes} minutes.`);
      loadTimers();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleCancel = async (id) => {
    try {
      await api.post(`/timers/${id}/cancel`);
      setFeedback('Safety timer cancelled.');
      loadTimers();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Clock3D />
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy-900 dark:text-white">
            Safety Check-In Timer
          </h1>
          <p className="text-xs text-slate-500">
            Backend-persisted journey timers that survive page refreshes and server restarts.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-emergency-200 bg-emergency-50 px-4 py-3 text-xs font-semibold text-emergency-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
          {feedback}
        </div>
      )}

      {activeOrMissed ? (
        <div
          className={`rounded-3xl border p-6 shadow-card ${
            activeOrMissed.status === 'missed'
              ? 'border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30'
              : 'border-emerald-200 bg-white dark:border-emerald-900 dark:bg-navy-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  activeOrMissed.status === 'missed'
                    ? 'bg-amber-200 text-amber-900'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {activeOrMissed.status === 'missed' ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <Clock className="h-3.5 w-3.5" />
                )}
                {activeOrMissed.status === 'missed'
                  ? 'CHECK-IN MISSED — AWAITING USER RESPONSE'
                  : 'ACTIVE SAFETY JOURNEY'}
              </span>
              <h2 className="mt-2 font-display text-xl font-bold">
                Destination: {activeOrMissed.destination}
              </h2>
              <p className="text-xs text-slate-500">
                Deadline: {new Date(activeOrMissed.expiresAt).toLocaleString()}
                {activeOrMissed.expectedArrivalTime && ` • Expected Arrival: ${activeOrMissed.expectedArrivalTime}`}
              </p>
            </div>

            <div className="text-right">
              <p className="text-xs font-semibold text-slate-500">Time Remaining</p>
              <p className="font-mono text-4xl font-extrabold text-navy-900 dark:text-white">
                {formatRemaining(new Date(activeOrMissed.expiresAt).getTime() - nowMs)}
              </p>
            </div>
          </div>

          {activeOrMissed.status === 'missed' && (
            <p className="mt-3 rounded-xl bg-white/80 p-3 text-xs text-amber-900 dark:bg-navy-900/70 dark:text-amber-200">
              Your check-in deadline passed and verified contacts were notified of the missed check-in. Confirm safety or extend the timer below.
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => handleSafe(activeOrMissed._id)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" /> I'M SAFE
            </button>
            <button
              onClick={() => handleExtend(activeOrMissed._id, 15)}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-xs font-bold text-white hover:bg-teal-700"
            >
              <PlusCircle className="h-4 w-4" /> Extend +15 min
            </button>
            <button
              onClick={() => handleExtend(activeOrMissed._id, 30)}
              className="inline-flex items-center gap-2 rounded-xl border border-teal-300 px-4 py-3 text-xs font-bold text-teal-700 hover:bg-teal-50 dark:text-teal-300"
            >
              +30 min
            </button>
            <button
              onClick={() => handleCancel(activeOrMissed._id)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              <XCircle className="h-4 w-4" /> Cancel
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleStart}
          className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900"
        >
          <h2 className="font-display text-lg font-bold">Start a Safety Journey</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Destination</label>
              <input
                type="text"
                required
                value={form.destination}
                onChange={(e) => setForm({ ...form, destination: e.target.value })}
                placeholder="e.g., Home via Metro Line 3"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Expected Arrival Time</label>
              <input
                type="time"
                value={form.expectedArrivalTime}
                onChange={(e) => setForm({ ...form, expectedArrivalTime: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-semibold">Check-In Duration (minutes)</label>
            <div className="flex flex-wrap items-center gap-2">
              {[1, 15, 30, 45, 60].map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setForm({ ...form, durationMinutes: m })}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    Number(form.durationMinutes) === m
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-navy-800 dark:text-slate-300'
                  }`}
                >
                  {m} min
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={1440}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                className="w-24 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
          </div>

          <button
            type="submit"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow hover:bg-emerald-700"
          >
            <ShieldCheck className="h-4 w-4" /> Start Safety Timer
          </button>
        </form>
      )}

      {/* Timer History */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
        <h3 className="font-display text-base font-bold">Recent Safety Check-Ins</h3>
        {loading ? (
          <p className="mt-3 text-xs text-slate-500">Loading timer history...</p>
        ) : timers.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No safety check-in timers recorded yet.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {timers.map((tm) => (
              <div
                key={tm._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3 text-xs dark:border-slate-800"
              >
                <div>
                  <p className="font-bold text-navy-900 dark:text-white">{tm.destination}</p>
                  <p className="text-slate-500">
                    Started {new Date(tm.startedAt).toLocaleString()} • {tm.durationMinutes} min
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                    tm.status === 'safe_confirmed'
                      ? 'bg-emerald-100 text-emerald-700'
                      : tm.status === 'missed'
                      ? 'bg-amber-100 text-amber-800'
                      : tm.status === 'active'
                      ? 'bg-teal-100 text-teal-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tm.status.replace('_', ' ').toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
