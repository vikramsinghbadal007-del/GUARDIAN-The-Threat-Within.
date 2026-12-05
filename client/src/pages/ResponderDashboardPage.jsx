import React, { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, ShieldAlert, MessageSquare } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import InteractiveMap from '../components/InteractiveMap';
import { Shield3D } from '../components/Icon3D';

export default function ResponderDashboardPage() {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState([]);
  const [acknowledgements, setAcknowledgements] = useState([]);
  const [responderProfile, setResponderProfile] = useState(null);
  const [selected, setSelected] = useState(null);
  const [trail, setTrail] = useState([]);
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadIncidents = async () => {
    try {
      const { data } = await api.get('/responder/incidents');
      setIncidents(data.incidents || []);
      setAcknowledgements(data.acknowledgements || []);
      setResponderProfile(data.responderProfile || null);
      if (data.incidents?.length && !selected) {
        selectIncident(data.incidents[0]);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const selectIncident = async (inc) => {
    setSelected(inc);
    try {
      const { data } = await api.get(`/responder/incidents/${inc._id}/locations`);
      setTrail(data.trail || []);
    } catch {
      setTrail([]);
    }
  };

  useEffect(() => {
    loadIncidents();
  }, []);

  const handleAcknowledge = async (incId) => {
    setError('');
    setFeedback('');
    try {
      await api.post(`/responder/incidents/${incId}/acknowledge`, {
        notes: notes || 'I am responding and reviewing shared location.',
      });
      setNotes('');
      setFeedback('Emergency acknowledged ("I AM RESPONDING"). User notified.');
      loadIncidents();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleStatusUpdate = async (incId, responseStatus) => {
    setError('');
    setFeedback('');
    try {
      await api.put(`/responder/incidents/${incId}/status`, {
        responseStatus,
        notes: notes || `Updated response status to ${responseStatus}`,
      });
      setNotes('');
      setFeedback(`Response status updated to ${responseStatus.replace('_', ' ')}.`);
      loadIncidents();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleAvailability = async (availabilityStatus) => {
    try {
      const { data } = await api.put('/responder/availability', { availabilityStatus });
      setResponderProfile(data.responderProfile);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Shield3D />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-navy-900 dark:text-white">
              Emergency Responder Dashboard
            </h1>
            <p className="text-xs text-slate-500">
              Role-protected portal showing only emergencies you are authorized to handle.
            </p>
          </div>
        </div>

        {user?.role === 'responder' && responderProfile && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Availability:</span>
            {['available', 'busy', 'off_duty'].map((st) => (
              <button
                key={st}
                onClick={() => handleAvailability(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                  responderProfile.availabilityStatus === st
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-300 dark:border-slate-700'
                }`}
              >
                {st.replace('_', ' ').toUpperCase()}
              </button>
            ))}
          </div>
        )}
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

      {loading ? (
        <p className="text-sm text-slate-500">Loading authorized incidents...</p>
      ) : incidents.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-navy-900">
          <ShieldAlert className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-2 font-display text-lg font-bold">No Authorized Incidents Assigned</h2>
          <p className="mt-1 text-xs text-slate-500">
            Emergencies where you are a verified trusted contact or an assigned responder appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {incidents.map((inc) => (
              <div
                key={inc._id}
                onClick={() => selectIncident(inc)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  selected?._id === inc._id
                    ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-teal-600">{inc.incidentCode}</span>
                  <span className="rounded-full bg-emergency-100 px-2.5 py-0.5 text-[11px] font-bold text-emergency-700">
                    {inc.status.replace('_', ' ').toUpperCase()}
                  </span>
                </div>
                <p className="mt-1 font-display text-base font-bold">{inc.userId?.fullName}</p>
                <p className="text-xs text-slate-500">
                  Mobile: {inc.userId?.mobile} • Level {inc.currentEscalationLevel}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {new Date(inc.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          {selected && (
            <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-bold text-teal-600">{selected.incidentCode}</p>
                  <h2 className="font-display text-xl font-bold">{selected.userId?.fullName}</h2>
                  <p className="text-xs text-slate-500">
                    {selected.userId?.mobile} • Blood Group:{' '}
                    {selected.userId?.emergencyMedicalInfo?.bloodGroup || 'Not specified'}
                  </p>
                </div>
                {selected.status !== 'resolved' && (
                  <button
                    onClick={() => handleAcknowledge(selected._id)}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-4 w-4" /> I AM RESPONDING
                  </button>
                )}
              </div>

              <InteractiveMap
                center={selected.latestLocation}
                accuracy={selected.latestLocation?.accuracy}
                trail={trail}
                height="280px"
                label={selected.userId?.fullName || 'Incident Location'}
              />

              <div className="space-y-3">
                <label className="block text-xs font-semibold">Response Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add ETA or status update..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-navy-800"
                />
                <div className="flex flex-wrap gap-2">
                  {['en_route', 'on_scene', 'assisting', 'resolved'].map((st) => (
                    <button
                      key={st}
                      onClick={() => handleStatusUpdate(selected._id, st)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-bold text-white ${
                        st === 'resolved'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-navy-900 hover:bg-navy-800 dark:bg-teal-600'
                      }`}
                    >
                      Mark {st.replace('_', ' ').toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase text-slate-500">Response Log</p>
                <div className="mt-2 space-y-2">
                  {acknowledgements
                    .filter((a) => String(a.incidentId) === String(selected._id))
                    .map((a) => (
                      <div key={a._id} className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-navy-800">
                        <p className="font-bold">
                          {a.responderName} • {a.responseStatus.replace('_', ' ').toUpperCase()}
                        </p>
                        <p className="text-slate-600 dark:text-slate-300">{a.notes}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
