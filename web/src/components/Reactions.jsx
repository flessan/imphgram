import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconUsers, IconChevronDown, IconChevronUp } from './Icons.jsx';
import { REACTION_IMAGES } from './reactionAssets.js';
import { pickerEnter } from '../utils/motion.js';

// Emoji values are a DATA compatibility contract, never a rendering choice.
// Keep every ID and stored Unicode value so existing reactions keep working.
export const CORE_REACTIONS = [
  { id: 'like', emoji: '👍', label: 'Suka', color: '#65a9f5', core: true },
  { id: 'love', emoji: '❤️', label: 'Cinta', color: '#ee748b', core: true },
  { id: 'care', emoji: '🫂', label: 'Peduli', color: '#e9b55e', core: true },
  { id: 'haha', emoji: '😂', label: 'Haha', color: '#e9b55e', core: true },
  { id: 'wow', emoji: '😮', label: 'Wow', color: '#e9b55e', core: true },
  { id: 'sad', emoji: '😢', label: 'Sedih', color: '#82b5dc', core: true },
  { id: 'angry', emoji: '😡', label: 'Marah', color: '#ec816b', core: true },
];
export const EXTRA_REACTIONS = [
  { id: 'fire', emoji: '🔥', label: 'Keren', color: '#ed9861' },
  { id: 'celebrate', emoji: '🎉', label: 'Selebrasi', color: '#d8b768' },
  { id: 'support', emoji: '🫶', label: 'Dukung', color: '#df8fa9' },
  { id: 'applause', emoji: '👏', label: 'Tepuk tangan', color: '#d9ac6c' },
  { id: 'thinking', emoji: '🤔', label: 'Merenung', color: '#d9b568' },
  { id: 'mindblown', emoji: '🤯', label: 'Takjub', color: '#b49bdf' },
  { id: 'star', emoji: '⭐', label: 'Bintang', color: '#dfb75c' },
  { id: 'party', emoji: '🥳', label: 'Pesta', color: '#c898cd' },
];
export const REACTIONS = [...CORE_REACTIONS, ...EXTRA_REACTIONS];
const BY_ID = new Map(REACTIONS.map((r) => [r.id, r]));
const BY_EMOJI = new Map(REACTIONS.map((r) => [r.emoji, r]));
const BY_LABEL = new Map(REACTIONS.map((r) => [r.label.toLowerCase(), r]));
export function resolveReaction(value) {
  if (!value) return null;
  return BY_ID.get(value) || BY_EMOJI.get(value) || BY_LABEL.get(String(value).toLowerCase()) || null;
}
export function reactionLabel(value) { return resolveReaction(value)?.label || String(value || ''); }
export function isKnownReaction(value) { return resolveReaction(value) !== null; }

/** Facebook-style artwork (MIT emoji-datasource-facebook). Unknown values fall
 * back to the user's own emoji text so user-generated content is never altered. */
export function ReactionGlyph({ reaction, size = 20, className = '', eager = false }) {
  const resolved = resolveReaction(reaction);
  const src = resolved ? REACTION_IMAGES[resolved.id] : null;
  return <span className={`reaction-glyph reaction-${resolved?.id || 'unknown'} ${className}`} style={{ '--reaction-color': resolved?.color || 'currentColor', width: size, height: size }} role="img" aria-label={resolved?.label || String(reaction)} title={resolved?.label}>
    {src
      ? <img src={src} width={size} height={size} alt="" draggable={false} loading={eager ? 'eager' : 'lazy'} decoding="async" />
      : <span className="user-emoji">{reaction}</span>}
  </span>;
}
export function ReactionIconByName({ name, size = 18 }) { return <ReactionGlyph reaction={name} size={size}/>; }
export function ReactionSummary({ reactions = [], max = 3, size = 17 }) {
  const top = useMemo(() => [...reactions].filter((r) => r.count > 0).sort((a, b) => b.count - a.count).slice(0, max), [reactions, max]);
  if (!top.length) return null;
  return <span className="reaction-summary" aria-hidden="true">{top.map((r, i) => <span key={r.emoji} className="reaction-summary-chip" style={{ zIndex: top.length - i }}><ReactionGlyph reaction={r.emoji} size={size}/></span>)}</span>;
}
export function ReactionPicker({ open, onClose, onPick, current = null, anchor = 'top', compact = false, autoFocus = false, returnFocusRef }) {
  const containerRef = useRef(null);
  const [showExtras, setShowExtras] = useState(false);
  const visible = showExtras ? REACTIONS : CORE_REACTIONS;
  useEffect(() => { if (!open) setShowExtras(false); else if (autoFocus) containerRef.current?.querySelector('[data-reaction-button]')?.focus(); }, [open, autoFocus]);
  useEffect(() => { if (open) pickerEnter(containerRef.current); }, [open, showExtras]);
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose?.(); returnFocusRef?.current?.focus(); return; }
      const buttons = [...(containerRef.current?.querySelectorAll('button') || [])];
      const index = buttons.indexOf(document.activeElement);
      let next;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % buttons.length;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = buttons.length - 1;
      if (next !== undefined) { event.preventDefault(); event.stopPropagation(); buttons[next]?.focus(); }
      if (event.key === 'Tab') onClose?.();
    };
    const onPointerDown = (event) => { if (!containerRef.current?.contains(event.target) && !returnFocusRef?.current?.contains(event.target)) onClose?.(); };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('pointerdown', onPointerDown);
    return () => { document.removeEventListener('keydown', onKeyDown, true); document.removeEventListener('pointerdown', onPointerDown); };
  }, [open, onClose, returnFocusRef]);
  if (!open) return null;
  return <div ref={containerRef} className={`reaction-picker ${anchor === 'bottom' ? 'anchor-bottom' : 'anchor-top'} ${compact ? 'compact' : ''} ${showExtras ? 'is-expanded' : ''}`} role="menu" aria-label="Pilih reaksi">
    <div className="reaction-picker-caption">Beri apresiasi <span>{showExtras ? `${REACTIONS.length} reaksi` : `${CORE_REACTIONS.length} reaksi`}</span></div>
    <div className="reaction-picker-row">{visible.map((reaction) => <button key={reaction.id} type="button" data-reaction-button role="menuitem" aria-pressed={current === reaction.id}
      className={`reaction-picker-item ${current === reaction.id ? 'is-current' : ''}`} onClick={(event) => { event.stopPropagation(); onPick?.(reaction.id); returnFocusRef?.current?.focus(); }}
      title={reaction.label} aria-label={reaction.label}><span className="reaction-picker-bubble"><ReactionGlyph reaction={reaction.id} size={32} eager/></span><span className="reaction-picker-label">{reaction.label}</span></button>)}
      <button type="button" className="reaction-picker-more" aria-expanded={showExtras} onClick={(event) => { event.stopPropagation(); setShowExtras((v) => !v); }} aria-label={showExtras ? 'Sembunyikan reaksi tambahan' : 'Reaksi lainnya'} title={showExtras ? 'Lebih sedikit' : 'Reaksi lainnya'}>{showExtras ? <IconChevronUp size={14}/> : <IconChevronDown size={14}/>}<span>{showExtras ? 'Ringkas' : 'Lainnya'}</span></button>
    </div>
  </div>;
}
export function ReactionBar({ reactions = [], onPick, onRemove, disabled = false, onShowReactors }) {
  if (!reactions?.length) return null;
  return <div className="reaction-bar" role="group" aria-label="Reaksi">{reactions.map((reaction) => {
    const meta = resolveReaction(reaction.emoji);
    const names = (reaction.reactors || []).map((user) => user.displayName || user.username).filter(Boolean);
    const title = names.length ? `${names.slice(0, 3).join(', ')}${reaction.count > names.length ? ` dan ${reaction.count - names.length} lainnya` : ''}` : `${reaction.count} reaksi`;
    return <button key={reaction.emoji} type="button" className={`reaction-pill ${reaction.reacted ? 'is-mine' : ''}`} disabled={disabled}
      onClick={(event) => { event.stopPropagation(); reaction.reacted ? onRemove?.(reaction.emoji) : onPick?.(reaction.emoji); }}
      onContextMenu={(event) => { event.preventDefault(); onShowReactors?.(reaction.emoji); }} title={`${title} · ${meta?.label || reaction.emoji}`}
      aria-label={`${meta?.label || reaction.emoji}: ${reaction.count} reaksi${reaction.reacted ? ', termasuk Anda' : ''}`}><ReactionGlyph reaction={reaction.emoji} size={18}/><span className="reaction-pill-count">{reaction.count}</span></button>;
  })}{onShowReactors && <button type="button" className="reaction-bar-detail" onClick={(event) => { event.stopPropagation(); onShowReactors(null); }} aria-label="Lihat siapa yang bereaksi" title="Lihat siapa yang bereaksi"><IconUsers size={16}/></button>}</div>;
}
export default { CORE_REACTIONS, EXTRA_REACTIONS, REACTIONS, ReactionGlyph, ReactionSummary, ReactionPicker, ReactionBar, ReactionIconByName, resolveReaction, reactionLabel, isKnownReaction };
