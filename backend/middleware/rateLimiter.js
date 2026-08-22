/**
 * Simple in-memory rate limiter for auth endpoints.
 * Tracks request counts per IP within a sliding window.
 */
const store = new Map();

function rateLimiter(options = {}) {
  const windowMs = options.windowMs || parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000; // 15 min
  const max = options.max || parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100;

  // Cleanup old entries every 5 minutes
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store) {
      if (now - entry.resetTime > windowMs) {
        store.delete(key);
      }
    }
  }, 300000).unref();

  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    let entry = store.get(key);

    if (!entry || now > entry.resetTime) {
      entry = { count: 0, resetTime: now + windowMs };
      store.set(key, entry);
    }

    entry.count++;

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - entry.count));
    res.setHeader('X-RateLimit-Reset', new Date(entry.resetTime).toISOString());

    if (entry.count > max) {
      return res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
          retryAfter: Math.ceil((entry.resetTime - now) / 1000)
        }
      });
    }

    next();
  };
}

module.exports = { rateLimiter };
