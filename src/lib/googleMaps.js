const SCRIPT_ID = 'caretraker-google-maps';

let loadPromise = null;
let mapsAuthFailed = false;
const authFailureListeners = new Set();

function notifyMapsAuthFailure() {
  mapsAuthFailed = true;
  authFailureListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore listener errors.
    }
  });
}

export function didGoogleMapsAuthFail() {
  return mapsAuthFailed;
}

export function onGoogleMapsAuthFailure(listener) {
  authFailureListeners.add(listener);
  if (mapsAuthFailed) listener();
  return () => authFailureListeners.delete(listener);
}

/** Geographic center of Texas — default map viewport before an address is chosen. */
export const TEXAS_CENTER = { lat: 31.9686, lng: -99.9018 };
export const TEXAS_ZOOM = 6;

/** Bias predictions toward Texas without restricting other countries. */
export const TEXAS_BOUNDS = {
  north: 36.5007,
  south: 25.8371,
  east: -93.5083,
  west: -106.6456,
};

/** Circle bias around Texas. Places API (New) expects { center, radius }. */
export const TEXAS_LOCATION_BIAS = {
  center: TEXAS_CENTER,
  radius: 500000,
};

export function getGoogleMapsApiKey() {
  return String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
}

export function hasGoogleMapsApiKey() {
  return Boolean(getGoogleMapsApiKey());
}

async function waitForMapsApi(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (window.google?.maps?.Map || window.google?.maps?.importLibrary) {
      return window.google.maps;
    }
    await new Promise((resolve) => {
      window.setTimeout(resolve, 40);
    });
  }
  throw new Error('Google Maps timed out');
}

async function ensureMapsLibraries(maps, { places = false } = {}) {
  if (typeof maps.importLibrary === 'function') {
    const jobs = [maps.importLibrary('maps')];
    if (places) jobs.push(maps.importLibrary('places'));
    await Promise.all(jobs);
  }
  if (!window.google?.maps?.Map) {
    throw new Error('Google Maps failed to initialize');
  }
  if (places && !window.google?.maps?.places && typeof maps.importLibrary !== 'function') {
    throw new Error('Google Places failed to initialize');
  }
  return window.google.maps;
}

/**
 * Load the Google Maps JS API once. Places is imported only when address search needs it.
 * Resolves with `window.google.maps`.
 */
export function loadGoogleMaps({ places = false } = {}) {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps is only available in the browser'));
  }
  if (!window.gm_authFailure) {
    window.gm_authFailure = notifyMapsAuthFailure;
  }
  if (window.google?.maps?.Map) {
    return ensureMapsLibraries(window.google.maps, { places });
  }
  if (loadPromise) {
    return loadPromise.then((maps) => ensureMapsLibraries(maps, { places }));
  }

  const key = getGoogleMapsApiKey();
  if (!key) {
    return Promise.reject(new Error('Missing VITE_GOOGLE_MAPS_API_KEY'));
  }

  loadPromise = new Promise((resolve, reject) => {
    const finish = () => {
      waitForMapsApi()
        .then((maps) => ensureMapsLibraries(maps, { places: false }))
        .then(resolve)
        .catch((error) => {
          loadPromise = null;
          reject(error);
        });
    };

    const existing = document.getElementById(SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', finish);
      existing.addEventListener('error', () => {
        loadPromise = null;
        reject(new Error('Failed to load Google Maps'));
      });
      if (window.google?.maps) finish();
      return;
    }

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`;
    script.onload = finish;
    script.onerror = () => {
      loadPromise = null;
      reject(new Error('Failed to load Google Maps'));
    };
    document.head.appendChild(script);
  });

  return loadPromise.then((maps) => ensureMapsLibraries(maps, { places }));
}

function component(components, type, useShort = false) {
  const match = (components || []).find((row) => (row.types || []).includes(type));
  if (!match) return '';
  if (useShort) {
    return match.short_name || match.shortText || match.shortName || '';
  }
  return match.long_name || match.longText || match.longName || '';
}

function readLatLng(location) {
  if (!location) return { lat: null, lng: null };
  const lat = typeof location.lat === 'function' ? location.lat() : Number(location.lat);
  const lng = typeof location.lng === 'function' ? location.lng() : Number(location.lng);
  return {
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
  };
}

/** Normalize a Places result (legacy PlaceResult or Places API New Place) into form fields. */
export function parseGooglePlace(place) {
  const components = place?.address_components || place?.addressComponents || [];
  const streetNumber = component(components, 'street_number');
  const route = component(components, 'route');
  const premise = component(components, 'premise');
  const subpremise = component(components, 'subpremise');
  const displayName = typeof place?.displayName === 'string'
    ? place.displayName
    : (place?.displayName?.text || '');
  const streetAddress = [streetNumber, route].filter(Boolean).join(' ')
    || premise
    || place?.name
    || displayName
    || place?.formatted_address
    || place?.formattedAddress
    || '';
  const city = component(components, 'locality')
    || component(components, 'postal_town')
    || component(components, 'sublocality_level_1')
    || component(components, 'sublocality')
    || component(components, 'neighborhood')
    || component(components, 'administrative_area_level_3')
    || component(components, 'administrative_area_level_2');
  const state = component(components, 'administrative_area_level_1', true)
    || component(components, 'administrative_area_level_1');
  const postal = component(components, 'postal_code');
  const postalSuffix = component(components, 'postal_code_suffix');
  const zipCode = postal && postalSuffix && /^\d{5}$/.test(postal)
    ? `${postal}-${postalSuffix}`
    : postal;
  const country = component(components, 'country');
  const countryCode = component(components, 'country', true);
  const { lat, lng } = readLatLng(place?.geometry?.location || place?.location);

  return {
    streetAddress,
    aptSuite: subpremise,
    city,
    state,
    zipCode,
    country,
    countryCode,
    lat,
    lng,
    formattedAddress: place?.formatted_address || place?.formattedAddress || streetAddress,
  };
}

function predictionLabel(prediction) {
  if (!prediction) return '';
  if (typeof prediction.text === 'string') return prediction.text;
  if (prediction.text?.text) return prediction.text.text;
  return prediction.description
    || prediction.structured_formatting?.main_text
    || prediction.mainText?.text
    || '';
}

function predictionSecondary(prediction) {
  if (prediction?.structured_formatting?.secondary_text) {
    return prediction.structured_formatting.secondary_text;
  }
  if (prediction?.secondaryText?.text) return prediction.secondaryText.text;
  const full = predictionLabel(prediction);
  const main = prediction?.structured_formatting?.main_text || prediction?.mainText?.text || '';
  if (main && full.startsWith(main)) return full.slice(main.length).replace(/^,\s*/, '');
  return '';
}

/**
 * Worldwide address predictions, biased toward Texas.
 * `country` is optional; leave empty for all countries.
 */
function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = window.setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => window.clearTimeout(timer));
}

const PREDICTION_CACHE_MS = 60 * 1000;
const predictionCache = new Map();

function predictionCacheKey(query, country, sessionToken) {
  return `${String(country || '').toLowerCase()}|${query}|${sessionToken ? 'session' : 'nosession'}`;
}

export function createPlacesSessionToken(maps = window.google?.maps) {
  if (maps?.places?.AutocompleteSessionToken) {
    return new maps.places.AutocompleteSessionToken();
  }
  return null;
}

function isPlacesAuthError(error) {
  return /REQUEST_DENIED|OVER_QUERY_LIMIT|INVALID_REQUEST|PERMISSION_DENIED/i.test(String(error?.message || error || ''));
}

export async function fetchAddressPredictions(input, { country, sessionToken } = {}) {
  const query = String(input || '').trim();
  if (query.length < 2) return [];
  const cacheKey = predictionCacheKey(query, country, sessionToken);
  const cached = predictionCache.get(cacheKey);
  if (cached && Date.now() - cached.at < PREDICTION_CACHE_MS) {
    return cached.rows;
  }

  const maps = await loadGoogleMaps({ places: true });

  const fromLegacy = async () => {
    const service = new maps.places.AutocompleteService();
    const request = {
      input: query,
      types: ['geocode'],
      bounds: new maps.LatLngBounds(
        { lat: TEXAS_BOUNDS.south, lng: TEXAS_BOUNDS.west },
        { lat: TEXAS_BOUNDS.north, lng: TEXAS_BOUNDS.east },
      ),
    };
    if (country) request.componentRestrictions = { country };
    if (sessionToken) request.sessionToken = sessionToken;

    const predictions = await withTimeout(new Promise((resolve, reject) => {
      service.getPlacePredictions(request, (rows, status) => {
        const ok = status === maps.places.PlacesServiceStatus.OK
          || status === maps.places.PlacesServiceStatus.ZERO_RESULTS;
        if (!ok) {
          reject(new Error(status || 'Address lookup failed'));
          return;
        }
        resolve(rows || []);
      });
    }), 5000, 'Address lookup timed out');

    return predictions.map((prediction) => ({
      id: prediction.place_id,
      label: prediction.structured_formatting?.main_text || prediction.description,
      secondary: prediction.structured_formatting?.secondary_text || '',
      description: prediction.description,
      prediction,
    }));
  };

  let rows;
  try {
    rows = await fromLegacy();
  } catch (legacyError) {
    if (isPlacesAuthError(legacyError) || !maps.places?.AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
      throw legacyError;
    }
    const request = {
      input: query,
      locationBias: TEXAS_LOCATION_BIAS,
    };
    if (country) request.includedRegionCodes = [String(country).toLowerCase()];
    if (sessionToken) request.sessionToken = sessionToken;
    const { suggestions } = await withTimeout(
      maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request),
      5000,
      'Address lookup timed out',
    );
    rows = (suggestions || [])
      .map((row) => row.placePrediction)
      .filter(Boolean)
      .map((prediction) => ({
        id: prediction.placeId || prediction.place_id || predictionLabel(prediction),
        label: prediction.mainText?.text || predictionLabel(prediction),
        secondary: predictionSecondary(prediction),
        description: predictionLabel(prediction),
        prediction,
      }));
  }

  predictionCache.set(cacheKey, { at: Date.now(), rows });
  return rows;
}

async function detailsFromPlacesService(maps, placeId, sessionToken) {
  const host = document.createElement('div');
  const service = new maps.places.PlacesService(host);
  const request = {
    placeId,
    fields: ['address_components', 'formatted_address', 'geometry', 'name'],
  };
  if (sessionToken) request.sessionToken = sessionToken;
  return new Promise((resolve, reject) => {
    service.getDetails(
      request,
      (place, status) => {
        if (status !== maps.places.PlacesServiceStatus.OK || !place) {
          reject(new Error(status || 'Place details failed'));
          return;
        }
        resolve(place);
      },
    );
  });
}

/** Resolve a selected prediction into street / city / state / zip / coords. */
export async function fetchAddressDetails(item, { sessionToken } = {}) {
  const maps = await loadGoogleMaps({ places: true });
  const prediction = item?.prediction;
  const detailsCacheKey = `details|${item?.id || prediction?.place_id || prediction?.placeId || ''}`;
  const cached = detailsCacheKey !== 'details|' ? predictionCache.get(detailsCacheKey) : null;
  if (cached && Date.now() - cached.at < PREDICTION_CACHE_MS) {
    return cached.rows;
  }

  const remember = (place) => {
    if (detailsCacheKey !== 'details|') {
      predictionCache.set(detailsCacheKey, { at: Date.now(), rows: place });
    }
    return place;
  };

  if (prediction?.toPlace) {
    const place = prediction.toPlace();
    await place.fetchFields({
      fields: ['addressComponents', 'formattedAddress', 'location', 'displayName'],
    });
    return remember(parseGooglePlace(place));
  }

  const placeId = item?.id || prediction?.place_id || prediction?.placeId;
  if (!placeId) {
    return parseGooglePlace({ formatted_address: item?.description || item?.label || '' });
  }

  try {
    const place = await detailsFromPlacesService(maps, placeId, sessionToken);
    return remember(parseGooglePlace(place));
  } catch (legacyError) {
    if (isPlacesAuthError(legacyError)) throw legacyError;
    if (prediction?.toPlace) {
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ['addressComponents', 'formattedAddress', 'location', 'displayName'],
      });
      return remember(parseGooglePlace(place));
    }
    if (maps.places?.Place) {
      const place = new maps.places.Place({ id: placeId });
      await place.fetchFields({
        fields: ['addressComponents', 'formattedAddress', 'location', 'displayName'],
      });
      return remember(parseGooglePlace(place));
    }
    throw legacyError;
  }
}
