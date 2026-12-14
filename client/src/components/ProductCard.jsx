import { Link } from 'react-router-dom';
import Icon from './Icon';
import { photo } from '../lib/images';
import { rupiah } from '../lib/format';
import { useCart } from '../context/CartContext';

export default function ProductCard({ product: p }) {
  const { add } = useCart();
  const out = p.stock < 1;
  return (
    <article className="pcard">
      <div className="pcard__photo">
        <img src={photo(p.image, p.imageUrl)} alt="" loading="lazy" />
        <span className="pill pill--sale"><Icon name="tag" size={12} />Hemat {p.discountPercent}%</span>
        <span className="pill pill--stock">{out ? 'Habis' : `Tersisa ${p.stock} ${p.unit}`}</span>
        <span className="pill pill--dist"><Icon name="map-pin" size={12} />{p.partner.distanceKm} km</span>
      </div>
      <div className="pcard__body">
        <div className="pcard__meta">
          <span><Icon name="store" size={13} color="var(--green)" />{p.partner.name} · {p.partner.type}</span>
          <span className="rate"><Icon name="star" size={13} fill />{p.rating.toFixed(1)}</span>
        </div>
        <h3><Link to={`/mitra/${p.partner.id}`} className="pcard__link">{p.name}</Link></h3>
        <div className="pcard__time"><Icon name="clock" size={13} />Ambil hari ini · {p.pickup}</div>
        <div className="pcard__foot">
          <span className="row" style={{ gap: 8 }}><span className="price">{rupiah(p.price)}</span><span className="strike">{rupiah(p.normalPrice)}</span></span>
          <button className="add" disabled={out} onClick={() => add(p)} aria-label={`Tambah ${p.name} ke keranjang`}>
            <Icon name="plus" size={14} />Tambah
          </button>
        </div>
      </div>
    </article>
  );
}
