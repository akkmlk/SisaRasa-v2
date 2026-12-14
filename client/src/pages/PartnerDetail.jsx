import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { QtyStepper } from '../components/Stepper';
import { ErrorState } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { nasi, photo } from '../lib/images';
import { rupiah } from '../lib/format';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

const FILTERS = [
  ['Semua', () => true],
  ['Di Bawah Rp 15.000', (p) => p.price < 15000],
  ['Paling Disuka', (p) => p.rating >= 4.9],
  ['Nasi & Lauk', (p) => p.menuCategory === 'Nasi & Lauk'],
  ['Sayur & Rumahan', (p) => p.menuCategory === 'Sayur & Rumahan'],
  ['Kue & Camilan', (p) => p.menuCategory === 'Kue & Camilan'],
  ['Diskon > 55%', (p) => p.discountPercent > 55],
  ['Stok Terbatas', (p) => p.stock <= 3],
];
const SORTS = { hemat: ['Paling Hemat', (a, b) => b.discountPercent - a.discountPercent], murah: ['Termurah', (a, b) => a.price - b.price], disuka: ['Paling Disuka', (a, b) => b.rating - a.rating] };

function MenuItem({ p }) {
  const { add, qtyOf, setQty, remove } = useCart();
  const qty = qtyOf(p.id);
  const out = p.stock < 1;
  return (
    <article className="menu">
      <div className="menu__txt">
        <div className="menu__tags"><span className="tag" style={{ margin: 0 }}>{p.menuCategory}</span><span className="menu__stock">{out ? 'Habis' : `Tersisa ${p.stock} ${p.unit}`}</span></div>
        <h3>{p.name}</h3>
        <div className="menu__rate"><span className="rate"><Icon name="star" size={13} fill />{p.rating.toFixed(1)}</span><span>({p.ratingCount}+) · {p.savedCount}+ diselamatkan</span></div>
        <p>{p.description}</p>
        <div className="row" style={{ gap: 10 }}><b className="price">{rupiah(p.price)}</b><span className="strike">{rupiah(p.normalPrice)}</span><span className="tag" style={{ margin: 0, background: 'var(--cream)' }}>Hemat {p.discountPercent}%</span></div>
      </div>
      <div className="menu__ph">
        <img src={photo(p.image, p.imageUrl)} alt={p.name} loading="lazy" />
        {qty > 0
          ? <QtyStepper qty={qty} max={p.stock} small onChange={(n) => (n < 1 ? remove(p.id) : setQty(p.id, n))} />
          : <button className="menu__add" disabled={out} onClick={() => add(p)}><Icon name="plus" size={14} color="#fff" />Tambah</button>}
      </div>
    </article>
  );
}

export default function PartnerDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { totals } = useCart();
  const { data, error, loading, reload } = useApi(`/partners/${id}`);
  const [filter, setFilter] = useState('Semua');
  const [sort, setSort] = useState('hemat');
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    if (!data) return [];
    const f = FILTERS.find(([n]) => n === filter)[1];
    return data.products.filter(f).filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())).sort(SORTS[sort][1]);
  }, [data, filter, sort, q]);

  if (error) return <div className="wrap--md"><ErrorState error={error} onRetry={reload} /></div>;
  if (loading || !data) return <div className="wrap--md" style={{ paddingTop: 24 }}><div className="skeleton" style={{ height: 300 }} /></div>;
  const m = data.partner;
  const toCart = () => (totals.qty ? nav('/keranjang') : toast('Tambahkan paket ke keranjang dulu.', 'info'));

  return (
    <div className="wrap--md detail">
      <div className="cover" style={{ backgroundImage: `linear-gradient(180deg, rgba(26,34,19,.1), rgba(26,34,19,.45)), url(${photo(m.image) || nasi})` }} />
      <div className="profile">
        <div className="profile__l">
          <h1>{m.fullName}</h1>
          <span className="profile__ver"><Icon name="shield-check" size={16} />{m.typeLabel} · Mitra Terverifikasi</span>
          <div className="profile__meta">
            <span className="rate"><Icon name="star" size={14} fill />{m.rating.toFixed(1)} <span style={{ color: 'var(--muted)', fontWeight: 500 }}>({m.ratingCount}+ ulasan)</span></span>
            <span><Icon name="map-pin" size={14} color="var(--green)" />{m.distanceKm} km · ± {m.walkMin} mnt jalan</span>
            <span><Icon name="clock" size={14} color="var(--green)" />Ambil hari ini · {m.pickup} WIB</span>
          </div>
          <p>{m.address} · {m.about}</p>
        </div>
        <div className="profile__r">
          <button className="btn btn--solid btn--sm" onClick={toCart}><Icon name="qr" size={16} color="#fff" />Ambil via QR</button>
          <button className="btn btn--ghost" onClick={toCart}><Icon name="calendar" size={16} />Jadwalkan Ambil</button>
          <Link to="/maps" className="btn btn--ghost"><Icon name="navigation" size={16} />Lihat di Maps</Link>
          <button className="btn btn--ghost" onClick={() => toast('Ulasan mitra hadir di tahap berikutnya.')}><Icon name="star" size={16} />Ulasan Mitra</button>
        </div>
      </div>

      <div className="promos">
        {[['tag', 'Diskon Surplus hingga 65%', 'Berlaku untuk semua paket sore layak konsumsi'], ['leaf', 'Bawa Tas Sendiri · +15 Eco Poin', 'Dukung pengurangan kemasan plastik sekali pakai'], ['flame', 'Menu Mahasiswa di Bawah Rp 15.000', 'Porsi lengkap & bergizi, hemat setiap hari']].map(([ic, t, s]) => (
          <div key={t} className="promo"><span className="promo__ic"><Icon name={ic} size={18} color="var(--green)" /></span><div><b>{t}</b><small>{s}</small></div><Icon name="chevron-right" size={16} color="var(--muted)" /></div>
        ))}
      </div>

      <section className="section">
        <div className="sechead">
          <div className="sechead__l">
            <span className="sechead__ic" style={{ width: 38, height: 38, borderRadius: 12 }}><Icon name="shopping-bag" size={18} /></span>
            <div><h2 style={{ fontSize: 22 }}>Semua Produk ({data.products.length})</h2><p>Pilih paket surplus dari {m.name} dan tambahkan ke keranjang.</p></div>
          </div>
          <div className="row" style={{ gap: 12 }}>
            <label className="field-sm"><Icon name="search" size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari produk di mitra ini..." aria-label="Cari produk" /></label>
            <label className="field-sm"><Icon name="arrow-up-down" size={15} /><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Urutkan">{Object.entries(SORTS).map(([k, [l]]) => <option key={k} value={k}>Urutkan: {l}</option>)}</select></label>
          </div>
        </div>
        <div className="chips chips--wrap" role="group" aria-label="Filter produk">
          {FILTERS.map(([n, fn]) => <button key={n} className={`chip chip--sm${n === filter ? ' is-on' : ''}`} aria-pressed={n === filter} onClick={() => setFilter(n)}>{n === 'Semua' ? `Semua (${data.products.length})` : n}</button>)}
        </div>
        {list.length ? <div className="menus">{list.map((p) => <MenuItem key={p.id} p={p} />)}</div> : <div className="state"><h3>Tidak ada produk yang cocok</h3><p>Ubah filter atau kata kunci pencarian.</p></div>}
      </section>
      <div style={{ height: 120 }} />
    </div>
  );
}
