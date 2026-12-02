import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import BadgeRole from './BadgeRole.jsx';
import EmbedRenderer from './EmbedRenderer.jsx';
import { getPostEmbed } from '../utils/embedParser.js';
import MediaGrid from './MediaGrid.jsx';
import PollCard from './PollCard.jsx';
import ReactionDetails from './ReactionDetails.jsx';
import { parsePostContent } from '../utils/markdownParser.js';
import { reactionLabel, ReactionGlyph, resolveReaction } from './Reactions.jsx';
import { reactionBurst } from '../utils/motion.js';
import { relativeTime, readingMinutes, compactNumber } from '../utils/format.js';
import { stripImages } from '../utils/media.js';
import { IconBookmark, IconComment, IconCopy, IconCreate, IconEdit, IconExternalLink, IconEye, IconLink, IconMore, IconPin, IconRepost, IconShare, IconShield, IconTrash, IconThumbLike, IconChevronDown, IconCheck } from './Icons.jsx';
import { ReactionPicker, ReactionSummary } from './Reactions.jsx';
import Modal from './Modal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import useMenu from '../hooks/useMenu.js';
import { useSnackbar } from './Snackbar.jsx';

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

export default function PostCard({
  post,
  onDeleted,
  onUpdated,
  variant = 'feed',
  showComments = false,
}) {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const notify = (message) => showSnackbar(message, /gagal|tidak dapat/i.test(String(message)) ? { error: true } : null);
  const navigate = useNavigate();
  const safeAuthor = post?.author || FALLBACK_AUTHOR;

  const [reactions, setReactions] = useState(post?.reactions || []);
  const [userReaction, setUserReaction] = useState(post?.userReaction || null);
  const [reactionCount, setReactionCount] = useState(post?.reactionCount ?? post?.likes?.length ?? 0);
  const [commentsCount, setCommentsCount] = useState(post?.commentsCount || 0);
  const [poll, setPoll] = useState(post?.poll || null);
  const [isBookmarked, setIsBookmarked] = useState(post?.isBookmarked || false);
  const [isReposted, setIsReposted] = useState(Boolean(post?.isReposted));
  const [repostCount, setRepostCount] = useState(post?.repostCount || 0);
  const [isPinned, setIsPinned] = useState(post?.isPinned || false);
  const [busy, setBusy] = useState(false);
  const [sensitiveRevealed, setSensitiveRevealed] = useState(!post?.isSensitive);

  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showReactors, setShowReactors] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [editedContent, setEditedContent] = useState(null);
  const [editedFlag, setEditedFlag] = useState(false);
  const [quoteContent, setQuoteContent] = useState('');
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const longPressRef = useRef(null);
  const menuRef = useRef(null);
  const reactionAnchorRef = useRef(null);
  const hoverTimeout = useRef(null);

  const mine = user && safeAuthor.id !== 'unknown' && String(safeAuthor.id) === String(user.id);
  const canModerate = user && (user.role === 'mod' || user.role === 'dev');
  const interactDisabled = busy;
  const displayContent = editedContent ?? post?.content ?? '';
  const postEmbed = getPostEmbed({ content: displayContent, embedUrl: post?.embedUrl, media: post?.media });
  const closeMenu = useCallback(() => setShowMenu(false), []);
  useMenu(menuRef, showMenu, closeMenu);
  useEffect(() => { setEditedContent(null); setEditedFlag(false); }, [post?.id, post?.content]);

  useEffect(() => {
    setReactions(post?.reactions || []);
    setUserReaction(post?.userReaction || null);
    setReactionCount(post?.reactionCount ?? post?.likes?.length ?? 0);
    setCommentsCount(post?.commentsCount || 0);
    setIsBookmarked(post?.isBookmarked || false);
    setIsReposted(Boolean(post?.isReposted));
    setRepostCount(post?.repostCount || 0);
    setIsPinned(post?.isPinned || false);
    setSensitiveRevealed(!post?.isSensitive);
  }, [post?.id, post?.reactions, post?.userReaction, post?.reactionCount, post?.isReposted, post?.repostCount]);

  useEffect(() => {
    setPoll(post?.poll || null);
  }, [post?.id, post?.poll]);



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
    if (mineBefore !== emoji) reactionBurst(reactionAnchorRef.current, resolveReaction(emoji)?.color);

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
      notify(error.response?.data?.error || 'Gagal memberi reaksi');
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
      notify('Gagal menghapus reaksi');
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
      notify(next ? 'Disimpan ke bookmark' : 'Bookmark dihapus');
    } catch {
      setIsBookmarked(!next);
      notify('Gagal memperbarui bookmark');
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
      notify(error.response?.data?.error || 'Gagal memilih');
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
      const nextState = Boolean(response.data.reposted);
      setIsReposted(nextState);
      setRepostCount(Number(response.data.repostCount ?? Math.max(0, repostCount + (nextState ? 1 : -1))));
      notify(nextState ? 'Ditambahkan ke profil kamu · buka tab Repost untuk melihatnya.' : 'Repost dihapus dari profil kamu.');
    } catch {
      notify('Gagal membagikan ulang');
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
      notify('Kutipan dipublikasikan');
      window.dispatchEvent(new CustomEvent('new-post-created', { detail: response.data.post }));
    } catch (error) {
      notify(error.response?.data?.error || 'Gagal mengutip');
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
      notify('Gagal menghapus postingan');
    }
  }

  async function handleModerate() {
    const reason = window.prompt('Alasan penghapusan (terlihat di log moderasi):');
    if (!reason?.trim()) return;
    try {
      await api.delete(`/posts/${post.id}/moderate`, { data: { reason: reason.trim() } });
      onDeleted?.(post.id);
    } catch (error) {
      notify(error.response?.data?.error || 'Gagal moderasi');
    }
  }

  async function togglePin() {
    if (!user || busy || !mine) return;
    setBusy(true);
    try {
      const response = await api.post(`/posts/${post.id}/pin`);
      setIsPinned(response.data.isPinned);
      notify(response.data.isPinned ? 'Disematkan di profil' : 'Sematan dilepas');
    } catch {
      notify('Gagal menyematkan');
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
        setEditedContent(response.data.post.content);
      setEditedFlag(true);
        onUpdated?.(response.data.post);
      }
      setShowEditModal(false);
      notify('Perubahan disimpan');
    } catch (error) {
      notify(error.response?.data?.error || 'Gagal menyimpan');
    } finally {
      setEditBusy(false);
    }
  }

  async function copyLink() {
    const url = `${window.location.origin}/p/${post.id}`;
    try {
      await navigator.clipboard.writeText(url);
      notify('Tautan disalin');
    } catch {
      notify('Tidak dapat menyalin tautan');
    }
  }

  async function nativeShare() {
    const url = `${window.location.origin}/p/${post.id}`;
    const text = stripImages(displayContent || '').slice(0, 120) || 'Lihat postingan di IMPHGRAM';
    if (navigator.share) {
      try {
        await navigator.share({ title: 'IMPHGRAM', text, url });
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
      {post.repostedBy && (
        <div className="post-repost-header">
          <IconRepost size={14}/>
          <Link to={`/u/${post.repostedBy.username}`} onClick={(event) => event.stopPropagation()}>
            {post.repostedBy.displayName || post.repostedBy.username}
          </Link>
          <span>membagikan ulang</span>
          <time dateTime={post.repostedAt || post.createdAt}>{relativeTime(post.repostedAt || post.createdAt)}</time>
        </div>
      )}

      {isPinned && (
        <div className="post-pinned-flag">
          <IconPin size={13} /> Disematkan
        </div>
      )}

      <header className="post-header">
        <Link to={`/u/${safeAuthor.username}`} className="post-avatar-link" aria-label={`Profil ${safeAuthor.displayName || safeAuthor.username}`} onClick={(event) => event.stopPropagation()}>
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
            {(post.isEdited || editedFlag) && <span className="post-edited-flag">diedit</span>}
          </div>
          <div className="post-meta-line">
            {safeAuthor.bio && variant !== 'detail' ? null : null}
            {post.isAnonymous && <span className="post-anon-flag">Anonim</span>}
            {readingMinutes(displayContent) && <span className="post-reading-flag">{readingMinutes(displayContent)} mnt baca</span>}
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
                  <button type="button" role="menuitem" className="menu-item" onClick={() => { setEditContent(displayContent); setShowEditModal(true); setShowMenu(false); }}>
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
          {post.content && <PostContent content={displayContent} />}
          {post.media?.length > 0 && (
            <div onClick={(event) => event.stopPropagation()}>
              <MediaGrid media={post.media} postId={post.id} />
            </div>
          )}
          {postEmbed && <EmbedRenderer embed={postEmbed} media={post.media || []} />}
          <PollCard poll={poll} busy={busy} canVote={!!user} onVote={handleVote} />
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
        <div className="post-action-wrapper" ref={reactionAnchorRef}>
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
            disabled={busy}
            aria-haspopup="menu"
            aria-expanded={showReactionPicker}
            aria-label={`${reactionButtonLabel}. ${reactionCount} reaksi`}
          >
            {userReaction ? (
              <ReactionGlyph reaction={userReaction} size={19}/>
            ) : (
              <IconThumbLike size={18}/>
            )}
            <span className="post-action-count">{reactionCount > 0 ? compactNumber(reactionCount) : 'Suka'}</span>
          </button>

          <button
            type="button"
            className="post-action-plus"
            onClick={() => { if (!user) { navigate('/login'); return; } setShowReactionPicker((value) => !value); }}
            aria-label="Pilih jenis reaksi"
            title="Pilih jenis reaksi"
            disabled={busy}
          >
            <IconCreate size={14}/>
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

        <button
          type="button"
          className={`post-action ${isReposted ? 'is-reposted' : ''}`}
          onClick={handleRepost}
          disabled={!user || busy}
          aria-pressed={isReposted}
          aria-label={isReposted ? 'Sudah dibagikan ulang, batalkan repost' : 'Bagikan ulang'}
        >
          <IconRepost size={18} />
          <span className="post-action-count hide-sm">{isReposted ? 'Dibagikan' : 'Bagikan'}</span>
          {repostCount > 0 && <span className="post-action-count post-repost-count">{compactNumber(repostCount)}</span>}
        </button>

        <button
          type="button"
          className={`post-action ${isBookmarked ? 'is-saved' : ''}`}
          onClick={toggleBookmark}
          disabled={!user || busy}
          aria-pressed={isBookmarked}
          aria-label={isBookmarked ? 'Tersimpan, hapus dari bookmark' : 'Simpan ke bookmark'}
        >
          <IconBookmark size={18} filled={isBookmarked} />
          <span className="post-action-count hide-sm">{isBookmarked ? 'Tersimpan' : 'Simpan'}</span>
        </button>

        <button type="button" className="post-action icon-only" onClick={copyLink} aria-label="Salin tautan">
          <IconCopy size={17} />
        </button>
      </div>

      {isReposted && user && (
        <div className="post-repost-confirmation">
          <IconCheck size={13}/>
          <span>Sudah ada di profil kamu.</span>
          <Link to={`/u/${user.username}?tab=reposts`} onClick={(event) => event.stopPropagation()}>Lihat repost</Link>
        </div>
      )}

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
              <ReactionGlyph reaction={reaction.emoji} size={17}/>
              <span>{reaction.count}</span>
            </button>
          ))}
          <button type="button" className="reaction-who" onClick={() => setShowReactors(true)}>
            Lihat siapa
          </button>
        </div>
      )}

      <ReactionDetails
        open={showReactors}
        onClose={() => setShowReactors(false)}
        postId={post.id}
        reactions={reactions}
        onSelect={(emoji) => { setShowReactors(false); react(emoji); }}
      />

      <Modal open={showQuoteModal} onClose={() => setShowQuoteModal(false)} busy={quoteBusy} title="Kutip postingan" description="Tambahkan sudut pandang Anda." footer={<><button type="button" className="btn-text" onClick={() => setShowQuoteModal(false)} disabled={quoteBusy}>Batal</button><button type="button" className="btn-filled" onClick={handleQuoteSubmit} disabled={!quoteContent.trim() || quoteBusy}>{quoteBusy ? <span className="spinner"/> : null}{quoteBusy ? 'Mengirim…' : 'Kirim kutipan'}</button></>}>
        <div className="modal-body"><textarea data-autofocus className="modal-textarea" aria-label="Komentar kutipan" placeholder="Tambahkan komentar Anda…" value={quoteContent} onChange={(event) => setQuoteContent(event.target.value)} maxLength={2000} rows={4} disabled={quoteBusy}/><div className="composer-meta"><span>Kutipan tetap menautkan tulisan asli.</span><span>{quoteContent.length}/2000</span></div><div className="quoted-post static"><span className="quoted-post-head"><Avatar user={safeAuthor} size={20}/><span className="quoted-post-name">{safeAuthor.displayName || safeAuthor.username}</span></span><span className="quoted-post-body">{stripImages(displayContent).slice(0, 220)}</span></div></div>
      </Modal>
      <Modal open={showEditModal} onClose={() => setShowEditModal(false)} busy={editBusy} title="Edit postingan" description="Perbarui tulisan tanpa kehilangan percakapan." footer={<><button type="button" className="btn-text" onClick={() => setShowEditModal(false)} disabled={editBusy}>Batal</button><button type="button" className="btn-filled" onClick={saveEdit} disabled={!editContent.trim() || editBusy}>{editBusy ? <span className="spinner"/> : null}{editBusy ? 'Menyimpan…' : 'Simpan perubahan'}</button></>}>
        <div className="modal-body"><textarea data-autofocus className="modal-textarea" aria-label="Isi postingan yang diedit" value={editContent} onChange={(event) => setEditContent(event.target.value)} maxLength={2000} rows={7} disabled={editBusy}/><div className="composer-meta"><span>Media yang sudah diunggah tetap tersedia.</span><span>{editContent.length}/2000</span></div></div>
      </Modal>
      <ConfirmDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={async () => { setDeleteBusy(true); await handleDelete(); setDeleteBusy(false); setDeleteOpen(false); }} busy={deleteBusy} title="Hapus postingan ini?" description="Postingan beserta media unggahannya akan dihapus. Tindakan ini tidak bisa dibatalkan." confirmLabel="Hapus postingan" danger/>
    </article>
  );
}

