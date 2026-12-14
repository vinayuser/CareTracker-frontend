import { useEffect, useId, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { hasGoogleMapsApiKey, loadGoogleMaps, parseGooglePlace } from '../../lib/googleMaps';

/**
 * Google Places autocomplete input.
 * Falls back to a normal text field when the API key is missing.
 */
export default function AddressAutocomplete({
  value = '',
  onChange,
  onPlaceSelect,
  placeholder = 'Start typing an address…',
  className = '',
  disabled = false,
  readOnly = false,
  id,
  name,
  country = 'us',
  showIcon = false,
  hint = true,
}) {
  const inputRef = useRef(null);
  const autocompleteRef = useRef(null);
  const listenerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onPlaceSelectRef = useRef(onPlaceSelect);
  const generatedId = useId();
  const inputId = id || generatedId;
  const [mapsReady, setMapsReady] = useState(false);
  const [mapsError, setMapsError] = useState('');
  const keyConfigured = hasGoogleMapsApiKey();

  useEffect(() => {
    onChangeRef.current = onChange;
    onPlaceSelectRef.current = onPlaceSelect;
  }, [onChange, onPlaceSelect]);

  useEffect(() => {
    if (!keyConfigured || disabled || readOnly) return undefined;
    let cancelled = false;

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !inputRef.current || autocompleteRef.current) return;

        const autocomplete = new maps.places.Autocomplete(inputRef.current, {
          fields: ['address_components', 'formatted_address', 'geometry', 'name'],
          types: ['address'],
          componentRestrictions: country ? { country } : undefined,
        });
        autocompleteRef.current = autocomplete;
        listenerRef.current = autocomplete.addListener('place_changed', () => {
          const place = autocomplete.getPlace();
          if (!place) return;
          const parsed = parseGooglePlace(place);
          if (parsed.streetAddress || parsed.formattedAddress) {
            onChangeRef.current?.(parsed.streetAddress || parsed.formattedAddress);
          }
          onPlaceSelectRef.current?.(parsed, place);
        });
        setMapsReady(true);
        setMapsError('');
      })
      .catch((error) => {
        if (!cancelled) {
          setMapsError(error?.message || 'Google Maps unavailable');
          setMapsReady(false);
        }
      });

    return () => {
      cancelled = true;
      if (listenerRef.current && window.google?.maps?.event) {
        window.google.maps.event.removeListener(listenerRef.current);
      }
      listenerRef.current = null;
      autocompleteRef.current = null;
    };
  }, [keyConfigured, disabled, readOnly, country]);

  const input = (
    <input
      ref={inputRef}
      id={inputId}
      name={name}
      type="text"
      value={value}
      disabled={disabled}
      readOnly={readOnly}
      placeholder={placeholder}
      autoComplete="off"
      onChange={(e) => onChange?.(e.target.value)}
      className={showIcon ? `${className} pl-9` : className}
    />
  );

  return (
    <div className="space-y-1">
      {showIcon ? (
        <div className="relative">
          <MapPin size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          {input}
        </div>
      ) : (
        input
      )}
      {hint && keyConfigured && mapsReady ? (
        <p className="text-[11px] text-slate-400">Google address suggestions enabled</p>
      ) : null}
      {hint && keyConfigured && mapsError ? (
        <p className="text-[11px] text-amber-600">{mapsError}. Typing still works.</p>
      ) : null}
      {hint && !keyConfigured ? (
        <p className="text-[11px] text-amber-600">
          Add <code className="rounded bg-amber-50 px-1">VITE_GOOGLE_MAPS_API_KEY</code> to enable address lookup.
        </p>
      ) : null}
    </div>
  );
}
