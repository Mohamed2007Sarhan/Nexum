import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { usersAPI, connectionsAPI, postsAPI } from '../api/client';
import Layout from '../components/Layout';
import '../styles/Profile.css';

const ROLE_ICONS = { queen: '♛', king: '♚', servant: '⚙', maid: '✦', free: '∞' };
const REACTIONS = [
  { key: 'worship', icon: '🙇', label_ar: 'عبادة', label_en: 'Worship' },
  { key: 'crown', icon: '♛', label_ar: 'تاج', label_en: 'Crown' },
  { key: 'bow', icon: '🫡', label_ar: 'سجود', label_en: 'Bow' },
  { key: 'loyal', icon: '🔗', label_ar: 'ولاء', label_en: 'Loyal' },
  { key: 'heart', icon: '💗', label_ar: 'قلب', label_en: 'Heart' },
];

const POST_TYPES = [
  { key: 'regular', icon: '✍', label_ar: 'عادي', label_en: 'Post' },
  { key: 'ritual', icon: '🕯', label_ar: 'طقس', label_en: 'Ritual' },
  { key: 'announcement', icon: '📢', label_ar: 'إعلان', label_en: 'Announcement' },
  { key: 'event', icon: '✨', label_ar: 'حدث', label_en: 'Event' },
];

function timeAgo(dateStr, isRtl) {
  const now = new Date();
  const then = new Date(dateStr);
  const diff = Math.floor((now - then) / 1000);
  if (diff < 60) return isRtl ? 'الآن' : 'just now';
  if (diff < 3600) return isRtl ? `${Math.floor(diff/60)} دقيقة` : `${Math.floor(diff/60)}m ago`;
  if (diff < 86400) return isRtl ? `${Math.floor(diff/3600)} ساعة` : `${Math.floor(diff/3600)}h ago`;
  return isRtl ? `${Math.floor(diff/86400)} يوم` : `${Math.floor(diff/86400)}d ago`;
}

export default function UserPublicProfile() {
  const { username } = useParams();
  const { t, lang, isRtl } = useLang();
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [followStatus, setFollowStatus] = useState('none');
  const [actionLoading, setActionLoading] = useState(false);
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [activeReactionsMap, setActiveReactionsMap] = useState({});

  useEffect(() => {
    if (currentUser?.username === username) {
      navigate('/profile', { replace: true });
      return;
    }

    usersAPI.getProfile(username).then(res => {
      setProfile(res.data);
      if (res.data.my_follow_status) setFollowStatus(res.data.my_follow_status);
      setLoading(false);
      
      postsAPI.getUserPosts(username).then(pres => {
        setPosts(pres.data);
        setPostsLoading(false);
      }).catch(() => setPostsLoading(false));

    }).catch(err => {
      setError(isRtl ? 'المستخدم غير موجود' : 'User not found');
      setLoading(false);
      setPostsLoading(false);
    });
  }, [username, currentUser, navigate, isRtl]);

  const handleConnection = async (status) => {
    if (!profile) return;
    setActionLoading(true);
    try {
      await connectionsAPI.follow({ following_id: profile.id, status });
      setFollowStatus(status);
    } catch (e) {
      console.error(e);
    }
    setActionLoading(false);
  };

  const handleMessage = () => {
    // Navigate to chat with this user
    // We can pass the user info in state so Chat.jsx knows to open a DM
    navigate('/chat', { state: { dmUser: profile } });
  };

  const handleReact = async (postId, reaction) => {
    try {
      await postsAPI.react(postId, { reaction });
      const pres = await postsAPI.getUserPosts(username);
      setPosts(pres.data);
    } catch { }
  };

  const toggleReactions = (postId) => {
    setActiveReactionsMap(prev => ({ ...prev, [postId]: !prev[postId] }));
  };

  if (loading) return <Layout><div className="feed-loading muted-text">{t('common_loading')}</div></Layout>;
  if (error) return <Layout><div className="feed-empty"><p>{error}</p></div></Layout>;
  if (!profile) return null;

  const reputationTier = profile.reputation >= 400 ? (isRtl ? 'الأسطورة' : 'Legend')
    : profile.reputation >= 200 ? (isRtl ? 'متفانٍ' : 'Devoted')
    : profile.reputation >= 100 ? (isRtl ? 'مخلص' : 'Loyal')
    : profile.reputation >= 30 ? (isRtl ? 'مبتدئ' : 'Initiate')
    : (isRtl ? 'زائر' : 'Visitor');

  return (
    <Layout>
      <div className="profile-page page-enter">
        <div className="profile-grid">
          {/* Left: Identity Card */}
          <div className="profile-left">
            <div className="profile-avatar-wrap">
              <div className="profile-avatar">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt={profile.username} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                ) : (
                  <div className="avatar-placeholder" style={{ width: '100%', height: '100%', fontSize: 48 }}>
                    {(profile.username || 'N')[0].toUpperCase()}
                  </div>
                )}
                <div className="avatar-ring" />
              </div>
              <div className={`role-badge role-${profile.role} profile-role-badge`}>
                {ROLE_ICONS[profile.role]} {t(`role_${profile.role}`)}
              </div>
            </div>

            <h1 className="profile-username display-font">{profile.username}</h1>
            
            {profile.location_label && (
              <p className="muted-text" style={{ fontSize: 13, marginTop: -5 }}>
                📍 {profile.location_label}
              </p>
            )}

            <div className="profile-rep-section glass-card" style={{ marginTop: 20 }}>
              <div className="profile-rep-header">
                <span className="gold-text" style={{ fontWeight: 600 }}>{t('profile_reputation')}</span>
                <span className="profile-rep-tier">{reputationTier}</span>
              </div>
              <div className="reputation-bar">
                <div className="reputation-fill" style={{ width: `${Math.min((profile.reputation / 500) * 100, 100)}%` }} />
              </div>
            </div>

            {/* Relationship Stats */}
            <div className="profile-rep-section glass-card" style={{ marginTop: 15, padding: '15px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
                <div>
                  <div style={{ fontSize: 20, color: 'var(--gold)' }}>{profile.stats?.followers || 0}</div>
                  <div className="muted-text" style={{ fontSize: 11 }}>{isRtl ? 'متابع' : 'Followers'}</div>
                </div>
                {(profile.role === 'queen' || profile.role === 'king') && (
                  <div>
                    <div style={{ fontSize: 20, color: 'var(--gold)' }}>{profile.stats?.pets || 0}</div>
                    <div className="muted-text" style={{ fontSize: 11 }}>{isRtl ? 'كلاب/خدم' : 'Pets/Servants'}</div>
                  </div>
                )}
                {(profile.role === 'servant' || profile.role === 'maid') && (
                  <div>
                    <div style={{ fontSize: 20, color: 'var(--gold)' }}>{profile.stats?.queens || 0}</div>
                    <div className="muted-text" style={{ fontSize: 11 }}>{isRtl ? 'ملكات/ملوك' : 'Queens/Kings'}</div>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Right: Actions & Bio */}
          <div className="profile-right">
            <div className="profile-actions" style={{ justifyContent: 'flex-start', gap: 15 }}>
              <button 
                className={`btn ${followStatus !== 'none' ? 'btn-ghost' : 'btn-primary'}`} 
                onClick={() => handleConnection(followStatus !== 'none' ? 'none' : 'following')}
                disabled={actionLoading}
              >
                {actionLoading ? '...' : (followStatus !== 'none' ? (isRtl ? 'إلغاء المتابعة/التعيين' : 'Unfollow/Unassign') : (isRtl ? 'متابعة' : 'Follow'))}
              </button>
              
              <button className="btn btn-queen" onClick={handleMessage}>
                💬 {isRtl ? 'مراسلة' : 'Message'}
              </button>

              <select 
                className="input-nexum" 
                style={{ padding: '8px', width: 'auto', background: 'var(--abyss)', color: 'var(--silver)' }}
                value={['pet','queen','ignored'].includes(followStatus) ? followStatus : ''}
                onChange={(e) => handleConnection(e.target.value)}
                disabled={actionLoading}
              >
                <option value="" disabled>{isRtl ? 'تعيين علاقة...' : 'Mark as...'}</option>
                <option value="none">{isRtl ? 'لا شيء' : 'None'}</option>
                <option value="pet">{isRtl ? 'كلبي/خادمي' : 'My Pet/Servant'}</option>
                <option value="queen">{isRtl ? 'ملكتي' : 'My Queen/King'}</option>
                <option value="ignored">{isRtl ? 'تجاهل' : 'Ignore'}</option>
              </select>
            </div>

            <div className="divider-crimson" />

            <section className="profile-section glass-card" style={{ marginBottom: 20 }}>
              <h3 className="profile-section-title">{t('profile_bio')}</h3>
              <p className="profile-bio-text">
                {profile.bio || <span className="muted-text">{isRtl ? 'لا توجد نبذة' : 'No bio provided'}</span>}
              </p>
            </section>
            
            <section className="profile-posts-section">
              <h3 className="profile-section-title" style={{ marginBottom: 15 }}>{isRtl ? 'المنشورات' : 'Posts'}</h3>
              <div className="posts-list">
                {postsLoading ? (
                  <div className="feed-loading muted-text">{t('feed_loading') || (isRtl ? 'جاري التحميل...' : 'Loading...')}</div>
                ) : posts.length === 0 ? (
                  <div className="feed-empty">
                    <span className="feed-empty-icon">✦</span>
                    <p>{isRtl ? 'لا توجد منشورات' : 'No posts yet'}</p>
                  </div>
                ) : (
                  posts.map(post => {
                    const typeInfo = POST_TYPES.find(t => t.key === post.post_type) || POST_TYPES[0];
                    const showReactions = activeReactionsMap[post.id];
                    return (
                      <article key={post.id} className={`post-card glass-card post-type-${post.post_type}`}>
                        {post.post_type !== 'regular' && (
                          <div className={`post-type-badge post-badge-${post.post_type}`}>
                            {typeInfo.icon} {isRtl ? typeInfo.label_ar : typeInfo.label_en}
                          </div>
                        )}
                        <div className="post-header">
                          <div className="post-avatar">
                            {post.avatar_url
                              ? <img src={post.avatar_url} alt={post.username} />
                              : <div className="avatar-placeholder" style={{ width: 42, height: 42, fontSize: 16 }}>
                                  {(post.username || 'A')[0].toUpperCase()}
                                </div>
                            }
                          </div>
                          <div className="post-meta">
                            <div className="post-author-row">
                              {post.anonymous_mode ? (
                                <span className="post-username">{isRtl ? 'مجهول' : 'Anonymous'}</span>
                              ) : (
                                <span className="post-username">{post.username}</span>
                              )}
                              <span className={`role-badge role-${post.role}`}>
                                {ROLE_ICONS[post.role]} {post.role}
                              </span>
                            </div>
                            <span className="post-time muted-text">{timeAgo(post.created_at, isRtl)}</span>
                          </div>
                        </div>

                        <p className="post-content">{post.content}</p>
                        {post.image_url && <img src={post.image_url} alt="" className="post-image" />}

                        <div className="post-footer">
                          <div className="post-reactions-row">
                            <div className="reaction-summary" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              {post.reactions && Object.entries(post.reactions).map(([rKey, count]) => {
                                const rDef = REACTIONS.find(r => r.key === rKey) || REACTIONS.find(r => r.key === 'heart');
                                if (count > 0) {
                                  return (
                                    <span key={rKey} className="reaction-badge" title={isRtl ? rDef.label_ar : rDef.label_en} style={{ background: 'rgba(255,255,255,0.05)', padding: '2px 8px', borderRadius: '12px', fontSize: '13px' }}>
                                      {rDef.icon} {count}
                                    </span>
                                  );
                                }
                                return null;
                              })}
                            </div>
                            <button
                              className="react-toggle-btn"
                              onClick={() => toggleReactions(post.id)}
                              style={{ marginLeft: isRtl ? 0 : 'auto', marginRight: isRtl ? 'auto' : 0 }}
                            >
                              + {isRtl ? 'تفاعل' : 'React'}
                            </button>
                            {showReactions && (
                              <div className="reactions-popup">
                                {REACTIONS.map(r => (
                                  <button key={r.key} className="reaction-btn" onClick={() => { handleReact(post.id, r.key); toggleReactions(post.id); }}>
                                    <span>{r.icon}</span>
                                    <span className="reaction-label">{isRtl ? r.label_ar : r.label_en}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </Layout>
  );
}
