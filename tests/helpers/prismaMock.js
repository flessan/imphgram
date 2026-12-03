// tests/helpers/prismaMock.js
//
// A deliberately small in-memory Prisma double. It implements only the
// operations the API routes use (findMany/findFirst/findUnique/create/update/
// updateMany/delete/deleteMany/count/aggregate/createMany) plus the `where`
// operators the routes rely on (equals, in, notIn, not, contains, gte, lte,
// some, OR/AND/NOT) and `include`/`select` projection.
//
// The point is behavioural coverage of the route logic — authorization,
// validation, serialization and notification side effects — not a full Prisma
// emulator. Schema/migration correctness is covered by migrations.test.js
// against real PostgreSQL.

let idCounter = 0;
const nextId = () => `id${(++idCounter).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const MODELS = [
  'user', 'follow', 'post', 'comment', 'tag', 'repost', 'notification',
  'bookmark', 'block', 'poll', 'pollOption', 'pollVote', 'reaction',
  'commentReaction', 'mediaAsset', 'draft', 'postView', 'dailyPrompt',
];

function getPath(obj, path) {
  return path.split('.').reduce((acc, key) => (acc === undefined || acc === null ? undefined : acc[key]), obj);
}

function matchScalar(actual, expected) {
  if (expected && typeof expected === 'object' && !Array.isArray(expected) && !(expected instanceof Date)) {
    const keys = Object.keys(expected);

    if ('equals' in expected) return matchScalar(actual, expected.equals);
    if ('in' in expected) return expected.in.map(String).includes(String(actual));
    if ('notIn' in expected) return !expected.notIn.map(String).includes(String(actual));
    if ('not' in expected) return !matchScalar(actual, expected.not);
    if ('contains' in expected) {
      const haystack = String(actual ?? '');
      const needle = String(expected.contains);
      return expected.mode === 'insensitive'
        ? haystack.toLowerCase().includes(needle.toLowerCase())
        : haystack.includes(needle);
    }
    if ('startsWith' in expected) return String(actual ?? '').startsWith(String(expected.startsWith));
    if ('gte' in expected && !(actual != null && new Date(actual) >= new Date(expected.gte))) return false;
    if ('lte' in expected && !(actual != null && new Date(actual) <= new Date(expected.lte))) return false;
    if ('gt' in expected && !(actual != null && new Date(actual) > new Date(expected.gt))) return false;
    if ('lt' in expected && !(actual != null && new Date(actual) < new Date(expected.lt))) return false;

    const scalarKeys = keys.filter((key) => !['mode', 'gte', 'lte', 'gt', 'lt', 'contains', 'startsWith'].includes(key));
    if (!scalarKeys.length) return true;
    return scalarKeys.every((key) => matchScalar(actual, { [key]: expected[key] }));
  }
  if (expected instanceof Date) return actual != null && new Date(actual).getTime() === expected.getTime();
  if (expected === null) return actual === null || actual === undefined;
  return actual === expected;
}

function relationCount(value) {
  return Array.isArray(value) ? value.length : 0;
}

export function createPrismaMock(seed = {}) {
  const store = {};
  for (const model of MODELS) store[model] = [];

  for (const [model, rows] of Object.entries(seed)) {
    if (!store[model]) store[model] = [];
    store[model].push(...rows.map((row) => ({ id: row.id || nextId(), ...row })));
  }

  /** Resolve relation accessors needed by `where` clauses. */
  function resolveRelation(model, row, key) {
    switch (`${model}.${key}`) {
      case 'post.author':
        return store.user.find((user) => user.id === row.authorId);
      case 'post.tags':
        return row.tagIds ? store.tag.filter((tag) => row.tagIds.includes(tag.id)) : [];
      case 'post.likedBy':
        return store.user.filter((user) => (row.likedByIds || []).includes(user.id));
      case 'post.comments':
        return store.comment.filter((comment) => comment.postId === row.id && !comment.deletedAt);
      case 'post.reactions':
        return store.reaction.filter((reaction) => reaction.postId === row.id);
      case 'post.bookmarks':
        return store.bookmark.filter((bookmark) => bookmark.postId === row.id);
      case 'post.poll':
        return store.poll.find((poll) => poll.postId === row.id) || null;
      case 'post.quotedPost':
        return store.post.find((post) => post.id === row.quotedPostId) || null;
      case 'post.mediaAssets':
        return store.mediaAsset.filter((asset) => asset.postId === row.id);
      case 'post.reposts':
        return store.repost.filter((repost) => repost.postId === row.id);
      case 'user.reposts':
        return store.repost.filter((repost) => repost.userId === row.id);
      case 'repost.user':
        return store.user.find((user) => user.id === row.userId) || null;
      case 'repost.post':
        return store.post.find((post) => post.id === row.postId) || null;
      case 'comment.author':
        return store.user.find((user) => user.id === row.authorId);
      case 'comment.reactions':
        return store.commentReaction.filter((reaction) => reaction.commentId === row.id);
      case 'comment.post':
        return store.post.find((post) => post.id === row.postId);
      case 'reaction.user':
      case 'commentReaction.user':
        return store.user.find((user) => user.id === row.userId);
      case 'notification.sender':
        return store.user.find((user) => user.id === row.senderId) || null;
      case 'notification.post':
        return store.post.find((post) => post.id === row.postId) || null;
      case 'notification.comment':
        return store.comment.find((comment) => comment.id === row.commentId) || null;
      case 'poll.options':
        return store.pollOption.filter((option) => option.pollId === row.id);
      case 'pollOption.votes':
        return store.pollVote.filter((vote) => vote.optionId === row.id);
      case 'follow.follower':
        return store.user.find((user) => user.id === row.followerId);
      case 'follow.following':
        return store.user.find((user) => user.id === row.followingId);
      case 'bookmark.post':
        return store.post.find((post) => post.id === row.postId);
      case 'block.blocked':
        return store.user.find((user) => user.id === row.blockedId) || null;
      case 'block.blocker':
        return store.user.find((user) => user.id === row.blockerId) || null;
      case 'user.posts':
        return store.post.filter((post) => post.authorId === row.id);
      default:
        return undefined;
    }
  }

  function matchesWhere(model, row, where) {
    if (!where) return true;
    return Object.entries(where).every(([key, condition]) => {
      if (condition === undefined) return true;
      if (key === 'OR') {
        if (!Array.isArray(condition) || condition.length === 0) return true;
        return condition.some((clause) => matchesWhere(model, row, clause));
      }
      if (key === 'AND') {
        const list = Array.isArray(condition) ? condition : [condition];
        return list.every((clause) => matchesWhere(model, row, clause));
      }
      if (key === 'NOT') return !matchesWhere(model, row, condition);

      if (key === 'id' && condition && typeof condition === 'object' && !Array.isArray(condition) && 'not' in condition) {
        return row.id !== condition.not;
      }

      // Relation filters
      if (['author', 'tags', 'likedBy', 'comments', 'reactions', 'bookmarks', 'poll', 'quotedPost', 'mediaAssets', 'post', 'reposts', 'options', 'votes', 'follower', 'following', 'sender', 'user', 'posts'].includes(key)) {
        const value = resolveRelation(model, row, key);
        if (Array.isArray(value)) {
          if (condition && typeof condition === 'object' && 'some' in condition) {
            return value.some((item) => matchesWhere(guessModel(key), item, condition.some));
          }
          if (condition && typeof condition === 'object' && 'none' in condition) {
            return value.every((item) => !matchesWhere(guessModel(key), item, condition.none));
          }
          if (condition && typeof condition === 'object' && '_count' in condition) {
            return value.length > 0;
          }
          return value.length > 0;
        }
        if (value === null || value === undefined) return false;
        if (condition === true) return true;
        return matchesWhere(guessModel(key), value, condition);
      }

      return matchScalar(row[key], condition);
    });
  }

  function guessModel(relationKey) {
    const map = {
      author: 'user', tags: 'tag', likedBy: 'user', comments: 'comment',
      reactions: 'reaction', bookmarks: 'bookmark', poll: 'poll', reposts: 'repost',
      quotedPost: 'post', mediaAssets: 'mediaAsset', post: 'post',
      blocked: 'user', blocker: 'user',
      options: 'pollOption', votes: 'pollVote', follower: 'user',
      following: 'user', sender: 'user', user: 'user', posts: 'post',
    };
    return map[relationKey] || relationKey;
  }

  function applyInclude(model, row, include, select) {
    if (!row) return row;
    const out = { ...row };

    if (select && Object.keys(select).length) {
      const picked = {};
      for (const [key, value] of Object.entries(select)) {
        if (value === true) {
          if (key === '_count') continue;
          if (key in row) picked[key] = row[key];
          else {
            const related = resolveRelation(model, row, key);
            if (related !== undefined) picked[key] = related;
          }
        } else if (value && typeof value === 'object') {
          if (key === '_count') {
            const counts = {};
            for (const [countKey, flag] of Object.entries(value.select || {})) {
              if (!flag) continue;
              const relationKey = countKey === 'posts' ? 'posts' : countKey;
              const related = resolveRelation(model, row, relationKey);
              counts[countKey] = relationCount(related);
            }
            // Explicit count resolvers for relations not modelled as arrays.
            if (value.select?.followers) counts.followers = store.follow.filter((f) => f.followingId === row.id).length;
            if (value.select?.following) counts.following = store.follow.filter((f) => f.followerId === row.id).length;
            if (value.select?.posts) counts.posts = store.post.filter((p) => p.authorId === row.id).length;
            if (value.select?.comments) counts.comments = store.comment.filter((c) => c.authorId === row.id && !c.deletedAt).length;
            picked._count = counts;
          } else if (key === 'reactions' || key === 'comments' || key === 'options' || key === 'votes' || key === 'mediaAssets' || key === 'tags' || key === 'likedBy' || key === 'bookmarks' || key === 'posts' || key === 'followers' || key === 'reposts') {
            const related = resolveRelation(model, row, key) ?? (key === 'followers' ? store.follow.filter((f) => f.followingId === row.id) : undefined);
            picked[key] = Array.isArray(related)
              ? related.map((item) => applyInclude(guessModel(key), item, value.include, value.select))
              : [];
            if (value.where && Array.isArray(related)) {
              picked[key] = related
                .filter((item) => matchesWhere(guessModel(key), item, value.where))
                .map((item) => applyInclude(guessModel(key), item, value.include, value.select));
            }
          } else {
            const related = resolveRelation(model, row, key);
            picked[key] = related === undefined ? row[key] : applyInclude(guessModel(key), related, value.include, value.select);
          }
        }
      }
      return picked;
    }

    if (include) {
      for (const [key, value] of Object.entries(include)) {
        if (!value) continue;
        if (key === '_count') {
          const counts = {};
          for (const countKey of Object.keys(value.select || {})) {
            if (countKey === 'followers') counts.followers = store.follow.filter((f) => f.followingId === row.id).length;
            else if (countKey === 'following') counts.following = store.follow.filter((f) => f.followerId === row.id).length;
            else if (countKey === 'posts') counts.posts = store.post.filter((p) => p.authorId === row.id).length;
            else if (countKey === 'comments') counts.comments = store.comment.filter((c) => c.postId === row.id && !c.deletedAt).length;
            else if (countKey === 'reposts') counts.reposts = store.repost.filter((repost) => repost.postId === row.id).length;
            else counts[countKey] = 0;
          }
          out._count = counts;
          continue;
        }
        let related = resolveRelation(model, row, key);
        if (key === 'followers' && related === undefined) {
          related = store.follow.filter((f) => f.followingId === row.id);
        }
        if (key === 'following' && related === undefined) {
          related = store.follow.filter((f) => f.followerId === row.id);
        }
        if (key === 'posts' && related === undefined) {
          related = store.post.filter((p) => p.authorId === row.id);
        }
        if (key === 'comments' && (related === undefined || key === 'comments') && model === 'user') {
          related = store.comment.filter((c) => c.authorId === row.id);
        }
        if (related === undefined) continue;

        const sub = typeof value === 'object' ? value : {};
        if (Array.isArray(related)) {
          let list = related;
          if (sub.where) list = list.filter((item) => matchesWhere(guessModel(key), item, sub.where));
          const orders = sub.orderBy;
          if (orders) {
            const orderList = Array.isArray(orders) ? orders : [orders];
            list = [...list].sort((a, b) => {
              for (const order of orderList) {
                const [field, direction] = Object.entries(order)[0];
                const av = a[field];
                const bv = b[field];
                if (av === bv) continue;
                const cmp = av > bv ? 1 : -1;
                return String(direction).toLowerCase().startsWith('desc') ? -cmp : cmp;
              }
              return 0;
            });
          }
          if (typeof sub.take === 'number') list = list.slice(0, sub.take);
          if (typeof sub.skip === 'number') list = list.slice(sub.skip);
          out[key] = list.map((item) => applyInclude(guessModel(key), item, sub.include, sub.select));
        } else if (related === null) {
          out[key] = null;
        } else {
          out[key] = applyInclude(guessModel(key), related, sub.include, sub.select);
        }
      }
    }

    return out;
  }

  function sortRows(rows, orderBy) {
    if (!orderBy) return rows;
    const orders = Array.isArray(orderBy) ? orderBy : [orderBy];
    return [...rows].sort((a, b) => {
      for (const order of orders) {
        const entries = Object.entries(order);
        for (const [field, direction] of entries) {
          let av = a[field];
          let bv = b[field];
          if (field === '_count' && typeof direction === 'object') {
            const countField = Object.keys(direction._count || {})[0] || 'reactions';
            av = countField === 'comments'
              ? store.comment.filter((c) => c.postId === a.id).length
              : store.reaction.filter((r) => r.postId === a.id).length;
            bv = countField === 'comments'
              ? store.comment.filter((c) => c.postId === b.id).length
              : store.reaction.filter((r) => r.postId === b.id).length;
            direction = 'desc';
          }
          if (av === bv) continue;
          const cmp = av > bv ? 1 : -1;
          const dir = String(direction).toLowerCase();
          return dir.startsWith('desc') ? -cmp : cmp;
        }
      }
      return 0;
    });
  }

  function uniqueKeyMatches(model, row, data) {
    if (model === 'post' && data.authorId && data.idempotencyKey && row.authorId === data.authorId && row.idempotencyKey === data.idempotencyKey) return true;
    if (model === 'reaction' && row.userId === data.userId && row.postId === data.postId) return true;
    if (model === 'commentReaction' && row.userId === data.userId && row.commentId === data.commentId) return true;
    if (model === 'bookmark' && row.userId === data.userId && row.postId === data.postId) return true;
    if (model === 'block' && row.blockerId === data.blockerId && row.blockedId === data.blockedId) return true;
    if (model === 'follow' && row.followerId === data.followerId && row.followingId === data.followingId) return true;
    if (model === 'repost' && row.userId === data.userId && row.postId === data.postId) return true;
    if (model === 'pollVote' && row.userId === data.userId && row.pollId === data.pollId) return true;
    if (model === 'user' && row.username === data.username) return true;
    if (model === 'tag' && row.slug === data.slug) return true;
    if (model === 'mediaAsset' && data.url && row.url === data.url && row.postId === data.postId && row.kind === data.kind) return false;
    return false;
  }

  /**
   * Column defaults copied from prisma/schema.prisma. Without them, rows created
   * through the API would look "missing" to filters such as `isRead: false`.
   */
  const MODEL_DEFAULTS = {
    post: { status: 'ACTIVE', viewCount: 0, isAnonymous: false, isPinned: false, isSensitive: false, isEdited: false, mood: 'default', embedUrl: '' },
    comment: { status: 'ACTIVE', isAnonymous: false },
    notification: { isRead: false },
    user: { role: 'user', isBanned: false, showProvinceOnMap: false, followerCount: 0, followingCount: 0, postsCount: 0 },
    reaction: { createdAt: new Date() },
    commentReaction: { createdAt: new Date() },
    pollVote: { createdAt: new Date() },
    bookmark: { createdAt: new Date() },
    follow: { createdAt: new Date() },
    block: { createdAt: new Date() },
  };

  function create(model, args = {}) {
    const { data = {}, include, select } = args;
    const payload = { ...data };

    // Flatten nested creates the routes use.
    if (payload.tags && payload.tags.connect) {
      payload.tagIds = payload.tags.connect.map((entry) => entry.id);
      delete payload.tags;
    }
    if (payload.likedBy && payload.likedBy.connect) {
      payload.likedByIds = [].concat(payload.likedBy.connect).map((entry) => entry.id);
      delete payload.likedBy;
    }
    if (payload.poll && payload.poll.create) {
      const pollCreate = payload.poll.create;
      delete payload.poll;
      const row = {
        id: nextId(),
        postId: null,
        question: pollCreate.question || null,
        expiresAt: pollCreate.expiresAt,
        createdAt: new Date(),
      };
      store.poll.push(row);
      for (const option of pollCreate.options?.create || []) {
        store.pollOption.push({ id: nextId(), pollId: row.id, text: option.text });
      }
      payload.__pendingPollId = row.id;
    }

    const row = {
      // Mirror the Prisma schema defaults so filters such as `status: 'ACTIVE'`
      // keep matching rows created through the API during tests.
      ...(MODEL_DEFAULTS[model] || {}),
      id: payload.id || nextId(),
      createdAt: payload.createdAt || new Date(),
      updatedAt: payload.updatedAt || new Date(),
      ...payload,
    };
    delete row.__pendingPollId;

    if (payload.__pendingPollId) row.__pendingPollId = payload.__pendingPollId;
    store[model].push(row);
    if (row.__pendingPollId) {
      const poll = store.poll.find((entry) => entry.id === row.__pendingPollId);
      if (poll) poll.postId = row.id;
      delete row.__pendingPollId;
    }

    return applyInclude(model, row, include, select);
  }

  function updateRow(model, row, data) {
    const payload = { ...data };
    if (payload.tags && payload.tags.connect) {
      row.tagIds = [...(row.tagIds || []), ...payload.tags.connect.map((entry) => entry.id)];
      delete payload.tags;
    }
    if (payload.likedBy && payload.likedBy.connect) {
      const ids = new Set(row.likedByIds || []);
      ids.add(payload.likedBy.connect.id);
      row.likedByIds = [...ids];
      delete payload.likedBy;
    }
    if (payload.likedBy && payload.likedBy.disconnect) {
      row.likedByIds = (row.likedByIds || []).filter((id) => id !== payload.likedBy.disconnect.id);
      delete payload.likedBy;
    }
    if (payload.poll && payload.poll.create) {
      const pollCreate = payload.poll.create;
      delete payload.poll;
      const poll = { id: nextId(), postId: row.id, question: pollCreate.question || null, expiresAt: pollCreate.expiresAt, createdAt: new Date() };
      store.poll.push(poll);
      for (const option of pollCreate.options?.create || []) {
        store.pollOption.push({ id: nextId(), pollId: poll.id, text: option.text });
      }
    }
    for (const [key, value] of Object.entries(payload)) {
      if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        if ('increment' in value) row[key] = (row[key] || 0) + value.increment;
        else if ('decrement' in value) row[key] = (row[key] || 0) - value.decrement;
        else row[key] = value;
      } else {
        row[key] = value;
      }
    }
    row.updatedAt = new Date();
    return row;
  }

  function whereId(model, where) {
    if (!where) return null;
    if (where.id !== undefined) return where.id;
    if (model === 'reaction' && where.userId_postId) {
      const row = store.reaction.find((entry) => entry.userId === where.userId_postId.userId && entry.postId === where.userId_postId.postId);
      return row?.id ?? null;
    }
    if (model === 'commentReaction' && where.userId_commentId) {
      const row = store.commentReaction.find((entry) => entry.userId === where.userId_commentId.userId && entry.commentId === where.userId_commentId.commentId);
      return row?.id ?? null;
    }
    if (model === 'bookmark' && where.userId_postId) {
      const row = store.bookmark.find((entry) => entry.userId === where.userId_postId.userId && entry.postId === where.userId_postId.postId);
      return row?.id ?? null;
    }
    if (model === 'follow' && where.followerId_followingId) {
      const row = store.follow.find((entry) => entry.followerId === where.followerId_followingId.followerId && entry.followingId === where.followerId_followingId.followingId);
      return row?.id ?? null;
    }
    if (model === 'repost' && where.userId_postId) {
      const row = store.repost.find((entry) => entry.userId === where.userId_postId.userId && entry.postId === where.userId_postId.postId);
      return row?.id ?? null;
    }
    if (model === 'pollVote' && where.userId_pollId) {
      const row = store.pollVote.find((entry) => entry.userId === where.userId_pollId.userId && entry.pollId === where.userId_pollId.pollId);
      return row?.id ?? null;
    }
    if (model === 'block' && where.blockerId_blockedId) {
      const row = store.block.find((entry) => entry.blockerId === where.blockerId_blockedId.blockerId && entry.blockedId === where.blockerId_blockedId.blockedId);
      return row?.id ?? null;
    }
    if (where.username) return store.user.find((entry) => entry.username === where.username)?.id ?? null;
    if (where.slug) return store.tag.find((entry) => entry.slug === where.slug)?.id ?? null;
    return null;
  }

  function findRow(model, where, extra = {}) {
    const filtered = store[model].filter((row) => matchesWhere(model, row, where) && matchExtra(model, row, extra));
    return filtered[0] || null;
  }

  function matchExtra(model, row, extra) {
    if (extra.__statusIn && !extra.__statusIn.includes(row.status)) return false;
    return true;
  }

  function modelApi(model) {
    return {
      async findMany(args = {}) {
        let rows = store[model].filter((row) => matchesWhere(model, row, args.where));
        rows = sortRows(rows, args.orderBy);
        if (typeof args.skip === 'number') rows = rows.slice(args.skip);
        if (typeof args.take === 'number') rows = rows.slice(0, args.take);
        return rows.map((row) => applyInclude(model, row, args.include, args.select));
      },
      async findFirst(args = {}) {
        const rows = await this.findMany({ ...args, take: 1 });
        return rows[0] || null;
      },
      async findUnique(args = {}) {
        const id = whereId(model, args.where);
        const row = id === null || id === undefined ? null : store[model].find((entry) => entry.id === id) || null;
        if (!row) return null;
        return applyInclude(model, row, args.include, args.select);
      },
      async create(args = {}) {
        const data = args.data || {};
        if (uniqueKeyMatches(model, {}, data) === false) {
          const clash = store[model].some((row) => uniqueKeyMatches(model, row, data));
          if (clash) {
            const error = new Error('Unique constraint failed');
            error.code = 'P2002';
            throw error;
          }
        }
        return create(model, args);
      },
      async createMany(args = {}) {
        const rows = args.data || [];
        for (const data of rows) {
          store[model].push({ id: nextId(), createdAt: new Date(), updatedAt: new Date(), ...data });
        }
        return { count: rows.length };
      },
      async update(args = {}) {
        const id = whereId(model, args.where);
        const row = store[model].find((entry) => entry.id === id);
        if (!row) {
          const error = new Error('Record to update not found');
          error.code = 'P2025';
          throw error;
        }
        updateRow(model, row, args.data || {});
        return applyInclude(model, row, args.include, args.select);
      },
      async updateMany(args = {}) {
        const rows = store[model].filter((row) => matchesWhere(model, row, args.where));
        for (const row of rows) updateRow(model, row, args.data || {});
        return { count: rows.length };
      },
      async delete(args = {}) {
        const id = whereId(model, args.where);
        const index = store[model].findIndex((entry) => entry.id === id);
        if (index === -1) {
          const error = new Error('Record to delete does not exist');
          error.code = 'P2025';
          throw error;
        }
        const [row] = store[model].splice(index, 1);
        return row;
      },
      async deleteMany(args = {}) {
        const keep = [];
        let count = 0;
        for (const row of store[model]) {
          if (matchesWhere(model, row, args.where)) count += 1;
          else keep.push(row);
        }
        store[model] = keep;
        return { count };
      },
      async count(args = {}) {
        return store[model].filter((row) => matchesWhere(model, row, args.where)).length;
      },
      async aggregate(args = {}) {
        const rows = store[model].filter((row) => matchesWhere(model, row, args.where));
        const result = { _sum: {}, _avg: {}, _count: rows.length };
        for (const [field, op] of Object.entries(args._sum || {})) {
          if (!op) continue;
          result._sum[field] = rows.reduce((sum, row) => sum + (row[field] || 0), 0);
        }
        for (const [field, op] of Object.entries(args._avg || {})) {
          if (!op) continue;
          const values = rows.map((row) => row[field]).filter((value) => typeof value === 'number');
          result._avg[field] = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
        }
        return result;
      },
      async groupBy(args = {}) {
        const fields = Array.isArray(args.by) ? args.by : [];
        const rows = store[model].filter((row) => matchesWhere(model, row, args.where));
        const groups = new Map();
        for (const row of rows) {
          const key = JSON.stringify(fields.map((field) => row[field] ?? null));
          if (!groups.has(key)) groups.set(key, { values: fields.map((field) => row[field] ?? null), rows: [] });
          groups.get(key).rows.push(row);
        }
        return [...groups.values()].map((group) => ({
          ...Object.fromEntries(fields.map((field, index) => [field, group.values[index]])),
          ...(args._count ? { _count: { _all: group.rows.length } } : {}),
        }));
      },
    };
  }

  const client = {
    _store: store,
    async $queryRaw() { return [{ 1: 1 }]; },
    async $queryRawUnsafe() { return [{ 1: 1 }]; },
    async $transaction(fn) {
      return typeof fn === 'function' ? fn(client) : Promise.all(fn);
    },
    async $disconnect() {},
  };

  for (const model of MODELS) client[model] = modelApi(model);
  return client;
}

export default createPrismaMock;
