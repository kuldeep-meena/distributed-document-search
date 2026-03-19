require('dotenv').config();

module.exports = {
  app: {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT, 10) || 3000,
    apiVersion: process.env.API_VERSION || 'v1',
  },
  
  elasticsearch: {
    node: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
    username: process.env.ELASTICSEARCH_USERNAME,
    password: process.env.ELASTICSEARCH_PASSWORD,
    indexPrefix: 'documents',
    shards: parseInt(process.env.INDEX_SHARDS, 10) || 5,
    replicas: parseInt(process.env.INDEX_REPLICAS, 10) || 1,
    refreshInterval: process.env.INDEX_REFRESH_INTERVAL || '5s',
  },
  
  postgres: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT, 10) || 5432,
    database: process.env.POSTGRES_DB || 'document_search',
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgres',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  },
  
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    db: 0,
  },
  
  rabbitmq: {
    url: process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672',
    queues: {
      documentIndex: 'document.index',
      bulkIndex: 'document.bulk_index',
      analytics: 'analytics.events',
    },
  },
  
  cache: {
    ttl: parseInt(process.env.CACHE_TTL_SECONDS, 10) || 300,
    maxSize: parseInt(process.env.CACHE_MAX_SIZE_MB, 10) || 2048,
  },
  
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 60000,
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100,
  },
  
  search: {
    maxResults: parseInt(process.env.SEARCH_MAX_RESULTS, 10) || 100,
    defaultPageSize: parseInt(process.env.SEARCH_DEFAULT_PAGE_SIZE, 10) || 20,
    timeoutMs: parseInt(process.env.SEARCH_TIMEOUT_MS, 10) || 5000,
  },
  
  security: {
    apiKeyHeader: process.env.API_KEY_HEADER || 'x-api-key',
    tenantIdHeader: process.env.TENANT_ID_HEADER || 'x-tenant-id',
  },
  
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json',
  },
};
