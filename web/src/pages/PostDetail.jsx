import React, { useEffect, useState } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import PostCard from '../components/PostCard.jsx';
import CommentsSection from '../components/CommentsSection.jsx';
import { IconAlert, IconBack, IconSearch } from '../components/Icons.jsx';

export default function PostDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation();

  const [post, setPost] = useState(null);
  const [commentCount, setCommentCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const highlightId = location.hash?.startsWith('#comment-') ? location.hash.replace('#comment-', '') : null;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    api.get(`/posts/${id}`)
      .then((response) => {
        if (cancelled) return;
        setPost(response.data.post);
        setCommentCount(response.data.post?.commentsCount || 0);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.status === 404 ? 'not_found' : (err.response?.data?.error || 'Postingan gagal dimuat.'));
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [id]);

  if (loading) {
    return (
      <div className="post-detail-loading" aria-live="polite">
        <div className="skeleton-card"><div className="skeleton-avatar" /><div className="skeleton-body"><div className="skeleton-line short" /><div className="skeleton-line long" /><div className="skeleton-line medium" /></div></div>
        <div className="skeleton-card"><div className="skeleton-avatar" /><div className="skeleton-body"><div className="skeleton-line medium" /></div></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="empty-state" role="alert">
        <div className="empty-state-icon" aria-hidden="true">{error === 'not_found' ? '<IconSearch size={24}/>' : '<IconAlert size={19}/>'}</div>
        <h3 className="empty-state-title">{error === 'not_found' ? 'Postingan tidak ditemukan' : 'Gagal memuat postingan'}</h3>
        <p className="empty-state-text">{error === 'not_found' ? 'Postingan mungkin sudah dihapus penulisnya.' : error}</p>
        <Link to="/" className="btn-filled">Kembali ke Beranda</Link>
      </div>
    );
  }

  if (!post) return null;

  return (
    <div className="post-detail-page">
      <button type="button" className="detail-back-btn" onClick={() => (window.history.length > 1 ? window.history.back() : (window.location.href = '/'))}>
        <IconBack size={18} /> Kembali
      </button>

      <PostCard post={post} variant="detail" onDeleted={() => setPost(null)} showComments />

      <CommentsSection
        postId={id}
        initialCount={commentCount}
        onCountChange={setCommentCount}
        currentUser={user}
        highlightId={highlightId}
      />
    </div>
  );
}
