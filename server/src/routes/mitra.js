import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { one, query, tx } from '../db.js';
import { DEFAULT_SETTINGS } from '../seed.js';
import { HttpError, PRODUCT_SELECT, discountOf, jakartaNow, partnerOut, productOut, toMin, wrap } from '../lib.js';
import { attachItems } from './orders.js';
import { requireAuth, requirePartner } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth, requirePartner);

const UPLOAD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const CATEGORIES = ['Nasi & Lauk', 'Sayur & Rumahan', 'Kue & Camilan'];
const UNITS = ['porsi', 'paket', 'box', 'keranjang', 'platter'];
const TIME = /^([01]\d|2[0-3])\.[0-5]\d$/;
const TYPES = ['Restoran', 'Katering', 'Ritel', 'Rumah Tangga', 'Pasar'];
const settingsOf = (pt) => ({ ...DEFAULT_SETTINGS, ...(typeof pt.settings === 'string' ? JSON.parse(pt.settings) : pt.settings || {}) });
const int = (v) => (Number.isInteger(Number(v)) && v !== '' && v !== null ? Number(v) : NaN);

/* ---------- Unggah foto ---------- */
const upload = multer({
  storage: multer.diskStorage({ destination: UPLOAD_DIR, filename: (_q, f, cb) => cb(null, `${crypto.randomUUID()}${f.mimetype === 'image/png' ? '.png' : '.jpg'}`) }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_q, f, cb) => (['image/jpeg', 'image/png'].includes(f.mimetype) ? cb(null, true) : cb(new HttpError(400, 'Format foto harus JPG atau PNG.'))),
});
r.post('/uploads', (req, res, next) => upload.single('file')(req, res, (err) => {
  if (err) return next(err.code === 'LIMIT_FILE_SIZE' ? new HttpError(400, 'Ukuran foto maksimal 5 MB.') : err);
  if (!req.file) return next(new HttpError(400, 'Pilih foto terlebih dahulu.'));
  // Periksa isi file (magic bytes), bukan hanya tipe yang dikirim klien.
  const head = Buffer.alloc(4); const fd = fs.openSync(req.file.path, 'r'); fs.readSync(fd, head, 0, 4, 0); fs.closeSync(fd);
  const ok = (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) || (head[0] === 0x89 && head.toString('latin1', 1, 4) === 'PNG');
  if (!ok) { fs.unlinkSync(req.file.path); return next(new HttpError(400, 'Berkas bukan gambar JPG/PNG yang valid.')); }
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
}));

/* ---------- Dashboard ---------- */
r.get('/dashboard', wrap(async (req, res) => {
  const pid = req.partner.id;
  const c = (sql, a = []) => one(sql, [pid, ...a]);
  const today = await c(`SELECT COUNT(*) n FROM orders WHERE partner_id = ? AND DATE(created_at) = CURDATE() AND status <> 'dibatalkan'`);
  const yday = await c(`SELECT COUNT(*) n FROM orders WHERE partner_id = ? AND DATE(created_at) = CURDATE() - INTERVAL 1 DAY AND status <> 'dibatalkan'`);
  const waiting = await c(`SELECT COUNT(*) n FROM orders WHERE partner_id = ? AND status IN ('baru','siap_diambil')`);
  const revToday = await c(`SELECT COALESCE(SUM(subtotal),0) v FROM orders WHERE partner_id = ? AND status = 'selesai' AND DATE(completed_at) = CURDATE()`);
  const rev7 = await c(`SELECT COALESCE(SUM(subtotal),0) v FROM orders WHERE partner_id = ? AND status = 'selesai' AND DATE(completed_at) > CURDATE() - INTERVAL 7 DAY`);
  const revPrev7 = await c(`SELECT COALESCE(SUM(subtotal),0) v FROM orders WHERE partner_id = ? AND status = 'selesai' AND DATE(completed_at) <= CURDATE() - INTERVAL 7 DAY AND DATE(completed_at) > CURDATE() - INTERVAL 14 DAY`);
  const stock = await c(`SELECT COUNT(*) n, COALESCE(SUM(stock),0) total, COALESCE(SUM(stock <= 3),0) low FROM products WHERE partner_id = ? AND active = 1`);
  const lowList = (await query(`${PRODUCT_SELECT} WHERE p.partner_id = ? AND p.active = 1 ORDER BY p.stock, p.id LIMIT 3`, [pid])).map(productOut);
  const days = await query(`SELECT DATE_FORMAT(DATE(o.completed_at), '%Y-%m-%d') d, SUM(oi.qty) q FROM orders o JOIN order_items oi ON oi.order_id = o.id
    WHERE o.partner_id = ? AND o.status = 'selesai' AND DATE(o.completed_at) > CURDATE() - INTERVAL 7 DAY GROUP BY d`, [pid]);
  const now = jakartaNow();
  const week = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(`${now.date}T12:00:00+07:00`); dt.setDate(dt.getDate() - (6 - i));
    const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(dt);
    return { date: iso, label: new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short' }).format(dt), packages: Number(days.find((x) => x.d === iso)?.q || 0) };
  });
  const pendingRows = await query(`SELECT o.*, pt.name AS partner_name, pt.type AS partner_type, pt.type_label, pt.image_key AS partner_image, pt.pickup_start, pt.pickup_end, pt.lat, pt.lng, pt.rating AS partner_rating,
      NULL AS rv_rating, NULL AS rv_comment, u.name AS buyer_name, u.phone AS buyer_phone, ck.payment_method, ck.payment_status, ck.bring_own_bag
    FROM orders o JOIN partners pt ON pt.id = o.partner_id JOIN users u ON u.id = o.user_id JOIN checkouts ck ON ck.id = o.checkout_id
    WHERE o.partner_id = ? AND o.status IN ('baru','siap_diambil') ORDER BY o.pickup_slot, o.created_at LIMIT 3`, [pid]);
  const pending = (await attachItems(pendingRows)).map((o, i) => ({ ...o, buyer: { name: pendingRows[i].buyer_name, phone: pendingRows[i].buyer_phone }, payment: { method: pendingRows[i].payment_method, status: pendingRows[i].payment_status, bag: !!pendingRows[i].bring_own_bag } }));
  const inWindow = now.minutes >= toMin(req.partner.pickup_start) && now.minutes <= toMin(req.partner.pickup_end);
  res.json({
    partner: partnerOut(req.partner), today: now.date,
    kpi: {
      orders: { today: today.n, deltaPct: yday.n ? Math.round(((today.n - yday.n) / yday.n) * 100) : null, waiting: waiting.n },
      revenue: { today: Number(revToday.v), week: Number(rev7.v), deltaPct: Number(revPrev7.v) ? Math.round(((Number(rev7.v) - Number(revPrev7.v)) / Number(revPrev7.v)) * 100) : null },
      stock: { products: stock.n, total: Number(stock.total), low: Number(stock.low) },
      rating: { value: req.partner.rating, count: req.partner.rating_count },
    },
    pending, lowStock: lowList, week, weekPackages: week.reduce((s, d) => s + d.packages, 0),
    session: { live: inWindow, window: `${req.partner.pickup_start} – ${req.partner.pickup_end}`, waiting: waiting.n },
  });
}));

/* ---------- Produk ---------- */
function parseProduct(b, partner, current = {}) {
  const v = { ...current };
  const pick = (k) => b[k] !== undefined;
  if (pick('name')) { v.name = String(b.name).trim(); if (v.name.length < 3 || v.name.length > 160) throw new HttpError(400, 'Nama paket 3–160 karakter.'); }
  if (pick('menuCategory')) { if (!CATEGORIES.includes(b.menuCategory)) throw new HttpError(400, 'Kategori produk tidak dikenal.'); v.menu_category = b.menuCategory; }
  if (pick('description')) { v.description = String(b.description).trim().slice(0, 1000); }
  if (pick('unit')) { if (!UNITS.includes(b.unit)) throw new HttpError(400, 'Satuan tidak dikenal.'); v.unit = b.unit; }
  if (pick('normalPrice')) { v.normal_price = int(b.normalPrice); }
  if (pick('price')) { v.price = int(b.price); }
  if (pick('stock')) { v.stock = int(b.stock); }
  if (pick('pickupStart')) v.pickup_start = String(b.pickupStart);
  if (pick('pickupEnd')) v.pickup_end = String(b.pickupEnd);
  if (pick('active')) v.active = b.active ? 1 : 0;
  if (pick('imageUrl')) {
    if (b.imageUrl && !/^\/uploads\/[0-9a-f-]{36}\.(jpg|png)$/.test(b.imageUrl)) throw new HttpError(400, 'Foto tidak valid.');
    v.image_url = b.imageUrl || null;
  }
  if (!(v.price > 0) || !(v.normal_price > 0)) throw new HttpError(400, 'Isi harga normal dan harga surplus dengan angka.');
  if (v.price >= v.normal_price) throw new HttpError(400, 'Harga surplus harus lebih murah dari harga normal.');
  if (v.normal_price > 10000000) throw new HttpError(400, 'Harga terlalu besar.');
  if (!Number.isInteger(v.stock) || v.stock < 0 || v.stock > 999) throw new HttpError(400, 'Stok harus 0–999.');
  if (!TIME.test(v.pickup_start) || !TIME.test(v.pickup_end) || toMin(v.pickup_start) >= toMin(v.pickup_end)) throw new HttpError(400, 'Jam ambil tidak valid (mulai harus sebelum batas).');
  return v;
}
const productDefaults = (pt) => ({ unit: 'porsi', menu_category: 'Nasi & Lauk', description: '', pickup_start: pt.pickup_start, pickup_end: pt.pickup_end, active: 1, image_key: pt.image_key, image_url: null });

r.get('/products', wrap(async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const rows = await query(`${PRODUCT_SELECT} WHERE p.partner_id = ? ORDER BY p.active DESC, p.id`, [req.partner.id]);
  const sold = await query(`SELECT oi.product_id id, SUM(oi.qty) n FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.partner_id = ? AND o.status <> 'dibatalkan' AND DATE(o.created_at) = CURDATE() GROUP BY oi.product_id`, [req.partner.id]);
  const all = rows.map((x) => ({ ...productOut(x), soldToday: Number(sold.find((s) => s.id === x.id)?.n || 0), low: !!x.active && x.stock <= 3 }));
  const counts = { semua: all.length, aktif: all.filter((p) => p.active).length, menipis: all.filter((p) => p.low).length, nonaktif: all.filter((p) => !p.active).length };
  const filter = String(req.query.filter || 'semua');
  const list = all.filter((p) => (filter === 'semua' || (filter === 'aktif' && p.active) || (filter === 'menipis' && p.low) || (filter === 'nonaktif' && !p.active)) && (!q || p.name.toLowerCase().includes(q)));
  res.json({ products: list, counts, partner: partnerOut(req.partner) });
}));

r.get('/products/:id', wrap(async (req, res) => {
  const row = await one(`${PRODUCT_SELECT} WHERE p.id = ? AND p.partner_id = ?`, [Number(req.params.id) || 0, req.partner.id]);
  if (!row) throw new HttpError(404, 'Produk tidak ditemukan.');
  res.json({ product: productOut(row) });
}));

r.post('/products', wrap(async (req, res) => {
  const v = parseProduct(req.body || {}, req.partner, productDefaults(req.partner));
  if (!v.name) throw new HttpError(400, 'Nama paket wajib diisi.');
  const out = await query(`INSERT INTO products (partner_id,name,price,normal_price,stock,unit,pickup_start,pickup_end,menu_category,image_key,image_url,description,active) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [req.partner.id, v.name, v.price, v.normal_price, v.stock, v.unit, v.pickup_start, v.pickup_end, v.menu_category, v.image_key, v.image_url, v.description, v.active]);
  res.status(201).json({ id: out.insertId, discountPercent: discountOf(v.price, v.normal_price) });
}));

r.patch('/products/:id', wrap(async (req, res) => {
  const cur = await one('SELECT * FROM products WHERE id = ? AND partner_id = ?', [Number(req.params.id) || 0, req.partner.id]);
  if (!cur) throw new HttpError(404, 'Produk tidak ditemukan.');
  const v = parseProduct(req.body || {}, req.partner, cur);
  await query(`UPDATE products SET name=?, price=?, normal_price=?, stock=?, unit=?, pickup_start=?, pickup_end=?, menu_category=?, image_url=?, description=?, active=? WHERE id=?`,
    [v.name, v.price, v.normal_price, v.stock, v.unit, v.pickup_start, v.pickup_end, v.menu_category, v.image_url, v.description, v.active, cur.id]);
  res.json({ ok: true });
}));

/* ---------- Pesanan ---------- */
const MORDER = `SELECT o.*, pt.name AS partner_name, pt.type AS partner_type, pt.type_label, pt.image_key AS partner_image, pt.pickup_start, pt.pickup_end, pt.lat, pt.lng, pt.rating AS partner_rating,
  rv.rating AS rv_rating, rv.comment AS rv_comment, u.name AS buyer_name, u.phone AS buyer_phone, u.role AS buyer_role,
  ck.payment_method, ck.payment_status, ck.bring_own_bag
  FROM orders o JOIN partners pt ON pt.id = o.partner_id JOIN users u ON u.id = o.user_id JOIN checkouts ck ON ck.id = o.checkout_id LEFT JOIN reviews rv ON rv.order_id = o.id`;
async function mOrders(where, args) {
  const rows = await query(`${MORDER} ${where}`, args);
  return (await attachItems(rows)).map((o, i) => ({ ...o, buyer: { name: rows[i].buyer_name, phone: rows[i].buyer_phone, role: rows[i].buyer_role }, payment: { method: rows[i].payment_method, status: rows[i].payment_status, bag: !!rows[i].bring_own_bag } }));
}

r.get('/orders', wrap(async (req, res) => {
  const pid = req.partner.id, tab = String(req.query.tab || 'aktif'), q = String(req.query.q || '').trim().toLowerCase();
  const todayAll = await mOrders(`WHERE o.partner_id = ? AND (o.pickup_date = CURDATE() OR o.status IN ('baru','siap_diambil')) ORDER BY o.pickup_slot, o.created_at`, [pid]);
  const act = todayAll.filter((o) => o.status === 'baru' || o.status === 'siap_diambil');
  const done = todayAll.filter((o) => o.status === 'selesai' && String(o.pickupDate).length);
  const canc = todayAll.filter((o) => o.status === 'dibatalkan');
  const pool = tab === 'selesai' ? done : tab === 'dibatalkan' ? canc : act;
  const orders = pool.filter((o) => !q || o.code.toLowerCase().includes(q) || o.buyer.name.toLowerCase().includes(q));
  const bySlot = new Map();
  act.forEach((o) => { const s = bySlot.get(o.pickupSlot) || { slot: o.pickupSlot, buyers: 0, packages: 0 }; s.buyers += 1; s.packages += o.items.reduce((a, i) => a + i.qty, 0); bySlot.set(o.pickupSlot, s); });
  res.json({
    orders, counts: { aktif: act.length, selesai: done.length, dibatalkan: canc.length },
    summary: { baru: act.filter((o) => o.status === 'baru').length, siap: act.filter((o) => o.status === 'siap_diambil').length, selesaiToday: done.length, selesaiValue: done.reduce((s, o) => s + o.subtotal, 0) },
    schedule: [...bySlot.values()],
  });
}));

const findOrder = async (db, code, partnerId, lock = false) => db.one(`SELECT o.*, ck.payment_status FROM orders o JOIN checkouts ck ON ck.id = o.checkout_id WHERE o.code = ? AND o.partner_id = ?${lock ? ' FOR UPDATE' : ''}`, [String(code).toUpperCase(), partnerId]);
const dbOf = { query, one };

r.post('/orders/:code/ready', wrap(async (req, res) => {
  const o = await findOrder(dbOf, req.params.code, req.partner.id);
  if (!o) throw new HttpError(404, 'Pesanan tidak ditemukan.');
  const upd = await query(`UPDATE orders SET status = 'siap_diambil' WHERE id = ? AND status = 'baru'`, [o.id]);
  if (upd.affectedRows !== 1) throw new HttpError(409, 'Pesanan ini tidak dalam status baru.');
  res.json({ ok: true });
}));

r.post('/orders/:code/cancel', wrap(async (req, res) => {
  const reason = String(req.body?.reason || 'Dibatalkan oleh mitra.').trim().slice(0, 255);
  await tx(async (db) => {
    const o = await findOrder(db, req.params.code, req.partner.id, true);
    if (!o) throw new HttpError(404, 'Pesanan tidak ditemukan.');
    if (o.status !== 'baru' && o.status !== 'siap_diambil') throw new HttpError(409, 'Pesanan ini tidak bisa dibatalkan.');
    const items = await db.query('SELECT product_id, qty FROM order_items WHERE order_id = ?', [o.id]);
    for (const i of items) if (i.product_id) await db.query('UPDATE products SET stock = stock + ? WHERE id = ?', [i.qty, i.product_id]);
    const refund = o.payment_status === 'lunas' ? o.subtotal : 0;
    if (refund) await db.query('UPDATE users SET balance = balance + ? WHERE id = ?', [refund, o.user_id]); // dana kembali ke Saldo Sira
    await db.query(`UPDATE orders SET status = 'dibatalkan', cancel_reason = ?, refunded = ? WHERE id = ?`, [reason, refund, o.id]);
  });
  res.json({ ok: true });
}));

r.post('/scan', wrap(async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!/^SIRA-\d{4,6}$/.test(code)) throw new HttpError(400, 'Format kode tidak valid. Contoh: SIRA-8421');
  const [order] = await mOrders('WHERE o.code = ? AND o.partner_id = ?', [code, req.partner.id]);
  if (!order) throw new HttpError(404, 'Kode tidak ditemukan untuk toko ini.');
  if (order.status === 'selesai') throw new HttpError(409, 'Pesanan ini sudah diambil sebelumnya.');
  if (order.status === 'dibatalkan') throw new HttpError(409, 'Pesanan ini sudah dibatalkan.');
  res.json({ order });
}));

r.post('/orders/:code/handover', wrap(async (req, res) => {
  await tx(async (db) => {
    const o = await findOrder(db, req.params.code, req.partner.id, true);
    if (!o) throw new HttpError(404, 'Pesanan tidak ditemukan.');
    if (o.status === 'selesai') throw new HttpError(409, 'Pesanan ini sudah diambil sebelumnya.');
    if (o.status === 'dibatalkan') throw new HttpError(409, 'Pesanan ini sudah dibatalkan.');
    const upd = await db.query(`UPDATE orders SET status = 'selesai', completed_at = NOW() WHERE id = ? AND status IN ('baru','siap_diambil')`, [o.id]);
    if (upd.affectedRows !== 1) throw new HttpError(409, 'Status pesanan berubah. Muat ulang.');
    // Pembayaran non-tunai masuk saldo mitra saat paket diserahkan; tunai diterima langsung di kasir.
    if (o.payment_status === 'lunas') await db.query('UPDATE partners SET balance = balance + ? WHERE id = ?', [o.subtotal, req.partner.id]);
  });
  res.json({ ok: true });
}));

r.get('/scans/today', wrap(async (req, res) => {
  const rows = await query(`SELECT o.code, o.completed_at, u.name AS buyer, (SELECT CONCAT(oi.qty, 'x ', oi.name) FROM order_items oi WHERE oi.order_id = o.id ORDER BY oi.id LIMIT 1) AS item
    FROM orders o JOIN users u ON u.id = o.user_id WHERE o.partner_id = ? AND o.status = 'selesai' AND DATE(o.completed_at) = CURDATE() ORDER BY o.completed_at DESC`, [req.partner.id]);
  res.json({ count: rows.length, recent: rows.slice(0, 5).map((x) => ({ code: x.code, buyer: x.buyer, item: x.item, at: x.completed_at })) });
}));

/* ---------- Profil & pengaturan toko ---------- */
const profileOut = (pt) => ({
  ...partnerOut(pt), settings: settingsOf(pt), balance: pt.balance,
  bank: { name: pt.bank_name, account: pt.bank_account ? `•••• ${pt.bank_account.slice(-4)}` : '', holder: pt.bank_holder, set: !!pt.bank_account },
});

r.get('/profile', wrap(async (req, res) => res.json({ partner: profileOut(req.partner) })));

r.patch('/profile', wrap(async (req, res) => {
  const b = req.body || {}, sets = [], args = [];
  if (b.fullName !== undefined) { const n = String(b.fullName).trim(); if (n.length < 3 || n.length > 160) throw new HttpError(400, 'Nama usaha 3–160 karakter.'); sets.push('full_name = ?', 'name = ?'); args.push(n, n.split(',')[0].trim().slice(0, 100)); }
  if (b.type !== undefined) { if (!TYPES.includes(b.type)) throw new HttpError(400, 'Kategori penyedia tidak dikenal.'); sets.push('type = ?', 'type_label = ?'); args.push(b.type, b.type); }
  if (b.phone !== undefined) { const p = String(b.phone).trim(); if (p && !/^\+?[0-9 ()-]{8,20}$/.test(p)) throw new HttpError(400, 'Format nomor tidak valid.'); sets.push('phone = ?'); args.push(p); }
  if (b.address !== undefined) { const a = String(b.address).trim(); if (a.length < 5 || a.length > 255) throw new HttpError(400, 'Alamat 5–255 karakter.'); sets.push('address = ?'); args.push(a); }
  const ps = b.pickupStart ?? req.partner.pickup_start, pe = b.pickupEnd ?? req.partner.pickup_end;
  if (b.pickupStart !== undefined || b.pickupEnd !== undefined) {
    if (!TIME.test(ps) || !TIME.test(pe) || toMin(ps) >= toMin(pe)) throw new HttpError(400, 'Jam pengambilan tidak valid.');
    sets.push('pickup_start = ?', 'pickup_end = ?'); args.push(ps, pe);
  }
  if (!sets.length) throw new HttpError(400, 'Tidak ada perubahan.');
  await query(`UPDATE partners SET ${sets.join(', ')} WHERE id = ?`, [...args, req.partner.id]);
  res.json({ partner: profileOut(await one('SELECT * FROM partners WHERE id = ?', [req.partner.id])) });
}));

r.patch('/settings', wrap(async (req, res) => {
  const b = req.body || {}, next = settingsOf(req.partner);
  for (const k of Object.keys(DEFAULT_SETTINGS)) if (typeof b[k] === 'boolean') next[k] = b[k];
  const open = typeof b.storeOpen === 'boolean' ? (b.storeOpen ? 1 : 0) : req.partner.store_open;
  await query('UPDATE partners SET settings = ?, store_open = ? WHERE id = ?', [JSON.stringify(next), open, req.partner.id]);
  res.json({ partner: profileOut(await one('SELECT * FROM partners WHERE id = ?', [req.partner.id])) });
}));

r.patch('/bank', wrap(async (req, res) => {
  const b = req.body || {}, name = String(b.name || '').trim(), account = String(b.account || '').replace(/\s/g, ''), holder = String(b.holder || '').trim();
  if (name.length < 2 || name.length > 40) throw new HttpError(400, 'Isi nama bank.');
  if (!/^\d{6,20}$/.test(account)) throw new HttpError(400, 'Nomor rekening 6–20 digit.');
  if (holder.length < 2 || holder.length > 80) throw new HttpError(400, 'Isi nama pemilik rekening.');
  await query('UPDATE partners SET bank_name = ?, bank_account = ?, bank_holder = ? WHERE id = ?', [name, account, holder, req.partner.id]);
  res.json({ partner: profileOut(await one('SELECT * FROM partners WHERE id = ?', [req.partner.id])) });
}));

r.post('/withdraw', wrap(async (req, res) => {
  const amount = int(req.body?.amount);
  if (!req.partner.bank_account) throw new HttpError(400, 'Atur rekening pencairan terlebih dahulu.');
  if (!Number.isInteger(amount) || amount < 10000) throw new HttpError(400, 'Penarikan minimal Rp 10.000.');
  await tx(async (db) => {
    const upd = await db.query('UPDATE partners SET balance = balance - ? WHERE id = ? AND balance >= ?', [amount, req.partner.id, amount]);
    if (upd.affectedRows !== 1) throw new HttpError(409, 'Saldo tidak cukup.');
    await db.query('INSERT INTO withdrawals (partner_id, amount) VALUES (?,?)', [req.partner.id, amount]);
  });
  res.status(201).json({ partner: profileOut(await one('SELECT * FROM partners WHERE id = ?', [req.partner.id])) });
}));

export default r;
