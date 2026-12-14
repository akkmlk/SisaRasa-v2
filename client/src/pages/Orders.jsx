import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import ReviewModal from '../components/ReviewModal';
import { EmptyState, ErrorState } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { api } from '../lib/api';
import { fmtDate, fmtTime, isToday } from '../lib/geo';
import { photo } from '../lib/images';
import { rupiah } from '../lib/format';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

const STATUS = { baru: ['Menunggu Disiapkan', 'wait'], siap_diambil: ['Siap Diambil', 'ready'], selesai: ['Selesai', 'done'], dibatalkan: ['Dibatalkan', 'cancel'] };

function metaLine(o) {
  if (o.status === 'selesai') return `${fmtDate(o.completedAt)} · Diambil ${fmtTime(o.completedAt)}`;
  if (o.status === 'dibatalkan') return `${fmtDate(o.createdAt)} · Dibatalkan mitra`;
  return `${isToday(`${o.pickupDate}T12:00:00+07:00`) ? 'Hari ini' : fmtDate(`${o.pickupDate}T12:00:00+07:00`)} · Ambil ${o.window}`;
}

function OrderCard({ o, onReview, onShowReview }) {
  const nav = useNavigate();
  const toast = useToast();
  const { reload } = useCart();
  const it = o.items[0], more = o.items.length - 1, qty = o.items.reduce((s, i) => s + i.qty, 0);
  const [busy, setBusy] = useState(false);
  const [label, tone] = STATUS[o.status];

  async function again() {
    setBusy(true);
    try {
      const r = await api(`/orders/${o.code}/reorder`, { method: 'POST' });
      await reload();
      toast(r.added ? 'Paket dimasukkan ke keranjang.' : 'Paket ini sedang tidak tersedia.', r.added ? 'success' : 'error');
      if (r.added) nav('/keranjang');
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  }

  const desc = {
    baru: 'Menunggu mitra menyiapkan pesananmu. Kode ambil sudah aktif.',
    siap_diambil: `Tunjukkan kode ambil ${o.code} di kasir mitra saat pengambilan.`,
    selesai: o.review ? `Ulasan terkirim (★ ${o.review.rating.toFixed(1)})${o.review.comment ? ` — “${o.review.comment}”` : ''}` : 'Paket telah diterima dalam kondisi segar. Yuk beri ulasan untuk mitra!',
    dibatalkan: `Alasan: ${o.cancelReason || 'Dibatalkan oleh mitra.'}${o.refunded ? ` Dana ${rupiah(o.refunded)} telah dikembalikan otomatis.` : ''}`,
  }[o.status];

  return (
    <article className="ord">
      <header className="ord__h">
        <span className="ord__m"><Icon name="store" size={14} color="var(--green)" /><b>{o.partner.name} · {o.partner.type}</b><span>· {o.code} · {metaLine(o)}</span></span>
        <span className={`stat stat--${tone}`}>{label}</span>
      </header>
      <div className="ord__b">
        <img src={photo(o.partner.image)} alt="" />
        <div className="ord__t"><b>{it.name} ({it.qty} {it.unit}){more > 0 ? ` + ${more} lainnya` : ''}</b><p>{desc}</p></div>
        <div className="ord__r">
          {o.status === 'dibatalkan'
            ? <div className="ord__p"><small>Dana Dikembalikan</small><b>{rupiah(o.refunded || o.subtotal)}</b></div>
            : <div className="ord__p"><small className="save">Hemat {rupiah(o.saving)}</small><b>{rupiah(o.subtotal)}</b></div>}
          <div className="ord__a">
            {(o.status === 'baru' || o.status === 'siap_diambil') && (<>
              <Link className="btn btn--ghost btn--sm" to={`/maps/rute?to=${o.partner.id}`}><Icon name="navigation" size={14} />Lihat Rute</Link>
              <Link className="btn btn--solid btn--sm" to={`/pesanan/${o.code}/qr`}><Icon name="qr" size={14} color="#fff" />Tunjukkan Kode Ambil</Link>
            </>)}
            {o.status === 'selesai' && (<>
              <button className="btn btn--ghost btn--sm" disabled={busy} onClick={again}>Pesan Lagi</button>
              {o.review ? <button className="btn btn--solid btn--sm" onClick={() => onShowReview(o)}>Lihat Ulasan</button> : <button className="btn btn--solid btn--sm" onClick={() => onReview(o)}>Beri Ulasan</button>}
            </>)}
            {o.status === 'dibatalkan' && <Link className="btn btn--solid btn--sm" to={`/cari?q=${encodeURIComponent(it.name.split(' ').slice(0, 2).join(' '))}`}>Cari Paket Serupa</Link>}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function Orders() {
  const [tab, setTab] = useState('semua');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [reviewing, setReviewing] = useState(null);
  const [viewing, setViewing] = useState(null);
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  const { data, error, loading, reload } = useApi(`/orders?tab=${tab}&q=${encodeURIComponent(q)}`, { auth: true });
  const tabs = [['semua', 'Semua Pesanan', data?.counts.semua], ['selesai', 'Selesai', data?.counts.selesai], ['dibatalkan', 'Dibatalkan', data?.counts.dibatalkan]];
  const firstActive = data?.orders.find((o) => o.status === 'siap_diambil' || o.status === 'baru');

  return (
    <div className="wrap--md pagepad">
      <div className="pagehead">
        <div><h1>Daftar Pesanan</h1><p>Pantau status pesanan aktif, jadwal pengambilan, dan riwayat transaksimu.</p></div>
        <label className="field-sm field-lg"><Icon name="search" size={16} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Cari kode pesanan atau mitra..." aria-label="Cari pesanan" /></label>
      </div>
      <div className="tabs" role="tablist">
        {tabs.map(([k, l, n]) => <button key={k} role="tab" aria-selected={tab === k} className={`tab${tab === k ? ' is-on' : ''}`} onClick={() => setTab(k)}>{l}<em>{n ?? '–'}</em></button>)}
      </div>
      <div className="cols cols--orders">
        <div className="cols__main">
          {error && <ErrorState error={error} onRetry={reload} />}
          {loading && !data && Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton" style={{ height: 146 }} />)}
          {data && !data.orders.length && <EmptyState title="Belum ada pesanan" text={q ? 'Tidak ada pesanan yang cocok dengan pencarianmu.' : 'Pesanan yang kamu buat akan muncul di sini.'} to="/" cta="Cari paket surplus" />}
          {data?.orders.map((o) => <OrderCard key={o.id} o={o} onReview={setReviewing} onShowReview={setViewing} />)}
        </div>
        <aside className="cols__side">
          <div className="sumcard">
            <div className="row" style={{ gap: 12 }}><span className="sechead__ic" style={{ width: 40, height: 40, borderRadius: 12 }}><Icon name="clipboard-list" size={18} /></span><div><h2 style={{ fontSize: 17 }}>Ringkasan Pesanan</h2><small style={{ color: 'var(--ink-2)' }}>Status dan aktivitas transaksimu</small></div></div>
            {[['Pesanan aktif', 'Siap diambil hari ini via QR', `${data?.summary.aktif ?? '–'} Pesanan`], ['Pesanan selesai', 'Riwayat transaksi berhasil', `${data?.summary.selesai ?? '–'} Pesanan`], ['Total hemat pesanan', 'Selisih dari harga normal', rupiah(data?.summary.totalSaving ?? 0)]].map(([a, b, c]) => (
              <div key={a} className="kv"><div><b>{a}</b><small>{b}</small></div><strong>{c}</strong></div>
            ))}
          </div>
          <div className="sumcard">
            <h2 style={{ fontSize: 17 }}>Info Pengambilan Pesanan</h2>
            {['Datang ke lokasi mitra sesuai jadwal pengambilan pada detail pesanan.', `Tunjukkan QR Code atau kode pesanan (${firstActive?.code || 'SIRA-xxxx'}) di kasir mitra untuk dipindai.`, 'Periksa kelengkapan paket pesananmu sebelum meninggalkan lokasi mitra.'].map((t, i) => (
              <div key={i} className="howto"><span>{i + 1}</span><p>{t}</p></div>
            ))}
          </div>
        </aside>
      </div>
      {reviewing && <ReviewModal code={reviewing.code} title={reviewing.items[0].name} onClose={() => setReviewing(null)} onDone={reload} />}
      {viewing && (
        <Modal title="Ulasanmu" onClose={() => setViewing(null)}>
          <div className="mform"><p className="mform__sub">{viewing.items[0].name} · {viewing.partner.name}</p><p className="rate" style={{ fontSize: 20 }}><Icon name="star" size={20} fill />{viewing.review.rating.toFixed(1)}</p><p>{viewing.review.comment || 'Tanpa komentar.'}</p></div>
        </Modal>
      )}
    </div>
  );
}
