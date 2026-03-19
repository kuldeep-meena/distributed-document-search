const express = require('express');
const crypto = require('crypto');
const elasticsearch = require('../services/elasticsearch');
const database = require('../services/database');
const cache = require('../services/cache');
const queue = require('../services/queue');
const { validate, schemas } = require('../middleware/validation');
const logger = require('../utils/logger');

const router = express.Router();

router.post('/', validate(schemas.createDocument), async (req, res) => {
  try {
    const { title, content, metadata } = req.body;
    const tenantId = req.tenantId;
    const documentId = `doc_${crypto.randomBytes(16).toString('hex')}`;

    await database.createDocument(tenantId, documentId, title, metadata);

    const document = {
      title,
      content,
      metadata,
      created_at: new Date().toISOString(),
    };

    await queue.publishIndexJob(
      tenantId,
      documentId,
      document,
      req.tenant.indexStrategy
    );

    await database.createAuditLog(
      tenantId,
      'document.create',
      'document',
      documentId,
      { title }
    );

    logger.info('Document creation initiated', { tenantId, documentId });

    res.status(202).json({
      document_id: documentId,
      status: 'indexing',
      estimated_time: '2-5s',
      message: 'Document accepted for indexing',
    });
  } catch (error) {
    logger.error('Document creation failed', { error: error.message });
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to create document',
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId;

    const cacheKey = cache.generateDocumentKey(tenantId, id);
    let document = await cache.get(cacheKey);

    if (!document) {
      const dbDoc = await database.getDocument(id);
      
      if (!dbDoc || dbDoc.tenant_id !== tenantId) {
        return res.status(404).json({
          error: 'Not Found',
          message: 'Document not found',
        });
      }

      if (dbDoc.status === 'indexed') {
        document = await elasticsearch.getDocument(
          tenantId,
          id,
          req.tenant.indexStrategy
        );
        
        if (document) {
          await cache.set(cacheKey, document, 600);
        }
      } else {
        document = {
          id: dbDoc.id,
          title: dbDoc.title,
          status: dbDoc.status,
          metadata: dbDoc.metadata,
          created_at: dbDoc.created_at,
        };
      }
    }

    if (!document) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Document not found',
      });
    }

    await queue.publishAnalyticsEvent({
      event: 'document.view',
      tenant_id: tenantId,
      document_id: id,
      timestamp: new Date().toISOString(),
    });

    res.json(document);
  } catch (error) {
    logger.error('Failed to get document', { error: error.message });
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve document',
    });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId;

    const dbDoc = await database.getDocument(id);
    
    if (!dbDoc || dbDoc.tenant_id !== tenantId) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Document not found',
      });
    }

    await elasticsearch.deleteDocument(tenantId, id, req.tenant.indexStrategy);
    await database.deleteDocument(id);

    const cacheKey = cache.generateDocumentKey(tenantId, id);
    await cache.del(cacheKey);

    await cache.delPattern(`search:${tenantId}:*`);

    await database.createAuditLog(
      tenantId,
      'document.delete',
      'document',
      id,
      { title: dbDoc.title }
    );

    logger.info('Document deleted', { tenantId, documentId: id });

    res.status(204).send();
  } catch (error) {
    logger.error('Failed to delete document', { error: error.message });
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to delete document',
    });
  }
});

module.exports = router;
