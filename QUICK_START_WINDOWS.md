# Quick Start Guide for Windows (Without Docker)

## Prerequisites

1. **Node.js 18+**: Download from https://nodejs.org/
2. **Elasticsearch 8.x**: Download from https://www.elastic.co/downloads/elasticsearch
3. **PostgreSQL 15**: Download from https://www.postgresql.org/download/windows/
4. **Redis**: Download from https://github.com/microsoftarchive/redis/releases
5. **RabbitMQ**: Download from https://www.rabbitmq.com/download.html

## Setup Instructions

### 1. Install Dependencies

```powershell
cd C:\Users\admin\CascadeProjects\distributed-document-search
npm install
```

### 2. Start Elasticsearch

```powershell
# Navigate to Elasticsearch installation directory
cd C:\elasticsearch-8.11.0
.\bin\elasticsearch.bat
```

Elasticsearch will be available at: http://localhost:9200

### 3. Start PostgreSQL

```powershell
# Start PostgreSQL service
net start postgresql-x64-15

# Create database
psql -U postgres
CREATE DATABASE document_search;
\q

# Run initialization script
psql -U postgres -d document_search -f C:\Users\admin\CascadeProjects\distributed-document-search\init-db.sql
```

### 4. Start Redis

```powershell
# Navigate to Redis installation directory
cd C:\Redis
redis-server.exe
```

Redis will be available at: localhost:6379

### 5. Start RabbitMQ

```powershell
# Start RabbitMQ service
net start RabbitMQ

# Or run directly
cd C:\Program Files\RabbitMQ Server\rabbitmq_server-3.x.x\sbin
rabbitmq-server.bat
```

RabbitMQ will be available at: localhost:5672
Management UI: http://localhost:15672 (guest/guest)

### 6. Configure Environment

Create `.env` file:

```env
NODE_ENV=development
PORT=3000

ELASTICSEARCH_NODE=http://localhost:9200
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=document_search
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres

REDIS_HOST=localhost
REDIS_PORT=6379

RABBITMQ_URL=amqp://guest:guest@localhost:5672
```

### 7. Start the Application

```powershell
# Terminal 1: Start API server
npm start

# Terminal 2: Start worker
node src/worker.js
```

### 8. Test the API

```powershell
curl http://localhost:3000/api/v1/health
```

## Simplified Docker Desktop Setup

If you want to use Docker but it's not running:

1. **Open Docker Desktop** from Start menu
2. **Wait for Docker to start** (whale icon in system tray)
3. **Run**:
   ```powershell
   docker-compose up -d
   ```

## Troubleshooting

### Docker Desktop Not Starting
- Check Windows Subsystem for Linux (WSL) is enabled
- Ensure Hyper-V is enabled (Windows Pro/Enterprise)
- Try restarting your computer

### Port Already in Use
```powershell
# Check what's using port 3000
netstat -ano | findstr :3000

# Kill the process (replace PID)
taskkill /PID <PID> /F
```

### PostgreSQL Connection Issues
- Verify PostgreSQL is running: `pg_isready -U postgres`
- Check pg_hba.conf allows local connections
- Ensure password is correct in .env file

### Elasticsearch Not Starting
- Check Java is installed: `java -version`
- Increase heap size if needed (edit config/jvm.options)
- Check logs in logs/ directory
