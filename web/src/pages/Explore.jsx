import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api';
import PostCard from '../components/PostCard.jsx';
import BadgeRole from '../components/BadgeRole.jsx';
import { IconFileText, IconFlame, IconSearch, IconTag, IconUsers } from '../components/Icons.jsx';

/* ---- Skeletons ---- */
function PostSkeleton() {
  return <>{[1,2,3].map(i => (
    <div key={i} className="skeleton-card">
      <div className="skeleton-avatar" />
      <div className="skeleton-body">
        <div className="skeleton-line short" />
        <div className="skeleton-line long" />
        <div className="skeleton-line medium" />
      </div>
    </div>
  ))}</>;
}

function AccountSkeleton() {
  return <>{[1,2,3].map(i => (
    <div key={i} className="skeleton-card" style={{ display: 'flex', alignItems: 'center', padding: 16 }}>
      <div className="skeleton-avatar" style={{ width: 44, height: 44 }} />
      <div className="skeleton-body" style={{ gap: 6 }}>
        <div className="skeleton-line short" style={{ height: 12 }} />
        <div className="skeleton-line medium" style={{ height: 10 }} />
      </div>
    </div>
  ))}</>;
}

/* ---- User Result Item ---- */
function UserResultItem({ user }) {
  const initial = (user.displayName || user.username || '?').charAt(0).toUpperCase();
  return (
    <Link to={`/u/${user.username}`} className="user-card">
      {user.avatarUrl ? (
        <img className="avatar-img" src={user.avatarUrl} alt="" style={{ width: 44, height: 44 }} />
      ) : (
        <div className="avatar-placeholder" style={{ width: 44, height: 44, fontSize: 15 }}>{initial}</div>
      )}
      <div className="user-card-info">
        <div className="user-card-name">
          {user.displayName || user.username}
          <BadgeRole role={user.role} />
        </div>
        <div className="user-card-username">@{user.username}</div>
        {user.bio && (
          <div className="muted" style={{ fontSize: 13, marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 300 }}>
            {user.bio}
          </div>
        )}
        <div style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', marginTop: 4 }}>
          {user.followersCount || 0} pengikut · {user.postsCount || 0} post
        </div>
      </div>
    </Link>
  );
}

/* ---- Main Explore ---- */
const EXPLORE_TABS = ['posts', 'trending', 'accounts', 'tags'];

export default function Explore() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [popularTags, setPopularTags] = useState([]);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState(() => {
    const requested = searchParams.get('tab');
    return EXPLORE_TABS.includes(requested) ? requested : 'posts';
  });
  const [posts, setPosts] = useState([]);
  const [trendingPosts, setTrendingPosts] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTotal, setSearchTotal] = useState(0);
  const [sortBy, setSortBy] = useState('recent');
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const searchTimeoutRef = useRef(null);
  const bottomRef = useRef(null);

  // Load popular tags on mount
  useEffect(() => {
    api.get('/tags/popular').then(r => setPopularTags(r.data.tags || [])).catch(() => {});
    api.get('/feed/trending').then(r => setTrendingPosts(r.data.posts || [])).catch(() => {});
  }, []);

  // Search posts
  const searchPosts = useCallback(async (q, p = 1, sort = sortBy, append = false) => {
    if (!q.trim() && !append) { setPosts([]); setSearchTotal(0); setHasMore(false); return; }
    if (append) setLoadingMore(true); else setLoading(true);

    try {
      const res = await api.get('/feed/search', { params: { q: q.trim(), sort, page: p, limit: 20 } });
      const fetched = res.data.posts || [];
      if (append) setPosts(prev => [...prev, ...fetched]);
      else setPosts(fetched);
      setSearchTotal(res.data.total || 0);
      setHasMore(res.data.hasMore || false);
      setPage(p);
    } catch (e) { console.error(e); }
    finally { setLoading(false); setLoadingMore(false); }
  }, [sortBy]);

  // Search accounts
  async function searchAccounts(q) {
    setLoading(true);
    try {
      const res = await api.get('/users/search', { params: q.trim() ? { q: q.trim() } : {} });
      setAccounts(res.data.users || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  // Search tags
  async function searchTags(q) {
    setLoading(true);
    try {
      const res = await api.get('/tags', { params: q.trim() ? { search: q.trim() } : {} });
      setTags(res.data.tags || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  const handleQueryChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      if (activeTab === 'posts') searchPosts(val, 1, sortBy);
      else if (activeTab === 'accounts') searchAccounts(val);
      else if (activeTab === 'tags') searchTags(val);
    }, 300);
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    // Keep the URL shareable: /explore?tab=trending can be linked and reloaded.
    const next = new URLSearchParams(searchParams);
    if (tab === 'posts') next.delete('tab');
    else next.set('tab', tab);
    setSearchParams(next, { replace: true });
    if (tab === 'posts') {
      if (query.trim()) searchPosts(query, 1, sortBy);
      else { setPosts([]); setSearchTotal(0); setHasMore(false); }
    } else if (tab === 'accounts') {
      searchAccounts(query);
    } else if (tab === 'tags') {
      searchTags(query);
    }
  };

  // Deep links such as /explore?tab=trending must load their data even though the
  // user never clicked the tab; the same applies to the accounts and tags tabs.
  useEffect(() => {
    if (activeTab === 'trending' && trendingPosts.length === 0) {
      api.get('/feed/trending').then(r => setTrendingPosts(r.data.posts || [])).catch(() => {});
    }
    if (activeTab === 'accounts' && accounts.length === 0) searchAccounts('');
    if (activeTab === 'tags' && tags.length === 0) searchTags('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Infinite scroll
  useEffect(() => {
    if (!bottomRef.current || loading || loadingMore || !hasMore || activeTab !== 'posts') return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && hasMore && !loading && !loadingMore) {
        searchPosts(query, page + 1, sortBy, true);
      }
    }, { threshold: 0.1 });
    obs.observe(bottomRef.current);
    return () => obs.disconnect();
  }, [bottomRef.current, hasMore, loading, loadingMore, page, activeTab, query, sortBy, searchPosts]);

  const tabs = [
    { id: 'posts', label: <><IconFileText size={14}/> Post</> },
    { id: 'trending', label: <><IconFlame size={14}/> Trending</> },
    { id: 'accounts', label: <><IconUsers size={14}/> Akun</> },
    { id: 'tags', label: <><IconTag size={14}/> Tag</> },
  ];

  return (
    <div style={{ minHeight: '100%' }}>
      {/* Search Bar */}
      <div className="explore-search-wrap">
        <div className="search-input-wrap">
          <IconSearch size={18} />
          <input className="search-input" type="text" placeholder="Cari tulisan, pengguna, tag..."
            value={query} onChange={handleQueryChange}
            onKeyDown={e => { if (e.key === 'Enter') { if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current); searchPosts(query, 1, sortBy); } }} />
        </div>
        {popularTags.length > 0 && !query && (
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4, scrollbarWidth: 'none', marginTop: 8 }}>
            {popularTags.slice(0, 10).map(t => (
              <Link key={t.id} to={`/tag/${t.slug}`} className="tag" style={{ whiteSpace: 'nowrap' }}>
                #{t.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="explore-tabs">
        {tabs.map(tab => (
          <button key={tab.id} className={`explore-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => handleTabChange(tab.id)}>{tab.label}</button>
        ))}
      </div>

      {/* POSTS TAB */}
      {activeTab === 'posts' && (
        <div>
          {query.trim() && !loading && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 16px', borderBottom: '1px solid var(--md-outline-variant)' }}>
              <span style={{ fontSize: 13, color: 'var(--md-on-surface-variant)' }}>
                {searchTotal > 0 ? `${searchTotal} hasil untuk "${query}"` : `Tidak ada hasil`}
              </span>
              <select className="search-sort-select" value={sortBy} onChange={e => { setSortBy(e.target.value); searchPosts(query, 1, e.target.value); }}
                style={{ background: 'var(--md-surface-container-high)', border: '1px solid var(--md-outline-variant)', color: 'var(--md-on-surface)', borderRadius: 'var(--md-shape-corner-sm)', padding: '4px 8px', fontSize: 13 }}>
                <option value="recent">Terbaru</option>
                <option value="popular">Populer</option>
              </select>
            </div>
          )}

          {!query.trim() && !loading && (
            <div className="empty-state">
              <div className="empty-state-icon"><IconSearch size={24}/></div>
              <h3 className="empty-state-title">Cari Tulisan</h3>
              <p className="empty-state-text">Ketik kata kunci untuk mencari postingan berdasarkan konten, pengguna, atau tag.</p>
            </div>
          )}

          {loading && <PostSkeleton />}

          {!loading && query.trim() && posts.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon"><IconSearch size={24}/></div>
              <h3 className="empty-state-title">Tidak Ditemukan</h3>
              <p className="empty-state-text">Tidak ada postingan yang cocok. Coba kata kunci lain.</p>
            </div>
          )}

          {!loading && posts.length > 0 && (
            <div className="feed-list">
              {posts.map(p => <PostCard key={p.id} post={p} onDeleted={() => searchPosts(query, 1, sortBy)} />)}
            </div>
          )}
        </div>
      )}

      {/* TRENDING TAB */}
      {activeTab === 'trending' && (
        <div>
          {trendingPosts.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon"><IconFlame size={14}/></div>
              <h3 className="empty-state-title">Belum Ada Trending</h3>
              <p className="empty-state-text">Postingan populer 7 hari terakhir akan muncul di sini.</p>
            </div>
          ) : (
            <div className="feed-list">
              {trendingPosts.map(p => <PostCard key={p.id} post={p} />)}
            </div>
          )}
        </div>
      )}

      {/* ACCOUNTS TAB */}
      {activeTab === 'accounts' && (
        <div>
          {loading ? <AccountSkeleton /> : (
            accounts.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon"><IconUsers size={14}/></div>
                <h3 className="empty-state-title">Tidak Ditemukan</h3>
                <p className="empty-state-text">{query ? `Tidak ada akun yang cocok dengan "${query}".` : 'Ketik nama untuk mencari.'}</p>
              </div>
            ) : (
              accounts.map(u => <UserResultItem key={u.id} user={u} />)
            )
          )}
        </div>
      )}

      {/* TAGS TAB */}
      {activeTab === 'tags' && (
        <div>
          {loading ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: 16 }}>
              {[1,2,3,4,5,6].map(i => (
                <div key={i} style={{ width: 100, height: 36, borderRadius: 18, background: 'var(--md-surface-container-high)', animation: 'skeleton-pulse 1.5s ease-in-out infinite' }} />
              ))}
            </div>
          ) : (
            tags.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon"><IconTag size={14}/></div>
                <h3 className="empty-state-title">Tidak Ditemukan</h3>
                <p className="empty-state-text">{query ? `Tidak ada tag yang cocok.` : 'Ketik untuk mencari tag.'}</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: 16 }}>
                {tags.map(t => (
                  <Link key={t.id} to={`/tag/${t.slug}`} className="tag" style={{ padding: '8px 16px', fontSize: 13 }}>
                    #{t.name} <span style={{ opacity: 0.6, fontSize: 11, marginLeft: 4 }}>({t.usageCount || 0})</span>
                  </Link>
                ))}
              </div>
            )
          )}
        </div>
      )}

      {/* Infinite scroll trigger */}
      {activeTab === 'posts' && hasMore && posts.length > 0 && (
        <div ref={bottomRef} style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {loadingMore && <div style={{ width: 20, height: 20, border: '2px solid var(--md-outline-variant)', borderTopColor: 'var(--md-primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />}
        </div>
      )}
    </div>
  );
}
