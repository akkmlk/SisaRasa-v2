import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import ProductCard from '../components/ProductCard';
import { EmptyState, ErrorState, GridSkeleton } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { photo } from '../lib/images';
import { rupiah } from '../lib/format';
import { useCart } from '../context/CartContext';

const HIST = 'sisarasa.recent';
const DEFAULT_HIST = ['Kenanga Bakery', 'Nasi Ayam < 15rb', 'Katering Melati', 'Pasar Kranggan'];
const SORTS = [['', 'Relevan'], ['hemat', 'Paling hemat'], ['murah', 'Termurah'], ['disuka', 'Paling disuka'], ['dekat', 'Terdekat']];

const readHist = () => { try { return JSON.parse(localStorage.getItem(HIST)) ?? DEFAULT_HIST; } catch { return DEFAULT_HIST; } };

export default function Search() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const q = params.get('q') || '';
  const maxPrice = params.get('maxPrice') || '';
  const sort = params.get('sort') || '';
  const [text, setText] = useState(q);
  const [hist, setHist] = useState(readHist);
  const inputRef = useRef(null);
  const { add } = useCart();

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => setText(q), [q]);

  const searching = !!(q || maxPrice);
  const disc = useApi(searching ? null : '/search/discovery');
  const res = useApi(searching ? `/products?q=${encodeURIComponent(q)}${maxPrice ? `&maxPrice=${maxPrice}` : ''}${sort ? `&sort=${sort}` : ''}` : null);

  const saveHist = (value) => {
    const next = [value, ...hist.filter((h) => h.toLowerCase() !== value.toLowerCase())].slice(0, 4);
    setHist(next);
    try { localStorage.setItem(HIST, JSON.stringify(next)); } catch { /* penyimpanan penuh/nonaktif: abaikan */ }
  };
  const go = (value) => {
    const v = value.trim();
    if (!v) { setParams({}); return; }
    saveHist(v);
    setParams({ q: v });
  };
  const clearHist = () => { setHist([]); try { localStorage.setItem(HIST, '[]'); } catch { /* abaikan */ } };
  const setParam = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n); };

  return (
    <div className="wrap--md search">
      <div className="search__bar">
        <button className="btn btn--ghost" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))}><Icon name="arrow-left" size={18} />Beranda</button>
        <form className="search__input" onSubmit={(e) => { e.preventDefault(); go(text); }} role="search">
          <Icon name="search" size={20} color="var(--green)" />
          <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} placeholder="Cari menu surplus, nama mitra, atau kategori makanan..." aria-label="Cari" />
          <label className="search__filter">
            <Icon name="sliders" size={15} />
            <select value={sort} onChange={(e) => setParam('sort', e.target.value)} aria-label="Urutkan">
              {SORTS.map(([v, l]) => <option key={v} value={v}>{v ? l : 'Filter'}</option>)}
            </select>
          </label>
        </form>
      </div>

      {searching ? (
        <section className="section">
          <h2 className="search__h">{maxPrice && !q ? 'Pilihan di bawah Rp 15.000' : `Hasil untuk “${q}”`}</h2>
          {res.loading && <GridSkeleton />}
          {res.error && <ErrorState error={res.error} onRetry={res.reload} />}
          {res.data && !res.data.products.length && <EmptyState title="Belum ada yang cocok" text="Coba kata kunci lain, misalnya “nasi”, “roti”, atau “sayur”." />}
          {res.data?.products.length > 0 && <div className="grid4">{res.data.products.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
        </section>
      ) : (
        <>
          {disc.error && <ErrorState error={disc.error} onRetry={disc.reload} />}
          <section className="disc">
            <h2 className="search__h"><Icon name="flame" size={18} color="#d9822b" /> Paling banyak dicari</h2>
            <div className="tags">{(disc.data?.trending || []).map((t) => <button key={t} className="chip" onClick={() => go(t)}>{t}</button>)}</div>
            {hist.length > 0 && (
              <div className="recent">
                <span className="recent__l">Terakhir dicari:</span>
                {hist.map((h) => <button key={h} className="chip chip--sm" onClick={() => go(h)}><Icon name="clock" size={13} />{h}</button>)}
                <button className="recent__clear" onClick={clearHist}>Hapus riwayat</button>
              </div>
            )}
          </section>

          <section className="section">
            <h2 className="search__h">Mitra populer yang sedia paket hemat</h2>
            <div className="grid4 grid4--search">
              {(disc.data?.partners || []).map((m) => (
                <Link key={m.id} to={`/mitra/${m.id}`} className="pcard mrow">
                  <div className="mrow__photo"><img src={photo(m.image)} alt="" loading="lazy" /></div>
                  <div className="mrow__body">
                    <span className="rate"><Icon name="star" size={12} fill />{m.rating.toFixed(1)}</span>
                    <h3>{m.fullName}</h3>
                    <p>{m.teaser?.distance}</p>
                    <b>Mulai {rupiah(m.teaser?.from)} · Hemat {m.teaser?.discount}%</b>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section className="section">
            <h2 className="search__h"><Icon name="tag" size={18} color="var(--green)" /> Pilihan cepat di bawah Rp 15.000</h2>
            <div className="quick">
              {(disc.data?.quickPicks || []).map((p) => (
                <div key={p.id} className="quick__item">
                  <img src={photo(p.image, p.imageUrl)} alt="" loading="lazy" />
                  <div>
                    <Link to={`/mitra/${p.partner.id}`} className="quick__t">{p.name}</Link>
                    <small>{p.partner.name} · {p.partner.distanceKm} km</small>
                    <span className="row" style={{ gap: 8 }}><b className="price" style={{ fontSize: 16 }}>{rupiah(p.price)}</b><span className="strike">{rupiah(p.normalPrice)}</span></span>
                  </div>
                  <button className="quick__add" onClick={() => add(p)} aria-label={`Tambah ${p.name}`}><Icon name="plus" size={16} color="#fff" /></button>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
      <div style={{ height: 120 }} />
    </div>
  );
}
