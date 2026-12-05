import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Bell3D } from '../components/Icon3D';

export default function NotificationsPage() {
  const { setUnreadNotifications } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [capabilities, setCapabilities] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setCapabilities(data.capabilities || null);
      setUnreadNotifications(data.unreadCount || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id) => {
    await api.put(`/notifications/${id}/read`);
    load();
  };

  const markAllRead = async () => {
    await api.put('/notifications/read-all');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Bell3D />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-navy-900 dark:text-white">
              Notification Centre
            </h1>
            <p className="text-xs text-slate-500">
              Real delivery statuses across In-App, SMS Gateway, Email, and FCM Push.
            </p>
          </div>
        </div>

        <button
          onClick={markAllRead}
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-navy-800 dark:bg-emerald-600"
        >
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </button>
      </div>

      {capabilities && (
        <div className="grid gap-3 sm:grid-cols-4">
          {Object.entries(capabilities).map(([key, info]) => (
            <div
              key={key}
              className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-navy-900"
            >
              <p className="font-bold uppercase text-slate-500">{key}</p>
              <p className="mt-1 font-semibold">{info.provider}</p>
              <span
                className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  info.configured || info.googleConfigured
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {info.configured || info.googleConfigured ? 'Configured' : 'Not Configured / Fallback'}
              </span>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading notifications...</p>
      ) : notifications.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-navy-900">
          <Bell className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold">No Notifications Yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n._id}
              onClick={() => !n.read && markRead(n._id)}
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                n.read
                  ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900'
                  : 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/20'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {!n.read && <span className="h-2 w-2 rounded-full bg-emerald-600" />}
                  <h3 className="font-display text-sm font-bold">{n.title}</h3>
                  {n.incidentCode && (
                    <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold dark:bg-navy-800">
                      {n.incidentCode}
                    </span>
                  )}
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    n.deliveryStatus === 'delivered'
                      ? 'bg-emerald-100 text-emerald-700'
                      : n.deliveryStatus === 'not_configured'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {n.channel.toUpperCase()} • {n.deliveryStatus.replace('_', ' ')}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
              <p className="mt-2 text-[11px] text-slate-400">
                {new Date(n.createdAt).toLocaleString()} {n.deliveryDetail && `• ${n.deliveryDetail}`}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
