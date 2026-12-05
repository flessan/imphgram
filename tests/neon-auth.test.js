import { describe, it, expect, vi, afterEach } from 'vitest';
import { authOptional } from '../functions/api/middleware/auth.js';

function base64Url(value) {
  const bytes = typeof value === 'string'
    ? new TextEncoder().encode(value)
    : new Uint8Array(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function encodeJson(value) {
  return base64Url(JSON.stringify(value));
}

async function createEdDsaToken(privateKey, payload, kid) {
  const header = encodeJson({ alg: 'EdDSA', typ: 'JWT', kid });
  const body = encodeJson(payload);
  const signingInput = `${header}.${body}`;
  const signature = await crypto.subtle.sign(
    { name: 'Ed25519' },
    privateKey,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${base64Url(signature)}`;
}

describe('Neon Auth JWT verification', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('accepts a valid EdDSA token signed by the configured Neon JWKS key', async () => {
    const keyPair = await crypto.subtle.generateKey(
      { name: 'Ed25519' },
      true,
      ['sign', 'verify'],
    );
    const kid = 'neon-test-key';
    const issuer = 'https://auth.example.test/neondb/auth';
    const jwksUrl = 'https://auth.example.test/neondb/auth/.well-known/jwks.json';
    const jwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
    Object.assign(jwk, { kid, use: 'sig', alg: 'EdDSA', key_ops: ['verify'] });

    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ keys: [jwk] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )));

    const token = await createEdDsaToken(keyPair.privateKey, {
      iss: issuer,
      sub: 'neon-user-123',
      exp: Math.floor(Date.now() / 1000) + 300,
    }, kid);

    const values = new Map();
    const context = {
      req: { header: (name) => name === 'Authorization' ? `Bearer ${token}` : undefined },
      env: { NEON_AUTH_BASE_URL: issuer, NEON_AUTH_JWKS_URL: jwksUrl },
      set: (name, value) => values.set(name, value),
    };
    let continued = false;

    await authOptional(context, async () => { continued = true; });

    expect(continued).toBe(true);
    expect(values.get('neonAuthId')).toBe('neon-user-123');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid signature even when the token has a valid-looking subject', async () => {
    const keyPair = await crypto.subtle.generateKey(
      { name: 'Ed25519' },
      true,
      ['sign', 'verify'],
    );
    const kid = 'neon-invalid-signature-key';
    const issuer = 'https://auth.invalid.test/neondb/auth';
    const jwksUrl = 'https://auth.invalid.test/neondb/auth/.well-known/jwks.json';
    const jwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
    Object.assign(jwk, { kid, use: 'sig', alg: 'EdDSA', key_ops: ['verify'] });

    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ keys: [jwk] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )));

    const validToken = await createEdDsaToken(keyPair.privateKey, {
      iss: issuer,
      sub: 'must-not-be-accepted',
      exp: Math.floor(Date.now() / 1000) + 300,
    }, kid);
    const [header, payload, signature] = validToken.split('.');
    const replacement = signature.startsWith('A') ? 'B' : 'A';
    const invalidToken = `${header}.${payload}.${replacement}${signature.slice(1)}`;

    const values = new Map();
    const context = {
      req: { header: (name) => name === 'Authorization' ? `Bearer ${invalidToken}` : undefined },
      env: { NEON_AUTH_BASE_URL: issuer, NEON_AUTH_JWKS_URL: jwksUrl },
      set: (name, value) => values.set(name, value),
    };

    await authOptional(context, async () => {});

    expect(values.has('neonAuthId')).toBe(false);
  });
});
