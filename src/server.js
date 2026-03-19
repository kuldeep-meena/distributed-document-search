const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const config = require('./config');
const logger = require('./utils/logger');

const elasticsearch = require('./services/elasticsearch');
const database = require('./services/database');
const cache = require('./services/cache');
const queue = require('./services/queue');

const authenticate = require('./middleware/auth');
const rateLimitMiddleware = require('./middleware/rateLimit');

const documentsRouter = require('./routes/documents');
const searchRouter = require('./routes/search');
const healthRouter = require('./routes/health');

const app = express();

app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.info('Request completed', {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration_ms: duration,
      tenant_id: req.tenantId,
    });
  });
  
  next();
});

app.get('/', (req, res) => {
  res.json({
    service: 'Distributed Document Search Service',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: '/api/v1/health',
      search: '/api/v1/search',
      documents: '/api/v1/documents',
    },
  });
});

app.use(`/api/${config.app.apiVersion}/health`, healthRouter);

app.use(authenticate);
app.use(rateLimitMiddleware);

app.use(`/api/${config.app.apiVersion}/documents`, documentsRouter);
app.use(`/api/${config.app.apiVersion}/search`, searchRouter);

app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: 'The requested endpoint does not exist',
  });
});

app.use((err, req, res, next) => {
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    path: req.path,
  });

  res.status(500).json({
    error: 'Internal Server Error',
    message: config.app.env === 'development' ? err.message : 'An error occurred',
  });
});

async function startServer() {
  try {
    logger.info('Initializing services...');

    await database.initialize();
    await cache.initialize();
    await elasticsearch.initialize();
    await queue.initialize();

    app.listen(config.app.port, () => {
      logger.info(`Server running on port ${config.app.port}`, {
        env: config.app.env,
        version: config.app.apiVersion,
      });
    });
  } catch (error) {
    logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
}

process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  await database.close();
  await cache.close();
  await queue.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully...');
  await database.close();
  await cache.close();
  await queue.close();
  process.exit(0);
});

startServer();

module.exports = app;
