# SisaRasa — Web App (React + Express + MySQL)

Implementasi desain Figma "SisaRasa".
**Tahap 1:** Login, Register, Beranda, Search, Detail Mitra, Keranjang, Checkout.
**Tahap 2:** Maps, Navigasi Rute, Pesanan, QR Pengambilan, Profil & Ulasan, serta seluruh sisi Mitra (Dashboard, Produk, Pesanan, Profil & Pengaturan, Scan QR).

## Prasyarat
Node.js 18+ dan **MySQL 8+**.

## Menjalankan

```bash
# 1) Pasang dependensi & konfigurasi
npm run install:all
cp server/.env.example server/.env
#    Buka server/.env → isi DB_USER & DB_PASSWORD dengan user MySQL yang sudah Anda punya
#    (mis. root). Tidak perlu membuat user baru; database "sisarasa" dibuat otomatis.
#    Ganti juga JWT_SECRET.

# 2) Buat tabel + isi data awal
npm run db:seed                         # (db:reset untuk mengulang dari nol)

# 3) Jalankan (dua terminal)
npm run dev:server                      # API → http://localhost:4000
npm run dev:client                      # Web → http://localhost:5173
```

> **Catatan login `root`:** di Windows/XAMPP/Laragon/MySQL Installer, `root` biasanya langsung bisa dipakai lewat password
> (atau kosong). Di Linux (Ubuntu/Debian), `root` sering memakai `auth_socket` sehingga tidak bisa login lewat password
> di TCP — atur dulu password-nya (`ALTER USER 'root'@'localhost' IDENTIFIED BY '...'`) atau pakai user lain yang sudah ada.

Server juga otomatis menjalankan migrasi + seed bila tabel kosong (matikan dengan `AUTO_MIGRATE=false`).
Produksi (satu server): `npm run build && NODE_ENV=production npm start`.

### Akun demo (`SEED_DEMO=true`, kata sandi `sisarasa123`)
| Peran | Email |
|---|---|
| Konsumen (punya 6 pesanan contoh) | `akmal@sisarasa.test` |
| Mitra — Warung Bu Tini | `mitra@sisarasa.test` |

**Matikan data demo di produksi:** `SEED_DEMO=false`.

## Tes
`npm test` menjalankan 11 uji integrasi ke MySQL sungguhan pada database `sisarasa_test`
(dibuat otomatis memakai user dari `.env`; ubah nama lewat `TEST_DB_NAME`). Data di database itu di-reset setiap kali tes jalan —
database `sisarasa` Anda tidak tersentuh.
Termasuk uji dua pembeli yang berebut stok terakhir (hanya satu yang berhasil).

## Struktur
- `server/db/schema.sql` — skema MySQL (users, partners, products, cart_items, checkouts, orders, order_items, reviews, withdrawals).
- `server/src/routes/` — auth, catalog (+peta), cart, orders, profile, mitra.
- `client/src/pages/` pembeli · `client/src/mitra/` mitra · `client/src/styles/` CSS (token warna dari Figma).

## Cara kerja inti
- **Satu checkout bisa banyak mitra** → satu pesanan + satu kode `SIRA-xxxx` + satu QR per mitra (layar "Titik 1 dari 3").
- **Checkout atomik** (transaksi + `SELECT … FOR UPDATE`): stok, saldo, dan pembuatan pesanan berhasil semua atau batal semua.
- **Serah-terima** (`/m/scan`): mitra memindai QR (kamera/galeri) atau mengetik kode → validasi milik toko → checklist → pesanan Selesai. Pembayaran non-tunai masuk ke saldo mitra saat serah-terima; tunai diterima di kasir.
- **Pembatalan oleh mitra**: stok dikembalikan, dana non-tunai kembali ke Saldo Sira pembeli.

## Catatan & batasan
- **Pembayaran disimulasikan** (QRIS/VA langsung lunas; belum ada payment gateway). Penarikan saldo mitra hanya mencatat permintaan (tidak ada transfer bank nyata).
- **Peta & rute memakai layanan publik**: tile OpenStreetMap dan routing `routing.openstreetmap.de`. Butuh internet di browser; bila rute gagal, ditampilkan perkiraan garis lurus. Untuk trafik produksi, gunakan penyedia tile/routing berlangganan sendiri sesuai kebijakan OSM. Estimasi "Motor" diturunkan dari jalur mobil.
- **Kamera scan QR butuh HTTPS** (atau `localhost`). Tersedia cadangan: unggah foto QR / ketik kode.
- **MySQL 8 tanpa TLS**: `DB_ALLOW_PUBLIC_KEY=true` hanya untuk dev lokal. Di produksi pakai `DB_SSL=true`.
- Foto produk unggahan disimpan di `server/uploads` (disk lokal) — ganti ke object storage (S3/GCS) bila berjalan di beberapa server.
- Pencarian produk memfilter di memori setelah query SQL — cukup untuk ribuan produk; gunakan FULLTEXT/engine pencarian untuk skala besar.
- **Login Google** belum aktif; **voucher** & **verifikasi mitra oleh admin** belum ada (toko baru berstatus "menunggu verifikasi").
- Dekorasi login dibuat ulang dengan SVG; foto hero Beranda memakai salah satu foto yang tersedia; tiap produk memakai foto yang paling mirip dari 4 foto yang ada (mitra bisa mengunggah foto sendiri).
