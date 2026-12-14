import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import LeafletMap from '../components/LeafletMap';
import { FlowSteps } from '../components/Stepper';
import { ErrorState } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { fmtKm, wibDate } from '../lib/geo';
import { photo } from '../lib/images';
import { rupiah } from '../lib/format';
import { useToast } from '../context/ToastContext';

const PAY = { qris: 'QRIS', saldo: 'Saldo Sira', va: 'Virtual Account', tunai: 'Tunai di kasir' };
const pad = (n) => String(n).padStart(2, '0');

function useCountdown(target) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!target) return undefined;
    setLeft(target - Date.now()); // langsung hitung, jangan menunggu tik pertama
    const t = setInterval(() => setLeft(target - Date.now()), 1000);
    return () => clearInterval(t);
  }, [target]);
  return left;
}

export default function PickupQr() {
  const { code } = useParams();
  const toast = useToast();
  const { data, error, reload } = useApi(`/orders/${code}`, { auth: true });
  const [qr, setQr] = useState('');
  const [zoom, setZoom] = useState(false);
  const o = data?.order;
  const active = o && (o.status === 'siap_diambil' || o.status === 'baru');

  useEffect(() => { QRCode.toDataURL(code, { width: 640, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1a2213', light: '#ffffff' } }).then(setQr).catch(() => setQr('')); }, [code]);
  // Saat mitra memindai, status berubah → muat ulang berkala selama pesanan aktif
  useEffect(() => { if (!active) return undefined; const t = setInterval(reload, 8000); return () => clearInterval(t); }, [active, reload]);

  const deadline = o ? wibDate(o.pickupDate, data.partner.pickupEnd).getTime() : 0;
  const left = useCountdown(active ? deadline : 0);

  if (error) return <div className="wrap--md"><ErrorState error={error} onRetry={reload} /></div>;
  if (!data) return <div className="wrap--md" style={{ paddingTop: 24 }}><div className="skeleton" style={{ height: 420 }} /></div>;
  const pt = data.partner, co = data.checkout;
  const idx = data.siblings.findIndex((s) => s.code === code);
  const expired = active && left <= 0 && Date.now() > deadline;
  const s = Math.max(0, Math.floor(left / 1000));
  const badge = o.status === 'selesai' ? ['SELESAI', 'done'] : o.status === 'dibatalkan' ? ['DIBATALKAN', 'cancel'] : expired ? ['LEWAT BATAS', 'cancel'] : ['SIAP SCAN', 'ready'];
  const heading = { baru: 'Menunggu Disiapkan · Kode Sudah Aktif', siap_diambil: 'Siap Diambil · Menunggu Scan Mitra', selesai: 'Selesai · Paket Sudah Diterima', dibatalkan: 'Pesanan Dibatalkan' }[o.status];

  async function copy() { try { await navigator.clipboard.writeText(code); toast('Kode disalin.', 'success'); } catch { toast('Tidak bisa menyalin otomatis.', 'error'); } }
  const markers = [{ id: 'd', lat: pt.lat, lng: pt.lng, html: '<span class="pin is-sel">&nbsp;</span>', anchor: [0, 34] }];

  return (
    <div className="wrap--md pagepad">
      <div className="pagehead">
        <div className="row" style={{ gap: 16, alignItems: 'flex-start' }}>
          <Link to="/pesanan" className="btn btn--ghost"><Icon name="arrow-left" size={16} />Pesanan</Link>
          <div>
            <h1 className="row" style={{ gap: 12, flexWrap: 'wrap' }}>Pengambilan Produk <span className={`stat stat--${o.status === 'selesai' ? 'done' : o.status === 'dibatalkan' ? 'cancel' : 'ready'}`}>{heading}</span></h1>
            <p>Tunjukkan QR Code di bawah kepada staf mitra untuk verifikasi pengambilan yang cepat &amp; nyaman.</p>
          </div>
        </div>
        <FlowSteps step={3} />
      </div>

      <div className="qrgrid">
        <section className="ticket" aria-label="Tiket QR pengambilan">
          <header><div><b>QR Code Pengambilan</b><small>Scan oleh mitra saat pengambilan paket</small></div><span className={`stat stat--${badge[1]}`}>{badge[0]}</span></header>
          <p className="ticket__pt"><Icon name="store" size={15} color="var(--green)" />{pt.name} · {pt.type} (Titik {idx + 1} dari {data.siblings.length})</p>
          <div className={`qrbox${active && !expired ? '' : ' is-off'}`}>{qr ? <img src={qr} alt={`QR Code pengambilan ${code}`} width="256" height="256" /> : <div className="skeleton" style={{ width: 256, height: 256 }} />}</div>
          <div className="codeline"><span>Kode Ambil:</span><b>{code}</b><button onClick={copy}><Icon name="copy" size={13} />Salin</button></div>
          {active && <p className="deadline"><Icon name="clock" size={14} />Batas ambil: Hari ini, {pt.pickup} WIB · {expired ? <b className="late">Waktu pengambilan berakhir</b> : <>Sisa <b>{pad(Math.floor(s / 3600))}:{pad(Math.floor((s % 3600) / 60))}:{pad(s % 60)}</b></>}</p>}
          <div className="paid"><span className="okpill"><Icon name="check" size={13} color="var(--green)" />{co.paymentStatus === 'lunas' ? `Lunas via ${PAY[co.paymentMethod]} · ${rupiah(co.total)}` : `Bayar tunai di kasir · ${rupiah(o.subtotal)}`}</span>{co.bringOwnBag && <span className="eco-pts"><Icon name="leaf" size={13} color="var(--green)" />Bawa Tas Sendiri</span>}</div>
          <div className="row" style={{ gap: 12, width: '100%' }}>
            <a className="btn btn--ghost" style={{ flex: 1 }} href={qr} download={`${code}.png`} aria-disabled={!qr}><Icon name="download" size={15} />Unduh QR</a>
            <button className="btn btn--solid" style={{ flex: 1, padding: '13px 12px' }} onClick={() => setZoom(true)}><Icon name="maximize" size={15} color="#fff" />Perbesar Layar QR</button>
          </div>
        </section>

        <div className="qrgrid__r">
          <section className="panel">
            <div className="panel__h"><b className="row" style={{ gap: 8 }}><Icon name="map-pin" size={18} color="var(--green)" />Titik Pengambilan Mitra</b>
              <div className="chips chips--wrap">{data.siblings.map((x, i) => <Link key={x.code} to={`/pesanan/${x.code}/qr`} className={`chip chip--sm${x.code === code ? ' is-on' : ''}`}>{i + 1}. {x.partnerName}</Link>)}</div>
            </div>
            <div className="loc2">
              <LeafletMap center={pt} zoom={16} markers={markers} interactive={false} className="loc2__map" label={`Peta lokasi ${pt.name}`} />
              <div className="loc2__i">
                <h3>{pt.name} <span className="tag" style={{ margin: 0 }}>{pt.verified ? `${pt.type} Terverifikasi` : pt.type}</span></h3>
                <p>{pt.address}</p>
                <div className="row" style={{ gap: 16, flexWrap: 'wrap', fontSize: 12, color: 'var(--ink-2)', fontWeight: 600 }}><span><Icon name="map-pin" size={12} color="var(--green)" /> {fmtKm(pt.distanceKm)} · ± {pt.walkMin} mnt jalan</span><span><Icon name="clock" size={12} color="var(--green)" /> Jendela ambil: {pt.pickup} WIB</span></div>
                <div className="row" style={{ gap: 10 }}>
                  <Link className="btn btn--ghost btn--sm" to={`/maps/rute?to=${pt.id}`}><Icon name="navigation" size={14} />Buka Rute Maps</Link>
                  {pt.phone ? <a className="btn btn--ghost btn--sm" href={`tel:${pt.phone.replace(/[^\d+]/g, '')}`}><Icon name="phone" size={14} />Hubungi Mitra</a> : <button className="btn btn--ghost btn--sm" disabled><Icon name="phone" size={14} />Hubungi Mitra</button>}
                </div>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel__h"><b>Paket yang Diambil di {pt.name}</b><small>{o.items.reduce((a, i) => a + i.qty, 0)} Paket · {o.status === 'selesai' ? 'Sudah diserahkan' : 'Siap diserahkan'}</small></div>
            {o.items.map((i) => (
              <div key={i.name} className="mini__i" style={{ alignItems: 'center' }}>
                <img src={photo(pt.image)} alt="" style={{ width: 64, height: 64 }} />
                <div style={{ flex: 1 }}><b style={{ fontSize: 14 }}>{i.name}</b><small>Jumlah: {i.qty} {i.unit}{o.note ? ` · Catatan: ${o.note}` : ''}{co.bringOwnBag ? ' · Bawa tas sendiri' : ''}</small></div>
                <b className="price" style={{ fontSize: 16 }}>{rupiah(i.price * i.qty)}</b>
              </div>
            ))}
            {data.siblings.length > 1 && <p className="note-s">Pesanan ini juga mencakup {data.siblings.length - 1} paket lain di mitra lain — pilih tab di atas untuk menampilkan QR masing-masing mitra.</p>}
          </section>

          <section className="panel">
            <h2 style={{ fontSize: 16 }}>Cara Pengambilan via Scan QR Mitra</h2>
            <div className="how3">
              {[['Tiba di Lokasi Mitra', 'Datang sesuai jam ambil dan menuju meja kasir / loket Sira.'], ['Mitra Scan QR Code', 'Tunjukkan layar QR Code ini agar staf mitra memindainya.'], ['Paket Diterima & Selesai', 'Status otomatis Selesai dan dampak penyelamatan tercatat!']].map(([t, d], i) => (
                <div key={t}><b><span>{i + 1}</span>{t}</b><p>{d}</p></div>
              ))}
            </div>
          </section>
        </div>
      </div>
      {zoom && (
        <Modal title={`Kode Ambil ${code}`} onClose={() => setZoom(false)} wide>
          <div className="zoomqr"><img src={qr} alt={`QR Code ${code}`} /><b>{code}</b><small>Naikkan kecerahan layar agar mudah dipindai.</small></div>
        </Modal>
      )}
    </div>
  );
}
