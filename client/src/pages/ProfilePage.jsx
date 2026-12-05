import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Camera,
  Download,
  KeyRound,
  Lock,
  LogOut,
  Palette,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Lock3D } from '../components/Icon3D';

const TABS = [
  { id: 'personal', label: 'Personal Info', icon: User },
  { id: 'security', label: 'Account Security', icon: Lock },
  { id: 'emergency', label: 'Emergency Preferences', icon: Shield },
  { id: 'privacy', label: 'Privacy Settings', icon: KeyRound },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'appearance', label: 'Appearance', icon: Palette },
];

export default function ProfilePage() {
  const { user, settings, refreshMe, updateSettings, logoutAll, currentSessionId } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState('personal');
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [personalForm, setPersonalForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    dateOfBirth: '',
    address: '',
    avatarUrl: '',
    emergencyMedicalInfo: {
      bloodGroup: '',
      allergies: '',
      conditions: '',
      emergencyNotes: '',
    },
  });

  const [sessions, setSessions] = useState([]);
  const [loginHistory, setLoginHistory] = useState([]);
  const [contacts, setContacts] = useState([]);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadProfileData = async () => {
    try {
      const [profRes, contactsRes] = await Promise.all([api.get('/profile'), api.get('/contacts')]);
      const u = profRes.data.user;
      setPersonalForm({
        fullName: u.fullName || '',
        email: u.email || '',
        mobile: u.mobile || '',
        dateOfBirth: u.dateOfBirth || '',
        address: u.address || '',
        avatarUrl: u.avatarUrl || '',
        emergencyMedicalInfo: {
          bloodGroup: u.emergencyMedicalInfo?.bloodGroup || '',
          allergies: u.emergencyMedicalInfo?.allergies || '',
          conditions: u.emergencyMedicalInfo?.conditions || '',
          emergencyNotes: u.emergencyMedicalInfo?.emergencyNotes || '',
        },
      });
      setSessions(profRes.data.sessions || []);
      setLoginHistory(profRes.data.loginHistory || []);
      setContacts(contactsRes.data.contacts || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    loadProfileData();
  }, []);

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 256;
        const scale = Math.min(maxSide / img.width, maxSide / img.height, 1);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        setPersonalForm((prev) => ({ ...prev, avatarUrl: compressed }));
        setEditingPersonal(true);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSavePersonal = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.put('/profile/personal', personalForm);
      setEditingPersonal(false);
      await refreshMe();
      setFeedback('Personal information saved to database.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleCancelPersonal = () => {
    setEditingPersonal(false);
    loadProfileData();
  };

  const pwStrength = useMemo(() => {
    let s = 0;
    const p = pwForm.newPassword;
    if (p.length >= 8) s++;
    if (/[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  }, [pwForm.newPassword]);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      const { data } = await api.put('/profile/password', pwForm);
      setPwForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      setFeedback(data.message);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleRevokeSession = async (tokenId) => {
    try {
      await api.delete(`/auth/sessions/${tokenId}`);
      if (tokenId === currentSessionId) {
        navigate('/login');
      } else {
        loadProfileData();
        setFeedback('Session revoked.');
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleLogoutAll = async () => {
    await logoutAll();
    navigate('/login');
  };

  const handleSettingSave = async (payload, msg) => {
    setError('');
    setFeedback('');
    try {
      await updateSettings(payload);
      setFeedback(msg || 'Settings updated and persisted.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleExportData = async () => {
    try {
      const { data } = await api.get('/profile/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'guardian-personal-data.json';
      a.click();
      URL.revokeObjectURL(url);
      setFeedback('Personal data exported as JSON.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/profile/delete-account', { password: deletePassword });
      navigate('/');
      window.location.reload();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const emPrefs = settings?.emergencyPreferences || {};
  const priv = settings?.privacySettings || {};
  const notif = settings?.notificationSettings || {};
  const appear = settings?.appearanceSettings || {};

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Lock3D />
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy-900 dark:text-white">
            Profile, Security & Preferences
          </h1>
          <p className="text-xs text-slate-500">All updates persist directly to MongoDB.</p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-navy-900">
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => {
                setTab(item.id);
                setFeedback('');
                setError('');
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === item.id
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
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

      {/* TAB A: PERSONAL INFORMATION */}
      {tab === 'personal' && (
        <form
          onSubmit={handleSavePersonal}
          className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
            <div className="flex items-center gap-4">
              {personalForm.avatarUrl ? (
                <img
                  src={personalForm.avatarUrl}
                  alt="Avatar"
                  className="h-20 w-20 rounded-full object-cover ring-4 ring-emerald-100 dark:ring-emerald-950"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 font-display text-2xl font-extrabold text-white">
                  {personalForm.fullName?.charAt(0)?.toUpperCase() || 'G'}
                </div>
              )}
              <div>
                <h2 className="font-display text-lg font-bold">{personalForm.fullName}</h2>
                <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-navy-900 hover:bg-slate-200 dark:bg-navy-800 dark:text-white">
                  <Camera className="h-3.5 w-3.5" />
                  Upload / Camera Photo
                  <input
                    type="file"
                    accept="image/*"
                    capture="user"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {!editingPersonal && (
              <button
                type="button"
                onClick={() => setEditingPersonal(true)}
                className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white dark:bg-emerald-600"
              >
                Edit Profile
              </button>
            )}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Full Name</label>
              <input
                type="text"
                disabled={!editingPersonal}
                value={personalForm.fullName}
                onChange={(e) => setPersonalForm({ ...personalForm, fullName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50 dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Email Address</label>
              <input
                type="email"
                disabled={!editingPersonal}
                value={personalForm.email}
                onChange={(e) => setPersonalForm({ ...personalForm, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50 dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Mobile Number</label>
              <input
                type="tel"
                disabled={!editingPersonal}
                value={personalForm.mobile}
                onChange={(e) => setPersonalForm({ ...personalForm, mobile: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50 dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Date of Birth (Optional)</label>
              <input
                type="date"
                disabled={!editingPersonal}
                value={personalForm.dateOfBirth}
                onChange={(e) => setPersonalForm({ ...personalForm, dateOfBirth: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50 dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Home / Safe Address (Optional)</label>
              <input
                type="text"
                disabled={!editingPersonal}
                value={personalForm.address}
                onChange={(e) => setPersonalForm({ ...personalForm, address: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50 dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
          </div>

          <h3 className="mt-6 font-display text-sm font-bold text-teal-600">
            Emergency Medical Information (Optional)
          </h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Blood Group</label>
              <input
                type="text"
                disabled={!editingPersonal}
                value={personalForm.emergencyMedicalInfo.bloodGroup}
                onChange={(e) =>
                  setPersonalForm({
                    ...personalForm,
                    emergencyMedicalInfo: { ...personalForm.emergencyMedicalInfo, bloodGroup: e.target.value },
                  })
                }
                placeholder="e.g. O+"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50 dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Allergies</label>
              <input
                type="text"
                disabled={!editingPersonal}
                value={personalForm.emergencyMedicalInfo.allergies}
                onChange={(e) =>
                  setPersonalForm({
                    ...personalForm,
                    emergencyMedicalInfo: { ...personalForm.emergencyMedicalInfo, allergies: e.target.value },
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50 dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Medical Conditions / Emergency Notes</label>
              <textarea
                rows={2}
                disabled={!editingPersonal}
                value={personalForm.emergencyMedicalInfo.emergencyNotes}
                onChange={(e) =>
                  setPersonalForm({
                    ...personalForm,
                    emergencyMedicalInfo: {
                      ...personalForm.emergencyMedicalInfo,
                      emergencyNotes: e.target.value,
                    },
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50 dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
          </div>

          {editingPersonal && (
            <div className="mt-5 flex gap-3">
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={handleCancelPersonal}
                className="rounded-xl border border-slate-300 px-5 py-2.5 text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          )}
        </form>
      )}

      {/* TAB B: ACCOUNT SECURITY */}
      {tab === 'security' && (
        <div className="space-y-6">
          <form
            onSubmit={handlePasswordChange}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900"
          >
            <h2 className="font-display text-lg font-bold">Change Password</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <input
                type="password"
                required
                placeholder="Current Password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
              <input
                type="password"
                required
                placeholder="New Password"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
              <input
                type="password"
                required
                placeholder="Confirm New Password"
                value={pwForm.confirmNewPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmNewPassword: e.target.value })}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
            {pwForm.newPassword && (
              <p className="mt-2 text-xs text-slate-500">
                Password Strength Score: <strong>{pwStrength}/4</strong>
              </p>
            )}
            <button
              type="submit"
              className="mt-4 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white"
            >
              Update Password
            </button>
          </form>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold">Active Sessions ({sessions.length})</h2>
              <button
                onClick={handleLogoutAll}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emergency-600 px-4 py-2 text-xs font-bold text-white"
              >
                <LogOut className="h-3.5 w-3.5" /> Logout From All Devices
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              {sessions.map((s) => (
                <div
                  key={s._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-bold">
                      {s.deviceLabel}{' '}
                      {s.tokenId === currentSessionId && (
                        <span className="ml-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-700">
                          Current
                        </span>
                      )}
                    </p>
                    <p className="text-slate-500">
                      Last active: {new Date(s.lastActiveAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    onClick={() => handleRevokeSession(s.tokenId)}
                    className="rounded-lg border border-rose-200 px-3 py-1 font-bold text-emergency-600 hover:bg-rose-50"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>

            <h3 className="mt-6 font-display text-base font-bold">Recent Account Login History</h3>
            <div className="mt-3 space-y-2">
              {loginHistory.map((h) => (
                <div
                  key={h._id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 text-xs dark:bg-navy-800"
                >
                  <span>
                    {h.deviceLabel || h.identifier} • {new Date(h.createdAt).toLocaleString()}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      h.status === 'success' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {h.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB C: EMERGENCY PREFERENCES */}
      {tab === 'emergency' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
          <h2 className="font-display text-lg font-bold">Emergency SOS & Escalation Preferences</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Primary Emergency Contact</label>
              <select
                value={emPrefs.primaryContactId || ''}
                onChange={(e) =>
                  handleSettingSave({
                    emergencyPreferences: { primaryContactId: e.target.value || null },
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              >
                <option value="">Auto (Priority 1 Contact)</option>
                {contacts.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.relationship})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Secondary Emergency Contact</label>
              <select
                value={emPrefs.secondaryContactId || ''}
                onChange={(e) =>
                  handleSettingSave({
                    emergencyPreferences: { secondaryContactId: e.target.value || null },
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              >
                <option value="">Auto (Priority 2 Contact)</option>
                {contacts.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.relationship})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">SOS Activation Preference</label>
              <select
                value={emPrefs.sosActivationMethod || 'both'}
                onChange={(e) =>
                  handleSettingSave({ emergencyPreferences: { sosActivationMethod: e.target.value } })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              >
                <option value="both">Both Long Press & Tap Sequence</option>
                <option value="long_press">Long Press Only</option>
                <option value="tap_sequence">Tap Sequence Only</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Escalation Waiting Time (Minutes)</label>
              <select
                value={emPrefs.escalationWaitMinutes || 2}
                onChange={(e) =>
                  handleSettingSave({
                    emergencyPreferences: { escalationWaitMinutes: Number(e.target.value) },
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              >
                {[1, 2, 3, 5, 10].map((m) => (
                  <option key={m} value={m}>
                    {m} minute(s)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Location Sharing Duration</label>
              <select
                value={emPrefs.locationSharingDurationMinutes || 60}
                onChange={(e) =>
                  handleSettingSave({
                    emergencyPreferences: { locationSharingDurationMinutes: Number(e.target.value) },
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              >
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={240}>4 hours</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Accidental Cancel Countdown (Seconds)</label>
              <select
                value={emPrefs.sosCountdownSeconds ?? 5}
                onChange={(e) =>
                  handleSettingSave({
                    emergencyPreferences: { sosCountdownSeconds: Number(e.target.value) },
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              >
                <option value={0}>0s (Immediate)</option>
                <option value={3}>3 seconds</option>
                <option value={5}>5 seconds</option>
                <option value={10}>10 seconds</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Emergency Message Preference</label>
              <input
                type="text"
                defaultValue={emPrefs.emergencyMessage || ''}
                onBlur={(e) =>
                  handleSettingSave({ emergencyPreferences: { emergencyMessage: e.target.value } })
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-navy-800"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB D: PRIVACY SETTINGS */}
      {tab === 'privacy' && (
        <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
          <h2 className="font-display text-lg font-bold">Privacy & Data Governance</h2>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <p className="text-sm font-bold">Enable Live Location Sharing</p>
              <p className="text-xs text-slate-500">Allow GUARDIAN to capture and share coordinates with verified contacts.</p>
            </div>
            <input
              type="checkbox"
              checked={priv.locationSharingEnabled !== false}
              onChange={(e) =>
                handleSettingSave({ privacySettings: { locationSharingEnabled: e.target.checked } })
              }
              className="h-5 w-5 accent-emerald-600"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <p className="text-sm font-bold">Location Data Retention Policy</p>
              <p className="text-xs text-slate-500">Automatically expire saved GPS points after this duration.</p>
            </div>
            <select
              value={priv.locationRetentionDays || 30}
              onChange={(e) =>
                handleSettingSave({ privacySettings: { locationRetentionDays: Number(e.target.value) } })
              }
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-navy-800"
            >
              <option value={1}>24 Hours (1 day)</option>
              <option value={7}>7 Days</option>
              <option value={30}>30 Days</option>
              <option value={90}>90 Days</option>
            </select>
          </div>

          <div className="rounded-2xl border border-slate-200 p-4 text-xs dark:border-slate-800">
            <p className="text-sm font-bold">Data Permissions Summary</p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
              <li>GPS coordinates are strictly accessible to you and verified emergency contacts/responders during active alerts.</li>
              <li>GUARDIAN never records hidden audio or video.</li>
              <li>Unverified contacts are blocked from receiving location links.</li>
            </ul>
            <Link to="/dashboard/contacts" className="mt-3 inline-block font-bold text-teal-600 hover:underline">
              Manage Trusted Contacts →
            </Link>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={handleExportData}
              className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-bold text-white dark:bg-teal-600"
            >
              <Download className="h-4 w-4" /> Request Data Export (JSON)
            </button>
            <button
              onClick={() => setDeleteConfirmOpen(!deleteConfirmOpen)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-300 px-4 py-2.5 text-xs font-bold text-emergency-600 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" /> Request Account Deletion
            </button>
          </div>

          {deleteConfirmOpen && (
            <form onSubmit={handleDeleteAccount} className="rounded-2xl border border-emergency-300 bg-emergency-50 p-4">
              <p className="text-xs font-bold text-emergency-800">
                Enter your password to deactivate and schedule account deletion:
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  type="password"
                  required
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Confirm Password"
                  className="rounded-xl border border-emergency-300 bg-white px-3 py-2 text-xs"
                />
                <button type="submit" className="rounded-xl bg-emergency-600 px-4 py-2 text-xs font-bold text-white">
                  Confirm Deletion
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB E: NOTIFICATION SETTINGS */}
      {tab === 'notifications' && (
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
          <h2 className="mb-2 font-display text-lg font-bold">Notification Preferences</h2>
          {[
            { key: 'emergencyAlerts', label: 'Emergency SOS Alerts', desc: 'Dispatch status and escalation updates' },
            { key: 'safetyTimerReminders', label: 'Safety Timer Reminders', desc: 'Upcoming and missed check-in alerts' },
            { key: 'locationSharingAlerts', label: 'Location Sharing Notifications', desc: 'Start and stop sharing confirmations' },
            { key: 'accountSecurityAlerts', label: 'Account Security Alerts', desc: 'New logins and password changes' },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
            >
              <div>
                <p className="text-sm font-bold">{item.label}</p>
                <p className="text-xs text-slate-500">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={notif[item.key] !== false}
                onChange={(e) =>
                  handleSettingSave({ notificationSettings: { [item.key]: e.target.checked } })
                }
                className="h-5 w-5 accent-emerald-600"
              />
            </div>
          ))}
        </div>
      )}

      {/* TAB F: APPEARANCE SETTINGS */}
      {tab === 'appearance' && (
        <div className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-navy-900">
          <div>
            <h2 className="font-display text-lg font-bold">Theme Mode</h2>
            <div className="mt-3 flex flex-wrap gap-3">
              {[
                { id: 'light', label: 'Light Mode' },
                { id: 'dark', label: 'Dark Mode' },
                { id: 'system', label: 'System Default' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => handleSettingSave({ appearanceSettings: { theme: m.id } }, `Theme set to ${m.label}`)}
                  className={`rounded-xl px-5 py-2.5 text-xs font-bold transition ${
                    (appear.theme || 'light') === m.id
                      ? 'bg-emerald-600 text-white shadow'
                      : 'border border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="font-display text-lg font-bold">Language Selection</h2>
            <div className="mt-3 flex flex-wrap gap-3">
              {[
                { id: 'en', label: 'English' },
                { id: 'hi', label: 'हिन्दी (Hindi)' },
              ].map((lang) => (
                <button
                  key={lang.id}
                  onClick={() =>
                    handleSettingSave({ appearanceSettings: { language: lang.id } }, `Language set to ${lang.label}`)
                  }
                  className={`rounded-xl px-5 py-2.5 text-xs font-bold transition ${
                    (appear.language || 'en') === lang.id
                      ? 'bg-navy-900 text-white dark:bg-teal-600'
                      : 'border border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
