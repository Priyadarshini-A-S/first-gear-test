// middleware/rateLimit.js
// Small in-memory fixed-window rate limiter (single-instance deployments).
// Used to slow down password guessing on /api/auth/login.

function createLimiter({ windowMs, max, message }) {
  const hits = new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key);
  }, windowMs);
  timer.unref();

  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test' && !req.headers['x-test-rate-limit']) return next();
    const key = `${req.ip}:${String(req.body?.email || '').toLowerCase()}`;
    const now = Date.now();
    const entry = hits.get(key) || { count: 0, reset: now + windowMs };
    if (entry.reset <= now) {
      entry.count = 0;
      entry.reset = now + windowMs;
    }
    entry.count += 1;
    hits.set(key, entry);
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ success: false, message, requestId: req.id });
    }
    return next();
  };
}

const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.LOGIN_RATE_LIMIT) || 10,
  message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
});

module.exports = { createLimiter, loginLimiter };
