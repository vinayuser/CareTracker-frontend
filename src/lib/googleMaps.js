const SCRIPT_ID = 'caretraker-google-maps';

let loadPromise = null;

export function getGoogleMapsApiKey() {
  return String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
}

export function hasGoogleMapsApiKey() {
  return Boolean(getGoogleMapsApiKey());
}

/**
 * Load the Google Maps JS API (Places) once. Resolves with `window.google.maps`.
 */
export function loadGoogleMaps() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps is only available in the browser'));
  }
  if (window.google?.maps?.places) {
    return Promise.resolve(window.google.maps);
  }
  if (loadPromise) return loadPromise;

  const key = getGoogleMapsApiKey();
  if (!key) {
    return Promise.reject(new Error('Missing VITE_GOOGLE_MAPS_API_KEY'));
  }

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google.maps));
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Maps')));
      if (window.google?.maps?.places) resolve(window.google.maps);
      return;
    }

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=places`;
    script.onload = () => {
      if (!window.google?.maps) {
        reject(new Error('Google Maps failed to initialize'));
        return;
      }
      resolve(window.google.maps);
    };
    script.onerror = () => {
      loadPromise = null;
      reject(new Error('Failed to load Google Maps'));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}

function component(components, type, useShort = false) {
  const match = (components || []).find((row) => (row.types || []).includes(type));
  if (!match) return '';
  return useShort ? (match.short_name || '') : (match.long_name || '');
}

/** Normalize a Places result into form-friendly address fields + coords. */
export function parseGooglePlace(place) {
  const components = place?.address_components || [];
  const streetNumber = component(components, 'street_number');
  const route = component(components, 'route');
  const streetAddress = [streetNumber, route].filter(Boolean).join(' ')
    || place?.name
    || place?.formatted_address
    || '';
  const city = component(components, 'locality')
    || component(components, 'sublocality')
    || component(components, 'postal_town')
    || component(components, 'administrative_area_level_2');
  const state = component(components, 'administrative_area_level_1', true);
  const zipCode = component(components, 'postal_code');
  const country = component(components, 'country');
  const lat = place?.geometry?.location?.lat?.() ?? null;
  const lng = place?.geometry?.location?.lng?.() ?? null;

  return {
    streetAddress,
    city,
    state,
    zipCode,
    country,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    formattedAddress: place?.formatted_address || streetAddress,
  };
}
