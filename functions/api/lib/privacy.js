// functions/api/lib/privacy.js
//
// Block-aware visibility helpers. A block must hide content in both
// directions: the blocker no longer sees the blocked account, and the blocked
// account no longer sees the blocker.

/**
 * IDs whose posts/comments the viewer should not see.
 */
export async function hiddenAuthorIds(prisma, viewerId) {
  if (!viewerId) return [];
  try {
    const blocks = await prisma.block.findMany({
      where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
      select: { blockerId: true, blockedId: true },
    });
    const ids = new Set();
    for (const block of blocks) {
      if (String(block.blockerId) === String(viewerId)) ids.add(block.blockedId);
      else ids.add(block.blockerId);
    }
    return [...ids];
  } catch (error) {
    console.error('[privacy] Failed to resolve block list:', error?.message || error);
    return [];
  }
}

export async function isBlockedBetween(prisma, a, b) {
  if (!a || !b) return false;
  try {
    const block = await prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: a, blockedId: b },
          { blockerId: b, blockedId: a },
        ],
      },
      select: { id: true },
    });
    return !!block;
  } catch {
    return false;
  }
}

/**
 * Standard visibility filter for post queries.
 */
export function postVisibility(extra = {}) {
  return {
    status: 'ACTIVE',
    deletedAt: null,
    scheduleAt: null,
    ...extra,
  };
}

export default { hiddenAuthorIds, isBlockedBetween, postVisibility };
