import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function linkClass({ isActive }) {
  return isActive ? 'link active' : 'link';
}

export default function Navbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="wrap">
      <header className="nav">
        <Link to="/" className="logo" onClick={close}>
          Campus<i>Lend</i>
        </Link>
        <button
          type="button"
          className="btn alt small nav-toggle"
          aria-expanded={open}
          aria-controls="main-navigation"
          onClick={() => setOpen((v) => !v)}
        >
          Menu
        </button>
        <div className={`nav-panel${open ? ' open' : ''}`} id="main-navigation">
          <nav aria-label="Main">
            <NavLink to="/items" className={linkClass} onClick={close}>
              Discover
            </NavLink>
            {isAuthenticated ? (
              <>
                <NavLink to="/dashboard" className={linkClass} onClick={close}>
                  Dashboard
                </NavLink>
                <NavLink to="/my-items" className={linkClass} onClick={close}>
                  My items
                </NavLink>
                <NavLink to="/loans" className={linkClass} onClick={close}>
                  Requests
                </NavLink>
                <NavLink to="/items/new" className={linkClass} onClick={close}>
                  List item
                </NavLink>
              </>
            ) : null}
          </nav>
          <div className="nav-actions">
            {isAuthenticated ? (
              <>
                <span className="muted" style={{ fontSize: '0.9rem' }}>
                  {user.name}
                </span>
                <button
                  type="button"
                  className="btn alt small"
                  onClick={() => {
                    logout();
                    close();
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn alt small" onClick={close}>
                  Log in
                </Link>
                <Link to="/register" className="btn small" onClick={close}>
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
    </div>
  );
}