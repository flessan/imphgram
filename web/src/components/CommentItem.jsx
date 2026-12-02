import React, { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import BadgeRole from './BadgeRole.jsx';
import EmbedRenderer from './EmbedRenderer.jsx';
import { classifyUrl } from '../utils/embedParser.js';
import { ReactionPicker, ReactionGlyph, reactionLabel } from './Reactions.jsx';
import { parsePostContent } from '../utils/markdownParser.js';
import { stripImages } from '../utils/media.js';
import { relativeTime, compactNumber } from '../utils/format.js';
import { IconChevronRight, IconComment, IconMore, IconShield, IconThumbLike, IconTrash } from './Icons.jsx';
import * as AllIcons from './Icons.jsx';

/* ============================================
   COMMENT ITEM
   A single comment or reply. Supports the full reaction picker (the same
   catalogue as posts), inline media, edit/delete for the author and
   moderation deletion for moderators.
   ============================================ */

const FALLBACK = { username: 'deleted', displayName: 'Komentar dihapus', avatarUrl: '' };

function Avatar({ user, size = 30 }) {
  const safeUser = user || FALLBACK;
  const initial = (safeUser.displayName || safeUser.username || '?').charAt(0).toUpperCase();
  if (safeUser.avatarUrl) {
    return <img className="avatar-img" src={safeUser.avatarUrl} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} />;
  }
  return (
    <span className="avatar-placeholder" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {initial}
    </span>
  );
}

export default function CommentItem({
  comment,
  currentUser,
  onReply,
  onDelete,
  onModerate,
  onReact,
  depth = 0,
  replies = [],
  expanded = true,
  onToggleReplies,
  highlight = false,
}) {
  const [reactions, setReactions] = useState(comment.reactions || []);
  const [userReaction, setUserReaction] = useState(comment.userReaction || null);
  const [reactionCount, setReactionCount] = useState(comment.reactionCount || 0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState('');
  const hoverTimer = useRef(null);

  const mine = currentUser && String(comment.author?.id) === String(currentUser.id);
  const mod = currentUser && (currentUser.role === 'mod' || currentUser.role === 'dev');
  const deleted = comment.isDeleted || comment.deletedAt;

  const react = useCallback(async (emoji) => {
    if (!currentUser || busy || deleted) return;
    setPickerOpen(false);
    setBusy(true);
    navigator.vibrate?.(8);
    try {
      const response = userReaction === emoji
        ? await api.delete(`/comments/${comment.id}/react`)
        : await api.post(`/comments/${comment.id}/react`, { emoji });
      const payload = response.data?.comment || response.data;
      if (payload) {
        setReactions(payload.reactions || []);
        setUserReaction(payload.userReaction || null);
        setReactionCount(payload.reactionCount ?? 0);
      }
      onReact?.(comment.id, payload);
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memberi reaksi');
      setTimeout(() => setError(''), 2400);
    } finally {
      setBusy(false);
    }
  }, [busy, comment.id, currentUser, deleted, onReact, userReaction]);

  function scheduleOpen() {
    if (window.matchMedia?.('(hover: hover)').matches) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = setTimeout(() => setPickerOpen(true), 240);
    }
  }

  function cancelOpen() {
    clearTimeout(hoverTimer.current);
  }

  return (
    <article className={`comment-item ${depth > 0 ? 'reply' : ''} ${highlight ? 'is-highlighted' : ''}`} id={`comment-${comment.id}`}>
      <div className="comment-rail">
        <Link to={deleted ? '#' : `/u/${comment.author?.username}`} aria-label={deleted ? 'Komentar dihapus' : `Profil ${comment.author?.username}`}>
          <Avatar user={comment.author} size={depth > 0 ? 26 : 30} />
        </Link>
        {replies.length > 0 && <span className="comment-rail-line" aria-hidden="true" />}
      </div>

      <div className="comment-main">
        <div className="comment-meta">
          {deleted ? (
            <span className="comment-author-name muted">Komentar dihapus</span>
          ) : (
            <Link to={`/u/${comment.author?.username}`} className="comment-author-link">
              <strong className="comment-author-name">{comment.author?.displayName || comment.author?.username}</strong>
              {comment.author?.role && <BadgeRole role={comment.author.role} />}
            </Link>
          )}
          <span className="post-dot" aria-hidden="true">·</span>
          <time className="comment-time" dateTime={comment.createdAt} title={new Date(comment.createdAt).toLocaleString('id-ID')}>
            {relativeTime(comment.createdAt)}
          </time>
          {comment.isEdited && <span className="post-edited-flag">diedit</span>}
          {comment.parentId && depth > 0 && <span className="comment-reply-flag">balasan</span>}

          <div className="comment-menu-wrap">
            <button
              type="button"
              className="icon-button subtle tiny"
              onClick={() => setMenuOpen((value) => !value)}
              aria-label="Menu komentar"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <IconMore size={15} />
            </button>
            {menuOpen && (
              <div className="menu-surface compact" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={async () => {
                    setMenuOpen(false);
                    try {
                      await navigator.clipboard.writeText(`${window.location.origin}/p/${comment.postId || ''}#comment-${comment.id}`);
                    } catch { /* clipboard denied */ }
                  }}
                >
                  Salin tautan
                </button>
                {mine && !deleted && (
                  <button type="button" role="menuitem" className="menu-item danger" onClick={() => { setMenuOpen(false); onDelete?.(comment.id); }}>
                    <IconTrash size={15} /> Hapus
                  </button>
                )}
                {!mine && mod && !deleted && (
                  <button type="button" role="menuitem" className="menu-item danger" onClick={() => { setMenuOpen(false); onModerate?.(comment.id); }}>
                    <IconShield size={15} /> Hapus (moderator)
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {deleted ? (
          <p className="comment-content deleted-placeholder">Komentar ini telah dihapus.</p>
        ) : (
          <>
            <div
              className="comment-content"
              dangerouslySetInnerHTML={{ __html: parsePostContent(stripImages(comment.content)) }}
            />
            {comment.media?.length > 0 && (
              <div className="comment-embed-list" aria-label="Media tersemat dalam komentar">
                {comment.media.map((mediaItem, index) => {
                  const embed = classifyUrl(mediaItem.url);
                  if (!embed) return null;
                  return <EmbedRenderer key={mediaItem.url || index} embed={{ ...embed, alt: mediaItem.alt || '' }} media={comment.media}/>;
                })}
              </div>
            )}

            <div className="comment-actions">
              <div className="comment-reaction-wrap">
                <button
                  type="button"
                  className={`comment-action-link ${userReaction ? 'is-active' : ''}`}
                  disabled={!currentUser || busy}
                  onClick={() => (userReaction ? react(userReaction) : react('like'))}
                  onMouseEnter={scheduleOpen}
                  onMouseLeave={cancelOpen}
                  onFocus={() => setPickerOpen(true)}
                  aria-haspopup="menu"
                  aria-expanded={pickerOpen}
                >
                  {userReaction ? (
                    <>
                      <ReactionGlyph reaction={userReaction} size={14} />
                      <span>{reactionLabel(userReaction)}</span>
                    </>
                  ) : (
                    <>
                      <IconThumbLike size={14} />
                      <span>Suka</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="comment-reaction-plus"
                  onClick={() => setPickerOpen((value) => !value)}
                  disabled={!currentUser || busy}
                  aria-label="Pilih jenis reaksi"
                  title="Pilih jenis reaksi"
                >
                  <AllIcons.SmilePlus size={14} />
                </button>
                <ReactionPicker
                  open={pickerOpen}
                  onClose={() => { setPickerOpen(false); cancelOpen(); }}
                  onPick={react}
                  current={userReaction}
                  compact
                />
              </div>

              {currentUser && !deleted && depth === 0 && (
                <button type="button" className="comment-action-link" onClick={() => onReply?.(comment)}>
                  <IconComment size={14} /> Balas
                </button>
              )}

              {reactionCount > 0 && (
                <span className="comment-reaction-summary" aria-label={`${reactionCount} reaksi`}>
                  {reactions.slice(0, 3).map((reaction) => (
                    <span key={reaction.emoji} className="comment-reaction-chip" title={`${reaction.label || reactionLabel(reaction.emoji)} · ${reaction.count}`}>
                      <ReactionGlyph reaction={reaction.emoji} size={13} />
                      {reaction.count > 1 && <span>{compactNumber(reaction.count)}</span>}
                    </span>
                  ))}
                </span>
              )}
            </div>
          </>
        )}

        {error && <div className="comment-error" role="status" aria-live="polite">{error}</div>}

        {replies.length > 0 && (
          <button type="button" className="thread-toggle-btn" onClick={() => onToggleReplies?.(comment.id)} aria-expanded={expanded}>
            <span className="thread-chevron" style={{ transform: expanded ? 'rotate(90deg)' : 'none' }} aria-hidden="true"><IconChevronRight size={12}/></span>
            {expanded ? `Sembunyikan ${replies.length} balasan` : `Lihat ${replies.length} balasan`}
          </button>
        )}

        {replies.length > 0 && (
          <div className={`comment-replies ${expanded ? 'is-open' : ''}`}>
            {replies.map((reply) => (
              <CommentItem
                key={reply.id}
                comment={reply}
                currentUser={currentUser}
                onReply={onReply}
                onDelete={onDelete}
                onModerate={onModerate}
                onReact={onReact}
                depth={depth + 1}
                highlight={reply.id === highlight}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
