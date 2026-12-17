import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';

export default function Layout() {
  return (
    <>
      <Navbar />
      <main className="wrap page">
        <Outlet />
      </main>
      <footer className="wrap">
        <p>Share more, buy less — built for campus communities.</p>
      </footer>
    </>
  );
}