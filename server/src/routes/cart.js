import { Router } from 'express';
import { one, query } from '../db.js';
import { HttpError, PRODUCT_SELECT, VISIBLE, hydrateCart, wrap } from '../lib.js';
import { requireAuth, requireConsumer } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth, requireConsumer);
const send = async (req, res) => res.json(await hydrateCart(req.user.id));
const productOr404 = async (id) => {
  const p = await one(`${PRODUCT_SELECT} WHERE p.id = ? AND ${VISIBLE}`, [Number(id) || 0]);
  if (!p) throw new HttpError(404, 'Produk tidak ditemukan atau sedang tidak tersedia.');
  return p;
};

r.get('/', wrap(send));

r.post('/items', wrap(async (req, res) => {
  const p = await productOr404(req.body?.productId);
  const add = Math.max(1, Math.min(10, parseInt(req.body?.qty ?? 1, 10) || 1));
  const cur = (await one('SELECT qty FROM cart_items WHERE user_id = ? AND product_id = ?', [req.user.id, p.id]))?.qty || 0;
  if (cur + add > p.stock) throw new HttpError(409, `Stok ${p.name} tersisa ${p.stock} ${p.unit}.`);
  await query('INSERT INTO cart_items (user_id, product_id, qty, selected) VALUES (?,?,?,1) ON DUPLICATE KEY UPDATE qty = qty + VALUES(qty)', [req.user.id, p.id, add]);
  await send(req, res);
}));

r.patch('/items/:productId', wrap(async (req, res) => {
  const p = await productOr404(req.params.productId);
  if (!(await one('SELECT 1 FROM cart_items WHERE user_id = ? AND product_id = ?', [req.user.id, p.id]))) throw new HttpError(404, 'Item tidak ada di keranjang.');
  if (req.body?.qty !== undefined) {
    const q = parseInt(req.body.qty, 10);
    if (!Number.isInteger(q) || q < 1) throw new HttpError(400, 'Jumlah minimal 1.');
    if (q > p.stock) throw new HttpError(409, `Stok ${p.name} tersisa ${p.stock} ${p.unit}.`);
    await query('UPDATE cart_items SET qty = ? WHERE user_id = ? AND product_id = ?', [q, req.user.id, p.id]);
  }
  if (typeof req.body?.selected === 'boolean') await query('UPDATE cart_items SET selected = ? WHERE user_id = ? AND product_id = ?', [req.body.selected ? 1 : 0, req.user.id, p.id]);
  await send(req, res);
}));

r.post('/select', wrap(async (req, res) => {
  const { selected, partnerId } = req.body || {};
  await query(`UPDATE cart_items c JOIN products p ON p.id = c.product_id SET c.selected = ? WHERE c.user_id = ?${partnerId ? ' AND p.partner_id = ?' : ''}`,
    partnerId ? [selected ? 1 : 0, req.user.id, String(partnerId)] : [selected ? 1 : 0, req.user.id]);
  await send(req, res);
}));

r.delete('/items/:productId', wrap(async (req, res) => {
  await query('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?', [req.user.id, Number(req.params.productId) || 0]);
  await send(req, res);
}));

r.delete('/', wrap(async (req, res) => {
  await query(`DELETE FROM cart_items WHERE user_id = ?${req.query.selected === 'true' ? ' AND selected = 1' : ''}`, [req.user.id]);
  await send(req, res);
}));

export default r;
