import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { MapPinned, Minus, Plus, LocateFixed } from 'lucide-react';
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
const TILE_SIZE = 256;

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

function lonToTileX(lng, zoom) {
  return ((Number(lng) + 180) / 360) * (2 ** zoom);
}

function latToTileY(lat, zoom) {
  const rad = (Number(lat) * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + (1 / Math.cos(rad))) / Math.PI) / 2) * (2 ** zoom);
}

function tileXToLon(x, zoom) {
  return (x / (2 ** zoom)) * 360 - 180;
}

function tileYToLat(y, zoom) {
  const n = Math.PI - (2 * Math.PI * y) / (2 ** zoom);
  return (180 / Math.PI) * Math.atan(Math.sinh(n));
}

function createProjector({ center, width, height, zoom }) {
  const safeWidth = Math.max(width, 1);
  const safeHeight = Math.max(height, 1);
  const centerX = lonToTileX(center.lng, zoom) * TILE_SIZE;
  const centerY = latToTileY(center.lat, zoom) * TILE_SIZE;
  return {
    toXY(lat, lng) {
      return {
        x: lonToTileX(lng, zoom) * TILE_SIZE - centerX + safeWidth / 2,
        y: latToTileY(lat, zoom) * TILE_SIZE - centerY + safeHeight / 2,
      };
    },
    toLatLng(x, y) {
      const worldX = centerX + (x - safeWidth / 2);
      const worldY = centerY + (y - safeHeight / 2);
      return {
        lat: tileYToLat(worldY / TILE_SIZE, zoom),
        lng: tileXToLon(worldX / TILE_SIZE, zoom),
      };
    },
  };
}

function FallbackGeofenceMap({
  lat,
  lng,
  radiusMeters,
  shape,
  path,
  draftPoints,
  height,
  tool,
  onLocationChange,
  onShapeChange,
  onDraftChange,
  message,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const panRef = useRef(null);
  const [size, setSize] = useState({ width: 640, height });
  const hasCoords = hasValidCoords(lat, lng);
  const savedPath = normalizePath(path);
  const [view, setView] = useState(() => ({
    lat: hasCoords ? Number(lat) : TEXAS_CENTER.lat,
    lng: hasCoords ? Number(lng) : TEXAS_CENTER.lng,
    zoom: hasCoords ? 16 : TEXAS_ZOOM,
  }));

  useEffect(() => {
    if (!hasCoords) {
      setView({ lat: TEXAS_CENTER.lat, lng: TEXAS_CENTER.lng, zoom: TEXAS_ZOOM });
      return;
    }
    setView((prev) => ({
      lat: Number(lat),
      lng: Number(lng),
      zoom: prev.zoom < 14 ? 16 : prev.zoom,
    }));
  }, [hasCoords, lat, lng]);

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

  const tiles = useMemo(() => {
    const zoom = Math.max(3, Math.min(19, Math.round(view.zoom)));
    const projectorCenterX = lonToTileX(view.lng, zoom) * TILE_SIZE;
    const projectorCenterY = latToTileY(view.lat, zoom) * TILE_SIZE;
    const left = projectorCenterX - size.width / 2;
    const top = projectorCenterY - size.height / 2;
    const startX = Math.floor(left / TILE_SIZE);
    const startY = Math.floor(top / TILE_SIZE);
    const endX = Math.floor((left + size.width) / TILE_SIZE);
    const endY = Math.floor((top + size.height) / TILE_SIZE);
    const max = 2 ** zoom;
    const rows = [];
    for (let x = startX; x <= endX; x += 1) {
      for (let y = startY; y <= endY; y += 1) {
        if (y < 0 || y >= max) continue;
        const wrappedX = ((x % max) + max) % max;
        rows.push({
          key: `${zoom}-${wrappedX}-${y}-${x}`,
          src: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${y}.png`,
          left: x * TILE_SIZE - left,
          top: y * TILE_SIZE - top,
        });
      }
    }
    return rows;
  }, [size.height, size.width, view.lat, view.lng, view.zoom]);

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
    ctx.clearRect(0, 0, width, canvasHeight);

    const projector = createProjector({
      center: view,
      width,
      height: canvasHeight,
      zoom: view.zoom,
    });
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

    if (hasCoords && tool === 'circle') {
      const pin = projector.toXY(Number(lat), Number(lng));
      const metersPerPixel = 156543.03392 * Math.cos((view.lat * Math.PI) / 180) / (2 ** view.zoom);
      const radiusPx = (Number(radiusMeters) || 500) / Math.max(metersPerPixel, 0.01);
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, Math.max(radiusPx, 8), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
      ctx.fill();
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if ((shape === 'rectangle' || shape === 'polygon') && savedPath.length) {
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
  }, [draftPoints, hasCoords, lat, lng, radiusMeters, savedPath, shape, size, tool, view]);

  const eventPoint = (event) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = event.touches?.[0]?.clientX ?? event.clientX;
    const clientY = event.touches?.[0]?.clientY ?? event.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const projectorForEvent = () => createProjector({
    center: view,
    width: size.width,
    height: size.height,
    zoom: view.zoom,
  });

  const zoomBy = (delta) => {
    setView((prev) => ({
      ...prev,
      zoom: Math.max(3, Math.min(19, prev.zoom + delta)),
    }));
  };

  const recenter = () => {
    setView({
      lat: hasCoords ? Number(lat) : TEXAS_CENTER.lat,
      lng: hasCoords ? Number(lng) : TEXAS_CENTER.lng,
      zoom: hasCoords ? 16 : TEXAS_ZOOM,
    });
  };

  const handlePointerDown = (event) => {
    event.preventDefault();
    const point = eventPoint(event);
    if (tool === 'move' || tool === 'circle') {
      panRef.current = {
        x: point.x,
        y: point.y,
        lat: view.lat,
        lng: view.lng,
        moved: false,
      };
      return;
    }
    const latLng = projectorForEvent().toLatLng(point.x, point.y);
    if (!hasCoords) {
      onLocationChange?.(latLng);
      return;
    }
    if (tool === 'rectangle') {
      dragRef.current = { start: latLng, current: latLng };
      onDraftChange?.(rectanglePathFromBounds(latLng, latLng));
    }
  };

  const handlePointerMove = (event) => {
    const point = eventPoint(event);
    if (panRef.current) {
      event.preventDefault();
      const dx = point.x - panRef.current.x;
      const dy = point.y - panRef.current.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) panRef.current.moved = true;
      const projector = createProjector({
        center: { lat: panRef.current.lat, lng: panRef.current.lng },
        width: size.width,
        height: size.height,
        zoom: view.zoom,
      });
      const next = projector.toLatLng(size.width / 2 - dx, size.height / 2 - dy);
      setView((prev) => ({
        ...prev,
        lat: next.lat,
        lng: next.lng,
      }));
      return;
    }
    if (!dragRef.current || tool !== 'rectangle') return;
    event.preventDefault();
    const latLng = projectorForEvent().toLatLng(point.x, point.y);
    dragRef.current.current = latLng;
    onDraftChange?.(rectanglePathFromBounds(dragRef.current.start, latLng));
  };

  const handlePointerUp = (event) => {
    const point = eventPoint(event);
    if (panRef.current) {
      panRef.current = null;
      return;
    }
    const latLng = projectorForEvent().toLatLng(point.x, point.y);
    if (tool === 'rectangle' && dragRef.current) {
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
    if (tool === 'polygon' && hasCoords) {
      onDraftChange?.([...(draftPoints || []), latLng]);
    }
  };

  return (
    <div ref={wrapRef} className="relative overflow-hidden bg-slate-200" style={{ height }}>
      {tiles.map((tile) => (
        <img
          key={tile.key}
          src={tile.src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute max-w-none"
          style={{ left: tile.left, top: tile.top, width: TILE_SIZE, height: TILE_SIZE }}
        />
      ))}
      <canvas
        ref={canvasRef}
        role="application"
        aria-label="Geofence drawing map"
        className={`absolute inset-0 h-full w-full touch-none ${
          tool === 'move' || tool === 'circle' ? 'cursor-grab' : 'cursor-crosshair'
        }`}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onMouseLeave={() => {
          panRef.current = null;
          dragRef.current = null;
        }}
        onWheel={(event) => {
          event.preventDefault();
          zoomBy(event.deltaY > 0 ? -1 : 1);
        }}
      />
      <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <button type="button" onClick={() => zoomBy(1)} className="p-1.5 text-slate-700 hover:bg-slate-50" aria-label="Zoom in">
          <Plus size={14} />
        </button>
        <button type="button" onClick={() => zoomBy(-1)} className="border-t border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50" aria-label="Zoom out">
          <Minus size={14} />
        </button>
        <button type="button" onClick={recenter} className="border-t border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50" aria-label="Recenter map">
          <LocateFixed size={14} />
        </button>
      </div>
      <div className="pointer-events-none absolute left-3 top-3 max-w-[70%] rounded-lg bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm">
        {hasCoords
          ? (tool === 'rectangle'
            ? 'Drag to draw the rectangle'
            : tool === 'polygon'
              ? 'Click to add polygon corners'
              : 'Client home · drag to move the map')
          : 'Texas · drag to move, then search an address'}
      </div>
      <p className="pointer-events-none absolute bottom-1 right-2 text-[10px] text-slate-600">
        © OpenStreetMap
      </p>
      {message ? (
        <div className="pointer-events-none absolute bottom-6 left-3 max-w-[80%] rounded-lg bg-white/90 px-2.5 py-1.5 text-[11px] text-slate-600 shadow-sm">
          {message}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Street map of the client home. Defaults to Texas until an address is chosen.
 * Supports pan/zoom plus circle, rectangle, and polygon geofences.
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
  height = 380,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const polygonRef = useRef(null);
  const previewRef = useRef(null);
  const onLocationChangeRef = useRef(onLocationChange);
  const onShapeChangeRef = useRef(onShapeChange);
  const drawModeRef = useRef('move');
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
  const [tool, setTool] = useState(() => (
    savedPath.length >= 3 && (shape === 'rectangle' || shape === 'polygon') ? shape : 'move'
  ));
  const showCircle = tool === 'circle';

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
    onShapeChangeRef.current = onShapeChange;
  }, [onLocationChange, onShapeChange]);

  useEffect(() => {
    drawModeRef.current = tool;
  }, [tool]);

  useEffect(() => {
    hasCoordsRef.current = hasCoords;
  }, [hasCoords]);

  useEffect(() => {
    if (savedPath.length >= 3 && (shape === 'rectangle' || shape === 'polygon')) {
      setTool(shape);
    }
  }, [shape, savedPath.length]);

  useEffect(() => onGoogleMapsAuthFailure(() => {
    setAuthFailed(true);
    setUseFallback(true);
    setError('Google Maps is not authorized for this site. Drag, zoom, and draw on this map.');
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
    map.panTo(position);
    if (map.getZoom() < 15) map.setZoom(16);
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
          zoomControl: true,
          draggable: true,
          scrollwheel: true,
          gestureHandling: 'greedy',
          disableDoubleClickZoom: false,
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
          radius: Math.max(10, Number(radiusMeters) || 500),
          ...SHAPE_STYLE,
          fillOpacity: 0.14,
          clickable: false,
          visible: hasCoords && showCircle,
        });
        circleRef.current = circle;

        if (savedPath.length >= 3 && (shape === 'rectangle' || shape === 'polygon')) {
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
            setError('Live Google map tiles are unavailable here. Drag and zoom this street map of the selected location.');
          }
        }, 3500);

        setReady(true);
        setError('');
      })
      .catch((err) => {
        if (!cancelled) {
          setUseFallback(true);
          setError(err?.message || 'Map unavailable. Drag and zoom this street map of the selected location.');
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
    circleRef.current?.setVisible(showCircle);
    circleRef.current?.setCenter(position);
    if ((shape === 'rectangle' || shape === 'polygon') && savedPath.length >= 3) {
      drawPolygon(maps, mapRef.current, savedPath);
    }
    if (shape === 'circle') clearOverlays();
    fitHome(maps, mapRef.current, position);
  }, [ready, hasCoords, lat, lng, shape, showCircle, useFallback]);

  useEffect(() => {
    if (!ready || useFallback || !window.google?.maps || !mapRef.current) return;
    if ((shape !== 'rectangle' && shape !== 'polygon') || savedPath.length < 3 || polygonRef.current) return;
    drawPolygon(window.google.maps, mapRef.current, savedPath);
  }, [ready, useFallback, shape, pathKey, savedPath.length]);

  useEffect(() => {
    if (!ready || useFallback || !circleRef.current || !mapRef.current || !hasCoords) return;
    if (!showCircle) {
      circleRef.current.setVisible(false);
      return;
    }
    circleRef.current.setVisible(true);
    circleRef.current.setRadius(Math.max(10, Number(radiusMeters) || 500));
  }, [ready, useFallback, radiusMeters, hasCoords, lat, lng, showCircle]);

  const finishPolygon = () => {
    const nextPath = [...draftPointsRef.current];
    if (nextPath.length < 3) return;
    setDraft([]);
    if (!useFallback && window.google?.maps && mapRef.current) {
      drawPolygon(window.google.maps, mapRef.current, nextPath);
    }
    emitShape('polygon', nextPath);
  };

  const resetToMove = () => {
    setDraft([]);
    rectStartRef.current = null;
    clearOverlays();
    setTool('move');
    emitShape('circle', []);
  };

  const selectTool = (nextTool) => {
    setDraft([]);
    setTool(nextTool);
    if (nextTool === 'move') return;
    if (nextTool === 'circle') {
      clearOverlays();
      emitShape('circle', []);
      return;
    }
    emitShape(nextTool, savedPath.length >= 3 ? savedPath : []);
  };

  const hint = !hasCoords
    ? 'Search and select an address to open that location. Drag the map to move, and use + / − to zoom.'
    : tool === 'move'
      ? 'The selected home is pinned. Drag the map to look around. Choose Circle, Rectangle, or Polygon to draw the geofence.'
      : tool === 'circle'
        ? 'Circle uses the radius around the home pin. Drag the map to look around, and use + / − to zoom.'
        : tool === 'rectangle'
          ? 'Drag on the map to draw a rectangle around the property. Switch to Move to pan the map.'
          : 'Click the map to drop corners. Press Finish shape after 3 or more points. Switch to Move to pan.';

  return (
    <div className={`overflow-hidden rounded-xl border border-slate-200 ${className}`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-white px-3 py-2">
        {[
          { id: 'move', label: 'Move' },
          { id: 'circle', label: 'Circle' },
          { id: 'rectangle', label: 'Rectangle' },
          { id: 'polygon', label: 'Polygon' },
        ].map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => selectTool(option.id)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              tool === option.id
                ? 'bg-primary text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {option.label}
          </button>
        ))}
        {tool === 'polygon' ? (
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
          onClick={resetToMove}
          className="ml-auto rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-50"
        >
          Clear fence
        </button>
      </div>
      <div className="relative">
        {useFallback ? (
          <FallbackGeofenceMap
            lat={lat}
            lng={lng}
            radiusMeters={radiusMeters}
            shape={shape || 'circle'}
            path={savedPath}
            draftPoints={draftPoints}
            height={height}
            tool={tool}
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
                  <p className="mt-2 text-sm font-semibold text-slate-800">Loading the home map…</p>
                </div>
              </div>
            ) : null}
            <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm">
              {hasCoords ? 'Client home · drag the map to move' : 'Texas · search an address or click to place the pin'}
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
