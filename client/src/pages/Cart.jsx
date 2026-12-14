import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import Checkbox from '../components/Checkbox';
import { FlowSteps, QtyStepper } from '../components/Stepper';
import { EmptyState } from '../components/Feedback';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { photo } from '../lib/images';
import { rupiah } from '../lib/format';

export default function Cart() {
  const nav = useNavigate();
  const toast = useToast();
  const { items, summary, loading, setQty, setSelected, selectAll, remove, removeSelected } = useCart();

  const groups = useMemo(() => {
    const map = new Map();
    items.forEach((i) => { const k = i.product.partnerId; (map.get(k) || map.set(k, []).get(k)).push(i); });
    return [...map.values()];
  }, [items]);

  const allSelected = items.length > 0 && items.every((i) => i.selected);

  return (
    <div className="wrap--md cartpage">
      <div className="pagehead">
        <div className="row" style={{ gap: 16 }}>
          <Link to="/" className="btn btn--ghost"><Icon name="arrow-left" size={16} />Beranda</Link>
          <div>
            <h1>Keranjang Belanja</h1>
            <p>{items.length ? `${summary.totalLines} paket surplus layak konsumsi dari ${summary.partnerCount} mitra terdekat` : 'Belum ada paket di keranjangmu'}</p>
          </div>
        </div>
        <FlowSteps step={1} />
      </div>

      {!items.length ? (
        loading ? <div className="skeleton" style={{ height: 260 }} /> :
        <EmptyState title="Keranjangmu masih kosong" text="Pilih paket surplus dari mitra terdekat untuk mulai menyelamatkan makanan." to="/" cta="Cari paket surplus" />
      ) : (
        <div className="cols">
          <div className="cols__main">
            <div className="selbar">
              <div className="row" style={{ gap: 12 }}>
                <Checkbox size={20} checked={allSelected} onChange={(v) => selectAll(v)} label="Pilih semua" />
                <b>Pilih Semua ({items.length} Paket)</b>
                <span className="tag" style={{ margin: 0, background: 'var(--cream)', borderRadius: 999, padding: '4px 10px' }}>Total Hemat {rupiah(items.reduce((s, i) => s + (i.product.normalPrice - i.product.price) * i.qty, 0))}</span>
              </div>
              <button className="linkbtn" onClick={removeSelected} disabled={!summary.selectedLines}>Hapus Terpilih</button>
            </div>

            {groups.map((g) => {
              const p0 = g[0].product;
              return (
                <section key={p0.partnerId} className="group">
                  <header className="group__h">
                    <div className="row" style={{ gap: 10 }}>
                      <Checkbox checked={g.every((i) => i.selected)} onChange={(v) => selectAll(v, p0.partnerId)} label={`Pilih semua dari ${p0.partner.name}`} />
                      <Icon name="store" size={15} color="var(--green)" />
                      <b>{p0.partner.name} · {p0.partner.type}</b>
                    </div>
                    <div className="row group__meta">
                      <span><Icon name="map-pin" size={13} color="var(--green)" />{p0.partner.distanceKm} km</span>
                      <span><Icon name="clock" size={13} color="var(--green)" />Ambil hari ini · {p0.pickup}</span>
                    </div>
                  </header>
                  {g.map((i) => (
                    <div key={i.productId} className="line">
                      <Checkbox checked={i.selected} onChange={(v) => setSelected(i.productId, v)} label={`Pilih ${i.product.name}`} />
                      <img src={photo(i.product.image, i.product.imageUrl)} alt="" />
                      <div className="line__t">
                        <div className="row" style={{ gap: 8 }}><span className="tag" style={{ margin: 0, background: 'var(--cream)', borderRadius: 6 }}>Hemat {i.product.discountPercent}%</span><small style={{ color: 'var(--green-light)', fontWeight: 600 }}>Ambil via QR Code</small></div>
                        <b>{i.product.name}</b>
                        <small>Tersisa {i.product.stock} {i.product.unit}</small>
                      </div>
                      <div className="line__r">
                        <div className="row" style={{ gap: 8 }}><span className="strike">{rupiah(i.product.normalPrice * i.qty)}</span><b className="price">{rupiah(i.product.price * i.qty)}</b></div>
                        <div className="row" style={{ gap: 12 }}>
                          <button className="trash" onClick={() => remove(i.productId)} aria-label={`Hapus ${i.product.name}`}><Icon name="trash" size={15} /></button>
                          <QtyStepper qty={i.qty} max={i.product.stock} onChange={(n) => setQty(i.productId, n)} />
                        </div>
                      </div>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>

          <aside className="cols__side">
            <div className="sumcard">
              <h2>Ringkasan Belanja</h2>
              <button className="voucher" onClick={() => toast('Voucher Hemat Sira hadir di tahap berikutnya.')}><span className="row" style={{ gap: 10 }}><Icon name="tag" size={16} color="var(--green)" /><b>Pakai Voucher Hemat Sira</b></span><Icon name="chevron-right" size={16} /></button>
              <dl className="sum">
                <div><dt>Total Harga Normal ({summary.count} paket)</dt><dd className="strike" style={{ fontWeight: 700 }}>{rupiah(summary.normalTotal)}</dd></div>
                <div><dt>Total Hemat Surplus ({summary.savingPercent}%)</dt><dd style={{ color: 'var(--green-light)' }}>- {rupiah(summary.saving)}</dd></div>
                <div><dt>Biaya Layanan Platform</dt><dd style={{ color: 'var(--green-light)' }}>Gratis</dd></div>
                <div><dt>Pengambilan di Mitra (QR)</dt><dd>Rp 0</dd></div>
              </dl>
              <hr />
              <div className="total"><b>Total Pembayaran</b><span>{rupiah(summary.payable)}</span></div>
              {summary.foodKg > 0 && <div className="eco"><Icon name="leaf" size={20} color="var(--green)" /><p>Pesanan ini menyelamatkan ~{String(summary.foodKg).replace('.', ',')} kg makanan layak dan mengurangi {String(summary.co2Kg).replace('.', ',')} kg CO₂e.</p></div>}
              <button className="btn btn--solid" style={{ width: '100%' }} disabled={!summary.selectedLines} onClick={() => nav('/checkout')}>Lanjut ke Checkout<Icon name="arrow-right" size={18} color="#fff" /></button>
            </div>
            <div className="guarantee"><Icon name="shield-check" size={20} color="var(--green)" /><p>Garansi Layak Konsumsi — Pengambilan mudah dengan QR Code di kasir mitra.</p></div>
          </aside>
        </div>
      )}
    </div>
  );
}
