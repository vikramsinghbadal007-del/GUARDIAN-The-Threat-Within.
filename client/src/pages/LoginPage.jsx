import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../api/client';
import { Shield3D } from '../components/Icon3D';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ identifier: '', password: '', rememberMe: false });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await login(form);
      if (res.user?.role === 'admin') navigate('/admin');
      else if (res.user?.role === 'responder') navigate('/responder');
      else navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-navy-950">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-card dark:border-slate-800 dark:bg-navy-900"
      >
        <div className="flex flex-col items-center text-center">
          <Link to="/" className="mb-3">
            <Shield3D size="lg" />
          </Link>
          <h1 className="font-display text-2xl font-extrabold text-navy-900 dark:text-white">
            Sign In to GUARDIAN
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Your Safety. Your Control.
          </p>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-emergency-200 bg-emergency-50 px-4 py-3 text-xs font-medium text-emergency-700 dark:border-emergency-900 dark:bg-emergency-950/50 dark:text-emergency-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-900 dark:text-slate-200">
              Email or Mobile Number
            </label>
            <input
              type="text"
              required
              value={form.identifier}
              onChange={(e) => setForm({ ...form, identifier: e.target.value })}
              placeholder="name@example.com or +919876543210"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-navy-800"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-900 dark:text-slate-200">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-navy-800"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={form.rememberMe}
                onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Remember Me
            </label>
            <Link to="/forgot-password" className="font-semibold text-teal-600 hover:underline">
              Forgot Password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            <span>{loading ? 'Authenticating...' : 'Login'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
          New to GUARDIAN?{' '}
          <Link to="/register" className="font-bold text-emerald-600 hover:underline">
            Create an Account
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
