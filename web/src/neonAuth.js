// web/src/neonAuth.js
import { createAuthClient } from '@neon/auth';
import { BetterAuthReactAdapter } from '@neon/auth/react/adapters';

// Set VITE_NEON_AUTH_URL in Cloudflare Pages (and .env.local for development).
// Keep this optional so local builds without Neon Auth configuration still boot.
const authUrl = import.meta.env.VITE_NEON_AUTH_URL;

export const authClient = authUrl
  ? createAuthClient(authUrl, { adapter: BetterAuthReactAdapter() })
  : null;
