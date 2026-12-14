import { Router } from 'express';
import crypto from 'node:crypto';
import { one, query, tx } from '../db.js';
import { HttpError, PRODUCT_SELECT, VISIBLE, fmtWindow, hydrateCart, partnerOut, toMin, wrap } from '../lib.js';
import { requireAuth, requireConsumer } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth, requireConsumer);

const METHODS = ['qris', 'saldo', 'va', 'tunai'];
const SLOT = /^(\d{2})\.(\d{2}) – (\d{2})\.(\d{2})$/;

export async function newCode(db) {
  for (let i = 0; i < 30; i++) {
    const code = `SIRA-${crypto.randomInt(1000, 10000)}`;
    if (!(await db.one('SELECT 1 FROM orders WHERE code = ?', [code]))) return code;
  }
  return `SIRA-${crypto.randomInt(10000, 100000)}`;
}

// Checkout: satu transaksi atomik — kunci baris produk & saldo, kurangi stok, buat satu order (satu QR) per mitra.
r.post('/', wrap(async (req, res) => {
  const { slot, paymentMethod, bringOwnBag = false } = req.body || {};
  const m = SLOT.exec(String(slot));
  if (!m || toMin(`${m[1]}.${m[2]}`) >= toMin(`${m[3]}.${m[4]}`)) throw new HttpError(400, 'Pilih waktu pengambilan.');
  if (!METHODS.includes(paymentMethod)) throw new HttpError(400, 'Pilih metode pembayaran.');

  const result = await tx(async (db) => {
    const lines = await db.query(
      `SELECT c.qty, p.id, p.partner_id, p.name, p.unit, p.price, p.normal_price, p.stock, p.active, pt.store_open, pt.name AS partner_name, pt.settings
       FROM cart_items c JOIN products p ON p.id = c.product_id JOIN partners pt ON pt.id = p.partner_id
       WHERE c.user_id = ? AND c.selected = 1 ORDER BY p.partner_id, p.id FOR UPDATE OF p`, [req.user.id]);
    if (!lines.length) throw new HttpError(400, 'Pilih minimal satu paket di keranjang.');

    for (const l of lines) {
      if (!l.active || !l.store_open) throw new HttpError(409, `${l.name} sudah tidak tersedia. Perbarui keranjang.`);
      if (l.qty > l.stock) throw new HttpError(409, `Stok ${l.name} tersisa ${l.stock} ${l.unit}. Perbarui keranjang.`);
      const s = typeof l.settings === 'string' ? JSON.parse(l.settings) : l.settings || {};
      if (paymentMethod === 'tunai' && s.acceptCash === false) throw new HttpError(409, `${l.partner_name} tidak menerima pembayaran tunai.`);
    }
    const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const normalTotal = lines.reduce((s, l) => s + l.normal_price * l.qty, 0);

    if (paymentMethod === 'saldo') {
      const upd = await db.query('UPDATE users SET balance = balance - ? WHERE id = ? AND balance >= ?', [total, req.user.id, total]);
      if (upd.affectedRows !== 1) throw new HttpError(402, 'Saldo Sira tidak cukup. Pilih metode lain.');
    }
    const paid = paymentMethod !== 'tunai'; // QRIS/VA disimulasikan lunas (belum ada payment gateway)
    const checkoutId = crypto.randomUUID();
    await db.query('INSERT INTO checkouts (id,user_id,payment_method,payment_status,bring_own_bag,pickup_slot,total,normal_total) VALUES (?,?,?,?,?,?,?,?)',
      [checkoutId, req.user.id, paymentMethod, paid ? 'lunas' : 'bayar_di_mitra', bringOwnBag ? 1 : 0, slot, total, normalTotal]);

    const groups = new Map();
    lines.forEach((l) => groups.set(l.partner_id, [...(groups.get(l.partner_id) || []), l]));
    const created = [];
    for (const [partnerId, items] of groups) {
      const settings = typeof items[0].settings === 'string' ? JSON.parse(items[0].settings) : items[0].settings || {};
      const orderId = crypto.randomUUID();
      const code = await newCode(db);
      const sub = items.reduce((s, l) => s + l.price * l.qty, 0), norm = items.reduce((s, l) => s + l.normal_price * l.qty, 0);
      await db.query(`INSERT INTO orders (id,code,checkout_id,user_id,partner_id,status,pickup_slot,pickup_date,subtotal,normal_subtotal) VALUES (?,?,?,?,?,?,?,CURDATE(),?,?)`,
        [orderId, code, checkoutId, req.user.id, partnerId, settings.autoAccept === false ? 'baru' : 'siap_diambil', slot, sub, norm]);
      for (const l of items) {
        const upd = await db.query('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?', [l.qty, l.id, l.qty]);
        if (upd.affectedRows !== 1) throw new HttpError(409, `Stok ${l.name} baru saja habis.`);
        await db.query('INSERT INTO order_items (order_id,product_id,name,unit,qty,price,normal_price) VALUES (?,?,?,?,?,?,?)', [orderId, l.id, l.name, l.unit, l.qty, l.price, l.normal_price]);
      }
      created.push({ code, partnerId, partnerName: items[0].partner_name, subtotal: sub });
    }
    await db.query('DELETE FROM cart_items WHERE user_id = ? AND selected = 1', [req.user.id]);
    if (bringOwnBag) await db.query('UPDATE users SET eco_points = eco_points + 15 WHERE id = ?', [req.user.id]);
    return { checkoutId, orders: created, totals: { payable: total, normalTotal, saving: normalTotal - total }, ecoBonus: bringOwnBag ? 15 : 0 };
  });
  res.status(201).json(result);
}));

const ORDER_SELECT = `SELECT o.*, pt.name AS partner_name, pt.type AS partner_type, pt.type_label, pt.image_key AS partner_image,
  pt.pickup_start, pt.pickup_end, pt.lat, pt.lng, pt.rating AS partner_rating,
  rv.rating AS rv_rating, rv.comment AS rv_comment
  FROM orders o JOIN partners pt ON pt.id = o.partner_id LEFT JOIN reviews rv ON rv.order_id = o.id`;

export async function attachItems(rows) {
  if (!rows.length) return [];
  const items = await query('SELECT * FROM order_items WHERE order_id IN (?) ORDER BY id', [rows.map((o) => o.id)]);
  return rows.map((o) => orderOut(o, items.filter((i) => i.order_id === o.id)));
}

export function orderOut(o, items) {
  return {
    id: o.id, code: o.code, status: o.status, checkoutId: o.checkout_id,
    pickupSlot: o.pickup_slot, pickupDate: o.pickup_date, window: fmtWindow(o.pickup_start, o.pickup_end),
    note: o.note, subtotal: o.subtotal, normalSubtotal: o.normal_subtotal, saving: o.normal_subtotal - o.subtotal,
    cancelReason: o.cancel_reason, refunded: o.refunded, createdAt: o.created_at, completedAt: o.completed_at,
    partner: { id: o.partner_id, name: o.partner_name, type: o.partner_type, typeLabel: o.type_label, image: o.partner_image, rating: o.partner_rating },
    items: items.map((i) => ({ productId: i.product_id, name: i.name, unit: i.unit, qty: i.qty, price: i.price, normalPrice: i.normal_price })),
    review: o.rv_rating ? { rating: o.rv_rating, comment: o.rv_comment } : null,
  };
}

r.get('/', wrap(async (req, res) => {
  const all = await attachItems(await query(`${ORDER_SELECT} WHERE o.user_id = ? ORDER BY o.created_at DESC, o.code ASC`, [req.user.id]));
  const done = all.filter((o) => o.status === 'selesai');
  const counts = { semua: all.length, selesai: done.length, dibatalkan: all.filter((o) => o.status === 'dibatalkan').length };
  const summary = {
    aktif: all.filter((o) => o.status === 'baru' || o.status === 'siap_diambil').length, selesai: done.length,
    totalSaving: done.reduce((s, o) => s + o.saving, 0),
  };
  const tab = String(req.query.tab || 'semua'), q = String(req.query.q || '').trim().toLowerCase();
  const orders = all.filter((o) => (tab === 'semua' || o.status === tab) && (!q || o.code.toLowerCase().includes(q) || o.partner.name.toLowerCase().includes(q)));
  res.json({ orders, counts, summary });
}));

r.get('/:code', wrap(async (req, res) => {
  const row = await one(`${ORDER_SELECT} WHERE o.code = ? AND o.user_id = ?`, [req.params.code.toUpperCase(), req.user.id]);
  if (!row) throw new HttpError(404, 'Pesanan tidak ditemukan.');
  const [order] = await attachItems([row]);
  const co = await one('SELECT * FROM checkouts WHERE id = ?', [row.checkout_id]);
  const siblings = await query(`SELECT o.code, o.status, pt.name AS partner_name, pt.id AS partner_id FROM orders o JOIN partners pt ON pt.id = o.partner_id WHERE o.checkout_id = ? ORDER BY o.created_at, o.code`, [row.checkout_id]);
  const pt = await one('SELECT * FROM partners WHERE id = ?', [row.partner_id]);
  res.json({
    order, partner: partnerOut(pt),
    checkout: { paymentMethod: co.payment_method, paymentStatus: co.payment_status, bringOwnBag: !!co.bring_own_bag, total: co.total, pickupSlot: co.pickup_slot },
    siblings: siblings.map((s) => ({ code: s.code, status: s.status, partnerName: s.partner_name, partnerId: s.partner_id })),
  });
}));

r.post('/:code/review', wrap(async (req, res) => {
  const rating = Number(req.body?.rating), comment = String(req.body?.comment || '').trim().slice(0, 500);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'Beri bintang 1 sampai 5.');
  await tx(async (db) => {
    const o = await db.one('SELECT id, partner_id, status FROM orders WHERE code = ? AND user_id = ? FOR UPDATE', [req.params.code.toUpperCase(), req.user.id]);
    if (!o) throw new HttpError(404, 'Pesanan tidak ditemukan.');
    if (o.status !== 'selesai') throw new HttpError(409, 'Ulasan hanya untuk pesanan yang sudah selesai.');
    if (await db.one('SELECT 1 FROM reviews WHERE order_id = ?', [o.id])) throw new HttpError(409, 'Pesanan ini sudah diulas.');
    await db.query('INSERT INTO reviews (order_id,user_id,partner_id,rating,comment) VALUES (?,?,?,?,?)', [o.id, req.user.id, o.partner_id, rating, comment]);
    // Rata-rata rating mitra diperbarui secara bertahap dari rating + jumlah ulasan sebelumnya
    await db.query('UPDATE partners SET rating = ROUND((rating * rating_count + ?) / (rating_count + 1), 1), rating_count = rating_count + 1 WHERE id = ?', [rating, o.partner_id]);
  });
  res.status(201).json({ ok: true });
}));

r.post('/:code/reorder', wrap(async (req, res) => {
  const o = await one('SELECT id FROM orders WHERE code = ? AND user_id = ?', [req.params.code.toUpperCase(), req.user.id]);
  if (!o) throw new HttpError(404, 'Pesanan tidak ditemukan.');
  const items = await query('SELECT product_id, qty FROM order_items WHERE order_id = ? AND product_id IS NOT NULL', [o.id]);
  let added = 0;
  for (const it of items) {
    const p = await one(`${PRODUCT_SELECT} WHERE p.id = ? AND ${VISIBLE} AND p.stock > 0`, [it.product_id]);
    if (!p) continue;
    const have = (await one('SELECT qty FROM cart_items WHERE user_id = ? AND product_id = ?', [req.user.id, p.id]))?.qty || 0;
    const qty = Math.min(it.qty, p.stock - have);
    if (qty < 1) continue;
    await query('INSERT INTO cart_items (user_id, product_id, qty, selected) VALUES (?,?,?,1) ON DUPLICATE KEY UPDATE qty = qty + VALUES(qty), selected = 1', [req.user.id, p.id, qty]);
    added += 1;
  }
  res.json({ added, skipped: items.length - added, ...(await hydrateCart(req.user.id)) });
}));

export default r;
