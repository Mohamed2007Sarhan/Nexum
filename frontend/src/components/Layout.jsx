import { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import '../styles/Layout.css';

const ROLE_ICONS = {
  queen: '♛', king: '♚', servant: '⚙', maid: '✦', free: '∞'
};

const NAV_ITEMS = [
  { to: '/feed', icon: '⚜', key: 'nav_feed' },
  { to: '/chat', icon: '💬', key: 'nav_chat' },
  { to: '/map', icon: '🗺', key: 'nav_map' },
  { to: '/profile', icon: '👤', key: 'nav_profile' },
  { to: '/rules', icon: '📜', key: 'nav_rules' },
];

export default function Layout({ children }) {
  const { t, toggleLang, lang } = useLang();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const [toast, setToast] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      setToast(e.detail.msg);
      setTimeout(() => setToast(null), 3000);
    };
    window.addEventListener('toast', handler);
    return () => window.removeEventListener('toast', handler);
  }, []);

  const reputationPct = Math.min((user?.reputation || 0) / 500 * 100, 100);

  return (
    <div className="layout">
      {/* Toast Notification */}
      {toast && (
        <div className="toast-notification">
          {toast}
        </div>
      )}

      {/* Sidebar */}
      <aside className="sidebar">
        {/* Logo */}
        <div className="sidebar-logo">
          <NavLink to="/feed" className="nexum-wordmark" style={{ fontSize: '20px', letterSpacing: '0.2em' }}>
            NEXUM
          </NavLink>
        </div>

        {/* User card */}
        {user && (
          <div className="sidebar-user glass-card">
            <div className="sidebar-avatar">
              {user.avatar_url
                ? <img src={user.avatar_url} alt={user.username} />
                : <div className="avatar-placeholder">{(user.username || 'N')[0].toUpperCase()}</div>
              }
              <div className="online-dot" />
            </div>
            <div className="sidebar-user-info">
              <span className="sidebar-username">
                {user.anonymous_mode ? (lang === 'ar' ? 'مجهول' : 'Anonymous') : user.username}
              </span>
              <span className={`role-badge role-${user.role}`}>
                {ROLE_ICONS[user.role]} {t(`role_${user.role}`)}
              </span>
            </div>
            {/* Reputation bar */}
            <div className="sidebar-rep">
              <div className="sidebar-rep-label">
                <span className="muted-text" style={{ fontSize: '10px' }}>{t('profile_reputation')}</span>
                <span className="gold-text" style={{ fontSize: '11px', fontWeight: 600 }}>{user.reputation || 0}</span>
              </div>
              <div className="reputation-bar">
                <div className="reputation-fill" style={{ width: `${reputationPct}%` }} />
              </div>
            </div>
          </div>
        )}

        {/* Nav */}
        <nav className="sidebar-nav">
          {NAV_ITEMS.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{t(item.key)}</span>
            </NavLink>
          ))}
        </nav>

        {/* Bottom actions */}
        <div className="sidebar-bottom">
          <button className="btn btn-ghost lang-btn" onClick={toggleLang}>
            {lang === 'ar' ? 'EN' : 'ع'}
          </button>
          <button className="btn btn-ghost logout-btn" onClick={handleLogout}>
            <span>⤴</span>
            <span>{t('nav_logout')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile bottom bar */}
      <nav className="bottom-nav">
        {NAV_ITEMS.map(item => (
          <NavLink key={item.to} to={item.to} className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
            <span className="bottom-nav-icon">{item.icon}</span>
          </NavLink>
        ))}
      </nav>

      {/* Main content */}
      <main className="main-content">
        <div className="page-enter">
          {children}
        </div>
      </main>
    </div>
  );
}
