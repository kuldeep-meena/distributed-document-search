const express = require('express');
const elasticsearch = require('../services/elasticsearch');
const cache = require('../services/cache');
const queue = require('../services/queue');
const { validate, schemas } = require('../middleware/validation');
const logger = require('../utils/logger');

const router = express.Router();

router.get('/', validate(schemas.search), async (req, res) => {
  try {
    const { q, page, size, filters } = req.query;
    const tenantId = req.tenantId;

    const cacheKey = cache.generateSearchKey(
      tenantId,
      q || '',
      filters,
      page,
      size
    );

    let results = await cache.get(cacheKey);

    if (!results) {
      const startTime = Date.now();
      
      results = await elasticsearch.search(tenantId, q, {
        page,
        size,
        filters: filters ? JSON.parse(filters) : {},
        indexStrategy: req.tenant.indexStrategy,
      });

      const searchTime = Date.now() - startTime;

      if (searchTime < 500) {
        await cache.set(cacheKey, results, 300);
      }

      logger.info('Search executed', {
        tenantId,
        query: q,
        results: results.total,
        took_ms: searchTime,
      });
    } else {
      logger.info('Search cache hit', { tenantId, query: q });
    }

    await queue.publishAnalyticsEvent({
      event: 'search.query',
      tenant_id: tenantId,
      query: q,
      results_count: results.total,
      page,
      timestamp: new Date().toISOString(),
    });

    res.json(results);
  } catch (error) {
    logger.error('Search failed', { error: error.message });
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Search failed',
    });
  }
});

module.exports = router;
