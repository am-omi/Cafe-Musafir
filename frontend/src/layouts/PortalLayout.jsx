import { useState } from 'react';
import { LogOut, Menu as MenuIcon } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import Brand from '../components/Brand';
import { clearSession } from '../utils/session';

/** Sidebar and top bar shared by the admin and owner portals. */
export default function PortalLayout({ links, children }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const logout = () => {
    clearSession();
    navigate('/admin/login');
  };

  return (
    <div className="admin-shell">
      <aside className={open ? 'sidebar sidebar--open' : 'sidebar'}>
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
      <main className="admin-main">
        <header className="admin-topbar">
          <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle menu"><MenuIcon /></button>
          {children}
        </header>
        <Outlet />
      </main>
    </div>
  );
}
