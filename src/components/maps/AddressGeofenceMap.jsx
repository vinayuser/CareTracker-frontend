import { memo, useEffect, useRef, useState } from 'react';
import { MapPinned } from 'lucide-react';
import {
  didGoogleMapsAuthFail,
  hasGoogleMapsApiKey,
  loadGoogleMaps,
  onGoogleMapsAuthFailure,
  TEXAS_CENTER,
  TEXAS_ZOOM,
} from '../../lib/googleMaps';

const SHAPE_STYLE = {
  fillColor: '#2563eb',
  fillOpacity: 0.16,
  strokeColor: '#1d4ed8',
  strokeOpacity: 0.9,
  strokeWeight: 2,
};

const METERS_PER_DEG_LAT = 111320;

function normalizePath(path) {
  return (Array.isArray(path) ? path : [])
    .map((point) => ({ lat: Number(point?.lat), lng: Number(point?.lng) }))
    .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng));
}

function hasValidCoords(lat, lng) {
  return lat != null && lng != null && lat !== '' && lng !== ''
    && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
}

function rectanglePathFromBounds(start, end) {
  const startLat = typeof start.lat === 'function' ? start.lat() : Number(start.lat);
  const startLng = typeof start.lng === 'function' ? start.lng() : Number(start.lng);
  const endLat = typeof end.lat === 'function' ? end.lat() : Number(end.lat);
  const endLng = typeof end.lng === 'function' ? end.lng() : Number(end.lng);
  const north = Math.max(startLat, endLat);
  const south = Math.min(startLat, endLat);
  const east = Math.max(startLng, endLng);
  const west = Math.min(startLng, endLng);
  return [
    { lat: north, lng: west },
    { lat: north, lng: east },
    { lat: south, lng: east },
    { lat: south, lng: west },
  ];
}

function pathFromPolygon(polygon) {
  const path = polygon?.getPath?.();
  if (!path) return [];
  const points = [];
  for (let i = 0; i < path.getLength(); i += 1) {
    const point = path.getAt(i);
    points.push({ lat: point.lat(), lng: point.lng() });
  }
  return points;
}

function metersPerDegLng(lat) {
  return METERS_PER_DEG_LAT * Math.cos((Number(lat) || 0) * Math.PI / 180);
}

function createProjector({ center, width, height, spanMeters }) {
  const safeWidth = Math.max(width, 1);
  const safeHeight = Math.max(height, 1);
  const metersAcross = Math.max(spanMeters, 200);
  return {
    toXY(lat, lng) {
      const dx = (Number(lng) - center.lng) * metersPerDegLng(center.lat);
      const dy = (Number(lat) - center.lat) * METERS_PER_DEG_LAT;
      return {
        x: safeWidth / 2 + (dx / metersAcross) * safeWidth,
        y: safeHeight / 2 - (dy / metersAcross) * safeHeight,
      };
    },
    toLatLng(x, y) {
      const dx = ((x - safeWidth / 2) / safeWidth) * metersAcross;
      const dy = ((safeHeight / 2 - y) / safeHeight) * metersAcross;
      return {
        lat: center.lat + dy / METERS_PER_DEG_LAT,
        lng: center.lng + dx / metersPerDegLng(center.lat),
      };
    },
  };
}

function FallbackGeofenceCanvas({
  lat,
  lng,
  radiusMeters,
  shape,
  path,
  draftPoints,
  height,
  onLocationChange,
  onShapeChange,
  onDraftChange,
  message,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const [size, setSize] = useState({ width: 640, height });
  const hasCoords = hasValidCoords(lat, lng);
  const center = hasCoords ? { lat: Number(lat), lng: Number(lng) } : TEXAS_CENTER;
  const savedPath = normalizePath(path);
  const spanMeters = hasCoords
    ? Math.max(900, (Number(radiusMeters) || 500) * 3.2)
    : 180000;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setSize({
        width: Math.max(Math.round(rect.width), 280),
        height,
      });
    };
    update();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { width, height: canvasHeight } = size;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = canvasHeight * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${canvasHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#e8f1fb';
    ctx.fillRect(0, 0, width, canvasHeight);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvasHeight);
      ctx.stroke();
    }
    for (let y = 0; y < canvasHeight; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const projector = createProjector({ center, width, height: canvasHeight, spanMeters });
    const drawRing = (points, { fill = true, close = true } = {}) => {
      if (!points.length) return;
      ctx.beginPath();
      points.forEach((point, index) => {
        const { x, y } = projector.toXY(point.lat, point.lng);
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      if (close && points.length >= 3) ctx.closePath();
      if (fill && points.length >= 3) {
        ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
        ctx.fill();
      }
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 2;
      ctx.stroke();
      points.forEach((point) => {
        const { x, y } = projector.toXY(point.lat, point.lng);
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#1d4ed8';
        ctx.fill();
      });
    };

    if (hasCoords && (shape || 'circle') === 'circle') {
      const pin = projector.toXY(Number(lat), Number(lng));
      const radiusPx = ((Number(radiusMeters) || 500) / spanMeters) * size.width;
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, Math.max(radiusPx, 8), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
      ctx.fill();
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (savedPath.length) {
      drawRing(savedPath);
    }

    if (draftPoints?.length) {
      drawRing(draftPoints, { fill: draftPoints.length >= 3, close: draftPoints.length >= 3 });
    }

    if (hasCoords) {
      const pin = projector.toXY(Number(lat), Number(lng));
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.font = '12px sans-serif';
    ctx.fillText(hasCoords ? 'Client home' : 'Texas', 12, canvasHeight - 14);
  }, [center, draftPoints, hasCoords, height, lat, lng, radiusMeters, savedPath, shape, size, spanMeters]);

  const eventPoint = (event) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = event.touches?.[0]?.clientX ?? event.clientX;
    const clientY = event.touches?.[0]?.clientY ?? event.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const projectorForEvent = () => createProjector({
    center,
    width: size.width,
    height: size.height,
    spanMeters,
  });

  const placePinIfNeeded = (latLng) => {
    if (hasCoords) return true;
    onLocationChange?.(latLng);
    return false;
  };

  const handlePointerDown = (event) => {
    event.preventDefault();
    const point = eventPoint(event);
    const latLng = projectorForEvent().toLatLng(point.x, point.y);
    if (!placePinIfNeeded(latLng)) return;
    if ((shape || 'circle') === 'rectangle') {
      dragRef.current = { start: latLng, current: latLng };
      onDraftChange?.(rectanglePathFromBounds(latLng, latLng));
    }
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current || (shape || 'circle') !== 'rectangle') return;
    event.preventDefault();
    const point = eventPoint(event);
    const latLng = projectorForEvent().toLatLng(point.x, point.y);
    dragRef.current.current = latLng;
    onDraftChange?.(rectanglePathFromBounds(dragRef.current.start, latLng));
  };

  const handlePointerUp = (event) => {
    const point = eventPoint(event);
    const latLng = projectorForEvent().toLatLng(point.x, point.y);
    if ((shape || 'circle') === 'rectangle' && dragRef.current) {
      const nextPath = rectanglePathFromBounds(dragRef.current.start, latLng);
      dragRef.current = null;
      onDraftChange?.([]);
      const latSpan = Math.abs(nextPath[0].lat - nextPath[2].lat);
      const lngSpan = Math.abs(nextPath[1].lng - nextPath[0].lng);
      if (latSpan >= 0.00005 || lngSpan >= 0.00005) {
        onShapeChange?.({ shape: 'rectangle', path: nextPath });
      }
      return;
    }
    if ((shape || 'circle') === 'polygon' && hasCoords) {
      onDraftChange?.([...(draftPoints || []), latLng]);
    }
  };

  return (
    <div ref={wrapRef} className="relative" style={{ height }}>
      <canvas
        ref={canvasRef}
        role="application"
        aria-label="Geofence drawing map"
        className="block h-full w-full cursor-crosshair touch-none"
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onMouseLeave={() => {
          dragRef.current = null;
        }}
      />
      <div className="pointer-events-none absolute left-3 top-3 max-w-[80%] rounded-lg bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm">
        {message || (hasCoords
          ? `Client home · ${shape || 'circle'} · draw on this map`
          : 'Texas · click the map to place the home pin, then draw')}
      </div>
    </div>
  );
}

/**
 * Street map of the client home. Defaults to Texas until an address is chosen.
 * Supports circle radius, dragged rectangle, and click-to-draw polygon geofences.
 */
function AddressGeofenceMap({
  lat = null,
  lng = null,
  radiusMeters = 500,
  shape = 'circle',
  path = [],
  onLocationChange,
  onShapeChange,
  className = '',
  height = 340,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const polygonRef = useRef(null);
  const previewRef = useRef(null);
  const onLocationChangeRef = useRef(onLocationChange);
  const onShapeChangeRef = useRef(onShapeChange);
  const drawModeRef = useRef(shape);
  const hasCoordsRef = useRef(false);
  const draftPointsRef = useRef([]);
  const rectStartRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [authFailed, setAuthFailed] = useState(() => didGoogleMapsAuthFail());
  const [tilesReady, setTilesReady] = useState(false);
  const [useFallback, setUseFallback] = useState(() => !hasGoogleMapsApiKey() || didGoogleMapsAuthFail());
  const [draftPoints, setDraftPoints] = useState([]);
  const keyConfigured = hasGoogleMapsApiKey();
  const hasCoords = hasValidCoords(lat, lng);
  const savedPath = normalizePath(path);
  const pathKey = savedPath.map((point) => `${point.lat},${point.lng}`).join('|');
  const mode = shape || 'circle';

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
    onShapeChangeRef.current = onShapeChange;
  }, [onLocationChange, onShapeChange]);

  useEffect(() => {
    drawModeRef.current = shape || 'circle';
  }, [shape]);

  useEffect(() => {
    hasCoordsRef.current = hasCoords;
  }, [hasCoords]);

  useEffect(() => onGoogleMapsAuthFailure(() => {
    setAuthFailed(true);
    setUseFallback(true);
    setError('Google Maps is not authorized for this site. You can still draw the geofence on the fallback map.');
  }), []);

  const emitShape = (nextShape, nextPath) => {
    onShapeChangeRef.current?.({
      shape: nextShape,
      path: nextPath,
    });
  };

  const setDraft = (points) => {
    draftPointsRef.current = points;
    setDraftPoints(points);
  };

  const clearOverlays = () => {
    polygonRef.current?.setMap?.(null);
    previewRef.current?.setMap?.(null);
    polygonRef.current = null;
    previewRef.current = null;
  };

  const drawPolygon = (maps, map, points, { editable = true } = {}) => {
    clearOverlays();
    if (!points?.length) return;
    const polygon = new maps.Polygon({
      map,
      paths: points,
      ...SHAPE_STYLE,
      editable,
      draggable: editable,
      clickable: true,
    });
    polygonRef.current = polygon;
    const sync = () => emitShape(
      drawModeRef.current === 'rectangle' ? 'rectangle' : 'polygon',
      pathFromPolygon(polygon),
    );
    polygon.getPath().addListener('set_at', sync);
    polygon.getPath().addListener('insert_at', sync);
    polygon.getPath().addListener('remove_at', sync);
    polygon.addListener('dragend', sync);
  };

  const fitHome = (maps, map, position) => {
    if (polygonRef.current) {
      const bounds = new maps.LatLngBounds();
      polygonRef.current.getPath().forEach((point) => bounds.extend(point));
      map.fitBounds(bounds, 56);
      return;
    }
    if (circleRef.current?.getBounds && circleRef.current.getVisible()) {
      const bounds = circleRef.current.getBounds();
      if (bounds) {
        map.fitBounds(bounds, 56);
        return;
      }
    }
    map.setCenter(position);
    map.setZoom(16);
  };

  useEffect(() => {
    if (!keyConfigured || authFailed || useFallback) return undefined;
    let cancelled = false;
    let tileTimer;

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !mapElRef.current || mapRef.current) return;
        const start = hasCoords
          ? { lat: Number(lat), lng: Number(lng) }
          : TEXAS_CENTER;

        const map = new maps.Map(mapElRef.current, {
          center: start,
          zoom: hasCoords ? 16 : TEXAS_ZOOM,
          mapTypeId: 'roadmap',
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: true,
          gestureHandling: 'greedy',
          disableDoubleClickZoom: true,
        });
        mapRef.current = map;

        const marker = new maps.Marker({
          map,
          position: start,
          draggable: true,
          visible: hasCoords,
          title: 'Client home',
        });
        markerRef.current = marker;
        marker.addListener('dragend', () => {
          const pos = marker.getPosition();
          if (!pos) return;
          const next = { lat: pos.lat(), lng: pos.lng() };
          circleRef.current?.setCenter(next);
          onLocationChangeRef.current?.(next);
        });

        const circle = new maps.Circle({
          map,
          center: start,
          radius: Math.max(50, Number(radiusMeters) || 500),
          ...SHAPE_STYLE,
          fillOpacity: 0.14,
          clickable: false,
          visible: hasCoords && mode === 'circle',
        });
        circleRef.current = circle;

        if (savedPath.length >= 3 && mode !== 'circle') {
          drawPolygon(maps, map, savedPath);
        }

        const placeHome = (latLng) => {
          marker.setVisible(true);
          marker.setPosition(latLng);
          circle.setCenter(latLng);
          circle.setVisible(drawModeRef.current === 'circle');
          hasCoordsRef.current = true;
          onLocationChangeRef.current?.(latLng);
        };

        map.addListener('click', (event) => {
          const latLng = { lat: event.latLng.lat(), lng: event.latLng.lng() };
          if (!hasCoordsRef.current && !marker.getVisible()) {
            placeHome(latLng);
            return;
          }
          if (drawModeRef.current !== 'polygon') return;
          setDraft([...draftPointsRef.current, latLng]);
          if (previewRef.current) previewRef.current.setMap(null);
          previewRef.current = new maps.Polyline({
            map,
            path: draftPointsRef.current,
            strokeColor: '#1d4ed8',
            strokeOpacity: 0.9,
            strokeWeight: 2,
          });
        });

        map.addListener('mousedown', (event) => {
          if (drawModeRef.current !== 'rectangle') return;
          if (!hasCoordsRef.current && !marker.getVisible()) {
            placeHome({ lat: event.latLng.lat(), lng: event.latLng.lng() });
          }
          rectStartRef.current = event.latLng;
          map.setOptions({ draggable: false, gestureHandling: 'none' });
        });
        map.addListener('mousemove', (event) => {
          if (drawModeRef.current !== 'rectangle' || !rectStartRef.current) return;
          const nextPath = rectanglePathFromBounds(rectStartRef.current, event.latLng);
          if (previewRef.current) previewRef.current.setMap(null);
          previewRef.current = new maps.Polygon({
            map,
            paths: nextPath,
            ...SHAPE_STYLE,
            clickable: false,
          });
        });
        const finishRectangle = (event) => {
          if (drawModeRef.current !== 'rectangle' || !rectStartRef.current) return;
          const end = event?.latLng || rectStartRef.current;
          const nextPath = rectanglePathFromBounds(rectStartRef.current, end);
          rectStartRef.current = null;
          map.setOptions({ draggable: true, gestureHandling: 'greedy' });
          if (previewRef.current) previewRef.current.setMap(null);
          previewRef.current = null;
          const latSpan = Math.abs(nextPath[0].lat - nextPath[2].lat);
          const lngSpan = Math.abs(nextPath[1].lng - nextPath[0].lng);
          if (latSpan < 0.00005 && lngSpan < 0.00005) return;
          drawPolygon(maps, map, nextPath);
          emitShape('rectangle', nextPath);
        };
        map.addListener('mouseup', finishRectangle);

        maps.event.addListenerOnce(map, 'tilesloaded', () => {
          if (!cancelled) setTilesReady(true);
        });

        window.requestAnimationFrame(() => {
          maps.event.trigger(map, 'resize');
          if (hasCoords) fitHome(maps, map, start);
          else {
            map.setCenter(TEXAS_CENTER);
            map.setZoom(TEXAS_ZOOM);
          }
        });

        tileTimer = window.setTimeout(() => {
          if (cancelled || didGoogleMapsAuthFail()) return;
          const hasTiles = Boolean(mapElRef.current?.querySelector('img, canvas'));
          if (!hasTiles) {
            setUseFallback(true);
            setError('Live map tiles are unavailable here. Draw the geofence on the fallback map.');
          }
        }, 3500);

        setReady(true);
        setError('');
      })
      .catch((err) => {
        if (!cancelled) {
          setUseFallback(true);
          setError(err?.message || 'Map unavailable. Draw the geofence on the fallback map.');
        }
      });

    return () => {
      cancelled = true;
      window.clearTimeout(tileTimer);
      markerRef.current?.setMap?.(null);
      circleRef.current?.setMap?.(null);
      clearOverlays();
      markerRef.current = null;
      circleRef.current = null;
      mapRef.current = null;
      setReady(false);
      setTilesReady(false);
    };
    // Initialize once; lat/lng/shape updates handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyConfigured, authFailed, useFallback]);

  useEffect(() => {
    if (!ready || useFallback || !window.google?.maps || !mapRef.current) return;
    const maps = window.google.maps;
    maps.event.trigger(mapRef.current, 'resize');

    if (!hasCoords) {
      markerRef.current?.setVisible(false);
      circleRef.current?.setVisible(false);
      clearOverlays();
      mapRef.current.setCenter(TEXAS_CENTER);
      mapRef.current.setZoom(TEXAS_ZOOM);
      return;
    }

    const position = { lat: Number(lat), lng: Number(lng) };
    markerRef.current?.setVisible(true);
    markerRef.current?.setPosition(position);
    const useCircle = mode === 'circle';
    circleRef.current?.setVisible(useCircle);
    circleRef.current?.setCenter(position);
    if (!useCircle && savedPath.length >= 3) {
      drawPolygon(maps, mapRef.current, savedPath);
    }
    if (useCircle) clearOverlays();
    fitHome(maps, mapRef.current, position);
  }, [ready, hasCoords, lat, lng, mode, useFallback]);

  useEffect(() => {
    if (!ready || useFallback || !window.google?.maps || !mapRef.current) return;
    if (mode === 'circle' || savedPath.length < 3 || polygonRef.current) return;
    drawPolygon(window.google.maps, mapRef.current, savedPath);
  }, [ready, useFallback, mode, pathKey, savedPath.length]);

  useEffect(() => {
    if (!ready || useFallback || !circleRef.current || !mapRef.current || !hasCoords) return;
    if (mode !== 'circle') return;
    circleRef.current.setRadius(Math.max(50, Number(radiusMeters) || 500));
    if (window.google?.maps) {
      fitHome(window.google.maps, mapRef.current, {
        lat: Number(lat),
        lng: Number(lng),
      });
    }
  }, [ready, useFallback, radiusMeters, hasCoords, lat, lng, mode]);

  const finishPolygon = () => {
    const nextPath = [...draftPointsRef.current];
    if (nextPath.length < 3) return;
    setDraft([]);
    if (!useFallback && window.google?.maps && mapRef.current) {
      drawPolygon(window.google.maps, mapRef.current, nextPath);
    }
    emitShape('polygon', nextPath);
  };

  const resetToCircle = () => {
    setDraft([]);
    rectStartRef.current = null;
    clearOverlays();
    emitShape('circle', []);
  };

  const selectMode = (nextMode) => {
    setDraft([]);
    if (nextMode === 'circle') {
      clearOverlays();
      emitShape('circle', []);
      return;
    }
    emitShape(nextMode, savedPath.length >= 3 ? savedPath : []);
  };

  const hint = !hasCoords
    ? 'Map starts in Texas. Search an address or click the map to place the home pin, then draw a circle, rectangle, or polygon.'
    : mode === 'circle'
      ? 'Circle uses the radius around the home pin. Choose Rectangle or Polygon to draw the property outline.'
      : mode === 'rectangle'
        ? 'Drag on the map to draw a rectangle around the property.'
        : 'Click the map to drop corners. Press Finish shape after 3 or more points.';

  return (
    <div className={`overflow-hidden rounded-xl border border-slate-200 ${className}`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-white px-3 py-2">
        {[
          { id: 'circle', label: 'Circle' },
          { id: 'rectangle', label: 'Rectangle' },
          { id: 'polygon', label: 'Polygon' },
        ].map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => selectMode(option.id)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              mode === option.id
                ? 'bg-primary text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {option.label}
          </button>
        ))}
        {mode === 'polygon' ? (
          <button
            type="button"
            disabled={draftPoints.length < 3}
            onClick={finishPolygon}
            className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary disabled:opacity-40"
          >
            Finish shape ({draftPoints.length})
          </button>
        ) : null}
        <button
          type="button"
          onClick={resetToCircle}
          className="ml-auto rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-50"
        >
          Reset to circle
        </button>
      </div>
      <div className="relative">
        {useFallback ? (
          <FallbackGeofenceCanvas
            lat={lat}
            lng={lng}
            radiusMeters={radiusMeters}
            shape={mode}
            path={savedPath}
            draftPoints={draftPoints}
            height={height}
            message={error}
            onLocationChange={onLocationChange}
            onShapeChange={onShapeChange}
            onDraftChange={setDraft}
          />
        ) : (
          <>
            <div ref={mapElRef} style={{ width: '100%', height }} />
            {!tilesReady ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-100/80">
                <div className="flex flex-col items-center px-4 text-center">
                  <MapPinned size={22} className="text-primary" />
                  <p className="mt-2 text-sm font-semibold text-slate-800">Texas</p>
                  <p className="mt-1 text-xs text-slate-600">Loading the home map…</p>
                </div>
              </div>
            ) : null}
            <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm">
              {hasCoords ? `Client home · ${mode}` : 'Texas · search an address or click to place the pin'}
            </div>
          </>
        )}
      </div>
      <p className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
        {hint}
      </p>
    </div>
  );
}

function samePath(prevPath, nextPath) {
  const prev = normalizePath(prevPath);
  const next = normalizePath(nextPath);
  if (prev.length !== next.length) return false;
  return prev.every((point, index) => point.lat === next[index].lat && point.lng === next[index].lng);
}

export default memo(AddressGeofenceMap, (prev, next) => (
  prev.lat === next.lat
  && prev.lng === next.lng
  && prev.radiusMeters === next.radiusMeters
  && (prev.shape || 'circle') === (next.shape || 'circle')
  && prev.className === next.className
  && prev.height === next.height
  && samePath(prev.path, next.path)
));
