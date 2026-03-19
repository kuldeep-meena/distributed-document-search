const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const crypto = require('crypto');

const app = express();
const PORT = 3000;

app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10mb' }));

const documents = new Map();
const tenants = new Map([
  ['demo_api_key_123', { id: 'tenant_demo', name: 'Demo Tenant', rateLimit: 100 }],
  ['enterprise_api_key_456', { id: 'tenant_enterprise', name: 'Enterprise Tenant', rateLimit: 1000 }]
]);

function authenticate(req, res, next) {
  const apiKey = req.headers['x-api-key'];
  
  if (!apiKey) {
    return res.status(401).json({ error: 'Unauthorized', message: 'API key is required' });
  }

  const tenant = tenants.get(apiKey);
  if (!tenant) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid API key' });
  }

  req.tenant = tenant;
  req.tenantId = tenant.id;
  next();
}

app.get('/', (req, res) => {
  res.json({
    service: 'Distributed Document Search Service',
    version: '1.0.0',
    status: 'running',
    mode: 'standalone',
    note: 'Running in standalone mode without external dependencies',
    endpoints: {
      health: '/api/v1/health',
      search: '/api/v1/search',
      documents: '/api/v1/documents',
    },
  });
});

app.get('/api/v1/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    mode: 'standalone',
    dependencies: {
      elasticsearch: { status: 'mocked', note: 'Using in-memory storage' },
      postgresql: { status: 'mocked', note: 'Using in-memory storage' },
      redis: { status: 'mocked', note: 'Using in-memory cache' },
    },
  });
});

app.post('/api/v1/documents', authenticate, (req, res) => {
  const { title, content, metadata } = req.body;
  
  if (!title || !content) {
    return res.status(400).json({ error: 'Validation Error', message: 'Title and content are required' });
  }

  const documentId = `doc_${crypto.randomBytes(16).toString('hex')}`;
  const document = {
    id: documentId,
    tenant_id: req.tenantId,
    title,
    content,
    metadata: metadata || {},
    created_at: new Date().toISOString(),
  };

  documents.set(documentId, document);

  console.log(`[${new Date().toISOString()}] Document indexed: ${documentId} (tenant: ${req.tenantId})`);

  res.status(202).json({
    document_id: documentId,
    status: 'indexed',
    message: 'Document indexed successfully',
  });
});

app.get('/api/v1/search', authenticate, (req, res) => {
  const { q = '', page = 1, size = 20 } = req.query;
  const tenantId = req.tenantId;

  const startTime = Date.now();

  let results = Array.from(documents.values())
    .filter(doc => doc.tenant_id === tenantId);

  if (q) {
    const query = q.toLowerCase();
    results = results.filter(doc => 
      doc.title.toLowerCase().includes(query) || 
      doc.content.toLowerCase().includes(query)
    );
  }

  const total = results.length;
  const start = (page - 1) * size;
  const paginatedResults = results.slice(start, start + parseInt(size));

  const searchResults = paginatedResults.map(doc => ({
    id: doc.id,
    title: doc.title,
    snippet: doc.content.substring(0, 200) + '...',
    score: 0.95,
    metadata: doc.metadata,
    created_at: doc.created_at,
  }));

  const took = Date.now() - startTime;

  console.log(`[${new Date().toISOString()}] Search: "${q}" (tenant: ${tenantId}, results: ${total}, took: ${took}ms)`);

  res.json({
    results: searchResults,
    total,
    page: parseInt(page),
    size: parseInt(size),
    took_ms: took,
  });
});

app.get('/api/v1/documents/:id', authenticate, (req, res) => {
  const { id } = req.params;
  const document = documents.get(id);

  if (!document || document.tenant_id !== req.tenantId) {
    return res.status(404).json({ error: 'Not Found', message: 'Document not found' });
  }

  res.json(document);
});

app.delete('/api/v1/documents/:id', authenticate, (req, res) => {
  const { id } = req.params;
  const document = documents.get(id);

  if (!document || document.tenant_id !== req.tenantId) {
    return res.status(404).json({ error: 'Not Found', message: 'Document not found' });
  }

  documents.delete(id);
  console.log(`[${new Date().toISOString()}] Document deleted: ${id} (tenant: ${req.tenantId})`);

  res.status(204).send();
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not Found', message: 'The requested endpoint does not exist' });
});

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║  Distributed Document Search Service - STANDALONE MODE        ║
╚════════════════════════════════════════════════════════════════╝

✓ Server running on http://localhost:${PORT}
✓ Mode: Standalone (in-memory storage)
✓ API Version: v1

📚 Available Endpoints:
  - GET  /api/v1/health
  - POST /api/v1/documents
  - GET  /api/v1/search
  - GET  /api/v1/documents/:id
  - DELETE /api/v1/documents/:id

🔑 Demo API Keys:
  - demo_api_key_123 (Demo Tenant)
  - enterprise_api_key_456 (Enterprise Tenant)

📖 Try it:
  curl http://localhost:${PORT}/api/v1/health

Note: Running without Docker. Using in-memory storage.
For full functionality with Elasticsearch, PostgreSQL, Redis, and RabbitMQ,
please start Docker Desktop and run: docker-compose up -d
  `);
});
