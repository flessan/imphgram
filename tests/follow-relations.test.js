import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// The Prisma relation names decide which Follow edge backs User.followers vs
// User.following. If they are paired the wrong way every follower/following
// count in the API silently swaps, so guard the schema direction here.
const schema = readFileSync('prisma/schema.prisma', 'utf8');
const userBlock = schema.match(/model User \{[\s\S]*?\n\}/)[0];
const followBlock = schema.match(/model Follow \{[\s\S]*?\n\}/)[0];

function relationName(block, field) {
  const match = block.match(new RegExp(`^\\s*${field}\\s+[^\\n]*@relation\\("([^"]+)"`, 'm'));
  return match?.[1];
}
function relationFields(block, field) {
  const match = block.match(new RegExp(`^\\s*${field}\\s+[^\\n]*fields:\\s*\\[([^\\]]+)\\]`, 'm'));
  return match?.[1].replace(/\s+/g, '');
}

describe('follow relation direction', () => {
  it('backs User.followers with incoming edges (Follow.followingId)', () => {
    expect(relationName(userBlock, 'followers')).toBe(relationName(followBlock, 'following'));
    expect(relationFields(followBlock, 'following')).toBe('followingId');
  });

  it('backs User.following with outgoing edges (Follow.followerId)', () => {
    expect(relationName(userBlock, 'following')).toBe(relationName(followBlock, 'follower'));
    expect(relationFields(followBlock, 'follower')).toBe('followerId');
  });
});
