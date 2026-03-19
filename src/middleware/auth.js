const config = require('../config');
const database = require('../services/database');
const cache = require('../services/cache');
const logger = require('../utils/logger');

async function authenticate(req, res, next) {
  try {
    const apiKey = req.headers[config.security.apiKeyHeader];
    
    if (!apiKey) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'API key is required',
      });
    }

    const cacheKey = `api_key:${apiKey}`;
    let authData = await cache.get(cacheKey);

    if (!authData) {
      authData = await database.validateApiKey(apiKey);
      
      if (!authData) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Invalid API key',
        });
      }

      await cache.set(cacheKey, authData, 300);
    }

    req.tenant = authData.tenant;
    req.tenantId = authData.tenantId;

    logger.info('Request authenticated', {
      tenantId: req.tenantId,
      path: req.path,
    });

    next();
  } catch (error) {
    logger.error('Authentication failed', { error: error.message });
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Authentication failed',
    });
  }
}

module.exports = authenticate;
