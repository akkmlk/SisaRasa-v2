import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import Search from './pages/Search';
import PartnerDetail from './pages/PartnerDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Maps from './pages/Maps';
import RouteNav from './pages/Route';
import Orders from './pages/Orders';
import PickupQr from './pages/PickupQr';
import Profile from './pages/Profile';
import ComingSoon from './pages/ComingSoon';
import MitraLayout from './mitra/MitraLayout';
import Dashboard from './mitra/Dashboard';
import MitraProducts from './mitra/MitraProducts';
import ProductForm from './mitra/ProductForm';
import MitraOrders from './mitra/MitraOrders';
import MitraProfile from './mitra/MitraProfile';
import MitraScan from './mitra/MitraScan';

function RequireAuth() {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="state">Memuat…</div>;
  return user ? <Outlet /> : <Navigate to="/masuk" replace state={{ from: loc.pathname + loc.search }} />;
}

function RequireConsumer() {
  const { user } = useAuth();
  return user?.role === 'Konsumen' ? <Outlet /> : <Navigate to="/m" replace />;
}

function RequireMitra() {
  const { user } = useAuth();
  return user?.role === 'Mitra' ? <Outlet /> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/masuk" element={<Login />} />
      <Route path="/daftar" element={<Register />} />
      <Route element={<RequireAuth />}>
        <Route element={<RequireConsumer />}>
          <Route element={<AppLayout />}>
            <Route index element={<Home />} />
            <Route path="cari" element={<Search />} />
            <Route path="mitra/:id" element={<PartnerDetail />} />
            <Route path="keranjang" element={<Cart />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="pesanan/:code/qr" element={<PickupQr />} />
            <Route path="maps" element={<Maps />} />
            <Route path="maps/rute" element={<RouteNav />} />
            <Route path="pesanan" element={<Orders />} />
            <Route path="profil" element={<Profile />} />
            <Route path="*" element={<ComingSoon title="Halaman tidak ditemukan" icon="map-pin" />} />
          </Route>
        </Route>
        <Route element={<RequireMitra />}>
          <Route path="m" element={<MitraLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="produk" element={<MitraProducts />} />
            <Route path="produk/baru" element={<ProductForm />} />
            <Route path="produk/:id" element={<ProductForm />} />
            <Route path="pesanan" element={<MitraOrders />} />
            <Route path="profil" element={<MitraProfile />} />
            <Route path="scan" element={<MitraScan />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
