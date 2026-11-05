import React from 'react';

/* ============================================
   FACEBOOK-STYLE REACTION ICONS (SVG)
   ============================================ */

// Like - Thumbs Up
export function ReactionLike({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="20" fill="#2078F4" />
      <path d="M27 25c-.5 2-1.5 3-3 3h-5l-1 3h-2v-6h1l2-11h8c1 0 2 1 2 2.5L27 25zM14 19v9h-3a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h3z" fill="white" transform="translate(1, -1) scale(.85)" />
    </svg>
  );
}

// Love - Heart
export function ReactionLove({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="20" fill="#F33D56" />
      <path d="M20 28s-7-4.5-7-8.5c0-2.5 2-4.5 4.5-4.5 1.5 0 2.5 1 2.5 1s1-1 2.5-1c2.5 0 4.5 2 4.5 4.5 0 4-7 8.5-7 8.5z" fill="white" />
    </svg>
  );
}

// Care - Hug
export function ReactionCare({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="20" fill="#F7B928" />
      <circle cx="14" cy="15" r="2" fill="white" opacity="0.5" />
      <circle cx="26" cy="15" r="2" fill="white" opacity="0.5" />
      <path d="M20 22c1.5 0 3-.8 3-1.8 0-.3-.3-.5-.6-.3-1 .6-3.8.6-4.8 0-.3-.2-.6 0-.6.3 0 1 1.5 1.8 3 1.8z" fill="white" />
      <path d="M13 18c-1.5 1-2.5 2.5-2 3.5.5 1 1.5.8 2 0M27 18c1.5 1 2.5 2.5 2 3.5-.5 1-1.5.8-2 0" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

// Haha - Laugh
export function ReactionHaha({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="20" fill="#F7B928" />
      <circle cx="14" cy="16" r="2.5" fill="white" />
      <circle cx="26" cy="16" r="2.5" fill="white" />
      <path d="M12 23c0 3 3 6 8 6s8-3 8-6" stroke="white" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M14 23h2M24 23h2" stroke="#F7B928" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// Wow - Surprised
export function ReactionWow({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="20" fill="#F7B928" />
      <circle cx="14" cy="16" r="3" fill="white" />
      <circle cx="26" cy="16" r="3" fill="white" />
      <circle cx="14" cy="16" r="1.5" fill="#333" />
      <circle cx="26" cy="16" r="1.5" fill="#333" />
      <ellipse cx="20" cy="25" rx="4" ry="5" fill="white" />
    </svg>
  );
}

// Sad - Crying
export function ReactionSad({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="20" fill="#F7B928" />
      <circle cx="14" cy="17" r="2" fill="white" />
      <circle cx="26" cy="17" r="2" fill="white" />
      <path d="M16 27c1.5-3 6.5-3 8 0" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M13 22c.5 1.5 1 2 2 2M27 22c-.5 1.5-1 2-2 2" stroke="#1DA1F2" strokeWidth="1" strokeLinecap="round" strokeDasharray="2 2" />
    </svg>
  );
}

// Angry - Red face
export function ReactionAngry({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="20" fill="#E6492D" />
      <circle cx="14" cy="17" r="2" fill="white" />
      <circle cx="26" cy="17" r="2" fill="white" />
      <path d="M26 20c-1 3-2.5 4-6 3s-5 0-6-3" stroke="white" strokeWidth="2" strokeLinecap="round" />
      <line x1="12" y1="15" x2="16" y2="11" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="28" y1="15" x2="24" y2="11" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

// Facebook-inspired core reactions plus Unicode reactions rendered through
// the operating system's Noto Color Emoji stack where available.
export const REACTIONS = [
  { emoji: 'like', label: 'Like', Icon: ReactionLike, color: '#2078F4' },
  { emoji: 'love', label: 'Love', Icon: ReactionLove, color: '#F33D56' },
  { emoji: 'care', label: 'Care', Icon: ReactionCare, color: '#F7B928' },
  { emoji: 'haha', label: 'Haha', Icon: ReactionHaha, color: '#F7B928' },
  { emoji: 'wow', label: 'Wow', Icon: ReactionWow, color: '#F7B928' },
  { emoji: 'sad', label: 'Sad', Icon: ReactionSad, color: '#F7B928' },
  { emoji: 'angry', label: 'Angry', Icon: ReactionAngry, color: '#E6492D' },
  { emoji: '🎉', label: 'Celebrate', color: '#E7A23B' },
  { emoji: '🫶', label: 'Support', color: '#E77A9B' },
  { emoji: '👏', label: 'Applause', color: '#D9A34C' },
  { emoji: '🔥', label: 'Fire', color: '#E46C38' },
  { emoji: '🤔', label: 'Thinking', color: '#D9A34C' },
  { emoji: '🤯', label: 'Mind blown', color: '#9A78D0' },
  { emoji: '⭐', label: 'Star', color: '#D9A34C' },
  { emoji: '🥳', label: 'Party', color: '#D68AB2' },
];

export function ReactionIconByName({ name, size = 18 }) {
  const reaction = REACTIONS.find((item) => item.emoji === name);
  if (!reaction?.Icon) {
    return (
      <span className="noto-emoji-glyph" role="img" aria-label={reaction?.label || 'Emoji'} style={{ fontSize: size + 4 }}>
        {reaction?.emoji || name}
      </span>
    );
  }
  const Icon = reaction.Icon;
  return <Icon size={size + 6} />;
}
