import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { useCart } from '../context/CartContext';
import { rupiah } from '../lib/format';

export default function CartFab() {
  const { totals } = useCart();
  const { pathname } = useLocation();
  if (!totals.qty || pathname.startsWith('/keranjang') || pathname.startsWith('/checkout')) return null;
  return (
    <Link to="/keranjang" className="fab" aria-label={`Buka keranjang, ${totals.qty} paket`}>
      <span className="fab__ic"><Icon name="shopping-cart" size={20} color="#fff" /><span className="fab__badge">{totals.qty}</span></span>
      <span className="fab__t"><b>Keranjang ({totals.qty})</b><small>{rupiah(totals.payable)} · Hemat {rupiah(totals.saving)}</small></span>
      <Icon name="chevron-right" size={18} color="#fff" />
    </Link>
  );
}
