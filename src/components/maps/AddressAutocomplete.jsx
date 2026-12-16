import { memo, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, MapPin, Search } from 'lucide-react';
import {
  createPlacesSessionToken,
  fetchAddressDetails,
  fetchAddressPredictions,
  hasGoogleMapsApiKey,
  loadGoogleMaps,
  onGoogleMapsAuthFailure,
} from '../../lib/googleMaps';

const SEARCH_IDLE_MS = 550;

/**
 * Address search with a dedicated suggestion panel.
 * Worldwide by default; pass `country` (ISO-2) only when results must be restricted.
 * Places requests run only after the user focuses this field and pauses typing.
 */
function AddressAutocomplete({
  value = '',
  onChange,
  onPlaceSelect,
  placeholder = 'Search street, city, or postal code…',
  className = '',
  disabled = false,
  readOnly = false,
  id,
  name,
  country = '',
  showIcon = true,
  hint = true,
}) {
  const inputRef = useRef(null);
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onPlaceSelectRef = useRef(onPlaceSelect);
  const lastFetchedQueryRef = useRef('');
  const acceptedQueryRef = useRef('');
  const sessionTokenRef = useRef(null);
  const generatedId = useId();
  const inputId = id || generatedId;
  const [mapsRequested, setMapsRequested] = useState(false);
  const [mapsReady, setMapsReady] = useState(false);
  const [mapsError, setMapsError] = useState('');
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState(null);
  const keyConfigured = hasGoogleMapsApiKey();
  const canLookup = keyConfigured && !disabled && !readOnly;
  const query = String(value || '').trim();
  const showMenu = open && focused && query.length >= 2;

  useEffect(() => {
    onChangeRef.current = onChange;
    onPlaceSelectRef.current = onPlaceSelect;
  }, [onChange, onPlaceSelect]);

  useEffect(() => {
    if (!canLookup || !mapsRequested) return undefined;
    let cancelled = false;
    loadGoogleMaps({ places: true })
      .then((maps) => {
        if (!cancelled) {
          sessionTokenRef.current = sessionTokenRef.current || createPlacesSessionToken(maps);
          setMapsReady(true);
          setMapsError('');
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setMapsError(error?.message || 'Google Maps unavailable');
          setMapsReady(false);
        }
      });
    const stopAuth = onGoogleMapsAuthFailure(() => {
      if (!cancelled) {
        setMapsError('Address search is unavailable on this site');
        setMapsReady(false);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
      stopAuth();
    };
  }, [canLookup, mapsRequested]);

  const updateMenuPosition = () => {
    const node = wrapRef.current || inputRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    setMenuStyle({
      position: 'fixed',
      top: rect.bottom + 6,
      left: rect.left,
      width: rect.width,
      zIndex: 9999,
    });
  };

  useEffect(() => {
    if (!showMenu) return undefined;
    updateMenuPosition();
    const onWin = () => updateMenuPosition();
    window.addEventListener('resize', onWin);
    window.addEventListener('scroll', onWin, true);
    return () => {
      window.removeEventListener('resize', onWin);
      window.removeEventListener('scroll', onWin, true);
    };
  }, [showMenu, items.length, loading, mapsError]);

  useEffect(() => {
    if (!focused) {
      setLoading(false);
      return undefined;
    }
    if (query.length < 2) {
      setItems([]);
      setOpen(false);
      setLoading(false);
      lastFetchedQueryRef.current = '';
      return undefined;
    }
    if (acceptedQueryRef.current && query === acceptedQueryRef.current) {
      setLoading(false);
      setOpen(false);
      return undefined;
    }
    setOpen(true);
    if (query === lastFetchedQueryRef.current) {
      setLoading(false);
      return undefined;
    }
    if (!canLookup || !mapsReady) {
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      fetchAddressPredictions(query, {
        country: country || undefined,
        sessionToken: sessionTokenRef.current,
      })
        .then((rows) => {
          if (cancelled) return;
          lastFetchedQueryRef.current = query;
          setItems(rows);
          setActiveIndex(rows.length ? 0 : -1);
          setOpen(true);
          setMapsError('');
        })
        .catch((error) => {
          if (cancelled) return;
          setItems([]);
          setOpen(true);
          setMapsError(error?.message || 'Address lookup failed');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, SEARCH_IDLE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [canLookup, mapsReady, query, country, focused]);

  useEffect(() => {
    const onPointerDown = (event) => {
      const target = event.target;
      if (wrapRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setOpen(false);
      setFocused(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const applyPlace = async (item) => {
    if (!item) return;
    setOpen(false);
    setItems([]);
    const fallback = item.description || item.label || '';
    acceptedQueryRef.current = fallback.trim();
    lastFetchedQueryRef.current = fallback.trim();
    onChangeRef.current?.(fallback);
    try {
      const place = await fetchAddressDetails(item, { sessionToken: sessionTokenRef.current });
      sessionTokenRef.current = createPlacesSessionToken();
      const street = place.streetAddress || place.formattedAddress || fallback;
      acceptedQueryRef.current = String(street || '').trim();
      lastFetchedQueryRef.current = String(street || '').trim();
      onChangeRef.current?.(street);
      onPlaceSelectRef.current?.(place, item);
      setMapsError('');
    } catch (error) {
      onPlaceSelectRef.current?.(
        {
          streetAddress: fallback,
          formattedAddress: fallback,
          city: '',
          state: '',
          zipCode: '',
          country: '',
          lat: null,
          lng: null,
        },
        item,
      );
      setMapsError(error?.message || 'Could not load address details');
    }
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      setFocused(false);
      inputRef.current?.blur();
      return;
    }
    if (!showMenu || !items.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      applyPlace(items[activeIndex]);
    }
  };

  const searchClass = className
    || 'w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10';

  const menu = showMenu && menuStyle
    ? createPortal(
      <div
        ref={listRef}
        id={`${inputId}-list`}
        role="listbox"
        style={menuStyle}
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Address suggestions</p>
          {loading ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Loader2 size={12} className="animate-spin" /> Searching
            </span>
          ) : (
            <span className="text-[11px] text-slate-400">{items.length} result{items.length === 1 ? '' : 's'}</span>
          )}
        </div>
        {loading && !items.length ? (
          <p className="px-3 py-3 text-sm text-slate-500">Searching addresses…</p>
        ) : null}
        {!loading && (mapsError || !mapsReady) ? (
          <p className="px-3 py-3 text-sm text-amber-700">
            Suggestions appear in this list. They load on the authorized site. Type the street, then fill city, state, and ZIP below.
          </p>
        ) : null}
        {!loading && mapsReady && !mapsError && !items.length ? (
          <p className="px-3 py-3 text-sm text-slate-500">
            No matching addresses. Keep typing, or enter city, state, and ZIP below.
          </p>
        ) : null}
        {items.length ? (
          <ul className="max-h-64 overflow-auto py-1">
            {items.map((item, index) => (
              <li key={item.id || `${item.description}-${index}`} role="option" aria-selected={index === activeIndex}>
                <button
                  type="button"
                  className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left ${
                    index === activeIndex ? 'bg-primary/10' : 'hover:bg-slate-50'
                  }`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyPlace(item)}
                >
                  <MapPin size={15} className="mt-0.5 shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-800">{item.label || item.description}</span>
                    {item.secondary ? (
                      <span className="block truncate text-[11px] text-slate-500">{item.secondary}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="border-t border-slate-100 px-3 py-1.5 text-[10px] text-slate-400">
          Select a suggestion to fill city, state, and ZIP.
        </p>
      </div>,
      document.body,
    )
    : null;

  return (
    <div ref={wrapRef} className="space-y-1.5">
      <div className="relative">
        {showIcon ? (
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        ) : null}
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="search"
          value={value}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={showMenu}
          aria-autocomplete="list"
          aria-controls={`${inputId}-list`}
          onChange={(e) => {
            acceptedQueryRef.current = '';
            setFocused(true);
            setMapsRequested(true);
            onChange?.(e.target.value);
          }}
          onFocus={() => {
            setFocused(true);
            setMapsRequested(true);
            if (query.length >= 2) {
              updateMenuPosition();
              setOpen(true);
            }
          }}
          onKeyDown={onKeyDown}
          className={showIcon ? `${searchClass} pl-10 pr-10` : searchClass}
        />
        {loading ? (
          <Loader2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400" />
        ) : (
          <MapPin size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
        )}
      </div>
      {menu}
      {hint ? (
        <p className="text-[11px] text-slate-500">
          {mapsError
            ? 'Type the address, then complete city, state, and ZIP below.'
            : 'Search here, then choose a suggestion. City, state, and ZIP fill in automatically.'}
        </p>
      ) : null}
    </div>
  );
}

function sameAutocompleteProps(prev, next) {
  return prev.value === next.value
    && prev.placeholder === next.placeholder
    && prev.className === next.className
    && prev.disabled === next.disabled
    && prev.readOnly === next.readOnly
    && prev.id === next.id
    && prev.name === next.name
    && prev.country === next.country
    && prev.showIcon === next.showIcon
    && prev.hint === next.hint;
}

export default memo(AddressAutocomplete, sameAutocompleteProps);
