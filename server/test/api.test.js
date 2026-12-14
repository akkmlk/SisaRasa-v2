// Uji integrasi terhadap MySQL sungguhan (database sisarasa_test; data di-reset di awal).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

process.env.NODE_ENV = 'test';
process.env.DB_NAME = process.env.TEST_DB_NAME || 'sisarasa_test';
process.env.SEED_DEMO = 'true';
const { app } = await import('../src/index.js');
const { migrate } = await import('../src/migrate.js');
const { resetAll, seedIfEmpty } = await import('../src/seed.js');
const { closePool, query } = await import('../src/db.js');

let server, base;
const tokens = {};
const call = async (method, url, body, who) => {
  const res = await fetch(base + url, {
    method, headers: { 'Content-Type': 'application/json', ...(who && tokens[who] ? { Authorization: `Bearer ${tokens[who]}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
const login = async (who, email, password = 'sisarasa123') => { tokens[who] = (await call('POST', '/auth/login', { email, password })).body.token; };

before(async () => {
  await migrate(); await resetAll(); await seedIfEmpty();
  await new Promise((r) => { server = app.listen(0, () => { base = `http://localhost:${server.address().port}/api`; r(); }); });
  await login('akmal', 'akmal@sisarasa.test'); await login('nadia', 'nadia@sisarasa.test'); await login('rizky', 'rizky@sisarasa.test'); await login('mitra', 'mitra@sisarasa.test');
});
after(async () => { server.close(); await closePool(); });

test('katalog: home, filter, pencarian, produk nonaktif tidak tampil', async () => {
  const home = await call('GET', '/home');
  assert.deepEqual(home.body.sections.map((s) => s.products.length), [4, 4, 4, 4]);
  const warung = await call('GET', '/partners/warung-bu-tini');
  assert.equal(warung.body.products.length, 6); // 7 produk, 1 nonaktif disembunyikan
  assert.ok(!warung.body.products.some((p) => p.id === 21));
  assert.equal((await call('GET', '/products/21')).status, 404);
  const t = await call('GET', '/products?q=' + encodeURIComponent('dimsum surplus'));
  assert.ok(t.body.products.length >= 3 && /dimsum/i.test(t.body.products[0].name));
  assert.ok((await call('GET', '/products?maxPrice=15000')).body.products.every((p) => p.price < 15000));
  assert.equal((await call('GET', "/products?q=" + encodeURIComponent("' OR 1=1 --"))).body.products.length, 0); // aman dari injeksi
});

test('maps: radius menyaring produk dan mengurutkan berdasarkan jarak', async () => {
  const near = await call('GET', '/nearby?radius=0.5');
  assert.ok(near.body.products.length > 0 && near.body.products.every((p) => p.distanceKm <= 0.5));
  const wide = await call('GET', '/nearby?radius=15');
  assert.ok(wide.body.products.length > near.body.products.length);
  assert.deepEqual(wide.body.products.map((p) => p.distanceKm), [...wide.body.products.map((p) => p.distanceKm)].sort((a, b) => a - b));
  assert.ok(wide.body.counts.Semua === wide.body.products.length);
  const murah = await call('GET', '/nearby?radius=2&category=murah');
  assert.ok(murah.body.products.every((p) => p.price < 15000));
});

test('auth: validasi, duplikat, login, sesi, dan pemisahan ketat Konsumen vs Mitra', async () => {
  assert.equal((await call('POST', '/auth/register', { name: 'A', email: 'x', password: '1' })).status, 400);
  assert.equal((await call('POST', '/auth/register', { name: 'Tester Lama', email: 'lama@example.com', password: 'rahasia123', role: 'Mahasiswa' })).status, 400);
  const reg = await call('POST', '/auth/register', { name: 'Tester Baru', email: 'Baru@Example.com', password: 'rahasia123' });
  assert.equal(reg.status, 201); assert.equal(reg.body.user.email, 'baru@example.com'); assert.equal(reg.body.user.role, 'Konsumen'); assert.equal(reg.body.user.partnerId, null); assert.equal(reg.body.user.balance, 65000);
  // Pendaftaran Mitra wajib menyertakan data usaha lengkap dalam satu tahap
  assert.equal((await call('POST', '/auth/register', { name: 'Calon Usaha', email: 'mitra-baru@example.com', password: 'rahasia123', role: 'Mitra' })).status, 400);
  assert.equal((await call('POST', '/auth/register', { name: 'Calon Usaha', email: 'mitra-baru@example.com', password: 'rahasia123', role: 'Mitra', partnerName: 'Dapur Berkah', partnerType: 'Katering', partnerPhone: '+62 812-9999-8888', partnerAddress: 'Pendek' })).status, 400);
  const regMitra = await call('POST', '/auth/register', {
    name: 'Calon Usaha', email: 'mitra-baru@example.com', password: 'rahasia123', role: 'Mitra',
    partnerName: 'Dapur Berkah', partnerType: 'Katering', partnerPhone: '+62 812-9999-8888', partnerAddress: 'Jl. Kaliurang KM 7 No. 12, Sleman',
  });
  assert.equal(regMitra.status, 201); assert.equal(regMitra.body.user.role, 'Mitra'); assert.ok(regMitra.body.user.partnerId); assert.equal(regMitra.body.user.balance, 0);
  tokens.mitraBaru = regMitra.body.token;
  assert.equal((await call('GET', '/mitra/dashboard', null, 'mitraBaru')).status, 200); // langsung bisa akses dashboard mitra
  assert.equal((await call('POST', '/auth/register', { name: 'Tester', email: 'baru@example.com', password: 'rahasia123' })).status, 409);
  assert.equal((await call('POST', '/auth/login', { email: 'baru@example.com', password: 'salah-banget' })).status, 401);
  assert.equal((await call('GET', '/cart')).status, 401);
  // Pemisahan akses ketat: Konsumen ditolak di endpoint Mitra, Mitra ditolak di endpoint Konsumen
  assert.equal((await call('GET', '/mitra/dashboard', null, 'akmal')).status, 403);
  assert.equal((await call('GET', '/cart', null, 'mitra')).status, 403);
  assert.equal((await call('GET', '/orders', null, 'mitra')).status, 403);
  assert.equal((await call('GET', '/me/overview', null, 'mitra')).status, 403);
});

test('checkout multi-mitra: satu order + satu kode per mitra, stok & saldo atomik', async () => {
  await call('POST', '/cart/items', { productId: 17 }, 'nadia'); // Warung Bu Tini
  await call('POST', '/cart/items', { productId: 13, qty: 2 }, 'nadia'); // Katering Melati
  assert.equal((await call('PATCH', '/cart/items/13', { qty: 99 }, 'nadia')).status, 409);
  const co = await call('POST', '/orders', { slot: '17.00 – 18.00', paymentMethod: 'saldo', bringOwnBag: true }, 'nadia');
  assert.equal(co.status, 201); assert.equal(co.body.orders.length, 2);
  assert.ok(co.body.orders.every((o) => /^SIRA-\d{4,5}$/.test(o.code)));
  assert.equal(co.body.totals.payable, 12000 + 20000);
  const me = (await call('GET', '/auth/me', null, 'nadia')).body.user;
  assert.equal(me.balance, 65000 - 32000); assert.equal(me.ecoPoints, 15);
  assert.equal((await call('GET', '/products/17')).body.product.stock, 4);
  const detail = await call('GET', `/orders/${co.body.orders[0].code}`, null, 'nadia');
  assert.equal(detail.body.siblings.length, 2); assert.equal(detail.body.order.status, 'siap_diambil');
  assert.equal((await call('GET', `/orders/${co.body.orders[0].code}`, null, 'rizky')).status, 404); // bukan pemilik
  assert.equal((await call('POST', '/orders', { slot: '17.00 – 18.00', paymentMethod: 'qris' }, 'nadia')).status, 400); // keranjang kosong
});

test('stok terakhir diperebutkan dua pembeli: hanya satu yang berhasil', async () => {
  await query('UPDATE products SET stock = 1 WHERE id = 8');
  await call('POST', '/cart/items', { productId: 8 }, 'akmal'); await call('POST', '/cart/items', { productId: 8 }, 'rizky');
  await call('POST', '/cart/select', { selected: false }, 'akmal'); await call('PATCH', '/cart/items/8', { selected: true }, 'akmal');
  await call('POST', '/cart/select', { selected: false }, 'rizky'); await call('PATCH', '/cart/items/8', { selected: true }, 'rizky');
  const [a, b] = await Promise.all(['akmal', 'rizky'].map((w) => call('POST', '/orders', { slot: '17.00 – 18.00', paymentMethod: 'qris' }, w)));
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  assert.equal((await query('SELECT stock FROM products WHERE id = 8'))[0].stock, 0);
  await call('DELETE', '/cart', null, 'akmal'); await call('DELETE', '/cart', null, 'rizky');
});

test('pesanan pembeli: daftar, tab, hitungan, ulasan, pesan lagi', async () => {
  const all = await call('GET', '/orders', null, 'akmal');
  assert.ok(all.body.counts.selesai >= 2 && all.body.counts.dibatalkan === 1);
  const sel = await call('GET', '/orders?tab=selesai', null, 'akmal');
  assert.ok(sel.body.orders.every((o) => o.status === 'selesai'));
  assert.equal((await call('GET', '/orders?q=melati', null, 'akmal')).body.orders[0].code, 'SIRA-8190');
  const rating0 = (await query("SELECT rating, rating_count FROM partners WHERE id='kenanga-bakery'"))[0];
  assert.equal((await call('POST', '/orders/SIRA-8304/review', { rating: 6 }, 'akmal')).status, 400);
  assert.equal((await call('POST', '/orders/SIRA-8421/review', { rating: 5 }, 'akmal')).status, 409); // belum selesai
  assert.equal((await call('POST', '/orders/SIRA-8304/review', { rating: 4, comment: 'Enak' }, 'akmal')).status, 201);
  assert.equal((await call('POST', '/orders/SIRA-8304/review', { rating: 4 }, 'akmal')).status, 409); // sudah diulas
  const rating1 = (await query("SELECT rating, rating_count FROM partners WHERE id='kenanga-bakery'"))[0];
  assert.equal(rating1.rating_count, rating0.rating_count + 1);
  const re = await call('POST', '/orders/SIRA-8190/reorder', null, 'akmal');
  assert.equal(re.body.added, 1); assert.equal(re.body.items[0].productId, 6);
  await call('DELETE', '/cart', null, 'akmal');
});

test('profil konsumen: ringkasan, ubah data, validasi, tidak bisa upgrade ke mitra', async () => {
  const ov = await call('GET', '/me/overview', null, 'akmal');
  assert.ok(ov.body.impact.packages >= 2 && ov.body.completion === 100);
  assert.equal((await call('PATCH', '/me', { phone: 'abc' }, 'akmal')).status, 400);
  assert.equal((await call('PATCH', '/me', { preferences: ['Racun'] }, 'akmal')).status, 400);
  const up = await call('PATCH', '/me', { phone: '+62 812-0000-1111', preferences: ['Halal'] }, 'rizky');
  assert.equal(up.body.user.phone, '+62 812-0000-1111');
  // Satu akun = satu peran: Konsumen tidak bisa daftar/beralih jadi Mitra lewat akun yang sama
  assert.equal((await call('POST', '/me/partner', { name: 'Toko Uji Coba', type: 'Ritel', address: 'Jl. Contoh No. 1, Sleman' }, 'rizky')).status, 403);
});

test('mitra: dashboard, antrian, siapkan, scan, serah terima → saldo mitra bertambah', async () => {
  const d = await call('GET', '/mitra/dashboard', null, 'mitra');
  assert.equal(d.status, 200); assert.equal(d.body.week.length, 7); assert.ok(d.body.kpi.orders.waiting >= 3);
  assert.equal(d.body.kpi.stock.products, 6);
  const q = await call('GET', '/mitra/orders?tab=aktif', null, 'mitra');
  assert.ok(q.body.orders.some((o) => o.code === 'SIRA-8421') && q.body.counts.aktif >= 3);
  assert.equal((await call('POST', '/mitra/orders/SIRA-8424/ready', null, 'mitra')).status, 200);
  assert.equal((await call('POST', '/mitra/orders/SIRA-8424/ready', null, 'mitra')).status, 409);
  assert.equal((await call('POST', '/mitra/scan', { code: 'bukan-kode' }, 'mitra')).status, 400);
  assert.equal((await call('POST', '/mitra/scan', { code: 'SIRA-8422' }, 'mitra')).status, 404); // QR milik mitra lain
  const sc = await call('POST', '/mitra/scan', { code: 'sira-8421' }, 'mitra');
  assert.equal(sc.status, 200); assert.equal(sc.body.order.buyer.name, 'Akmal Pratama'); assert.equal(sc.body.order.payment.bag, true);
  const bal0 = (await query("SELECT balance FROM partners WHERE id='warung-bu-tini'"))[0].balance;
  assert.equal((await call('POST', '/mitra/orders/SIRA-8421/handover', null, 'mitra')).status, 200);
  assert.equal((await query("SELECT balance FROM partners WHERE id='warung-bu-tini'"))[0].balance, bal0 + 14000);
  assert.equal((await call('POST', '/mitra/orders/SIRA-8421/handover', null, 'mitra')).status, 409); // tidak bisa dua kali
  assert.equal((await call('POST', '/mitra/scan', { code: 'SIRA-8421' }, 'mitra')).status, 409);
  // pembayaran tunai: saldo mitra tidak bertambah
  const bal1 = (await query("SELECT balance FROM partners WHERE id='warung-bu-tini'"))[0].balance;
  await call('POST', '/mitra/orders/SIRA-8429/handover', null, 'mitra');
  assert.equal((await query("SELECT balance FROM partners WHERE id='warung-bu-tini'"))[0].balance, bal1);
  assert.equal((await call('GET', '/orders/SIRA-8421', null, 'akmal')).body.order.status, 'selesai');
});

test('mitra: batalkan pesanan → stok kembali dan dana dikembalikan', async () => {
  await call('POST', '/cart/items', { productId: 1 }, 'rizky');
  const co = await call('POST', '/orders', { slot: '17.00 – 18.00', paymentMethod: 'saldo' }, 'rizky');
  const code = co.body.orders[0].code;
  const before = { stock: (await query('SELECT stock FROM products WHERE id=1'))[0].stock, bal: (await call('GET', '/auth/me', null, 'rizky')).body.user.balance };
  assert.equal((await call('POST', `/mitra/orders/${code}/cancel`, { reason: 'Stok habis' }, 'mitra')).status, 200);
  assert.equal((await query('SELECT stock FROM products WHERE id=1'))[0].stock, before.stock + 1);
  assert.equal((await call('GET', '/auth/me', null, 'rizky')).body.user.balance, before.bal + 14000);
  const o = (await call('GET', `/orders/${code}`, null, 'rizky')).body.order;
  assert.equal(o.status, 'dibatalkan'); assert.equal(o.refunded, 14000);
  assert.equal((await call('POST', `/mitra/orders/${code}/cancel`, {}, 'mitra')).status, 409);
});

test('mitra: produk — validasi harga/jam/stok, tambah, edit, nonaktifkan', async () => {
  const ok = { name: 'Paket Uji Surplus', menuCategory: 'Nasi & Lauk', description: 'Enak', normalPrice: 30000, price: 12000, stock: 5, unit: 'porsi', pickupStart: '17.00', pickupEnd: '19.30', active: true };
  assert.equal((await call('POST', '/mitra/products', { ...ok, price: 30000 }, 'mitra')).status, 400); // surplus harus lebih murah
  assert.equal((await call('POST', '/mitra/products', { ...ok, pickupStart: '20.00' }, 'mitra')).status, 400);
  assert.equal((await call('POST', '/mitra/products', { ...ok, stock: -1 }, 'mitra')).status, 400);
  assert.equal((await call('POST', '/mitra/products', { ...ok, imageUrl: '/etc/passwd' }, 'mitra')).status, 400);
  const c = await call('POST', '/mitra/products', ok, 'mitra');
  assert.equal(c.status, 201); assert.equal(c.body.discountPercent, 60);
  assert.equal((await call('GET', `/products/${c.body.id}`)).body.product.name, 'Paket Uji Surplus');
  assert.equal((await call('PATCH', `/mitra/products/${c.body.id}`, { stock: 2 }, 'mitra')).status, 200);
  const list = await call('GET', '/mitra/products?filter=menipis', null, 'mitra');
  assert.ok(list.body.products.some((p) => p.id === c.body.id));
  await call('PATCH', `/mitra/products/${c.body.id}`, { active: false }, 'mitra');
  assert.equal((await call('GET', `/products/${c.body.id}`)).status, 404); // nonaktif → hilang dari pembeli
  assert.equal((await call('PATCH', '/mitra/products/1', { stock: 1 }, 'nadia')).status, 403); // mitra lain/bukan mitra
});

test('mitra: pengaturan, rekening, penarikan saldo, unggah foto', async () => {
  const s = await call('PATCH', '/mitra/settings', { autoAccept: false, storeOpen: true }, 'mitra');
  assert.equal(s.body.partner.settings.autoAccept, false);
  await call('POST', '/cart/items', { productId: 10 }, 'nadia');
  const co = await call('POST', '/orders', { slot: '17.00 – 18.00', paymentMethod: 'qris' }, 'nadia');
  assert.equal((await call('GET', `/orders/${co.body.orders[0].code}`, null, 'nadia')).body.order.status, 'baru'); // auto-terima mati
  await call('PATCH', '/mitra/settings', { autoAccept: true, acceptCash: false }, 'mitra');
  await call('POST', '/cart/items', { productId: 10 }, 'nadia');
  assert.equal((await call('POST', '/orders', { slot: '17.00 – 18.00', paymentMethod: 'tunai' }, 'nadia')).status, 409); // tunai ditolak mitra
  await call('PATCH', '/mitra/settings', { acceptCash: true }, 'mitra');
  assert.equal((await call('POST', '/mitra/withdraw', { amount: 500 }, 'mitra')).status, 400);
  assert.equal((await call('POST', '/mitra/withdraw', { amount: 999999999 }, 'mitra')).status, 409);
  const w = await call('POST', '/mitra/withdraw', { amount: 100000 }, 'mitra');
  assert.equal(w.status, 201); assert.equal(w.body.partner.bank.account, '•••• 4821');
  assert.equal((await query("SELECT COUNT(*) n FROM withdrawals"))[0].n, 1);
  assert.equal((await call('PATCH', '/mitra/profile', { pickupStart: '20.00', pickupEnd: '19.00' }, 'mitra')).status, 400);
  // unggah: berkas palsu berekstensi gambar ditolak; PNG asli diterima
  const fd = (bytes, type) => { const f = new FormData(); f.append('file', new Blob([bytes], { type }), 'x.png'); return f; };
  const post = (f) => fetch(base + '/mitra/uploads', { method: 'POST', headers: { Authorization: `Bearer ${tokens.mitra}` }, body: f }).then(async (r) => ({ status: r.status, body: await r.json() }));
  assert.equal((await post(fd(Buffer.from('<?php echo 1;'), 'image/png'))).status, 400);
  assert.equal((await post(fd(Buffer.from('hello'), 'text/plain'))).status, 400);
  const png = await post(fd(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]), 'image/png'));
  assert.equal(png.status, 201); assert.match(png.body.url, /^\/uploads\/[0-9a-f-]{36}\.png$/);
  fs.unlinkSync(path.join(process.cwd(), png.body.url.replace('/uploads/', 'uploads/')));
});
