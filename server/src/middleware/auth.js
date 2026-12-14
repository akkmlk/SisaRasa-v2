import jwt from 'jsonwebtoken';
import { query } from '../db.js';
import { HttpError, loadUser } from '../lib.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-ubah-di-produksi';

export const signToken = (user, remember) => jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: remember ? '30d' : '1d' });

export async function requireAuth(req, _res, next) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) throw new HttpError(401, 'Silakan masuk terlebih dahulu.');
    let sub;
    try { ({ sub } = jwt.verify(token, JWT_SECRET)); } catch { throw new HttpError(401, 'Sesi berakhir. Silakan masuk kembali.'); }
    const user = await loadUser(sub);
    if (!user) throw new HttpError(401, 'Sesi berakhir. Silakan masuk kembali.');
    req.user = user;
    next();
  } catch (e) { next(e); }
}

export function requireConsumer(req, _res, next) {
  if (req.user.role !== 'Konsumen') return next(new HttpError(403, 'Akses khusus akun Konsumen.'));
  return next();
}

export async function requirePartner(req, _res, next) {
  try {
    if (req.user.role !== 'Mitra') throw new HttpError(403, 'Akses khusus akun Mitra.');
    const [pt] = await query('SELECT * FROM partners WHERE owner_user_id = ?', [req.user.id]);
    if (!pt) throw new HttpError(403, 'Data usaha mitra tidak ditemukan.');
    req.partner = pt;
    next();
  } catch (e) { next(e); }
}
