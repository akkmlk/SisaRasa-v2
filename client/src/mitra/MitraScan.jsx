import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import jsQR from 'jsqr';
import Icon from '../components/Icon';
import Checkbox from '../components/Checkbox';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { fmtTime } from '../lib/geo';
import { rupiah } from '../lib/format';
import { useToast } from '../context/ToastContext';

const CODE = /SIRA-\d{4,6}/i;
const PAY = { qris: 'Lunas via QRIS', saldo: 'Lunas via Saldo Sira', va: 'Lunas via Virtual Account', tunai: 'Bayar tunai di kasir' };

export default function MitraScan() {
  const toast = useToast();
  const [params] = useSearchParams();
  const [manual, setManual] = useState(params.get('code') || '');
  const [order, setOrder] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState([false, false]);
  const [cam, setCam] = useState('starting'); // starting | on | denied | unsupported
  const [facing, setFacing] = useState('environment');
  const video = useRef(null), canvas = useRef(null), stream = useRef(null), raf = useRef(0), locked = useRef(false);
  const hist = useApi('/mitra/scans/today', { auth: true });

  const verify = useCallback(async (raw) => {
    const m = CODE.exec(String(raw)); const code = (m ? m[0] : String(raw)).trim().toUpperCase();
    if (!code || locked.current) return;
    locked.current = true; setBusy(true); setErr('');
    try { const r = await api('/mitra/scan', { method: 'POST', body: { code } }); setOrder(r.order); setChecks([false, false]); }
    catch (e) { setOrder(null); setErr(e.message); locked.current = false; }
    finally { setBusy(false); }
  }, []);

  useEffect(() => { if (params.get('code')) verify(params.get('code')); }, [params, verify]);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) { setCam('unsupported'); return undefined; }
    let dead = false;
    setCam('starting');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false }).then((s) => {
      if (dead) { s.getTracks().forEach((t) => t.stop()); return; }
      stream.current = s; video.current.srcObject = s; video.current.play().catch(() => {}); setCam('on');
      const tick = () => {
        const v = video.current, c = canvas.current;
        if (v && c && v.readyState === v.HAVE_ENOUGH_DATA && !locked.current) {
          c.width = v.videoWidth; c.height = v.videoHeight;
          const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(v, 0, 0);
          const q = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
          if (q?.data && CODE.test(q.data)) verify(q.data);
        }
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    }).catch(() => !dead && setCam('denied'));
    return () => { dead = true; cancelAnimationFrame(raf.current); stream.current?.getTracks().forEach((t) => t.stop()); };
  }, [facing, verify]);

  function fromImage(file) {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
      const q = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      URL.revokeObjectURL(img.src);
      if (q?.data) verify(q.data); else setErr('QR Code tidak terbaca pada gambar. Coba foto yang lebih jelas.');
    };
    img.src = URL.createObjectURL(file);
  }

  async function handover() {
    setBusy(true);
    try { await api(`/mitra/orders/${order.code}/handover`, { method: 'POST' }); toast(`${order.code} selesai. Paket diserahkan.`, 'success'); setOrder(null); setManual(''); locked.current = false; hist.reload(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const reset = () => { setOrder(null); setErr(''); locked.current = false; };

  return (
    <div className="wrap pagepad">
      <div className="pagehead">
        <div className="row" style={{ gap: 16, alignItems: 'flex-start' }}><Link to="/m" className="btn btn--ghost"><Icon name="arrow-left" size={16} />Dashboard</Link><div><h1>Scan QR Pembeli</h1><p>Arahkan kamera ke QR Code pembeli atau masukkan kode manual untuk memverifikasi pengambilan.</p></div></div>
        <span className={`stat stat--${cam === 'on' ? 'ready' : 'wait'}`}>{cam === 'on' ? 'Kamera Aktif · Siap Memindai' : cam === 'starting' ? 'Menyalakan kamera…' : 'Kamera tidak tersedia · gunakan kode manual'}</span>
      </div>
      <div className="scangrid">
        <section className="panel">
          <div className="cam">
            <video ref={video} muted playsInline aria-label="Pratinjau kamera" />
            <canvas ref={canvas} hidden />
            {cam !== 'on' && <div className="cam__msg"><Icon name="camera" size={36} color="#fff" /><p>{cam === 'denied' ? 'Izin kamera ditolak. Aktifkan kamera di browser atau pakai kode manual.' : cam === 'unsupported' ? 'Browser tidak mendukung kamera. Pakai kode manual atau unggah foto QR.' : 'Meminta izin kamera…'}</p></div>}
            <i className="cam__frame" />
            <small className="cam__hint">Posisikan QR Code di dalam bingkai · Jaga jarak 15–25 cm</small>
          </div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn--ghost btn--sm" onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}><Icon name="refresh-cw" size={14} />Balik Kamera</button>
            <label className="btn btn--ghost btn--sm" style={{ cursor: 'pointer' }}><Icon name="image" size={14} />Dari Galeri<input type="file" accept="image/*" hidden onChange={(e) => { fromImage(e.target.files[0]); e.target.value = ''; }} /></label>
          </div>
          <form className="manual" onSubmit={(e) => { e.preventDefault(); locked.current = false; verify(manual); }}>
            <label className="fld"><span><Icon name="keyboard" size={14} /> Masukkan Kode Pesanan Manual</span><input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="SIRA-8421" aria-label="Kode pesanan" autoComplete="off" /></label>
            <button className="btn btn--solid btn--sm" disabled={busy || !manual.trim()}>Verifikasi Kode</button>
          </form>
          {err && <p className="autherr" role="alert">{err}</p>}
        </section>

        <div className="scangrid__r">
          {order ? (
            <section className="panel result">
              <div className="row" style={{ justifyContent: 'space-between' }}><span className="okpill"><Icon name="check" size={14} color="var(--green)" />QR Code Valid · Siap Diserahkan</span><button className="linkbtn" onClick={reset}>Scan ulang</button></div>
              <div><h2 style={{ fontSize: 20 }}>{order.code}</h2><p className="muted-p" style={{ margin: '4px 0 0' }}>Pembeli: <b>{order.buyer.name}</b> · {order.buyer.role} · Slot {order.pickupSlot}</p></div>
              {order.items.map((i) => <div key={i.name} className="kv" style={{ padding: 0 }}><div><b>{i.qty}x {i.name}</b>{order.note && <small>Catatan: {order.note}</small>}</div><strong>{rupiah(i.price * i.qty)}</strong></div>)}
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><span className={`stat stat--${order.payment.status === 'lunas' ? 'done' : 'wait'}`}>{PAY[order.payment.method]}</span>{order.payment.bag && <span className="eco-pts"><Icon name="leaf" size={13} color="var(--green)" />Bawa tas sendiri</span>}</div>
              {order.payment.status !== 'lunas' && <p className="note-s" style={{ color: '#b4691c' }}>Terima pembayaran tunai {rupiah(order.subtotal)} sebelum menyerahkan paket.</p>}
              <div className="checks">
                {['Jumlah & jenis paket sesuai pesanan', 'Paket dalam kondisi layak konsumsi'].map((t, i) => <label key={t} className="row" style={{ gap: 10 }}><Checkbox checked={checks[i]} onChange={(v) => setChecks((c) => c.map((x, j) => (j === i ? v : x)))} label={t} /><span>{t}</span></label>)}
              </div>
              <button className="btn btn--solid" disabled={busy || !checks.every(Boolean)} onClick={handover}>Konfirmasi Paket Diserahkan</button>
            </section>
          ) : (
            <section className="panel"><b>Menunggu pemindaian…</b><p className="muted-p" style={{ margin: 0 }}>Setelah QR terbaca, detail pesanan dan tombol konfirmasi serah-terima akan muncul di sini.</p></section>
          )}
          <section className="panel">
            <div className="panel__h"><b>Riwayat Scan Hari Ini</b><small>{hist.data?.count ?? 0} pesanan selesai</small></div>
            {hist.data?.recent.map((r) => <div key={r.code} className="kv" style={{ padding: 0 }}><div><b>{r.code} · {r.buyer}</b><small>{r.item}</small></div><small>{fmtTime(r.at)}</small></div>)}
            {!hist.data?.recent.length && <p className="muted-p" style={{ margin: 0 }}>Belum ada pengambilan hari ini.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
