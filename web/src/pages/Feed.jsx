import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import { CreatePostBar } from '../components/Composer.jsx';
import PostCard from '../components/PostCard.jsx';
import OnboardingModal from '../components/OnboardingModal.jsx';
import DailyPromptCard from '../components/DailyPromptCard.jsx';

function SkeletonLoader() {
  return (
    <>
      {[1, 2, 3].map(i => (
        <div key={i} className="skeleton-card">
          <div className="skeleton-avatar" />
          <div className="skeleton-body">
            <div className="skeleton-line short" />
            <div className="skeleton-line long" />
            <div className="skeleton-line medium" />
          </div>
        </div>
      ))}
    </>
  );
}

// Simple per-tab cache
const feedCache = {};

export default function Feed() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [activeTab, setActiveTab] = useState('for_you');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [feedError, setFeedError] = useState('');

  const bottomRef = useRef(null);
  const inFlightRequests = useRef(new Set());

  // Show onboarding for new users
  useEffect(() => {
    if (user && !localStorage.getItem('anonimbuz_onboarded')) {
      setShowOnboarding(true);
    }
  }, [user]);

  const loadFeed = useCallback(async (pageNum = 1, append = false, tab = activeTab) => {
    const requestKey = `${tab}:${pageNum}`;
    if (inFlightRequests.current.has(requestKey)) return false;
    inFlightRequests.current.add(requestKey);

    if (!append) setLoading(true);
    else setLoadingMore(true);
    setFeedError('');

    try {
      let endpoint = '/feed/recent';
      if (tab === 'for_you') endpoint = '/feed/for-you';
      else if (tab === 'following' && user) endpoint = '/posts/feed';

      const res = await api.get(`${endpoint}?page=${pageNum}&limit=20`);
      const fetchedPosts = res.data.posts || [];
      const fetchedHasMore = res.data.hasMore ?? (fetchedPosts.length === 20);

      if (append) {
        setPosts(prev => [...prev, ...fetchedPosts]);
      } else {
        setPosts(fetchedPosts);
      }
      setPage(pageNum);
      setHasMore(fetchedHasMore);

      // Save to cache
      feedCache[tab] = { posts: append ? [...(feedCache[tab]?.posts || []), ...fetchedPosts] : fetchedPosts, page: pageNum, hasMore: fetchedHasMore };
      return true;
    } catch (err) {
      console.error('Failed to load feed:', err);
      // Stop IntersectionObserver from retrying a failed page continuously.
      setHasMore(false);
      setFeedError(err.response?.data?.error || 'Feed gagal dimuat. Silakan coba lagi.');
      return false;
    } finally {
      inFlightRequests.current.delete(requestKey);
      setLoading(false);
      setLoadingMore(false);
    }
  }, [activeTab, user]);

  // Load feed on mount and tab change
  useEffect(() => {
    const cached = feedCache[activeTab];
    if (cached?.posts?.length) {
      setPosts(cached.posts);
      setPage(cached.page);
      setHasMore(cached.hasMore);
      setLoading(false);
    } else {
      loadFeed(1, false, activeTab);
    }
  }, [activeTab, loadFeed]);

  // Infinite scroll
  useEffect(() => {
    if (!bottomRef.current || loading || loadingMore || !hasMore) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && hasMore && !loading && !loadingMore) {
        loadFeed(page + 1, true);
      }
    }, { threshold: 0.1 });
    obs.observe(bottomRef.current);
    return () => obs.disconnect();
  }, [bottomRef.current, hasMore, loading, loadingMore, page, loadFeed]);

  // Listen for new posts
  useEffect(() => {
    const handler = (e) => {
      const newPost = e.detail;
      if (newPost && activeTab === 'for_you') {
        setPosts(prev => [newPost, ...prev]);
        if (feedCache[activeTab]) feedCache[activeTab].posts = [newPost, ...feedCache[activeTab].posts];
      }
    };
    window.addEventListener('new-post-created', handler);
    return () => window.removeEventListener('new-post-created', handler);
  }, [activeTab]);

  const handleTabClick = (tab) => {
    if (activeTab === tab) {
      // Refresh current tab
      window.scrollTo({ top: 0, behavior: 'smooth' });
      feedCache[tab] = null;
      loadFeed(1, false, tab);
    } else {
      setActiveTab(tab);
    }
  };

  const handlePostDeleted = (id) => {
    setPosts(prev => prev.filter(p => p.id !== id));
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    navigator.vibrate?.(15);
    feedCache[activeTab] = null;
    await loadFeed(1, false, activeTab);
    setTimeout(() => setRefreshing(false), 500);
  };

  return (
    <div style={{ minHeight: '100%' }}>
      {/* Pull to refresh */}
      <div className={`ptr-indicator ${refreshing ? 'active' : ''}`}>
        <div className="ptr-spinner" />
      </div>

      {/* Tabs */}
      <div className="feed-tabs">
        <button className={`feed-tab ${activeTab === 'for_you' ? 'active' : ''}`} onClick={() => handleTabClick('for_you')}>
          Untuk Kamu
        </button>
        {user && (
          <button className={`feed-tab ${activeTab === 'following' ? 'active' : ''}`} onClick={() => handleTabClick('following')}>
            Mengikuti
          </button>
        )}
      </div>

      {/* Create Post Bar */}
      {user && <CreatePostBar />}

      {feedError && (
        <div className="empty-state" style={{ padding: 20 }} role="alert">
          <p className="empty-state-text" style={{ marginBottom: 12 }}>{feedError}</p>
          <button
            className="profile-btn primary"
            onClick={() => {
              const append = posts.length > 0;
              setHasMore(true);
              loadFeed(append ? page + 1 : 1, append, activeTab);
            }}
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <SkeletonLoader />
      ) : posts.length === 0 && !feedError ? (
        <div className="empty-state">
          <div className="empty-state-icon">📝</div>
          <h3 className="empty-state-title">
            {activeTab === 'following' ? 'Ikuti Seseorang' : 'Belum Ada Postingan'}
          </h3>
          <p className="empty-state-text">
            {activeTab === 'following'
              ? 'Feed Mengikuti akan terisi saat Anda mengikuti pengguna lain. Jelajahi dan temukan komunitas Anda!'
              : 'Jadilah yang pertama membagikan tulisan. Platform ini hidup dari kata-kata Anda.'}
          </p>
          {activeTab === 'following' ? (
            <Link to="/explore" className="profile-btn primary">Jelajahi Pengguna</Link>
          ) : (
            <button className="profile-btn primary" onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}>
              Tulis Sesuatu
            </button>
          )}
        </div>
      ) : (
        <div className="feed-list">
          {posts.map(p => <PostCard key={p.id} post={p} onDeleted={handlePostDeleted} />)}
        </div>
      )}

      {/* Infinite scroll trigger */}
      {hasMore && !loading && (
        <div ref={bottomRef} style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {loadingMore && <div style={{ fontSize: 13, color: 'var(--md-on-surface-variant)' }}>Memuat...</div>}
        </div>
      )}

      {!hasMore && posts.length > 0 && (
        <div className="center" style={{ padding: 24, fontSize: 13 }}>
          — Anda telah mencapai akhir —
        </div>
      )}

      {/* Onboarding */}
      {showOnboarding && <OnboardingModal user={user} onClose={() => setShowOnboarding(false)} />}
    </div>
  );
}
