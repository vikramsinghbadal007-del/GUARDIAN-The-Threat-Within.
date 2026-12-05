import React, { useEffect, useState } from 'react';
import { History, Search, X, MapPin, Clock, CheckCircle2 } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { Shield3D } from '../components/Icon3D';

export default function EmergencyHistoryPage() {
  const [incidents, setIncidents] = useState([]);
  const [acks, setAcks] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('desc');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(
        `/sos/history?search=${encodeURIComponent(search)}&status=${statusFilter}&sort=${sortOrder}`
      );
      setIncidents(data.incidents || []);
      setAcks(data.acknowledgements || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [statusFilter, sortOrder]);

  const openDetail = async (id) => {
    try {
      const { data } = await api.get(`/sos/${id}`);
      setSelected(data);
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
              Emergency History & Incident Records
            </h1>
            <p className="text-xs text-slate-500">
              Persistent record of SOS activations, escalation levels, and acknowledgements.
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-navy-900">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadHistory()}
            placeholder="Search by Incident ID (e.g. GRD-...)"
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-navy-800"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-navy-800"
        >
          <option value="all">All Statuses</option>
          <option value="notification_delivered">Notification Delivered</option>
          <option value="notification_pending">Notification Pending</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="escalated">Escalated</option>
          <option value="resolved">Resolved</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-navy-800"
        >
          <option value="desc">Newest First</option>
          <option value="asc">Oldest First</option>
        </select>

        <button
          onClick={loadHistory}
          className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white dark:bg-emerald-600"
        >
          Apply
        </button>
      </div>

      {error && <p className="text-xs text-emergency-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-500">Loading emergency records...</p>
      ) : incidents.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-navy-900">
          <History className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold">No Emergency Incidents Recorded</p>
        </div>
      ) : (
        <div className="space-y-3">
          {incidents.map((inc) => {
            const incAcks = acks.filter((a) => String(a.incidentId) === String(inc._id));
            return (
              <div
                key={inc._id}
                onClick={() => openDetail(inc._id)}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-400 dark:border-slate-800 dark:bg-navy-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-bold text-teal-600">{inc.incidentCode}</p>
                    <p className="mt-0.5 text-sm font-bold text-navy-900 dark:text-white">
                      {new Date(inc.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      inc.status === 'resolved'
                        ? 'bg-emerald-100 text-emerald-700'
                        : inc.status === 'cancelled'
                        ? 'bg-slate-100 text-slate-600'
                        : inc.status === 'acknowledged'
                        ? 'bg-teal-100 text-teal-700'
                        : 'bg-emergency-100 text-emergency-700'
                    }`}
                  >
                    {inc.status.replace('_', ' ').toUpperCase()}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {inc.latestLocation?.lat != null
                      ? `${inc.latestLocation.lat.toFixed(4)}, ${inc.latestLocation.lng.toFixed(4)}`
                      : 'Location unavailable'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {incAcks.length} Acknowledgement(s)
                  </span>
                  {inc.resolvedAt && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Resolved: {new Date(inc.resolvedAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-navy-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <p className="font-mono text-xs font-bold text-teal-600">
                  {selected.incident.incidentCode}
                </p>
                <h2 className="font-display text-xl font-bold">Incident Details</h2>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-lg p-1.5 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div>
                <p className="font-bold text-slate-500 uppercase">Timeline</p>
                <div className="mt-2 space-y-2">
                  {selected.incident.timeline.map((ev, i) => (
                    <div key={i} className="rounded-xl bg-slate-50 p-3 dark:bg-navy-800">
                      <p className="font-bold">{ev.description}</p>
                      <p className="text-slate-500">
                        {ev.actorName} • Level {ev.level} • {new Date(ev.timestamp).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-bold text-slate-500 uppercase">Responder Acknowledgements</p>
                {selected.acknowledgements.length === 0 ? (
                  <p className="mt-1 text-slate-500">No responder acknowledgements recorded.</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {selected.acknowledgements.map((a) => (
                      <div key={a._id} className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
                        <p className="font-bold">{a.responderName} ({a.responseStatus})</p>
                        <p>{a.notes}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
