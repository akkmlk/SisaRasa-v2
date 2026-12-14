import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { one, tx } from '../db.js';
import { offset } from '../geo.js';
import { DEFAULT_SETTINGS } from '../seed.js';
import { HttpError, loadUser, userOut, wrap } from '../lib.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const r = Router();
const ROLES = ['Konsumen', 'Mitra'];
const TYPES = ['Restoran', 'Katering', 'Ritel', 'Rumah Tangga', 'Pasar'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9 ()-]{8,20}$/;

r.post('/register', wrap(async (req, res) => {
  const b = req.body || {};
  const { name = '', email = '', password = '', role = 'Konsumen' } = b;
  const n = String(name).trim(), e = String(email).trim().toLowerCase();
  if (n.length < 2 || n.length > 80) throw new HttpError(400, 'Nama lengkap harus 2–80 karakter.');
  if (!EMAIL.test(e) || e.length > 190) throw new HttpError(400, 'Format email tidak valid.');
  if (String(password).length < 8 || String(password).length > 72) throw new HttpError(400, 'Kata sandi 8–72 karakter.');
  if (!ROLES.includes(role)) throw new HttpError(400, 'Peran tidak dikenal.');

  let pName = '', pType = '', pPhone = '', pAddr = '';
  if (role === 'Mitra') {
    pName = String(b.partnerName || '').trim();
    pType = String(b.partnerType || '');
    pPhone = String(b.partnerPhone || '').trim();
    pAddr = String(b.partnerAddress || '').trim();
    if (pName.length < 3 || pName.length > 100) throw new HttpError(400, 'Nama usaha harus 3–100 karakter.');
    if (!TYPES.includes(pType)) throw new HttpError(400, 'Pilih kategori penyedia usaha.');
    if (!pPhone || !PHONE.test(pPhone)) throw new HttpError(400, 'Nomor WhatsApp usaha wajib diisi dan harus valid.');
    if (pAddr.length < 10 || pAddr.length > 255) throw new HttpError(400, 'Alamat lengkap usaha harus 10–255 karakter.');
  }

  if (await one('SELECT 1 FROM users WHERE email = ?', [e])) throw new HttpError(409, 'Email sudah terdaftar. Silakan masuk.');
  const id = crypto.randomUUID();
  const hash = await bcrypt.hash(String(password), 10);

  try {
    await tx(async (db) => {
      if (role === 'Mitra') {
        await db.query('INSERT INTO users (id,name,email,password_hash,role,phone,address,balance,preferences) VALUES (?,?,?,?,?,?,?,?,?)',
          [id, n, e, hash, 'Mitra', pPhone, pAddr, 0, '[]']);
        const baseSlug = pName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'mitra';
        const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
        const { lat, lng } = Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lng)) && b.lat !== ''
          ? { lat: Number(b.lat), lng: Number(b.lng) }
          : offset(0.1, 45);
        await db.query(`INSERT INTO partners (id,owner_user_id,name,full_name,type,type_label,verified,address,phone,lat,lng,settings) VALUES (?,?,?,?,?,?,0,?,?,?,?,?)`,
          [slug, id, pName, pName, pType, pType, pAddr, pPhone, lat, lng, JSON.stringify(DEFAULT_SETTINGS)]);
      } else {
        await db.query('INSERT INTO users (id,name,email,password_hash,role,balance,preferences) VALUES (?,?,?,?,?,?,?)',
          [id, n, e, hash, 'Konsumen', 65000, '[]']);
      }
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Email sudah terdaftar. Silakan masuk.');
    throw err;
  }

  const user = await loadUser(id);
  res.status(201).json({ token: signToken(user, true), user: userOut(user) });
}));

r.post('/login', wrap(async (req, res) => {
  const { email = '', password = '', remember = false } = req.body || {};
  const u = await one('SELECT id, password_hash FROM users WHERE email = ?', [String(email).trim().toLowerCase()]);
  const ok = u && (await bcrypt.compare(String(password), u.password_hash));
  if (!ok) throw new HttpError(401, 'Email atau kata sandi salah.');
  const user = await loadUser(u.id);
  res.json({ token: signToken(user, !!remember), user: userOut(user) });
}));

r.get('/me', requireAuth, (req, res) => res.json({ user: userOut(req.user) }));

export default r;
