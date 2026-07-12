import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { parsePostContent } from '../utils/markdownParser.js';
import api from '../api';
import { useAuth } from '../auth.jsx';
import BadgeRole from './BadgeRole.jsx';
import LinkPreview, { extractFirstUrl } from './LinkPreview.jsx';
import {
  IconHeart,
  IconComment,
  IconRepost,
  IconShare,
  IconTrash,
  IconBookmark,
  IconEdit
} from './Icons.jsx';

const FALLBACK_AUTHOR = {
  id: 'unknown',
  username: 'unknown',
  displayName: 'Unknown User',
  avatarUrl: '',
  bio: '',
  role: null
};

function formatRelativeTime(dateStr) {
  if (!dateStr) return '';
  const now = new Date();
  const past = new Date(dateStr);
  const diffMs = now - past;
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return 'Baru saja';
  if (diffMins < 60) return `${diffMins}m`;
  if (diffHours < 24) return `${diffHours}j`;
  if (diffDays === 1) return 'Kemarin';
  if (diffDays < 7) return `${diffDays}h`;
  return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

function readingTime(text) {
  if (!text) return null;
  const words = text.trim().split(/\s+/).length;
  const mins = Math.ceil(words / 200);
  return words >= 50 ? mins : null;
}

/* ---- Post Avatar ---- */
function PostAvatar({ user, size = 40 }) {
  const safeUser = user || FALLBACK_AUTHOR;
  const initial = (safeUser.displayName || safeUser.username || '?').charAt(0).toUpperCase();
  if (safeUser.avatarUrl) {
    return <img className="avatar-img" src={safeUser.avatarUrl} alt="" style={{ width: size, height: size }} />;
  }
  return <div className="avatar-placeholder" style={{ width: size, height: size, fontSize: size * 0.38 }}>{initial}</div>;
}

/* ---- Post Content ---- */
function PostContent({ content }) {
  if (!content) return null;
  const html = parsePostContent(content);
  return (
    <div className="post-content" dangerouslySetInnerHTML={{ __html: html }}
      style={{ wordBreak: 'break-word', lineHeight: 1.6, fontSize: '15px' }} />
  );
}

/* ---- Embed Detection ---- */
function getEmbedDetails(url) {
  if (!url) return null;
  const cleanedUrl = url.trim();
  if (!/^https?:\/\//i.test(cleanedUrl)) return null;

  // YouTube
  const ytRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^\"&?\/\s]{11})/i;
  const ytMatch = cleanedUrl.match(ytRegex);
  if (ytMatch) return { type: 'youtube', embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}` };

  // Spotify
  const spMatch = cleanedUrl.match(/open\.spotify\.com\/(track|playlist|album|artist)\/([a-zA-Z0-9]+)/i);
  if (spMatch) return { type: 'spotify', embedUrl: `https://open.spotify.com/embed/${spMatch[1]}/${spMatch[2]}` };

  // Direct media URLs
  if (/\.(jpeg|jpg|gif|png|webp|svg)(\?.*)?$/i.test(cleanedUrl)) return { type: 'image', url: cleanedUrl };
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(cleanedUrl)) return { type: 'video', url: cleanedUrl };
  if (/\.(mp3|wav|ogg)(\?.*)?$/i.test(cleanedUrl)) return { type: 'audio', url: cleanedUrl };

  return { type: 'link', url: cleanedUrl };
}

/* ---- Embed Preview ---- */
function EmbedPreview({ url, content }) {
  let targetUrl = url;
  if (!targetUrl && content) {
    const match = content.match(/(https?:\/\/[^\s]+)/i);
    if (match) targetUrl = match[0];
  }
  if (!targetUrl) return null;

  try {
    const embed = getEmbedDetails(targetUrl);
    if (!embed) return null;

    switch (embed.type) {
      case 'youtube':
        return (
          <div className="embed-container youtube-embed" onClick={e => e.stopPropagation()}>
            <iframe src={embed.embedUrl} title="YouTube" frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen />
          </div>
        );
      case 'spotify':
        return (
          <div className="embed-container spotify-embed" onClick={e => e.stopPropagation()}>
            <iframe src={embed.embedUrl} width="100%" height="200" frameBorder="0"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
          </div>
        );
      case 'image':
        return (
          <div className="embed-container image-embed" onClick={e => e.stopPropagation()}>
            <img src={embed.url} alt="" loading="lazy" />
          </div>
        );
      case 'video':
        return (
          <div className="embed-container video-embed" onClick={e => e.stopPropagation()}>
            <video src={embed.url} controls preload="metadata" />
          </div>
        );
      case 'audio':
        return (
          <div className="embed-container audio-embed" onClick={e => e.stopPropagation()}>
            <audio src={embed.url} controls />
          </div>
        );
      case 'link':
        const domain = new URL(targetUrl).hostname;
        return (
          <a href={targetUrl} target="_blank" rel="noopener noreferrer" className="embed-link-card" onClick={e => e.stopPropagation()}>
            <span className="embed-link-icon">🔗</span>
            <div className="embed-link-info">
              <span className="embed-link-title">{targetUrl}</span>
              <span className="embed-link-domain">{domain}</span>
            </div>
          </a>
        );
      default:
        return null;
    }
  } catch {
    return null;
  }
}

/* ---- Poll Component ---- */
function PostPoll({ poll, handleVote, user }) {
  if (!poll) return null;

  const totalVotes = poll.totalVotes || 0;
  const isExpired = poll.isExpired || new Date(poll.expiresAt) < new Date();
  const showResults = poll.hasVoted || isExpired;

  let footerText = `${totalVotes} suara`;
  if (isExpired) footerText += ' · Berakhir';
  else {
    const daysLeft = Math.max(1, Math.ceil((new Date(poll.expiresAt) - new Date()) / (1000 * 60 * 60 * 24)));
    footerText += ` · ${daysLeft} hari`;
  }

  return (
    <div className="post-poll-container" onClick={e => e.stopPropagation()}>
      {showResults ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {poll.options.map(opt => {
            const votes = opt.votesCount || 0;
            const percentage = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
            return (
              <div key={opt.id} className="poll-result-row">
                <div className="poll-result-bar" style={{ width: `${percentage}%` }} />
                <div className="poll-result-info">
                  <span>{opt.text} {opt.id === poll.userVoteOptionId && <span style={{ color: 'var(--md-primary)', fontWeight: 600 }}>✓</span>}</span>
                  <span>{percentage}%</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div>
          {poll.options.map(opt => (
            <button key={opt.id} className="poll-option-btn" onClick={() => handleVote(opt.id)} disabled={!user}>
              {opt.text}
            </button>
          ))}
        </div>
      )}
      <div className="poll-footer">{footerText}</div>
    </div>
  );
}

/* ============================================
   MAIN POSTCARD COMPONENT
   ============================================ */
export default function PostCard({ post, onDeleted }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  // --- Safe derived values ---
  const safeAuthor = post?.author || FALLBACK_AUTHOR;

  // --- State ---
  const [likes, setLikes] = useState(post?.likes || []);
  const [commentsCount, setCommentsCount] = useState(post?.commentsCount || 0);
  const [poll, setPoll] = useState(post?.poll || null);
  const [reactions, setReactions] = useState(post?.reactions || []);
  const [userReaction, setUserReaction] = useState(post?.userReaction || null);
  const [isBookmarked, setIsBookmarked] = useState(post?.isBookmarked || false);
  const [isPinned, setIsPinned] = useState(post?.isPinned || false);
  const [busy, setBusy] = useState(false);

  // Dropdowns
  const [showRepostDropdown, setShowRepostDropdown] = useState(false);
  const [showShareDropdown, setShowShareDropdown] = useState(false);
  const [showReactionPopover, setShowReactionPopover] = useState(false);
  const repostRef = useRef(null);
  const shareRef = useRef(null);
  const reactionRef = useRef(null);

  // Quote
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [quoteContent, setQuoteContent] = useState('');
  const [quoteBusy, setQuoteBusy] = useState(false);

  // Edit
  const [showEditModal, setShowEditModal] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [editBusy, setEditBusy] = useState(false);

  // Moderate
  const [showModerateConfirm, setShowModerateConfirm] = useState(false);
  const [moderateReason, setModerateReason] = useState('');

  // --- Derived ---
  const liked = user && likes.some(id => String(id) === String(user.id));
  const mine = user && safeAuthor.id !== 'unknown' && String(safeAuthor.id) === String(user.id);
  const canModerate = user && (user.role === 'mod' || user.role === 'dev');

  // --- Update state when post changes ---
  useEffect(() => {
    setLikes(post?.likes || []);
    setCommentsCount(post?.commentsCount || 0);
    setPoll(post?.poll || null);
    setReactions(post?.reactions || []);
    setUserReaction(post?.userReaction || null);
    setIsBookmarked(post?.isBookmarked || false);
    setIsPinned(post?.isPinned || false);
  }, [post?.id]);

  // --- Click outside ---
  useEffect(() => {
    const handler = (e) => {
      if (repostRef.current && !repostRef.current.contains(e.target)) setShowRepostDropdown(false);
      if (shareRef.current && !shareRef.current.contains(e.target)) setShowShareDropdown(false);
      if (reactionRef.current && !reactionRef.current.contains(e.target)) setShowReactionPopover(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // --- Early returns ---
  if (!post || post.status === 'removed') return null;

  if (post.status === 'REMOVED_BY_MOD' || post.status === 'removed_by_mod') {
    return (
      <article className="card" style={{ opacity: 0.5, fontStyle: 'italic' }}>
        <div style={{ display: 'flex', gap: 8, color: 'var(--md-on-surface-variant)' }}>
          🚫 Postingan ini telah dihapus oleh moderator.
          {post.removedReason && <span>Alasan: {post.removedReason}</span>}
        </div>
      </article>
    );
  }

  // --- Actions ---
  async function toggleLike() {
    if (!user || busy) return;
    navigator.vibrate?.(10);
    setBusy(true);
    try {
      if (liked) {
        await api.delete(`/posts/${post.id}/like`);
        setLikes(prev => prev.filter(id => String(id) !== String(user.id)));
      } else {
        await api.post(`/posts/${post.id}/like`);
        setLikes(prev => [...prev, user.id]);
        navigator.vibrate?.([10, 30, 10]);
      }
    } catch (e) { console.error(e); }
    finally { setBusy(false); }
  }

  async function toggleReaction(emoji) {
    if (!user || busy) return;
    setBusy(true);
    setShowReactionPopover(false);
    try {
      if (userReaction === emoji) {
        const res = await api.delete(`/posts/${post.id}/react`);
        if (res.data.post) {
          setReactions(res.data.post.reactions || []);
          setUserReaction(null);
        }
      } else {
        const res = await api.post(`/posts/${post.id}/react`, { emoji });
        if (res.data.post) {
          setReactions(res.data.post.reactions || []);
          setUserReaction(emoji);
        }
      }
    } catch (e) { console.error(e); }
    finally { setBusy(false); }
  }

  async function toggleBookmark() {
    if (!user || busy) return;
    navigator.vibrate?.(15);
    setBusy(true);
    try {
      if (isBookmarked) {
        await api.delete(`/posts/${post.id}/bookmark`);
        setIsBookmarked(false);
      } else {
        await api.post(`/posts/${post.id}/bookmark`);
        setIsBookmarked(true);
      }
    } catch (err) { console.error('Bookmark failed:', err); }
    finally { setBusy(false); }
  }

  async function handleVote(optionId) {
    if (!user || busy) return;
    setBusy(true);
    try {
      const res = await api.post(`/posts/${post.id}/poll/vote`, { optionId });
      if (res.data.post?.poll) setPoll(res.data.post.poll);
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal memilih');
    }
    finally { setBusy(false); }
  }

  async function handleRepost() {
    if (!user || busy) return;
    setBusy(true);
    setShowRepostDropdown(false);
    try {
      const res = await api.post(`/posts/${post.id}/repost`);
      if (res.data.ok) {
        window.dispatchEvent(new CustomEvent('new-post-created', { detail: res.data.post }));
      }
    } catch (e) { console.error(e); }
    finally { setBusy(false); }
  }

  async function handleQuoteSubmit(e) {
    e?.preventDefault();
    if (!quoteContent.trim() || quoteBusy) return;
    setQuoteBusy(true);
    try {
      const res = await api.post(`/posts/${post.id}/quote`, { content: quoteContent });
      setQuoteContent('');
      setShowQuoteModal(false);
      window.dispatchEvent(new CustomEvent('new-post-created', { detail: res.data.post }));
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal mengutip');
    }
    finally { setQuoteBusy(false); }
  }

  async function handleDelete() {
    if (!confirm('Hapus postingan ini?')) return;
    try {
      await api.delete(`/posts/${post.id}`);
      onDeleted?.(post.id);
    } catch (err) { alert('Gagal menghapus'); }
  }

  async function handleModerate() {
    if (!moderateReason.trim()) { alert('Alasan wajib diisi'); return; }
    try {
      await api.delete(`/posts/${post.id}/moderate`, { data: { reason: moderateReason } });
      onDeleted?.(post.id);
    } catch (err) { alert(err.response?.data?.error || 'Gagal moderasi'); }
  }

  async function togglePin() {
    if (!user || busy || !mine) return;
    setBusy(true);
    try {
      const res = await api.post(`/posts/${post.id}/pin`);
      setIsPinned(res.data.isPinned);
    } catch (err) { console.error('Pin failed:', err); }
    finally { setBusy(false); }
  }

  async function saveEdit() {
    if (!editContent.trim() || editBusy) return;
    setEditBusy(true);
    try {
      const res = await api.patch(`/posts/${post.id}`, { content: editContent });
      if (res.data.post) {
        post.content = res.data.post.content;
        post.isEdited = true;
        post.updatedAt = res.data.post.updatedAt;
      }
      setShowEditModal(false);
      // Force re-render
      setReactions(prev => [...prev]);
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal edit');
    }
    finally { setEditBusy(false); }
  }

  function handleCopyLink() {
    const url = `${window.location.origin}/p/${post.id}`;
    navigator.clipboard.writeText(url).then(() => {
      setShowShareDropdown(false);
    }).catch(() => {});
  }

  async function handleNativeShare() {
    const url = `${window.location.origin}/p/${post.id}`;
    const text = post.content?.substring(0, 100) || 'Lihat postingan';
    if (navigator.share) {
      try { await navigator.share({ title: 'Anonimbuz', text, url }); }
      catch (e) { if (e.name !== 'AbortError') handleCopyLink(); }
    } else { handleCopyLink(); }
  }

  // --- Render ---
  return (
    <>
      {isPinned && (
        <div className="post-pinned-header">
          📌 Disematkan
        </div>
      )}

      <article className="card" onClick={() => navigate(`/p/${post.id}`)} style={{ cursor: 'pointer', borderRadius: 0, borderLeft: 0, borderRight: 0 }}>
        <div className="post-main">
          <div className="post-avatar-wrap" onClick={e => e.stopPropagation()}>
            <Link to={`/u/${safeAuthor.username}`}>
              <PostAvatar user={safeAuthor} size={40} />
            </Link>
          </div>

          <div className="post-body">
            {/* Header */}
            <div className="post-header" onClick={e => e.stopPropagation()}>
              <Link to={`/u/${safeAuthor.username}`} className="post-author-name">
                {safeAuthor.displayName || safeAuthor.username}
              </Link>
              {safeAuthor.role && <BadgeRole role={safeAuthor.role} />}
              {post.role && !safeAuthor.role && <BadgeRole role={post.role} />}
              <span className="post-author-handle">@{safeAuthor.username}</span>
              <span>·</span>
              <Link to={`/p/${post.id}`} className="post-time">
                {formatRelativeTime(post.createdAt)}
              </Link>
              {post.isEdited && <span style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>(diedit)</span>}
              {(() => {
                const rt = readingTime(post.content);
                return rt ? <span className="reading-time-badge">📖 {rt}m</span> : null;
              })()}
            </div>

            {/* Content */}
            <PostContent content={post.content} />

            {/* Embeds */}
            <EmbedPreview url={post.embedUrl} content={post.content} />
            {!post.embedUrl && (
              <div onClick={e => e.stopPropagation()}>
                <LinkPreview url={extractFirstUrl(post.content)} />
              </div>
            )}

            {/* Poll */}
            <PostPoll poll={poll} handleVote={handleVote} user={user} />

            {/* Quote */}
            {post.quotedPost && post.content && (
              <div className="quote-post-box" onClick={e => {
                e.stopPropagation();
                if (post.quotedPost.id) navigate(`/p/${post.quotedPost.id}`);
              }}>
                {['removed_by_mod', 'DELETED', 'removed'].includes(post.quotedPost.status) ? (
                  <div style={{ opacity: 0.6, fontStyle: 'italic' }}>🚫 Post yang dikutip telah dihapus.</div>
                ) : (
                  <>
                    <div className="quote-header">
                      <img src={post.quotedPost.author?.avatarUrl || ''} alt="" className="quote-avatar"
                        onError={e => { e.target.style.display = 'none'; }} />
                      <span className="quote-name">{post.quotedPost.author?.displayName || post.quotedPost.author?.username || 'User'}</span>
                      <span style={{ color: 'var(--md-on-surface-variant)' }}>@{post.quotedPost.author?.username || 'anonim'}</span>
                    </div>
                    <div className="quote-content">{post.quotedPost.content}</div>
                  </>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="post-actions" onClick={e => e.stopPropagation()}>
              {/* Reaction */}
              <div className="dropdown-wrap" ref={reactionRef}>
                <button className={`post-action-btn ${liked || userReaction ? 'like-btn active' : 'like-btn'}`}
                  onClick={toggleLike}
                  onMouseEnter={() => setShowReactionPopover(true)}
                  onMouseLeave={() => setTimeout(() => setShowReactionPopover(false), 300)}
                  disabled={!user || busy}>
                  {userReaction ? <span style={{ fontSize: 16 }}>{userReaction}</span> : <IconHeart filled={liked} size={18} />}
                  <span>{likes.length + reactions.reduce((acc, r) => acc + (r.count || 0), 0)}</span>
                </button>
                {showReactionPopover && (
                  <div className="reaction-popover" onMouseEnter={() => setShowReactionPopover(true)}
                    onMouseLeave={() => setShowReactionPopover(false)}>
                    {['👍', '❤️', '😂', '😮', '😢', '🔥'].map(emoji => (
                      <button key={emoji} className="reaction-emoji-btn"
                        onClick={() => toggleReaction(emoji)}>
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Comment */}
              <Link to={`/p/${post.id}`} className="post-action-btn comment-btn">
                <IconComment size={18} />
                <span>{commentsCount}</span>
              </Link>

              {/* Repost */}
              <div className="dropdown-wrap" ref={repostRef}>
                <button className="post-action-btn repost-btn" onClick={() => setShowRepostDropdown(!showRepostDropdown)} disabled={!user}>
                  <IconRepost size={18} />
                </button>
                {showRepostDropdown && (
                  <div className="dropdown-menu">
                    <button className="dropdown-item" onClick={handleRepost}>
                      <IconRepost size={16} /> Repost
                    </button>
                    <button className="dropdown-item" onClick={() => { setShowQuoteModal(true); setShowRepostDropdown(false); }}>
                      💬 Kutip
                    </button>
                  </div>
                )}
              </div>

              {/* Bookmark */}
              <button className={`post-action-btn ${isBookmarked ? 'active' : ''}`}
                onClick={toggleBookmark} disabled={!user}
                style={isBookmarked ? { color: 'var(--md-primary)' } : {}}>
                <IconBookmark filled={isBookmarked} size={18} />
              </button>

              {/* Share */}
              <div className="dropdown-wrap" ref={shareRef}>
                <button className="post-action-btn share-btn" onClick={() => setShowShareDropdown(!showShareDropdown)}>
                  <IconShare size={18} />
                </button>
                {showShareDropdown && (
                  <div className="dropdown-menu">
                    <button className="dropdown-item" onClick={handleCopyLink}>📋 Salin Tautan</button>
                    <button className="dropdown-item" onClick={handleNativeShare}>📤 Bagikan</button>
                  </div>
                )}
              </div>

              {/* Edit (only mine) */}
              {mine && (
                <button className="post-action-btn" onClick={() => { setEditContent(post.content); setShowEditModal(true); }} title="Edit">
                  <IconEdit size={18} />
                </button>
              )}

              {/* Pin (only mine) */}
              {mine && (
                <button className={`post-action-btn ${isPinned ? 'active' : ''}`} onClick={togglePin} disabled={busy}
                  style={isPinned ? { color: 'var(--md-primary)' } : {}} title={isPinned ? 'Lepas sematkan' : 'Sematkan'}>
                  📌
                </button>
              )}

              {/* Delete (mine) */}
              {mine && (
                <button className="post-action-btn" style={{ color: 'var(--md-error)' }} onClick={handleDelete} title="Hapus">
                  <IconTrash size={18} />
                </button>
              )}

              {/* Moderate (mod/dev) */}
              {!mine && canModerate && (
                showModerateConfirm ? (
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center', padding: 4, borderRadius: 8 }}>
                    <input type="text" placeholder="Alasan..." value={moderateReason}
                      onChange={e => setModerateReason(e.target.value)}
                      style={{ fontSize: 11, padding: '4px 8px', height: 28, width: 100 }} />
                    <button className="profile-btn primary" onClick={handleModerate} style={{ fontSize: 11, padding: '4px 10px', height: 28 }}>
                      Hapus
                    </button>
                    <button className="profile-btn" onClick={() => setShowModerateConfirm(false)} style={{ fontSize: 11, padding: '4px 10px', height: 28 }}>
                      Batal
                    </button>
                  </div>
                ) : (
                  <button className="post-action-btn" style={{ color: 'var(--md-error)' }}
                    onClick={() => setShowModerateConfirm(true)} title="Moderasi">
                    <IconTrash size={18} />
                  </button>
                )
              )}
            </div>

            {/* Active Reaction Pills */}
            {reactions.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--md-outline-variant)' }}
                onClick={e => e.stopPropagation()}>
                {reactions.map((r, i) => (
                  <button key={i} className={`reaction-pill ${userReaction === r.emoji ? 'active' : ''}`}
                    onClick={() => toggleReaction(r.emoji)} disabled={!user}>
                    {r.emoji} <span style={{ fontWeight: 600 }}>{r.count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>

      {/* Quote Modal */}
      {showQuoteModal && (
        <div className="fullscreen-modal" onClick={e => e.stopPropagation()}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <button className="modal-close-btn" onClick={() => setShowQuoteModal(false)} disabled={quoteBusy}>Batal</button>
              <span className="modal-header-title">Kutip Postingan</span>
              <button className="modal-submit-btn" onClick={handleQuoteSubmit} disabled={!quoteContent.trim() || quoteBusy}>
                {quoteBusy ? '...' : 'Kirim'}
              </button>
            </div>
            <div className="modal-body">
              <div className="modal-composer-row">
                <PostAvatar user={user} size={40} />
                <textarea className="modal-textarea" placeholder="Tambahkan komentar..."
                  value={quoteContent} onChange={e => setQuoteContent(e.target.value)}
                  maxLength={500} disabled={quoteBusy} autoFocus />
              </div>
              <div className="quote-post-box" style={{ background: 'var(--md-surface-container-low)' }}>
                <div className="quote-header">
                  <span className="quote-name">{safeAuthor.displayName || safeAuthor.username}</span>
                  <span style={{ color: 'var(--md-on-surface-variant)' }}>@{safeAuthor.username}</span>
                </div>
                <div className="quote-content">{post.content}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fullscreen-modal" onClick={e => e.stopPropagation()}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <button className="modal-close-btn" onClick={() => setShowEditModal(false)} disabled={editBusy}>Batal</button>
              <span className="modal-header-title">Edit Post</span>
              <button className="modal-submit-btn" onClick={saveEdit} disabled={!editContent.trim() || editBusy}>
                {editBusy ? '...' : 'Simpan'}
              </button>
            </div>
            <div className="modal-body">
              <div className="modal-composer-row">
                <PostAvatar user={user} size={40} />
                <textarea className="modal-textarea"
                  value={editContent} onChange={e => setEditContent(e.target.value)}
                  maxLength={2000} disabled={editBusy} autoFocus />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
