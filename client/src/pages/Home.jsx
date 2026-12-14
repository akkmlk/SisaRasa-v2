import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import ProductCard from '../components/ProductCard';
import PartnerCard from '../components/PartnerCard';
import { EmptyState, ErrorState, GridSkeleton } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { dimsum } from '../lib/images';

const CATEGORIES = ['Semua', 'Restoran', 'Katering', 'Roti & Kafe', 'Ritel', 'Rumah Tangga', 'Pasar'];

function SectionHead({ icon, title, subtitle, link }) {
  return (
    <div className="sechead">
      <div className="sechead__l">
        <span className="sechead__ic"><Icon name={icon} size={20} /></span>
        <div><h2>{title}</h2><p>{subtitle}</p></div>
      </div>
      {link && <Link to={link.to} className="more">{link.label}<Icon name="arrow-right" size={15} /></Link>}
    </div>
  );
}

export default function Home() {
  const [category, setCategory] = useState('Semua');
  const { data, error, loading, reload } = useApi(`/home?category=${encodeURIComponent(category)}`);
  const sections = data?.sections.filter((s) => s.products.length) || [];

  return (
    <div className="wrap home">
      <section className="hero" aria-labelledby="hero-title">
        <i className="hero__orb hero__orb--a" /><i className="hero__orb hero__orb--b" />
        <div className="hero__copy">
          <span className="hero__badge"><Icon name="sparkles" size={14} />Ekosistem Surplus Makanan Berbasis Geolocation</span>
          <h1 id="hero-title">Jaga Keutuhan Rasa,<br />Rawat Kehormatan &amp; Bumi.</h1>
          <p>Temukan makanan surplus layak konsumsi dari restoran, katering, ritel, rumah tangga &amp; pasar terdekat dengan harga bersahabat.</p>
          <ul className="hero__stats">
            <li><b>{data?.stats.saved ?? '1.240+'}</b> Paket diselamatkan minggu ini</li>
            <li><b>{data?.stats.partners ?? '85+'}</b> Mitra terverifikasi sekitar</li>
            <li><b>Hemat {data?.stats.discount ?? 's/d 70%'}</b> Layak &amp; higienis</li>
          </ul>
        </div>
        <div className="hero__visual"><img src={dimsum} alt="Aneka paket makanan surplus dalam kotak kertas" /></div>
      </section>

      <div className="searchrow">
        <Link to="/cari" className="searchbox" aria-label="Cari makanan surplus">
          <span className="row" style={{ gap: 12 }}><Icon name="search" size={20} color="var(--green)" /><span>Cari makanan surplus, katering, roti, atau pasar terdekat...</span></span>
          <span className="searchbox__go">Cari</span>
        </Link>
        <div className="chips" role="group" aria-label="Kategori mitra">
          {CATEGORIES.map((c) => (
            <button key={c} className={`chip${c === category ? ' is-on' : ''}`} aria-pressed={c === category} onClick={() => setCategory(c)}>{c}</button>
          ))}
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data && <div className="section"><GridSkeleton /></div>}
      {data && !sections.length && <EmptyState title="Belum ada paket di kategori ini" text="Coba kategori lain atau lihat semua produk." />}

      {sections.slice(0, 2).map((s) => (
        <section key={s.key} className="section">
          <SectionHead {...s} />
          <div className="grid4">{s.products.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      ))}

      {data?.partners.length > 0 && (
        <section className="section">
          <SectionHead icon="store" title="Mitra Terdekat" subtitle="Penyedia terverifikasi dari restoran, katering, ritel, rumah tangga & pasar" link={{ label: 'Lihat semua', to: '/cari' }} />
          <div className="grid5">{data.partners.map((m) => <PartnerCard key={m.id} partner={m} />)}</div>
        </section>
      )}

      {sections.slice(2).map((s) => (
        <section key={s.key} className={`section${s.key === 'murah' ? ' section--tint' : ''}`}>
          <SectionHead {...s} />
          <div className="grid4">{s.products.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      ))}
      <div style={{ height: 120 }} />
    </div>
  );
}
