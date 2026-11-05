import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Icons from 'lucide-react';

/* ============================================
   REACTION SYSTEM
   ---------------------------------------------------------------
   * Seven Facebook-style vector reactions (crisp at any size, theme-safe)
   * Eight extra Unicode reactions that render through the OS emoji font
   * Shared picker used by posts, comments and replies
   * Accessible: role="menu", arrow-key navigation, Escape to close
   ============================================ */

const CORE_ICONS = {
  like: Icons.ThumbsUp,
  love: Icons.Heart,
  care: Icons.HeartHandshake,
  haha: Icons.Laugh,
  wow: Icons.Smile,
  sad: Icons.Frown,
  angry: Icons.Angry,
};

const CORE_COLORS = {
  like: '#2078F4',
  love: '#F33D56',
  care: '#F7B928',
  haha: '#F7B928',
  wow: '#F7B928',
  sad: '#F7B928',
  angry: '#E6492D',
};

export const CORE_REACTIONS = [
  { id: 'like', emoji: '👍', label: 'Suka', color: CORE_COLORS.like, core: true },
  { id: 'love', emoji: '❤️', label: 'Cinta', color: CORE_COLORS.love, core: true },
  { id: 'care', emoji: '🫂', label: 'Peduli', color: CORE_COLORS.care, core: true },
  { id: 'haha', emoji: '😂', label: 'Haha', color: CORE_COLORS.haha, core: true },
  { id: 'wow', emoji: '😮', label: 'Wow', color: CORE_COLORS.wow, core: true },
  { id: 'sad', emoji: '😢', label: 'Sedih', color: CORE_COLORS.sad, core: true },
  { id: 'angry', emoji: '😡', label: 'Marah', color: CORE_COLORS.angry, core: true },
];

export const EXTRA_REACTIONS = [
  { id: 'fire', emoji: '🔥', label: 'Keren', color: '#E46C38' },
  { id: 'celebrate', emoji: '🎉', label: 'Selebrasi', color: '#E7A23B' },
  { id: 'support', emoji: '🫶', label: 'Dukung', color: '#E77A9B' },
  { id: 'applause', emoji: '👏', label: 'Tepuk tangan', color: '#D9A34C' },
  { id: 'thinking', emoji: '🤔', label: 'Merenung', color: '#D9A34C' },
  { id: 'mindblown', emoji: '🤯', label: 'Takjub', color: '#9A78D0' },
  { id: 'star', emoji: '⭐', label: 'Bintang', color: '#D9A34C' },
  { id: 'party', emoji: '🥳', label: 'Pesta', color: '#D68AB2' },
];

// Backwards compatible export (v2 client code imported `REACTIONS`).
export const REACTIONS = [...CORE_REACTIONS, ...EXTRA_REACTIONS];

const BY_ID = new Map(REACTIONS.map((reaction) => [reaction.id, reaction]));
const BY_EMOJI = new Map(REACTIONS.map((reaction) => [reaction.emoji, reaction]));
const BY_LABEL = new Map(REACTIONS.map((reaction) => [reaction.label, reaction]));

export function resolveReaction(value) {
  if (!value) return null;
  return BY_ID.get(value) || BY_EMOJI.get(value) || BY_LABEL.get(value) || null;
}

export function reactionLabel(value) {
  return resolveReaction(value)?.label || String(value || '');
}

/* ---- Single reaction glyph ---- */
export function ReactionGlyph({ reaction, size = 18, className = '' }) {
  const resolved = resolveReaction(reaction) || { id: 'like', emoji: '👍', label: 'Suka', color: CORE_COLORS.like, core: true };
  const IconComponent = CORE_ICONS[resolved.id];

  if (resolved.core && IconComponent) {
    return (
      <span
        className={`reaction-glyph ${className}`}
        style={{ color: resolved.color, width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
        role="img"
        aria-label={resolved.label}
        title={resolved.label}
      >
        <IconComponent size={size} strokeWidth={2.4} fill={resolved.id === 'love' || resolved.id === 'like' ? 'currentColor' : 'none'} aria-hidden="true" />
      </span>
    );
  }

  return (
    <span
      className={`reaction-glyph noto-emoji-glyph ${className}`}
      style={{ fontSize: size, lineHeight: 1 }}
      role="img"
      aria-label={resolved.label}
      title={resolved.label}
    >
      {resolved.emoji}
    </span>
  );
}

// Legacy alias kept for older imports.
export function ReactionIconByName({ name, size = 18 }) {
  return <ReactionGlyph reaction={name} size={size} />;
}

/* ---- Stacked reaction avatars (Facebook-style "who reacted") ---- */
export function ReactionSummary({ reactions = [], max = 3, size = 16 }) {
  const top = useMemo(() => {
    return [...reactions]
      .filter((reaction) => reaction.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, max);
  }, [reactions, max]);

  if (!top.length) return null;

  return (
    <span className="reaction-summary" aria-hidden="true">
      {top.map((reaction, index) => (
        <span
          key={reaction.emoji}
          className="reaction-summary-chip"
          style={{ zIndex: top.length - index }}
        >
          <ReactionGlyph reaction={reaction.emoji} size={size} />
        </span>
      ))}
    </span>
  );
}

/* ---- Picker: hover on desktop, tap on touch, keyboard accessible ---- */
export function ReactionPicker({ open, onClose, onPick, current = null, anchor = 'top', compact = false }) {
  const containerRef = useRef(null);
  const [showExtras, setShowExtras] = useState(false);
  const [focusIndex, setFocusIndex] = useState(-1);

  const visible = showExtras ? REACTIONS : CORE_REACTIONS;

  useEffect(() => {
    if (!open) { setShowExtras(false); setFocusIndex(-1); }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose?.();
      }
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        setFocusIndex((index) => {
          const next = event.key === 'ArrowRight'
            ? (index + 1) % visible.length
            : (index - 1 + visible.length) % visible.length;
          const button = containerRef.current?.querySelectorAll('[data-reaction-button]')[next];
          button?.focus();
          return next;
        });
      }
    };

    const onPointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) onClose?.();
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, onClose, visible.length]);

  if (!open) return null;

  return (
    <div
      ref={containerRef}
      className={`reaction-picker ${anchor === 'bottom' ? 'anchor-bottom' : 'anchor-top'} ${compact ? 'compact' : ''}`}
      role="menu"
      aria-label="Pilih reaksi"
    >
      <div className="reaction-picker-row">
        {visible.map((reaction) => (
          <button
            key={reaction.id}
            type="button"
            data-reaction-button
            role="menuitem"
            className={`reaction-picker-item ${current === reaction.id ? 'is-current' : ''}`}
            onClick={(event) => {
              event.stopPropagation();
              onPick?.(reaction.id);
            }}
            title={`${reaction.label}${current === reaction.id ? ' (ketuk untuk membatalkan)' : ''}`}
            aria-label={reaction.label}
          >
            <span className="reaction-picker-bubble">
              <ReactionGlyph reaction={reaction.id} size={compact ? 20 : 26} />
            </span>
            <span className="reaction-picker-label">{reaction.label}</span>
          </button>
        ))}

        <button
          type="button"
          className="reaction-picker-more"
          onClick={(event) => {
            event.stopPropagation();
            setShowExtras((value) => !value);
            setFocusIndex(-1);
          }}
          aria-label={showExtras ? 'Sembunyikan reaksi tambahan' : 'Reaksi lainnya'}
          title={showExtras ? 'Lebih sedikit' : 'Reaksi lainnya'}
        >
          {showExtras ? '‹' : '＋'}
        </button>
      </div>
    </div>
  );
}

/* ---- Reaction pill list with counts + "who reacted" popover ---- */
export function ReactionBar({ reactions = [], onPick, onRemove, disabled = false, onShowReactors }) {
  if (!reactions?.length) return null;

  return (
    <div className="reaction-bar" role="group" aria-label="Reaksi">
      {reactions.map((reaction) => {
        const meta = resolveReaction(reaction.emoji);
        const names = (reaction.reactors || []).map((user) => user.displayName || user.username).filter(Boolean);
        const title = names.length
          ? `${names.slice(0, 3).join(', ')}${reaction.count > names.length ? ` dan ${reaction.count - names.length} lainnya` : ''}`
          : `${reaction.count} reaksi`;

        return (
          <button
            key={reaction.emoji}
            type="button"
            className={`reaction-pill ${reaction.reacted ? 'is-mine' : ''}`}
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation();
              if (reaction.reacted) onRemove?.(reaction.emoji);
              else onPick?.(reaction.emoji);
            }}
            onContextMenu={(event) => {
              event.preventDefault();
              onShowReactors?.(reaction.emoji);
            }}
            title={`${title} · ${meta?.label || reaction.emoji}`}
            aria-label={`${meta?.label || reaction.emoji}: ${reaction.count} reaksi${reaction.reacted ? ', termasuk Anda' : ''}`}
          >
            <ReactionGlyph reaction={reaction.emoji} size={15} />
            <span className="reaction-pill-count">{reaction.count}</span>
          </button>
        );
      })}
      {onShowReactors && (
        <button
          type="button"
          className="reaction-bar-detail"
          onClick={(event) => {
            event.stopPropagation();
            onShowReactors(null);
          }}
          aria-label="Lihat siapa yang bereaksi"
          title="Lihat siapa yang bereaksi"
        >
          <Icons.Users size={14} />
        </button>
      )}
    </div>
  );
}

/* ---- Validation used by composer helpers/tests ---- */
export function isKnownReaction(value) {
  return resolveReaction(value) !== null;
}

export default {
  CORE_REACTIONS,
  EXTRA_REACTIONS,
  REACTIONS,
  ReactionGlyph,
  ReactionSummary,
  ReactionPicker,
  ReactionBar,
  ReactionIconByName,
  resolveReaction,
  reactionLabel,
  isKnownReaction,
};
