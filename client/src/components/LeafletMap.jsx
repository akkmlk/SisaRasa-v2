import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Pembungkus Leaflet (imperatif). Penanda memakai divIcon sehingga tidak butuh berkas gambar marker.
export default function LeafletMap({ center, zoom = 15, markers = [], circle, line, selectedId, interactive = true, fit, className = '', label = 'Peta' }) {
  const el = useRef(null), map = useRef(null), layer = useRef(null), markerRefs = useRef(new Map());

  useEffect(() => {
    const m = L.map(el.current, {
      center: [center.lat, center.lng], zoom, zoomControl: interactive, dragging: interactive, scrollWheelZoom: interactive,
      doubleClickZoom: interactive, touchZoom: interactive, boxZoom: interactive, keyboard: interactive, attributionControl: interactive,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current; if (!m) return;
    layer.current.clearLayers(); markerRefs.current.clear();
    const bounds = [];
    if (circle) { L.circle([circle.lat, circle.lng], { radius: circle.radiusM, color: '#577624', weight: 2, fillColor: '#719618', fillOpacity: 0.08, interactive: false }).addTo(layer.current); }
    if (line?.length) { L.polyline(line, { color: '#577624', weight: 6, opacity: 0.9 }).addTo(layer.current); line.forEach((p) => bounds.push(p)); }
    markers.forEach((k) => {
      const icon = L.divIcon({ className: 'lf-icon', html: k.html, iconSize: null, iconAnchor: k.anchor || [0, 0] });
      const mk = L.marker([k.lat, k.lng], { icon, keyboard: !!k.onClick, title: k.title, zIndexOffset: k.id === selectedId ? 1000 : 0, interactive: !!k.onClick }).addTo(layer.current);
      if (k.onClick) mk.on('click', () => k.onClick(k));
      markerRefs.current.set(k.id, mk);
      bounds.push([k.lat, k.lng]);
    });
    if (fit === 'bounds' && bounds.length > 1) m.fitBounds(bounds, { padding: [60, 60], maxZoom: 17 });
    else if (fit === 'circle' && circle) m.fitBounds(L.latLng(circle.lat, circle.lng).toBounds(circle.radiusM * 2), { padding: [30, 30] });
    else m.setView([center.lat, center.lng], zoom);
  }, [center.lat, center.lng, zoom, markers, circle, line, fit, selectedId]);

  return <div ref={el} className={`lfmap ${className}`} role="application" aria-label={label} />;
}
