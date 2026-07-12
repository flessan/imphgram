import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import PostCard from '../components/PostCard.jsx';
import BadgeRole from '../components/BadgeRole.jsx';
import { IconSearch } from '../components/Icons.jsx';

/* ---- Skeletons ---- */
function PostSkeleton() {
  return <>{[1,2,3].map(i => (
    <div key={i} className="skeleton-card">
      <div className="skeleton-avatar"></div>
      <div className="skeleton-body">
        <div className="skeleton-line short"></div>
        <div className="skeleton-line long"></div>
        <div className="skeleton-line medium"></div>
      </div>
    </div>
  ))}</>;
}

function AccountSkeleton() {
  return <>{[1,2,3].map(i => (
    <div key={i} className="skeleton-card" style={{ display: 'flex', alignItems: 'center', padding: 16 }}>
      <div className="skeleton-avatar" style={{ width: 44, height: 44 }}></div>
      <div className="skeleton-body" style={{ gap: 6 }}>
        <div className="skeleton-line short" style={{ height: 12 }}></div>
        <div className="skeleton-line medium" style={{ height: 10 }}></div>
      </div>
    </div>
  ))}</>;
}

function TagSkeleton() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: 16 }}>
      {[1,2,3,4,5,6].map(i => (
        <div key={i} style={{ width: 100, height: 36, borderRadius: 18, background: 'var(--md-surface-3)', animation: 'skeleton-pulse 1.5s ease-in-out infinite' }} />
      ))}
    </div>
  );
}

/* ---- Components ---- */
function TagItem({ tag }) {
  return (
    <Link to={`/tag/${tag.slug}`} className={`tag ${tag.category}`} style={{ padding: '8px 16px', fontSize: 13 }}>
      #{tag.name} <span style={{ opacity: 0.6, fontSize: 11, marginLeft: 4 }}>({tag.usageCount || 0})</span>
    </Link>
  );
}

function UserSearchResultItem({ user }) {
  const initial = (user.displayName || user.username || '?').charAt(0).toUpperCase();
  return (
    <Link to={`/u/${user.username}`} className="user-card">
      {user.avatarUrl ? (
        <img className="avatar-img" src={user.avatarUrl} alt={user.username} style={{ width: 44, height: 44 }} />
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
      </div>
    </Link>
  );
}

/* ---- Highlight matching text ---- */
function HighlightText({ text, query }) {
  if (!query || !text) return <>{text}</>;
  const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <span key={i} className="search-highlight">{part}</span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

/* ---- Main Explore Component ---- */
export default function Explore() {
  const [popularTags, setPopularTags] = useState([]);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('posts'); // 'posts' | 'trending' | 'accounts' | 'tags'
  const [posts, setPosts] = useState([]);
  const [trendingPosts, setTrendingPosts] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTotal, setSearchTotal] = useState(0);
  const [sortBy, setSortBy] = useState('recent'); // 'recent' | 'popular'
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const searchTimeoutRef = useRef(null);
  const bottomRef = useRef(null);

  // Load popular tags on mount
  useEffect(() => {
    api.get('/tags/popular').then(r => setPopularTags(r.data.tags || [])).catch(() => {});
    // Load trending posts on mount
    loadTrending();
  }, []);

  async function loadTrending() {
    try {
      const r = await api.get('/feed/trending');
      setTrendingPosts(r.data.posts || []);
    } catch (e) { console.error(e); }
  }

  // Search posts
  const searchPosts = useCallback(async (q = query, p = 1, sort = sortBy, append = false) => {
    if (!q.trim() && !append) {
      setPosts([]);
      setSearchTotal(0);
      setHasMore(false);
      return;
    }

    if (append) setLoadingMore(true);
    else setLoading(true);

    try {
      const params = { q: q.trim(), sort, page: p, limit: 20 };
      const r = await api.get('/feed/search', { params });
      const fetched = r.data.posts || [];

      if (append) {
        setPosts(prev => [...prev, ...fetched]);
      } else {
        setPosts(fetched);
      }

      setSearchTotal(r.data.total || 0);
      setHasMore(r.data.hasMore || false);
      setPage(p);
    } catch (e) {
      console.error('Search error:', e);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [query, sortBy]);

  // Search accounts
  async function searchAccounts(q) {
    setLoading(true);
    try {
      const params = q.trim() ? { q: q.trim() } : {};
      const r = await api.get('/users/search', { params });
      setAccounts(r.data.users || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  // Search tags
  async function searchTags(q) {
    setLoading(true);
    try {
      const params = q.trim() ? { search: q.trim() } : {};
      const r = await api.get('/tags', { params });
      setTags(r.data.tags || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  // Handle query change with debounce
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

  // Handle tab change
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'posts') {
      if (query.trim()) searchPosts(query, 1, sortBy);
      else { setPosts([]); setSearchTotal(0); setHasMore(false); }
    } else if (tab === 'trending') {
      // Already loaded
    } else if (tab === 'accounts') {
      searchAccounts(query);
    } else if (tab === 'tags') {
      searchTags(query);
    }
  };

  // Handle sort change
  const handleSortChange = (sort) => {
    setSortBy(sort);
    if (query.trim()) searchPosts(query, 1, sort);
  };

  // Handle submit (Enter key)
  const handleSearchSubmit = (e) => {
    if (e.key === 'Enter') {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      if (activeTab === 'posts') searchPosts(query, 1, sortBy);
    }
  };

  // Infinite scroll for search results
  useEffect(() => {
    if (!bottomRef.current || loading || loadingMore || !hasMore || activeTab !== 'posts') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !loading && !loadingMore) {
          searchPosts(query, page + 1, sortBy, true);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(bottomRef.current);
    return () => observer.disconnect();
  }, [bottomRef.current, hasMore, loading, loadingMore, page, activeTab, query, sortBy, searchPosts]);

  // Tab definitions
  const tabs = [
    { id: 'posts', label: '📝 Postingan' },
    { id: 'trending', label: '🔥 Trending' },
    { id: 'accounts', label: '👥 Akun' },
    { id: 'tags', label: '🏷️ Tag' },
  ];

  return (
    <div style={{ minHeight: '100%' }}>
      {/* Search Bar */}
      <div className="explore-search-wrap">
        <div className="search-input-wrap">
          <IconSearch size={18} />
          <input
            className="search-input"
            type="text"
            placeholder="Cari postingan, username, tag..."
            value={query}
            onChange={handleQueryChange}
            onKeyDown={handleSearchSubmit}
          />
        </div>

        {/* Popular Tags (show when no query) */}
        {popularTags.length > 0 && !query && (
          <div className="explore-trending-tags">
            {popularTags.map(t => (
              <Link key={t.id} to={`/tag/${t.slug}`} className={`tag ${t.category}`} style={{ whiteSpace: 'nowrap' }}>
                #{t.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Explore Tabs */}
      <div className="explore-tabs">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`explore-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => handleTabChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div style={{ marginTop: 0 }}>
        {/* POSTS TAB — Search All Posts */}
        {activeTab === 'posts' && (
          <div className="search-posts-container" style={{ padding: 0 }}>
            {/* Search results header */}
            {query.trim() && !loading && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 16px',
                borderBottom: '1px solid var(--md-outline-variant)',
              }}>
                <span style={{ fontSize: 13, color: 'var(--md-on-surface-variant)' }}>
                  {searchTotal > 0 ? `${searchTotal} hasil untuk "${query}"` : `Tidak ada hasil untuk "${query}"`}
                </span>
                <select
                  className="search-sort-select"
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value)}
                >
                  <option value="recent">Terbaru</option>
                  <option value="popular">Terpopuler</option>
                </select>
              </div>
            )}

            {/* Empty state when no query */}
            {!query.trim() && !loading && (
              <div className="search-empty-state">
                <div className="search-icon">🔍</div>
                <h3 style={{ fontSize: 17, fontWeight: 600, color: 'var(--md-on-surface)', marginBottom: 8 }}>
                  Cari Postingan
                </h3>
                <p style={{ fontSize: 14, color: 'var(--md-on-surface-variant)', maxWidth: 320, margin: '0 auto', lineHeight: 1.5 }}>
                  Ketik kata kunci untuk mencari postingan berdasarkan konten, username, atau tag.
                </p>
              </div>
            )}

            {/* Loading */}
            {loading && <PostSkeleton />}

            {/* Results */}
            {!loading && query.trim() && posts.length === 0 && (
              <div className="empty-state">
                <div className="empty-state-icon">🔍</div>
                <h3 className="empty-state-title">Tidak Ditemukan</h3>
                <p className="empty-state-text">
                  Tidak ada postingan yang cocok dengan "{query}". Coba kata kunci lain.
                </p>
              </div>
            )}

            {!loading && posts.length > 0 && (
              <>
                {posts.map(p => (
                  <PostCard key={p.id} post={p} onDeleted={() => searchPosts(query, 1, sortBy)} />
                ))}

                {/* Infinite scroll trigger */}
                {hasMore && (
                  <div ref={bottomRef} style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {loadingMore && <div className="ptr-spinner" style={{ width: 20, height: 20 }}></div>}
                  </div>
                )}

                {!hasMore && posts.length > 0 && (
                  <div className="center" style={{ padding: 20, fontSize: 13, color: 'var(--md-on-surface-variant)' }}>
                    — Semua hasil ditampilkan —
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TRENDING TAB */}
        {activeTab === 'trending' && (
          <div>
            {trendingPosts.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🔥</div>
                <h3 className="empty-state-title">Belum Ada Trending</h3>
                <p className="empty-state-text">Postingan dengan engagement tinggi dalam 7 hari terakhir akan muncul di sini.</p>
              </div>
            ) : (
              trendingPosts.map(p => <PostCard key={p.id} post={p} />)
            )}
          </div>
        )}

        {/* ACCOUNTS TAB */}
        {activeTab === 'accounts' && (
          <div>
            {loading ? <AccountSkeleton /> : (
              accounts.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">👥</div>
                  <h3 className="empty-state-title">Akun Tidak Ditemukan</h3>
                  <p className="empty-state-text">
                    {query ? `Tidak ada akun yang cocok dengan "${query}".` : 'Ketik nama untuk mencari akun.'}
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {accounts.map(u => <UserSearchResultItem key={u.id} user={u} />)}
                </div>
              )
            )}
          </div>
        )}

        {/* TAGS TAB */}
        {activeTab === 'tags' && (
          <div>
            {loading ? <TagSkeleton /> : (
              tags.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">🏷️</div>
                  <h3 className="empty-state-title">Tag Tidak Ditemukan</h3>
                  <p className="empty-state-text">
                    {query ? `Tidak ada tag yang cocok dengan "${query}".` : 'Ketik nama untuk mencari tag.'}
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: 16 }}>
                  {tags.map(t => <TagItem key={t.id} tag={t} />)}
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
