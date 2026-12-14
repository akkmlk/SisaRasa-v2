import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorState } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { api } from '../lib/api';
import { photo } from '../lib/images';
import { rupiah } from '../lib/format';
import { useToast } from '../context/ToastContext';

export default function MitraProducts() {
  const toast = useToast();
  const [filter, setFilter] = useState('semua');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  const { data, error, reload } = useApi(`/mitra/products?filter=${filter}&q=${encodeURIComponent(q)}`, { auth: true });
  if (error) return <div className="wrap"><ErrorState error={error} onRetry={reload} /></div>;
  if (!data) return <div className="wrap pagepad"><div className="skeleton" style={{ height: 360 }} /></div>;
  const c = data.counts, name = data.partner.name;
  const pills = [['semua', 'Semua Produk', c.semua], ['aktif', 'Aktif', c.aktif], ['menipis', 'Stok Menipis', c.menipis], ['nonaktif', 'Nonaktif', c.nonaktif]];

  async function toggle(p) {
    try { await api(`/mitra/products/${p.id}`, { method: 'PATCH', body: { active: !p.active } }); toast(p.active ? 'Produk dijeda.' : 'Produk diaktifkan.', 'success'); reload(); } catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="wrap pagepad">
      <div className="pagehead">
        <div><h1>Kelola Produk Surplus</h1><p>Atur stok, harga hemat, dan jadwal pengambilan paket makanan di {name}.</p></div>
        <div className="row" style={{ gap: 12 }}>
          <label className="field-sm field-lg"><Icon name="search" size={16} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Cari nama produk..." aria-label="Cari produk" /></label>
          <Link to="/m/produk/baru" className="btn btn--solid btn--sm"><Icon name="plus" size={16} color="#fff" />Tambah Produk</Link>
        </div>
      </div>
      <div className="chips chips--wrap" role="tablist">{pills.map(([k, l, n]) => <button key={k} role="tab" aria-selected={filter === k} className={`chip${filter === k ? ' is-on' : ''}`} onClick={() => setFilter(k)}>{l} <b style={{ marginLeft: 6 }}>{n}</b></button>)}</div>

      {c.semua === 0 ? (
        <div className="emptycard">
          <span className="sechead__ic" style={{ width: 96, height: 96, borderRadius: 28 }}><Icon name="package" size={44} /></span>
          <h2>Belum Ada Produk Surplus yang Ditambahkan</h2>
          <p>Mulai unggah paket makanan layak konsumsi pertamamu agar masyarakat dan mahasiswa di sekitar {name} dapat langsung menemukannya di Beranda dan Maps.</p>
          <Link to="/m/produk/baru" className="btn btn--solid"><Icon name="plus" size={16} color="#fff" />Tambah Produk Pertama</Link>
          <div className="how3">{[['Unggah Foto Menarik', 'Foto makanan yang cerah & rapi meningkatkan minat pembeli hingga 2x lipat.'], ['Atur Harga Surplus', 'Berikan potongan 40–70% dari harga normal agar cepat habis sebelum jam tutup.'], ['Tentukan Jam Ambil', 'Tentukan jendela waktu pengambilan sehingga penyerahan via scan QR berjalan lancar.']].map(([t, d], i) => <div key={t}><b><span>{i + 1}</span>{t}</b><p>{d}</p></div>)}</div>
        </div>
      ) : (
        <div className="mgrid">
          {!data.products.length && <p className="muted-p">Tidak ada produk yang cocok.</p>}
          {data.products.map((p) => (
            <article key={p.id} className={`mprod${p.active ? '' : ' is-off'}`}>
              <div className="mprod__top"><span className={`stat stat--${!p.active ? 'cancel' : p.low ? 'wait' : 'ready'}`}>{!p.active ? 'Nonaktif' : p.low ? 'Stok Menipis' : 'Aktif'}</span><button className="linkbtn" onClick={() => toggle(p)}>{p.active ? 'Jeda' : 'Aktifkan'}</button></div>
              <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
                <img src={photo(p.image, p.imageUrl)} alt="" />
                <div style={{ minWidth: 0 }}><h3>{p.name}</h3><div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><b className="price" style={{ fontSize: 16 }}>{rupiah(p.price)}</b><span className="strike">{rupiah(p.normalPrice)}</span><span className="tag" style={{ margin: 0, background: 'var(--cream)' }}>-{p.discountPercent}%</span></div></div>
              </div>
              <div className="mprod__m"><span><Icon name="clock" size={13} />{p.pickup}</span><span>{p.active ? `· ${p.soldToday} terjual hari ini` : '· Dijeda sementara'}</span></div>
              <div className="mprod__f"><span>Stok {p.unit[0].toUpperCase() + p.unit.slice(1)}: <b className={p.low ? 'low' : ''}>{p.stock}</b></span><Link to={`/m/produk/${p.id}`} className="btn btn--ghost btn--sm"><Icon name="pencil" size={13} />Edit</Link></div>
            </article>
          ))}
        </div>
      )}
      <div style={{ height: 120 }} />
    </div>
  );
}
