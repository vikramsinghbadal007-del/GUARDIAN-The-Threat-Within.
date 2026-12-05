import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';
import { getTranslator } from '../i18n/translations';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(null);
  const [capabilities, setCapabilities] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [loading, setLoading] = useState(true);

  const applyTheme = useCallback((themePref) => {
    const root = document.documentElement;
    if (themePref === 'dark') {
      root.classList.add('dark');
    } else if (themePref === 'light') {
      root.classList.remove('dark');
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.toggle('dark', prefersDark);
    }
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setSettings(data.settings);
      setCapabilities(data.capabilities);
      setUnreadNotifications(data.unreadNotifications || 0);
      setCurrentSessionId(data.currentSessionId || null);
      applyTheme(data.settings?.appearanceSettings?.theme || 'light');
      return data;
    } catch {
      setUser(null);
      setSettings(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    if (settings?.appearanceSettings?.theme) {
      applyTheme(settings.appearanceSettings.theme);
    }
  }, [settings?.appearanceSettings?.theme, applyTheme]);

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    setUser(data.user);
    setSettings(data.settings);
    setCapabilities(data.capabilities);
    applyTheme(data.settings?.appearanceSettings?.theme || 'light');
    await refreshMe();
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    await refreshMe();
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
      setSettings(null);
      setUnreadNotifications(0);
      applyTheme('light');
    }
  };

  const logoutAll = async () => {
    await api.post('/auth/logout-all');
    setUser(null);
    setSettings(null);
    setUnreadNotifications(0);
    applyTheme('light');
  };

  const updateSettings = async (partialSettings) => {
    const { data } = await api.put('/profile/settings', partialSettings);
    setSettings(data.settings);
    if (data.settings?.appearanceSettings?.theme) {
      applyTheme(data.settings.appearanceSettings.theme);
    }
    return data.settings;
  };

  const language = settings?.appearanceSettings?.language || 'en';
  const t = getTranslator(language);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        settings,
        setSettings,
        capabilities,
        unreadNotifications,
        setUnreadNotifications,
        currentSessionId,
        loading,
        login,
        register,
        logout,
        logoutAll,
        refreshMe,
        updateSettings,
        language,
        t,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
