import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import { ErrorState } from '../components/Feedback';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { rupiah } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const TYPES = ['Restoran', 'Katering', 'Ritel', 'Rumah Tangga', 'Pasar'];
const SETTINGS = [
  ['notifyNewOrder', 'Notifikasi Pesanan Baru', 'Beri tahu saat ada pembeli memesan paket'],
  ['autoAccept', 'Auto-Terima Pesanan', 'Pesanan langsung berstatus Siap Diambil tanpa konfirmasi manual'],
  ['lowStockAlert', 'Peringatan Stok Menipis', 'Ingatkan saat stok paket tersisa 3 atau kurang'],
  ['acceptCash', 'Terima Pembayaran Tunai', 'Izinkan pembeli membayar tunai saat verifikasi QR di kasir'],
  ['showBagBadge', 'Tampilkan Lencana Bawa Tas', 'Tandai pesanan pembeli yang membawa tas/wadah sendiri'],
  ['autoCloseWhenEmpty', 'Tutup Otomatis Saat Stok Habis', 'Toko disembunyikan dari peta bila semua paket habis'],
];
const colon = (t) => t.replace('.', ':'), dot = (t) => t.replace(':', '.');

function Switch({ on, onChange, label }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`sw${on ? ' is-on' : ''}`} onClick={() => onChange(!on)}><i /></button>;
}

export default function MitraProfile() {
  const nav = useNavigate();
  const { logout } = useAuth();
  const toast = useToast();
  const { data, error, reload } = useApi('/mitra/profile', { auth: true });
  const [pt, setPt] = useState(null);
  const [f, setF] = useState(null);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);
  const [bank, setBank] = useState({ name: '', account: '', holder: '' });
  const [amount, setAmount] = useState('');

  useEffect(() => { if (data) { setPt(data.partner); setF({ fullName: data.partner.fullName, type: data.partner.type, phone: data.partner.phone, address: data.partner.address, pickupStart: colon(data.partner.pickupStart), pickupEnd: colon(data.partner.pickupEnd) }); } }, [data]);
  if (error) return <div className="wrap"><ErrorState error={error} onRetry={reload} /></div>;
  if (!pt || !f) return <div className="wrap pagepad"><div className="skeleton" style={{ height: 420 }} /></div>;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function run(fn, ok) { try { const r = await fn(); if (r?.partner) setPt(r.partner); if (ok) toast(ok, 'success'); return true; } catch (e) { toast(e.message, 'error'); return false; } }
  const save = async (e) => { e.preventDefault(); setSaving(true); await run(() => api('/mitra/profile', { method: 'PATCH', body: { ...f, pickupStart: dot(f.pickupStart), pickupEnd: dot(f.pickupEnd) } }), 'Profil toko tersimpan.'); setSaving(false); };
  const toggle = (k) => (v) => run(() => api('/mitra/settings', { method: 'PATCH', body: { [k]: v } }), 'Pengaturan disimpan.');
  const saveBank = async (e) => { e.preventDefault(); if (await run(() => api('/mitra/bank', { method: 'PATCH', body: bank }), 'Rekening tersimpan.')) setModal(null); };
  const withdraw = async (e) => { e.preventDefault(); if (await run(() => api('/mitra/withdraw', { method: 'POST', body: { amount: Number(amount) } }), 'Penarikan diajukan. Dana diproses 1×24 jam.')) { setModal(null); setAmount(''); } };

  return (
    <div className="wrap pagepad">
      <div className="pagehead"><div><h1>Profil &amp; Pengaturan Mitra</h1><p>Kelola informasi usaha, jadwal pengambilan, pencairan dana, dan preferensi toko.</p></div></div>
      <div className="profgrid">
        <div className="profgrid__l">
          <div className="sumcard">
            <div className="row" style={{ gap: 14 }}><span className="avatar" style={{ borderRadius: 18 }}><Icon name="store" size={28} color="#fff" /></span><div style={{ minWidth: 0 }}><h2 style={{ fontSize: 18 }}>{pt.name}</h2><span className="tag" style={{ margin: '4px 0 0' }}>{pt.typeLabel}{pt.verified ? ' Terverifikasi' : ' · Menunggu verifikasi'}</span><small className="ell" style={{ display: 'block', marginTop: 4 }}>★ {pt.rating.toFixed(1)} · {pt.address}</small></div></div>
            <div className="kv" style={{ padding: 0 }}><div><b>Status Toko: {pt.storeOpen ? 'Buka' : 'Tutup'}</b><small>Menerima pesanan surplus hari ini</small></div><Switch on={pt.storeOpen} label="Status toko" onChange={(v) => run(() => api('/mitra/settings', { method: 'PATCH', body: { storeOpen: v } }), v ? 'Toko dibuka.' : 'Toko ditutup. Produk disembunyikan dari pembeli.')} /></div>
            <button type="button" className="plogout" onClick={() => { logout(); nav('/masuk'); }}><Icon name="log-out" size={16} color="#b93829" />Keluar dari Akun Mitra</button>
          </div>
          <div className="sumcard">
            <div className="row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 14 }}>Saldo Pendapatan Mitra</b><Icon name="wallet" size={18} color="var(--green)" /></div>
            <div className="bigmoney">{rupiah(pt.balance)}</div>
            <small style={{ color: 'var(--ink-2)' }}>{pt.bank.set ? `${pt.bank.name} ${pt.bank.account} a.n. ${pt.bank.holder}` : 'Rekening pencairan belum diatur'}</small>
            <div className="row" style={{ gap: 10 }}>
              <button className="btn btn--solid btn--sm" style={{ flex: 1 }} onClick={() => (pt.bank.set ? setModal('wd') : (setBank({ name: '', account: '', holder: '' }), setModal('bank')))}>Tarik Saldo</button>
              <button className="btn btn--ghost btn--sm" style={{ flex: 1 }} onClick={() => { setBank({ name: pt.bank.name, account: '', holder: pt.bank.holder }); setModal('bank'); }}>Ubah Rekening</button>
            </div>
          </div>
        </div>
        <div className="profgrid__r">
          <form className="panel" onSubmit={save}>
            <div className="panel__h"><div><h2 style={{ fontSize: 18 }}>Profil &amp; Info Usaha</h2><small>Informasi ini tampil di halaman mitra dan peta pembeli.</small></div><button className="btn btn--solid btn--sm" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan Perubahan'}</button></div>
            <div className="fgrid">
              <label className="fld fld--full"><span>Nama Usaha / Mitra</span><input value={f.fullName} onChange={set('fullName')} required minLength={3} maxLength={160} /></label>
              <label className="fld"><span>Kategori Penyedia</span><select value={f.type} onChange={set('type')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className="fld"><span>Nomor WhatsApp Usaha</span><input value={f.phone} onChange={set('phone')} /></label>
              <label className="fld"><span>Jam Mulai Ambil (WIB)</span><input type="time" value={f.pickupStart} onChange={set('pickupStart')} /></label>
              <label className="fld"><span>Jam Batas Ambil (WIB)</span><input type="time" value={f.pickupEnd} onChange={set('pickupEnd')} /></label>
              <label className="fld fld--full"><span>Alamat Lengkap Usaha</span><input value={f.address} onChange={set('address')} required minLength={5} maxLength={255} /></label>
            </div>
          </form>
          <section className="panel">
            <div className="panel__h"><div><h2 style={{ fontSize: 18 }}>Pengaturan Toko &amp; Notifikasi</h2><small>Perubahan tersimpan otomatis.</small></div></div>
            {SETTINGS.map(([k, t, d]) => <div key={k} className="kv setrow"><div><b>{t}</b><small>{d}</small></div><Switch on={!!pt.settings[k]} label={t} onChange={toggle(k)} /></div>)}
          </section>
        </div>
      </div>
      {modal === 'bank' && (
        <Modal title="Rekening & Pencairan" onClose={() => setModal(null)}>
          <form className="mform" onSubmit={saveBank}>
            <label className="fld"><span>Nama Bank</span><input value={bank.name} onChange={(e) => setBank({ ...bank, name: e.target.value })} placeholder="BCA" required /></label>
            <label className="fld"><span>Nomor Rekening</span><input inputMode="numeric" value={bank.account} onChange={(e) => setBank({ ...bank, account: e.target.value })} required /></label>
            <label className="fld"><span>Nama Pemilik Rekening</span><input value={bank.holder} onChange={(e) => setBank({ ...bank, holder: e.target.value })} required /></label>
            <button className="btn btn--solid">Simpan Rekening</button>
          </form>
        </Modal>
      )}
      {modal === 'wd' && (
        <Modal title="Tarik Saldo" onClose={() => setModal(null)}>
          <form className="mform" onSubmit={withdraw}>
            <p className="mform__sub">Tersedia {rupiah(pt.balance)} · ke {pt.bank.name} {pt.bank.account}</p>
            <label className="fld"><span>Jumlah penarikan (Rp, min. 10.000)</span><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} required /></label>
            <button className="btn btn--solid" disabled={!amount}>Ajukan Penarikan</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
