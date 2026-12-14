import { query } from './db.js';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const discountOf = (price, normal) => Math.round((1 - price / normal) * 100);
export const fmtWindow = (a, b) => `${a} – ${b}`;
const json = (v, d) => (v == null ? d : typeof v === 'string' ? JSON.parse(v) : v);

// Produk + ringkasan mitra (kolom partner_* dari join)
export const PRODUCT_SELECT = `SELECT p.*, pt.name AS partner_name, pt.type AS partner_type, pt.rating AS partner_rating,
  pt.distance_km, pt.image_key AS partner_image, pt.lat AS partner_lat, pt.lng AS partner_lng
  FROM products p JOIN partners pt ON pt.id = p.partner_id`;
export const VISIBLE = 'p.active = 1 AND pt.store_open = 1';

export function productOut(r) {
  return {
    id: r.id, partnerId: r.partner_id, name: r.name, price: r.price, normalPrice: r.normal_price,
    stock: r.stock, unit: r.unit, pickup: fmtWindow(r.pickup_start, r.pickup_end), pickupStart: r.pickup_start, pickupEnd: r.pickup_end,
    rating: r.rating, ratingCount: r.rating_count, savedCount: r.saved_count, menuCategory: r.menu_category,
    image: r.image_key, imageUrl: r.image_url, description: r.description, active: !!r.active,
    discountPercent: discountOf(r.price, r.normal_price), foodKg: 0.6, co2Kg: 1.5,
    partner: r.partner_name && {
      id: r.partner_id, name: r.partner_name, type: r.partner_type, rating: r.partner_rating,
      distanceKm: r.distance_km, image: r.partner_image, lat: r.partner_lat, lng: r.partner_lng,
    },
  };
}

export function partnerOut(r, extra = {}) {
  return {
    id: r.id, name: r.name, fullName: r.full_name, type: r.type, typeLabel: r.type_label, verified: !!r.verified,
    rating: r.rating, ratingCount: r.rating_count, distanceKm: r.distance_km, walkMin: r.walk_min,
    pickup: fmtWindow(r.pickup_start, r.pickup_end), pickupStart: r.pickup_start, pickupEnd: r.pickup_end,
    address: r.address, about: r.about, phone: r.phone, image: r.image_key, lat: r.lat, lng: r.lng,
    storeOpen: !!r.store_open, teaser: json(r.teaser, null), ...extra,
  };
}

export const userOut = (u) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone, address: u.address,
  preferences: json(u.preferences, []), balance: u.balance, ecoPoints: u.eco_points, partnerId: u.partner_id || null,
});

export async function loadUser(id) {
  const [u] = await query('SELECT u.*, pt.id AS partner_id FROM users u LEFT JOIN partners pt ON pt.owner_user_id = u.id WHERE u.id = ?', [id]);
  return u || null;
}

export function summarize(items) {
  const sel = items.filter((i) => i.selected);
  const normalTotal = sel.reduce((s, i) => s + i.product.normalPrice * i.qty, 0);
  const payable = sel.reduce((s, i) => s + i.product.price * i.qty, 0);
  return {
    count: sel.reduce((s, i) => s + i.qty, 0), selectedLines: sel.length, totalLines: items.length,
    partnerCount: new Set(items.map((i) => i.product.partnerId)).size,
    normalTotal, payable, saving: normalTotal - payable,
    savingPercent: normalTotal ? Math.round(((normalTotal - payable) / normalTotal) * 100) : 0,
    foodKg: +sel.reduce((s, i) => s + i.product.foodKg * i.qty, 0).toFixed(1),
    co2Kg: +sel.reduce((s, i) => s + i.product.co2Kg * i.qty, 0).toFixed(1),
  };
}

export async function hydrateCart(userId) {
  const rows = await query(`${PRODUCT_SELECT} JOIN cart_items c ON c.product_id = p.id WHERE c.user_id = ? AND ${VISIBLE} ORDER BY c.added_at, p.id`.replace('SELECT p.*', 'SELECT c.qty AS c_qty, c.selected AS c_selected, p.*'), [userId]);
  const items = rows.map((r) => ({ productId: r.id, qty: r.c_qty, selected: !!r.c_selected, product: productOut(r) }));
  return { items, summary: summarize(items) };
}

// Waktu WIB saat ini sebagai menit sejak 00:00 dan tanggal ISO
export function jakartaNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: (Number(p.hour) % 24) * 60 + Number(p.minute) };
}
export const toMin = (s) => { const [h, m] = s.split('.').map(Number); return h * 60 + m; };
