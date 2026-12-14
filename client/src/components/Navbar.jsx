import { Link, NavLink } from 'react-router-dom';
import Icon from './Icon';

const links = [
  { to: '/', label: 'Beranda', icon: 'home', end: true },
  { to: '/maps', label: 'Maps', icon: 'map' },
  { to: '/pesanan', label: 'Pesanan', icon: 'shopping-bag' },
  { to: '/profil', label: 'Profil', icon: 'user' },
];

export default function Navbar() {
  return (
    <header className="navbar">
      <div className="wrap navbar__in">
        <Link to="/" className="brand" aria-label="SisaRasa, ke Beranda">
          <span className="brand__mark"><Icon name="leaf" size={22} color="#fff" /></span>
          <span>
            <span className="brand__name">SisaRasa <span className="brand__sira">Sira</span></span>
            <span className="brand__tag" style={{ display: 'block' }}>Surplus Makanan Bermartabat</span>
          </span>
        </Link>
        <nav className="nav" aria-label="Menu utama">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `nav__link${isActive ? ' is-active' : ''}`}>
              <Icon name={l.icon} size={18} /><span>{l.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="navbar__right">
          <Link to="/maps" className="loc"><Icon name="map-pin" size={16} color="var(--green)" /><span>Sleman, Yogyakarta</span><Icon name="chevron-down" size={15} /></Link>
          <button className="iconbtn" aria-label="Notifikasi"><Icon name="bell" size={18} /></button>
        </div>
      </div>
    </header>
  );
}
