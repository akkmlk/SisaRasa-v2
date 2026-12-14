import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import { ErrorState } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { api } from '../lib/api';
import { rupiah } from '../lib/format';
import { useToast } from '../context/ToastContext';

const PAY = { qris: 'Lunas via QRIS', saldo: 'Lunas via Saldo Sira', va: 'Lunas via Virtual Account', tunai: 'Bayar Tunai di Kasir' };
const REASONS = ['Stok habis', 'Pembeli meminta pembatalan', 'Kendala operasional toko', 'Lainnya'];

function CancelModal({ order, onClose, onDone }) {
  const toast = useToast();
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true);
    try { await api(`/mitra/orders/${order.code}/cancel`, { method: 'POST', body: { reason } }); toast('Pesanan dibatalkan. Stok dikembalikan.', 'success'); onDone(); onClose(); }
    catch (x) { toast(x.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal title={`Batalkan ${order.code}?`} onClose={onClose}>
      <form className="mform" onSubmit={submit}>
        <p className="mform__sub">{order.payment.status === 'lunas' ? `Dana ${rupiah(order.subtotal)} dikembalikan otomatis ke Saldo Sira pembeli.` : 'Pesanan tunai: tidak ada dana yang dikembalikan.'}</p>
        <label className="fld"><span>Alasan pembatalan</span><select value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></label>
        <button className="btn btn--solid" style={{ background: '#9b2c1f' }} disabled={busy}>{busy ? 'Memproses…' : 'Ya, Batalkan Pesanan'}</button>
      </form>
    </Modal>
  );
}

export default function MitraOrders() {
  const toast = useToast();
  const [tab, setTab] = useState('aktif');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [cancel, setCancel] = useState(null);
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  const { data, error, reload } = useApi(`/mitra/orders?tab=${tab}&q=${encodeURIComponent(q)}`, { auth: true });
  useEffect(() => { const t = setInterval(reload, 15000); return () => clearInterval(t); }, [reload]); // pesanan baru muncul otomatis
  if (error) return <div className="wrap--md"><ErrorState error={error} onRetry={reload} /></div>;
  if (!data) return <div className="wrap pagepad"><div className="skeleton" style={{ height: 360 }} /></div>;
  const c = data.counts, s = data.summary;

  async function ready(o) {
    try { await api(`/mitra/orders/${o.code}/ready`, { method: 'POST' }); toast(`${o.code} ditandai siap diambil.`, 'success'); reload(); } catch (e) { toast(e.message, 'error'); }
  }
  const tabs = [['aktif', 'Aktif / Perlu Diambil', c.aktif], ['selesai', 'Selesai', c.selesai], ['dibatalkan', 'Dibatalkan', c.dibatalkan]];

  return (
    <div className="wrap pagepad">
      <div className="pagehead">
        <div><h1>Pesanan Masuk</h1><p>Pantau pesanan pembeli, siapkan paket surplus, dan verifikasi pengambilan via scan QR.</p></div>
        <label className="field-sm field-lg"><Icon name="search" size={16} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Cari kode pesanan atau nama pembeli..." aria-label="Cari pesanan" /></label>
      </div>
      <div className="tabs" role="tablist">{tabs.map(([k, l, n]) => <button key={k} role="tab" aria-selected={tab === k} className={`tab${tab === k ? ' is-on' : ''}`} onClick={() => setTab(k)}>{l}<em>{n}</em></button>)}</div>
      <div className="cols cols--orders">
        <div className="cols__main">
          {!data.orders.length && <div className="state"><h3>Tidak ada pesanan</h3><p>{q ? 'Tidak ada yang cocok dengan pencarianmu.' : 'Pesanan pada tab ini akan muncul di sini.'}</p></div>}
          {data.orders.map((o) => (
            <article key={o.code} className="ord">
              <header className="ord__h">
                <span className="ord__m"><b>{o.code}</b><span>· {o.buyer.name} · {o.status === 'baru' ? 'Pesanan Baru · Perlu Disiapkan' : o.status === 'siap_diambil' ? 'Siap Diambil' : o.status === 'selesai' ? 'Sudah Diambil' : 'Dibatalkan'}</span></span>
                <span className={`stat stat--${o.status === 'baru' ? 'wait' : o.status === 'siap_diambil' ? 'ready' : o.status === 'selesai' ? 'done' : 'cancel'}`}>{o.status === 'baru' ? 'Baru' : o.status === 'siap_diambil' ? 'Siap Diambil' : o.status === 'selesai' ? 'Selesai' : 'Dibatalkan'}</span>
              </header>
              <div className="ord__b">
                <div className="ord__t">
                  <b>{o.items.map((i) => `${i.qty}x ${i.name}`).join(' + ')}</b>
                  <p>{PAY[o.payment.method]} · Slot {o.pickupSlot}{o.payment.bag ? ' · Bawa tas sendiri' : ''}{o.note ? ` · Catatan: ${o.note}` : ''}{o.cancelReason ? ` · Alasan: ${o.cancelReason}` : ''}</p>
                </div>
                <div className="ord__r">
                  <div className="ord__p"><small>{o.payment.status === 'lunas' ? 'Sudah dibayar' : 'Tagih di kasir'}</small><b>{rupiah(o.subtotal)}</b></div>
                  <div className="ord__a">
                    {o.status === 'baru' && <button className="btn btn--solid btn--sm" onClick={() => ready(o)}>Tandai Siap Diambil</button>}
                    {(o.status === 'baru' || o.status === 'siap_diambil') && (<>
                      {o.buyer.phone && <a className="btn btn--ghost btn--sm" href={`tel:${o.buyer.phone.replace(/[^\d+]/g, '')}`}><Icon name="phone" size={14} />Hubungi Pembeli</a>}
                      <Link className="btn btn--solid btn--sm" to={`/m/scan?code=${o.code}`}><Icon name="scan-line" size={14} color="#fff" />Scan QR Pembeli</Link>
                      <button className="linkbtn" onClick={() => setCancel(o)}>Batalkan</button>
                    </>)}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
        <aside className="cols__side">
          <div className="sumcard">
            <h2 style={{ fontSize: 17 }}>Ringkasan Pesanan Hari Ini</h2>
            {[['Pesanan baru', 'Perlu disiapkan segera', `${s.baru} Pesanan`], ['Siap diambil', 'Menunggu scan QR pembeli', `${s.siap} Pesanan`], ['Selesai hari ini', 'Total transaksi berhasil', `${s.selesaiToday} Pesanan · ${rupiah(s.selesaiValue)}`]].map(([a, b, v]) => <div key={a} className="kv"><div><b>{a}</b><small>{b}</small></div><strong>{v}</strong></div>)}
          </div>
          <div className="sumcard">
            <h2 style={{ fontSize: 17 }}>Jadwal Kedatangan Pembeli</h2>
            {!data.schedule.length && <p className="muted-p" style={{ margin: 0 }}>Tidak ada jadwal aktif.</p>}
            {data.schedule.map((x) => <div key={x.slot} className="kv"><div><b>{x.slot} WIB</b><small>{x.buyers} pembeli · {x.packages} paket</small></div></div>)}
          </div>
        </aside>
      </div>
      {cancel && <CancelModal order={cancel} onClose={() => setCancel(null)} onDone={reload} />}
    </div>
  );
}
