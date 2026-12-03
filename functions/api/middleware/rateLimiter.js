// functions/api/middleware/rateLimiter.js

// In-memory store (per-isolate, resets on cold start)
const rateLimitStore = new Map();
const MAX_RATE_LIMIT_KEYS = 10_000;
let totalRequests = 0;

// Cleanup function - dipanggil di dalam handler, bukan global scope
function cleanupExpired(now = Date.now()) {
  for (const [key, data] of rateLimitStore.entries()) {
    if (now > data.resetTime) rateLimitStore.delete(key);
  }
}

// Rate limiter middleware factory
export function rateLimiter(options = {}) {
  const {
    windowMs = 60 * 1000,
    maxRequests = 150,
    authMaxRequests,       // NEW: higher limit for authenticated users
    keyGenerator = (c) => {
      // PRIORITY: authenticated user → userId, else IP
      const userId = c.get('userId');
      if (userId) return `user:${userId}`;
      
      return c.req.header('CF-Connecting-IP') ||
        c.req.header('X-Forwarded-For') ||
        'unknown';
    }
  } = options;

  return async (c, next) => {
    const now = Date.now();
    totalRequests += 1;
    if (totalRequests % 128 === 0 || rateLimitStore.size >= MAX_RATE_LIMIT_KEYS) {
      cleanupExpired(now);
    }

    const key = keyGenerator(c);
    const userId = c.get('userId');
    const effectiveMax = userId && authMaxRequests ? authMaxRequests : maxRequests;

    let record = rateLimitStore.get(key);

    if (!record || now > record.resetTime) {
      // Keep per-isolate memory bounded under high-cardinality IP traffic.
      if (rateLimitStore.size >= MAX_RATE_LIMIT_KEYS) {
        const oldestKey = rateLimitStore.keys().next().value;
        if (oldestKey !== undefined) rateLimitStore.delete(oldestKey);
      }
      record = {
        count: 1,
        resetTime: now + windowMs
      };
      rateLimitStore.set(key, record);
    } else {
      // Increment existing record
      record.count++;
    }

    // Set rate limit headers. Use the effective limit so authenticated users
    // actually receive the larger quota configured by authMaxRequests.
    c.header('X-RateLimit-Limit', effectiveMax.toString());
    c.header('X-RateLimit-Remaining', Math.max(0, effectiveMax - record.count).toString());
    c.header('X-RateLimit-Reset', Math.ceil(record.resetTime / 1000).toString());

    // Check if limit exceeded
    if (record.count > effectiveMax) {
      const retryAfter = Math.ceil((record.resetTime - now) / 1000);
      c.header('Retry-After', retryAfter.toString());
      return c.json(
        {
          error: 'Too many requests',
          retryAfter
        },
        429
      );
    }

    await next();
  };
}

// Pre-configured rate limiters
export const globalRateLimiter = rateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 100
});

export const authRateLimiter = rateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 15
});

export const apiRateLimiter = rateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 60
});