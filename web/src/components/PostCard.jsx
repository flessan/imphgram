import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import BadgeRole from './BadgeRole.jsx';
import LinkPreview, { extractFirstUrl } from './LinkPreview.jsx';
import MediaGrid from './MediaGrid.jsx';
import PollCard from './PollCard.jsx';
import ReactionDetails from './ReactionDetails.jsx';
import { parsePostContent } from '../utils/markdownParser.js';
import { reactionLabel } from './Reactions.jsx';
import { relativeTime, readingMinutes, compactNumber } from '../utils/format.js';
import { stripImages } from '../utils/media.js';
import * as Icons from 'lucide-react';
import {
  IconComment, IconRepost, IconShare, IconTrash, IconBookmark, IconEdit,
  IconPin, IconExternalLink, IconLink, IconMore, IconEye, IconShield,
} from './Icons.jsx';
import { ReactionPicker, CORE_REACTIONS, EXTRA_REACTIONS } from './Reactions.jsx';

const FALLBACK_AUTHOR = { id: 'unknown', username: 'unknown', displayName: 'Unknown User', avatarUrl: '', bio: '', role: null };
const CORE_REACTION_IDS = ['like', 'love', 'care', 'haha', 'wow', 'sad', 'angry'];

function Avatar({ user, size = 40, className = '' }) {
  const safeUser = user || FALLBACK_AUTHOR;
  const initial = (safeUser.displayName || safeUser.username || '?').charAt(0).toUpperCase();
  const [failed, setFailed] = useState(false);

  useEffect(() => { setFailed(false); }, [safeUser.avatarUrl]);

  if (safeUser.avatarUrl && !failed) {
    return (
      <img
        className={`avatar-img ${className}`}
        src={safeUser.avatarUrl}
        alt=""
        loading="lazy"
        decoding="async"
        style={{ width: size, height: size }}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div className={`avatar-placeholder ${className}`} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {initial}
    </div>
  );
}

function PostContent({ content }) {
  if (!content) return null;
  const html = parsePostContent(stripImages(content) || content);
  return (
    <div
      className="post-content"
      dangerouslySetInnerHTML={{ __html: html }}
      style={{ wordBreak: 'break-word', lineHeight: 1.62, fontSize: 15 }}
    />
  );
}

function getEmbedDetails(url) {
  if (!url) return null;
  const cleanedUrl = url.trim();
  if (!/^https?:\/\//i.test(cleanedUrl)) return null;
  const ytRegex = /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/i;
  const ytMatch = cleanedUrl.match(ytRegex);
  if (ytMatch) return { type: 'youtube', embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}` };
  const spMatch = cleanedUrl.match(/open\.spotify\.com\/(track|playlist|album|artist)\/([a-zA-Z0-9]+)/i);
  if (spMatch) return { type: 'spotify', embedUrl: `https://open.spotify.com/embed/${spMatch[1]}/${spMatch[2]}` };
  if (/\.(jpeg|jpg|gif|png|webp|avif)(\?.*)?$/i.test(cleanedUrl)) return { type: 'image', url: cleanedUrl };
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(cleanedUrl)) return { type: 'video', url: cleanedUrl };
  if (/\.(mp3|wav|ogg)(\?.*)?$/i.test(cleanedUrl)) return { type: 'audio', url: cleanedUrl };
  return { type: 'link', url: cleanedUrl };
}

function EmbedPreview({ url }) {
  const embed = getEmbedDetails(url);
  if (!embed) return null;
  try {
    switch (embed.type) {
      case 'youtube':
        return (
          <div className="embed-container youtube-embed" onClick={(event) => event.stopPropagation()}>
            <iframe src={embed.embedUrl} title="YouTube" frameBorder="0" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
          </div>
        );
      case 'spotify':
        return (
          <div className="embed-container spotify-embed" onClick={(event) => event.stopPropagation()}>
            <iframe src={embed.embedUrl} width="100%" height="152" frameBorder="0" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
          </div>
        );
      case 'image':
        return (
          <div className="embed-container image-embed" onClick={(event) => event.stopPropagation()}>
            <img src={embed.url} alt="" loading="lazy" />
          </div>
        );
      case 'video':
        return (
          <div className="embed-container video-embed" onClick={(event) => event.stopPropagation()}>
            <video src={embed.url} controls preload="metadata" />
          </div>
        );
      case 'audio':
        return (
          <div className="embed-container audio-embed" onClick={(event) => event.stopPropagation()}>
            <audio src={embed.url} controls />
          </div>
        );
      case 'link': {
        const domain = new URL(embed.url).hostname;
        return (
          <a href={embed.url} target="_blank" rel="noopener noreferrer" className="embed-link-card" onClick={(event) => event.stopPropagation()}>
            <IconLink size={18} />
            <div className="embed-link-info">
              <span className="embed-link-title">{embed.url}</span>
              <span className="embed-link-domain">{domain}</span>
            </div>
          </a>
        );
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

export default function PostCard({
  post,
  onDeleted,
  onUpdated,
  variant = 'feed',
  showComments = false,
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const safeAuthor = post?.author || FALLBACK_AUTHOR;

  const [reactions, setReactions] = useState(post?.reactions || []);
  const [userReaction, setUserReaction] = useState(post?.userReaction || null);
  const [reactionCount, setReactionCount] = useState(post?.reactionCount ?? post?.likes?.length ?? 0);
  const [commentsCount, setCommentsCount] = useState(post?.commentsCount || 0);
  const [poll, setPoll] = useState(post?.poll || null);
  const [isBookmarked, setIsBookmarked] = useState(post?.isBookmarked || false);
  const [isPinned, setIsPinned] = useState(post?.isPinned || false);
  const [busy, setBusy] = useState(false);
  const [sensitiveRevealed, setSensitiveRevealed] = useState(!post?.isSensitive);

  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showReactors, setShowReactors] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [quoteContent, setQuoteContent] = useState('');
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [toast, setToast] = useState('');

  const longPressRef = useRef(null);
  const menuRef = useRef(null);
  const hoverTimeout = useRef(null);

  const mine = user && safeAuthor.id !== 'unknown' && String(safeAuthor.id) === String(user.id);
  const canModerate = user && (user.role === 'mod' || user.role === 'dev');
  const interactDisabled = !user || busy;

  useEffect(() => {
    setReactions(post?.reactions || []);
    setUserReaction(post?.userReaction || null);
    setReactionCount(post?.reactionCount ?? post?.likes?.length ?? 0);
    setCommentsCount(post?.commentsCount || 0);
    setPoll(post?.poll || null);
    setIsBookmarked(post?.isBookmarked || false);
    setIsPinned(post?.isPinned || false);
    setSensitiveRevealed(!post?.isSensitive);
  }, [post?.id, post?.reactions, post?.userReaction, post?.reactionCount]);

  useEffect(() => {
    if (!showMenu) return undefined;
    const handler = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setShowMenu(false);
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, [showMenu]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const applyReactionPayload = useCallback((payload) => {
    if (!payload) return;
    setReactions(payload.reactions || []);
    setUserReaction(payload.userReaction || null);
    setReactionCount(payload.reactionCount ?? 0);
    onUpdated?.(payload);
  }, [onUpdated]);

  async function react(emoji) {
    if (interactDisabled) return;
    if (!user) { navigate('/login'); return; }
    setBusy(true);
    setShowReactionPicker(false);
    navigator.vibrate?.(8);

    // Optimistic update keeps the interaction instant; the server response is
    // authoritative and replaces the local state afterwards.
    const previous = { reactions, userReaction, reactionCount };
    const optimistic = reactions.map((reaction) => ({ ...reaction }));
    const existing = optimistic.find((reaction) => reaction.emoji === emoji);
    const mineBefore = userReaction;

    if (mineBefore === emoji) {
      if (existing) existing.count = Math.max(0, existing.count - 1);
      setUserReaction(null);
      setReactionCount((count) => Math.max(0, count - 1));
    } else {
      if (existing) existing.count += 1;
      else optimistic.push({ emoji, count: 1, label: reactionLabel(emoji), reactors: [], reacted: true });
      if (mineBefore) {
        const old = optimistic.find((reaction) => reaction.emoji === mineBefore);
        if (old) old.count = Math.max(0, old.count - 1);
      } else {
        setReactionCount((count) => count + 1);
      }
      setUserReaction(emoji);
    }
    setReactions(optimistic.filter((reaction) => reaction.count > 0));

    try {
      const response = await api.post(`/posts/${post.id}/react`, { emoji });
      if (response.data?.post) applyReactionPayload(response.data.post);
    } catch (error) {
      setReactions(previous.reactions);
      setUserReaction(previous.userReaction);
      setReactionCount(previous.reactionCount);
      setToast(error.response?.data?.error || 'Gagal memberi reaksi');
    } finally {
      setBusy(false);
    }
  }

  async function removeReaction() {
    if (interactDisabled || !userReaction) return;
    setBusy(true);
    try {
      const response = await api.delete(`/posts/${post.id}/react`);
      if (response.data?.post) applyReactionPayload(response.data.post);
    } catch {
      setToast('Gagal menghapus reaksi');
    } finally {
      setBusy(false);
    }
  }

  async function toggleBookmark() {
    if (!user || busy) return;
    setBusy(true);
    navigator.vibrate?.(12);
    const next = !isBookmarked;
    setIsBookmarked(next);
    try {
      if (next) await api.post(`/posts/${post.id}/bookmark`);
      else await api.delete(`/posts/${post.id}/bookmark`);
      setToast(next ? 'Disimpan ke bookmark' : 'Bookmark dihapus');
    } catch {
      setIsBookmarked(!next);
      setToast('Gagal memperbarui bookmark');
    } finally {
      setBusy(false);
    }
  }

  async function handleVote(optionId) {
    if (!user || busy) return;
    setBusy(true);
    try {
      const response = await api.post(`/posts/${post.id}/poll/vote`, { optionId });
      if (response.data?.poll) setPoll(response.data.poll);
      else if (response.data?.post?.poll) setPoll(response.data.post.poll);
    } catch (error) {
      setToast(error.response?.data?.error || 'Gagal memilih');
    } finally {
      setBusy(false);
    }
  }

  async function handleRepost() {
    if (!user || busy) return;
    setBusy(true);
    setShowMenu(false);
    try {
      const response = await api.post(`/posts/${post.id}/repost`);
      setToast(response.data.reposted ? 'Berhasil dibagikan ulang' : 'Repost dibatalkan');
      window.dispatchEvent(new CustomEvent('new-post-created', { detail: response.data.post }));
    } catch {
      setToast('Gagal membagikan ulang');
    } finally {
      setBusy(false);
    }
  }

  async function handleQuoteSubmit() {
    if (!quoteContent.trim() || quoteBusy) return;
    setQuoteBusy(true);
    try {
      const response = await api.post(`/posts/${post.id}/quote`, { content: quoteContent });
      setQuoteContent('');
      setShowQuoteModal(false);
      setToast('Kutipan dipublikasikan');
      window.dispatchEvent(new CustomEvent('new-post-created', { detail: response.data.post }));
    } catch (error) {
      setToast(error.response?.data?.error || 'Gagal mengutip');
    } finally {
      setQuoteBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm('Hapus postingan ini? Tindakan ini tidak dapat dibatalkan.')) return;
    try {
      await api.delete(`/posts/${post.id}`);
      onDeleted?.(post.id);
    } catch {
      setToast('Gagal menghapus postingan');
    }
  }

  async function handleModerate() {
    const reason = window.prompt('Alasan penghapusan (terlihat di log moderasi):');
    if (!reason?.trim()) return;
    try {
      await api.delete(`/posts/${post.id}/moderate`, { data: { reason: reason.trim() } });
      onDeleted?.(post.id);
    } catch (error) {
      setToast(error.response?.data?.error || 'Gagal moderasi');
    }
  }

  async function togglePin() {
    if (!user || busy || !mine) return;
    setBusy(true);
    try {
      const response = await api.post(`/posts/${post.id}/pin`);
      setIsPinned(response.data.isPinned);
      setToast(response.data.isPinned ? 'Disematkan di profil' : 'Sematan dilepas');
    } catch {
      setToast('Gagal menyematkan');
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    if (!editContent.trim() || editBusy) return;
    setEditBusy(true);
    try {
      const response = await api.patch(`/posts/${post.id}`, { content: editContent });
      if (response.data?.post) {
        post.content = response.data.post.content;
        post.isEdited = true;
        onUpdated?.(response.data.post);
      }
      setShowEditModal(false);
      setToast('Perubahan disimpan');
    } catch (error) {
      setToast(error.response?.data?.error || 'Gagal menyimpan');
    } finally {
      setEditBusy(false);
    }
  }

  async function copyLink() {
    const url = `${window.location.origin}/p/${post.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setToast('Tautan disalin');
    } catch {
      setToast('Tidak dapat menyalin tautan');
    }
  }

  async function nativeShare() {
    const url = `${window.location.origin}/p/${post.id}`;
    const text = stripImages(post.content || '').slice(0, 120) || 'Lihat postingan di Anonimbuz';
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Anonimbuz', text, url });
      } catch (error) {
        if (error?.name !== 'AbortError') await copyLink();
      }
    } else {
      await copyLink();
    }
  }

  function startLongPress() {
    if (!user || busy) return;
    longPressRef.current = setTimeout(() => {
      setShowReactionPicker(true);
      navigator.vibrate?.(15);
    }, 420);
  }

  function cancelLongPress() {
    if (longPressRef.current) clearTimeout(longPressRef.current);
    longPressRef.current = null;
  }

  function openCard(event) {
    if (variant === 'detail') return;
    if (event.target.closest('a, button, input, textarea, video, audio, iframe')) return;
    navigate(`/p/${post.id}`);
  }

  if (!post || post.status === 'removed') return null;

  if (post.status === 'REMOVED_BY_MOD') {
    return (
      <article className="post-card post-card-moderated" role="article">
        <div className="post-moderated-note">
          <IconShield size={16} />
          <span>Postingan ini dihapus oleh moderator.{post.removedReason ? ` Alasan: ${post.removedReason}` : ''}</span>
        </div>
      </article>
    );
  }

  const primaryReaction = userReaction || null;
  const reactionButtonLabel = primaryReaction ? reactionLabel(primaryReaction) : 'Suka';

  return (
    <article
      className={`post-card ${variant === 'detail' ? 'is-detail' : ''} ${isPinned ? 'is-pinned' : ''}`}
      role="article"
      tabIndex={-1}
      onClick={openCard}
      onTouchStart={startLongPress}
      onTouchEnd={cancelLongPress}
      onTouchMove={cancelLongPress}
      aria-label={`Postingan oleh ${safeAuthor.displayName || safeAuthor.username}`}
    >
      {isPinned && (
        <div className="post-pinned-flag">
          <IconPin size={13} /> Disematkan
        </div>
      )}

      <header className="post-header">
        <Link to={`/u/${safeAuthor.username}`} className="post-avatar-link" onClick={(event) => event.stopPropagation()}>
          <Avatar user={safeAuthor} size={variant === 'detail' ? 46 : 40} />
        </Link>

        <div className="post-header-main">
          <div className="post-header-line">
            <Link to={`/u/${safeAuthor.username}`} className="post-author-name" onClick={(event) => event.stopPropagation()}>
              {safeAuthor.displayName || safeAuthor.username}
            </Link>
            {(safeAuthor.role || post.role) && <BadgeRole role={safeAuthor.role || post.role} />}
            <span className="post-author-handle">@{safeAuthor.username}</span>
            <span className="post-dot" aria-hidden="true">·</span>
            <Link to={`/p/${post.id}`} className="post-time" onClick={(event) => event.stopPropagation()} title={new Date(post.createdAt).toLocaleString('id-ID')}>
              {relativeTime(post.createdAt)}
            </Link>
            {post.isEdited && <span className="post-edited-flag">diedit</span>}
          </div>
          <div className="post-meta-line">
            {safeAuthor.bio && variant !== 'detail' ? null : null}
            {post.isAnonymous && <span className="post-anon-flag">Anonim</span>}
            {readingMinutes(post.content) && <span className="post-reading-flag">{readingMinutes(post.content)} mnt baca</span>}
            {post.viewCount > 0 && (
              <span className="post-views" title={`${post.viewCount} kali dilihat`}>
                <IconEye size={12} /> {compactNumber(post.viewCount)}
              </span>
            )}
          </div>
        </div>

        <div className="post-menu-wrap" ref={menuRef} onClick={(event) => event.stopPropagation()}>
          <button
            type="button"
            className="icon-button subtle"
            aria-label="Menu postingan"
            aria-haspopup="menu"
            aria-expanded={showMenu}
            onClick={() => setShowMenu((value) => !value)}
          >
            <IconMore size={18} />
          </button>

          {showMenu && (
            <div className="menu-surface" role="menu">
              <button type="button" role="menuitem" className="menu-item" onClick={copyLink}>
                <IconLink size={16} /> Salin tautan
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={nativeShare}>
                <IconExternalLink size={16} /> Bagikan
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => { setShowMenu(false); toggleBookmark(); }}>
                <IconBookmark size={16} filled={isBookmarked} /> {isBookmarked ? 'Hapus bookmark' : 'Simpan'}
              </button>
              {mine && (
                <>
                  <button type="button" role="menuitem" className="menu-item" onClick={() => { setEditContent(post.content); setShowEditModal(true); setShowMenu(false); }}>
                    <IconEdit size={16} /> Edit
                  </button>
                  <button type="button" role="menuitem" className="menu-item" onClick={() => { togglePin(); setShowMenu(false); }}>
                    <IconPin size={16} /> {isPinned ? 'Lepas sematan' : 'Sematkan'}
                  </button>
                  <button type="button" role="menuitem" className="menu-item danger" onClick={() => { setShowMenu(false); handleDelete(); }}>
                    <IconTrash size={16} /> Hapus
                  </button>
                </>
              )}
              {!mine && canModerate && (
                <button type="button" role="menuitem" className="menu-item danger" onClick={() => { setShowMenu(false); handleModerate(); }}>
                  <IconShield size={16} /> Hapus (moderator)
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {post.isSensitive && !sensitiveRevealed ? (
        <div className="sensitive-cover">
          <p>Konten sensitif disembunyikan.</p>
          <button type="button" className="btn-tonal" onClick={(event) => { event.stopPropagation(); setSensitiveRevealed(true); }}>
            <IconEye size={16} /> Tampilkan
          </button>
        </div>
      ) : (
        <>
          {post.content && <PostContent content={post.content} />}
          {post.media?.length > 0 && (
            <div onClick={(event) => event.stopPropagation()}>
              <MediaGrid media={post.media} postId={post.id} />
            </div>
          )}
          {!post.media?.length && post.embedUrl && <EmbedPreview url={post.embedUrl} />}
          {!post.embedUrl && !post.media?.length && (
            <div onClick={(event) => event.stopPropagation()}>
              <LinkPreview url={extractFirstUrl(post.content)} />
            </div>
          )}
          <PollCard poll={post.poll || poll} busy={busy} canVote={!!user} onVote={handleVote} />
        </>
      )}

      {post.quotedPost && (
        <button
          type="button"
          className="quoted-post"
          onClick={(event) => { event.stopPropagation(); navigate(`/p/${post.quotedPost.id}`); }}
        >
          {['removed_by_mod', 'DELETED', 'REMOVED_BY_MOD', 'removed'].includes(post.quotedPost.status) ? (
            <span className="quoted-post-removed">Post yang dikutip telah dihapus.</span>
          ) : (
            <>
              <span className="quoted-post-head">
                <Avatar user={post.quotedPost.author} size={20} />
                <span className="quoted-post-name">{post.quotedPost.author?.displayName || post.quotedPost.author?.username || 'User'}</span>
                <span className="quoted-post-handle">@{post.quotedPost.author?.username || 'anonim'}</span>
              </span>
              <span className="quoted-post-body">{stripImages(post.quotedPost.content || '').slice(0, 220)}</span>
            </>
          )}
        </button>
      )}

      <div className="post-action-row" onClick={(event) => event.stopPropagation()}>
        <div className="post-action-wrapper">
          <button
            type="button"
            className={`post-action ${userReaction ? 'is-active' : ''}`}
            onClick={() => (userReaction ? removeReaction() : react('like'))}
            onMouseEnter={() => {
              if (window.matchMedia?.('(hover: hover)').matches) {
                clearTimeout(hoverTimeout.current);
                hoverTimeout.current = setTimeout(() => setShowReactionPicker(true), 220);
              }
            }}
            onMouseLeave={() => { clearTimeout(hoverTimeout.current); }}
            onFocus={() => setShowReactionPicker(true)}
            disabled={!user || busy}
            aria-haspopup="menu"
            aria-expanded={showReactionPicker}
            aria-label={`${reactionButtonLabel}. ${reactionCount} reaksi`}
          >
            {userReaction ? (
              <RainbowReaction emoji={userReaction} />
            ) : (
              <IconThumbLike />
            )}
            <span className="post-action-count">{reactionCount > 0 ? compactNumber(reactionCount) : 'Suka'}</span>
          </button>

          <button
            type="button"
            className="post-action-plus"
            onClick={() => setShowReactionPicker((value) => !value)}
            aria-label="Pilih jenis reaksi"
            title="Pilih jenis reaksi"
            disabled={!user || busy}
          >
            ＋
          </button>

          <ReactionPicker
            open={showReactionPicker}
            onClose={() => setShowReactionPicker(false)}
            onPick={react}
            current={userReaction}
          />
        </div>

        <Link
          to={`/p/${post.id}#comments`}
          className="post-action"
          onClick={(event) => { event.stopPropagation(); if (showComments) { event.preventDefault(); } }}
          aria-label={`${commentsCount} komentar`}
        >
          <IconComment size={18} />
          <span className="post-action-count">{commentsCount > 0 ? compactNumber(commentsCount) : 'Komentar'}</span>
        </Link>

        <button type="button" className="post-action" onClick={handleRepost} disabled={!user || busy} aria-label="Bagikan ulang">
          <IconRepost size={18} />
          <span className="post-action-count hide-sm">Bagikan</span>
        </button>

        <button
          type="button"
          className={`post-action ${isBookmarked ? 'is-saved' : ''}`}
          onClick={toggleBookmark}
          disabled={!user || busy}
          aria-pressed={isBookmarked}
          aria-label={isBookmarked ? 'Hapus dari bookmark' : 'Simpan ke bookmark'}
        >
          <IconBookmark size={18} filled={isBookmarked} />
          <span className="post-action-count hide-sm">{isBookmarked ? 'Tersimpan' : 'Simpan'}</span>
        </button>

        <button type="button" className="post-action icon-only" onClick={nativeShare} aria-label="Bagikan tautan">
          <IconShare size={17} />
        </button>
      </div>

      {reactions.length > 0 && (
        <div className="post-reaction-dock" onClick={(event) => event.stopPropagation()}>
          {reactions.map((reaction) => (
            <button
              key={reaction.emoji}
              type="button"
              className={`reaction-chip ${reaction.reacted ? 'is-mine' : ''}`}
              onClick={() => (reaction.reacted ? removeReaction() : react(reaction.emoji))}
              disabled={!user || busy}
              title={`${reaction.label || reactionLabel(reaction.emoji)} · ${reaction.count}`}
              aria-label={`${reaction.label || reactionLabel(reaction.emoji)}: ${reaction.count}`}
            >
              <ReactionChipGlyph emoji={reaction.emoji} />
              <span>{reaction.count}</span>
            </button>
          ))}
          <button type="button" className="reaction-who" onClick={() => setShowReactors(true)}>
            Lihat siapa
          </button>
        </div>
      )}

      {toast && (
        <div className="post-inline-toast" role="status" aria-live="polite">{toast}</div>
      )}

      <ReactionDetails
        open={showReactors}
        onClose={() => setShowReactors(false)}
        postId={post.id}
        reactions={reactions}
        onSelect={(emoji) => { setShowReactors(false); react(emoji); }}
      />

      {showQuoteModal && (
        <div className="modal-backdrop" onClick={(event) => { event.stopPropagation(); if (event.target === event.currentTarget) setShowQuoteModal(false); }}>
          <div className="modal-surface" role="dialog" aria-modal="true" aria-label="Kutip postingan">
            <header className="modal-head">
              <button type="button" className="btn-text" onClick={() => setShowQuoteModal(false)}>Batal</button>
              <h2>Kutip postingan</h2>
              <button type="button" className="btn-filled small" onClick={handleQuoteSubmit} disabled={!quoteContent.trim() || quoteBusy}>
                {quoteBusy ? 'Mengirim…' : 'Kirim'}
              </button>
            </header>
            <div className="modal-body">
              <textarea
                className="composer-textarea"
                placeholder="Tambahkan komentar Anda…"
                value={quoteContent}
                onChange={(event) => setQuoteContent(event.target.value)}
                maxLength={2000}
                rows={4}
                autoFocus
              />
              <div className="quoted-post static">
                <span className="quoted-post-head">
                  <Avatar user={safeAuthor} size={20} />
                  <span className="quoted-post-name">{safeAuthor.displayName || safeAuthor.username}</span>
                </span>
                <span className="quoted-post-body">{stripImages(post.content).slice(0, 220)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEditModal && (
        <div className="modal-backdrop" onClick={(event) => { event.stopPropagation(); if (event.target === event.currentTarget) setShowEditModal(false); }}>
          <div className="modal-surface" role="dialog" aria-modal="true" aria-label="Edit postingan">
            <header className="modal-head">
              <button type="button" className="btn-text" onClick={() => setShowEditModal(false)}>Batal</button>
              <h2>Edit postingan</h2>
              <button type="button" className="btn-filled small" onClick={saveEdit} disabled={!editContent.trim() || editBusy}>
                {editBusy ? 'Menyimpan…' : 'Simpan'}
              </button>
            </header>
            <div className="modal-body">
              <textarea
                className="composer-textarea"
                value={editContent}
                onChange={(event) => setEditContent(event.target.value)}
                maxLength={2000}
                rows={6}
                autoFocus
              />
              <div className="composer-counter">{editContent.length}/2000</div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

/* ---- Small inline glyphs (shared catalog keeps colours in one place) ---- */
const CORE_ICON_MAP = {
  like: Icons.ThumbsUp,
  love: Icons.Heart,
  care: Icons.HeartHandshake,
  haha: Icons.Laugh,
  wow: Icons.Smile,
  sad: Icons.Frown,
  angry: Icons.Angry,
};

const LOCAL_META = Object.fromEntries(
  [...CORE_REACTIONS, ...EXTRA_REACTIONS].map((reaction) => [
    reaction.id,
    { id: reaction.id, emoji: reaction.emoji, color: reaction.color },
  ]),
);

function resolveLocal(value) {
  if (!value) return LOCAL_META.like;
  if (LOCAL_META[value]) return LOCAL_META[value];
  return Object.values(LOCAL_META).find((meta) => meta.emoji === value) || { id: value, emoji: value, color: 'var(--md-primary)' };
}

function IconThumbLike() {
  const Icon = Icons.ThumbsUp;
  return <Icon size={18} strokeWidth={2.2} />;
}

function RainbowReaction({ emoji }) {
  const meta = resolveLocal(emoji);
  const IconComponent = CORE_ICON_MAP[meta.id];
  if (IconComponent) {
    return <IconComponent size={18} strokeWidth={2.4} style={{ color: meta.color }} />;
  }
  return <span className="noto-emoji-glyph" style={{ fontSize: 17 }}>{meta.emoji}</span>;
}

function ReactionChipGlyph({ emoji }) {
  const meta = resolveLocal(emoji);
  const IconComponent = CORE_ICON_MAP[meta.id];
  if (IconComponent) {
    return <IconComponent size={14} strokeWidth={2.4} style={{ color: meta.color }} />;
  }
  return <span className="noto-emoji-glyph" style={{ fontSize: 13 }}>{meta.emoji}</span>;
}
