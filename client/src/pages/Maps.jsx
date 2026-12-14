import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import LeafletMap from '../components/LeafletMap';
import { ErrorState } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { fmtKm, shortRp, useOrigin } from '../lib/geo';
import { photo } from '../lib/images';
import { rupiah } from '../lib/format';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

const RADII = [[0.5, '500 m'], [1, '1 km'], [2, '2 km'], [5, '5 km'], [15, '15 km']];

export default function Maps() {
  const nav = useNavigate();
  const toast = useToast();
  const { add } = useCart();
  const { origin, locate, reset } = useOrigin();
  const [radius, setRadius] = useState(2);
  const [category, setCategory] = useState('Semua');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);
  const listRef = useRef(null);

  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t); }, [text]);
  const path = `/nearby?lat=${origin.lat}&lng=${origin.lng}&radius=${radius}&category=${encodeURIComponent(category)}&q=${encodeURIComponent(q)}`;
  const { data, error, loading, reload } = useApi(path);

  const markers = useMemo(() => {
    const you = { id: 'you', lat: origin.lat, lng: origin.lng, html: '<span class="you"></span>', anchor: [11, 11], title: 'Lokasi kamu' };
    const pins = (data?.markers || []).map((m) => ({
      id: m.id, lat: m.lat, lng: m.lng, title: m.name, anchor: [0, 34],
      html: `<span class="pin${m.id === selected ? ' is-sel' : ''}">${shortRp(m.from)}</span>`,
      onClick: () => { setSelected(m.id); listRef.current?.querySelector(`[data-pid="${m.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
    }));
    return [you, ...pins];
  }, [data, origin, selected]);

  const target = data?.markers.find((m) => m.id === selected);
  const center = target ? { lat: target.lat, lng: target.lng } : origin;
  const counts = data?.counts;
  const chips = [['Semua', `Semua (${counts?.Semua ?? '…'})`], ['murah', '< Rp 15rb'], ['Restoran', 'Restoran'], ['Katering', 'Katering'], ['Pasar', 'Pasar']];

  async function useMyLocation() {
    try { await locate(); toast('Lokasi diperbarui.', 'success'); } catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="mapsplit">
      <section className="mapsplit__panel" aria-label="Produk dalam radius">
        <header className="mp__head">
          <div><h1>Produk dalam Radius</h1><p><Icon name="map-pin" size={13} color="var(--green)" />{origin.label}</p></div>
          <button className="btn btn--ghost btn--sm" onClick={origin.label === 'Lokasi kamu saat ini' ? reset : useMyLocation}><Icon name="locate-fixed" size={15} />{origin.label === 'Lokasi kamu saat ini' ? 'Atur ulang' : 'Lokasiku'}</button>
        </header>
        <div className="mp__ctrl">
          <label className="field-sm mp__search"><Icon name="search" size={15} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Cari di area peta..." aria-label="Cari di area peta" /></label>
          <label className="field-sm mp__radius"><Icon name="radar" size={15} /><select value={radius} onChange={(e) => { setRadius(Number(e.target.value)); setSelected(null); }} aria-label="Radius">{RADII.map(([v, l]) => <option key={v} value={v}>Radius: {l}</option>)}</select></label>
        </div>
        <div className="chips mp__chips" role="group" aria-label="Filter">
          {chips.map(([k, l]) => <button key={k} className={`chip chip--sm${category === k ? ' is-on' : ''}`} aria-pressed={category === k} onClick={() => setCategory(k)}>{l}</button>)}
        </div>
        <div className="mp__list" ref={listRef}>
          {error && <ErrorState error={error} onRetry={reload} />}
          {loading && !data && Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton" style={{ height: 112, borderRadius: 18, marginBottom: 12 }} />)}
          {data && !data.products.length && <div className="state"><h3>Tidak ada paket di radius ini</h3><p>Perbesar radius atau ubah filter.</p></div>}
          {data?.products.map((p) => (
            <article key={p.id} data-pid={p.partnerId} className={`li${selected === p.partnerId ? ' is-sel' : ''}`} onClick={() => setSelected(p.partnerId)}>
              <Link to={`/mitra/${p.partnerId}`} className="li__ph"><img src={photo(p.image, p.imageUrl)} alt="" loading="lazy" /></Link>
              <div className="li__b">
                <div className="li__top"><span className="li__km"><Icon name="map-pin" size={12} />{fmtKm(p.distanceKm)}</span><span className="rate"><Icon name="star" size={12} fill />{p.rating.toFixed(1)} · {p.stock} {p.unit}</span></div>
                <h3><Link to={`/mitra/${p.partnerId}`}>{p.name}</Link></h3>
                <p>{p.partner.name} · {p.partner.type} · Ambil {p.pickup}</p>
                <div className="li__foot">
                  <span className="row" style={{ gap: 8 }}><b className="price" style={{ fontSize: 16 }}>{rupiah(p.price)}</b><span className="strike">{rupiah(p.normalPrice)}</span></span>
                  <span className="row" style={{ gap: 8 }}>
                    <button className="li__go" onClick={() => nav(`/maps/rute?to=${p.partnerId}&product=${p.id}`)} aria-label={`Rute ke ${p.partner.name}`}><Icon name="navigation" size={14} /></button>
                    <button className="li__add" onClick={() => add(p)} aria-label={`Tambah ${p.name}`}><Icon name="plus" size={15} color="#fff" /></button>
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      <div className="mapsplit__map">
        <LeafletMap center={center} zoom={target ? 16 : 14} markers={markers} circle={{ lat: origin.lat, lng: origin.lng, radiusM: radius * 1000 }} fit={target ? undefined : 'circle'} selectedId={selected} label="Peta paket surplus sekitar" />
        {target && (
          <div className="mapcard">
            <b>{target.name}</b><span>{fmtKm(target.distanceKm)} · {target.count} paket · mulai {rupiah(target.from)}</span>
            <div className="row" style={{ gap: 8 }}>
              <Link className="btn btn--solid btn--sm" to={`/mitra/${target.id}`}>Lihat Mitra</Link>
              <Link className="btn btn--ghost btn--sm" to={`/maps/rute?to=${target.id}`}><Icon name="navigation" size={14} />Rute</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
