import React, { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  MapPin,
  Radio,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import InteractiveMap from '../components/InteractiveMap';
import { Medical3D, Pin3D } from '../components/Icon3D';

export default function LocationPage() {
  const { user, refreshMe } = useAuth();
  const [coords, setCoords] = useState(user?.lastKnownLocation?.lat ? user.lastKnownLocation : null);
  const [permissionState, setPermissionState] = useState('checking');
  const [history, setHistory] = useState([]);
  const [places, setPlaces] = useState([]);
  const [placesProvider, setPlacesProvider] = useState('');
  const [placesError, setPlacesError] = useState('');
  const [category, setCategory] = useState('all');
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/location/history');
      setHistory(data.history || []);
    } catch {
      // Ignore
    }
  }, []);

  const fetchNearby = useCallback(async (lat, lng, cat = 'all') => {
    setLoadingPlaces(true);
    setPlacesError('');
    try {
      const { data } = await api.get(`/location/nearby?lat=${lat}&lng=${lng}&category=${cat}&radius=4500`);
      setPlaces(data.places || []);
      setPlacesProvider(data.provider || '');
      if (data.error) setPlacesError(data.error);
    } catch (err) {
      setPlacesError(extractErrorMessage(err));
    } finally {
      setLoadingPlaces(false);
    }
  }, []);

  const detectLocation = useCallback(() => {
    setError('');
    if (!navigator.geolocation) {
      setPermissionState('unavailable');
      setError('Browser Geolocation API is not supported on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setPermissionState('granted');
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          updatedAt: new Date().toISOString(),
        };
        setCoords(next);
        try {
          await api.post('/location/update', {
            lat: next.lat,
            lng: next.lng,
            accuracy: next.accuracy,
            source: 'gps',
          });
          loadHistory();
        } catch (err) {
          setError(extractErrorMessage(err));
        }
        fetchNearby(next.lat, next.lng, category);
      },
      (geoErr) => {
        setPermissionState(geoErr.code === 1 ? 'denied' : 'unavailable');
        setError(`Geolocation unavailable: ${geoErr.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [category, fetchNearby, loadHistory]);

  useEffect(() => {
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((res) => setPermissionState(res.state))
        .catch(() => setPermissionState('prompt'));
    } else {
      setPermissionState('prompt');
    }
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (coords?.lat != null) {
      fetchNearby(coords.lat, coords.lng, category);
    }
  }, [category]);

  const handleStartShare = async () => {
    setError('');
    try {
      await api.post('/location/share/start');
      await refreshMe();
      setFeedback('Live location sharing started for your configured duration.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleStopShare = async () => {
    setError('');
    try {
      await api.post('/location/share/stop');
      await refreshMe();
      setFeedback('Location sharing has been stopped.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const mapsLink = coords?.lat
    ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}`
    : '';

  const copyLink = async () => {
    if (!mapsLink) return;
    await navigator.clipboard.writeText(mapsLink);
    setFeedback('Google Maps link copied to clipboard.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Pin3D />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-navy-900 dark:text-white">
              Live GPS & Nearby Safe Places
            </h1>
            <p className="text-xs text-slate-500">
              Permission Status:{' '}
              <strong className="uppercase text-teal-600">{permissionState}</strong> • Protected access
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={detectLocation}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-teal-700"
          >
            <Crosshair className="h-4 w-4" /> Detect Current GPS
          </button>

          {user?.locationSharing?.active ? (
            <button
              onClick={handleStopShare}
              className="inline-flex items-center gap-2 rounded-xl bg-emergency-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emergency-700"
            >
              <Square className="h-3.5 w-3.5" /> Stop Sharing
            </button>
          ) : (
            <button
              onClick={handleStartShare}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Radio className="h-4 w-4" /> Start Location Sharing
            </button>
          )}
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

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <InteractiveMap
            center={coords}
            accuracy={coords?.accuracy}
            places={places}
            trail={history}
            height="420px"
            label={user?.fullName || 'Your Location'}
          />

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-navy-900">
              <p className="text-[11px] font-semibold text-slate-500">Latitude</p>
              <p className="mt-1 font-mono text-sm font-bold">
                {coords?.lat != null ? coords.lat.toFixed(6) : '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-navy-900">
              <p className="text-[11px] font-semibold text-slate-500">Longitude</p>
              <p className="mt-1 font-mono text-sm font-bold">
                {coords?.lng != null ? coords.lng.toFixed(6) : '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-navy-900">
              <p className="text-[11px] font-semibold text-slate-500">Accuracy</p>
              <p className="mt-1 font-mono text-sm font-bold">
                {coords?.accuracy ? `±${coords.accuracy} m` : '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-navy-900">
              <p className="text-[11px] font-semibold text-slate-500">Last Update</p>
              <p className="mt-1 text-xs font-bold">
                {coords?.updatedAt ? new Date(coords.updatedAt).toLocaleTimeString() : '—'}
              </p>
            </div>
          </div>

          {mapsLink && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-navy-900">
              <div className="truncate text-xs text-slate-600 dark:text-slate-300">
                <strong className="text-navy-900 dark:text-white">Shareable Maps Link:</strong> {mapsLink}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={copyLink}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-700"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Link
                </button>
                <a
                  href={mapsLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Open <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Nearby Safe Locations Panel */}
        <div className="flex flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-navy-900 lg:col-span-4">
          <div className="flex items-center gap-3">
            <Medical3D />
            <div>
              <h2 className="font-display text-base font-bold">Nearby Safe Locations</h2>
              <p className="text-[11px] text-slate-500">
                {placesProvider || 'Real map data only — zero invented places'}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'police', label: 'Police' },
              { id: 'hospital', label: 'Hospitals' },
              { id: 'medical', label: 'Medical' },
              { id: 'safe_public', label: 'Safe Public' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCategory(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  category === tab.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-navy-800 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {placesError && (
            <p className="mt-3 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800">{placesError}</p>
          )}

          <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto pr-1" style={{ maxHeight: '360px' }}>
            {!coords?.lat ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                <Compass className="mx-auto mb-2 h-6 w-6 text-teal-600" />
                Click <strong>Detect Current GPS</strong> to query real nearby police stations, hospitals, and safe public places.
              </div>
            ) : loadingPlaces ? (
              <p className="text-xs text-slate-500">Querying live nearby safe locations...</p>
            ) : places.length === 0 ? (
              <p className="text-xs text-slate-500">No nearby places returned in this radius for selected filter.</p>
            ) : (
              places.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-200 p-3 text-xs transition hover:border-teal-400 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-navy-900 dark:text-white">{p.name}</p>
                    <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                      {(p.distanceMeters / 1000).toFixed(2)} km
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-semibold text-emerald-600">{p.categoryLabel}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{p.address}</p>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-bold text-navy-900 hover:underline dark:text-emerald-400"
                  >
                    <MapPin className="h-3 w-3" /> Directions
                  </a>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
