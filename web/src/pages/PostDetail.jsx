import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import PostCard from '../components/PostCard.jsx';
import BadgeRole from '../components/BadgeRole.jsx';
import GifPicker from '../components/GifPicker.jsx';
import { parsePostContent } from '../utils/markdownParser.js';

function CommentAvatar({ user, size = 32 }) {
  const initial = (user?.displayName || user?.username || '?').charAt(0).toUpperCase();
  if (user?.avatarUrl) {
    return <img className="avatar-img" src={user.avatarUrl} alt="" style={{ width: size, height: size }} />;
  }
  return <div className="avatar-placeholder" style={{ width: size, height: size, fontSize: size * 0.38 }}>{initial}</div>;
}

export default function PostDetail() {
  const { id } = useParams();
  const { user } = useAuth();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [commentCount, setCommentCount] = useState(0);

  // Reply states
  const [activeReplyId, setActiveReplyId] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
  const [expandedThreads, setExpandedThreads] = useState({});

  // GIF
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [gifTarget, setGifTarget] = useState('main');

  // Moderate
  const [modCommentId, setModCommentId] = useState(null);
  const [modReason, setModReason] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [p, c] = await Promise.all([
        api.get(`/posts/${id}`),
        api.get(`/posts/${id}/comments`),
      ]);
      const postData = p.data.post;
      setPost(postData);
      const cmts = c.data.comments || [];
      setComments(cmts);
      setCommentCount(postData.commentsCount || cmts.length);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [id]);

  async function submitComment(e) {
    e.preventDefault();
    if (!content.trim() || busy) return;
    setBusy(true);
    try {
      const r = await api.post(`/posts/${id}/comments`, { content });
      setComments(prev => [...prev, r.data.comment]);
      setContent('');
      setCommentCount(prev => prev + 1);
    } catch (e) { alert('Gagal mengirim komentar'); }
    finally { setBusy(false); }
  }

  async function submitReply(parentId) {
    if (!replyContent.trim() || replyBusy) return;
    setReplyBusy(true);
    try {
      const parent = comments.find(c => c.id === parentId);
      const mention = parent ? `@${parent.author.username} ` : '';
      const finalContent = replyContent.toLowerCase().includes(mention.toLowerCase().trim()) ? replyContent : mention + replyContent;

      const r = await api.post(`/posts/${id}/comments`, { content: finalContent, parentId });
      setComments(prev => [...prev, r.data.comment]);
      setReplyContent('');
      setActiveReplyId(null);
      setCommentCount(prev => prev + 1);
    } catch (e) { alert('Gagal mengirim balasan'); }
    finally { setReplyBusy(false); }
  }

  async function deleteComment(cid) {
    if (!confirm('Hapus komentar?')) return;
    try {
      await api.delete(`/posts/${id}/comments/${cid}`);
      setComments(prev => prev.filter(c => c.id !== cid));
      setCommentCount(prev => Math.max(0, prev - 1));
    } catch (e) { alert('Gagal menghapus'); }
  }

  async function moderateComment(cid) {
    if (!modReason.trim()) { alert('Alasan wajib diisi'); return; }
    try {
      await api.delete(`/comments/${cid}/moderate`, { data: { reason: modReason } });
      setComments(prev => prev.filter(c => c.id !== cid));
      setModCommentId(null);
      setModReason('');
      setCommentCount(prev => Math.max(0, prev - 1));
    } catch (e) { alert(e.response?.data?.error || 'Gagal moderasi'); }
  }

  function handleGifSelect(gifUrl) {
    const md = `![GIF](${gifUrl})`;
    if (gifTarget === 'main') setContent(prev => prev + (prev ? '\n' : '') + md);
    else setReplyContent(prev => prev + (prev ? '\n' : '') + md);
    setShowGifPicker(false);
  }

  if (loading) return <div className="center"><div className="ptr-spinner" style={{ width: 24, height: 24 }} /></div>;
  if (!post) return <div className="empty-state"><div className="empty-state-icon">😕</div><h3>Postingan tidak ditemukan</h3></div>;

  const topLevel = comments.filter(c => !c.parentId);
  const replies = comments.filter(c => c.parentId);

  return (
    <div style={{ paddingBottom: 32 }}>
      <PostCard post={post} onDeleted={() => setPost(null)} />

      {/* Comments section */}
      <div className="comments-section-title">💬 Komentar ({commentCount})</div>

      {user && (
        <form className="comment-input-card card" onSubmit={submitComment}>
          <textarea className="comment-input-textarea" placeholder="Tulis komentar..."
            value={content} onChange={e => setContent(e.target.value)} maxLength={1000} disabled={busy} />
          <div className="comment-input-actions">
            <button type="button" className="comment-action-link" style={{ marginRight: 'auto' }}
              onClick={() => { setGifTarget('main'); setShowGifPicker(true); }}>GIF</button>
            <span className="muted" style={{ fontSize: 12 }}>{content.length}/1000</span>
            <button className="profile-btn primary" type="submit" disabled={!content.trim() || busy}>Kirim</button>
          </div>
        </form>
      )}

      {comments.length === 0 ? (
        <div className="center muted" style={{ padding: 32 }}>
          Belum ada komentar. Jadilah yang pertama!
        </div>
      ) : (
        <div>
          {topLevel.map(comment => {
            const commentReplies = replies.filter(r => String(r.parentId) === String(comment.id));
            const hasReplies = commentReplies.length > 0;
            const isExpanded = expandedThreads[comment.id] !== false;
            const isMine = user && String(comment.author.id) === String(user.id);
            const canMod = user && (user.role === 'mod' || user.role === 'dev');

            return (
              <div key={comment.id} style={{ position: 'relative' }}>
                {hasReplies && <div className="comment-thread-line" />}

                <article className="comment-item">
                  <div className="comment-meta">
                    <Link to={`/u/${comment.author.username}`} style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'inherit' }}>
                      <CommentAvatar user={comment.author} size={28} />
                      <strong className="comment-author-name">{comment.author.displayName || comment.author.username}</strong>
                      {comment.author.role && <BadgeRole role={comment.author.role} />}
                    </Link>
                    <span>·</span>
                    <span style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>
                      {new Date(comment.createdAt).toLocaleDateString('id-ID')}
                    </span>
                  </div>
                  <div className="comment-content" style={{ marginTop: 4 }}
                    dangerouslySetInnerHTML={{ __html: parsePostContent(comment.content) }} />
                  <div className="comment-actions">
                    {user && (
                      <button className="comment-action-link"
                        onClick={() => { setReplyContent(''); setActiveReplyId(activeReplyId === comment.id ? null : comment.id); }}>
                        💬 Balas
                      </button>
                    )}
                    {isMine && (
                      <button className="comment-action-link" style={{ color: 'var(--md-error)' }} onClick={() => deleteComment(comment.id)}>
                        Hapus
                      </button>
                    )}
                    {!isMine && canMod && (
                      modCommentId === comment.id ? (
                        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                          <input type="text" placeholder="Alasan..." value={modReason}
                            onChange={e => setModReason(e.target.value)}
                            style={{ fontSize: 11, padding: '4px 8px', height: 24, width: 100 }} />
                          <button className="profile-btn primary" onClick={() => moderateComment(comment.id)}
                            style={{ fontSize: 10, padding: '4px 8px', height: 24 }}>Hapus</button>
                          <button className="profile-btn" onClick={() => setModCommentId(null)}
                            style={{ fontSize: 10, padding: '4px 8px', height: 24 }}>Batal</button>
                        </div>
                      ) : (
                        <button className="comment-action-link" style={{ color: 'var(--md-error)' }}
                          onClick={() => { setModCommentId(comment.id); setModReason(''); }}>Hapus (Mod)</button>
                      )
                    )}
                  </div>
                </article>

                {hasReplies && (
                  <button className="thread-toggle-btn" onClick={() => setExpandedThreads(prev => ({ ...prev, [comment.id]: !prev[comment.id] }))}>
                    <span style={{ display: 'inline-block', transition: 'transform 0.25s', transform: isExpanded ? 'rotate(90deg)' : 'none' }}>▶</span>
                    {' '}{isExpanded ? `Sembunyikan ${commentReplies.length} balasan` : `Lihat ${commentReplies.length} balasan`}
                  </button>
                )}

                {activeReplyId === comment.id && user && (
                  <div className="comment-reply-composer-wrap">
                    <textarea className="comment-input-textarea" placeholder={`Balas @${comment.author.username}...`}
                      value={replyContent} onChange={e => setReplyContent(e.target.value)}
                      maxLength={1000} disabled={replyBusy} style={{ minHeight: 52, fontSize: 13 }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
                      <button type="button" className="comment-action-link"
                        onClick={() => { setGifTarget(comment.id); setShowGifPicker(true); }}>GIF</button>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span className="muted" style={{ fontSize: 11 }}>{replyContent.length}/1000</span>
                        <button className="profile-btn primary" style={{ fontSize: 12, padding: '4px 12px' }}
                          onClick={() => submitReply(comment.id)} disabled={!replyContent.trim() || replyBusy}>
                          Kirim
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ overflow: 'hidden', transition: 'max-height 0.35s ease, opacity 0.25s ease',
                  maxHeight: isExpanded ? '2000px' : '0', opacity: isExpanded ? 1 : 0 }}>
                  {commentReplies.map(reply => {
                    const isReplyMine = user && String(reply.author.id) === String(user.id);
                    return (
                      <article key={reply.id} className="comment-item reply">
                        <div className="comment-meta">
                          <Link to={`/u/${reply.author.username}`} style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'inherit' }}>
                            <CommentAvatar user={reply.author} size={24} />
                            <strong className="comment-author-name">{reply.author.displayName || reply.author.username}</strong>
                          </Link>
                          <span>·</span>
                          <span style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>
                            {new Date(reply.createdAt).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                        <div className="comment-content" style={{ marginTop: 4 }}
                          dangerouslySetInnerHTML={{ __html: parsePostContent(reply.content) }} />
                        <div className="comment-actions">
                          {isReplyMine && (
                            <button className="comment-action-link" style={{ color: 'var(--md-error)' }} onClick={() => deleteComment(reply.id)}>Hapus</button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showGifPicker && <GifPicker onSelect={handleGifSelect} onClose={() => setShowGifPicker(false)} />}
    </div>
  );
}
