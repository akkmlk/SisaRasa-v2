import { useCallback, useState } from 'react';

export const ORIGIN = { lat: -7.759, lng: 110.38, label: 'Jl. Kaliurang KM 6, Sleman, Yogyakarta' };
const KEY = 'sisarasa.origin';

export function useOrigin() {
  const [origin, setOrigin] = useState(() => { try { return JSON.parse(localStorage.getItem(KEY)) || ORIGIN; } catch { return ORIGIN; } });
  const save = useCallback((o) => { setOrigin(o); try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* abaikan */ } }, []);
  const locate = useCallback(() => new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Browser tidak mendukung lokasi.'));
    return navigator.geolocation.getCurrentPosition(
      (p) => { const o = { lat: p.coords.latitude, lng: p.coords.longitude, label: 'Lokasi kamu saat ini' }; save(o); resolve(o); },
      () => reject(new Error('Izin lokasi ditolak. Aktifkan lokasi di browser.')), { timeout: 8000, maximumAge: 60000 });
  }), [save]);
  const reset = useCallback(() => save(ORIGIN), [save]);
  return { origin, locate, reset };
}

export const fmtKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${(+km.toFixed(1)).toString().replace('.', ',')} km`);
export const shortRp = (n) => (n >= 1000 ? `Rp ${n % 1000 === 0 ? n / 1000 : (n / 1000).toFixed(1).replace('.', ',')}rb` : `Rp ${n}`);

const TZ = 'Asia/Jakarta';
export const fmtDate = (d) => new Intl.DateTimeFormat('id-ID', { timeZone: TZ, day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(d));
export const fmtTime = (d) => new Intl.DateTimeFormat('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(d)).replace(':', '.');
export const isToday = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(d)) === new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());

/* ---------- Rute (OSRM milik OpenStreetMap.de; profil foot/car) ---------- */
const ROUTERS = { foot: 'routed-foot', car: 'routed-car' };
export async function fetchRoute(profile, from, to, signal) {
  const url = `https://routing.openstreetmap.de/${ROUTERS[profile]}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Layanan rute tidak merespons.');
  const j = await res.json();
  const r = j.routes?.[0];
  if (!r) throw new Error('Rute tidak ditemukan.');
  return { distance: r.distance, duration: r.duration, coords: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]), steps: r.legs[0].steps };
}

const MOD = { left: 'kiri', right: 'kanan', 'slight left': 'kiri', 'slight right': 'kanan', 'sharp left': 'kiri', 'sharp right': 'kanan', straight: 'lurus', uturn: 'putar balik' };
export function stepText(s, destName) {
  const m = s.maneuver || {}, name = s.name ? ` ke ${s.name}` : '', on = s.name ? ` di ${s.name}` : '';
  const dir = MOD[m.modifier];
  switch (m.type) {
    case 'depart': return { title: `Mulai berjalan${s.name ? ` menuju ${s.name}` : ''}`, icon: 'arrow-up' };
    case 'arrive': return { title: `Tiba di ${destName}`, icon: 'map-pin' };
    case 'roundabout': case 'rotary': return { title: `Masuk bundaran, keluar di jalan ke-${m.exit || 1}${name}`, icon: 'refresh-cw' };
    case 'turn': case 'end of road': case 'fork': case 'on ramp': case 'off ramp':
      if (dir === 'lurus') return { title: `Lurus${on}`, icon: 'arrow-up' };
      if (m.modifier === 'uturn') return { title: `Putar balik${on}`, icon: 'refresh-ccw' };
      return { title: `Belok ${dir}${/slight/.test(m.modifier) ? ' sedikit' : /sharp/.test(m.modifier) ? ' tajam' : ''}${name}`, icon: dir === 'kiri' ? 'corner-up-left' : 'corner-up-right' };
    default: return { title: `Lanjut${on || ' lurus'}`, icon: 'arrow-up' };
  }
}
export const fmtMeters = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 10) * 10 || Math.round(m)} m`);
export const fmtMinutes = (s) => `${Math.max(1, Math.round(s / 60))} mnt`;

export const wibDate = (isoDate, hhmm) => new Date(`${isoDate}T${hhmm.replace('.', ':')}:00+07:00`);
