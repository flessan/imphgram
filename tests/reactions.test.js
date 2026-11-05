import { describe, it, expect } from 'vitest';
import {
  ALL_REACTIONS,
  CORE_REACTIONS,
  normalizeReaction,
  summarizeReactions,
  reactionMeta,
} from '../functions/api/lib/reactions.js';

describe('reaction catalog', () => {
  it('exposes the seven Facebook-style core reactions plus extras', () => {
    expect(CORE_REACTIONS.map((reaction) => reaction.id)).toEqual([
      'like', 'love', 'care', 'haha', 'wow', 'sad', 'angry',
    ]);
    expect(ALL_REACTIONS.length).toBeGreaterThanOrEqual(15);
    for (const reaction of ALL_REACTIONS) {
      expect(reaction.label).toBeTruthy();
      expect(reaction.emoji).toBeTruthy();
    }
  });

  it('normalizes legacy and unicode inputs to catalog ids', () => {
    expect(normalizeReaction('like')).toBe('like');
    expect(normalizeReaction('❤️')).toBe('love');
    expect(normalizeReaction('🔥')).toBe('fire');
    expect(normalizeReaction('Cinta')).toBe('love');
    expect(normalizeReaction('  🔥  ')).toBe('fire');
  });

  it('rejects unknown or oversized values', () => {
    expect(normalizeReaction('nope')).toBeNull();
    expect(normalizeReaction('')).toBeNull();
    expect(normalizeReaction(null)).toBeNull();
    expect(normalizeReaction('x'.repeat(64))).toBeNull();
  });

  it('resolves reaction metadata by id or emoji', () => {
    expect(reactionMeta('🎉').label).toBe('Selebrasi');
    expect(reactionMeta('angry').color).toBe('#E6492D');
  });
});

describe('reaction summaries', () => {
  const rows = [
    { emoji: 'love', userId: 'u1', user: { id: 'u1', username: 'ana', displayName: 'Ana', avatarUrl: '' } },
    { emoji: '❤️', userId: 'u2', user: { id: 'u2', username: 'budi', displayName: 'Budi', avatarUrl: '' } },
    { emoji: 'fire', userId: 'u3', user: { id: 'u3', username: 'citra', displayName: 'Citra', avatarUrl: '' } },
    { emoji: 'love', userId: 'u4', user: { id: 'u4', username: 'dewi', displayName: 'Dewi', avatarUrl: '' } },
  ];

  it('groups by normalized emoji and totals correctly', () => {
    const summary = summarizeReactions(rows, 'u3');
    expect(summary.reactionCount).toBe(4);
    expect(summary.userReaction).toBe('fire');
    const love = summary.reactions.find((reaction) => reaction.emoji === 'love');
    expect(love.count).toBe(3);
    expect(love.reacted).toBe(false);
    expect(summary.reactions.find((reaction) => reaction.emoji === 'fire').reacted).toBe(true);
    expect(summary.topReactions[0]).toBe('love');
  });

  it('caps the reactor preview but keeps the full count', () => {
    const summary = summarizeReactions(rows, null, { previewLimit: 2 });
    const love = summary.reactions.find((reaction) => reaction.emoji === 'love');
    expect(love.count).toBe(3);
    expect(love.reactors).toHaveLength(2);
    expect(love.hasMoreReactors).toBe(true);
  });

  it('returns an empty summary for posts without reactions', () => {
    const summary = summarizeReactions(undefined, 'u1');
    expect(summary).toEqual({
      reactions: [], userReaction: null, reactionCount: 0, topReactions: [],
    });
  });
});
