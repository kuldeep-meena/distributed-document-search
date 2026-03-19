# API Examples & Testing Guide

## Postman Collection

### Setup

1. Import this collection into Postman
2. Set environment variable: `API_KEY` = `demo_api_key_123`
3. Set environment variable: `BASE_URL` = `http://localhost:3000`

### Collection JSON

```json
{
  "info": {
    "name": "Document Search API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Health Check",
      "request": {
        "method": "GET",
        "header": [],
        "url": {
          "raw": "{{BASE_URL}}/api/v1/health",
          "host": ["{{BASE_URL}}"],
          "path": ["api", "v1", "health"]
        }
      }
    },
    {
      "name": "Index Document",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Content-Type",
            "value": "application/json"
          },
          {
            "key": "X-API-Key",
            "value": "{{API_KEY}}"
          }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\n  \"title\": \"Distributed Systems Design\",\n  \"content\": \"A comprehensive guide to building scalable distributed systems with focus on consistency, availability, and partition tolerance.\",\n  \"metadata\": {\n    \"author\": \"John Doe\",\n    \"tags\": [\"distributed-systems\", \"architecture\", \"scalability\"],\n    \"category\": \"engineering\"\n  }\n}"
        },
        "url": {
          "raw": "{{BASE_URL}}/api/v1/documents",
          "host": ["{{BASE_URL}}"],
          "path": ["api", "v1", "documents"]
        }
      }
    },
    {
      "name": "Search Documents",
      "request": {
        "method": "GET",
        "header": [
          {
            "key": "X-API-Key",
            "value": "{{API_KEY}}"
          }
        ],
        "url": {
          "raw": "{{BASE_URL}}/api/v1/search?q=distributed&page=1&size=20",
          "host": ["{{BASE_URL}}"],
          "path": ["api", "v1", "search"],
          "query": [
            {
              "key": "q",
              "value": "distributed"
            },
            {
              "key": "page",
              "value": "1"
            },
            {
              "key": "size",
              "value": "20"
            }
          ]
        }
      }
    },
    {
      "name": "Get Document",
      "request": {
        "method": "GET",
        "header": [
          {
            "key": "X-API-Key",
            "value": "{{API_KEY}}"
          }
        ],
        "url": {
          "raw": "{{BASE_URL}}/api/v1/documents/{{DOCUMENT_ID}}",
          "host": ["{{BASE_URL}}"],
          "path": ["api", "v1", "documents", "{{DOCUMENT_ID}}"]
        }
      }
    },
    {
      "name": "Delete Document",
      "request": {
        "method": "DELETE",
        "header": [
          {
            "key": "X-API-Key",
            "value": "{{API_KEY}}"
          }
        ],
        "url": {
          "raw": "{{BASE_URL}}/api/v1/documents/{{DOCUMENT_ID}}",
          "host": ["{{BASE_URL}}"],
          "path": ["api", "v1", "documents", "{{DOCUMENT_ID}}"]
        }
      }
    }
  ]
}
```

## Complete Testing Workflow

### 1. Start Services

```bash
docker-compose up -d
```

### 2. Verify Health

```bash
curl http://localhost:3000/api/v1/health | jq
```

Expected output:
```json
{
  "status": "healthy",
  "timestamp": "2026-03-19T00:00:00Z",
  "version": "1.0.0",
  "dependencies": {
    "elasticsearch": {"status": "up", "latency_ms": 5},
    "postgresql": {"status": "up", "latency_ms": 2},
    "redis": {"status": "up", "latency_ms": 1}
  }
}
```

### 3. Index Sample Documents

```bash
# Document 1: Distributed Systems
curl -X POST http://localhost:3000/api/v1/documents \
  -H "Content-Type: application/json" \
  -H "X-API-Key: demo_api_key_123" \
  -d '{
    "title": "Introduction to Distributed Systems",
    "content": "Distributed systems are collections of independent computers that appear to users as a single coherent system. Key challenges include consistency, availability, and partition tolerance (CAP theorem).",
    "metadata": {
      "author": "Alice Johnson",
      "tags": ["distributed-systems", "architecture", "CAP-theorem"],
      "category": "engineering",
      "difficulty": "intermediate"
    }
  }' | jq

# Document 2: Elasticsearch Guide
curl -X POST http://localhost:3000/api/v1/documents \
  -H "Content-Type: application/json" \
  -H "X-API-Key: demo_api_key_123" \
  -d '{
    "title": "Elasticsearch Performance Optimization",
    "content": "Learn how to optimize Elasticsearch for production workloads. Topics include shard sizing, index lifecycle management, query optimization, and cluster configuration.",
    "metadata": {
      "author": "Bob Smith",
      "tags": ["elasticsearch", "performance", "optimization"],
      "category": "database",
      "difficulty": "advanced"
    }
  }' | jq

# Document 3: Microservices
curl -X POST http://localhost:3000/api/v1/documents \
  -H "Content-Type: application/json" \
  -H "X-API-Key: demo_api_key_123" \
  -d '{
    "title": "Microservices Architecture Patterns",
    "content": "Explore common microservices patterns including API Gateway, Service Discovery, Circuit Breaker, and Event-Driven Architecture. Best practices for building resilient distributed systems.",
    "metadata": {
      "author": "Carol Williams",
      "tags": ["microservices", "architecture", "patterns"],
      "category": "engineering",
      "difficulty": "advanced"
    }
  }' | jq

# Document 4: Redis Caching
curl -X POST http://localhost:3000/api/v1/documents \
  -H "Content-Type: application/json" \
  -H "X-API-Key: demo_api_key_123" \
  -d '{
    "title": "Redis Caching Strategies",
    "content": "Comprehensive guide to caching with Redis. Learn about cache-aside, write-through, write-behind patterns, and how to implement distributed caching at scale.",
    "metadata": {
      "author": "David Brown",
      "tags": ["redis", "caching", "performance"],
      "category": "database",
      "difficulty": "intermediate"
    }
  }' | jq

# Document 5: PostgreSQL Tuning
curl -X POST http://localhost:3000/api/v1/documents \
  -H "Content-Type: application/json" \
  -H "X-API-Key: demo_api_key_123" \
  -d '{
    "title": "PostgreSQL Query Optimization",
    "content": "Master PostgreSQL performance tuning with indexing strategies, query planning, EXPLAIN ANALYZE, and configuration optimization for high-traffic applications.",
    "metadata": {
      "author": "Eve Davis",
      "tags": ["postgresql", "database", "optimization"],
      "category": "database",
      "difficulty": "advanced"
    }
  }' | jq
```

### 4. Wait for Indexing (2-5 seconds)

```bash
sleep 5
```

### 5. Search Examples

#### Basic Search
```bash
curl -X GET "http://localhost:3000/api/v1/search?q=distributed" \
  -H "X-API-Key: demo_api_key_123" | jq
```

#### Search with Pagination
```bash
curl -X GET "http://localhost:3000/api/v1/search?q=optimization&page=1&size=10" \
  -H "X-API-Key: demo_api_key_123" | jq
```

#### Search with Filters
```bash
curl -X GET 'http://localhost:3000/api/v1/search?q=architecture&filters={"category":"engineering"}' \
  -H "X-API-Key: demo_api_key_123" | jq
```

#### Empty Query (Get All)
```bash
curl -X GET "http://localhost:3000/api/v1/search?q=&page=1&size=20" \
  -H "X-API-Key: demo_api_key_123" | jq
```

### 6. Get Specific Document

```bash
# Replace with actual document_id from index response
DOCUMENT_ID="doc_abc123..."

curl -X GET "http://localhost:3000/api/v1/documents/${DOCUMENT_ID}" \
  -H "X-API-Key: demo_api_key_123" | jq
```

### 7. Test Rate Limiting

```bash
# Send 150 requests rapidly (limit is 100/minute for demo tenant)
for i in {1..150}; do
  curl -s -o /dev/null -w "%{http_code}\n" \
    -X GET "http://localhost:3000/api/v1/search?q=test" \
    -H "X-API-Key: demo_api_key_123"
done

# You should see 200s followed by 429s (Too Many Requests)
```

### 8. Test Authentication

```bash
# Request without API key (should fail)
curl -X GET "http://localhost:3000/api/v1/search?q=test"

# Expected: 401 Unauthorized

# Request with invalid API key (should fail)
curl -X GET "http://localhost:3000/api/v1/search?q=test" \
  -H "X-API-Key: invalid_key_123"

# Expected: 401 Unauthorized
```

### 9. Delete Document

```bash
DOCUMENT_ID="doc_abc123..."

curl -X DELETE "http://localhost:3000/api/v1/documents/${DOCUMENT_ID}" \
  -H "X-API-Key: demo_api_key_123" -v

# Expected: 204 No Content
```

### 10. Verify Deletion

```bash
curl -X GET "http://localhost:3000/api/v1/documents/${DOCUMENT_ID}" \
  -H "X-API-Key: demo_api_key_123"

# Expected: 404 Not Found
```

## Performance Testing

### Using Apache Bench

```bash
# Install Apache Bench
# Ubuntu/Debian: sudo apt-get install apache2-utils
# macOS: brew install apache2

# Test search endpoint (1000 requests, 10 concurrent)
ab -n 1000 -c 10 \
  -H "X-API-Key: demo_api_key_123" \
  "http://localhost:3000/api/v1/search?q=distributed"
```

### Using wrk

```bash
# Install wrk
# Ubuntu: sudo apt-get install wrk
# macOS: brew install wrk

# Test with 10 connections for 30 seconds
wrk -t10 -c10 -d30s \
  -H "X-API-Key: demo_api_key_123" \
  "http://localhost:3000/api/v1/search?q=test"
```

## Monitoring Examples

### Check Elasticsearch Indices

```bash
curl http://localhost:9200/_cat/indices?v
```

### Check Document Count

```bash
curl http://localhost:9200/documents_shared/_count
```

### Check RabbitMQ Queue Depth

```bash
curl -u guest:guest http://localhost:15672/api/queues/%2F/document.index
```

### Check Redis Cache

```bash
docker exec -it document-search-redis redis-cli

# Inside Redis CLI:
KEYS search:*
GET search:tenant_demo:distributed:{}:1:20
```

### Check PostgreSQL Data

```bash
docker exec -it document-search-postgres psql -U postgres -d document_search

# Inside psql:
SELECT * FROM tenants;
SELECT id, tenant_id, title, status FROM documents;
SELECT COUNT(*) FROM documents GROUP BY status;
```

## Error Scenarios

### 1. Invalid Request Body

```bash
curl -X POST http://localhost:3000/api/v1/documents \
  -H "Content-Type: application/json" \
  -H "X-API-Key: demo_api_key_123" \
  -d '{
    "content": "Missing title field"
  }'

# Expected: 400 Bad Request with validation errors
```

### 2. Document Not Found

```bash
curl -X GET "http://localhost:3000/api/v1/documents/nonexistent_id" \
  -H "X-API-Key: demo_api_key_123"

# Expected: 404 Not Found
```

### 3. Rate Limit Exceeded

```bash
# Make requests until rate limit hit
# Expected: 429 Too Many Requests
# Response headers include:
#   X-RateLimit-Limit: 100
#   X-RateLimit-Remaining: 0
#   X-RateLimit-Reset: <timestamp>
```

## Advanced Search Examples

### Fuzzy Search

```bash
# Search with typo (should still find "distributed")
curl -X GET "http://localhost:3000/api/v1/search?q=distribted" \
  -H "X-API-Key: demo_api_key_123" | jq
```

### Multi-word Search

```bash
curl -X GET "http://localhost:3000/api/v1/search?q=performance+optimization" \
  -H "X-API-Key: demo_api_key_123" | jq
```

### Phrase Search

```bash
curl -X GET 'http://localhost:3000/api/v1/search?q="distributed systems"' \
  -H "X-API-Key: demo_api_key_123" | jq
```

## Cleanup

```bash
# Stop all services
docker-compose down

# Remove volumes (deletes all data)
docker-compose down -v
```

---

**Note**: Replace `demo_api_key_123` with actual API keys from your database. For enterprise tenant, use `enterprise_api_key_456`.
