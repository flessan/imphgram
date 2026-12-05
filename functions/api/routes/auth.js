// functions/api/routes/auth.js
import { Hono } from 'hono';
import { sign, verify } from 'hono/jwt';
import { hashPassword as hashPasswordHelper, verifyPassword, needsPasswordUpgrade, upgradePasswordHash } from '../utils/password.js';
import { authRequired, neonAuthRequired } from '../middleware/auth.js';

const authApp = new Hono();

// Helper untuk konversi user ke JSON publik (diperbarui untuk _count)
function userToPublicJSON(user) {
    if (!user) return null;
    return {
        id: user.id,
        username: user.username,
        displayName: user.displayName || user.username,
        bio: user.bio || '',
        province: user.province || '',
        showProvinceOnMap: Boolean(user.showProvinceOnMap),
        avatarUrl: user.avatarUrl || '',
        bannerUrl: user.bannerUrl || '',
        followersCount: user._count?.followers || 0,
        followingCount: user._count?.following || 0,
        githubUrl: user.githubUrl || '',
        instagramUrl: user.instagramUrl || '',
        twitterUrl: user.twitterUrl || '',
        facebookUrl: user.facebookUrl || '',
        createdAt: user.createdAt,
        role: user.role,
        hasGoogleLogin: Boolean(user.neonAuthId)
    };
}

// Register — Turnstile sudah cukup, tanpa middleware tambahan
authApp.post('/register', async (c) => {
    const prisma = c.get('prisma');

    // Guard: pastikan konfigurasi JWT tersedia
    const jwtSecret = c.env?.JWT_SECRET;
    if (!jwtSecret) {
        console.error('[Register] JWT_SECRET not configured');
        return c.json({ error: 'Konfigurasi server belum lengkap. Hubungi admin.' }, 500);
    }

    try {
        const body = await c.req.json();
        const { username, password, displayName, turnstileToken } = body;
        const clientIp = c.req.header('CF-Connecting-IP') || 'unknown';

        // Validasi dasar
        if (!username || !password) {
            return c.json({ error: 'Username dan password wajib diisi' }, 400);
        }
        if (password.length < 8) {
            return c.json({ error: 'Password minimal 8 karakter' }, 400);
        }

        // Validasi Turnstile
        if (!turnstileToken) {
            return c.json({ error: 'Verifikasi keamanan (Turnstile) diperlukan.' }, 400);
        }

        try {
            const formData = new FormData();
            formData.append('secret', c.env.TURNSTILE_SECRET_KEY);
            formData.append('response', turnstileToken);
            formData.append('remoteip', clientIp);

            const turnstileResult = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
                body: formData,
                method: 'POST',
            });

            const outcome = await turnstileResult.json();

            if (!outcome.success) {
                return c.json({
                    error: 'Verifikasi Turnstile gagal.',
                    turnstileErrors: outcome['error-codes']
                }, 403);
            }
        } catch (err) {
            console.error('Turnstile verification error:', err);
            return c.json({ error: 'Gagal memverifikasi keamanan sistem.' }, 500);
        }

        const cleanUsername = String(username).trim().toLowerCase();
        const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
        if (!usernameRegex.test(cleanUsername)) {
            return c.json({ error: 'Username hanya boleh huruf, angka, dan underscore, dengan panjang 3-20 karakter.' }, 400);
        }

        const existing = await prisma.user.findUnique({ where: { username: cleanUsername } });
        if (existing) {
            return c.json({ error: 'Username sudah dipakai' }, 409);
        }

        const passwordHash = await hashPasswordHelper(password);
        const cleanDisplayName = displayName ? String(displayName).trim().slice(0, 50) : cleanUsername;

        const user = await prisma.user.create({
            data: {
                username: cleanUsername,
                passwordHash,
                displayName: cleanDisplayName,
            },
            include: {
                _count: { select: { followers: true, following: true } }
            }
        });

        const jwtPayload = {
            sub: user.id,
            exp: Math.floor(Date.now() / 1000) + (60 * 60 * 24 * 7)
        };
        const token = await sign(jwtPayload, jwtSecret);

        return c.json({ token, user: userToPublicJSON(user) }, 201);

    } catch (error) {
        console.error('❌ Register error:', error);
        return c.json({ error: 'Terjadi kesalahan saat registrasi. Silakan coba lagi.' }, 500);
    }
});

// Login — Turnstile opsional (frontend tidak kirim token login), tanpa middleware tambahan
authApp.post('/login', async (c) => {
    const prisma = c.get('prisma');

    // Guard: pastikan konfigurasi JWT tersedia
    const jwtSecret = c.env?.JWT_SECRET;
    if (!jwtSecret) {
        console.error('[Login] JWT_SECRET not configured');
        return c.json({ error: 'Konfigurasi server belum lengkap. Hubungi admin.' }, 500);
    }

    try {
        const { username, password } = await c.req.json();

        if (!username || !password) {
            return c.json({ error: 'Username dan password wajib diisi' }, 400);
        }

        const cleanUsername = String(username).trim().toLowerCase();

        const user = await prisma.user.findUnique({
            where: { username: cleanUsername },
            include: {
                _count: { select: { followers: true, following: true } }
            }
        });

        if (!user) {
            // ⏱ Subtle delay — bukan block, hanya perlambat brute force
            await new Promise(r => setTimeout(r, 800 + Math.random() * 400));
            return c.json({ error: 'Username atau password salah' }, 401);
        }

        // Verifikasi password
        const isPasswordValid = await verifyPassword(password, user.passwordHash);
        if (!isPasswordValid) {
            // ⏱ Subtle delay — bukan block, hanya perlambat brute force
            await new Promise(r => setTimeout(r, 800 + Math.random() * 400));
            return c.json({ error: 'Username atau password salah' }, 401);
        }

        // ⚡ AUTO-UPGRADE: Upgrade password lama ke PBKDF2
        if (await needsPasswordUpgrade(user.passwordHash)) {
            console.log(`🔄 Upgrading password for user: ${cleanUsername}`);
            const newHash = await upgradePasswordHash(password);
            await prisma.user.update({
                where: { id: user.id },
                data: { passwordHash: newHash }
            });
        }

        const jwtPayload = { sub: user.id, exp: Math.floor(Date.now() / 1000) + (60 * 60 * 24 * 7) };
        const token = await sign(jwtPayload, jwtSecret);

        return c.json({ token, user: userToPublicJSON(user) });

    } catch (error) {
        console.error('❌ Login error:', error);
        return c.json({ error: 'Terjadi kesalahan saat login. Silakan coba lagi.' }, 500);
    }
});

// Me
authApp.get('/me', authRequired, async (c) => {
    const prisma = c.get('prisma');
    const userId = c.get('userId');

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            _count: { select: { followers: true, following: true } }
        }
    });

    if (!user) {
        return c.json({ error: 'User tidak ditemukan' }, 404);
    }

    return c.json({ user: userToPublicJSON(user) });
});


/**
 * Return the local IMPHGRAM account associated with a verified Neon identity.
 * Email addresses and Google profile names are deliberately not copied to the
 * public profile or used for automatic account linking.
 */
authApp.get('/neon/session', neonAuthRequired, async (c) => {
    const prisma = c.get('prisma');
    const neonAuthId = c.get('neonAuthId');
    const user = await prisma.user.findUnique({
        where: { neonAuthId },
        include: {
            _count: { select: { followers: true, following: true } }
        }
    });

    if (!user) return c.json({ needsProfile: true });
    if (user.isBanned) return c.json({ error: 'Akun Anda ditangguhkan.' }, 403);
    return c.json({ user: userToPublicJSON(user) });
});

/**
 * Link Google to an existing account only after the signed-in user explicitly
 * starts the flow from Settings. The old app token proves which local account
 * is being linked; matching email addresses are never used as proof.
 */
authApp.post('/neon/link', neonAuthRequired, async (c) => {
    const prisma = c.get('prisma');
    const jwtSecret = c.env?.JWT_SECRET;
    const appToken = c.req.header('X-App-Token');
    const neonAuthId = c.get('neonAuthId');

    if (!jwtSecret || !appToken) {
        return c.json({ error: 'Sesi akun lama tidak ditemukan. Masuk kembali lalu coba lagi.' }, 401);
    }

    let appPayload;
    try {
        appPayload = await verify(appToken, jwtSecret, 'HS256');
    } catch {
        return c.json({ error: 'Sesi akun lama tidak valid atau telah kedaluwarsa.' }, 401);
    }

    if (!appPayload.sub) return c.json({ error: 'Sesi akun lama tidak valid.' }, 401);

    try {
        const [user, linkedUser] = await Promise.all([
            prisma.user.findUnique({
                where: { id: appPayload.sub },
                include: { _count: { select: { followers: true, following: true } } }
            }),
            prisma.user.findUnique({ where: { neonAuthId }, select: { id: true } })
        ]);

        if (!user) return c.json({ error: 'Akun IMPHGRAM tidak ditemukan.' }, 404);
        if (user.isBanned) return c.json({ error: 'Akun Anda ditangguhkan.' }, 403);
        if (linkedUser && linkedUser.id !== user.id) {
            return c.json({ error: 'Akun Google ini sudah terhubung ke akun IMPHGRAM lain.' }, 409);
        }
        if (user.neonAuthId && user.neonAuthId !== neonAuthId) {
            return c.json({ error: 'Akun IMPHGRAM ini sudah terhubung ke akun Google lain.' }, 409);
        }

        const updated = user.neonAuthId === neonAuthId
            ? user
            : await prisma.user.update({
                where: { id: user.id },
                data: { neonAuthId },
                include: { _count: { select: { followers: true, following: true } } }
            });

        return c.json({ user: userToPublicJSON(updated) });
    } catch (error) {
        if (error?.code === 'P2002') {
            return c.json({ error: 'Akun Google atau akun IMPHGRAM sudah terhubung ke identitas lain.' }, 409);
        }
        console.error('[Auth] Neon account linking error:', error);
        return c.json({ error: 'Gagal menghubungkan akun Google. Silakan coba lagi.' }, 500);
    }
});

/**
 * Create a local profile for a new Neon Auth user. The user chooses the public
 * username; Google email/name are not copied into IMPHGRAM's public data.
 */
authApp.post('/neon/complete', neonAuthRequired, async (c) => {
    const prisma = c.get('prisma');
    const neonAuthId = c.get('neonAuthId');

    try {
        const existingIdentity = await prisma.user.findUnique({
            where: { neonAuthId },
            include: { _count: { select: { followers: true, following: true } } }
        });
        if (existingIdentity) return c.json({ user: userToPublicJSON(existingIdentity) });

        const body = await c.req.json();
        const cleanUsername = String(body?.username || '').trim().toLowerCase();
        const cleanDisplayName = body?.displayName
            ? String(body.displayName).trim().slice(0, 50)
            : cleanUsername;

        if (!/^[a-zA-Z0-9_]{3,20}$/.test(cleanUsername)) {
            return c.json({ error: 'Username hanya boleh huruf, angka, dan underscore, dengan panjang 3-20 karakter.' }, 400);
        }

        const existingUsername = await prisma.user.findUnique({ where: { username: cleanUsername } });
        if (existingUsername) return c.json({ error: 'Username sudah dipakai.' }, 409);

        // User.passwordHash remains required for legacy schema compatibility.
        // This random secret is never shown or used as a login credential.
        const inaccessiblePassword = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
        const passwordHash = await hashPasswordHelper(inaccessiblePassword);

        const user = await prisma.user.create({
            data: {
                username: cleanUsername,
                displayName: cleanDisplayName || cleanUsername,
                passwordHash,
                neonAuthId,
            },
            include: {
                _count: { select: { followers: true, following: true } }
            }
        });

        return c.json({ user: userToPublicJSON(user) }, 201);
    } catch (error) {
        if (error?.code === 'P2002') {
            return c.json({ error: 'Username sudah dipakai atau identitas Google sudah digunakan.' }, 409);
        }
        console.error('[Auth] Neon profile completion error:', error);
        return c.json({ error: 'Gagal membuat profil IMPHGRAM. Silakan coba lagi.' }, 500);
    }
});

export default authApp;