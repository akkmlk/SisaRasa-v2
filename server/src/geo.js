// Titik acuan default: Jl. Kaliurang KM 6, Pogung Baru, Sleman.
export const ORIGIN = { lat: -7.759, lng: 110.38, label: 'Jl. Kaliurang KM 6, Sleman, Yogyakarta' };

export function haversineKm(a, b) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Koordinat dari jarak (km) dan arah (derajat) terhadap ORIGIN — dipakai seed agar jarak di peta cocok dengan desain.
export function offset(km, bearingDeg) {
  const b = (bearingDeg * Math.PI) / 180;
  return {
    lat: +(ORIGIN.lat + (km * Math.cos(b)) / 111.32).toFixed(6),
    lng: +(ORIGIN.lng + (km * Math.sin(b)) / (111.32 * Math.cos((ORIGIN.lat * Math.PI) / 180))).toFixed(6),
  };
}
