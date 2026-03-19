const express = require('express');
const elasticsearch = require('../services/elasticsearch');
const database = require('../services/database');
const cache = require('../services/cache');
const config = require('../config');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [esHealth, dbHealth, cacheHealth] = await Promise.all([
      elasticsearch.healthCheck(),
      database.healthCheck(),
      cache.healthCheck(),
    ]);

    const allHealthy = 
      esHealth.status === 'up' &&
      dbHealth.status === 'up' &&
      cacheHealth.status === 'up';

    const status = allHealthy ? 'healthy' : 'degraded';
    const statusCode = allHealthy ? 200 : 503;

    res.status(statusCode).json({
      status,
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      dependencies: {
        elasticsearch: esHealth,
        postgresql: dbHealth,
        redis: cacheHealth,
      },
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message,
    });
  }
});

module.exports = router;
