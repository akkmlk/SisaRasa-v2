import 'dotenv/config';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { closePool, one, query } from './db.js';
import { migrate } from './migrate.js';
import { offset } from './geo.js';

export const DEFAULT_SETTINGS = { notifyNewOrder: true, autoAccept: true, lowStockAlert: true, acceptCash: true, showBagBadge: true, autoCloseWhenEmpty: false };
export const DEMO_PASSWORD = 'sisarasa123';

// [id, nama, tipe, label, rating, ulasan, jarakKm, arah°, jalanMnt, jam, foto, aktif, alamat, tentang, teaser?]
const PARTNERS = [
  ['warung-bu-tini', 'Warung Bu Tini', 'Restoran', 'Restoran', 4.9, 840, 0.6, 20, 3, '17.00', '19.30', 'nasi', 'Jl. Kaliurang KM 6,2 No. 18, Pogung Baru, Sleman', 'Menyediakan surplus masakan rumahan segar setiap sore.', 'Warung Bu Tini, Jl. Kaliurang', { distance: '0.6 km · Ambil 17.00 – 19.30', from: 12000, discount: 60 }],
  ['kenanga-bakery', 'Kenanga Bakery', 'Ritel', 'Ritel & Roti', 4.8, 520, 0.9, 100, 11, '18.00', '20.30', 'bakery', 'Jl. Pogung Lor, Pogung, Sleman', 'Roti dan pastry artisan hari ini, dijual hemat menjelang tutup.', 'Kenanga Artisan Bakery, Pogung', { distance: '0.9 km · Ambil 18.00 – 20.30', from: 14000, discount: 65 }],
  ['katering-melati', 'Katering Melati', 'Katering', 'Katering', 4.9, 410, 0.5, 200, 6, '17.00', '19.30', 'nasi', 'Jl. Gejayan, Condongcatur, Sleman', 'Nasi kotak dan bento sisa pesanan katering, masih segar dan higienis.', 'Dapur Katering Melati, Gejayan', { distance: '1.1 km · Ambil 16.30 – 19.00', from: 10000, discount: 58 }],
  ['dapur-ibu-ratna', 'Dapur Ibu Ratna', 'Rumah Tangga', 'Rumah Tangga', 5.0, 160, 0.3, 300, 4, '16.00', '19.00', 'nasi', 'Perumahan Kaliurang Asri, Sleman', 'Masakan rumahan berlebih dari dapur keluarga.', null],
  ['pasar-kranggan', 'Pasar Kranggan', 'Pasar', 'Pasar Tradisional', 4.8, 380, 0.4, 160, 5, '15.00', '18.00', 'produce', 'Jl. Poncowinatan, Kranggan, Yogyakarta', 'Sayur dan buah segar dari lapak pasar yang tersisa di sore hari.', null, { distance: '0.4 km · Ambil 15.00 – 18.00', from: 8000, discount: 50 }],
  ['dimsum-cak-aris', 'Dimsum Cak Aris', 'Katering', 'Katering', 4.9, 290, 0.8, 60, 10, '16.30', '19.00', 'dimsum', 'Jl. Kaliurang KM 5, Sleman', 'Dimsum mentai dan mie pangsit sisa produksi harian.', null],
  ['kopi-roti-senja', 'Kopi & Roti Senja', 'Restoran', 'Restoran', 4.9, 210, 1.2, 250, 15, '19.00', '21.00', 'bakery', 'Jl. Affandi, Caturtunggal, Sleman', 'Pastry dan kopi dingin menjelang tutup kafe.', null],
  ['kedai-wonton-jogja', 'Kedai Wonton Jogja', 'Restoran', 'Restoran', 4.7, 175, 1.0, 330, 12, '17.00', '20.00', 'dimsum', 'Jl. Colombo, Depok, Sleman', 'Dimsum dan wonton hangat sisa jualan sore.', null],
  ['lapak-bu-sri', 'Lapak Bu Sri', 'Pasar', 'Pasar Tradisional', 4.8, 230, 0.4, 130, 5, '15.00', '18.00', 'produce', 'Pasar Kranggan, Yogyakarta', 'Sayur dipetik pagi ini, dijual hemat sebelum pasar tutup.', 'Pasar Kranggan — Lapak Bu Sri'],
  ['roti-sari-rasa', 'Roti Sari Rasa', 'Ritel', 'Ritel', 4.8, 140, 0.8, 220, 10, '18.00', '20.00', 'bakery', 'Jl. Kaliurang KM 4,5, Sleman', 'Roti manis harian dengan harga surplus.', null],
  ['roti-kotabaru', 'Roti Kotabaru', 'Ritel', 'Ritel & Roti', 4.7, 95, 5.2, 170, 62, '18.30', '20.30', 'bakery', 'Jl. Suroto, Kotabaru, Yogyakarta', 'Roti dan kue klasik Kotabaru sisa produksi hari ini.', null],
  ['warung-bantul', 'Warung Makan Bu Retno', 'Restoran', 'Restoran', 4.6, 60, 9.4, 190, 112, '17.00', '20.00', 'nasi', 'Jl. Bantul, Bantul, Yogyakarta', 'Masakan Jawa rumahan sisa jualan hari ini.', null],
];

// [id, mitra, nama, harga, normal, stok, satuan, mulai, selesai, rating, ulasan, diselamatkan, kategori, foto, deskripsi, aktif]
const PRODUCTS = [
  [1, 'warung-bu-tini', 'Paket Nasi Ayam Bakar Madu + Lalapan', 14000, 35000, 4, 'porsi', '17.00', '19.30', 4.9, 320, 180, 'Nasi & Lauk', 'nasi', 'Nasi hangat + Ayam bakar madu + Sambal terasi + Timun & selada segar.'],
  [2, 'kenanga-bakery', 'Paket Roti Sore Assorted (Croissant & Brioche)', 16500, 48000, 3, 'box', '18.00', '20.30', 4.8, 260, 140, 'Kue & Camilan', 'bakery', 'Croissant dan brioche hasil panggang pagi, dikemas dalam satu box.'],
  [3, 'dimsum-cak-aris', 'Box Dimsum Mentai & Mie Pangsit Surplus', 18000, 40000, 6, 'box', '16.30', '19.00', 4.9, 190, 120, 'Nasi & Lauk', 'dimsum', 'Dimsum mentai dan mie pangsit dalam satu box.'],
  [4, 'lapak-bu-sri', 'Keranjang Sayur & Buah Segar Harian', 12000, 24000, 7, 'keranjang', '15.00', '18.00', 4.8, 230, 150, 'Sayur & Rumahan', 'produce', 'Sayur dipetik pagi ini dan buah segar pilihan.'],
  [5, 'dapur-ibu-ratna', 'Paket Lauk Rumahan: Sayur Asem & Tempe Bacem', 10000, 22000, 5, 'paket', '16.00', '18.30', 4.9, 150, 90, 'Sayur & Rumahan', 'nasi', 'Sayur asem segar dengan tempe bacem khas rumahan.'],
  [6, 'katering-melati', 'Nasi Bento Ayam Suwir Kemangi & Telur Balado', 13500, 32000, 6, 'porsi', '17.30', '19.30', 4.8, 210, 110, 'Nasi & Lauk', 'nasi', 'Nasi bento ayam suwir kemangi dengan telur balado.'],
  [7, 'kopi-roti-senja', 'Pastry Surprise Box (3 pcs) + Cold Brew', 19000, 48000, 5, 'box', '19.00', '21.00', 4.9, 120, 70, 'Kue & Camilan', 'bakery', 'Tiga pastry pilihan barista plus satu cold brew.'],
  [8, 'kedai-wonton-jogja', 'Paket Dimsum Ayam Udang (Isi 6) Hangat', 15000, 30000, 8, 'paket', '17.00', '20.00', 4.7, 175, 95, 'Nasi & Lauk', 'dimsum', 'Enam dimsum ayam udang, dikukus menjelang tutup.'],
  [9, 'kenanga-bakery', 'Artisan Croissant & Pain au Chocolat Box', 17500, 50000, 3, 'box', '18.00', '20.30', 5.0, 300, 210, 'Kue & Camilan', 'bakery', 'Croissant dan pain au chocolat artisan dalam satu box.'],
  [10, 'warung-bu-tini', 'Nasi Liwet Ayam Bakar & Sambal Terasi', 14000, 35000, 5, 'porsi', '17.00', '19.30', 4.9, 260, 160, 'Nasi & Lauk', 'nasi', 'Nasi liwet gurih, ayam bakar, dan sambal terasi.'],
  [11, 'dimsum-cak-aris', 'Dimsum Mentai Party Platter (Isi 8)', 21000, 50000, 4, 'platter', '16.30', '19.00', 4.9, 180, 100, 'Nasi & Lauk', 'dimsum', 'Delapan dimsum mentai untuk dinikmati bersama.'],
  [12, 'pasar-kranggan', 'Paket Buah Potong & Sayur Organik Segar', 11500, 24000, 6, 'paket', '15.00', '18.00', 4.9, 140, 85, 'Sayur & Rumahan', 'produce', 'Buah potong dan sayur organik segar dari pasar.'],
  [13, 'katering-melati', 'Nasi Kotak Ayam Geprek & Sayur Capcay', 10000, 28000, 8, 'porsi', '17.00', '19.30', 4.9, 240, 170, 'Nasi & Lauk', 'nasi', 'Nasi kotak ayam geprek dengan capcay sayur.'],
  [14, 'roti-sari-rasa', 'Paket 3 Roti Manis Cokelat & Keju Sore', 9500, 30000, 6, 'paket', '18.00', '20.00', 4.8, 110, 80, 'Kue & Camilan', 'bakery', 'Tiga roti manis isi cokelat dan keju.'],
  [15, 'lapak-bu-sri', 'Paket Masak Sop & Lauk Tahu Tempe Segar', 8000, 20000, 7, 'paket', '15.00', '18.00', 4.8, 130, 90, 'Sayur & Rumahan', 'produce', 'Sayur sop dan lauk tahu tempe segar, siap dimasak.'],
  [16, 'dapur-ibu-ratna', 'Mie Goreng Jawa & Telur Dadar Rumahan', 12500, 28000, 5, 'porsi', '16.30', '19.00', 4.9, 105, 60, 'Nasi & Lauk', 'dimsum', 'Mie goreng Jawa dengan telur dadar rumahan.'],
  [17, 'warung-bu-tini', 'Nasi Ayam Suwir Kemangi & Telur Balado', 12000, 28000, 5, 'porsi', '17.00', '19.30', 4.8, 210, 110, 'Nasi & Lauk', 'nasi', 'Nasi pulen + Ayam suwir kemangi pedas manis + Telur balado + Lalapan.'],
  [18, 'warung-bu-tini', 'Paket Lauk Rumahan: Sayur Asem & Tempe Bacem', 9500, 24000, 3, 'paket', '16.00', '18.30', 4.9, 150, 90, 'Sayur & Rumahan', 'nasi', 'Sayur asem segar + Tempe bacem + Tahu goreng + Sambal bajak rumahan.'],
  [19, 'warung-bu-tini', 'Paket Kue Tradisional & Roti Sore (Isi 5)', 11000, 28000, 2, 'box', '17.30', '19.30', 4.8, 195, 120, 'Kue & Camilan', 'bakery', 'Assorted jajanan pasar & roti hangat buatan dapur pagi ini.'],
  [20, 'warung-bu-tini', 'Nasi Liwet Ayam Goreng Lengkuas', 13500, 32000, 3, 'porsi', '17.00', '19.30', 4.8, 90, 40, 'Nasi & Lauk', 'nasi', 'Nasi liwet gurih dengan ayam goreng lengkuas dan lalapan.'],
  [21, 'warung-bu-tini', 'Box Dimsum Ayam Udang Hangat (Isi 6)', 15000, 34000, 2, 'box', '17.00', '19.30', 4.7, 60, 30, 'Nasi & Lauk', 'dimsum', 'Enam dimsum ayam udang, dikukus hangat.', 0],
  [22, 'roti-kotabaru', 'Paket Roti Klasik Kotabaru (Isi 4)', 14000, 36000, 5, 'paket', '18.30', '20.30', 4.7, 60, 30, 'Kue & Camilan', 'bakery', 'Roti klasik Kotabaru sisa produksi hari ini.'],
  [23, 'warung-bantul', 'Nasi Gudeg Komplit Bu Retno', 15000, 32000, 4, 'porsi', '17.00', '20.00', 4.6, 40, 20, 'Nasi & Lauk', 'nasi', 'Gudeg, ayam opor, telur, dan krecek.'],
];

export async function seedCatalog() {
  for (const [id, name, type, label, rating, count, km, bearing, walk, ps, pe, img, address, about, fullName, teaser] of PARTNERS) {
    const { lat, lng } = offset(km, bearing);
    await query(
      `INSERT INTO partners (id,name,full_name,type,type_label,rating,rating_count,distance_km,walk_min,pickup_start,pickup_end,address,about,image_key,lat,lng,settings,teaser)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, name, fullName || name, type, label, rating, count, km, walk, ps, pe, address, about, img, lat, lng, JSON.stringify(DEFAULT_SETTINGS), teaser ? JSON.stringify(teaser) : null],
    );
  }
  // teaser untuk Pasar Kranggan ada di indeks ke-16 (parameter terpisah di data di atas)
  await query('UPDATE partners SET teaser = ? WHERE id = ?', [JSON.stringify({ distance: '0.4 km · Ambil 15.00 – 18.00', from: 8000, discount: 50 }), 'pasar-kranggan']);
  for (const [id, pid, name, price, normal, stock, unit, ps, pe, rating, count, saved, cat, img, desc, active = 1] of PRODUCTS) {
    await query(
      `INSERT INTO products (id,partner_id,name,price,normal_price,stock,unit,pickup_start,pickup_end,rating,rating_count,saved_count,menu_category,image_key,description,active)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, pid, name, price, normal, stock, unit, ps, pe, rating, count, saved, cat, img, desc, active],
    );
  }
}

const uid = () => crypto.randomUUID();

export async function seedDemo() {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const mk = async (name, email, role, phone, address = '', balance = 65000, prefs = []) => {
    const id = uid();
    await query('INSERT INTO users (id,name,email,password_hash,role,phone,address,preferences,balance) VALUES (?,?,?,?,?,?,?,?,?)', [id, name, email, hash, role, phone, address, JSON.stringify(prefs), balance]);
    return id;
  };
  const akmal = await mk('Akmal Pratama', 'akmal@sisarasa.test', 'Konsumen', '+62 812-3456-7890', 'Jl. Kaliurang KM 6, Pogung Baru, Sleman, DI Yogyakarta', 65000, ['Halal', 'Di bawah Rp 15.000', 'Sayur & Buah', 'Roti & Kafe', 'Siap Santap']);
  const nadia = await mk('Nadia Kusuma', 'nadia@sisarasa.test', 'Konsumen', '+62 856-9012-3344');
  const rizky = await mk('Rizky Hidayat', 'rizky@sisarasa.test', 'Konsumen', '+62 821-7788-1122');
  const sri = await mk('Sri Hartini', 'mitra@sisarasa.test', 'Mitra', '+62 813-2211-9090', 'Jl. Kaliurang KM 6,2 No. 18, Sleman', 0);
  await query(`UPDATE partners SET owner_user_id=?, phone='+62 813-2211-9090', balance=1420000, bank_name='BCA', bank_account='0123454821', bank_holder='Sri Hartini' WHERE id='warung-bu-tini'`, [sri]);

  let code = 8421;
  const nextCode = () => `SIRA-${code++}`;
  async function order({ buyer, partner, status = 'siap_diambil', slot, items, pay = 'qris', bag = false, note = '', createdAt = 'NOW', completedAt = null, reason = null, refunded = 0, orderCode, checkoutId, today = true, date }) {
    const co = checkoutId || uid();
    const sub = items.reduce((s, i) => s + i.price * i.qty, 0), norm = items.reduce((s, i) => s + i.normal * i.qty, 0);
    const when = createdAt === 'NOW' ? new Date() : new Date(createdAt);
    if (!checkoutId) {
      await query('INSERT INTO checkouts (id,user_id,payment_method,payment_status,bring_own_bag,pickup_slot,total,normal_total,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
        [co, buyer, pay, pay === 'tunai' ? 'bayar_di_mitra' : 'lunas', bag ? 1 : 0, slot, sub, norm, when]);
    }
    const oid = uid();
    await query('INSERT INTO orders (id,code,checkout_id,user_id,partner_id,status,pickup_slot,pickup_date,note,subtotal,normal_subtotal,cancel_reason,refunded,created_at,completed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [oid, orderCode || nextCode(), co, buyer, partner, status, slot, date || when, note, sub, norm, reason, refunded, when, completedAt ? new Date(completedAt) : null]);
    for (const i of items) await query('INSERT INTO order_items (order_id,product_id,name,unit,qty,price,normal_price) VALUES (?,?,?,?,?,?,?)', [oid, i.pid, i.name, i.unit, i.qty, i.price, i.normal]);
    return { oid, co };
  }
  const it = (pid, name, unit, qty, price, normal) => ({ pid, name, unit, qty, price, normal });

  // Pesanan contoh sesuai layar "04 - Pesanan" (satu checkout, tiga mitra → tiga QR)
  const first = await order({ buyer: akmal, partner: 'warung-bu-tini', slot: '17.00 – 18.00', bag: true, note: 'Tanpa sambal terpisah', items: [it(1, 'Paket Nasi Ayam Bakar Madu + Lalapan', 'porsi', 1, 14000, 35000)] });
  await order({ buyer: akmal, partner: 'kenanga-bakery', slot: '17.00 – 18.00', checkoutId: first.co, items: [it(2, 'Paket Roti Sore Assorted (Croissant & Brioche)', 'box', 1, 15500, 37000)] });
  await order({ buyer: akmal, partner: 'lapak-bu-sri', slot: '17.00 – 18.00', checkoutId: first.co, items: [it(15, 'Paket Masak Sop & Lauk Tahu Tempe Segar', 'paket', 1, 8000, 18000)] });
  await query('UPDATE checkouts SET total=37500, normal_total=90000 WHERE id=?', [first.co]);
  await order({ buyer: akmal, partner: 'kenanga-bakery', status: 'selesai', slot: '18.00 – 19.00', orderCode: 'SIRA-8304', createdAt: '2026-05-15T10:30:00+07:00', completedAt: '2026-05-15T18:45:00+07:00', date: '2026-05-15', items: [it(2, 'Paket Roti Sore Assorted — Croissant & Brioche (4 pcs)', 'box', 1, 16500, 48000)] });
  const s2 = await order({ buyer: akmal, partner: 'katering-melati', status: 'selesai', slot: '17.00 – 18.00', orderCode: 'SIRA-8190', createdAt: '2026-05-12T09:10:00+07:00', completedAt: '2026-05-12T17:50:00+07:00', date: '2026-05-12', items: [it(6, 'Nasi Bento Ayam Suwir Kemangi & Telur Balado', 'porsi', 1, 10000, 28000)] });
  await query('INSERT INTO reviews (order_id,user_id,partner_id,rating,comment,created_at) VALUES (?,?,?,?,?,?)', [s2.oid, akmal, 'katering-melati', 5, 'Hangat, porsi pas untuk mahasiswa!', new Date('2026-05-12T19:00:00+07:00')]);
  await order({ buyer: akmal, partner: 'lapak-bu-sri', status: 'dibatalkan', slot: '16.00 – 17.00', orderCode: 'SIRA-8102', createdAt: '2026-05-09T08:00:00+07:00', date: '2026-05-09', reason: 'Stok habis terjual di lokasi.', refunded: 12000, items: [it(4, 'Keranjang Sayur & Buah Segar Harian', 'keranjang', 1, 12000, 24000)] });

  // Antrian Warung Bu Tini (layar M1/M3)
  await order({ buyer: nadia, partner: 'warung-bu-tini', status: 'baru', slot: '17.30 – 19.30', orderCode: 'SIRA-8424', note: 'Mohon pisahkan sambal dan lalapan', items: [it(17, 'Nasi Ayam Suwir Kemangi & Telur Balado', 'porsi', 2, 12000, 28000)] });
  await order({ buyer: rizky, partner: 'warung-bu-tini', status: 'siap_diambil', slot: '18.00 – 19.30', orderCode: 'SIRA-8429', pay: 'tunai', note: 'Bayar tunai saat verifikasi QR di kasir mitra', items: [it(18, 'Paket Lauk Rumahan: Sayur Asem & Tempe Bacem', 'paket', 1, 9500, 24000)] });

  // Riwayat penjualan 7 hari (untuk grafik dashboard mitra); paket per hari
  const perDay = [9, 13, 18, 15, 9, 12, 10]; // 6 hari lalu … hari ini
  let c = 9000;
  const buyers = [nadia, rizky]; // riwayat penjualan mitra; akun demo pembeli (Akmal) tetap bersih
  for (let d = 6; d >= 0; d--) {
    let left = perDay[6 - d], n = 0;
    while (left > 0) {
      const qty = Math.min(left, 2); left -= qty;
      const t = new Date(Date.now() - d * 86400000); t.setHours(17 + (n % 2), (n * 7) % 60, 0, 0);
      await order({ buyer: buyers[n % 2], partner: 'warung-bu-tini', status: 'selesai', slot: '17.00 – 19.30', orderCode: `SIRA-${c++}`, createdAt: new Date(t.getTime() - 3600000), completedAt: t, items: [it(1, 'Paket Nasi Ayam Bakar Madu + Lalapan', 'porsi', qty, 14000, 35000)] });
      n++;
    }
  }
}

export async function resetAll() {
  for (const t of ['reviews', 'withdrawals', 'order_items', 'orders', 'checkouts', 'cart_items', 'products', 'partners', 'users']) await query(`DELETE FROM ${t}`);
  await query('ALTER TABLE products AUTO_INCREMENT = 1');
}

export async function seedIfEmpty({ demo = process.env.SEED_DEMO === 'true' } = {}) {
  const r = await one('SELECT COUNT(*) AS n FROM partners');
  if (r.n > 0) return false;
  await seedCatalog();
  if (demo) await seedDemo();
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  (async () => {
    await migrate();
    if (process.argv.includes('--reset')) await resetAll();
    const did = await seedIfEmpty();
    console.log(did ? `Seed selesai${process.env.SEED_DEMO === 'true' ? ' (dengan data demo)' : ''}.` : 'Database sudah berisi data — lewati (gunakan --reset untuk mengulang).');
    if (did && process.env.SEED_DEMO === 'true') console.log(`Akun demo (kata sandi "${DEMO_PASSWORD}"): akmal@sisarasa.test (konsumen), mitra@sisarasa.test (mitra Warung Bu Tini)`);
  })().catch((e) => { console.error(e); process.exit(1); }).finally(closePool);
}
