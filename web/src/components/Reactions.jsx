import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconUsers, IconChevronDown, IconChevronUp } from './Icons.jsx';
import { faThumbsUp, faHeart, faFire, faHandSparkles, faHandsClapping, faStar } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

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

const iconMap = { like: faThumbsUp, love: faHeart, fire: faFire, celebrate: faHandSparkles, applause: faHandsClapping, star: faStar };
const ink = '#513c36';
function Face({ children, fill = '#f3c768' }) {
  return <><circle cx="16" cy="17" r="12" fill={fill} /><circle cx="16" cy="17" r="11.5" fill="none" stroke={ink} strokeOpacity=".12" />{children}</>;
}
// Original expressive vector artwork for reactions that need more than a glyph.
export function ReactionArtwork({ kind }) {
  switch (kind) {
    case 'haha': return <Face><path d="m7 14 4-2 2 3m6 0 2-3 4 2" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round"/><path d="M9 19h14c-1 10-13 10-14 0" fill={ink}/><path d="M11 20h10l-1 3h-8z" fill="#fff8e8"/><path d="M7 17c-6 5-3 9 1 6l2-4zm18 0c6 5 3 9-1 6l-2-4z" fill="#7cc5df"/></Face>;
    case 'wow': return <Face><path d="m8 10 4-1m8 0 4 1" stroke={ink} strokeWidth="1.8" strokeLinecap="round"/><ellipse cx="11" cy="15" rx="1.6" ry="2.2" fill={ink}/><ellipse cx="21" cy="15" rx="1.6" ry="2.2" fill={ink}/><ellipse cx="16" cy="23" rx="3.4" ry="4" fill={ink}/></Face>;
    case 'sad': return <Face fill="#eec578"><path d="m8 13 4-2m8 0 4 2" stroke={ink} strokeWidth="1.8" strokeLinecap="round"/><path d="M10 17h2m8 0h2" stroke={ink} strokeWidth="2.5" strokeLinecap="round"/><path d="M12 25q4-5 8 0" fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round"/><path d="M9 18c-1 4-4 6-2 8s5-1 4-3z" fill="#72b8df"/></Face>;
    case 'angry': return <Face fill="#ec8974"><path d="m7 11 6 3m6 0 6-3" stroke={ink} strokeWidth="2.3" strokeLinecap="round"/><circle cx="11" cy="17" r="1.7" fill={ink}/><circle cx="21" cy="17" r="1.7" fill={ink}/><path d="M11 25q5-6 10 0" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round"/></Face>;
    case 'thinking': return <Face><path d="M8 11q3-3 6-1m4 2 5-2" stroke={ink} strokeWidth="1.7" strokeLinecap="round" fill="none"/><circle cx="12" cy="16" r="1.6" fill={ink}/><circle cx="21" cy="15" r="1.6" fill={ink}/><path d="m14 23 5-1" stroke={ink} strokeWidth="1.8" strokeLinecap="round"/><path d="m17 29-1-6c0-3 3-3 4 0v2h4c3 0 3 4 0 5z" fill="#f8d798" stroke={ink} strokeOpacity=".2"/></Face>;
    case 'mindblown': return <><path d="M6 12 3 6l7 2 3-7 4 6 7-4 1 8 5 2-5 4H7z" fill="#e9a078"/><path d="m9 10 2-4 4 3 4-4 2 5" fill="#fff1be"/><Face><path d="m8 16 4-2m8 0 4 2" stroke={ink} strokeWidth="1.8" strokeLinecap="round"/><circle cx="11" cy="19" r="1.6" fill={ink}/><circle cx="21" cy="19" r="1.6" fill={ink}/><ellipse cx="16" cy="25" rx="2.5" ry="2" fill={ink}/></Face></>;
    case 'party': return <Face><path d="m9 12 4-11 8 11z" fill="#ac92d4"/><path d="m11 7 6 2m-4-6 2 1" stroke="#f8d579" strokeWidth="2"/><path d="m8 17 3-1 2 2m6 0 2-2 3 1" stroke={ink} strokeWidth="1.6" fill="none" strokeLinecap="round"/><path d="M12 22q4 5 8 0" fill={ink}/><path d="m4 8 2 3m21 4 2-3M5 24l-2 2m24-2 2 3" stroke="#84bcb0" strokeWidth="2" strokeLinecap="round"/><path d="m17 24 8 3-6 2" fill="#e78d9e"/></Face>;
    case 'care': return <><circle cx="11" cy="11" r="5" fill="#f3cb88"/><circle cx="23" cy="12" r="4.5" fill="#e6b575"/><path d="M3 28v-6c0-9 14-9 16 0v6z" fill="#87b8ac"/><path d="M16 28v-6c0-8 13-8 14 0v6z" fill="#a5cdc0"/><path d="M8 21q7 7 16 0" stroke="#f3cb88" strokeWidth="5" fill="none" strokeLinecap="round"/><path d="M16 12c-5-4-7 1-4 3l4 3 4-3c3-2 1-7-4-3" fill="#e78691"/></>;
    case 'support': return <><path d="M16 8C7 0 1 10 8 16l8 7 8-7c7-6 1-16-8-8" fill="#e899ac"/><path d="m2 17 6 3 5 7-4 3-7-7zm28 0-6 3-5 7 4 3 7-7z" fill="#ecc394"/><path d="m9 21 7 3h5m2-3-7 3" stroke="#ba8c72" strokeWidth="1.3" fill="none" strokeLinecap="round"/></>;
    default: return null;
  }
}
export function ReactionGlyph({ reaction, size = 20, className = '' }) {
  const resolved = resolveReaction(reaction);
  const icon = resolved && iconMap[resolved.id];
  return <span className={`reaction-glyph reaction-${resolved?.id || 'unknown'} ${className}`} style={{ '--reaction-color': resolved?.color || 'currentColor', width: size, height: size }} role="img" aria-label={resolved?.label || String(reaction)} title={resolved?.label}>
    {icon ? <FontAwesomeIcon icon={icon} width={size * .86} height={size * .86} aria-hidden="true" />
      : resolved ? <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false"><ReactionArtwork kind={resolved.id}/></svg>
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
    <div className="reaction-picker-caption">Beri apresiasi <span>{showExtras ? '15 reaksi' : '7 reaksi'}</span></div>
    <div className="reaction-picker-row">{visible.map((reaction) => <button key={reaction.id} type="button" data-reaction-button role="menuitem" aria-pressed={current === reaction.id}
      className={`reaction-picker-item ${current === reaction.id ? 'is-current' : ''}`} onClick={(event) => { event.stopPropagation(); onPick?.(reaction.id); returnFocusRef?.current?.focus(); }}
      title={reaction.label} aria-label={reaction.label}><span className="reaction-picker-bubble"><ReactionGlyph reaction={reaction.id} size={30}/></span><span className="reaction-picker-label">{reaction.label}</span></button>)}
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
