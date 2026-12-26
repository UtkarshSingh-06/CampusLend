import { Link, Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user } = useAuth();
  const needsVerification = Boolean(user && user.emailVerified === false);

  return (
    <>
      <Navbar />
      {needsVerification ? (
        <div className="wrap">
          <div className="alert alert-info" role="status">
            Verify your email to list items, request loans, and upload photos.{' '}
            <Link to="/verify-email">Verify now</Link>
          </div>
        </div>
      ) : null}
      <main className="wrap page">
        <Outlet />
      </main>
      <footer className="wrap">
        <p>Share more, buy less — built for campus communities.</p>
      </footer>
    </>
  );
}