import React, { useState, useEffect } from 'react';
import { IconBookmark } from '../components/Icons.jsx';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import PostCard from '../components/PostCard.jsx';

function BookmarkSkeleton() {
  return (
    <>
      {[1, 2].map((i) => (
        <div key={i} className="skeleton-card">
          <div className="skeleton-avatar"></div>
          <div className="skeleton-body">
            <div className="skeleton-line short"></div>
            <div className="skeleton-line medium"></div>
            <div className="skeleton-line long"></div>
          </div>
        </div>
      ))}
    </>
  );
}

export default function Bookmarks() {
    const { user } = useAuth();
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [totalCount, setTotalCount] = useState(0);
    const [error, setError] = useState('');

    useEffect(() => {
        loadBookmarks(1);
    }, []);

    const loadBookmarks = async (pageNum) => {
        setLoading(true);
        try {
            const res = await api.get(`/bookmarks?page=${pageNum}`);
            if (pageNum === 1) {
                setPosts(res.data.posts);
            } else {
                setPosts(prev => [...prev, ...res.data.posts]);
            }
            setTotalCount(res.data.totalCount);
            setHasMore(res.data.hasMore);
            setPage(pageNum);
        } catch (err) {
            console.error('Failed to load bookmarks:', err);
            setError('Gagal memuat bookmarks. Coba refresh halaman.');
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveBookmark = async (postId) => {
        try {
            await api.delete(`/posts/${postId}/bookmark`);
            setPosts(prev => prev.filter(p => p.id !== postId));
            setTotalCount(prev => prev - 1);
        } catch (err) {
            console.error('Failed to remove bookmark:', err);
            setError('Gagal menghapus bookmark.');
            setTimeout(() => setError(''), 3000);
        }
    };

    if (!user) {
        return <div className="center">Silakan login untuk melihat bookmarks</div>;
    }

    return (
        <div className="bookmarks-page bookmarks-container">
            <header className="bookmarks-heading">
                <div>
                    <p className="page-eyebrow">KONTEN TERSIMPAN</p>
                    <h1 className="page-title"><IconBookmark size={21}/> Bookmark</h1>
                    <p className="page-subtitle">{totalCount} post yang kamu simpan untuk dibaca kembali.</p>
                </div>
                <span className="bookmarks-count">{totalCount.toLocaleString('id-ID')}</span>
            </header>

            {error && (
                <div className="inline-alert error" role="alert">{error}</div>
            )}

            {loading && posts.length === 0 ? (
                <BookmarkSkeleton />
            ) : posts.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon"><IconBookmark size={24}/></div>
                    <h3 className="empty-state-title">Belum Ada Bookmark</h3>
                    <p className="empty-state-text">
                        Postingan yang Anda bookmark akan disimpan di sini agar mudah dibaca kembali.
                    </p>
                    <Link to="/" className="profile-btn primary">
                        Jelajahi Postingan
                    </Link>
                </div>
            ) : (
                <>
                    <div className="feed-list">
                        {posts.map(post => (
                            <PostCard
                                key={post.id}
                                post={post}
                                onDeleted={(id) => setPosts(prev => prev.filter(p => p.id !== id))}
                                onUpdated={(updated) => {
                                    // Un-bookmarking from the card removes the row from this list.
                                    if (updated?.isBookmarked === false) handleRemoveBookmark(post.id);
                                }}
                            />
                        ))}
                    </div>

                    {hasMore && (
                        <button
                            type="button"
                            className="btn-outlined load-more-btn bookmarks-load-more"
                            onClick={() => loadBookmarks(page + 1)}
                            disabled={loading}
                        >
                            {loading ? 'Memuat...' : 'Muat Lebih Banyak'}
                        </button>
                    )}
                </>
            )}
        </div>
    );
}
