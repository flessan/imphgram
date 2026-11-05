// functions/api/lib/notificationSerializer.js
//
// Turns Notification rows into the JSON the inbox and the dropdown render.
// Kept separate from notifications.js so the writers stay free of presentation
// concerns and can be unit tested without Prisma.

import { REACTION_LABEL_LOOKUP, reactionMeta } from './reactions.js';

const REACTION_VERBS = {
  like: 'menyukai',
  love: 'menyukai',
  care: 'peduli dengan',
  haha: 'tertawa pada',
  wow: 'kagum pada',
  sad: 'sedih dengan',
  angry: 'marah pada',
  fire: 'menandai keren',
  celebrate: 'merayakan',
  support: 'mendukung',
  applause: 'bertepuk tangan untuk',
  thinking: 'merenungkan',
  mindblown: 'takjub pada',
  star: 'memberi bintang pada',
  party: 'memeriahkan',
};

function parseMeta(meta) {
  const value = String(meta || '');
  const parts = value.split(':');
  return {
    kind: parts[0] || '',
    target: parts[1] || '',
    detail: parts.slice(2).join(':'),
    raw: value,
  };
}

function reactionIdFromLabel(label) {
  if (!label) return null;
  if (REACTION_LABEL_LOOKUP.has(label)) return REACTION_LABEL_LOOKUP.get(label);
  const normalized = reactionMeta(label);
  return normalized?.id || null;
}

export function notificationToJSON(notification) {
  if (!notification) return null;

  const sender = notification.sender;
  const post = notification.post;
  const comment = notification.comment;
  const meta = parseMeta(notification.meta);
  // Older MENTION rows may predate the anonymous-post privacy guard.
  // A top-level anonymous post must never reveal its actual sender.
  const visibleSender = post?.isAnonymous && !comment ? null : sender;

  let message = '';
  let deepLink = '';
  let emoji = null;
  let target = null;

  switch (notification.type) {
    case 'LIKE':
      message = 'menyukai postingan Anda';
      deepLink = post ? `/p/${post.id}` : '';
      emoji = 'like';
      break;
    case 'REACTION': {
      const reactionId = reactionIdFromLabel(meta.detail);
      const reaction = reactionId ? reactionMeta(reactionId) : null;
      emoji = reaction?.id || null;
      const verb = REACTION_VERBS[reactionId] || 'bereaksi pada';
      target = meta.target === 'comment' ? 'komentar' : 'postingan';
      message = `${verb} ${target} Anda`;
      deepLink = post ? `/p/${post.id}${comment ? `#comment-${comment.id}` : ''}` : '';
      break;
    }
    case 'COMMENT':
      message = comment ? 'membalas komentar Anda' : 'mengomentari postingan Anda';
      deepLink = post ? `/p/${post.id}${comment ? `#comment-${comment.id}` : ''}` : '';
      break;
    case 'FOLLOW':
      message = 'mulai mengikuti Anda';
      deepLink = sender ? `/u/${sender.username}` : '';
      break;
    case 'REPOST':
      message = 'membagikan ulang postingan Anda';
      deepLink = post ? `/p/${post.id}` : '';
      break;
    case 'QUOTE':
      message = 'mengutip postingan Anda';
      deepLink = post ? `/p/${post.id}` : '';
      break;
    case 'MENTION': {
      const isNewPost = meta.raw === 'new_post';
      message = isNewPost
        ? 'membagikan postingan baru'
        : target === 'comment' || comment
          ? 'menyebut Anda dalam komentar'
          : 'menyebut Anda dalam postingan';
      deepLink = post ? `/p/${post.id}${comment ? `#comment-${comment.id}` : ''}` : '';
      break;
    }
    case 'POLL_ENDED':
      message = meta.detail ? `polling berakhir — ${meta.detail}` : 'polling Anda telah berakhir';
      deepLink = post ? `/p/${post.id}` : '';
      break;
    default:
      message = 'mengirimkan notifikasi';
  }

  return {
    id: notification.id,
    type: notification.type,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
    senderUsername: visibleSender ? visibleSender.username : null,
    senderAvatar: visibleSender ? visibleSender.avatarUrl : null,
    message,
    deepLink,
    emoji,
    isBroadcast: !visibleSender,
    refMediaPreview: null,
    sender: visibleSender
      ? {
          id: visibleSender.id,
          username: visibleSender.username,
          displayName: visibleSender.displayName || visibleSender.username,
          avatarUrl: visibleSender.avatarUrl || '',
        }
      : null,
    post: post
      ? {
          id: post.id,
          content: post.content ? post.content.slice(0, 120) : '',
          isAnonymous: post.isAnonymous,
          status: post.status,
        }
      : null,
    comment: comment ? { id: comment.id, content: (comment.content || '').slice(0, 120) } : null,
  };
}

export const NOTIFICATION_INCLUDE = {
  sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
  post: { select: { id: true, content: true, isAnonymous: true, status: true } },
  comment: { select: { id: true, content: true } },
};

export default { notificationToJSON, NOTIFICATION_INCLUDE };
