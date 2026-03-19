const { Client } = require('@elastic/elasticsearch');
const config = require('../config');
const logger = require('../utils/logger');

class ElasticsearchService {
  constructor() {
    this.client = new Client({
      node: config.elasticsearch.node,
      auth: config.elasticsearch.username
        ? {
            username: config.elasticsearch.username,
            password: config.elasticsearch.password,
          }
        : undefined,
    });
  }

  async initialize() {
    try {
      const health = await this.client.cluster.health();
      logger.info('Elasticsearch connected', { status: health.status });
    } catch (error) {
      logger.error('Elasticsearch connection failed', { error: error.message });
      throw error;
    }
  }

  getIndexName(tenantId, strategy = 'shared') {
    if (strategy === 'dedicated') {
      return `${config.elasticsearch.indexPrefix}_${tenantId}`;
    }
    return `${config.elasticsearch.indexPrefix}_shared`;
  }

  async createIndex(indexName) {
    try {
      const exists = await this.client.indices.exists({ index: indexName });
      
      if (!exists) {
        await this.client.indices.create({
          index: indexName,
          body: {
            settings: {
              number_of_shards: config.elasticsearch.shards,
              number_of_replicas: config.elasticsearch.replicas,
              refresh_interval: config.elasticsearch.refreshInterval,
              analysis: {
                analyzer: {
                  custom_analyzer: {
                    type: 'custom',
                    tokenizer: 'standard',
                    filter: ['lowercase', 'stop', 'snowball'],
                  },
                },
              },
            },
            mappings: {
              properties: {
                tenant_id: { type: 'keyword' },
                title: {
                  type: 'text',
                  analyzer: 'custom_analyzer',
                  fields: {
                    keyword: { type: 'keyword' },
                  },
                },
                content: {
                  type: 'text',
                  analyzer: 'custom_analyzer',
                },
                metadata: {
                  type: 'object',
                  enabled: true,
                },
                created_at: { type: 'date' },
                updated_at: { type: 'date' },
              },
            },
          },
        });
        logger.info('Index created', { indexName });
      }
    } catch (error) {
      logger.error('Failed to create index', { indexName, error: error.message });
      throw error;
    }
  }

  async indexDocument(tenantId, documentId, document, indexStrategy = 'shared') {
    const indexName = this.getIndexName(tenantId, indexStrategy);
    await this.createIndex(indexName);

    try {
      const response = await this.client.index({
        index: indexName,
        id: documentId,
        document: {
          tenant_id: tenantId,
          ...document,
          updated_at: new Date().toISOString(),
        },
        refresh: 'wait_for',
      });

      logger.info('Document indexed', { tenantId, documentId, indexName });
      return response;
    } catch (error) {
      logger.error('Failed to index document', {
        tenantId,
        documentId,
        error: error.message,
      });
      throw error;
    }
  }

  async search(tenantId, query, options = {}) {
    const {
      page = 1,
      size = config.search.defaultPageSize,
      filters = {},
      indexStrategy = 'shared',
    } = options;

    const indexName = this.getIndexName(tenantId, indexStrategy);
    const from = (page - 1) * size;

    try {
      const mustClauses = [
        { term: { tenant_id: tenantId } },
      ];

      if (query) {
        mustClauses.push({
          multi_match: {
            query,
            fields: ['title^2', 'content'],
            type: 'best_fields',
            fuzziness: 'AUTO',
          },
        });
      }

      Object.entries(filters).forEach(([key, value]) => {
        mustClauses.push({ term: { [`metadata.${key}`]: value } });
      });

      const searchBody = {
        query: {
          bool: {
            must: mustClauses,
          },
        },
        from,
        size: Math.min(size, config.search.maxResults),
        highlight: {
          fields: {
            title: {},
            content: { fragment_size: 150, number_of_fragments: 3 },
          },
        },
        _source: ['title', 'metadata', 'created_at'],
      };

      const startTime = Date.now();
      const response = await this.client.search({
        index: indexName,
        body: searchBody,
        timeout: `${config.search.timeoutMs}ms`,
      });
      const took = Date.now() - startTime;

      const results = response.hits.hits.map((hit) => ({
        id: hit._id,
        score: hit._score,
        title: hit._source.title,
        snippet: hit.highlight?.content?.[0] || hit._source.content?.substring(0, 200),
        metadata: hit._source.metadata,
        created_at: hit._source.created_at,
      }));

      logger.info('Search completed', {
        tenantId,
        query,
        total: response.hits.total.value,
        took,
      });

      return {
        results,
        total: response.hits.total.value,
        page,
        size,
        took_ms: took,
      };
    } catch (error) {
      logger.error('Search failed', { tenantId, query, error: error.message });
      throw error;
    }
  }

  async getDocument(tenantId, documentId, indexStrategy = 'shared') {
    const indexName = this.getIndexName(tenantId, indexStrategy);

    try {
      const response = await this.client.get({
        index: indexName,
        id: documentId,
      });

      if (response._source.tenant_id !== tenantId) {
        throw new Error('Document not found or access denied');
      }

      return {
        id: response._id,
        ...response._source,
      };
    } catch (error) {
      if (error.meta?.statusCode === 404) {
        return null;
      }
      logger.error('Failed to get document', {
        tenantId,
        documentId,
        error: error.message,
      });
      throw error;
    }
  }

  async deleteDocument(tenantId, documentId, indexStrategy = 'shared') {
    const indexName = this.getIndexName(tenantId, indexStrategy);

    try {
      const doc = await this.getDocument(tenantId, documentId, indexStrategy);
      if (!doc) {
        return false;
      }

      await this.client.delete({
        index: indexName,
        id: documentId,
        refresh: 'wait_for',
      });

      logger.info('Document deleted', { tenantId, documentId });
      return true;
    } catch (error) {
      logger.error('Failed to delete document', {
        tenantId,
        documentId,
        error: error.message,
      });
      throw error;
    }
  }

  async healthCheck() {
    try {
      const health = await this.client.cluster.health();
      const ping = await this.client.ping();
      
      return {
        status: health.status === 'red' ? 'down' : 'up',
        cluster_status: health.status,
        latency_ms: ping ? 5 : null,
      };
    } catch (error) {
      return {
        status: 'down',
        error: error.message,
      };
    }
  }
}

module.exports = new ElasticsearchService();
