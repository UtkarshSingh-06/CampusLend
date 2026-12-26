import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function linkClass({ isActive }) {
  return isActive ? 'link active' : 'link';
}

export default function Navbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);
  const close = () => {
    setOpen(false);
    setAccountOpen(false);
  };

  useEffect(() => {
    setAccountOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const onPointerDown = (event) => {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setAccountOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountOpen]);

  return (
    <div className="wrap wrap--nav">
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
                <NavLink to="/saved" className={linkClass} onClick={close}>
                  Saved
                </NavLink>
                <NavLink to="/messages" className={linkClass} onClick={close}>
                  Messages
                </NavLink>
                <NavLink to="/notifications" className={linkClass} onClick={close}>
                  Alerts
                </NavLink>
                <NavLink to="/payments" className={linkClass} onClick={close}>
                  Payments
                </NavLink>
                {['moderator', 'institution_admin', 'platform_admin'].includes(user?.role) ? (
                  <NavLink to="/admin" className={linkClass} onClick={close}>
                    Admin
                  </NavLink>
                ) : null}
                <div className="account-menu" ref={accountRef}>
                  <button
                    type="button"
                    className={`link account-menu__trigger${location.pathname === '/profile' || accountOpen ? ' active' : ''}`}
                    aria-expanded={accountOpen}
                    aria-haspopup="menu"
                    aria-controls="account-menu"
                    onClick={() => setAccountOpen((v) => !v)}
                  >
                    Profile
                  </button>
                  {accountOpen ? (
                    <div className="account-menu__panel" id="account-menu" role="menu">
                      <p className="account-menu__name">{user.name}</p>
                      <NavLink to="/profile" role="menuitem" onClick={close}>
                        View profile
                      </NavLink>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          logout();
                          close();
                        }}
                      >
                        Log out
                      </button>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
          </nav>
          {isAuthenticated ? null : (
            <div className="nav-actions">
              <Link to="/login" className="btn alt small" onClick={close}>
                Log in
              </Link>
              <Link to="/register" className="btn small" onClick={close}>
                Sign up
              </Link>
            </div>
          )}
        </div>
      </header>
    </div>
  );
}