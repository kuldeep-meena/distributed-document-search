const amqp = require('amqplib');
const config = require('../config');
const logger = require('../utils/logger');

class QueueService {
  constructor() {
    this.connection = null;
    this.channel = null;
  }

  async initialize() {
    try {
      this.connection = await amqp.connect(config.rabbitmq.url);
      this.channel = await this.connection.createChannel();

      await this.channel.assertQueue(config.rabbitmq.queues.documentIndex, {
        durable: true,
      });

      await this.channel.assertQueue(config.rabbitmq.queues.bulkIndex, {
        durable: true,
      });

      await this.channel.assertQueue(config.rabbitmq.queues.analytics, {
        durable: false,
      });

      logger.info('RabbitMQ connected and queues initialized');
    } catch (error) {
      logger.error('RabbitMQ connection failed', { error: error.message });
      throw error;
    }
  }

  async publishIndexJob(tenantId, documentId, document, indexStrategy) {
    const message = {
      operation: 'index',
      tenant_id: tenantId,
      document_id: documentId,
      payload: document,
      index_strategy: indexStrategy,
      timestamp: new Date().toISOString(),
      retry_count: 0,
    };

    try {
      this.channel.sendToQueue(
        config.rabbitmq.queues.documentIndex,
        Buffer.from(JSON.stringify(message)),
        { persistent: true }
      );

      logger.info('Index job published', { tenantId, documentId });
      return true;
    } catch (error) {
      logger.error('Failed to publish index job', {
        tenantId,
        documentId,
        error: error.message,
      });
      return false;
    }
  }

  async publishAnalyticsEvent(event) {
    try {
      this.channel.sendToQueue(
        config.rabbitmq.queues.analytics,
        Buffer.from(JSON.stringify(event))
      );
    } catch (error) {
      logger.error('Failed to publish analytics event', { error: error.message });
    }
  }

  async consume(queueName, handler) {
    try {
      await this.channel.consume(
        queueName,
        async (msg) => {
          if (msg) {
            try {
              const content = JSON.parse(msg.content.toString());
              await handler(content);
              this.channel.ack(msg);
            } catch (error) {
              logger.error('Message processing failed', {
                queue: queueName,
                error: error.message,
              });
              
              const content = JSON.parse(msg.content.toString());
              if (content.retry_count < 3) {
                content.retry_count += 1;
                setTimeout(() => {
                  this.channel.sendToQueue(
                    queueName,
                    Buffer.from(JSON.stringify(content)),
                    { persistent: true }
                  );
                }, Math.pow(2, content.retry_count) * 1000);
              }
              
              this.channel.ack(msg);
            }
          }
        },
        { noAck: false }
      );

      logger.info('Consumer started', { queue: queueName });
    } catch (error) {
      logger.error('Failed to start consumer', {
        queue: queueName,
        error: error.message,
      });
      throw error;
    }
  }

  async close() {
    if (this.channel) {
      await this.channel.close();
    }
    if (this.connection) {
      await this.connection.close();
    }
  }
}

module.exports = new QueueService();
