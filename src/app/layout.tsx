import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Armchair,
  LayoutDashboard,
  FolderOpen,
  Shapes,
  Settings,
  ArrowUpRight,
  Leaf,
  PanelLeftClose,
  Menu,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
const links = [
  { to: '/workspace', label: 'Overview', icon: LayoutDashboard },
  { to: '/projects', label: 'My spaces', icon: FolderOpen },
  { to: '/library', label: 'Design library', icon: Shapes },
];
export function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const toggle = useRef<HTMLButtonElement>(null);
  function closeNavigation() {
    setOpen(false);
    toggle.current?.focus();
  }
  return (
    <div
      className={`app-layout ${location.pathname.endsWith('/edit') ? 'is-editor' : ''}`}
    >
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside
        id="workspace-navigation"
        className={open ? 'sidebar is-open' : 'sidebar'}
        onKeyDown={(event) => {
          if (event.key === 'Escape') closeNavigation();
        }}
      >
        <NavLink
          to="/"
          aria-label="SpaceFit home"
          className="brand"
          onClick={() => setOpen(false)}
        >
          <span className="brand-mark">
            <Armchair size={23} />
          </span>
          spacefit<span className="brand-dot">.</span>
        </NavLink>
        <Button
          variant="ghost"
          className="mobile-close"
          onClick={closeNavigation}
          aria-label="Close navigation"
        >
          <PanelLeftClose />
        </Button>
        <p className="nav-label">WORKSPACE</p>
        <nav aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              aria-label={label}
              title={label}
              end={to !== '/projects'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
            >
              <Icon size={19} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="studio-note">
            <Leaf size={23} />
            <h3>
              A little space.
              <br />A lot of possibility.
            </h3>
            <p>Good design starts with seeing things differently.</p>
            <NavLink to="/guide">
              Explore the approach <ArrowUpRight size={14} />
            </NavLink>
          </div>
          <NavLink
            to="/settings"
            title="Settings"
            onClick={() => setOpen(false)}
            className="nav-item"
          >
            <Settings size={19} />
            Settings
          </NavLink>
          <div className="profile">
            <div className="avatar" aria-hidden="true">
              <Armchair size={18} />
            </div>
            <div>
              <strong>Your workspace</strong>
              <span>Personal · Local only</span>
            </div>
            <span className="online-dot" />
          </div>
        </div>
      </aside>
      <div className="main-wrap">
        <header className="topbar">
          <div className="breadcrumb">
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu"
              onClick={() => setOpen(!open)}
              ref={toggle}
              aria-label="Toggle navigation"
              aria-controls="workspace-navigation"
              aria-expanded={open}
            >
              <Menu />
            </Button>
            <span>Workspace</span>
            <span className="crumb-divider">/</span>
            <strong>
              {location.pathname === '/workspace'
                ? 'Overview'
                : location.pathname.startsWith('/projects/')
                  ? 'Floor plan'
                  : location.pathname === '/projects'
                    ? 'My spaces'
                    : location.pathname === '/settings'
                      ? 'Settings'
                      : location.pathname === '/guide'
                        ? 'Our approach'
                        : 'Design library'}
            </strong>
          </div>
          <div className="topbar-right">
            <span className="local-label">
              <span className="online-dot" /> Personal workspace
            </span>
            <div className="avatar small" aria-hidden="true">
              <Armchair size={16} />
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          <Outlet />
        </main>
        <footer>
          <span>Made for the way you live.</span>
          <span>
            SpaceFit <span className="footer-dot">•</span> Local-first workspace
          </span>
        </footer>
      </div>
    </div>
  );
}
