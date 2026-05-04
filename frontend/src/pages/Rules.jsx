import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import '../styles/Rules.css';

const RULES = [
  { icon: '🔞', key: '1' },
  { icon: '🤝', key: '2' },
  { icon: '🛡', key: '3' },
  { icon: '🔒', key: '6' },
  { icon: '🕊', key: '7' },
];


export default function Rules() {
  const { t, toggleLang, lang, isRtl } = useLang();
  const navigate = useNavigate();
  const [accepted, setAccepted] = useState(false);
  const [scrolledToBottom, setScrolledToBottom] = useState(false);

  const handleScroll = (e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.target;
    if (scrollTop + clientHeight >= scrollHeight - 50) setScrolledToBottom(true);
  };

  const handleAccept = () => {
    localStorage.setItem('nexum_rules_accepted', '1');
    navigate('/auth');
  };

  return (
    <div className="rules-page">
      {/* Background */}
      <div className="rules-bg">
        <div className="rules-bg-orb-1" />
        <div className="rules-bg-orb-2" />
      </div>

      <div className="rules-container page-enter">
        {/* Header */}
        <div className="rules-header">
          <Link to="/" className="btn btn-ghost rules-back" style={{ fontSize: 13 }}>
            {isRtl ? '→ رجوع' : '← Back'}
          </Link>
          <button className="btn btn-ghost" onClick={toggleLang} style={{ minWidth: 48 }}>
            {lang === 'ar' ? 'EN' : 'ع'}
          </button>
        </div>

        {/* Card */}
        <div className="rules-card glass-card">
          {/* Title */}
          <div className="rules-title-area">
            <div className="rules-sigil">⚖</div>
            <h1 className="display-font gradient-text rules-title">{t('rules_title')}</h1>
            <p className="muted-text rules-sub">{t('rules_sub')}</p>
          </div>

          <div className="divider-crimson" />

          {/* Rules list (scrollable) */}
          <div className="rules-list-wrap" onScroll={handleScroll}>
            <ol className="rules-list">
              {RULES.map(rule => (
                <li key={rule.key} className="rule-item">
                  <div className="rule-icon">{rule.icon}</div>
                  <div className="rule-content">
                    <h3 className="rule-title display-font gold-text">
                      {t(`rules_${rule.key}_title`)}
                    </h3>
                    <p className="rule-text">{t(`rules_${rule.key}`)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="rules-list-fade" />
          </div>

          <div className="divider-gold" />

          {/* Scroll hint */}
          {!scrolledToBottom && (
            <p className="scroll-hint muted-text">
              {isRtl ? '↓ مرر للأسفل لقراءة جميع القواعد' : '↓ Scroll to read all rules'}
            </p>
          )}

          {/* Accept / Decline */}
          <div className="rules-actions">
            <label className="rules-accept-check">
              <input
                type="checkbox"
                checked={accepted}
                onChange={e => setAccepted(e.target.checked)}
              />
              <span>
                {isRtl
                  ? 'أفهم هذه القواعد وأوافق عليها كاملاً'
                  : 'I have read and fully agree to these rules'}
              </span>
            </label>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                className="btn btn-queen rules-accept-btn"
                onClick={handleAccept}
                disabled={!accepted}
              >
                {t('rules_accept')}
              </button>
              <Link to="/" className="btn btn-ghost">
                {t('rules_decline')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
