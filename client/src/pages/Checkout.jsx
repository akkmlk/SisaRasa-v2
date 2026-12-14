import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import Checkbox from '../components/Checkbox';
import { FlowSteps } from '../components/Stepper';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { photo } from '../lib/images';
import { rupiah } from '../lib/format';

const toMin = (s) => { const [h, m] = s.split('.').map(Number); return h * 60 + m; };
const fmt = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}.${String(n % 60).padStart(2, '0')}`;

// Slot per 60 menit dari jendela pengambilan mitra pertama (sesuai contoh di desain).
function slotsFrom(window) {
  const [a, b] = window.split('–').map((s) => toMin(s.trim()));
  const out = [];
  for (let t = a; t < b; t += 60) out.push(`${fmt(t)} – ${fmt(Math.min(t + 60, b))}`);
  return out;
}

export default function Checkout() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, refreshUser } = useAuth();
  const { items, summary, reload } = useCart();
  const chosen = useMemo(() => items.filter((i) => i.selected), [items]);
  const slots = useMemo(() => (chosen.length ? slotsFrom(chosen[0].product.pickup) : []), [chosen]);
  const [slot, setSlot] = useState('');
  const [method, setMethod] = useState('qris');
  const [bag, setBag] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (slots.length && !slots.includes(slot)) setSlot(slots[0]); }, [slots, slot]);

  if (!chosen.length) return <Navigate to="/keranjang" replace />;

  const methods = [
    { id: 'qris', icon: 'qr', title: 'QRIS (Instan)', badge: 'Rekomendasi', sub: 'GoPay, OVO, DANA, ShopeePay, M-Banking' },
    { id: 'saldo', icon: 'wallet', title: 'Saldo Sira', sub: `Saldo tersedia ${rupiah(user.balance)} · Tanpa admin`, disabled: user.balance < summary.payable },
    { id: 'va', icon: 'landmark', title: 'Transfer Virtual Account', sub: 'BCA, Mandiri, BNI, BRI (Verifikasi otomatis)' },
    { id: 'tunai', icon: 'banknote', title: 'Bayar Tunai di Mitra', sub: 'Bayar langsung saat mitra memindai QR Code' },
  ];
  const current = methods.find((m) => m.id === method);

  async function pay() {
    setBusy(true);
    try {
      const { orders } = await api('/orders', { method: 'POST', body: { slot, paymentMethod: method, bringOwnBag: bag } });
      const first = orders[0];
      await Promise.all([reload(), refreshUser()]);
      nav(`/pesanan/${first.code}/qr`, { replace: true });
    } catch (e) {
      toast(e.message, 'error');
      reload().catch(() => {});
    } finally { setBusy(false); }
  }

  return (
    <div className="wrap--md cartpage">
      <div className="pagehead">
        <div className="row" style={{ gap: 16 }}>
          <Link to="/keranjang" className="btn btn--ghost"><Icon name="arrow-left" size={16} />Keranjang</Link>
          <div><h1>Checkout Pesanan</h1><p>Konfirmasi jadwal pengambilan dan metode pembayaran sebelum menerima QR Code.</p></div>
        </div>
        <FlowSteps step={2} />
      </div>

      <div className="cols">
        <div className="cols__main">
          <section className="panel">
            <div className="panel__h"><b className="row" style={{ gap: 8 }}><Icon name="qr" size={18} color="var(--green)" />Detail Pengambilan Produk</b><span className="okpill"><Icon name="check" size={14} color="var(--green)" />Ambil Sendiri · Scan QR di Mitra</span></div>
            <div className="split">
              <div>
                <p className="lbl"><Icon name="clock" size={14} />Pilih Waktu Pengambilan (Hari Ini)</p>
                <div className="chips chips--wrap" role="radiogroup" aria-label="Waktu pengambilan">
                  {slots.map((s) => <button key={s} role="radio" aria-checked={s === slot} className={`chip chip--sm${s === slot ? ' is-on' : ''}`} onClick={() => setSlot(s)}>{s}</button>)}
                </div>
              </div>
              <div className="who">
                <p className="lbl" style={{ justifyContent: 'space-between' }}><span className="row" style={{ gap: 6 }}><Icon name="user" size={14} />Data Pengambil</span><button className="linkbtn" onClick={() => toast('Ubah data pengambil hadir di halaman Profil (tahap berikutnya).')}>Ubah</button></p>
                <b>{user.name}{user.phone ? ` · ${user.phone}` : ''}</b>
                <small>{user.role} · {user.email}</small>
              </div>
            </div>
            <div className="bag"><label className="row" style={{ gap: 10 }}><Checkbox checked={bag} onChange={setBag} label="Saya membawa tas atau wadah belanja sendiri" /><span>Saya membawa tas / wadah belanja sendiri</span></label><span className="eco-pts"><Icon name="leaf" size={14} color="var(--green)" />+15 Eco Poin Sira</span></div>
          </section>

          <section className="panel">
            <div className="panel__h"><b className="row" style={{ gap: 8 }}><Icon name="shopping-bag" size={18} color="var(--green)" />Paket yang Akan Diambil ({summary.count} Paket)</b><small>Semua lokasi dalam radius 1 km</small></div>
            <div className="mini">
              {chosen.map((i) => (
                <div key={i.productId} className="mini__i"><img src={photo(i.product.image, i.product.imageUrl)} alt="" /><div><b>{i.product.name}</b><small>{i.product.partner.name} · {i.product.partner.distanceKm} km</small><span>{i.qty}x · {rupiah(i.product.price)}</span></div></div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel__h"><b className="row" style={{ gap: 8 }}><Icon name="wallet" size={18} color="var(--green)" />Pilih Metode Pembayaran</b></div>
            <div className="pay" role="radiogroup" aria-label="Metode pembayaran">
              {methods.map((m) => (
                <button key={m.id} role="radio" aria-checked={m.id === method} disabled={m.disabled} className={`pay__o${m.id === method ? ' is-on' : ''}`} onClick={() => setMethod(m.id)}>
                  <span className="pay__ic"><Icon name={m.icon} size={20} color="var(--green)" /></span>
                  <span className="pay__t"><b>{m.title}{m.badge && <em>{m.badge}</em>}</b><small>{m.disabled ? 'Saldo tidak cukup untuk pesanan ini' : m.sub}</small></span>
                  <i className="radio" />
                </button>
              ))}
            </div>
          </section>
        </div>

        <aside className="cols__side">
          <div className="sumcard">
            <h2>Ringkasan Pembayaran</h2>
            <div className="voucher" style={{ cursor: 'default' }}><span className="row" style={{ gap: 10 }}><Icon name={current.icon} size={16} color="var(--green)" /><b>{current.title.replace(' (Instan)', ' (Pembayaran Instan)')}</b></span><span className="tag" style={{ margin: 0 }}>Aktif</span></div>
            <dl className="sum">
              <div><dt>Subtotal ({summary.count} paket surplus)</dt><dd>{rupiah(summary.payable)}</dd></div>
              <div><dt>Total Penghematan Surplus</dt><dd style={{ color: 'var(--green-light)' }}>Hemat {rupiah(summary.saving)}</dd></div>
              <div><dt>Biaya Pengambilan (Ambil Sendiri)</dt><dd style={{ color: 'var(--green-light)' }}>Gratis</dd></div>
              <div><dt>Biaya Layanan Aplikasi</dt><dd>Rp 0</dd></div>
            </dl>
            <hr />
            <div className="total"><b>Total Bayar</b><span>{rupiah(summary.payable)}</span></div>
            <div className="eco"><Icon name="qr" size={20} color="var(--green)" /><p>Setelah bayar, QR Code Pengambilan otomatis aktif untuk di-scan oleh mitra saat kamu tiba.</p></div>
            <button className="btn btn--solid" style={{ width: '100%' }} disabled={busy || !slot} onClick={pay}><Icon name="shield-check" size={18} color="#fff" />{busy ? 'Memproses…' : 'Bayar & Dapatkan QR Ambil'}</button>
          </div>
          <div className="guarantee"><Icon name="shield-check" size={20} color="var(--green)" /><p>Transaksi aman · Dana kembali 100% jika stok mitra habis di lokasi.</p></div>
        </aside>
      </div>
    </div>
  );
}
