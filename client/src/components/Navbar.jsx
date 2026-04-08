import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

const TOOLS = [
  { label: 'Deepfake detector', route: '/detect',           icon: '◎', color: '#7c6aff' },
  { label: 'Fake news',         route: '/fake-news',        icon: '📰', color: '#ff4e6a' },
  { label: 'Hate speech',       route: '/hate-speech',      icon: '🛡', color: '#ff7b54' },
  { label: 'Fake job',          route: '/fake-job',         icon: '💼', color: '#ffaa5f' },
  { label: 'Document forgery',  route: '/document-forgery', icon: '🪪', color: '#3de8a0' },
  { label: 'Video summary',     route: '/video-summary',    icon: '▦', color: '#378ADD' },
];

export default function Navbar() {
  const { user, logout }   = useAuth();
  const navigate           = useNavigate();
  const location           = useLocation();
  const [menuOpen, setMenu] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };
  const isActive = (path) => location.pathname === path;

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">
        <span className="brand-icon">◈</span>
        <span className="brand-text">Truth<span className="brand-accent">Shield</span></span>
        <span className="brand-tag">AI</span>
      </Link>

      {user && (
        <div className="navbar-links">

          {/* Tools dropdown */}
          <div className="nav-dropdown-wrap"
            onMouseEnter={() => setMenu(true)}
            onMouseLeave={() => setMenu(false)}>
            <button className={`nav-link nav-tools-btn ${TOOLS.some(t => isActive(t.route)) ? 'active' : ''}`}>
              Tools
              <span className="nav-chevron">{menuOpen ? '▴' : '▾'}</span>
            </button>
            {menuOpen && (
              <div className="nav-dropdown">
                {TOOLS.map(t => (
                  <Link key={t.route} to={t.route}
                    className={`nav-dd-item ${isActive(t.route) ? 'dd-active' : ''}`}
                    onClick={() => setMenu(false)}>
                    <span className="nav-dd-icon" style={{ color: t.color }}>{t.icon}</span>
                    <span>{t.label}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link to="/dashboard"
            className={`nav-link ${isActive('/dashboard') ? 'active' : ''}`}>
            History
          </Link>

          <div className="nav-divider" />

          <div className="nav-user">
            <span className="user-avatar">{user.name[0].toUpperCase()}</span>
            <span className="user-name">{user.name}</span>
          </div>
          <button className="nav-logout" onClick={handleLogout}>Sign out</button>
        </div>
      )}
    </nav>
  );
}