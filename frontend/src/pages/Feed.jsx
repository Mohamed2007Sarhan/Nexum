import { useState, useEffect, useRef } from 'react';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { postsAPI, eventsAPI } from '../api/client';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import '../styles/Feed.css';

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

function PostCard({ post, onReact, lang, isRtl }) {
  const [showReactions, setShowReactions] = useState(false);
  const typeInfo = POST_TYPES.find(t => t.key === post.post_type) || POST_TYPES[0];

  return (
    <article className={`post-card glass-card post-type-${post.post_type}`}>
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
              <Link to={`/user/${post.username}`} className="post-username">{post.username}</Link>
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
            onClick={() => setShowReactions(v => !v)}
            style={{ marginLeft: isRtl ? 0 : 'auto', marginRight: isRtl ? 'auto' : 0 }}
          >
            + {isRtl ? 'تفاعل' : 'React'}
          </button>
          {showReactions && (
            <div className="reactions-popup">
              {REACTIONS.map(r => (
                <button key={r.key} className="reaction-btn" onClick={() => { onReact(post.id, r.key); setShowReactions(false); }}>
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
}

export default function Feed() {
  const { t, lang, isRtl } = useLang();
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [postType, setPostType] = useState('regular');
  const [posting, setPosting] = useState(false);
  const tickerRef = useRef(null);

  const loadPosts = async () => {
    try {
      const res = await postsAPI.getAll();
      setPosts(res.data);
    } catch {
      setPosts([]);
    }
    setLoading(false);
  };

  useEffect(() => { loadPosts(); }, [lang]);

  useEffect(() => {
    eventsAPI.getAll().then(res => setEvents(res.data)).catch(() => {
      setEvents([
        { id: 1, title: lang === 'ar' ? '🕯 طقس الجمعة' : '🕯 Friday Ritual', event_type: 'ritual', scheduled_at: new Date(Date.now() + 86400000 * 2).toISOString() }
      ]);
    });
  }, [lang]);

  const handlePost = async () => {
    if (!content.trim()) return;
    setPosting(true);
    try {
      await postsAPI.create({ content, post_type: postType });
      setContent('');
      loadPosts();
    } catch {
      // Demo: add locally
      setPosts(prev => [{
        id: Date.now(), username: user?.username, role: user?.role, avatar_url: null,
        anonymous_mode: user?.anonymous_mode, content, post_type: postType,
        created_at: new Date().toISOString(), reaction_count: 0
      }, ...prev]);
      setContent('');
    }
    setPosting(false);
  };

  const handleReact = async (postId, reaction) => {
    try {
      await postsAPI.react(postId, { reaction });
      loadPosts(); // Fetch accurate counts from DB
    } catch { /* offline demo */ }
  };

  return (
    <Layout>
      <div className="feed-page">
        {/* Event ticker */}
        {events.length > 0 && (
          <div className="event-ticker">
            <span className="ticker-label">✨</span>
            <div className="ticker-scroll" ref={tickerRef}>
              {events.concat(events).map((ev, i) => (
                <span key={i} className="ticker-item">
                  {ev.title} &nbsp;•&nbsp;
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="feed-layout">
          {/* Compose */}
          <div className="compose-card glass-card">
            <div className="compose-header">
              <div className="avatar-placeholder" style={{ width: 40, height: 40, fontSize: 15 }}>
                {(user?.username || 'N')[0].toUpperCase()}
              </div>
              <textarea
                className="compose-input input-nexum"
                placeholder={t('feed_write')}
                value={content}
                onChange={e => setContent(e.target.value)}
                rows={3}
              />
            </div>
            <div className="compose-footer">
              <div className="post-type-picker">
                {POST_TYPES.map(pt => (
                  <button
                    key={pt.key}
                    className={`post-type-btn ${postType === pt.key ? 'active' : ''}`}
                    onClick={() => setPostType(pt.key)}
                  >
                    {pt.icon} {isRtl ? pt.label_ar : pt.label_en}
                  </button>
                ))}
              </div>
              <button className="btn btn-queen compose-btn" onClick={handlePost} disabled={!content.trim() || posting}>
                {posting ? <span className="keygen-spinner" /> : t('feed_post')}
              </button>
            </div>
          </div>

          {/* Posts */}
          <div className="posts-list">
            {loading ? (
              <div className="feed-loading muted-text">{t('feed_loading')}</div>
            ) : posts.length === 0 ? (
              <div className="feed-empty">
                <span className="feed-empty-icon">✦</span>
                <p>{t('feed_empty')}</p>
              </div>
            ) : (
              posts.map(post => (
                <PostCard key={post.id} post={post} onReact={handleReact} lang={lang} isRtl={isRtl} />
              ))
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
