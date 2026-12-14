import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';

const links = [
  ['/m', 'Dashboard', 'layout-dashboard', true], ['/m/produk', 'Produk', 'package'], ['/m/pesanan', 'Pesanan', 'clipboard-list'],
  ['/m/profil', 'Profil', 'user'], ['/m/scan', 'Scan', 'scan-line'],
];

export default function MitraLayout() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const { logout } = useAuth();
  return (
    <>
      <header className="navbar navbar--mitra">
        <div className="wrap navbar__in">
          <Link to="/m" className="brand" aria-label="Dashboard Mitra">
            <span className="brand__mark"><Icon name="leaf" size={22} color="#fff" /></span>
            <span><span className="brand__name">SisaRasa <span className="brand__sira">Mitra</span></span><span className="brand__tag" style={{ display: 'block' }}>Kelola surplus & pengambilan</span></span>
          </Link>
          <nav className="nav" aria-label="Menu mitra">
            {links.map(([to, l, ic, end]) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav__link${isActive ? ' is-active' : ''}`}><Icon name={ic} size={18} /><span>{l}</span></NavLink>
            ))}
          </nav>
          <button type="button" className="loc" onClick={() => { logout(); nav('/masuk'); }}><Icon name="log-out" size={15} color="#b93829" /><span>Keluar</span></button>
        </div>
      </header>
      <main><Outlet /></main>
      {pathname !== '/m/scan' && <Link to="/m/scan" className="fab fab--scan" aria-label="Buka scanner QR"><span className="fab__ic"><Icon name="scan-line" size={20} color="#fff" /></span><span className="fab__t"><b>Scan QR</b><small>Verifikasi pengambilan</small></span></Link>}
    </>
  );
}
