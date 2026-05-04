import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../api/client';
import { generateKeyPair, storePrivateKey, publicKeyToString } from '../crypto/e2e';
import '../styles/Auth.css';

const ROLES = [
  { key: 'queen', icon: '♛', label_ar: 'ملكة', label_en: 'Queen' },
  { key: 'king', icon: '♚', label_ar: 'ملك', label_en: 'King' },
  { key: 'servant', icon: '⚙', label_ar: 'خادم', label_en: 'Servant' },
  { key: 'maid', icon: '✦', label_ar: 'خادمة', label_en: 'Maid' },
  { key: 'free', icon: '∞', label_ar: 'حر', label_en: 'Free' },
];

export default function Auth() {
  const { t, toggleLang, lang, isRtl } = useLang();
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const preselectedRole = location.state?.role;

  const [mode, setMode] = useState('register');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [locationStr, setLocationStr] = useState('');
  const [lat, setLat] = useState(null);
  const [lng, setLng] = useState(null);
  const [avatar, setAvatar] = useState(null);
  const [selectedRole, setSelectedRole] = useState(preselectedRole || 'free');
  const [anonymous, setAnonymous] = useState(false);
  const [acceptRules, setAcceptRules] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [generatingKeys, setGeneratingKeys] = useState(false);

  useEffect(() => {
    if (isAuthenticated) navigate('/feed');
  }, [isAuthenticated]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username || !password || (mode === 'register' && !email)) {
      setError(isRtl ? 'يرجى ملء جميع الحقول' : 'Please fill all fields');
      return;
    }

    if (mode === 'register' && !acceptRules) {
      setError(isRtl ? 'يجب الموافقة على القواعد' : 'You must accept the rules');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        setGeneratingKeys(true);
        const { publicKeyJwk, privateKeyJwk } = await generateKeyPair();
        storePrivateKey(privateKeyJwk);
        const pubKeyStr = await publicKeyToString(publicKeyJwk);
        setGeneratingKeys(false);

        const formData = new FormData();
        formData.append('username', username);
        formData.append('email', email);
        formData.append('password', password);
        formData.append('role', selectedRole);
        formData.append('anonymous_mode', anonymous ? 1 : 0);
        formData.append('accepted_rules', 1);
        formData.append('public_key', pubKeyStr);
        formData.append('location_label', locationStr);
        if (lat !== null) formData.append('lat', lat);
        if (lng !== null) formData.append('lng', lng);
        if (avatar) formData.append('avatar', avatar);

        const res = await authAPI.register(formData);
        login(res.data.token, res.data.user);
        navigate('/feed');
      } else {
        const res = await authAPI.login({ username, password });
        login(res.data.token, res.data.user);
        navigate('/feed');
      }
    } catch (err) {
      const msg = err.response?.data?.error_ar && isRtl
        ? err.response.data.error_ar
        : err.response?.data?.error || (isRtl ? 'حدث خطأ ما' : 'An error occurred');
      setError(msg);
    } finally {
      setLoading(false);
      setGeneratingKeys(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Background */}
      <div className="auth-bg">
        <div className="auth-bg-orb auth-bg-orb-1" />
        <div className="auth-bg-orb auth-bg-orb-2" />
        <div className="auth-bg-orb auth-bg-orb-3" />
      </div>

      <div className="auth-container page-enter">
        {/* Header */}
        <div className="auth-header">
          <Link to="/" className="auth-back btn btn-ghost">
            {isRtl ? '← رجوع' : '← Back'}
          </Link>
          <button className="btn btn-ghost lang-toggle" onClick={toggleLang}>
            {lang === 'ar' ? 'EN' : 'ع'}
          </button>
        </div>

        <div className="auth-card glass-card">
          {/* Logo */}
          <div className="auth-logo">
            <svg viewBox="0 0 80 80" className="auth-sigil" fill="none">
              <circle cx="40" cy="40" r="38" stroke="url(#ag)" strokeWidth="1" strokeDasharray="3 2" />
              <path d="M22 52 L28 32 L38 44 L40 26 L42 44 L52 32 L58 52 Z"
                fill="none" stroke="url(#ag)" strokeWidth="1.5" strokeLinejoin="round" />
              <circle cx="28" cy="32" r="2" fill="#c9a227" />
              <circle cx="40" cy="26" r="2.5" fill="#ff6b9d" />
              <circle cx="52" cy="32" r="2" fill="#c9a227" />
              <defs>
                <linearGradient id="ag" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#8b0000" />
                  <stop offset="50%" stopColor="#c9a227" />
                  <stop offset="100%" stopColor="#ff6b9d" />
                </linearGradient>
              </defs>
            </svg>
            <h1 className="auth-title display-font gradient-text">NEXUM</h1>
            <p className="auth-subtitle muted-text">{t('auth_welcome')}</p>
          </div>

          {/* Tabs */}
          <div className="auth-tabs">
            {['register', 'login'].map(tab => (
              <button
                key={tab}
                className={`auth-tab ${mode === tab ? 'active' : ''}`}
                onClick={() => { setMode(tab); setError(''); }}
              >
                {t(`auth_${tab}`)}
              </button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="auth-form">
            {/* Username */}
            <div className="form-group">
              <label className="form-label">{mode === 'login' ? t('auth_username_email') : t('auth_username')}</label>
              <input
                type="text"
                className="input-nexum"
                placeholder={mode === 'login' ? (isRtl ? 'اسم مستخدمك أو بريدك...' : 'Your username or email...') : (isRtl ? 'اسم مستخدمك السري...' : 'Your secret username...')}
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoComplete="username"
                maxLength={255}
              />
            </div>

            {/* Email (Only for register) */}
            {mode === 'register' && (
              <>
                <div className="form-group">
                  <label className="form-label">{t('auth_email')}</label>
                  <input
                    type="email"
                    className="input-nexum"
                    placeholder={isRtl ? 'بريدك الإلكتروني...' : 'Your email...'}
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    autoComplete="email"
                    maxLength={255}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">{isRtl ? 'الموقع الجغرافي (اختياري)' : 'Location (optional)'}</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      className="input-nexum"
                      placeholder={isRtl ? 'مثال: القاهرة، مصر' : 'e.g., Cairo, Egypt'}
                      value={locationStr}
                      onChange={e => setLocationStr(e.target.value)}
                      maxLength={100}
                      style={{ flex: 1 }}
                    />
                    <button 
                      type="button" 
                      className="btn btn-ghost" 
                      title={isRtl ? 'تحديد موقعي' : 'Get My Location'}
                      onClick={() => {
                        if (navigator.geolocation) {
                          navigator.geolocation.getCurrentPosition(pos => {
                            setLat(pos.coords.latitude);
                            setLng(pos.coords.longitude);
                            if (!locationStr) setLocationStr(`${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`);
                          });
                        }
                      }}
                    >
                      📍
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">{isRtl ? 'الصورة الشخصية (اختياري)' : 'Profile Picture (optional)'}</label>
                  <input
                    type="file"
                    className="input-nexum"
                    accept="image/png, image/jpeg, image/webp"
                    onChange={e => setAvatar(e.target.files[0])}
                    style={{ padding: '8px' }}
                  />
                </div>
              </>
            )}

            {/* Password */}
            <div className="form-group">
              <label className="form-label">{t('auth_password')}</label>
              <input
                type="password"
                className="input-nexum"
                placeholder="••••••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </div>

            {/* Register extras */}
            {mode === 'register' && (
              <>
                {/* Role selection */}
                <div className="form-group">
                  <label className="form-label">{t('auth_role')}</label>
                  <div className="role-picker">
                    {ROLES.map(role => (
                      <button
                        key={role.key}
                        type="button"
                        className={`role-pick-btn role-${role.key} ${selectedRole === role.key ? 'active' : ''}`}
                        onClick={() => setSelectedRole(role.key)}
                        title={lang === 'ar' ? role.label_ar : role.label_en}
                      >
                        <span className="role-pick-icon">{role.icon}</span>
                        <span className="role-pick-label">
                          {lang === 'ar' ? role.label_ar : role.label_en}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Anonymous toggle */}
                <label className="auth-toggle">
                  <div className={`toggle-switch ${anonymous ? 'on' : ''}`} onClick={() => setAnonymous(v => !v)}>
                    <div className="toggle-thumb" />
                  </div>
                  <span>{t('auth_anonymous')}</span>
                </label>

                {/* Rules agreement */}
                <label className="auth-checkbox">
                  <input
                    type="checkbox"
                    checked={acceptRules}
                    onChange={e => setAcceptRules(e.target.checked)}
                  />
                  <span>
                    {t('auth_rules_agree')} —{' '}
                    <Link to="/rules" className="rules-link" target="_blank">
                      {lang === 'ar' ? 'اقرأ القواعد' : 'Read Rules'}
                    </Link>
                  </span>
                </label>
              </>
            )}

            {/* Error */}
            {error && (
              <div className="auth-error">
                <span>⚠ {error}</span>
              </div>
            )}

            {/* Key generation notice */}
            {generatingKeys && (
              <div className="auth-keygen">
                <span className="keygen-spinner" />
                <span>{t('auth_generating_keys')}</span>
              </div>
            )}

            {/* Submit */}
            <button type="submit" className="btn btn-queen auth-submit" disabled={loading}>
              {loading && !generatingKeys ? (
                <span className="keygen-spinner" />
              ) : (
                <span>{t(`auth_submit_${mode}`)}</span>
              )}
            </button>

            {/* Switch mode */}
            <button type="button" className="auth-switch muted-text" onClick={() => { setMode(m => m === 'login' ? 'register' : 'login'); setError(''); }}>
              {t(mode === 'login' ? 'auth_switch_register' : 'auth_switch_login')}
            </button>
          </form>

          {/* E2E notice */}
          <div className="auth-enc-badge">
            <span>🔒</span>
            <span className="muted-text" style={{ fontSize: '11px' }}>
              {lang === 'ar' ? 'محمي بتشفير من طرف إلى طرف' : 'End-to-end encrypted'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
