import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import '../styles/Landing.css';

const ROLES = [
  { key: 'queen', icon: '♛', color: 'queen' },
  { key: 'king', icon: '♚', color: 'king' },
  { key: 'servant', icon: '⚙', color: 'servant' },
  { key: 'maid', icon: '✦', color: 'maid' },
  { key: 'free', icon: '∞', color: 'free' },
];

const SAKURA_COUNT = 18;

export default function Landing() {
  const { t, toggleLang, lang } = useLang();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const [selectedRole, setSelectedRole] = useState(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (isAuthenticated) navigate('/feed');
  }, [isAuthenticated]);

  // ── Particle canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 80 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.5 + 0.3,
      speed: Math.random() * 0.3 + 0.05,
      opacity: Math.random() * 0.5 + 0.1,
      hue: Math.random() > 0.6 ? 340 : (Math.random() > 0.5 ? 45 : 270),
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.y -= p.speed;
        p.x += Math.sin(p.y * 0.01) * 0.3;
        if (p.y < -10) { p.y = canvas.height + 10; p.x = Math.random() * canvas.width; }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 80%, 60%, ${p.opacity})`;
        ctx.fill();
      });
      animId = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="landing">
      <canvas ref={canvasRef} className="landing-canvas" />

      {/* Sakura petals */}
      {Array.from({ length: SAKURA_COUNT }, (_, i) => (
        <div key={i} className="sakura-petal" style={{
          left: `${Math.random() * 100}%`,
          animationDuration: `${8 + Math.random() * 12}s`,
          animationDelay: `${Math.random() * 10}s`,
          width: `${4 + Math.random() * 8}px`,
          height: `${4 + Math.random() * 8}px`,
        }} />
      ))}

      {/* Top bar */}
      <nav className={`landing-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="landing-nav-logo">
          <span className="nexum-wordmark">NEXUM</span>
          <span className="nexum-tagline-small">{lang === 'ar' ? 'حيث تحكم الملكات' : 'Where Queens Reign'}</span>
        </div>
        <div className="landing-nav-actions">
          <button className="btn btn-ghost lang-toggle" onClick={toggleLang}>
            {lang === 'ar' ? 'EN' : 'ع'}
          </button>
          <Link to="/rules" className="btn btn-ghost">{t('nav_rules')}</Link>
          <Link to="/auth" className="btn btn-primary">{t('landing_join')}</Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="landing-hero">
        <div className="hero-sigil">
          <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="sigil-svg">
            {/* Outer circle */}
            <circle cx="100" cy="100" r="95" stroke="url(#grad1)" strokeWidth="1" strokeDasharray="4 3" />
            <circle cx="100" cy="100" r="80" stroke="url(#grad2)" strokeWidth="0.5" opacity="0.5" />
            {/* Crown */}
            <path d="M60 120 L70 85 L90 105 L100 70 L110 105 L130 85 L140 120 Z"
              fill="none" stroke="url(#grad1)" strokeWidth="1.5" strokeLinejoin="round" />
            {/* Crown gems */}
            <circle cx="70" cy="85" r="3" fill="#c9a227" opacity="0.9" />
            <circle cx="100" cy="70" r="4" fill="#ff6b9d" opacity="0.9" />
            <circle cx="130" cy="85" r="3" fill="#c9a227" opacity="0.9" />
            {/* N letter */}
            <path d="M78 140 L78 155 L122 140 L122 155" stroke="url(#grad3)" strokeWidth="2" strokeLinecap="round" />
            {/* Chain ring */}
            <circle cx="100" cy="100" r="55" stroke="url(#grad1)" strokeWidth="0.5" opacity="0.3" />
            {/* Stars */}
            <g opacity="0.6">
              {[0,60,120,180,240,300].map((angle, i) => {
                const rad = (angle * Math.PI) / 180;
                const x = 100 + 70 * Math.cos(rad);
                const y = 100 + 70 * Math.sin(rad);
                return <circle key={i} cx={x} cy={y} r="1.5" fill="#ff6b9d" />;
              })}
            </g>
            <defs>
              <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#8b0000" />
                <stop offset="50%" stopColor="#c9a227" />
                <stop offset="100%" stopColor="#ff6b9d" />
              </linearGradient>
              <linearGradient id="grad2" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#5a0080" />
                <stop offset="100%" stopColor="#ff6b9d" />
              </linearGradient>
              <linearGradient id="grad3" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#c9a227" />
                <stop offset="100%" stopColor="#ff6b9d" />
              </linearGradient>
            </defs>
          </svg>
          <div className="sigil-glow" />
        </div>

        <h1 className="hero-title display-font gradient-text">{t('landing_tagline')}</h1>
        <p className="hero-sub">{t('landing_sub')}</p>

        <div className="hero-philosophy">
          <div className="divider-gold" />
          <p className="philosophy-text display-font">{t('landing_philosophy')}</p>
          <div className="divider-gold" />
        </div>

        <div className="hero-ctas">
          <Link to="/auth" className="btn btn-queen hero-cta-main">
            <span>{t('landing_enter')}</span>
            <span className="cta-arrow">→</span>
          </Link>
          <Link to="/rules" className="btn btn-ghost">
            {t('landing_rules_read')}
          </Link>
        </div>
      </section>

      {/* Roles Section */}
      <section className="roles-section">
        <h2 className="roles-title display-font">{t('landing_roles_title')}</h2>
        <div className="roles-grid">
          {ROLES.map(role => (
            <div
              key={role.key}
              className={`role-card role-card-${role.color} ${selectedRole === role.key ? 'selected' : ''}`}
              onClick={() => setSelectedRole(role.key)}
            >
              <div className="role-card-icon">{role.icon}</div>
              <div className={`role-badge role-${role.key}`}>{t(`role_${role.key}`)}</div>
              <p className="role-card-desc">{t(`role_${role.key}_desc`)}</p>
              {selectedRole === role.key && (
                <Link to="/auth" className="role-choose-btn btn btn-primary" state={{ role: role.key }}>
                  {lang === 'ar' ? 'اختر هذا الدور' : 'Choose This Role'}
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Encryption notice */}
      <section className="enc-section glass-card">
        <div className="enc-icon">🔐</div>
        <h3 className="display-font gold-text">{t('enc_label')}</h3>
        <p className="muted-text">{t('enc_desc')}</p>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <span className="nexum-wordmark" style={{ fontSize: '14px', opacity: 0.5 }}>NEXUM</span>
        <span className="muted-text" style={{ fontSize: '12px' }}>
          {lang === 'ar' ? '© 2026 — جميع الحقوق محفوظة' : '© 2026 — All Rights Reserved'}
        </span>
      </footer>
    </div>
  );
}
