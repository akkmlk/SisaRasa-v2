import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorState } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { rupiah } from '../lib/format';

const trend = (n) => (n == null ? null : `${n >= 0 ? '+' : ''}${n}%`);
const PAYTXT = { qris: 'Lunas QRIS', saldo: 'Lunas Saldo Sira', va: 'Lunas Virtual Account', tunai: 'Bayar Tunai di Kasir' };

export default function Dashboard() {
  const nav = useNavigate();
  const { data, error, reload } = useApi('/mitra/dashboard', { auth: true });
  if (error) return <div className="wrap"><ErrorState error={error} onRetry={reload} /></div>;
  if (!data) return <div className="wrap pagepad"><div className="skeleton" style={{ height: 420 }} /></div>;
  const { kpi, partner: p } = data;
  const max = Math.max(1, ...data.week.map((d) => d.packages));
  const dateTxt = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
  const cards = [
    ['shopping-bag', trend(kpi.orders.deltaPct) && `${trend(kpi.orders.deltaPct)} vs kemarin`, 'Pesanan Hari Ini', `${kpi.orders.today} Pesanan`, `${kpi.orders.waiting} menunggu pengambilan QR`],
    ['wallet', trend(kpi.revenue.deltaPct) && `${trend(kpi.revenue.deltaPct)} minggu ini`, 'Pendapatan Hari Ini', rupiah(kpi.revenue.today), `Minggu ini: ${rupiah(kpi.revenue.week)}`],
    ['package', kpi.stock.low ? `${kpi.stock.low} stok menipis` : 'Stok aman', 'Produk Aktif & Stok', `${kpi.stock.products} Produk`, `Tersisa ${kpi.stock.total} paket siap ambil`],
    ['star', '100% layak konsumsi', 'Rating & Ulasan Mitra', `${p.rating.toFixed(1)} / 5.0`, `Dari ${p.ratingCount}+ ulasan pembeli`],
  ];
  return (
    <div className="wrap pagepad">
      <div className="pagehead">
        <div><h1>Halo, {p.name}!</h1><p>Ringkasan performa surplus, pesanan masuk, dan jadwal pengambilan hari ini · {dateTxt}</p></div>
        <div className="row" style={{ gap: 12 }}>
          <Link to="/m/scan" className="btn btn--solid btn--sm"><Icon name="scan-line" size={16} color="#fff" />Scan QR Pembeli</Link>
          <Link to="/m/produk/baru" className="btn btn--ghost"><Icon name="plus" size={16} />Tambah Produk</Link>
        </div>
      </div>
      <div className="kpis">
        {cards.map(([ic, chip, t, v, s]) => (
          <div key={t} className="kpi"><div className="row" style={{ justifyContent: 'space-between' }}><span className="sechead__ic" style={{ width: 42, height: 42, borderRadius: 14 }}><Icon name={ic} size={19} /></span>{chip && <span className="trendchip">{chip}</span>}</div><small>{t}</small><b>{v}</b><em>{s}</em></div>
        ))}
      </div>
      <div className="dcols">
        <div className="dcols__l">
          <section className="panel">
            <div className="panel__h"><b>Pesanan Menunggu Pengambilan <span className="tag" style={{ margin: '0 0 0 8px' }}>{kpi.orders.waiting} Siap Diambil</span></b><Link to="/m/pesanan" className="more">Lihat Semua Pesanan</Link></div>
            {!data.pending.length && <p className="muted-p">Belum ada pesanan yang menunggu. Pesanan baru muncul di sini otomatis.</p>}
            {data.pending.map((o) => (
              <div key={o.code} className="dorder">
                <div className="dorder__t"><b>{o.code}</b><span>· {o.buyer.name}</span><span>· {PAYTXT[o.payment.method]}{o.payment.bag ? ' · Bawa tas sendiri' : ''}{o.note ? ` · ${o.note}` : ''}</span></div>
                <div className="dorder__b"><span>{o.items.map((i) => `${i.qty}x ${i.name}`).join(', ')}</span><b>{rupiah(o.subtotal)}</b><span className="tag" style={{ margin: 0 }}>{o.pickupSlot}</span><button className="btn btn--ghost btn--sm" onClick={() => nav(`/m/scan?code=${o.code}`)}>Scan QR</button></div>
              </div>
            ))}
          </section>
          <section className="panel">
            <div className="panel__h"><b>Stok Produk Surplus Aktif</b><Link to="/m/produk" className="more">Kelola Produk</Link></div>
            {data.lowStock.map((x) => <div key={x.id} className="srow"><b>{x.name}</b><span>{rupiah(x.price)}</span><em className={x.stock <= 3 ? 'low' : ''}>· Tersisa {x.stock} {x.unit}</em></div>)}
          </section>
        </div>
        <div className="dcols__r">
          <section className="panel">
            <div className="panel__h"><div><b>Paket Terjual Minggu Ini</b><small style={{ display: 'block' }}>Total {data.weekPackages} paket terjual · {rupiah(kpi.revenue.week)}</small></div>{trend(kpi.revenue.deltaPct) && <span className="trendchip">{trend(kpi.revenue.deltaPct)}</span>}</div>
            <div className="chart" role="img" aria-label={`Paket terjual 7 hari terakhir: ${data.week.map((d) => `${d.label} ${d.packages}`).join(', ')}`}>
              {data.week.map((d, i) => <div key={d.date} className="chart__c"><span>{d.packages}</span><i className={i === 6 ? 'is-today' : ''} style={{ height: `${(d.packages / max) * 100}%` }} /><em>{d.label}</em></div>)}
            </div>
          </section>
          <section className="panel session">
            <div className="row" style={{ justifyContent: 'space-between' }}><b>Sesi Pengambilan Aktif</b>{data.session.live && <span className="live"><i />LIVE</span>}</div>
            <p className="muted-p" style={{ margin: 0 }}>Hari ini · {data.session.window} WIB {data.session.live ? '(Berlangsung)' : '(di luar jam ambil)'}</p>
            <p>{data.session.waiting ? `Siapkan ${data.session.waiting} paket yang sudah dipesan pembeli. Gunakan tombol Scan QR di bawah atau di navbar saat pembeli tiba di kasir.` : 'Belum ada paket yang menunggu diambil.'}</p>
            <Link to="/m/scan" className="btn btn--solid"><Icon name="scan-line" size={16} color="#fff" />Buka Scanner QR Pembeli</Link>
          </section>
        </div>
      </div>
      <div style={{ height: 120 }} />
    </div>
  );
}
