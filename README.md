# Athlete Flow

Real-time athlete monitoring application for coaches to track physiological parameters and prevent overexertion.

## Getting Started

### Prerequisites

- Docker and Docker Compose
- Node.js 20+ (for local development)
- Python 3.11+ (for running Python service natively on macOS)

### Running with Docker

Start all services:

```bash
docker-compose up -d
```

This will start:
- PostgreSQL database (port 5432)
- Next.js frontend (port 3000)
- Prisma Studio (port 5555)
- Python service (port 8000)

### Running Python Service Natively on macOS

**Important**: On macOS, Docker containers cannot access Bluetooth devices directly. To use Polar device connectivity, you must run the Python service natively on your host machine.

1. **Stop the Python service container** (if running):
   ```bash
   docker-compose stop python-service
   ```

2. **Navigate to the Python service directory**:
   ```bash
   cd python-service
   ```

3. **Run the native setup script**:
   ```bash
   ./run-native.sh
   ```

   Or manually:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   pip install --upgrade pip
   pip install -r requirements.txt
   ```

4. **Set environment variables**:
   ```bash
   export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/athlete_flow?schema=public"
   export PYTHON_SERVICE_URL="http://localhost:8000"
   ```

5. **Start the Python service**:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

6. **Configure the Next.js app** to connect to the local Python service:

   If the Next.js app is running in Docker, set the environment variable to use `host.docker.internal`:
   ```bash
   export PYTHON_SERVICE_URL="http://host.docker.internal:8000"
   docker-compose restart app
   ```

   Or update `docker-compose.yaml` to set it in the app service environment, or create a `.env` file:
   ```
   PYTHON_SERVICE_URL=http://host.docker.internal:8000
   ```

   If running Next.js locally (not in Docker), use:
   ```bash
   export PYTHON_SERVICE_URL="http://localhost:8000"
   ```

### Development

The Next.js app runs on [http://localhost:3000](http://localhost:3000).

Prisma Studio is available at [http://localhost:5555](http://localhost:5555).

## Project Structure

- `app/` - Next.js application (frontend and API routes)
- `python-service/` - FastAPI service for Polar device integration
- `prisma/` - Database schema and migrations
- `components/` - React components

## Technologies

- **Frontend**: Next.js, NextAuth, React
- **Backend**: FastAPI (Python), Next.js API routes
- **Database**: PostgreSQL with Prisma ORM
- **Bluetooth**: Bleak, Polar Python SDK
