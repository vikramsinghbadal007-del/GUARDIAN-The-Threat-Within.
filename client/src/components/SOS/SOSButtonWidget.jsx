import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  PhoneCall,
  Radio,
  ShieldAlert,
  XCircle,
  ArrowUpRight,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export default function SOSButtonWidget({ activeIncident, onIncidentUpdated, onLocationCaptured }) {
  const { settings, t } = useAuth();
  const prefs = settings?.emergencyPreferences || {};
  const activationPref = prefs.sosActivationMethod || 'both';
  const tapTarget = prefs.tapSequenceCount || 3;
  const countdownDuration = prefs.sosCountdownSeconds ?? 5;

  const [holdProgress, setHoldProgress] = useState(0);
  const [tapCount, setTapCount] = useState(0);
  const [countdown, setCountdown] = useState(null);
  const [triggerMethod, setTriggerMethod] = useState('button');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const holdTimerRef = useRef(null);
  const tapResetRef = useRef(null);
  const countdownIntervalRef = useRef(null);

  const captureBrowserLocation = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({ lat: null, lng: null, accuracy: null, source: 'unavailable' });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy),
            source: 'gps',
          };
          onLocationCaptured?.(coords);
          resolve(coords);
        },
        () => resolve({ lat: null, lng: null, accuracy: null, source: 'unavailable' }),
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 15000 }
      );
    });

  const dispatchSOS = async (methodUsed) => {
    setSubmitting(true);
    setError('');
    setStatusMessage('Capturing GPS coordinates & creating incident...');
    try {
      const loc = await captureBrowserLocation();
      const { data } = await api.post('/sos/activate', {
        lat: loc.lat,
        lng: loc.lng,
        accuracy: loc.accuracy,
        locationSource: loc.source,
        activationMethod: methodUsed,
      });
      setStatusMessage('');
      onIncidentUpdated?.(data.incident);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to activate SOS.'));
      setStatusMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  const beginCountdown = (methodUsed) => {
    setTriggerMethod(methodUsed);
    if (countdownDuration <= 0) {
      dispatchSOS(methodUsed);
      return;
    }
    setCountdown(countdownDuration);
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      dispatchSOS(triggerMethod);
      return;
    }
    countdownIntervalRef.current = setTimeout(() => {
      setCountdown((c) => (c !== null ? c - 1 : null));
    }, 1000);
    return () => clearTimeout(countdownIntervalRef.current);
  }, [countdown]);

  const cancelCountdown = () => {
    clearTimeout(countdownIntervalRef.current);
    setCountdown(null);
    setHoldProgress(0);
    setTapCount(0);
  };

  // Long-press handlers
  const startHold = () => {
    if (submitting || activeIncident) return;
    if (activationPref === 'tap_sequence') return;
    const start = Date.now();
    const duration = 2000;
    clearInterval(holdTimerRef.current);
    holdTimerRef.current = setInterval(() => {
      const pct = Math.min(((Date.now() - start) / duration) * 100, 100);
      setHoldProgress(pct);
      if (pct >= 100) {
        clearInterval(holdTimerRef.current);
        setHoldProgress(0);
        beginCountdown('long_press');
      }
    }, 50);
  };

  const stopHold = () => {
    clearInterval(holdTimerRef.current);
    setHoldProgress(0);
  };

  // Tap-sequence handler
  const handleTap = () => {
    if (submitting || activeIncident) return;
    if (activationPref === 'long_press') return;
    const next = tapCount + 1;
    setTapCount(next);
    clearTimeout(tapResetRef.current);
    if (next >= tapTarget) {
      setTapCount(0);
      beginCountdown('tap_sequence');
    } else {
      tapResetRef.current = setTimeout(() => setTapCount(0), 2500);
    }
  };

  const handleResolve = async () => {
    if (!activeIncident) return;
    setSubmitting(true);
    try {
      const { data } = await api.post(`/sos/${activeIncident._id}/resolve`, {
        notes: 'Marked safe & resolved by user.',
      });
      onIncidentUpdated?.(data.incident);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelIncident = async () => {
    if (!activeIncident) return;
    setSubmitting(true);
    try {
      const { data } = await api.post(`/sos/${activeIncident._id}/cancel`, {
        notes: 'Accidental activation cancelled by user.',
      });
      onIncidentUpdated?.(data.incident);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualEscalate = async () => {
    if (!activeIncident) return;
    setSubmitting(true);
    try {
      const { data } = await api.post(`/sos/${activeIncident._id}/escalate`);
      onIncidentUpdated?.(data.incident);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emergency-50 px-3 py-1 text-xs font-bold text-emergency-700 dark:bg-emergency-950/60 dark:text-emergency-300">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            Emergency Assistance Module
          </span>
          <h2 className="mt-2 font-display text-xl font-bold text-navy-900 dark:text-white">
            Discreet SOS & Escalation
          </h2>
        </div>

        <a
          href="tel:112"
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-bold text-white shadow transition hover:bg-navy-800 dark:bg-emergency-600 dark:hover:bg-emergency-700"
        >
          <PhoneCall className="h-4 w-4" />
          <span>{t.sos.call112}</span>
        </a>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-emergency-200 bg-emergency-50 px-4 py-3 text-sm text-emergency-700 dark:border-emergency-900 dark:bg-emergency-950/40 dark:text-emergency-300">
          {error}
        </div>
      )}

      {!activeIncident ? (
        <div className="mt-6 flex flex-col items-center text-center">
          <div className="relative flex items-center justify-center">
            <button
              type="button"
              onMouseDown={startHold}
              onMouseUp={stopHold}
              onMouseLeave={stopHold}
              onTouchStart={startHold}
              onTouchEnd={stopHold}
              onClick={handleTap}
              disabled={submitting}
              className="animate-sos-pulse relative flex h-44 w-44 flex-col items-center justify-center rounded-full bg-gradient-to-br from-emergency-500 via-emergency-600 to-rose-700 text-white shadow-2xl shadow-emergency-600/40 ring-8 ring-emergency-100 transition active:scale-95 disabled:opacity-60 dark:ring-emergency-950/50"
            >
              <ShieldAlert className="mb-1.5 h-10 w-10" />
              <span className="font-display text-lg font-extrabold tracking-wide">
                {submitting ? 'SENDING...' : t.sos.activateBtn}
              </span>
              {holdProgress > 0 && (
                <span className="mt-1 text-xs font-semibold text-white/90">
                  Holding {Math.round(holdProgress)}%
                </span>
              )}
              {tapCount > 0 && (
                <span className="mt-1 text-xs font-semibold text-white/90">
                  Tap {tapCount}/{tapTarget}
                </span>
              )}
            </button>
          </div>

          <p className="mt-5 text-xs font-medium text-slate-600 dark:text-slate-300">
            Configured trigger: <strong className="text-navy-900 dark:text-white">{activationPref.replace('_', ' ')}</strong>
            {activationPref !== 'long_press' && ` (${tapTarget} quick taps)`}
            {activationPref !== 'tap_sequence' && ' • Hold 2s'}
          </p>
          {statusMessage && <p className="mt-2 text-xs font-semibold text-emerald-600">{statusMessage}</p>}

          <button
            type="button"
            onClick={() => beginCountdown('button')}
            disabled={submitting}
            className="mt-4 rounded-xl border border-emergency-200 bg-emergency-50 px-4 py-2 text-xs font-bold text-emergency-700 transition hover:bg-emergency-100 dark:border-emergency-900 dark:bg-emergency-950/40 dark:text-emergency-300"
          >
            Trigger Instant SOS (with {countdownDuration}s cancel countdown)
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="rounded-2xl border border-emergency-200 bg-emergency-50/70 p-4 dark:border-emergency-900 dark:bg-emergency-950/30">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emergency-700 dark:text-emergency-300">
                  Active Incident • {activeIncident.incidentCode}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-navy-900 dark:text-white">
                  Status: <span className="capitalize">{activeIncident.status.replace('_', ' ')}</span> • Level{' '}
                  {activeIncident.currentEscalationLevel}
                </p>
              </div>
              <span className="rounded-full bg-emergency-600 px-3 py-1 text-xs font-bold text-white">
                {activeIncident.status.toUpperCase()}
              </span>
            </div>

            {activeIncident.latestLocation?.lat != null ? (
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 font-medium">
                  <MapPin className="h-3.5 w-3.5 text-emergency-600" />
                  {activeIncident.latestLocation.lat.toFixed(5)},{' '}
                  {activeIncident.latestLocation.lng.toFixed(5)}
                </span>
                <a
                  href={`https://www.google.com/maps?q=${activeIncident.latestLocation.lat},${activeIncident.latestLocation.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-teal-600 hover:underline dark:text-teal-400"
                >
                  Open in Google Maps <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            ) : (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                GPS coordinates unavailable at activation. Enable location permission to update live position.
              </p>
            )}
          </div>

          {/* Honest Channel Delivery Breakdown */}
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              Notification Dispatch Log (Honest Channel Status)
            </p>
            <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
              {activeIncident.notificationAttempts?.length ? (
                activeIncident.notificationAttempts.map((att, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-navy-800/60"
                  >
                    <div>
                      <p className="font-semibold text-navy-900 dark:text-white">
                        {att.contactName} (P{att.priorityLevel}) • {att.channel.toUpperCase()}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">{att.detail}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        att.status === 'delivered'
                          ? 'bg-emerald-100 text-emerald-700'
                          : att.status === 'not_configured'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {att.status.replace('_', ' ')}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">No verified contacts notified yet.</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              onClick={handleResolve}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Mark Emergency Resolved
            </button>
            <button
              onClick={handleManualEscalate}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-amber-700"
            >
              <AlertTriangle className="h-4 w-4" />
              Escalate to Next Level
            </button>
            <button
              onClick={handleCancelIncident}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-navy-800"
            >
              <XCircle className="h-4 w-4" />
              Cancel Accidental SOS
            </button>
          </div>
        </div>
      )}

      {/* Accidental Activation Countdown Modal */}
      <AnimatePresence>
        {countdown !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl dark:bg-navy-900"
            >
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emergency-100 text-3xl font-extrabold text-emergency-600 dark:bg-emergency-950">
                {countdown}
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-navy-900 dark:text-white">
                Activating Emergency SOS...
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Capturing your location and alerting verified Priority 1 trusted contacts in {countdown}s.
              </p>
              <div className="mt-6 flex gap-3">
                <button
                  onClick={cancelCountdown}
                  className="flex-1 rounded-xl border border-slate-300 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-navy-800"
                >
                  {t.sos.cancelCountdown}
                </button>
                <button
                  onClick={() => {
                    clearTimeout(countdownIntervalRef.current);
                    setCountdown(null);
                    dispatchSOS(triggerMethod);
                  }}
                  className="flex-1 rounded-xl bg-emergency-600 py-3 text-sm font-bold text-white transition hover:bg-emergency-700"
                >
                  Send Now
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
