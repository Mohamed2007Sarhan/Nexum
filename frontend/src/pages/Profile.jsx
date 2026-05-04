import { useState, useEffect } from 'react';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { usersAPI } from '../api/client';
import { generateKeyFingerprint } from '../crypto/e2e';
import Layout from '../components/Layout';
import '../styles/Profile.css';

const ROLES = ['queen','king','servant','maid','free'];
const ROLE_ICONS = { queen: '♛', king: '♚', servant: '⚙', maid: '✦', free: '∞' };

export default function Profile() {
  const { t, lang, isRtl } = useLang();
  const { user, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState(user?.bio || '');
  const [role, setRole] = useState(user?.role || 'free');
  const [locationPrivacy, setLocationPrivacy] = useState(user?.location_privacy || 'private');
  const [anonymous, setAnonymous] = useState(user?.anonymous_mode || false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [fingerprint, setFingerprint] = useState('');

  useEffect(() => {
    if (user?.public_key) {
      generateKeyFingerprint(user.public_key).then(setFingerprint);
    }
  }, [user?.public_key]);

  const reputationPct = Math.min(((user?.reputation || 0) / 500) * 100, 100);
  const reputationTier = user?.reputation >= 400 ? (isRtl ? 'الأسطورة' : 'Legend')
    : user?.reputation >= 200 ? (isRtl ? 'متفانٍ' : 'Devoted')
    : user?.reputation >= 100 ? (isRtl ? 'مخلص' : 'Loyal')
    : user?.reputation >= 30 ? (isRtl ? 'مبتدئ' : 'Initiate')
    : (isRtl ? 'زائر' : 'Visitor');

  const handleSave = async () => {
    setSaving(true);
    try {
      await usersAPI.updateMe({ bio, role, location_privacy: locationPrivacy, anonymous_mode: anonymous });
      updateUser({ bio, role, location_privacy: locationPrivacy, anonymous_mode: anonymous });
    } catch { /* offline: update locally */ updateUser({ bio, role, location_privacy: locationPrivacy, anonymous_mode: anonymous }); }
    setSaving(false);
    setSaved(true);
    setEditing(false);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <Layout>
      <div className="profile-page page-enter">
        <div className="profile-grid">

          {/* Left: Identity Card */}
          <div className="profile-left">
            {/* Avatar */}
            <div className="profile-avatar-wrap">
              <div className="profile-avatar">
                <div className="avatar-placeholder" style={{ width: '100%', height: '100%', fontSize: 48 }}>
                  {(user?.username || 'N')[0].toUpperCase()}
                </div>
                <div className="avatar-ring" />
              </div>
              <div className={`role-badge role-${role} profile-role-badge`}>
                {ROLE_ICONS[role]} {t(`role_${role}`)}
              </div>
            </div>

            {/* Name */}
            <h1 className="profile-username display-font">
              {anonymous ? (isRtl ? 'مجهول' : 'Anonymous') : user?.username}
            </h1>
            {anonymous && (
              <p className="muted-text" style={{ fontSize: 12, marginTop: -8 }}>
                {t('profile_anonymous_on')}
              </p>
            )}

            {/* Reputation */}
            <div className="profile-rep-section glass-card">
              <div className="profile-rep-header">
                <span className="gold-text" style={{ fontWeight: 600 }}>{t('profile_reputation')}</span>
                <span className="profile-rep-tier">{reputationTier}</span>
              </div>
              <div className="reputation-bar">
                <div className="reputation-fill" style={{ width: `${reputationPct}%` }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginTop: 4 }}>
                <span className="muted-text">{user?.reputation || 0} pts</span>
                <span className="muted-text">500 pts</span>
              </div>
            </div>

            {/* Joined */}
            <p className="profile-joined muted-text">
              {t('profile_joined')} {user?.created_at ? new Date(user.created_at).toLocaleDateString(isRtl ? 'ar' : 'en', { year: 'numeric', month: 'long' }) : '—'}
            </p>
          </div>

          {/* Right: Details */}
          <div className="profile-right">
            {/* Edit toggle */}
            <div className="profile-actions">
              <h2 className="display-font silver-text" style={{ fontSize: 20, fontWeight: 300 }}>
                {t('profile_title')}
              </h2>
              <div style={{ display: 'flex', gap: 8 }}>
                {saved && <span className="save-confirm">✓ {isRtl ? 'تم الحفظ' : 'Saved'}</span>}
                {editing ? (
                  <>
                    <button className="btn btn-ghost" onClick={() => setEditing(false)} style={{ fontSize: 13 }}>{t('common_cancel')}</button>
                    <button className="btn btn-queen" onClick={handleSave} disabled={saving} style={{ fontSize: 13, padding: '8px 20px' }}>
                      {saving ? <span className="keygen-spinner" /> : t('profile_save')}
                    </button>
                  </>
                ) : (
                  <button className="btn btn-ghost" onClick={() => setEditing(true)} style={{ fontSize: 13 }}>
                    ✎ {t('profile_edit')}
                  </button>
                )}
              </div>
            </div>

            <div className="divider-crimson" />

            {/* Bio */}
            <section className="profile-section glass-card">
              <h3 className="profile-section-title">{t('profile_bio')}</h3>
              {editing ? (
                <textarea
                  className="input-nexum profile-bio-input"
                  placeholder={t('profile_bio_placeholder')}
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  rows={4}
                />
              ) : (
                <p className="profile-bio-text">
                  {bio || <span className="muted-text">{t('profile_bio_placeholder')}</span>}
                </p>
              )}
            </section>

            {/* Role Selection */}
            {editing && (
              <section className="profile-section glass-card">
                <h3 className="profile-section-title">{t('profile_change_role')}</h3>
                <div className="role-picker">
                  {ROLES.map(r => (
                    <button
                      key={r}
                      type="button"
                      className={`role-pick-btn role-${r} ${role === r ? 'active' : ''}`}
                      onClick={() => setRole(r)}
                    >
                      <span className="role-pick-icon">{ROLE_ICONS[r]}</span>
                      <span className="role-pick-label">{t(`role_${r}`)}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Location Privacy */}
            <section className="profile-section glass-card">
              <h3 className="profile-section-title">{t('profile_location_title')}</h3>
              <p className="muted-text profile-loc-note">{t('profile_loc_note')}</p>
              {editing ? (
                <div className="loc-options">
                  {['private','approximate','public'].map(opt => (
                    <label key={opt} className={`loc-option ${locationPrivacy === opt ? 'active' : ''}`}>
                      <input
                        type="radio"
                        name="locPrivacy"
                        value={opt}
                        checked={locationPrivacy === opt}
                        onChange={() => setLocationPrivacy(opt)}
                      />
                      <span className="loc-icon">
                        {opt === 'private' ? '🔒' : opt === 'approximate' ? '📍' : '🌍'}
                      </span>
                      <span>{t(`profile_loc_${opt === 'approximate' ? 'approx' : opt}`)}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="loc-current">
                  <span className="loc-icon">
                    {locationPrivacy === 'private' ? '🔒' : locationPrivacy === 'approximate' ? '📍' : '🌍'}
                  </span>
                  <span className="muted-text">
                    {t(`profile_loc_${locationPrivacy === 'approximate' ? 'approx' : locationPrivacy}`)}
                  </span>
                </div>
              )}
            </section>

            {/* Visibility / Anonymous */}
            <section className="profile-section glass-card">
              <h3 className="profile-section-title">{t('profile_visibility')}</h3>
              {editing ? (
                <label className="auth-toggle" style={{ cursor: 'pointer', userSelect: 'none' }}>
                  <div className={`toggle-switch ${anonymous ? 'on' : ''}`} onClick={() => setAnonymous(v => !v)}>
                    <div className="toggle-thumb" />
                  </div>
                  <span>{anonymous ? t('profile_anonymous_on') : t('profile_anonymous_off')}</span>
                </label>
              ) : (
                <p className="muted-text" style={{ fontSize: 13 }}>
                  {anonymous ? `👤 ${t('profile_anonymous_on')}` : `🌐 ${t('profile_anonymous_off')}`}
                </p>
              )}
            </section>

            {/* Key Verification / Trust */}
            <section className="profile-section glass-card">
              <h3 className="profile-section-title">🔒 {isRtl ? 'بصمة التشفير' : 'Encryption Fingerprint'}</h3>
              <p className="muted-text" style={{ fontSize: 12, marginBottom: 8 }}>
                {isRtl ? 'شارك هذه البصمة للتحقق من هويتك ومنع التنصت (MITM).' : 'Share this fingerprint out-of-band to verify your identity and prevent Man-In-The-Middle attacks.'}
              </p>
              <div style={{ background: 'var(--abyss)', padding: '12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-gold)', fontFamily: 'monospace', color: 'var(--gold)', letterSpacing: '2px', textAlign: 'center', fontSize: 13 }}>
                {fingerprint || '0000 0000 0000 0000'}
              </div>
            </section>
          </div>
        </div>

      </div>
    </Layout>
  );
}
