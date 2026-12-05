// functions/api/middleware/auth.js
import { verify } from 'hono/jwt';

let jwksCache = { keys: null, expiresAt: 0 };

function decodeBase64Url(value) {
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const binary = atob(padded);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJsonSegment(value) {
    return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function getNeonJwks(env) {
    const url = env?.NEON_AUTH_JWKS_URL;
    if (!url) throw new Error('NEON_AUTH_JWKS_URL is not configured');

    if (jwksCache.keys && jwksCache.expiresAt > Date.now()) {
        return jwksCache.keys;
    }

    const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        cf: { cacheTtl: 300, cacheEverything: true },
    });

    if (!response.ok) throw new Error(`Neon Auth JWKS returned ${response.status}`);

    const document = await response.json();
    if (!Array.isArray(document?.keys) || document.keys.length === 0) {
        throw new Error('Neon Auth JWKS does not contain signing keys');
    }

    jwksCache = { keys: document.keys, expiresAt: Date.now() + 5 * 60 * 1000 };
    return jwksCache.keys;
}

async function verifyNeonAuthToken(token, env) {
    const parts = String(token).split('.');
    if (parts.length !== 3) return null;

    const header = decodeJsonSegment(parts[0]);
    if (header.alg !== 'EdDSA' || !header.kid) return null;

    const issuer = env?.NEON_AUTH_BASE_URL;
    if (!issuer) throw new Error('NEON_AUTH_BASE_URL is not configured');

    const payload = decodeJsonSegment(parts[1]);
    const now = Math.floor(Date.now() / 1000);
    const normalizedIssuer = issuer.replace(/\/+$/, '');

    let tokenIssuer = typeof payload.iss === 'string' ? payload.iss : '';
    while (tokenIssuer.endsWith('/')) tokenIssuer = tokenIssuer.slice(0, -1);
    if (tokenIssuer !== normalizedIssuer) return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= now) return null;
    if (typeof payload.nbf === 'number' && payload.nbf > now) return null;

    const jwks = await getNeonJwks(env);
    const jwk = jwks.find((key) =>
        key.kid === header.kid &&
        key.kty === 'OKP' &&
        key.crv === 'Ed25519' &&
        (!key.alg || key.alg === 'EdDSA') &&
        (!key.use || key.use === 'sig')
    );
    if (!jwk) return null;

    const cryptoKey = await crypto.subtle.importKey(
        'jwk',
        jwk,
        { name: 'Ed25519' },
        false,
        ['verify']
    );

    const verified = await crypto.subtle.verify(
        { name: 'Ed25519' },
        cryptoKey,
        decodeBase64Url(parts[2]),
        new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );

    return verified ? payload : null;
}

export const authRequired = async (c, next) => {
    // authOptional + the database identity resolver have already verified the
    // bearer token and mapped it to an application user before route handlers.
    const resolvedUserId = c.get('userId');
    if (resolvedUserId) {
        await next();
        return;
    }

    return c.json({ error: 'Token tidak valid atau telah kedaluwarsa' }, 401);
};

export const neonAuthRequired = async (c, next) => {
    if (!c.get('neonAuthId')) {
        return c.json({ error: 'Sesi Neon Auth tidak valid atau telah kedaluwarsa' }, 401);
    }
    await next();
};

export const authOptional = async (c, next) => {
    const authHeader = c.req.header('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.slice(7);

        try {
            const parts = token.split('.');
            if (parts.length !== 3) {
                await next();
                return;
            }

            const header = decodeJsonSegment(parts[0]);

            if (header.alg === 'HS256') {
                const jwtSecret = c.env?.JWT_SECRET;
                if (jwtSecret) {
                    const payload = await verify(token, jwtSecret, 'HS256');
                    if (payload.sub) c.set('userId', payload.sub);
                }
            } else if (header.alg === 'EdDSA') {
                const payload = await verifyNeonAuthToken(token, c.env);
                if (payload?.sub) c.set('neonAuthId', payload.sub);
            }
        } catch (error) {
            // Optional auth must never turn a public request into a 500.
            // Protected routes reject requests without a verified identity.
        }
    }

    await next();
};
