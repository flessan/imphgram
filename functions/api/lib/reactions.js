// functions/api/lib/reactions.js
//
// Canonical reaction catalog shared by posts and comments.
//
// The first seven entries are the Facebook-style "core" reactions that render
// as vector icons in the UI. The remaining entries are Unicode reactions that
// render through the operating system emoji font. Every value that shipped in
// v2 is still accepted so existing rows keep working after the upgrade.

export const CORE_REACTIONS = [
  { id: 'like', label: 'Suka', emoji: '👍', color: '#2078F4', core: true, aliases: ['👍', 'like', 'suka'] },
  { id: 'love', label: 'Cinta', emoji: '❤️', color: '#F33D56', core: true, aliases: ['❤️', 'love', 'cinta'] },
  { id: 'care', label: 'Peduli', emoji: '🫂', color: '#F7B928', core: true, aliases: ['🫂', 'care', 'peduli'] },
  { id: 'haha', label: 'Haha', emoji: '😂', color: '#F7B928', core: true, aliases: ['😂', 'haha'] },
  { id: 'wow', label: 'Wow', emoji: '😮', color: '#F7B928', core: true, aliases: ['😮', 'wow'] },
  { id: 'sad', label: 'Sedih', emoji: '😢', color: '#F7B928', core: true, aliases: ['😢', 'sad', 'sedih'] },
  { id: 'angry', label: 'Marah', emoji: '😡', color: '#E6492D', core: true, aliases: ['😡', 'angry', 'marah'] },
];

export const EXTRA_REACTIONS = [
  { id: 'fire', label: 'Keren', emoji: '🔥', color: '#E46C38', aliases: ['🔥', 'fire', 'keren'] },
  { id: 'celebrate', label: 'Selebrasi', emoji: '🎉', color: '#E7A23B', aliases: ['🎉', 'celebrate'] },
  { id: 'support', label: 'Dukung', emoji: '🫶', color: '#E77A9B', aliases: ['🫶', 'support'] },
  { id: 'applause', label: 'Tepuk tangan', emoji: '👏', color: '#D9A34C', aliases: ['👏', 'applause'] },
  { id: 'thinking', label: 'Merenung', emoji: '🤔', color: '#D9A34C', aliases: ['🤔', 'thinking'] },
  { id: 'mindblown', label: 'Takjub', emoji: '🤯', color: '#9A78D0', aliases: ['🤯', 'mindblown'] },
  { id: 'star', label: 'Bintang', emoji: '⭐', color: '#D9A34C', aliases: ['⭐', 'star'] },
  { id: 'party', label: 'Pesta', emoji: '🥳', color: '#D68AB2', aliases: ['🥳', 'party'] },
];

export const ALL_REACTIONS = [...CORE_REACTIONS, ...EXTRA_REACTIONS];

// Label -> id lookup, so notification metadata such as
// "reaction:post:Cinta" can be rendered as the original emoji again.
export const REACTION_LABEL_LOOKUP = new Map(
  ALL_REACTIONS.map((reaction) => [reaction.label, reaction.id]),
);

const LOOKUP = new Map();
for (const reaction of ALL_REACTIONS) {
  for (const alias of [reaction.id, reaction.emoji, ...(reaction.aliases || [])]) {
    LOOKUP.set(alias, reaction);
    LOOKUP.set(alias.toLowerCase(), reaction);
  }
}

/**
 * Normalize any accepted client value into the stored reaction id.
 * Returns null for values outside the catalog.
 */
export function normalizeReaction(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 32) return null;
  const match = LOOKUP.get(trimmed) || LOOKUP.get(trimmed.toLowerCase());
  return match ? match.id : null;
}

export function reactionMeta(value) {
  const id = normalizeReaction(value);
  if (!id) return null;
  return ALL_REACTIONS.find((reaction) => reaction.id === id) || null;
}

export function isValidReaction(value) {
  return normalizeReaction(value) !== null;
}

function reactorOf(reaction) {
  const user = reaction?.user;
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName || user.username,
    avatarUrl: user.avatarUrl || '',
  };
}

/**
 * Collapse raw Reaction rows into the public shape:
 * per-emoji counts, a bounded reactor preview and the caller's own reaction.
 */
export function summarizeReactions(reactions, currentUserId, { previewLimit = 8 } = {}) {
  const rows = Array.isArray(reactions) ? reactions : [];
  const groups = new Map();
  let userReaction = null;

  for (const row of rows) {
    const id = normalizeReaction(row.emoji) || String(row.emoji || '');
    if (!id) continue;

    let group = groups.get(id);
    if (!group) {
      group = { emoji: id, count: 0, reactors: [] };
      groups.set(id, group);
    }
    group.count += 1;

    const reactor = reactorOf(row);
    if (reactor && group.reactors.length < previewLimit) {
      group.reactors.push(reactor);
    }
    if (currentUserId && String(row.userId) === String(currentUserId)) {
      userReaction = id;
    }
  }

  const list = ALL_REACTIONS
    .filter((reaction) => groups.has(reaction.id))
    .map((reaction) => groups.get(reaction.id));

  // Preserve unknown-but-valid legacy values after the known catalog order.
  for (const [id, group] of groups) {
    if (!ALL_REACTIONS.some((reaction) => reaction.id === id)) list.push(group);
  }

  const total = list.reduce((sum, group) => sum + group.count, 0);

  return {
    reactions: list.map((group) => ({
      ...group,
      reactors: group.reactors,
      hasMoreReactors: group.count > group.reactors.length,
      label: reactionMeta(group.emoji)?.label || group.emoji,
      reacted: userReaction === group.emoji,
    })),
    userReaction,
    reactionCount: total,
    topReactions: list
      .slice()
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map((group) => group.emoji),
  };
}

export default { ALL_REACTIONS, CORE_REACTIONS, EXTRA_REACTIONS, normalizeReaction, isValidReaction, summarizeReactions, reactionMeta };
