import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

const CATEGORY_COLORS = {
  police: '#1d4ed8',
  hospital: '#dc2626',
  medical: '#059669',
  safe_public: '#0d9488',
};

export default function InteractiveMap({
  center,
  accuracy = null,
  places = [],
  trail = [],
  height = '380px',
  label = 'Your Position',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = center?.lat != null ? [center.lat, center.lng] : [28.6139, 77.209];
    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: center?.lat != null ? 15 : 5,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (center?.lat != null && center?.lng != null) {
      map.setView([center.lat, center.lng], Math.max(map.getZoom(), 14), { animate: true });

      if (accuracy && accuracy > 0) {
        L.circle([center.lat, center.lng], {
          radius: Math.min(accuracy, 1500),
          color: '#059669',
          fillColor: '#10b981',
          fillOpacity: 0.15,
          weight: 1.5,
        }).addTo(group);
      }

      const userIcon = L.divIcon({
        className: 'guardian-user-marker',
        html: `<div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;width:22px;height:22px;border-radius:9999px;background:rgba(220,38,38,0.3);animation:ping 1.5s infinite;"></span>
          <span style="width:14px;height:14px;border-radius:9999px;background:#dc2626;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></span>
        </div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      L.marker([center.lat, center.lng], { icon: userIcon })
        .bindPopup(
          `<strong>${label}</strong><br/>Lat: ${center.lat.toFixed(5)}, Lng: ${center.lng.toFixed(5)}`
        )
        .addTo(group);
    }

    if (Array.isArray(trail) && trail.length > 1) {
      const coords = trail
        .filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number')
        .map((p) => [p.lat, p.lng]);
      if (coords.length > 1) {
        L.polyline(coords, { color: '#0d9488', weight: 3.5, dashArray: '6 6' }).addTo(group);
      }
    }

    for (const place of places) {
      if (typeof place.lat !== 'number' || typeof place.lng !== 'number') continue;
      const color = CATEGORY_COLORS[place.category] || '#0f172a';
      const markerIcon = L.divIcon({
        className: 'guardian-place-marker',
        html: `<div style="width:14px;height:14px;border-radius:9999px;background:${color};border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,0.35);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      L.marker([place.lat, place.lng], { icon: markerIcon })
        .bindPopup(
          `<div style="min-width:160px">
            <strong>${place.name}</strong><br/>
            <span style="color:#475569;font-size:12px">${place.categoryLabel} • ${(
            place.distanceMeters / 1000
          ).toFixed(2)} km</span><br/>
            <span style="font-size:11px">${place.address || ''}</span>
          </div>`
        )
        .addTo(group);
    }
  }, [center, accuracy, places, trail, label]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-navy-900"
    />
  );
}
