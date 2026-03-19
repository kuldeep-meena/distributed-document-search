const cache = require('../services/cache');
const logger = require('../utils/logger');

async function rateLimitMiddleware(req, res, next) {
  try {
    if (!req.tenant) {
      return next();
    }

    const tenantId = req.tenantId;
    const limit = req.tenant.rateLimitRps;
    const window = Math.floor(Date.now() / 1000);

    const count = await cache.incrementRateLimit(tenantId, window, 1);

    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - count));
    res.setHeader('X-RateLimit-Reset', window + 1);

    if (count > limit) {
      logger.warn('Rate limit exceeded', {
        tenantId,
        count,
        limit,
      });

      return res.status(429).json({
        error: 'Too Many Requests',
        message: 'Rate limit exceeded',
        retry_after: 1,
      });
    }

    next();
  } catch (error) {
    logger.error('Rate limit check failed', { error: error.message });
    next();
  }
}

module.exports = rateLimitMiddleware;
