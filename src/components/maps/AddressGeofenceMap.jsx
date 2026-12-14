import { useEffect, useRef, useState } from 'react';
import { hasGoogleMapsApiKey, loadGoogleMaps } from '../../lib/googleMaps';

const DEFAULT_CENTER = { lat: 30.2672, lng: -97.7431 }; // Austin, TX

/**
 * Map with a draggable home pin and geofence circle.
 */
export default function AddressGeofenceMap({
  lat = null,
  lng = null,
  radiusMeters = 500,
  onLocationChange,
  className = '',
  height = 260,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const onLocationChangeRef = useRef(onLocationChange);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const keyConfigured = hasGoogleMapsApiKey();
  const hasCoords = Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  useEffect(() => {
    if (!keyConfigured) return undefined;
    let cancelled = false;

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !mapElRef.current || mapRef.current) return;
        const center = hasCoords
          ? { lat: Number(lat), lng: Number(lng) }
          : DEFAULT_CENTER;

        const map = new maps.Map(mapElRef.current, {
          center,
          zoom: hasCoords ? 16 : 11,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
        });
        mapRef.current = map;

        const marker = new maps.Marker({
          map,
          position: center,
          draggable: true,
          title: 'Client home',
        });
        markerRef.current = marker;
        marker.addListener('dragend', () => {
          const pos = marker.getPosition();
          if (!pos) return;
          onLocationChangeRef.current?.({
            lat: pos.lat(),
            lng: pos.lng(),
          });
        });

        circleRef.current = new maps.Circle({
          map,
          center,
          radius: Math.max(50, Number(radiusMeters) || 500),
          fillColor: '#2563eb',
          fillOpacity: 0.12,
          strokeColor: '#2563eb',
          strokeOpacity: 0.7,
          strokeWeight: 2,
        });

        setReady(true);
        setError('');
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Map unavailable');
      });

    return () => {
      cancelled = true;
      markerRef.current?.setMap?.(null);
      circleRef.current?.setMap?.(null);
      markerRef.current = null;
      circleRef.current = null;
      mapRef.current = null;
    };
    // Initialize once; lat/lng/radius updates handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyConfigured]);

  useEffect(() => {
    if (!ready || !hasCoords || !window.google?.maps) return;
    const position = { lat: Number(lat), lng: Number(lng) };
    markerRef.current?.setPosition(position);
    circleRef.current?.setCenter(position);
    mapRef.current?.panTo(position);
    if ((mapRef.current?.getZoom?.() || 0) < 15) {
      mapRef.current.setZoom(16);
    }
  }, [ready, hasCoords, lat, lng]);

  useEffect(() => {
    if (!ready || !circleRef.current) return;
    circleRef.current.setRadius(Math.max(50, Number(radiusMeters) || 500));
  }, [ready, radiusMeters]);

  if (!keyConfigured) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-dashed border-amber-200 bg-amber-50 px-4 text-center text-xs text-amber-800 ${className}`}
        style={{ minHeight: height }}
      >
        Set VITE_GOOGLE_MAPS_API_KEY to show the geofence map.
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-dashed border-rose-200 bg-rose-50 px-4 text-center text-xs text-rose-700 ${className}`}
        style={{ minHeight: height }}
      >
        {error}
      </div>
    );
  }

  return (
    <div className={`overflow-hidden rounded-xl border border-slate-200 ${className}`}>
      <div ref={mapElRef} style={{ width: '100%', height }} />
      <p className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
        {hasCoords
          ? 'Drag the pin to fine-tune the client home location. Circle = geofence radius.'
          : 'Pick an address above to place the pin, or drag the marker after lookup.'}
      </p>
    </div>
  );
}
