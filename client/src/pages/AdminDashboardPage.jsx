import React, { useEffect, useState } from 'react';
import { Activity, ShieldCheck, UserPlus, Database } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { Lock3D } from '../components/Icon3D';

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [responders, setResponders] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [health, setHealth] = useState(null);
  const [newResp, setNewResp] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    organization: '',
    badgeNumber: '',
    serviceArea: '',
  });
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadAll = async () => {
    try {
      const [ov, resp, logs, hl] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/responders'),
        api.get('/admin/audit-logs'),
        api.get('/admin/health'),
      ]);
      setOverview(ov.data);
      setResponders(resp.data.responders || []);
      setAuditLogs(logs.data.logs || []);
      setHealth(hl.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateResponder = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/admin/responders', newResp);
      setNewResp({
        fullName: '',
        email: '',
        mobile: '',
        password: '',
        organization: '',
        badgeNumber: '',
        serviceArea: '',
      });
      setFeedback('Authorized responder account created.');
      loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const toggleResponderApproval = async (resp) => {
    try {
      await api.patch(`/admin/responders/${resp._id}`, { isApproved: !resp.isApproved });
      loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Lock3D />
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy-900 dark:text-white">
            Admin & System Management
          </h1>
          <p className="text-xs text-slate-500">
            Privacy-preserving oversight: aggregate metrics, responder governance & audit logs (no private user GPS exposed).
          </p>
        </div>
      </div>

      {error && <p className="rounded-xl bg-emergency-50 p-3 text-xs text-emergency-700">{error}</p>}
      {feedback && <p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700">{feedback}</p>}

      {overview && (
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900">
            <p className="text-xs text-slate-500">Registered Users</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{overview.users.total}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900">
            <p className="text-xs text-slate-500">Authorized Responders</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{overview.responders.total}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900">
            <p className="text-xs text-slate-500">Active / Total Incidents</p>
            <p className="mt-1 font-display text-2xl font-extrabold">
              {overview.incidents.active} / {overview.incidents.total}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900">
            <p className="text-xs text-slate-500">Missed / Total Timers</p>
            <p className="mt-1 font-display text-2xl font-extrabold">
              {overview.timers.missed} / {overview.timers.total}
            </p>
          </div>
        </div>
      )}

      {health && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <Database className="h-5 w-5 text-emerald-600" /> System Health & Provider Status
          </h2>
          <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-800">
              <strong>DB Mode:</strong> {health.database?.mode}
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-800">
              <strong>Uptime:</strong> {health.uptimeSeconds}s • Memory: {health.memoryMb} MB
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-800">
              <strong>SMS / Push:</strong> {health.providers?.sms?.configured ? 'Twilio Active' : 'Twilio Unconfigured'} /{' '}
              {health.providers?.push?.configured ? 'FCM Active' : 'FCM Unconfigured'}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleCreateResponder}
          className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900"
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <UserPlus className="h-5 w-5 text-teal-600" /> Add Authorized Responder
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Full Name"
              value={newResp.fullName}
              onChange={(e) => setNewResp({ ...newResp, fullName: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-800"
            />
            <input
              type="email"
              required
              placeholder="Email"
              value={newResp.email}
              onChange={(e) => setNewResp({ ...newResp, email: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-800"
            />
            <input
              type="tel"
              required
              placeholder="Mobile (+91...)"
              value={newResp.mobile}
              onChange={(e) => setNewResp({ ...newResp, mobile: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-800"
            />
            <input
              type="password"
              required
              placeholder="Temporary Password (min 8)"
              value={newResp.password}
              onChange={(e) => setNewResp({ ...newResp, password: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-800"
            />
            <input
              type="text"
              required
              placeholder="Organization / Unit"
              value={newResp.organization}
              onChange={(e) => setNewResp({ ...newResp, organization: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-800"
            />
            <input
              type="text"
              required
              placeholder="Service Area"
              value={newResp.serviceArea}
              onChange={(e) => setNewResp({ ...newResp, serviceArea: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-800"
            />
          </div>
          <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white">
            Create Responder Account
          </button>
        </form>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <ShieldCheck className="h-5 w-5 text-emerald-600" /> Managed Responders ({responders.length})
          </h2>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
            {responders.map((r) => (
              <div
                key={r._id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div>
                  <p className="font-bold">{r.userId?.fullName}</p>
                  <p className="text-slate-500">
                    {r.organization} • {r.serviceArea}
                  </p>
                </div>
                <button
                  onClick={() => toggleResponderApproval(r)}
                  className={`rounded-lg px-3 py-1 font-bold ${
                    r.isApproved ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {r.isApproved ? 'Approved' : 'Suspended'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Activity className="h-5 w-5 text-teal-600" /> Security & Action Audit Logs
        </h2>
        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto text-xs">
          {auditLogs.map((l) => (
            <div key={l._id} className="flex flex-wrap justify-between rounded-xl bg-slate-50 px-3.5 py-2 dark:bg-navy-800">
              <span>
                <strong className="text-navy-900 dark:text-white">{l.action}</strong> ({l.resource}) •{' '}
                {l.actorId?.fullName || l.actorRole}
              </span>
              <span className="text-slate-400">{new Date(l.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
