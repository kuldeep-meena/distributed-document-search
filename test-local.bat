@echo off
echo ========================================
echo Testing Distributed Document Search API
echo ========================================
echo.
echo Cleaning up any existing Node processes...
taskkill /F /IM node.exe >nul 2>&1
timeout /t 2 /nobreak >nul
echo.
echo Starting standalone server (no Docker required)...
echo.
start /B node src/server-standalone.js
timeout /t 5 /nobreak >nul

echo.
echo ========================================
echo Testing API Endpoints
echo ========================================
echo.

echo [1/5] Health Check...
curl -X GET http://localhost:3000/api/v1/health
echo.
echo.

echo [2/5] Creating a document...
curl -X POST http://localhost:3000/api/v1/documents ^
  -H "Content-Type: application/json" ^
  -H "X-API-Key: demo_api_key_123" ^
  -H "X-Tenant-ID: tenant_demo" ^
  -d "{\"title\":\"Test Document\",\"content\":\"This is a test document for the distributed search system\",\"metadata\":{\"author\":\"Test User\",\"category\":\"testing\"}}"
echo.
echo.

echo [3/5] Searching documents...
curl -X GET "http://localhost:3000/api/v1/search?q=test&tenant=tenant_demo" ^
  -H "X-API-Key: demo_api_key_123" ^
  -H "X-Tenant-ID: tenant_demo"
echo.
echo.

echo [4/5] Creating another document...
curl -X POST http://localhost:3000/api/v1/documents ^
  -H "Content-Type: application/json" ^
  -H "X-API-Key: demo_api_key_123" ^
  -H "X-Tenant-ID: tenant_demo" ^
  -d "{\"title\":\"Production Guide\",\"content\":\"Guide for deploying to production environment\",\"metadata\":{\"author\":\"DevOps Team\",\"category\":\"documentation\"}}"
echo.
echo.

echo [5/5] Searching again...
curl -X GET "http://localhost:3000/api/v1/search?q=production&tenant=tenant_demo" ^
  -H "X-API-Key: demo_api_key_123" ^
  -H "X-Tenant-ID: tenant_demo"
echo.
echo.

echo ========================================
echo Testing Complete!
echo ========================================
echo.
echo Press any key to stop the server...
pause >nul
taskkill /F /IM node.exe >nul 2>&1
