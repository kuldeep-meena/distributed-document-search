const config = require('./config');
const logger = require('./utils/logger');
const elasticsearch = require('./services/elasticsearch');
const database = require('./services/database');
const queue = require('./services/queue');

async function processIndexJob(message) {
  const { tenant_id, document_id, payload, index_strategy } = message;

  try {
    logger.info('Processing index job', { tenant_id, document_id });

    await elasticsearch.indexDocument(
      tenant_id,
      document_id,
      payload,
      index_strategy
    );

    await database.updateDocumentStatus(
      document_id,
      'indexed',
      new Date().toISOString()
    );

    logger.info('Document indexed successfully', { tenant_id, document_id });
  } catch (error) {
    logger.error('Failed to index document', {
      tenant_id,
      document_id,
      error: error.message,
    });

    await database.updateDocumentStatus(document_id, 'failed');
    throw error;
  }
}

async function startWorker() {
  try {
    logger.info('Initializing worker services...');

    await database.initialize();
    await elasticsearch.initialize();
    await queue.initialize();

    logger.info('Starting document index consumer...');
    await queue.consume(config.rabbitmq.queues.documentIndex, processIndexJob);

    logger.info('Worker started successfully');
  } catch (error) {
    logger.error('Failed to start worker', { error: error.message });
    process.exit(1);
  }
}

process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down worker...');
  await database.close();
  await queue.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down worker...');
  await database.close();
  await queue.close();
  process.exit(0);
});

startWorker();
