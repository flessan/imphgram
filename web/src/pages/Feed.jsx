import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import { CreatePostBar } from '../components/Composer.jsx';
import PostCard from '../components/PostCard.jsx';
import OnboardingModal from '../components/OnboardingModal.jsx';
import WeeklyPrompt from '../components/WeeklyPrompt.jsx';

/**
 * Feed — Text-First Timeline
 * 
 * Tabs follow the product spec:
 * - Following: Posts dari user yang diikuti (chronological)
 * - Latest: Semua post terbaru (chronological)
 * - Trending: Post dengan diskusi berkualitas (ranking by engagement)
 * 
 * No manipulative algorithms. No passive consumption features.
 */

function SkeletonLoader() {
  return (
    <>
      {[1, 2, 3].map((i) => (
        <div key={i} className="skeleton-card">
          <div className="skeleton-avatar"></div>
          <div className="skeleton-body">
            <div className="skeleton-line short"></div>
            <div className="skeleton-line long"></div>
            <div className="skeleton-line medium"></div>
          </div>
        </div>
      ))}
    </>
  );
}

// Feed cache per tab
const feedCache = {
  following: { posts: [], page: 1, hasMore: true, scrollY: 0 },
  latest: { posts: [], page: 1, hasMore: true, scrollY: 0 },
  trending: { posts: [], page: 1, hasMore: true, scrollY: 0 },
};

export default function Feed() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [activeTab, setActiveTab] = useState(user ? 'following' : 'latest');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    if (user && !localStorage.getItem('anonimbuz_onboarded')) {
      setShowOnboarding(true);
    }
  }, [user]);

  const bottomRef = useRef(null);
  const mountedRef = useRef(false);

  function saveCacheFromState() {
    feedCache[activeTab] = {
      posts: posts,
      page: page,
      hasMore: hasMore,
      scrollY: window.scrollY,
    };
  }

  async function loadFeed(pageNum = 1, append = false) {
    if (!append) setLoading(true);
    else setLoadingMore(true);

    try {
      let endpoint;

      switch (activeTab) {
        case 'following':
          endpoint = '/posts/feed';
          break;
        case 'trending':
          endpoint = '/feed/trending';
          break;
        case 'latest':
        default:
          endpoint = '/feed/recent';
          break;
      }

      const res = await api.get(`${endpoint}?page=${pageNum}`);
      const fetchedPosts = res.data.posts || [];
      const fetchedHasMore = fetchedPosts.length >= 20;

      if (append) {
        setPosts((prev) => [...prev, ...fetchedPosts]);
      } else {
        setPosts(fetchedPosts);
      }

      setPage(pageNum);
      setHasMore(fetchedHasMore);
      saveCacheFromState();
    } catch (err) {
      console.error('Failed to load feed:', err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  // Load from cache on mount/tab change
  useEffect(() => {
    const cached = feedCache[activeTab];

    if (cached && cached.posts.length > 0 && !mountedRef.current) {
      setPosts(cached.posts);
      setPage(cached.page);
      setHasMore(cached.hasMore);
      setLoading(false);
      requestAnimationFrame(() => window.scrollTo(0, cached.scrollY));
    } else {
      loadFeed(1, false);
    }

    mountedRef.current = true;
  }, [activeTab]);

  // Save cache on navigate
  useEffect(() => {
    const origPushState = history.pushState;
    const origReplaceState = history.replaceState;

    history.pushState = function (...args) {
      saveCacheFromState();
      return origPushState.apply(this, args);
    };
    history.replaceState = function (...args) {
      saveCacheFromState();
      return origReplaceState.apply(this, args);
    };

    return () => {
      saveCacheFromState();
      history.pushState = origPushState;
      history.replaceState = origReplaceState;
    };
  }, [activeTab, posts, page, hasMore]);

  // New post event
  useEffect(() => {
    const handleNewPost = (e) => {
      const newPost = e.detail;
      if (newPost && activeTab === 'latest') {
        setPosts((prev) => {
          const updated = [newPost, ...prev];
          feedCache[activeTab].posts = updated;
          return updated;
        });
      }
    };

    window.addEventListener('new-post-created', handleNewPost);
    return () => window.removeEventListener('new-post-created', handleNewPost);
  }, [activeTab]);

  // Infinite scroll
  useEffect(() => {
    if (!bottomRef.current || loading || loadingMore || !hasMore) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !loading && !loadingMore) {
          loadFeed(page + 1, true);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(bottomRef.current);
    return () => observer.disconnect();
  }, [bottomRef.current, hasMore, loading, loadingMore, page]);

  const handleTabClick = (tab) => {
    if (activeTab === tab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      feedCache[tab] = { posts: [], page: 1, hasMore: true, scrollY: 0 };
      loadFeed(1, false);
    } else {
      saveCacheFromState();
      mountedRef.current = false;
      setActiveTab(tab);
    }
  };

  const handlePostDeleted = (id) => {
    setPosts((prev) => {
      const filtered = prev.filter((p) => p.id !== id);
      feedCache[activeTab].posts = filtered;
      return filtered;
    });
  };

  // Tab definitions
  const tabs = [
    { id: 'following', label: 'Mengikuti', requiresAuth: true },
    { id: 'latest', label: 'Terbaru', requiresAuth: false },
    { id: 'trending', label: 'Trending', requiresAuth: false },
  ];

  const visibleTabs = tabs.filter(t => !t.requiresAuth || user);

  return (
    <div style={{ minHeight: '100%' }}>
      {/* Feed Tabs — Following, Latest, Trending */}
      <div className="feed-tabs">
        {visibleTabs.map(tab => (
          <button
            key={tab.id}
            className={`feed-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => handleTabClick(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Weekly Prompts — Only on Latest tab */}
      {user && activeTab === 'latest' && <WeeklyPrompt />}

      {/* Create Post Bar */}
      {user && <CreatePostBar />}

      {/* Feed Content */}
      {loading ? (
        <SkeletonLoader />
      ) : posts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            {activeTab === 'following' ? '👥' : activeTab === 'trending' ? '📈' : '✍️'}
          </div>
          <h3 className="empty-state-title">
            {activeTab === 'following'
              ? 'Belum Mengikuti Siapa Pun'
              : activeTab === 'trending'
                ? 'Belum Ada Trending'
                : 'Belum Ada Postingan'}
          </h3>
          <p className="empty-state-text">
            {activeTab === 'following'
              ? 'Ikuti penulis menarik untuk melihat tulisan mereka di feed Anda.'
              : activeTab === 'trending'
                ? 'Postingan dengan diskusi berkualitas akan muncul di sini.'
                : 'Jadilah yang pertama membagikan tulisan menarik!'}
          </p>
          {activeTab === 'following' ? (
            <Link to="/explore" className="btn-filled" style={{ textDecoration: 'none' }}>
              Jelajahi Penulis
            </Link>
          ) : (
            <button className="btn-filled" onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}>
              Tulis Sesuatu
            </button>
          )}
        </div>
      ) : (
        <div className="feed-list">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} onDeleted={handlePostDeleted} />
          ))}
        </div>
      )}

      {/* Infinite Scroll Trigger */}
      {hasMore && !loading && (
        <div ref={bottomRef} style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {loadingMore && <div className="ptr-spinner" style={{ width: 20, height: 20 }}></div>}
        </div>
      )}

      {/* End of feed */}
      {!hasMore && posts.length > 0 && (
        <div className="center" style={{ padding: '24px', fontSize: 13, color: 'var(--text-tertiary)' }}>
          — Akhir feed —
        </div>
      )}

      {/* Onboarding */}
      {showOnboarding && (
        <OnboardingModal user={user} onClose={() => setShowOnboarding(false)} />
      )}
    </div>
  );
}
