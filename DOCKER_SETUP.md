# Unified Docker Setup for Canton + WebApp

This setup resolves CORS issues by running both the Canton sandbox and the React webapp in the same Docker container, allowing them to share the same `localhost`.

## Overview

The unified Docker container includes:
- Canton Daml SDK 3.3.0-snapshot.20250930.0
- Node.js 18 for running the React webapp
- Both Canton JSON Ledger API and React dev server running simultaneously

## Architecture

```
┌─────────────────────────────────────┐
│   Unified Docker Container          │
│                                      │
│  ┌────────────────────────────────┐ │
│  │  Canton Sandbox                │ │
│  │  Port: 7575 (JSON Ledger API)  │ │
│  │  Port: 6865 (Admin API)        │ │
│  └────────────────────────────────┘ │
│                                      │
│  ┌────────────────────────────────┐ │
│  │  React WebApp                  │ │
│  │  Port: 3000                    │ │
│  │  → Connects to localhost:7575  │ │
│  └────────────────────────────────┘ │
│                                      │
└─────────────────────────────────────┘
```

## Files Created/Modified

### 1. `Dockerfile.unified`
Multi-stage Dockerfile that:
- Starts with the official Daml SDK image
- Installs Node.js 18
- Copies Daml project files
- **Builds the DAR file during Docker build** (no manual build needed!)
- Installs webapp dependencies
- Creates a startup script that runs both services

### 2. `docker-compose.yml` (Updated)
Simplified to use a single unified service instead of separate services for Canton and webapp.

### 3. `.dockerignore`
Optimizes Docker build by excluding unnecessary files.

## Prerequisites

1. **Docker Desktop**: Make sure Docker Desktop is installed and running
   - macOS: Download from https://www.docker.com/products/docker-desktop
   - Verify with: `docker --version`

2. **Daml Project Files**: Ensure you have:
   - `daml.yaml` configuration file
   - `daml/` directory with your Daml source files

   Note: The DAR file will be built automatically during the Docker build process!

## Setup Instructions

### Step 1: Start Docker Desktop
Ensure Docker Desktop is running on your machine.

### Step 2: Build the Docker Image
```bash
cd <project-root>
docker-compose build
```

This will:
- Pull the Daml SDK base image (with Daml SDK 3.3.0-snapshot.20250930.0)
- Build your Daml project into a .dar file
- Install Node.js 18 and webapp dependencies
- Create the unified container

### Step 3: Start the Services
```bash
docker-compose up
```

You should see:
1. Canton sandbox starting up
2. "Canton sandbox is ready!" message
3. React webapp starting
4. "Compiled successfully!" message

### Step 4: Access the Application
- **WebApp**: http://localhost:3000
- **Canton JSON API**: http://localhost:7575
- **Canton Admin API**: http://localhost:6865

## How It Works

1. **Startup Script** (`/app/start.sh`):
   - Starts Canton sandbox in the background
   - Waits for Canton to be ready (health check on `/v2/parties`)
   - Starts the React development server

2. **No CORS Issues**:
   - Both Canton and webapp run in the same container
   - Both services see each other on `localhost`
   - The webapp connects to `http://localhost:7575` without cross-origin issues

3. **Hot Reload**:
   - The webapp source is mounted as a volume
   - Changes to `webapp/src` are reflected immediately

## Troubleshooting

### Canton Sandbox Fails to Start
Check the logs:
```bash
docker-compose logs -f canton-webapp
```

### Port Already in Use
If ports 3000 or 7575 are in use:
```bash
# Find and stop processes using the ports
lsof -ti:3000 | xargs kill -9
lsof -ti:7575 | xargs kill -9
```

### Rebuild After Changes
```bash
docker-compose down
docker-compose build --no-cache
docker-compose up
```

### View Running Container
```bash
docker-compose ps
```

### Execute Commands Inside Container
```bash
docker-compose exec canton-webapp bash
```

## Development Workflow

### Making Changes to the WebApp
1. Edit files in `webapp/src/`
2. Changes are automatically reflected (hot reload)

### Making Changes to Daml Code
1. Edit files in `daml/`
2. Rebuild the DAR:
   ```bash
   daml build
   ```
3. Restart the container:
   ```bash
   docker-compose restart
   ```

### Stopping the Services
```bash
# Stop containers (keeps them for restart)
docker-compose stop

# Stop and remove containers
docker-compose down

# Stop, remove containers, and remove volumes
docker-compose down -v
```

## Production Considerations

For production deployment, consider:

1. **Build the React App**: Replace `npm start` with:
   ```bash
   npm run build
   serve -s build
   ```

2. **Use nginx**: Serve the built React app with nginx and proxy API calls to Canton

3. **Environment Variables**: Externalize configuration

4. **Health Checks**: The compose file already includes health checks

5. **Logging**: Configure proper log aggregation

## Testing the Setup

Once running, you can test the Canton API:

```bash
# List parties
curl http://localhost:7575/v2/parties

# Check OpenAPI documentation
curl http://localhost:7575/docs/openapi
```

## Next Steps

1. Start Docker Desktop
2. Run `docker-compose build`
3. Run `docker-compose up`
4. Visit http://localhost:3000

The CORS issues should now be resolved!
