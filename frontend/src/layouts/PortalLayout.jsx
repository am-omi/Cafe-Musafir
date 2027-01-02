import { useEffect, useRef, useState } from 'react';
import { LogOut, Menu as MenuIcon } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import Brand from '../components/Brand';
import { clearSession } from '../utils/session';

/** Sidebar and top bar shared by the admin and owner portals. */
export default function PortalLayout({ links, children }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const touchStart = useRef(null);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, []);

  const handleTouchStart = (event) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event) => {
    if (!touchStart.current) return;
    const { x, y } = touchStart.current;
    touchStart.current = null;
    const deltaX = event.changedTouches[0].clientX - x;
    const deltaY = event.changedTouches[0].clientY - y;
    if (Math.abs(deltaX) < 70 || Math.abs(deltaY) > 60) return;

    if (!open && x <= 32 && deltaX > 0) setOpen(true);
    if (open && deltaX < 0) setOpen(false);
  };

  const logout = () => {
    clearSession();
    navigate('/admin/login');
  };

  return (
    <div className="admin-shell" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      <aside id="portal-navigation" className={open ? 'sidebar sidebar--open' : 'sidebar'}>
        <Brand />
        <div className="sidebar-menu">
          <nav aria-label="Portal navigation">
            {links.map(({ path, icon: Icon, label, end }) => (
              <NavLink key={path} to={path} end={end} onClick={() => setOpen(false)}>
                <Icon size={18} /> {label}
              </NavLink>
            ))}
          </nav>
          <button className="logout-button" onClick={logout}><LogOut size={18} /> Log out</button>
        </div>
      </aside>
      <button
        type="button"
        className={`sidebar-backdrop${open ? ' sidebar-backdrop--visible' : ''}`}
        aria-label="Close navigation"
        tabIndex={open ? 0 : -1}
        onClick={() => setOpen(false)}
      />
      <main className="admin-main">
        <header className="admin-topbar">
          <button
            className="mobile-menu"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
            aria-expanded={open}
            aria-controls="portal-navigation"
          >
            <MenuIcon />
          </button>
          {children}
        </header>
        <Outlet />
      </main>
    </div>
  );
}
