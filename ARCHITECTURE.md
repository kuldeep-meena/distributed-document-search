# Distributed Document Search Service - Architecture Design

## 1. High-Level System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                          Load Balancer (NGINX)                       │
└────────────────────────────────┬────────────────────────────────────┘
                                 │
                ┌────────────────┴────────────────┐
                │                                 │
        ┌───────▼────────┐              ┌────────▼───────┐
        │  API Service 1  │              │  API Service N │
        │  (Node.js/Go)   │              │  (Node.js/Go)  │
        └───────┬────────┘              └────────┬───────┘
                │                                 │
        ┌───────┴─────────────────────────────────┴───────┐
        │                                                  │
┌───────▼──────────┐  ┌──────────────┐  ┌───────────────▼─────┐
│  Redis Cache     │  │  PostgreSQL  │  │  Elasticsearch      │
│  - Query Cache   │  │  - Metadata  │  │  - Full-text Search │
│  - Rate Limits   │  │  - Tenants   │  │  - Document Index   │
│  - Sessions      │  │  - Users     │  │  - Per-tenant Index │
└──────────────────┘  └──────────────┘  └─────────────────────┘
                              │
                      ┌───────▼────────┐
                      │  Message Queue │
                      │  (RabbitMQ)    │
                      └───────┬────────┘
                              │
                      ┌───────▼────────┐
                      │  Index Worker  │
                      │  (Async Index) │
                      └────────────────┘
```

## 2. Data Flow Diagrams

### Document Indexing Flow
```
Client → API Gateway → Rate Limiter → Auth Middleware
                                            │
                                            ▼
                                    Validate Tenant
                                            │
                                            ▼
                                    Store Metadata (PostgreSQL)
                                            │
                                            ▼
                                    Publish to Queue (RabbitMQ)
                                            │
                                            ▼
                                    Index Worker Consumes
                                            │
                                            ▼
                                    Index in Elasticsearch
                                            │
                                            ▼
                                    Update Status → Return Response
```

### Search Query Flow
```
Client → API Gateway → Rate Limiter → Auth Middleware
                                            │
                                            ▼
                                    Check Cache (Redis)
                                            │
                                    ┌───────┴────────┐
                                    │                │
                                Cache Hit        Cache Miss
                                    │                │
                                    │                ▼
                                    │        Query Elasticsearch
                                    │        (tenant-filtered)
                                    │                │
                                    │                ▼
                                    │        Apply Relevance Ranking
                                    │                │
                                    │                ▼
                                    │        Store in Cache
                                    │                │
                                    └────────┬───────┘
                                             │
                                             ▼
                                    Return Results (< 500ms)
```

## 3. Database & Storage Strategy

### Elasticsearch (Primary Search Engine)
**Choice Rationale:**
- **Sub-second search**: Inverted index structure optimized for full-text search
- **Horizontal scalability**: Shard-based distribution across nodes
- **Relevance ranking**: Built-in BM25 algorithm with customization options
- **Multi-tenancy**: Index-per-tenant or filtered queries with tenant_id

**Index Strategy:**
- **Approach**: Separate index per tenant for large tenants (>1M docs), shared index with tenant_id filter for smaller tenants
- **Sharding**: 5 primary shards per index, 1 replica for fault tolerance
- **Refresh interval**: 5s for near-real-time search
- **Mappings**: Dynamic with explicit mappings for searchable fields

### PostgreSQL (Metadata & Relational Data)
**Purpose:**
- Tenant configuration and user management
- Document metadata (owner, created_at, status, permissions)
- Audit logs and analytics
- Rate limit counters (with Redis fallback)

**Schema Design:**
```sql
tenants: id, name, tier, rate_limit, created_at
documents: id, tenant_id, title, status, indexed_at, metadata
users: id, tenant_id, email, role, api_key_hash
```

### Redis (Caching & Session Layer)
**Use Cases:**
- **Query result cache**: TTL 5-15 minutes based on query frequency
- **Rate limiting**: Token bucket algorithm per tenant
- **Session management**: API key validation cache
- **Hot document cache**: Frequently accessed documents

**Cache Strategy:**
- Cache key format: `search:{tenant_id}:{query_hash}:{page}`
- Eviction policy: LRU with 2GB memory limit
- Cache warming for popular queries

## 4. API Design

### Core Endpoints

#### POST /api/v1/documents
**Purpose**: Index a new document
```json
Request:
{
  "title": "Document Title",
  "content": "Full document text...",
  "metadata": {
    "author": "John Doe",
    "tags": ["engineering", "architecture"]
  }
}

Headers:
  X-Tenant-ID: tenant_123
  X-API-Key: api_key_xyz

Response: 202 Accepted
{
  "document_id": "doc_abc123",
  "status": "indexing",
  "estimated_time": "2s"
}
```

#### GET /api/v1/search
**Purpose**: Search documents with relevance ranking
```json
Query Params:
  q: search query
  tenant: tenant_id (or from header)
  page: 1
  size: 20
  filters: {"tags": ["engineering"]}

Response: 200 OK
{
  "results": [
    {
      "id": "doc_123",
      "title": "...",
      "snippet": "...highlighted text...",
      "score": 0.95,
      "metadata": {...}
    }
  ],
  "total": 1500,
  "took_ms": 45,
  "page": 1
}
```

#### GET /api/v1/documents/{id}
**Purpose**: Retrieve document details
```json
Response: 200 OK
{
  "id": "doc_123",
  "title": "Document Title",
  "content": "Full content...",
  "metadata": {...},
  "created_at": "2026-03-19T00:00:00Z"
}
```

#### DELETE /api/v1/documents/{id}
**Purpose**: Remove document from index
```json
Response: 204 No Content
```

#### GET /api/v1/health
**Purpose**: Health check with dependency status
```json
Response: 200 OK
{
  "status": "healthy",
  "timestamp": "2026-03-19T00:00:00Z",
  "dependencies": {
    "elasticsearch": {"status": "up", "latency_ms": 5},
    "postgresql": {"status": "up", "latency_ms": 2},
    "redis": {"status": "up", "latency_ms": 1}
  },
  "version": "1.0.0"
}
```

## 5. Consistency Model & Trade-offs

### Eventual Consistency for Indexing
**Model**: Asynchronous indexing with eventual consistency
- Documents accepted immediately (202 Accepted)
- Indexed asynchronously via message queue
- Typically available for search within 2-5 seconds

**Trade-offs:**
- ✅ **Pros**: High write throughput, better user experience (no waiting)
- ❌ **Cons**: Brief window where document not searchable
- **Mitigation**: Status endpoint to check indexing progress

### Strong Consistency for Metadata
**Model**: PostgreSQL ACID transactions for metadata
- Tenant configuration changes are immediately consistent
- User permissions enforced with strong consistency

### Read-Your-Writes Consistency
**Implementation**: 
- After indexing, return document_id with status
- Client can poll status endpoint or use WebSocket for updates
- Cache invalidation on document updates

## 6. Caching Strategy

### Multi-Layer Cache Architecture

#### L1: Application Cache (In-Memory)
- **Scope**: Per API service instance
- **Content**: Tenant configurations, API key validations
- **TTL**: 5 minutes
- **Size**: 100MB per instance

#### L2: Redis Distributed Cache
- **Scope**: Shared across all API instances
- **Content**: Search results, document metadata, rate limit counters
- **TTL**: Variable (5-15 minutes based on query frequency)
- **Eviction**: LRU policy

#### L3: Elasticsearch Query Cache
- **Scope**: Built-in Elasticsearch cache
- **Content**: Filter results, aggregations
- **Size**: 10% of heap

### Cache Invalidation Strategy
- **Write-through**: Updates invalidate cache immediately
- **TTL-based**: Automatic expiration for stale data
- **Event-driven**: Document updates trigger cache invalidation via pub/sub

### Cache Key Design
```
search:{tenant_id}:{query_hash}:{filters_hash}:{page}:{size}
doc:{tenant_id}:{document_id}
tenant_config:{tenant_id}
rate_limit:{tenant_id}:{window}
```

## 7. Message Queue Usage

### RabbitMQ for Asynchronous Operations

#### Document Indexing Queue
- **Queue**: `document.index`
- **Pattern**: Work queue with multiple consumers
- **Retry**: Exponential backoff (3 retries max)
- **DLQ**: Dead letter queue for failed indexing

#### Bulk Operations Queue
- **Queue**: `document.bulk_index`
- **Pattern**: Batch processing (100 docs per batch)
- **Priority**: Lower priority than real-time indexing

#### Analytics Queue
- **Queue**: `analytics.events`
- **Pattern**: Pub/Sub for search analytics
- **Consumers**: Analytics service, ML ranking service

### Message Format
```json
{
  "operation": "index",
  "tenant_id": "tenant_123",
  "document_id": "doc_abc",
  "payload": {...},
  "timestamp": "2026-03-19T00:00:00Z",
  "retry_count": 0
}
```

## 8. Multi-Tenancy & Data Isolation

### Tenant Isolation Strategy

#### Index-Level Isolation (Preferred for Large Tenants)
- **Approach**: Separate Elasticsearch index per tenant
- **Naming**: `documents_tenant_{tenant_id}`
- **Threshold**: Tenants with >1M documents
- **Benefits**: Complete isolation, independent scaling, custom settings

#### Document-Level Isolation (Shared Index)
- **Approach**: Single index with `tenant_id` field
- **Filter**: All queries include `tenant_id` filter
- **Threshold**: Tenants with <1M documents
- **Benefits**: Resource efficiency, easier management

### Security Measures
1. **API Key Authentication**: Unique API key per tenant
2. **Row-Level Security**: PostgreSQL RLS policies
3. **Query Filtering**: Mandatory tenant_id in all Elasticsearch queries
4. **Rate Limiting**: Per-tenant token bucket
5. **Audit Logging**: All operations logged with tenant context

### Tenant Configuration
```json
{
  "tenant_id": "tenant_123",
  "tier": "enterprise",
  "rate_limit": {
    "requests_per_second": 100,
    "burst": 200
  },
  "index_strategy": "dedicated",
  "retention_days": 365
}
```

## 9. Scalability Considerations

### Horizontal Scaling
- **API Services**: Stateless, scale behind load balancer
- **Elasticsearch**: Add nodes, rebalance shards automatically
- **Index Workers**: Scale based on queue depth
- **Cache**: Redis cluster with sharding

### Partitioning Strategy
- **Tenant-based**: Large tenants get dedicated resources
- **Time-based**: Archive old documents to separate indices
- **Geographic**: Multi-region deployment for global users

### Performance Targets
- **Search latency**: p95 < 500ms, p99 < 1s
- **Indexing throughput**: 10,000 docs/second
- **Concurrent searches**: 1,000+ queries/second
- **Document capacity**: 100M+ documents

## 10. Technology Stack Summary

| Component | Technology | Rationale |
|-----------|-----------|-----------|
| API Service | Node.js (Express) | Fast development, excellent async I/O, rich ecosystem |
| Search Engine | Elasticsearch 8.x | Industry standard for full-text search, proven scalability |
| Database | PostgreSQL 15 | ACID compliance, JSON support, excellent performance |
| Cache | Redis 7.x | In-memory speed, rich data structures, pub/sub |
| Message Queue | RabbitMQ | Reliable delivery, flexible routing, management UI |
| Load Balancer | NGINX | High performance, battle-tested, simple configuration |
| Monitoring | Prometheus + Grafana | Open source, powerful querying, beautiful dashboards |
| Logging | ELK Stack | Centralized logging, powerful search, correlation |

---

**Document Version**: 1.0  
**Last Updated**: March 19, 2026  
**Author**: Technical Assessment Submission
