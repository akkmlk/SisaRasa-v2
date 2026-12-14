import { Router } from 'express';
import { one, query } from '../db.js';
import { HttpError, loadUser, partnerOut, userOut, wrap } from '../lib.js';
import { requireAuth, requireConsumer } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth, requireConsumer);
const PREFS = ['Halal', 'Di bawah Rp 15.000', 'Sayur & Buah', 'Roti & Kafe', 'Siap Santap'];
const PHONE = /^\+?[0-9 ()-]{8,20}$/;

r.get('/overview', wrap(async (req, res) => {
  const u = userOut(req.user);
  const imp = await one(`SELECT COALESCE(SUM(oi.qty),0) AS packages, COALESCE(SUM((oi.normal_price - oi.price) * oi.qty),0) AS saving
    FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.user_id = ? AND o.status = 'selesai'`, [u.id]);
  const checks = [u.name, u.email, u.phone, u.address, u.preferences.length];
  const completion = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  const pending = await query(`SELECT o.code, o.completed_at, pt.name AS partner_name, (SELECT name FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS item_name
    FROM orders o JOIN partners pt ON pt.id = o.partner_id LEFT JOIN reviews rv ON rv.order_id = o.id
    WHERE o.user_id = ? AND o.status = 'selesai' AND rv.id IS NULL ORDER BY o.completed_at DESC LIMIT 5`, [u.id]);
  const recent = await query(`SELECT o.code, rv.rating, rv.comment, pt.name AS partner_name, (SELECT name FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS item_name
    FROM reviews rv JOIN orders o ON o.id = rv.order_id JOIN partners pt ON pt.id = o.partner_id WHERE rv.user_id = ? ORDER BY rv.created_at DESC LIMIT 3`, [u.id]);
  const near = await query(`SELECT *, (SELECT COUNT(*) FROM products p WHERE p.partner_id = partners.id AND p.active = 1) AS active_count FROM partners WHERE store_open = 1 ORDER BY distance_km LIMIT 2`);
  res.json({
    user: u, completion,
    impact: { packages: Number(imp.packages), saving: Number(imp.saving), co2Kg: +(Number(imp.packages) * 1.5).toFixed(1) },
    partners: near.map((p) => partnerOut(p, { activePackages: p.active_count, owned: false })),
    reviews: { pending: pending.map((p) => ({ code: p.code, itemName: p.item_name, partnerName: p.partner_name, completedAt: p.completedAt || p.completed_at })), recent: recent.map((x) => ({ code: x.code, rating: x.rating, comment: x.comment, itemName: x.item_name, partnerName: x.partner_name })) },
  });
}));

r.patch('/', wrap(async (req, res) => {
  const b = req.body || {}, sets = [], args = [];
  if (b.name !== undefined) { const n = String(b.name).trim(); if (n.length < 2 || n.length > 80) throw new HttpError(400, 'Nama lengkap harus 2–80 karakter.'); sets.push('name = ?'); args.push(n); }
  if (b.phone !== undefined) { const p = String(b.phone).trim(); if (p && !PHONE.test(p)) throw new HttpError(400, 'Format nomor WhatsApp tidak valid.'); sets.push('phone = ?'); args.push(p); }
  if (b.address !== undefined) { const a = String(b.address).trim(); if (a.length > 255) throw new HttpError(400, 'Alamat terlalu panjang.'); sets.push('address = ?'); args.push(a); }
  if (b.preferences !== undefined) {
    if (!Array.isArray(b.preferences) || b.preferences.some((x) => !PREFS.includes(x))) throw new HttpError(400, 'Preferensi tidak dikenal.');
    sets.push('preferences = ?'); args.push(JSON.stringify([...new Set(b.preferences)]));
  }
  if (!sets.length) throw new HttpError(400, 'Tidak ada perubahan.');
  await query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...args, req.user.id]);
  res.json({ user: userOut(await loadUser(req.user.id)) });
}));

// Satu akun hanya untuk satu peran — Konsumen tidak dapat beralih menjadi Mitra.
r.post('/partner', (_req, _res, next) => next(new HttpError(403, 'Satu akun hanya untuk satu peran. Silakan daftar akun Mitra baru melalui halaman registrasi.')));

export default r;
