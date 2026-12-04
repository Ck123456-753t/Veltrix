import { NavLink, Outlet } from 'react-router-dom';

const navigation = [
  { label: 'Overview', path: '/', icon: '◫' },
  { label: 'Universities', path: '/universities', icon: '▦' },
  { label: 'Applications', path: '/applications', icon: '▤' },
  { label: 'Activity monitor', path: '/activity', icon: '⌁' },
  { label: 'Platform operators', path: '/operators', icon: '♙' },
  { label: 'Settings', path: '/settings', icon: '⚙' }
];

export default function DashboardLayout() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">V</div>
          <div>
            <strong>VELTRIX</strong>
            <span>PLATFORM CENTRAL</span>
          </div>
        </div>

        <div className="sidebar-label">PLATFORM MANAGEMENT</div>
        <nav className="navigation">
          {navigation.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="secure-indicator">
            <span className="status-dot" />
            Platform workspace
          </div>
          <span>Private administration</span>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-context">
            <span className="context-dot" />
            CENTRAL CONTROL
          </div>
          <div className="topbar-right">
            <span className="environment-label">LOCAL DEVELOPMENT</span>
            <div className="owner-avatar">O</div>
            <div className="owner-info">
              <strong>Platform Owner</strong>
              <span>Owner workspace</span>
            </div>
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
