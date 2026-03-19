const { Pool } = require('pg');
const config = require('../config');
const logger = require('../utils/logger');

class DatabaseService {
  constructor() {
    this.pool = new Pool(config.postgres);
    
    this.pool.on('error', (err) => {
      logger.error('Unexpected database error', { error: err.message });
    });
  }

  async initialize() {
    try {
      const client = await this.pool.connect();
      const result = await client.query('SELECT NOW()');
      client.release();
      logger.info('PostgreSQL connected', { time: result.rows[0].now });
    } catch (error) {
      logger.error('PostgreSQL connection failed', { error: error.message });
      throw error;
    }
  }

  async getTenant(tenantId) {
    try {
      const result = await this.pool.query(
        'SELECT * FROM tenants WHERE id = $1',
        [tenantId]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Failed to get tenant', { tenantId, error: error.message });
      throw error;
    }
  }

  async validateApiKey(apiKey) {
    try {
      const result = await this.pool.query(
        `SELECT ak.*, t.* 
         FROM api_keys ak 
         JOIN tenants t ON ak.tenant_id = t.id 
         WHERE ak.key_hash = $1 AND ak.is_active = true`,
        [apiKey]
      );

      if (result.rows.length === 0) {
        return null;
      }

      await this.pool.query(
        'UPDATE api_keys SET last_used_at = NOW() WHERE key_hash = $1',
        [apiKey]
      );

      return {
        tenantId: result.rows[0].tenant_id,
        tenant: {
          id: result.rows[0].id,
          name: result.rows[0].name,
          tier: result.rows[0].tier,
          rateLimitRps: result.rows[0].rate_limit_rps,
          rateLimitBurst: result.rows[0].rate_limit_burst,
          indexStrategy: result.rows[0].index_strategy,
        },
      };
    } catch (error) {
      logger.error('Failed to validate API key', { error: error.message });
      throw error;
    }
  }

  async createDocument(tenantId, documentId, title, metadata = {}) {
    try {
      const result = await this.pool.query(
        `INSERT INTO documents (id, tenant_id, title, status, metadata, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
         RETURNING *`,
        [documentId, tenantId, title, 'pending', JSON.stringify(metadata)]
      );
      return result.rows[0];
    } catch (error) {
      logger.error('Failed to create document', {
        tenantId,
        documentId,
        error: error.message,
      });
      throw error;
    }
  }

  async updateDocumentStatus(documentId, status, indexedAt = null) {
    try {
      const result = await this.pool.query(
        `UPDATE documents 
         SET status = $1, indexed_at = $2, updated_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [status, indexedAt, documentId]
      );
      return result.rows[0];
    } catch (error) {
      logger.error('Failed to update document status', {
        documentId,
        error: error.message,
      });
      throw error;
    }
  }

  async getDocument(documentId) {
    try {
      const result = await this.pool.query(
        'SELECT * FROM documents WHERE id = $1',
        [documentId]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Failed to get document', {
        documentId,
        error: error.message,
      });
      throw error;
    }
  }

  async deleteDocument(documentId) {
    try {
      const result = await this.pool.query(
        'DELETE FROM documents WHERE id = $1 RETURNING *',
        [documentId]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Failed to delete document', {
        documentId,
        error: error.message,
      });
      throw error;
    }
  }

  async createAuditLog(tenantId, action, resourceType, resourceId, metadata = {}) {
    try {
      await this.pool.query(
        `INSERT INTO audit_logs (tenant_id, action, resource_type, resource_id, metadata, created_at)
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [tenantId, action, resourceType, resourceId, JSON.stringify(metadata)]
      );
    } catch (error) {
      logger.error('Failed to create audit log', { error: error.message });
    }
  }

  async healthCheck() {
    try {
      const startTime = Date.now();
      await this.pool.query('SELECT 1');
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
    await this.pool.end();
  }
}

module.exports = new DatabaseService();
