import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import LeafletMap from '../components/LeafletMap';
import { ErrorState } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { fetchRoute, fmtMeters, fmtMinutes, stepText, useOrigin } from '../lib/geo';
import { photo } from '../lib/images';
import { rupiah } from '../lib/format';
import { haversine } from '../lib/haversine';

const MODES = [['walk', 'footprints', 'Jalan Kaki'], ['moto', 'bike', 'Motor'], ['car', 'car', 'Mobil']];

export default function RouteNav() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const to = params.get('to'), productId = params.get('product');
  const { origin } = useOrigin();
  const partner = useApi(to ? `/partners/${to}` : null);
  const product = useApi(productId ? `/products/${productId}` : null);
  const [mode, setMode] = useState('walk');
  const [routes, setRoutes] = useState(null);
  const [fallback, setFallback] = useState(false);

  const pt = partner.data?.partner;
  useEffect(() => {
    if (!pt) return undefined;
    const ac = new AbortController(), dest = { lat: pt.lat, lng: pt.lng };
    Promise.all([fetchRoute('foot', origin, dest, ac.signal), fetchRoute('car', origin, dest, ac.signal)])
      .then(([foot, car]) => { setRoutes({ walk: foot, car, moto: { ...car, duration: car.duration * 0.85 } }); setFallback(false); })
      .catch((e) => {
        if (e.name === 'AbortError') return;
        // Layanan rute tidak tersedia: perkiraan garis lurus (kecepatan rata-rata)
        const d = haversine(origin, dest) * 1000, line = [[origin.lat, origin.lng], [dest.lat, dest.lng]];
        const mk = (kmh) => ({ distance: d, duration: (d / 1000 / kmh) * 3600, coords: line, steps: [] });
        setRoutes({ walk: mk(5), moto: mk(30), car: mk(25) }); setFallback(true);
      });
    return () => ac.abort();
  }, [pt, origin]);

  const route = routes?.[mode];
  const steps = useMemo(() => (route ? route.steps.map((s) => ({ ...stepText(s, pt.name), dist: s.distance, last: s.maneuver?.type === 'arrive' })) : []), [route, pt]);
  const markers = useMemo(() => (pt ? [
    { id: 'you', lat: origin.lat, lng: origin.lng, html: '<span class="you"></span>', anchor: [11, 11] },
    { id: 'dest', lat: pt.lat, lng: pt.lng, html: `<span class="pin is-sel">${pt.name}</span>`, anchor: [0, 34] },
  ] : []), [pt, origin]);

  if (!to) return <div className="wrap--md"><div className="state"><h3>Pilih mitra tujuan dulu</h3><Link to="/maps" className="btn btn--solid">Buka Maps</Link></div></div>;
  if (partner.error) return <div className="wrap--md"><ErrorState error={partner.error} onRetry={partner.reload} /></div>;
  if (!pt) return <div className="wrap--md" style={{ paddingTop: 24 }}><div className="skeleton" style={{ height: 300 }} /></div>;
  const p = product.data?.product;
  const arrive = route ? new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(Date.now() + route.duration * 1000)).replace(':', '.') : '';

  return (
    <div className="mapsplit mapsplit--route">
      <aside className="route">
        <div className="route__scroll">
          <header className="route__head">
            <div className="row" style={{ gap: 12 }}><button className="btn btn--ghost btn--sm" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/maps'))}><Icon name="arrow-left" size={15} />Kembali</button><h1>Navigasi Rute Mitra</h1></div>
            <div className="od">
              <i className="od__line" />
              <div><small>Titik Asal</small><b>{origin.label}</b></div>
              <div><small>Tujuan Pengambilan</small><b>{pt.fullName} · {pt.address}</b></div>
            </div>
            <div className="modes" role="tablist" aria-label="Moda perjalanan">
              {MODES.map(([k, ic, l]) => <button key={k} role="tab" aria-selected={mode === k} className={`mode${mode === k ? ' is-on' : ''}`} onClick={() => setMode(k)}><Icon name={ic} size={15} />{l}{routes ? ` · ${fmtMinutes(routes[k].duration)}` : ''}</button>)}
            </div>
          </header>
          {fallback && <p className="route__note" role="status">Layanan rute online tidak tersedia. Ditampilkan perkiraan garis lurus.</p>}
          {!routes && <div className="skeleton" style={{ height: 160, margin: '16px 0' }} />}
          {route && (
            <>
              <div className="eta"><div><b>{fmtMinutes(route.duration)} ({fmtMeters(route.distance)})</b><small>{fallback ? 'Perkiraan jarak' : 'Rute tercepat'} · Tiba sekitar {arrive} WIB</small></div><span className="tag" style={{ margin: 0 }}>Ambil {pt.pickup}</span></div>
              {mode === 'moto' && !fallback && <p className="route__note">Estimasi motor dihitung dari jalur mobil.</p>}
              {steps.length > 0 && <h2 className="route__h">Petunjuk Arah</h2>}
              <ol className="steps">
                {steps.map((s, i) => (
                  <li key={i} className={s.last ? 'is-last' : ''}>
                    <span className="steps__ic"><Icon name={s.icon} size={16} color={s.last ? '#fff' : 'var(--green)'} /></span>
                    <span className="steps__t"><b>{s.title}</b>{s.last && <small>Tunjukkan QR Code Sira di meja kasir depan</small>}</span>
                    <em>{s.last ? 'Tujuan' : fmtMeters(s.dist)}</em>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
        <footer className="route__foot">
          <div className="row" style={{ gap: 12 }}>
            <img src={photo(p?.image || pt.image, p?.imageUrl)} alt="" />
            <div><b>{p ? p.name : pt.name}</b><small>{pt.name}{p ? ` · ${rupiah(p.price)} · Hemat ${p.discountPercent}%` : ''}</small></div>
          </div>
          <div className="row" style={{ gap: 10 }}>
            <Link to={`/mitra/${pt.id}`} className="btn btn--ghost" style={{ flex: 1 }}>Lihat Mitra</Link>
            <Link to="/pesanan" className="btn btn--solid" style={{ flex: 1, padding: '12px 16px' }}>Tunjukkan QR Ambil</Link>
          </div>
        </footer>
      </aside>
      <div className="mapsplit__map"><LeafletMap center={origin} zoom={15} markers={markers} line={route?.coords} fit="bounds" label="Peta rute" /></div>
    </div>
  );
}
