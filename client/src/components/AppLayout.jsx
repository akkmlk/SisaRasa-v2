import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import CartFab from './CartFab';

export default function AppLayout() {
  return (
    <>
      <Navbar />
      <main><Outlet /></main>
      <CartFab />
    </>
  );
}
