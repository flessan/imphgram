# Deployment cache and posting reliability

## Cache policy

IMPHGRAM is a Cloudflare Pages static frontend with Pages Functions under `/api`.
Keep the cache layers separate:

- `/assets/*` contains Vite fingerprinted build files. They can be cached for one year with `immutable`.
- `/index.html` and `/sw.js` must revalidate immediately so a deployment can point users at the current hashed assets and worker.
- API responses are private, dynamic data. The Hono app sends `private, no-store` headers because Cloudflare Pages `_headers` rules do not apply to Pages Functions responses.
- Workbox must never cache `/api/*`. The feed's small in-memory cache is viewer-scoped and expires after 30 seconds.
- `vite-plugin-pwa` is the only service-worker owner. Do not add another hand-written `public/sw.js`.

## Cloudflare dashboard

For the custom domain's Cache Rules, do not use "Cache Everything" for the whole application. Bypass cache for HTML/navigation, `/sw.js`, and `/api/*`. Only cache fingerprinted `/assets/*` aggressively. A broad Cache Rule can sit in front of Pages and serve an old HTML shell even after a new deployment.

## One-time browser cleanup after this deployment

The old hand-written service worker used cache-first for CSS and JavaScript. Existing installations may keep its old cache until the replacement worker activates. After the first rollout, ask affected users to:

1. Open the site in a normal browser tab, not the installed PWA window.
2. Open DevTools → Application → Service Workers and unregister the old worker if the new worker has not taken control.
3. In Application → Storage, clear the old site's Cache Storage, then reload once.
4. Reopen or reinstall the PWA after the current version has loaded.

A regular hard refresh alone may not remove a controlling service worker.

## Posting reliability

- The post API accepts an `Idempotency-Key`; retries of the same request return the already-created post instead of inserting a duplicate.
- Post creation and media-asset attachment run in one database transaction.
- Optional bookkeeping (tag counts, inline media indexing, streaks, mentions) is best-effort and cannot turn a committed post into a false publish failure.
- A lightweight per-isolate post limiter helps absorb bursts. It is not a globally shared quota: configure a Cloudflare Rate Limiting rule for `POST /api/posts` as the outer distributed protection.
- This improves resilience, but no serverless application can promise zero downtime. Monitor `/api/health` and `/api/health/db`, database limits, and storage-provider errors during launch traffic.
