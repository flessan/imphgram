// functions/api/lib/serialize.js
//
// Single source of truth for the JSON shapes the API returns. The original
// code base had four near-identical copies of `anonymizePost` (posts, feed,
// bookmarks, tags) which drifted apart; every route now imports from here so
// new fields reach all surfaces at once.

import { summarizeReactions } from './reactions.js';
import { extractInlineImages, isGifUrl } from './media.js';

export const ANONYMOUS_PSEUDONYMS = [
  'Pena Misterius', 'Siluet Malam', 'Penjelajah Sunyi', 'Gema Angin', 'Bayang Senja',
  'Bisikan Malam', 'Pembaca Sandi', 'Pemikir Bebas', 'Arwah Digital', 'Kabut Pagi',
];

const FALLBACK_AUTHOR = {
  id: 'unknown',
  username: 'unknown',
  displayName: 'User Tidak Dikenal',
  avatarUrl: '',
  bio: '',
  role: null,
};

export function publicAuthor(author) {
  if (!author) return { ...FALLBACK_AUTHOR };
  return {
    id: author.id,
    username: author.username,
    displayName: author.displayName || author.username,
    avatarUrl: author.avatarUrl || '',
    bio: author.bio || '',
    role: author.role || null,
  };
}

export function anonymousAuthor(post) {
  return {
    id: 'anonim',
    username: 'anonim',
    displayName: post.anonymousName || 'Bisikan Misterius',
    avatarUrl: '',
    bio: 'Akun anonim di IMPHGRAM.',
    role: null,
  };
}

/**
 * Prisma `include`/`select` block used for post payloads. Keeping it in one
 * place guarantees that quoted posts, polls, reactions and bookmarks are
 * loaded consistently by every endpoint.
 */
export function postInclude(currentUserId, { withReactions = true } = {}) {
  return {
    author: true,
    tags: true,
    likedBy: { select: { id: true } },
    _count: { select: { comments: true, reposts: true } },
    reposts: currentUserId ? { where: { userId: currentUserId }, select: { id: true } } : false,
    bookmarks: currentUserId ? { where: { userId: currentUserId }, select: { userId: true } } : false,
    mediaAssets: {
      select: { id: true, url: true, kind: true, contentType: true, width: true, height: true, byteSize: true, meta: true },
    },
    quotedPost: {
      include: {
        author: true,
        tags: true,
        likedBy: { select: { id: true } },
        _count: { select: { comments: true } },
        poll: { include: { options: { include: { votes: true } } } },
        reactions: withReactions ? { include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } } } : false,
      },
    },
    poll: { include: { options: { include: { votes: true } } } },
    reactions: withReactions
      ? { include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } } }
      : false,
  };
}

function serializePoll(poll, currentUserId) {
  if (!poll) return null;
  const options = Array.isArray(poll.options) ? poll.options : [];
  const totalVotes = options.reduce((sum, option) => sum + (option.votes ? option.votes.length : 0), 0);
  const userVotedOption = currentUserId
    ? options.find((option) => option.votes && option.votes.some((vote) => String(vote.userId) === String(currentUserId)))
    : null;
  const isExpired = new Date(poll.expiresAt) < new Date();

  return {
    id: poll.id,
    question: poll.question || null,
    expiresAt: poll.expiresAt,
    isExpired,
    hasVoted: !!userVotedOption,
    userVoteOptionId: userVotedOption?.id || null,
    totalVotes,
    options: options.map((option) => ({
      id: option.id,
      text: option.text,
      votesCount: option.votes ? option.votes.length : 0,
      percentage: totalVotes > 0 ? Math.round(((option.votes?.length || 0) / totalVotes) * 100) : 0,
    })),
  };
}

/**
 * Attach derived media information: inline markdown images plus the media
 * registry rows, de-duplicated by URL.
 */
function serializeMedia(post) {
  const inline = extractInlineImages(post.content).map((image) => ({
    url: image.url,
    alt: image.alt || '',
    kind: isGifUrl(image.url) ? 'GIF' : 'IMAGE',
    source: 'inline',
  }));

  const seen = new Set(inline.map((item) => item.url));
  const registered = (post.mediaAssets || [])
    .filter((asset) => asset?.url && !seen.has(asset.url) && !asset.url.includes('/avatar/') && !asset.url.includes('/banner/'))
    .map((asset) => {
      seen.add(asset.url);
      return {
        id: asset.id,
        url: asset.url,
        name: asset.meta && typeof asset.meta === 'object' && typeof asset.meta.name === 'string' ? asset.meta.name : null,
        alt: asset.meta && typeof asset.meta === 'object' && typeof asset.meta.alt === 'string' ? asset.meta.alt : '',
        kind: asset.kind === 'FILE' ? 'FILE' : asset.kind === 'GIF' ? 'GIF' : isGifUrl(asset.url) ? 'GIF' : 'IMAGE',
        contentType: asset.contentType || null,
        size: asset.byteSize || null,
        width: asset.width || null,
        height: asset.height || null,
        source: 'registry',
      };
    });

  return [...inline, ...registered];
}

export function serializePost(post, currentUserId) {
  if (!post) return null;
  const isMine = currentUserId ? String(post.authorId) === String(currentUserId) : false;
  const isBookmarked = currentUserId && post.bookmarks
    ? post.bookmarks.some((bookmark) => String(bookmark.userId) === String(currentUserId))
    : false;

  const reactionSummary = summarizeReactions(post.reactions, currentUserId);
  const media = serializeMedia(post);

  const result = {
    _id: post.id,
    id: post.id,
    content: post.content,
    embedUrl: post.embedUrl || '',
    isAnonymous: !!post.isAnonymous,
    anonymousName: post.anonymousName || '',
    mood: post.mood || 'default',
    status: post.status,
    isEdited: !!post.isEdited,
    isPinned: !!post.isPinned,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    tags: post.tags || [],
    likes: (post.likedBy || []).map((user) => user.id),
    commentsCount: post._count?.comments || 0,
    isMine,
    isBookmarked,
    viewCount: post.viewCount || 0,
    isSensitive: !!post.isSensitive,
    scheduleAt: post.scheduleAt || null,
    isRepost: !!post.isRepost,
    isReposted: !!post.reposts?.length,
    repostCount: post._count?.reposts || 0,
    author: post.isAnonymous ? anonymousAuthor(post) : publicAuthor(post.author),
    role: post.isAnonymous ? null : (post.author?.role || null),
    reactions: reactionSummary.reactions,
    userReaction: reactionSummary.userReaction,
    reactionCount: reactionSummary.reactionCount,
    topReactions: reactionSummary.topReactions,
    likesCount: reactionSummary.reactionCount,
    media,
    hasMedia: media.length > 0,
    poll: serializePoll(post.poll, currentUserId),
  };

  if (post.quotedPost) {
    if (post.quotedPost.status === 'DELETED' || post.quotedPost.status === 'REMOVED_BY_MOD') {
      result.repostOf = {
        id: post.quotedPost.id,
        status: post.quotedPost.status,
        content: '',
        author: { ...FALLBACK_AUTHOR },
      };
      // Keep both key names: older clients read `quotedPost`.
      result.quotedPost = result.repostOf;
    } else {
      result.repostOf = serializePost({ ...post.quotedPost, quotedPost: null, mediaAssets: [] }, currentUserId);
      result.quotedPost = result.repostOf;
    }
  }

  return result;
}

export function serializeCommentReactions(reactions, currentUserId) {
  return summarizeReactions(reactions, currentUserId, { previewLimit: 5 });
}

export function serializeComment(comment, currentUserId) {
  if (!comment) return null;
  const isMine = currentUserId ? String(comment.authorId) === String(currentUserId) : false;
  const canModerate = comment.__canModerate || false;
  const deleted = !!comment.deletedAt;
  const summary = serializeCommentReactions(comment.reactions, currentUserId);

  return {
    id: comment.id,
    content: deleted ? '' : comment.content,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    deletedAt: comment.deletedAt || null,
    isDeleted: deleted,
    isMine,
    canModerate,
    parentId: comment.parentId || null,
    author: deleted
      ? { id: 'deleted', username: 'deleted', displayName: 'Komentar dihapus', avatarUrl: '' }
      : {
          id: comment.author.id,
          username: comment.author.username,
          displayName: comment.author.displayName || comment.author.username,
          avatarUrl: comment.author.avatarUrl || '',
          role: comment.author.role || null,
        },
    reactions: summary.reactions,
    userReaction: summary.userReaction,
    reactionCount: summary.reactionCount,
    media: deleted ? [] : extractInlineImages(comment.content).map((image) => ({
      url: image.url,
      alt: image.alt || '',
      kind: isGifUrl(image.url) ? 'GIF' : 'IMAGE',
    })),
    hasMedia: !deleted && extractInlineImages(comment.content).length > 0,
  };
}

export const COMMENT_AUTHOR_SELECT = {
  select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
};

export const COMMENT_REACTION_INCLUDE = {
  include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
};

export const commentInclude = () => ({
  author: COMMENT_AUTHOR_SELECT,
  reactions: COMMENT_REACTION_INCLUDE,
});

export default {
  serializePost,
  serializeComment,
  postInclude,
  commentInclude,
  publicAuthor,
  anonymousAuthor,
  ANONYMOUS_PSEUDONYMS,
};
