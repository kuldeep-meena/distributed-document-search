const redis = require('redis');
const config = require('../config');
const logger = require('../utils/logger');

class CacheService {
  constructor() {
    this.client = redis.createClient({
      socket: {
        host: config.redis.host,
        port: config.redis.port,
      },
      password: config.redis.password,
    });

    this.client.on('error', (err) => {
      logger.error('Redis error', { error: err.message });
    });

    this.client.on('connect', () => {
      logger.info('Redis connected');
    });
  }

  async initialize() {
    await this.client.connect();
  }

  async get(key) {
    try {
      const value = await this.client.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error('Cache get failed', { key, error: error.message });
      return null;
    }
  }

  async set(key, value, ttl = config.cache.ttl) {
    try {
      await this.client.setEx(key, ttl, JSON.stringify(value));
      return true;
    } catch (error) {
      logger.error('Cache set failed', { key, error: error.message });
      return false;
    }
  }

  async del(key) {
    try {
      await this.client.del(key);
      return true;
    } catch (error) {
      logger.error('Cache delete failed', { key, error: error.message });
      return false;
    }
  }

  async delPattern(pattern) {
    try {
      const keys = await this.client.keys(pattern);
      if (keys.length > 0) {
        await this.client.del(keys);
      }
      return true;
    } catch (error) {
      logger.error('Cache delete pattern failed', { pattern, error: error.message });
      return false;
    }
  }

  generateSearchKey(tenantId, query, filters, page, size) {
    const filtersHash = JSON.stringify(filters || {});
    return `search:${tenantId}:${query}:${filtersHash}:${page}:${size}`;
  }

  generateDocumentKey(tenantId, documentId) {
    return `doc:${tenantId}:${documentId}`;
  }

  generateTenantConfigKey(tenantId) {
    return `tenant_config:${tenantId}`;
  }

  async getRateLimitCount(tenantId, window) {
    const key = `rate_limit:${tenantId}:${window}`;
    try {
      const count = await this.client.get(key);
      return count ? parseInt(count, 10) : 0;
    } catch (error) {
      logger.error('Failed to get rate limit count', { key, error: error.message });
      return 0;
    }
  }

  async incrementRateLimit(tenantId, window, ttl = 60) {
    const key = `rate_limit:${tenantId}:${window}`;
    try {
      const count = await this.client.incr(key);
      if (count === 1) {
        await this.client.expire(key, ttl);
      }
      return count;
    } catch (error) {
      logger.error('Failed to increment rate limit', { key, error: error.message });
      return 0;
    }
  }

  async healthCheck() {
    try {
      const startTime = Date.now();
      await this.client.ping();
      const latency = Date.now() - startTime;
      
      return {
        status: 'up',
        latency_ms: latency,
      };
    } catch (error) {
      return {
        status: 'down',
        error: error.message,
      };
    }
  }

  async close() {
    await this.client.quit();
  }
}

module.exports = new CacheService();
