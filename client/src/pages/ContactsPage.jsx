import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  CheckCircle2,
  Edit3,
  KeyRound,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { Users3D } from '../components/Icon3D';

export default function ContactsPage() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    mobile: '',
    email: '',
    relationship: 'Mother',
    notificationsEnabled: true,
  });

  const [otpTarget, setOtpTarget] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpInfo, setOtpInfo] = useState(null);

  const loadContacts = async () => {
    try {
      const { data } = await api.get('/contacts');
      setContacts(data.contacts || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContacts();
  }, []);

  const resetForm = () => {
    setForm({ name: '', mobile: '', email: '', relationship: 'Mother', notificationsEnabled: true });
    setEditingId(null);
    setFormOpen(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      if (editingId) {
        await api.put(`/contacts/${editingId}`, form);
        setFeedback('Trusted contact updated.');
      } else {
        await api.post('/contacts', form);
        setFeedback('Trusted contact added. Verify their mobile number to allow location alerts.');
      }
      resetForm();
      loadContacts();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleEdit = (c) => {
    setForm({
      name: c.name,
      mobile: c.mobile,
      email: c.email || '',
      relationship: c.relationship,
      notificationsEnabled: c.notificationsEnabled,
    });
    setEditingId(c._id);
    setFormOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this trusted contact?')) return;
    try {
      await api.delete(`/contacts/${id}`);
      setFeedback('Contact removed.');
      loadContacts();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleToggleNotify = async (c) => {
    try {
      await api.put(`/contacts/${c._id}`, { notificationsEnabled: !c.notificationsEnabled });
      loadContacts();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleMovePriority = async (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= contacts.length) return;
    const copy = [...contacts];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    setContacts(copy);
    try {
      await api.put('/contacts/reorder', { orderedIds: copy.map((c) => c._id) });
      loadContacts();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleSendOtp = async (contact) => {
    setError('');
    setOtpTarget(contact);
    setOtpInput('');
    try {
      const { data } = await api.post(`/contacts/${contact._id}/send-otp`);
      setOtpInfo(data);
      loadContacts();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otpTarget) return;
    setError('');
    try {
      await api.post(`/contacts/${otpTarget._id}/verify-otp`, { otp: otpInput });
      setFeedback(`${otpTarget.name} is now verified and eligible for SOS location alerts.`);
      setOtpTarget(null);
      setOtpInfo(null);
      loadContacts();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const priorityLabel = (p) => (p === 1 ? 'Primary Contact' : p === 2 ? 'Secondary Contact' : `Priority ${p} Contact`);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Users3D />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-navy-900 dark:text-white">
              Trusted Contacts & Priority Escalation
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Only verified contacts receive live GPS coordinates during emergencies.
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            resetForm();
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" /> Add Contact
        </button>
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

      {formOpen && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSave}
          className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900"
        >
          <h2 className="font-display text-lg font-bold">
            {editingId ? 'Edit Trusted Contact' : 'New Trusted Contact'}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Contact Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Mobile Number</label>
              <input
                type="tel"
                required
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder="+919876543210"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Email Address (Optional)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Relationship</label>
              <input
                type="text"
                required
                value={form.relationship}
                onChange={(e) => setForm({ ...form, relationship: e.target.value })}
                placeholder="Mother, Sister, Friend..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              {editingId ? 'Save Changes' : 'Save Contact'}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-xs font-bold"
            >
              Cancel
            </button>
          </div>
        </motion.form>
      )}

      {otpTarget && (
        <form
          onSubmit={handleVerifyOtp}
          className="rounded-3xl border border-teal-300 bg-teal-50/70 p-6 shadow-card dark:border-teal-800 dark:bg-teal-950/30"
        >
          <h3 className="font-display text-base font-bold">
            Verify {otpTarget.name} ({otpTarget.mobile})
          </h3>
          {otpInfo?.delivery && (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Channel Status: <strong>{otpInfo.delivery.status}</strong> — {otpInfo.delivery.detail}
            </p>
          )}
          {otpInfo?.devOtpCode && (
            <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              {otpInfo.devNotice} Code: <strong className="text-sm">{otpInfo.devOtpCode}</strong>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <input
              type="text"
              required
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value)}
              placeholder="Enter 6-digit OTP"
              className="w-56 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-navy-900"
            />
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-700"
            >
              Confirm Verification
            </button>
            <button
              type="button"
              onClick={() => setOtpTarget(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold"
            >
              Close
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading trusted contacts...</p>
      ) : contacts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-navy-900">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
          <h3 className="mt-3 font-display text-lg font-bold">No Trusted Contacts Yet</h3>
          <p className="mt-1 text-xs text-slate-500">
            Add your primary, secondary, and backup contacts to enable priority-based emergency escalation.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {contacts.map((c, idx) => (
            <div
              key={c._id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-800 to-navy-950 font-display text-sm font-extrabold text-emerald-400">
                      P{c.priority}
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600">
                        {priorityLabel(c.priority)} – {c.relationship}
                      </span>
                      <h3 className="font-display text-lg font-bold text-navy-900 dark:text-white">
                        {c.name}
                      </h3>
                    </div>
                  </div>

                  {c.verificationStatus === 'verified' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      {c.verificationStatus}
                    </span>
                  )}
                </div>

                <div className="mt-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <p>Mobile: <strong>{c.mobile}</strong></p>
                  {c.email && <p>Email: {c.email}</p>}
                  <p>
                    SOS Alerts:{' '}
                    <strong className={c.notificationsEnabled ? 'text-emerald-600' : 'text-slate-400'}>
                      {c.notificationsEnabled ? 'Enabled' : 'Disabled'}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleMovePriority(idx, -1)}
                    disabled={idx === 0}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
                    title="Increase Priority"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleMovePriority(idx, 1)}
                    disabled={idx === contacts.length - 1}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
                    title="Decrease Priority"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleToggleNotify(c)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                    title="Toggle Notifications"
                  >
                    {c.notificationsEnabled ? (
                      <Bell className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {c.verificationStatus !== 'verified' && (
                    <button
                      onClick={() => handleSendOtp(c)}
                      className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Verify
                    </button>
                  )}
                  <button
                    onClick={() => handleEdit(c)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                    title="Edit"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(c._id)}
                    className="rounded-lg border border-rose-200 p-1.5 text-emergency-600 hover:bg-rose-50 dark:border-rose-900"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
