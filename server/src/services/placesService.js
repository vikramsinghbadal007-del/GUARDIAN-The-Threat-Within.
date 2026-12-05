function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const CATEGORY_CONFIG = {
  police: {
    googleType: 'police',
    osmTags: ['["amenity"="police"]'],
    label: 'Police Station',
  },
  hospital: {
    googleType: 'hospital',
    osmTags: ['["amenity"="hospital"]'],
    label: 'Hospital',
  },
  medical: {
    googleType: 'pharmacy',
    osmTags: ['["amenity"="clinic"]', '["amenity"="doctors"]', '["amenity"="pharmacy"]'],
    label: 'Medical Centre',
  },
  safe_public: {
    googleType: 'local_government_office',
    osmTags: [
      '["amenity"="fire_station"]',
      '["amenity"="community_centre"]',
      '["amenity"="townhall"]',
    ],
    label: 'Safe Public Place',
  },
};

export async function findNearbySafePlaces({ lat, lng, category = 'all', radius = 4000 }) {
  const clampedRadius = Math.min(Math.max(Number(radius) || 4000, 500), 15000);
  const googleKey = process.env.GOOGLE_MAPS_API_KEY;

  if (googleKey) {
    return fetchGoogleNearbyPlaces({ lat, lng, category, radius: clampedRadius, apiKey: googleKey });
  }
  return fetchOverpassNearbyPlaces({ lat, lng, category, radius: clampedRadius });
}

async function fetchGoogleNearbyPlaces({ lat, lng, category, radius, apiKey }) {
  const categories =
    category === 'all' ? Object.keys(CATEGORY_CONFIG) : [category].filter((c) => CATEGORY_CONFIG[c]);
  const allPlaces = [];

  for (const cat of categories) {
    const cfg = CATEGORY_CONFIG[cat];
    const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=${radius}&type=${cfg.googleType}&key=${apiKey}`;
    const res = await fetch(url);
    if (!res.ok) continue;
    const data = await res.json();
    if (Array.isArray(data.results)) {
      for (const item of data.results.slice(0, 8)) {
        const pLat = item.geometry?.location?.lat;
        const pLng = item.geometry?.location?.lng;
        if (typeof pLat !== 'number' || typeof pLng !== 'number') continue;
        allPlaces.push({
          id: item.place_id,
          name: item.name,
          category: cat,
          categoryLabel: cfg.label,
          address: item.vicinity || 'Address available on map',
          lat: pLat,
          lng: pLng,
          distanceMeters: haversineMeters(lat, lng, pLat, pLng),
          openNow: item.opening_hours?.open_now ?? null,
          source: 'Google Places API',
        });
      }
    }
  }

  allPlaces.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return {
    provider: 'Google Places API',
    places: allPlaces,
    error: null,
  };
}

async function fetchOverpassNearbyPlaces({ lat, lng, category, radius }) {
  const categories =
    category === 'all' ? Object.keys(CATEGORY_CONFIG) : [category].filter((c) => CATEGORY_CONFIG[c]);

  const queryParts = [];
  for (const cat of categories) {
    for (const tag of CATEGORY_CONFIG[cat].osmTags) {
      queryParts.push(`node${tag}(around:${radius},${lat},${lng});`);
      queryParts.push(`way${tag}(around:${radius},${lat},${lng});`);
    }
  }

  const overpassQuery = `[out:json][timeout:12];(${queryParts.join('')});out center 40;`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        provider: 'OpenStreetMap Overpass API',
        places: [],
        error: `Map data provider returned status ${res.status}. Please retry shortly.`,
      };
    }

    const data = await res.json();
    const seen = new Set();
    const places = [];

    for (const el of data.elements || []) {
      const pLat = el.lat ?? el.center?.lat;
      const pLng = el.lon ?? el.center?.lon;
      if (typeof pLat !== 'number' || typeof pLng !== 'number') continue;

      const amenity = el.tags?.amenity || '';
      let matchedCat = 'safe_public';
      if (amenity === 'police') matchedCat = 'police';
      else if (amenity === 'hospital') matchedCat = 'hospital';
      else if (['clinic', 'doctors', 'pharmacy'].includes(amenity)) matchedCat = 'medical';

      const name =
        el.tags?.name ||
        el.tags?.['name:en'] ||
        `${CATEGORY_CONFIG[matchedCat].label} (OpenStreetMap)`;

      const dedupKey = `${matchedCat}:${name}:${pLat.toFixed(4)}:${pLng.toFixed(4)}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      const addrParts = [
        el.tags?.['addr:housenumber'],
        el.tags?.['addr:street'],
        el.tags?.['addr:suburb'],
        el.tags?.['addr:city'],
      ].filter(Boolean);

      places.push({
        id: `${el.type}-${el.id}`,
        name,
        category: matchedCat,
        categoryLabel: CATEGORY_CONFIG[matchedCat].label,
        address: addrParts.length ? addrParts.join(', ') : el.tags?.phone || 'OpenStreetMap verified POI',
        phone: el.tags?.phone || el.tags?.['contact:phone'] || '',
        lat: pLat,
        lng: pLng,
        distanceMeters: haversineMeters(lat, lng, pLat, pLng),
        openNow: null,
        source: 'OpenStreetMap Overpass API',
      });
    }

    places.sort((a, b) => a.distanceMeters - b.distanceMeters);
    return {
      provider: 'OpenStreetMap Overpass API',
      places: places.slice(0, 30),
      error: null,
    };
  } catch (err) {
    return {
      provider: 'OpenStreetMap Overpass API',
      places: [],
      error: `Unable to reach nearby places provider (${err.message}).`,
    };
  }
}
