@echo off
echo ========================================
echo Testing with Full Docker Stack
echo ========================================
echo.

echo Step 1: Starting Docker services...
docker-compose up -d postgres redis elasticsearch rabbitmq
echo.
echo Waiting 30 seconds for services to initialize...
timeout /t 30 /nobreak

echo.
echo Step 2: Checking service health...
docker-compose ps
echo.

echo Step 3: Starting Node.js application...
start /B npm start
timeout /t 5 /nobreak >nul

echo.
echo ========================================
echo Testing API Endpoints
echo ========================================
echo.

echo [1/6] Health Check...
curl -X GET http://localhost:3000/health
echo.
echo.

echo [2/6] Creating tenant...
curl -X POST http://localhost:3000/documents ^
  -H "Content-Type: application/json" ^
  -H "X-API-Key: demo_api_key_123" ^
  -H "X-Tenant-ID: tenant_demo" ^
  -d "{\"title\":\"Getting Started\",\"content\":\"Welcome to the distributed document search system. This guide will help you get started.\",\"metadata\":{\"author\":\"Admin\",\"category\":\"guide\"}}"
echo.
echo.

echo [3/6] Indexing multiple documents...
curl -X POST http://localhost:3000/documents ^
  -H "Content-Type: application/json" ^
  -H "X-API-Key: demo_api_key_123" ^
  -H "X-Tenant-ID: tenant_demo" ^
  -d "{\"title\":\"API Documentation\",\"content\":\"Complete API reference for all endpoints including search, indexing, and management\",\"metadata\":{\"author\":\"Tech Team\",\"category\":\"documentation\"}}"
echo.
echo.

curl -X POST http://localhost:3000/documents ^
  -H "Content-Type: application/json" ^
  -H "X-API-Key: demo_api_key_123" ^
  -H "X-Tenant-ID: tenant_demo" ^
  -d "{\"title\":\"Performance Tuning\",\"content\":\"Best practices for optimizing search performance and reducing latency\",\"metadata\":{\"author\":\"DevOps\",\"category\":\"optimization\"}}"
echo.
echo.

echo [4/6] Full-text search...
curl -X GET "http://localhost:3000/search?q=documentation&tenant=tenant_demo" ^
  -H "X-API-Key: demo_api_key_123" ^
  -H "X-Tenant-ID: tenant_demo"
echo.
echo.

echo [5/6] Fuzzy search...
curl -X GET "http://localhost:3000/search?q=documntation&tenant=tenant_demo&fuzzy=true" ^
  -H "X-API-Key: demo_api_key_123" ^
  -H "X-Tenant-ID: tenant_demo"
echo.
echo.

echo [6/6] Testing rate limiting (multiple rapid requests)...
for /L %%i in (1,1,5) do (
  curl -X GET "http://localhost:3000/search?q=test&tenant=tenant_demo" ^
    -H "X-API-Key: demo_api_key_123" ^
    -H "X-Tenant-ID: tenant_demo"
  echo.
)
echo.

echo ========================================
echo Testing Complete!
echo ========================================
echo.
echo Services Status:
docker-compose ps
echo.
echo.
echo To stop all services, run: docker-compose down
echo Press any key to exit...
pause >nul
