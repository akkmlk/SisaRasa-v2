import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorState } from '../components/Feedback';
import { api, uploadFile } from '../lib/api';
import { useApi } from '../lib/useApi';
import { photo } from '../lib/images';
import { rupiah } from '../lib/format';
import { useToast } from '../context/ToastContext';

const CATS = ['Nasi & Lauk', 'Sayur & Rumahan', 'Kue & Camilan'];
const UNITS = ['porsi', 'paket', 'box', 'keranjang', 'platter'];
const dot = (t) => t.replace(':', '.'), colon = (t) => t.replace('.', ':');
const num = (v) => (v === '' ? NaN : Number(String(v).replace(/\D/g, '')));

export default function ProductForm() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const toast = useToast();
  const part = useApi('/mitra/profile', { auth: true });
  const prod = useApi(editing ? `/mitra/products/${id}` : null, { auth: true });
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (editing && prod.data) { const p = prod.data.product; setF({ name: p.name, menuCategory: p.menuCategory, description: p.description, normalPrice: String(p.normalPrice), price: String(p.price), stock: String(p.stock), unit: p.unit, pickupStart: colon(p.pickupStart), pickupEnd: colon(p.pickupEnd), imageUrl: p.imageUrl || '', image: p.image, active: p.active }); }
    if (!editing && part.data) { const pt = part.data.partner; setF({ name: '', menuCategory: 'Nasi & Lauk', description: '', normalPrice: '', price: '', stock: '5', unit: 'porsi', pickupStart: colon(pt.pickupStart), pickupEnd: colon(pt.pickupEnd), imageUrl: '', image: pt.image, active: true }); }
  }, [editing, prod.data, part.data]);

  if (prod.error || part.error) return <div className="wrap--md"><ErrorState error={prod.error || part.error} /></div>;
  if (!f || !part.data) return <div className="wrap--md pagepad"><div className="skeleton" style={{ height: 420 }} /></div>;
  const pt = part.data.partner;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const normal = num(f.normalPrice), price = num(f.price);
  const disc = normal > 0 && price > 0 && price < normal ? Math.round((1 - price / normal) * 100) : null;
  const today = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());

  async function pick(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast('Ukuran foto maksimal 5 MB.', 'error');
    setUp(true);
    try { const url = await uploadFile(file); setF((s) => ({ ...s, imageUrl: url })); } catch (e) { toast(e.message, 'error'); } finally { setUp(false); }
    return undefined;
  }

  async function save(publish) {
    const body = { name: f.name, menuCategory: f.menuCategory, description: f.description, normalPrice: normal, price, stock: num(f.stock), unit: f.unit, pickupStart: dot(f.pickupStart), pickupEnd: dot(f.pickupEnd), imageUrl: f.imageUrl || null, active: publish };
    if (!(normal > 0) || !(price > 0)) return toast('Isi harga normal dan harga surplus.', 'error');
    setBusy(true);
    try {
      await api(editing ? `/mitra/products/${id}` : '/mitra/products', { method: editing ? 'PATCH' : 'POST', body });
      toast(publish ? 'Produk dipublikasikan.' : 'Draft tersimpan (belum tampil ke pembeli).', 'success'); nav('/m/produk');
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
    return undefined;
  }

  return (
    <div className="wrap--md pagepad">
      <div className="pagehead">
        <div className="row" style={{ gap: 16, alignItems: 'flex-start' }}><Link to="/m/produk" className="btn btn--ghost"><Icon name="arrow-left" size={16} />Produk</Link><div><h1>{editing ? 'Edit Produk Surplus' : 'Tambah Produk Surplus Baru'}</h1><p>Lengkapi informasi paket makanan, harga hemat, stok, dan jadwal pengambilannya.</p></div></div>
        <div className="row" style={{ gap: 12 }}>
          <button className="btn btn--ghost" disabled={busy} onClick={() => save(false)}>{editing ? 'Nonaktifkan' : 'Simpan Draft'}</button>
          <button className="btn btn--solid btn--sm" disabled={busy} onClick={() => save(true)}>{busy ? 'Menyimpan…' : editing ? 'Simpan & Aktifkan' : 'Publikasikan Produk'}</button>
        </div>
      </div>
      <div className="pfgrid">
        <form className="panel" onSubmit={(e) => { e.preventDefault(); save(true); }} noValidate>
          <h2 className="fh">1. Foto &amp; Informasi Produk</h2>
          <div className="drop" onClick={() => fileRef.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && fileRef.current?.click()}>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png" hidden onChange={(e) => pick(e.target.files[0])} />
            {f.imageUrl ? <img src={f.imageUrl} alt="Foto produk" /> : <span className="sechead__ic" style={{ width: 52, height: 52, borderRadius: 16 }}><Icon name="upload" size={22} /></span>}
            <b>{up ? 'Mengunggah…' : f.imageUrl ? 'Ganti foto' : 'Unggah atau seret foto produk ke sini'}</b><small>Format JPG / PNG · Maks 5 MB · Foto cerah lebih menarik pembeli</small>
          </div>
          <label className="fld"><span>Nama Paket Surplus</span><input value={f.name} onChange={set('name')} maxLength={160} placeholder="Mis. Paket Nasi Ayam Bakar Madu + Lalapan" /></label>
          <label className="fld"><span>Kategori Produk</span><select value={f.menuCategory} onChange={set('menuCategory')}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="fld"><span>Deskripsi &amp; Isi Paket</span><textarea rows={3} maxLength={1000} value={f.description} onChange={set('description')} placeholder="Isi paket, cara penyajian, dan kondisi kesegarannya…" /></label>
          <h2 className="fh">2. Harga Hemat, Stok &amp; Jadwal Pengambilan</h2>
          {disc !== null && <p className="autosave"><Icon name="trending-up" size={14} color="var(--green)" />Otomatis Hemat {disc}%{price < 15000 ? ' · Masuk Kategori < Rp 15rb' : ''}</p>}
          <div className="fgrid">
            <label className="fld"><span>Harga Normal (Rp)</span><input inputMode="numeric" value={f.normalPrice} onChange={set('normalPrice')} placeholder="35000" /></label>
            <label className="fld"><span>Harga Surplus Sira (Rp)</span><input inputMode="numeric" value={f.price} onChange={set('price')} placeholder="14000" /></label>
            <label className="fld"><span>Jumlah Stok</span><div className="row" style={{ gap: 8 }}><input inputMode="numeric" value={f.stock} onChange={set('stock')} style={{ flex: 1 }} /><select value={f.unit} onChange={set('unit')} aria-label="Satuan">{UNITS.map((u) => <option key={u}>{u}</option>)}</select></div></label>
            <label className="fld"><span>Tanggal Berlaku</span><input value={`Hari Ini · ${today}`} readOnly /></label>
            <label className="fld"><span>Jam Mulai Ambil (WIB)</span><input type="time" value={f.pickupStart} onChange={set('pickupStart')} /></label>
            <label className="fld"><span>Jam Batas Ambil (WIB)</span><input type="time" value={f.pickupEnd} onChange={set('pickupEnd')} /></label>
          </div>
        </form>
        <aside className="preview">
          <small className="lbl">Live Preview Kartu Pembeli</small>
          <article className="pcard">
            <div className="pcard__photo"><img src={f.imageUrl || photo(f.image)} alt="" />{disc !== null && <span className="pill pill--sale"><Icon name="tag" size={12} />Hemat {disc}%</span>}<span className="pill pill--stock">Tersisa {num(f.stock) || 0} {f.unit}</span></div>
            <div className="pcard__body">
              <div className="pcard__meta"><span><Icon name="store" size={13} color="var(--green)" />{pt.name} · {pt.type}</span><span className="rate"><Icon name="star" size={13} fill />{pt.rating.toFixed(1)}</span></div>
              <h3>{f.name || 'Nama paket surplus'}</h3>
              <div className="pcard__time"><Icon name="clock" size={13} />Ambil hari ini · {dot(f.pickupStart)} – {dot(f.pickupEnd)} WIB</div>
              <div className="pcard__foot"><span className="row" style={{ gap: 8 }}><span className="price">{price > 0 ? rupiah(price) : 'Rp 0'}</span>{normal > 0 && <span className="strike">{rupiah(normal)}</span>}</span><span className="add"><Icon name="plus" size={14} />Tambah</span></div>
            </div>
          </article>
          <p className="eco" style={{ marginTop: 16 }}><Icon name="leaf" size={20} color="var(--green)" /><span style={{ fontSize: 12, fontWeight: 600, color: 'var(--green)' }}>Produk dengan harga di bawah Rp 15.000 otomatis muncul di section Hemat Beranda pembeli!</span></p>
        </aside>
      </div>
    </div>
  );
}
