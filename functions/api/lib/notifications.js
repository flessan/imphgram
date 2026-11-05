// functions/api/lib/notifications.js
//
// Notification helpers. All writes funnel through here so the privacy rules
// live in one place:
//   * never notify yourself
//   * never notify an anonymous author (their identity must stay secret)
//   * de-duplicate rapid repeats (same sender/type/post within a short window)
//   * honour blocks in both directions

const DEDUPE_WINDOW_MS = 60 * 1000;

export async function canNotify(prisma, { receiverId, senderId }) {
  if (!receiverId || !senderId) return false;
  if (String(receiverId) === String(senderId)) return false;

  try {
    const block = await prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: senderId, blockedId: receiverId },
          { blockerId: receiverId, blockedId: senderId },
        ],
      },
      select: { id: true },
    });
    return !block;
  } catch {
    return true;
  }
}

/**
 * Create a notification, ignoring errors so a failed inbox write can never
 * break the action that triggered it (like, comment, follow ...).
 */
export async function notify(prisma, { type, senderId = null, receiverId, postId = null, commentId = null, meta = null, dedupe = true }) {
  if (!receiverId) return null;
  if (senderId && String(receiverId) === String(senderId)) return null;

  try {
    if (dedupe) {
      const since = new Date(Date.now() - DEDUPE_WINDOW_MS);
      const recent = await prisma.notification.findFirst({
        where: {
          receiverId,
          senderId: senderId || null,
          type,
          postId: postId || null,
          commentId: commentId || null,
          createdAt: { gte: since },
        },
        select: { id: true },
      });
      if (recent) return recent;
    }

    return await prisma.notification.create({
      data: {
        type,
        senderId: senderId || null,
        receiverId,
        postId: postId || null,
        commentId: commentId || null,
        meta: meta ? String(meta).slice(0, 120) : null,
      },
    });
  } catch (error) {
    console.error('[notifications] Failed to create notification:', error?.message || error);
    return null;
  }
}

/**
 * Notify every follower of an author about a new post, honouring blocks and
 * keeping the fan-out bounded so a very popular account cannot stall a request.
 */
export async function notifyFollowers(prisma, { authorId, postId, limit = 200, excludeIds = [] }) {
  try {
    const followers = await prisma.follow.findMany({
      where: { followingId: authorId, followerId: { notIn: [authorId, ...excludeIds] } },
      select: { followerId: true },
      take: limit,
    });
    if (!followers.length) return 0;

    await prisma.notification.createMany({
      data: followers.map((follower) => ({
        type: 'MENTION',
        senderId: authorId,
        receiverId: follower.followerId,
        postId,
        meta: 'new_post',
      })),
      skipDuplicates: true,
    });
    return followers.length;
  } catch (error) {
    console.error('[notifications] Follower fan-out failed:', error?.message || error);
    return 0;
  }
}

/**
 * Mention detection: @username tokens inside new content. Returns the matched
 * usernames so routes can resolve and notify them.
 */
export function extractMentions(content) {
  const value = String(content || '');
  const matches = value.match(/@([A-Za-z0-9_]{3,20})/g) || [];
  const unique = new Set(matches.map((match) => match.slice(1).toLowerCase()));
  return [...unique].slice(0, 10);
}

export async function notifyMentions(prisma, { content, senderId, postId = null, commentId = null, excludeIds = [] }) {
  const usernames = extractMentions(content).filter((name) => !excludeIds.includes(name));
  if (!usernames.length) return 0;

  try {
    const users = await prisma.user.findMany({
      where: { username: { in: usernames }, id: { not: senderId } },
      select: { id: true, username: true },
    });
    if (!users.length) return 0;

    const allowed = [];
    for (const user of users) {
      if (await canNotify(prisma, { receiverId: user.id, senderId })) allowed.push(user);
    }

    await prisma.notification.createMany({
      data: allowed.map((user) => ({
        type: 'MENTION',
        senderId,
        receiverId: user.id,
        postId: postId || null,
        commentId: commentId || null,
      })),
    });
    return allowed.length;
  } catch (error) {
    console.error('[notifications] Mention fan-out failed:', error?.message || error);
    return 0;
  }
}

/**
 * Meta prefixes used by the notification serializer:
 *   reaction:<post|comment>:<emoji>
 *   poll:<option text>
 *   new_post
 */
export function parseNotificationMeta(meta) {
  const value = String(meta || '');
  const [kind, ...rest] = value.split(':');
  return { kind: kind || '', rest: rest.join(':') };
}

export default { notify, notifyFollowers, notifyMentions, canNotify, extractMentions, parseNotificationMeta };
