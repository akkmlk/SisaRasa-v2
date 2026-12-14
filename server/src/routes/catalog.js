import { Router } from 'express';
import { query, one } from '../db.js';
import { ORIGIN, haversineKm } from '../geo.js';
import { HttpError, PRODUCT_SELECT, VISIBLE, partnerOut, productOut, wrap } from '../lib.js';

const r = Router();
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s<>]/g, ' ');
const STOP = new Set(['di', 'dan', 'ke', 'yang', 'rp', 'bawah']);

const SECTIONS = [
  { key: 'semua', title: 'Semua Produk', subtitle: 'Pilihan paket surplus segar siap diselamatkan hari ini', icon: 'sparkles', link: { label: 'Lihat semua', to: '/cari' }, ids: [1, 2, 3, 4] },
  { key: 'sekitar', title: 'Di Sekitar Kamu', subtitle: 'Tersedia dalam radius 2 km dari Jl. Kaliurang KM 6, Sleman', icon: 'map-pin', link: { label: 'Buka di Maps', to: '/maps' }, ids: [5, 6, 7, 8] },
  { key: 'disuka', title: 'Paling Disuka', subtitle: 'Menu surplus favorit dengan ulasan tertinggi dari komunitas Sira', icon: 'heart', link: { label: 'Lihat semua', to: '/cari' }, ids: [9, 10, 11, 12] },
  { key: 'murah', title: 'Di Bawah Rp 15.000', subtitle: 'Akses makanan bergizi & terjangkau khusus untuk mahasiswa dan masyarakat', icon: 'tag', link: { label: 'Lihat semua', to: '/cari?maxPrice=15000' }, ids: [13, 14, 15, 16] },
];
const NEARBY_PARTNERS = ['warung-bu-tini', 'kenanga-bakery', 'katering-melati', 'dapur-ibu-ratna', 'pasar-kranggan'];
const TRENDING = ['nasi kotak katering', 'paket roti sore', 'nasi ayam bakar', 'dimsum surplus', 'sayur segar pasar', 'ayam geprek', 'lauk rumahan', 'di bawah Rp 15.000', 'buah potong'];

const matchCategory = (p, c) => !c || c === 'Semua' || (c === 'Roti & Kafe' ? p.menuCategory === 'Kue & Camilan' : p.partner.type === c);

function score(p, q) {
  if (!q) return 1;
  if (/di bawah rp\s*15\.?000|< ?15rb/.test(q.toLowerCase())) return p.price < 15000 ? 1 : 0;
  const hay = norm(`${p.name} ${p.description} ${p.menuCategory} ${p.partner.name} ${p.partner.type}`);
  const words = norm(q).split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w)); // kata 1–2 huruf terlalu longgar
  return words.filter((w) => hay.includes(w)).length;
}

const stockStats = async () => (await one(`SELECT COALESCE(SUM(oi.qty),0) AS saved FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status='selesai'`)).saved;

r.get('/home', wrap(async (req, res) => {
  const { category } = req.query;
  const rows = (await query(`${PRODUCT_SELECT} WHERE ${VISIBLE}`)).map(productOut);
  const byId = new Map(rows.map((p) => [p.id, p]));
  const sections = SECTIONS.map(({ ids, ...s }) => ({ ...s, products: ids.map((id) => byId.get(id)).filter((p) => p && matchCategory(p, category)) }));
  const pts = await query(`SELECT pt.*, (SELECT COUNT(*) FROM products p WHERE p.partner_id = pt.id AND p.active = 1) AS active_count FROM partners pt WHERE pt.id IN (?) AND pt.store_open = 1`, [NEARBY_PARTNERS]);
  const partners = NEARBY_PARTNERS.map((id) => pts.find((x) => x.id === id)).filter(Boolean)
    .filter((pt) => !category || category === 'Semua' || pt.type === category || (category === 'Roti & Kafe' && rows.some((p) => p.partnerId === pt.id && p.menuCategory === 'Kue & Camilan')))
    .map((pt) => partnerOut(pt, { activePackages: pt.active_count }));
  res.json({ stats: { saved: `${Number(await stockStats()).toLocaleString('id-ID')}+`, partners: `${(await one('SELECT COUNT(*) n FROM partners WHERE store_open=1')).n}+`, discount: 's/d 70%' }, sections, partners });
}));

r.get('/products', wrap(async (req, res) => {
  const { q = '', category, maxPrice, partnerId, sort } = req.query;
  const where = [VISIBLE], args = [];
  if (partnerId) { where.push('p.partner_id = ?'); args.push(String(partnerId)); }
  if (Number(maxPrice) > 0) { where.push('p.price < ?'); args.push(Number(maxPrice)); }
  let list = (await query(`${PRODUCT_SELECT} WHERE ${where.join(' AND ')}`, args)).map(productOut)
    .filter((p) => matchCategory(p, category)).map((p) => [p, score(p, String(q))]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([p]) => p);
  const sorters = {
    hemat: (a, b) => b.discountPercent - a.discountPercent, murah: (a, b) => a.price - b.price,
    disuka: (a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount, dekat: (a, b) => a.partner.distanceKm - b.partner.distanceKm,
  };
  if (sorters[sort]) list = [...list].sort(sorters[sort]);
  res.json({ products: list });
}));

r.get('/products/:id', wrap(async (req, res) => {
  const row = await one(`${PRODUCT_SELECT} WHERE p.id = ? AND ${VISIBLE}`, [Number(req.params.id) || 0]);
  if (!row) throw new HttpError(404, 'Produk tidak ditemukan.');
  res.json({ product: productOut(row) });
}));

r.get('/partners/:id', wrap(async (req, res) => {
  const pt = await one('SELECT * FROM partners WHERE id = ?', [req.params.id]);
  if (!pt) throw new HttpError(404, 'Mitra tidak ditemukan.');
  const products = (await query(`${PRODUCT_SELECT} WHERE p.partner_id = ? AND ${VISIBLE} ORDER BY p.id`, [pt.id])).map(productOut);
  res.json({ partner: partnerOut(pt, { activePackages: products.length }), products });
}));

r.get('/search/discovery', wrap(async (_req, res) => {
  const ids = ['warung-bu-tini', 'kenanga-bakery', 'katering-melati', 'pasar-kranggan'];
  const pts = await query('SELECT * FROM partners WHERE id IN (?) AND store_open = 1', [ids]);
  const quick = (await query(`${PRODUCT_SELECT} WHERE ${VISIBLE} AND p.id IN (13,14,15)`)).map(productOut);
  res.json({ trending: TRENDING, partners: ids.map((id) => pts.find((x) => x.id === id)).filter(Boolean).map((p) => partnerOut(p)), quickPicks: [13, 14, 15].map((id) => quick.find((p) => p.id === id)).filter(Boolean) });
}));

// Peta: produk dalam radius dari titik pengguna, jarak dihitung dari koordinat mitra.
r.get('/nearby', wrap(async (req, res) => {
  const lat = Number(req.query.lat), lng = Number(req.query.lng);
  const origin = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : ORIGIN;
  const radiusKm = Math.min(50, Math.max(0.1, Number(req.query.radius) || 2));
  const q = String(req.query.q || ''), category = String(req.query.category || 'Semua');
  const rows = await query(`${PRODUCT_SELECT} WHERE ${VISIBLE} AND p.stock > 0`);
  const inRadius = rows.map((x) => ({ ...productOut(x), distanceKm: +haversineKm(origin, { lat: x.partner_lat, lng: x.partner_lng }).toFixed(2) }))
    .filter((p) => p.distanceKm <= radiusKm && score(p, q) > 0).sort((a, b) => a.distanceKm - b.distanceKm);
  const counts = {
    Semua: inRadius.length, murah: inRadius.filter((p) => p.price < 15000).length,
    Restoran: inRadius.filter((p) => p.partner.type === 'Restoran').length, Katering: inRadius.filter((p) => p.partner.type === 'Katering').length, Pasar: inRadius.filter((p) => p.partner.type === 'Pasar').length,
  };
  const products = inRadius.filter((p) => (category === 'murah' ? p.price < 15000 : matchCategory(p, category)));
  const markers = new Map();
  for (const p of products) {
    const m = markers.get(p.partnerId) || { id: p.partnerId, name: p.partner.name, type: p.partner.type, lat: p.partner.lat, lng: p.partner.lng, distanceKm: p.distanceKm, count: 0, from: p.price };
    m.count += 1; m.from = Math.min(m.from, p.price); markers.set(p.partnerId, m);
  }
  res.json({ origin: { ...origin, label: origin === ORIGIN ? ORIGIN.label : 'Lokasi kamu' }, radiusKm, counts, products, markers: [...markers.values()] });
}));

export default r;
