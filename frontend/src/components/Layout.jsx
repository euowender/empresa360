import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { menuForRole } from '../utils/roles.js';
import { PAPEL_LABELS } from '../utils/format.js';
import { ThemeToggle } from './Theme.jsx';
import { DemoBanner } from './DemoBanner.jsx';

export function Sidebar({ open, onNavigate }) {
  const { usuario, papel, logout } = useAuth();
  const navigate = useNavigate();
  const items = menuForRole(papel);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`} aria-label="Menu principal">
      <div className="brand">
        <span className="brand-mark">360</span>
        <div>
          <strong>Empresa360</strong>
          <small>Gestão empresarial</small>
        </div>
      </div>
      <nav className="menu">
        {items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) => `menu-item ${isActive ? 'menu-item-active' : ''}`}
            onClick={onNavigate}
          >
            <span className="menu-icon" aria-hidden="true">
              {item.icon}
            </span>
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-user">
        <div className="user-info">
          <strong>{usuario?.nome}</strong>
          <small>
            {PAPEL_LABELS[papel] || papel} · {usuario?.email}
          </small>
        </div>
        <ThemeToggle />
        <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
          Sair
        </button>
      </div>
    </aside>
  );
}

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="layout">
      <header className="topbar">
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          ☰
        </button>
        <span className="topbar-brand">Empresa360</span>
      </header>
      {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />}
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      <main className="content">
        <DemoBanner />
        <Outlet />
      </main>
    </div>
  );
}
