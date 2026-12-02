// functions/api/routes/users.js
import { Hono } from 'hono';
import { authRequired, authOptional } from '../middleware/auth.js';
import { uploadTelegraphMedia, deleteTelegraphMedia } from '../services/telegraphStorage.js';
import { recordMediaAsset, mediaUsage } from '../lib/media.js';
import { notify } from '../lib/notifications.js';
import { isBlockedBetween } from '../lib/privacy.js';
import { clampString, isValidHttpUrl } from '../lib/validation.js';

const usersApp = new Hono();
const INDONESIA_PROVINCES = new Set(["Aceh","Bali","Banten","Bengkulu","DKI Jakarta","Daerah Istimewa Yogyakarta","Gorontalo","Jambi","Jawa Barat","Jawa Tengah","Jawa Timur","Kalimantan Barat","Kalimantan Selatan","Kalimantan Tengah","Kalimantan Timur","Kalimantan Utara","Kepulauan Bangka Belitung","Kepulauan Riau","Lampung","Maluku","Maluku Utara","Nusa Tenggara Barat","Nusa Tenggara Timur","Papua","Papua Barat","Papua Barat Daya","Papua Pegunungan","Papua Selatan","Papua Tengah","Riau","Sulawesi Barat","Sulawesi Selatan","Sulawesi Tengah","Sulawesi Tenggara","Sulawesi Utara","Sumatera Barat","Sumatera Selatan","Sumatera Utara"]);

// Helper untuk konversi user ke JSON publik.
// Only fields the profile UI renders are exposed; e-mail/credential columns and
// moderation bookkeeping never leave the server.
function userToPublicJSON(user, currentUserId = null) {
    if (!user) return null;

    const result = {
        id: user.id,
        username: user.username,
        displayName: user.displayName || user.username,
        bio: user.bio || '',
        ...(currentUserId && currentUserId === user.id ? {
            province: user.province || '',
            showProvinceOnMap: Boolean(user.showProvinceOnMap),
        } : {}),
        avatarUrl: user.avatarUrl || '',
        bannerUrl: user.bannerUrl || '',
        followersCount: user._count?.followers || 0,
        followingCount: user._count?.following || 0,
        postsCount: user._count?.posts || 0,
        commentsCount: user._count?.comments || 0,
        githubUrl: user.githubUrl || '',
        instagramUrl: user.instagramUrl || '',
        twitterUrl: user.twitterUrl || '',
        facebookUrl: user.facebookUrl || '',
        createdAt: user.createdAt,
        role: user.role,
        isFollowing: false, // Default
        streaks: {
            current: user.currentStreak || 0,
            longest: user.longestStreak || 0
        }
    };

    // ✅ Cek isFollowing jika currentUserId diberikan
    if (currentUserId && user.followers && Array.isArray(user.followers)) {
        result.isFollowing = user.followers.some(f => f.followerId === currentUserId);
    }

    return result;
}

const PROFILE_INCLUDE = {
    _count: { select: { followers: true, following: true, posts: true, comments: true } },
    followers: { select: { followerId: true } }
};

// Follow lists only include _count, so userToPublicJSON cannot infer whether the
// viewer already follows each listed user. Resolve that in one extra query.
async function attachFollowingFlags(prisma, currentUserId, users) {
    if (!currentUserId || !users.length) return users;
    const ids = users.map((user) => user.id);
    const edges = await prisma.follow.findMany({
        where: { followerId: currentUserId, followingId: { in: ids } },
        select: { followingId: true }
    });
    const followingIds = new Set(edges.map((edge) => edge.followingId));
    return users.map((user) => ({ ...user, isFollowing: followingIds.has(user.id) }));
}

// GET /users/search - Cari user

const UPLOAD_MESSAGES = {
    file_too_large: 'Ukuran file terlalu besar.',
    unsupported_media_type: 'Format gambar tidak didukung (JPEG, PNG, WebP, GIF, AVIF).',
    telegraph_not_configured: 'Penyimpanan media belum dikonfigurasi.',
    telegraph_rate_limited: 'Penyimpanan media sedang sibuk. Coba lagi.',
    no_file: 'File tidak ditemukan.',
    empty_file: 'File kosong.'
};

async function handleProfileUpload(c, { field, prefixSegment, kind }) {
    const prisma = c.get('prisma');
    const userId = c.get('userId');
    let body;
    try {
        body = await c.req.parseBody();
    } catch {
        return c.json({ error: 'invalid_upload_request' }, 400);
    }

    const file = body['file'];
    if (!file) return c.json({ error: 'no_file', message: UPLOAD_MESSAGES.no_file }, 400);

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

    const urlField = field === 'avatar' ? 'avatarUrl' : 'bannerUrl';
    const keyField = field === 'avatar' ? 'avatarPublicId' : 'bannerPublicId';

    try {
        const media = await uploadTelegraphMedia(c.env, file, `profiles/${userId}/${prefixSegment}`, { kind });
        const updated = await prisma.user.update({
            where: { id: userId },
            data: { [urlField]: media.url, [keyField]: media.key },
            include: { _count: { select: { followers: true, following: true } } }
        });

        await recordMediaAsset(prisma, {
            userId,
            kind,
            media,
            env: c.env,
            meta: { source: `profile-${field}` }
        });

        // Old Telegraph objects are garbage collected; legacy Cloudinary ids are
        // left alone so migration can still copy them later.
        if (user[keyField] && user[keyField] !== media.key) {
            await deleteTelegraphMedia(c.env, user[keyField]).catch(() => false);
        }
        return c.json({ user: userToPublicJSON(updated), media });
    } catch (error) {
        const code = error?.code || `${field}_upload_failed`;
        return c.json(
            { error: code, message: UPLOAD_MESSAGES[code] || 'Gagal mengunggah gambar.' },
            Number.isInteger(error?.status) ? error.status : 502
        );
    }
}

// GET /users/community-stats — aggregate totals; account directory is opt-in and fetched per province.
usersApp.get('/community-stats', authOptional, async (c) => {
    const prisma = c.get('prisma');
    try {
        const [memberCount, discussionCount, grouped] = await Promise.all([
            prisma.user.count({ where: { isBanned: { not: true } } }),
            prisma.post.count({ where: { status: 'ACTIVE', deletedAt: null } }),
            prisma.user.groupBy({
                by: ['province'],
                where: { isBanned: { not: true }, province: { not: null } },
                _count: { _all: true },
            }),
        ]);
        const provinceCounts = {};
        for (const entry of grouped) {
            if (entry.province && INDONESIA_PROVINCES.has(entry.province)) {
                provinceCounts[entry.province] = entry._count?._all || 0;
            }
        }

        const result = {
            memberCount,
            discussionCount,
            activeProvinceCount: Object.values(provinceCounts).filter((count) => count > 0).length,
            provinceCounts,
        };

        const requestedProvince = c.req.query('province');
        if (requestedProvince !== undefined) {
            const province = clampString(requestedProvince, 80).trim();
            if (!INDONESIA_PROVINCES.has(province)) {
                return c.json({ error: 'Provinsi tidak dikenal.' }, 400);
            }
            const requestedPage = Number.parseInt(c.req.query('page') || '1', 10);
            const page = Number.isSafeInteger(requestedPage)
                ? Math.min(10000, Math.max(1, requestedPage))
                : 1;
            const pageSize = 30;
            const where = { province, showProvinceOnMap: true, isBanned: { not: true } };
            const [visibleMemberCount, visibleMembers] = await Promise.all([
                prisma.user.count({ where }),
                prisma.user.findMany({
                    where,
                    select: { username: true, displayName: true, avatarUrl: true },
                    orderBy: { username: 'asc' },
                    skip: (page - 1) * pageSize,
                    take: pageSize,
                }),
            ]);
            result.visibleMembers = visibleMembers.map((member) => ({
                username: member.username,
                displayName: member.displayName || member.username,
                avatarUrl: member.avatarUrl || '',
            }));
            result.visibleMemberCount = visibleMemberCount;
            result.visibleMembersHasMore = page * pageSize < visibleMemberCount;
            result.visibleMembersPage = page;
        }

        return c.json(result);
    } catch (error) {
        console.error('[users] community stats failed:', error?.message || error);
        return c.json({ error: 'Gagal memuat statistik komunitas.' }, 500);
    }
});

usersApp.get('/search', authOptional, async (c) => {
    const prisma = c.get('prisma');
    // ✅ Baca parameter 'q' atau 'search' (support keduanya)
    const query = (c.req.query('q') || c.req.query('search') || '').trim();

    let users;

    if (query) {
        // ✅ Jika ada query, search by username/displayName
        users = await prisma.user.findMany({
            where: {
                OR: [
                    { username: { contains: query, mode: 'insensitive' } },
                    { displayName: { contains: query, mode: 'insensitive' } }
                ]
            },
            include: {
                _count: { select: { followers: true, following: true } }
            },
            orderBy: {
                followers: { _count: 'desc' }  // ✅ Urutkan by followers terbanyak
            },
            take: 30
        });
    } else {
        // ✅ Jika tidak ada query, tampilkan semua user (popular first)
        users = await prisma.user.findMany({
            include: {
                _count: { select: { followers: true, following: true } }
            },
            orderBy: {
                followers: { _count: 'desc' }  // ✅ User dengan followers terbanyak di atas
            },
            take: 30
        });
    }

    return c.json({
        users: users.map(u => userToPublicJSON(u, c.get('userId')))
    });
});

// GET /users/suggested - Auto-detect suggested users berdasarkan role

usersApp.get('/suggested', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  const limit = Math.min(parseInt(c.req.query('limit')) || 10, 20);

  // Priority: dev > mod > user dengan followers terbanyak
  // Exclude current user
  const where = currentUserId
    ? { id: { not: currentUserId } }
    : {};

  const users = await prisma.user.findMany({
    where,
    orderBy: [
      // Sort by role priority (dev=1, mod=2, user=3)
      {
        role: 'asc' // 'dev' < 'mod' < 'user' secara alphabet
      },
      // Lalu by followers count (descending)
      {
        followers: {
          _count: 'desc'
        }
      },
      // Terakhir by createdAt (user lama dulu)
      {
        createdAt: 'asc'
      }
    ],
    take: limit,
    include: {
      _count: {
        select: {
          followers: true,
          following: true,
          posts: true
        }
      }
    }
  });

  // Cek status following untuk current user
  let followingIds = new Set();
  if (currentUserId && users.length > 0) {
    const follows = await prisma.follow.findMany({
      where: {
        followerId: currentUserId,
        followingId: { in: users.map(u => u.id) }
      },
      select: { followingId: true }
    });
    followingIds = new Set(follows.map(f => f.followingId));
  }

  return c.json({
    users: users.map(u => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName || u.username,
      avatarUrl: u.avatarUrl || '',
      role: u.role,
      bio: u.bio || '',
      followersCount: u._count.followers,
      followingCount: u._count.following,
      postsCount: u._count.posts,
      isFollowing: followingIds.has(u.id)
    }))
  });
});


// ============================================
// Developer-only moderation tooling (AdminPanel)
// ============================================

const devRequired = async (c, next) => {
    const prisma = c.get('prisma');
    const userId = c.get('userId');
    const currentUser = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
    if (!currentUser || currentUser.role !== 'dev') {
        return c.json({ error: 'Akses ditolak. Halaman ini hanya untuk Developer.' }, 403);
    }
    await next();
};

// GET /users/moderators — everyone with mod/dev role

usersApp.get('/moderators', authRequired, devRequired, async (c) => {
    const prisma = c.get('prisma');
    const users = await prisma.user.findMany({
        where: { role: { in: ['mod', 'dev'] } },
        orderBy: { createdAt: 'asc' },
        select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
            role: true,
            createdAt: true,
            _count: { select: { posts: true, followers: true } }
        }
    });

    return c.json({
        moderators: users.map((user) => ({
            id: user.id,
            username: user.username,
            displayName: user.displayName || user.username,
            avatarUrl: user.avatarUrl || '',
            role: user.role,
            createdAt: user.createdAt,
            postsCount: user._count?.posts || 0,
            followersCount: user._count?.followers || 0
        }))
    });
});

// GET /users/moderation-logs — recent moderation activity.
// Derived from Posts removed by moderators plus banned users, so the panel has
// real data without a second audit table.

usersApp.get('/moderation-logs', authRequired, devRequired, async (c) => {
    const prisma = c.get('prisma');
    const limit = Math.min(50, parseInt(c.req.query('limit')) || 20);

    try {
        const [removedPosts, bannedUsers] = await Promise.all([
            prisma.post.findMany({
                where: { status: 'REMOVED_BY_MOD' },
                orderBy: { removedAt: 'desc' },
                take: limit,
                include: {
                    author: { select: { id: true, username: true, displayName: true } },
                    removedBy: { select: { id: true, username: true, displayName: true, role: true } }
                }
            }),
            prisma.user.findMany({
                where: { isBanned: true },
                orderBy: { bannedAt: 'desc' },
                take: limit,
                select: { id: true, username: true, bannedAt: true, bannedBy: true, banReason: true }
            })
        ]);

        const logs = [
            ...removedPosts.map((post) => ({
                id: `post_${post.id}`,
                action: 'delete_post',
                targetType: 'post',
                targetId: post.id,
                targetPreview: (post.content || '').slice(0, 140),
                reason: post.removedReason || '',
                createdAt: post.removedAt || post.updatedAt,
                actor: post.removedBy
                    ? { username: post.removedBy.username, displayName: post.removedBy.displayName || post.removedBy.username, role: post.removedBy.role }
                    : null,
                subject: post.author
                    ? { username: post.author.username, displayName: post.author.displayName || post.author.username }
                    : null
            })),
            ...bannedUsers.map((user) => ({
                id: `ban_${user.id}`,
                action: 'suspend_user',
                targetType: 'user',
                targetId: user.id,
                targetPreview: user.username,
                reason: user.banReason || '',
                createdAt: user.bannedAt,
                actor: user.bannedBy ? { username: user.bannedBy, displayName: user.bannedBy, role: 'mod' } : null,
                subject: { username: user.username, displayName: user.username }
            }))
        ]
            .filter((log) => log.createdAt)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, limit);

        return c.json({ logs });
    } catch (error) {
        console.error('[users] moderation logs failed:', error?.message || error);
        return c.json({ error: 'Gagal memuat log moderasi' }, 500);
    }
});

// PATCH /users/:username/role — promote or demote (dev only; username or id)

usersApp.get('/me/export', authRequired, async (c) => {
    const prisma = c.get('prisma');
    const userId = c.get('userId');

    try {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                posts: {
                    select: {
                        id: true,
                        content: true,
                        embedUrl: true,
                        isEdited: true,
                        isPinned: true,
                        createdAt: true,
                        status: true
                    }
                },
                comments: {
                    select: {
                        id: true,
                        content: true,
                        postId: true,
                        createdAt: true
                    }
                },
                bookmarks: {
                    select: {
                        id: true,
                        postId: true,
                        createdAt: true
                    }
                },
                reactions: {
                    select: {
                        id: true,
                        postId: true,
                        emoji: true,
                        createdAt: true
                    }
                }
            }
        });

        if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

        const exportData = {
            profile: {
                id: user.id,
                username: user.username,
                displayName: user.displayName,
                bio: user.bio,
                avatarUrl: user.avatarUrl,
                bannerUrl: user.bannerUrl,
                githubUrl: user.githubUrl,
                instagramUrl: user.instagramUrl,
                twitterUrl: user.twitterUrl,
                facebookUrl: user.facebookUrl,
                createdAt: user.createdAt,
                role: user.role,
                streaks: {
                    current: user.currentStreak,
                    longest: user.longestStreak
                }
            },
            posts: user.posts,
            comments: user.comments,
            bookmarks: user.bookmarks,
            reactions: user.reactions,
            exportedAt: new Date().toISOString()
        };

        return c.json({ data: exportData });
    } catch (e) {
        console.error('Error exporting user data:', e);
        return c.json({ error: 'Gagal mengekspor data', details: e.message }, 500);
    }
});

// PATCH /users/me - Update profil

usersApp.patch('/me', authRequired, async (c) => {
    const prisma = c.get('prisma');
    const userId = c.get('userId');
    const body = await c.req.json();

    const { displayName, bio, province, showProvinceOnMap, githubUrl, instagramUrl, twitterUrl, facebookUrl } = body;

    const update = {};
    if (displayName !== undefined) {
        const cleaned = clampString(displayName, 50).trim();
        if (!cleaned) return c.json({ error: 'Nama tampilan tidak boleh kosong' }, 400);
        update.displayName = cleaned;
    }
    if (bio !== undefined) update.bio = clampString(bio, 280);
    if (province !== undefined) {
        const cleanedProvince = clampString(province, 80).trim();
        if (cleanedProvince && !INDONESIA_PROVINCES.has(cleanedProvince)) {
            return c.json({ error: 'Provinsi tidak dikenal.' }, 400);
        }
        update.province = cleanedProvince || null;
    }
    if (showProvinceOnMap !== undefined) {
        if (typeof showProvinceOnMap !== 'boolean') {
            return c.json({ error: 'Pilihan visibilitas peta harus berupa boolean.' }, 400);
        }
        update.showProvinceOnMap = showProvinceOnMap;
    }
    if (update.province === null) update.showProvinceOnMap = false;

    // Validasi URL sosial
    const urlFields = { githubUrl, instagramUrl, twitterUrl, facebookUrl };
    for (const [key, value] of Object.entries(urlFields)) {
        if (value !== undefined) {
            const cleaned = clampString(value, 255).trim();
            if (cleaned && !isValidHttpUrl(cleaned)) {
                return c.json({ error: `URL ${key} tidak valid` }, 400);
            }
            update[key] = cleaned;
        }
    }

    const user = await prisma.user.update({
        where: { id: userId },
        data: update,
        include: {
            _count: { select: { followers: true, following: true } }
        }
    });

    return c.json({ user: userToPublicJSON(user, userId) });
});

// POST /users/me/avatar - Upload avatar via Telegraph Cloud

usersApp.post('/me/avatar', authRequired, (c) =>
    handleProfileUpload(c, { field: 'avatar', prefixSegment: 'avatar', kind: 'avatar' })
);

// DELETE /users/me/avatar - Remove the avatar (falls back to initials)

usersApp.delete('/me/avatar', authRequired, async (c) => {
    const prisma = c.get('prisma');
    const userId = c.get('userId');
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { avatarPublicId: true } });
    if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

    if (user.avatarPublicId) await deleteTelegraphMedia(c.env, user.avatarPublicId).catch(() => false);
    const updated = await prisma.user.update({
        where: { id: userId },
        data: { avatarUrl: '', avatarPublicId: '' },
        include: { _count: { select: { followers: true, following: true } } }
    });
    return c.json({ user: userToPublicJSON(updated) });
});

// POST /users/me/banner - Upload banner via Telegraph Cloud

usersApp.post('/me/banner', authRequired, (c) =>
    handleProfileUpload(c, { field: 'banner', prefixSegment: 'banner', kind: 'banner' })
);

// DELETE /users/me/banner - Remove the banner

usersApp.delete('/me/banner', authRequired, async (c) => {
    const prisma = c.get('prisma');
    const userId = c.get('userId');
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { bannerPublicId: true } });
    if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

    if (user.bannerPublicId) await deleteTelegraphMedia(c.env, user.bannerPublicId).catch(() => false);
    const updated = await prisma.user.update({
        where: { id: userId },
        data: { bannerUrl: '', bannerPublicId: '' },
        include: { _count: { select: { followers: true, following: true } } }
    });
    return c.json({ user: userToPublicJSON(updated) });
});

// GET /users/me/media - storage usage + recent uploads

usersApp.get('/me/media', authRequired, async (c) => {
    const prisma = c.get('prisma');
    const userId = c.get('userId');
    try {
        const usage = await mediaUsage(prisma, userId);
        return c.json(usage);
    } catch (error) {
        console.error('[users] media usage failed:', error?.message || error);
        return c.json({ error: 'Gagal memuat media' }, 500);
    }
});

usersApp.delete('/me', authRequired, async (c) => {
    const prisma = c.get('prisma');
    const userId = c.get('userId');

    try {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

        // Remove Telegraph Cloud assets when the account is deleted.
        // The helper intentionally ignores legacy Cloudinary public IDs.
        if (user.avatarPublicId) await deleteTelegraphMedia(c.env, user.avatarPublicId).catch(() => false);
        if (user.bannerPublicId) await deleteTelegraphMedia(c.env, user.bannerPublicId).catch(() => false);

        // Hapus user dari database (akan cascade ke semua relasi)
        await prisma.user.delete({ where: { id: userId } });

        return c.json({ message: 'Akun berhasil dihapus permanen' });
    } catch (e) {
        console.error('Error deleting account:', e);
        return c.json({ error: 'Gagal menghapus akun', details: e.message }, 500);
    }
});

export default usersApp;

usersApp.patch('/:username/role', authRequired, devRequired, async (c) => {
    const prisma = c.get('prisma');
    const target = c.req.param('username');
    const body = await c.req.json().catch(() => ({}));
    const role = String(body.role || '');

    if (!['user', 'mod', 'dev'].includes(role)) {
        return c.json({ error: 'Role tidak valid' }, 400);
    }

    const user = await prisma.user.findFirst({
        where: { OR: [{ username: target }, { id: target }] },
        select: { id: true, username: true, role: true }
    });
    if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

    const updated = await prisma.user.update({
        where: { id: user.id },
        data: { role },
        select: { id: true, username: true, displayName: true, role: true }
    });

    return c.json({ ok: true, user: updated });
});

// GET /users/:username - Profil user

usersApp.post('/:username/follow', authRequired, async (c) => {
    const prisma = c.get('prisma');
    const userId = c.get('userId'); // ID pengikut (kamu)
    const targetUsername = c.req.param('username');

    // 1. Cari target user
    const targetUser = await prisma.user.findUnique({
        where: { username: targetUsername },
        include: { _count: { select: { followers: true } } } // Hitung followers saat ini
    });

    if (!targetUser) return c.json({ error: 'User tidak ditemukan' }, 404);
    if (targetUser.id === userId) return c.json({ error: 'Tidak bisa follow diri sendiri' }, 400);

    if (await isBlockedBetween(prisma, userId, targetUser.id)) {
        return c.json({ error: 'Tidak dapat mengikuti pengguna ini' }, 403);
    }

    // 2. Cek apakah sudah follow
    const existingFollow = await prisma.follow.findUnique({
        where: {
            followerId_followingId: {
                followerId: userId,
                followingId: targetUser.id
            }
        }
    });

    let isFollowing = false;

    if (existingFollow) {
        // Jika sudah follow -> Unfollow
        await prisma.follow.delete({
            where: {
                followerId_followingId: {
                    followerId: userId,
                    followingId: targetUser.id
                }
            }
        });
        isFollowing = false;
    } else {
        // Jika belum follow -> Follow
        await prisma.follow.create({
            data: {
                followerId: userId,
                followingId: targetUser.id
            }
        });

        // Kirim notifikasi (deduped, block-aware, never to self)
        await notify(prisma, { type: 'FOLLOW', senderId: userId, receiverId: targetUser.id });

        isFollowing = true;
    }

    // 3. Ambil data user TERBARU setelah perubahan
    const updatedUser = await prisma.user.findUnique({
        where: { id: targetUser.id },
        include: {
            _count: { select: { followers: true, following: true } }
        }
    });

    return c.json({
        ok: true,
        followed: isFollowing,
        user: {
            id: updatedUser.id,
            followersCount: updatedUser._count.followers,
            followingCount: updatedUser._count.following
        }
    });
});

// GET /users/:username/followers - Daftar followers

usersApp.get('/:username/followers', authOptional, async (c) => {
    const prisma = c.get('prisma');
    const currentUserId = c.get('userId');
    const username = c.req.param('username');
    const page = Math.max(1, parseInt(c.req.query('page')) || 1);
    const limit = 20;

    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

    const followers = await prisma.follow.findMany({
        where: { followingId: user.id },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
            follower: {
                include: {
                    _count: { select: { followers: true, following: true } }
                }
            }
        }
    });

    const totalCount = await prisma.follow.count({
        where: { followingId: user.id }
    });

    const followerUsers = await attachFollowingFlags(prisma, currentUserId, followers.map(f => userToPublicJSON(f.follower)));

    return c.json({
        followers: followerUsers,
        totalCount,
        page,
        hasMore: followers.length === limit
    });
});

// GET /users/:username/following - Daftar following

usersApp.get('/:username/following', authOptional, async (c) => {
    const prisma = c.get('prisma');
    const currentUserId = c.get('userId');
    const username = c.req.param('username');
    const page = Math.max(1, parseInt(c.req.query('page')) || 1);
    const limit = 20;

    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

    const following = await prisma.follow.findMany({
        where: { followerId: user.id },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
            following: {
                include: {
                    _count: { select: { followers: true, following: true } }
                }
            }
        }
    });

    const totalCount = await prisma.follow.count({
        where: { followerId: user.id }
    });

    const followingUsers = await attachFollowingFlags(prisma, currentUserId, following.map(f => userToPublicJSON(f.following)));

    return c.json({
        following: followingUsers,
        totalCount,
        page,
        hasMore: following.length === limit
    });
});

// GET /users/:username/followers/top - Top 5 followers untuk avatar stack

usersApp.get('/:username/followers/top', async (c) => {
    const prisma = c.get('prisma');
    const username = c.req.param('username');

    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

    const topFollowers = await prisma.follow.findMany({
        where: { followingId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
            follower: {
                select: {
                    id: true,
                    username: true,
                    displayName: true,
                    avatarUrl: true
                }
            }
        }
    });

    const totalCount = await prisma.follow.count({
        where: { followingId: user.id }
    });

    return c.json({
        topFollowers: topFollowers.map(f => ({
            id: f.follower.id,
            username: f.follower.username,
            displayName: f.follower.displayName || f.follower.username,
            avatarUrl: f.follower.avatarUrl || ''
        })),
        totalCount
    });
});

// DELETE /users/me - Hapus akun secara permanen (cascade)

usersApp.get('/:username', authOptional, async (c) => {
    const prisma = c.get('prisma');
    const currentUserId = c.get('userId');
    const username = c.req.param('username');

    try {
        // ✅ Query user dengan include followers untuk cek isFollowing
        const user = await prisma.user.findUnique({
            where: { username },
            include: PROFILE_INCLUDE
        });

        if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

        // ✅ Gunakan userToPublicJSON yang sudah ada
        const userData = userToPublicJSON(user, currentUserId);

        // ✅ Cek apakah user ini mengikuti current user (mutual follow)
        let isFollowingMe = false;
        if (currentUserId) {
            const followBack = await prisma.follow.findUnique({
                where: {
                    followerId_followingId: {
                        followerId: user.id,
                        followingId: currentUserId
                    }
                }
            });
            isFollowingMe = !!followBack;
        }

        userData.isFollowingMe = isFollowingMe;
        userData.postsCount = user._count?.posts || 0;
        userData.commentsCount = user._count?.comments || 0;
        userData.isBlocked = false;

        // Privacy: report the block in both directions so the UI can hide the
        // follow button and content instead of showing an empty shell.
        if (currentUserId && currentUserId !== user.id) {
            const block = await prisma.block.findFirst({
                where: {
                    OR: [
                        { blockerId: currentUserId, blockedId: user.id },
                        { blockerId: user.id, blockedId: currentUserId }
                    ]
                },
                select: { blockerId: true }
            });
            if (block) {
                userData.isBlocked = true;
                userData.blockedByMe = block.blockerId === currentUserId;
            }
        }

        // Media + engagement summary for the profile header.
        const [mediaCount, reactionsReceived] = await Promise.all([
            prisma.mediaAsset.count({ where: { userId: user.id } }).catch(() => 0),
            prisma.reaction.count({ where: { post: { authorId: user.id } } }).catch(() => 0)
        ]);
        userData.mediaCount = mediaCount;
        userData.reactionsReceived = reactionsReceived;

        return c.json({ user: userData });
        
    } catch (e) {
        console.error('Error fetching user profile:', e);
        return c.json({ 
            error: 'Gagal memuat profil', 
            details: e.message 
        }, 500);
    }
});

// GET /users/me/export - Ekspor data GDPR
