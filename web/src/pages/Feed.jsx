import React, { useCallback, useEffect, useRef, useState } from 'react';
import { listEnter } from '../utils/motion.js';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import { CreatePostBar } from '../components/Composer.jsx';
import { CommunityHomeHero, CommunityHomeSections } from '../components/CommunityHome.jsx';
import PostCard from '../components/PostCard.jsx';
import OnboardingModal from '../components/OnboardingModal.jsx';
import { IconClock, IconFileText, IconHeart, IconRefreshCw, IconSparkles, IconUsers } from '../components/Icons.jsx';

/* ============================================
   FEED
   Tabs (Untuk kamu / Mengikuti / Terbaru), prompt harian, infinite scroll
   with real error handling, per-tab cache and a live "new posts" affordance.
   ============================================ */

const TABS = [
  { id: 'recent', label: 'Terbaru', icon: IconClock, endpoint: '/feed/recent' },
  { id: 'following', label: 'Mengikuti', icon: IconUsers, endpoint: '/posts/feed', requiresAuth: true },
  { id: 'for_you', label: 'the wind', icon: IconSparkles, endpoint: '/feed/for-you' },
];

const PAGE_SIZE = 20;
const FEED_CACHE_TTL_MS = 30_000;
const FEED_CACHE_MAX_ENTRIES = 8;
const feedCache = new Map();

function feedCacheKey(tab, userId) {
  return `${userId || 'guest'}:${tab}`;
}

function readFeedCache(key) {
  const entry = feedCache.get(key);
  if (!entry) return null;
  return { ...entry, stale: Date.now() >= entry.expiresAt };
}

function writeFeedCache(key, entry) {
  feedCache.set(key, { ...entry, expiresAt: Date.now() + FEED_CACHE_TTL_MS });
  for (const [entryKey, value] of feedCache) {
    if (value.expiresAt < Date.now() - FEED_CACHE_TTL_MS) feedCache.delete(entryKey);
  }
  while (feedCache.size > FEED_CACHE_MAX_ENTRIES) {
    feedCache.delete(feedCache.keys().next().value);
  }
}

function FeedSkeleton() {
  return (
    <div className="feed-skeletons" aria-live="polite" aria-busy="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className="skeleton-card">
          <div className="skeleton-avatar" />
          <div className="skeleton-body">
            <div className="skeleton-line short" />
            <div className="skeleton-line long" />
            <div className="skeleton-line medium" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Feed() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = TABS.some((tab) => tab.id === searchParams.get('tab')) ? searchParams.get('tab') : 'recent';
  const feedListRef = useRef(null);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [feedError, setFeedError] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(false);

  const sentinelRef = useRef(null);
  const inFlight = useRef(new Set());

  useEffect(() => {
    if (user && !localStorage.getItem('anonimbuz_onboarded')) setShowOnboarding(true);
  }, [user]);

  const loadFeed = useCallback(async (pageNum = 1, append = false, tab = activeTab, { silent = false } = {}) => {
    const viewerKey = user?.id || 'guest';
    const requestKey = `${viewerKey}:${tab}:${pageNum}`;
    const cacheKey = feedCacheKey(tab, viewerKey);
    if (inFlight.current.has(requestKey)) return false;
    inFlight.current.add(requestKey);

    if (append) setLoadingMore(true);
    else if (!silent) setLoading(true);
    setFeedError('');

    try {
      const config = TABS.find((entry) => entry.id === tab) || TABS[0];
      const response = await api.get(`${config.endpoint}?page=${pageNum}&limit=${PAGE_SIZE}`);
      const incoming = response.data.posts || [];
      const more = response.data.hasMore ?? incoming.length === PAGE_SIZE;

      setPosts((prev) => {
        if (!append) return incoming;
        const seen = new Set(prev.map((post) => post.id));
        return [...prev, ...incoming.filter((post) => !seen.has(post.id))];
      });
      setPage(pageNum);
      setHasMore(more);
      const previousCache = feedCache.get(cacheKey);
      const cachedPosts = append ? [...(previousCache?.posts || []), ...incoming] : incoming;
      const uniqueCachedPosts = [...new Map(cachedPosts.map((post) => [post.id, post])).values()];
      writeFeedCache(cacheKey, { posts: uniqueCachedPosts, page: pageNum, hasMore: more });
      return true;
    } catch (err) {
      setHasMore(false);
      setFeedError(err.response?.data?.error || 'Feed gagal dimuat. Periksa koneksi lalu coba lagi.');
      return false;
    } finally {
      inFlight.current.delete(requestKey);
      if (!silent) setLoading(false);
      setLoadingMore(false);
    }
  }, [activeTab, user?.id]);

  useEffect(() => {
    const cached = readFeedCache(feedCacheKey(activeTab, user?.id));
    if (cached?.posts?.length) {
      setPosts(cached.posts);
      setPage(cached.page);
      setHasMore(cached.hasMore);
      setLoading(false);
      if (cached.stale) loadFeed(1, false, activeTab, { silent: true });
    } else {
      setPosts([]);
      loadFeed(1, false, activeTab);
    }
  }, [activeTab, user?.id, loadFeed]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || loading || loadingMore || !hasMore) return undefined;

    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) loadFeed(page + 1, true, activeTab);
    }, { rootMargin: '300px 0px', threshold: 0.01 });

    observer.observe(node);
    return () => observer.disconnect();
  }, [loading, loadingMore, hasMore, page, activeTab, loadFeed]);

  useEffect(() => {
    const handler = (event) => {
      const created = event.detail;
      if (!created) return;
      setPosts((prev) => (prev.some((post) => post.id === created.id) ? prev : [created, ...prev]));
      const cachedKey = feedCacheKey(activeTab, user?.id);
      const cached = feedCache.get(cachedKey);
      if (cached) writeFeedCache(cachedKey, {
        ...cached,
        posts: [created, ...cached.posts.filter((post) => post.id !== created.id)],
        page: cached.page,
        hasMore: cached.hasMore,
      });
    };
    window.addEventListener('new-post-created', handler);
    return () => window.removeEventListener('new-post-created', handler);
  }, [activeTab, user?.id]);

  function selectTab(tab) {
    if (activeTab === tab) {
      feedCache.delete(feedCacheKey(tab, user?.id));
      loadFeed(1, false, tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    navigator.vibrate?.(12);
    feedCache.delete(feedCacheKey(activeTab, user?.id));
    await loadFeed(1, false, activeTab);
    setRefreshing(false);
  }

  useEffect(() => { if (!loading && posts.length) listEnter(feedListRef.current); }, [loading, activeTab]);

  const activeConfig = TABS.find((tab) => tab.id === activeTab) || TABS[0];
  const showFollowingHint = activeConfig.requiresAuth && !user;

  return (
    <div className="feed-page">
      {!user && <CommunityHomeHero user={user}/>}
      {!user && (
        <section className="community-discussions-heading" id="community-discussions">
          <div><p className="community-eyebrow">OBROLAN HARI INI</p><h2>Diskusi komunitas</h2><p>Tempat tanya, berbagi, dan saling bantu.</p></div>
          <span>ngobrol yuk <span aria-hidden="true">↘</span></span>
        </section>
      )}
      {user && <CreatePostBar />}

      <div className="feed-toolbar">
        <div className="feed-tabs" role="tablist" aria-label="Jenis feed">
          {TABS.map((tab) => {
            const IconComponent = tab.icon;
            const disabled = tab.requiresAuth && !user;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`feed-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => !disabled && selectTab(tab.id)}
                disabled={disabled}
                title={disabled ? 'Masuk untuk melihat feed mengikuti' : undefined}
              >
                <IconComponent size={15} /> {tab.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className={`icon-button refresh-btn ${refreshing ? 'is-spinning' : ''}`}
          onClick={refresh}
          aria-label="Muat ulang feed"
          title="Muat ulang feed"
          disabled={refreshing || loading}
        >
          <IconRefreshCw size={17} />
        </button>
      </div>

      {feedError && (
        <div className="inline-alert error" role="alert" style={{ margin: '0 12px 14px' }}>
          <span>{feedError}</span>
          <button type="button" className="btn-text" onClick={() => { setHasMore(true); loadFeed(posts.length ? page + 1 : 1, posts.length > 0, activeTab); }}>
            Coba lagi
          </button>
        </div>
      )}

      {loading ? (
        <FeedSkeleton />
      ) : showFollowingHint ? (
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true"><IconUsers size={24}/></div>
          <h3 className="empty-state-title">Masuk untuk melihat feed mengikuti</h3>
          <p className="empty-state-text">Ikuti penulis favorit Anda dan lihat tulisan mereka di satu tempat.</p>
          <Link to="/login" className="btn-filled">Masuk</Link>
        </div>
      ) : posts.length === 0 && !feedError ? (
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">{activeTab === 'following' ? <IconHeart size={24}/> : <IconFileText size={18}/>}</div>
          <h3 className="empty-state-title">
            {activeTab === 'following' ? 'Feed mengikuti masih kosong' : 'Belum ada diskusi'}
          </h3>
          <p className="empty-state-text">
            {activeTab === 'following'
              ? 'Ikuti beberapa penulis dan feed ini akan terisi dengan tulisan mereka.'
              : 'Mulai percakapan pertama di ruang ini.'}
          </p>
          {activeTab === 'following'
            ? <Link to="/explore" className="btn-filled">Jelajahi pengguna</Link>
            : (
              <button type="button" className="btn-filled" onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}>
                Mulai diskusi
              </button>
            )}
        </div>
      ) : (
        <div className="feed-list" ref={feedListRef}>
          {posts.map((post) => (
            <PostCard key={post.id} post={post} onDeleted={(id) => setPosts((prev) => prev.filter((item) => item.id !== id))} />
          ))}
        </div>
      )}

      {hasMore && !loading && (
        <div ref={sentinelRef} className="feed-sentinel" aria-hidden="true">
          {loadingMore && <span className="feed-loading-more">Memuat postingan lain…</span>}
        </div>
      )}

      {!hasMore && posts.length > 0 && (
        <p className="feed-end-note">Anda sudah mencapai akhir feed ini.</p>
      )}

      <CommunityHomeSections user={user}/>
      {showOnboarding && <OnboardingModal user={user} onClose={() => setShowOnboarding(false)} />}
    </div>
  );
}
