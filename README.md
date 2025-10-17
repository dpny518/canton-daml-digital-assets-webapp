# Canton IOU WebApp - Digital Assets Management

## Overview

A full-featured web application for managing digital IOUs (I Owe You) on the Canton blockchain platform using Daml smart contracts.

### Features

- 🏦 **Bank Party Management**: Automatically create EUR and USD bank parties
- 👥 **User Management**: Create and manage multiple user parties
- 💰 **IOU Issuance**: Banks can issue IOUs to users in EUR or USD
- 🔄 **User-to-User Transfers**: Transfer IOUs between users using the propose-accept pattern
- ✅ **Transfer Acceptance**: Accept incoming IOU transfers with one click
- 📊 **Real-time Balances**: View all user IOU balances in real-time
- 📋 **Pending Transfers**: Track all pending IOU transfers awaiting acceptance

### Technology Stack

- **Canton Daml Smart Contracts**: IOU template with transfer capabilities
- **React WebApp**: Modern UI with TailwindCSS styling
- **Docker**: Containerized deployment for the webapp
- **Canton Sandbox**: Local Canton ledger for development

## Solution to CORS Issues

The webapp runs in Docker and connects to the Canton sandbox running on your host machine via `host.docker.internal`. This eliminates CORS issues while keeping the Canton sandbox stable.

## Prerequisites

1. **Daml SDK 3.3.0-snapshot.20250930.0**
   ```bash
   curl -sSL https://get.daml.com/ | sh -s 3.3.0-snapshot.20250930.0
   ```

2. **Docker Desktop** - Must be running

3. **Built DAR file** - Already present in `.daml/dist/quickstart-0.0.1.dar`

## Quick Start

### Step 1: Start Canton Sandbox (on Host)

In one terminal, run:

```bash
cd <project-root>
daml sandbox --json-api-port 7575
```

This starts the Canton sandbox with the JSON Ledger API on port 7575.

###Step 2: Start WebApp (in Docker)

In another terminal, run:

```bash
cd <project-root>
docker-compose up --build
```

This builds and starts the React webapp in a Docker container.

### Step 3: Access the Application

- **WebApp**: http://localhost:3000
- **Canton JSON API**: http://localhost:7575

## How It Works

```
┌─────────────────────────┐
│   Host Machine          │
│                         │
│   Canton Sandbox        │
│   Port: 7575            │
│          ↑              │
│          │              │
│   ┌──────┴────────┐     │
│   │ Docker        │     │
│   │               │     │
│   │  WebApp       │     │
│   │  Port: 3000   │     │
│   │               │     │
│   │  Connects to: │     │
│   │  host.docker. │     │
│   │  internal:7575│     │
│   └───────────────┘     │
└─────────────────────────┘
```

### Key Configuration

- **`host.docker.internal`**: Docker special DNS that resolves to the host machine's IP
- **`extra_hosts`**: Ensures the DNS resolution works on all platforms
- **Proxy Setup**: The webapp uses `http-proxy-middleware` to proxy `/v2/*` requests to Canton

## Development Workflow

### Making Changes to WebApp

1. Edit files in `webapp/src/`
2. Changes are automatically reflected (hot reload via volume mount)

### Making Changes to Daml Smart Contracts

1. Stop Canton sandbox (Ctrl+C)
2. Edit files in `daml/` directory
3. Rebuild: `daml build`
4. Restart Canton sandbox: `daml sandbox --json-api-port 7575`

### Viewing Logs

**Canton logs**: Check the terminal where Canton is running

**WebApp logs**:
```bash
docker-compose logs -f webapp
```

## Troubleshooting

### Canton Won't Start

**Issue**: "Segmentation fault" when running in Docker
**Solution**: Run Canton on the host (not in Docker) as shown above

### WebApp Can't Connect to Canton

**Issue**: CORS errors or connection refused
**Solution**:
1. Ensure Canton is running on host: `curl http://localhost:7575/v2/parties`
2. Verify Docker can reach host: `docker-compose exec webapp curl http://host.docker.internal:7575/v2/parties`

### Port Already in Use

```bash
# Find and kill processes using port 3000 or 7575
lsof -ti:3000 | xargs kill -9
lsof -ti:7575 | xargs kill -9
```

### Hot Reload Not Working

```bash
docker-compose restart webapp
```

## Stopping the Application

1. **Stop WebApp**: `docker-compose down`
2. **Stop Canton**: Ctrl+C in the Canton terminal

## Testing the Setup

Once both services are running:

```bash
# Test Canton API
curl http://localhost:7575/v2/parties

# Test WebApp (in browser)
open http://localhost:3000
```

## Architecture Details

### Why Not Run Canton in Docker?

The Daml SDK Docker image has compatibility issues causing segmentation faults when running the sandbox. Running Canton on the host avoids this issue.

### How Does the WebApp Reach Canton?

1. WebApp runs in Docker container
2. Docker provides `host.docker.internal` DNS
3. This resolves to the host machine's IP
4. WebApp connects to `http://host.docker.internal:7575`
5. No CORS issues because the proxy handles it

### Proxy Configuration

The webapp (`setupProxy.js`) proxies all `/v2/*` requests to Canton:

```javascript
app.use('/v2', createProxyMiddleware({
  target: process.env.REACT_APP_CANTON_URL,
  changeOrigin: true,
}));
```

This means:
- Browser → `http://localhost:3000/v2/parties`
- Proxied to → `http://host.docker.internal:7575/v2/parties`
- No CORS errors!

## Using the Application

### 1. Setup Bank Parties

When you first open the app, you'll see a yellow notification to create bank parties:
- Click "Create Bank Parties" to automatically create EUR_Bank and USD_Bank
- These banks are required to issue IOUs

### 2. Create User Parties

In the "Create New Party" section:
- Enter a party name (e.g., "Alice", "Bob", "Charlie")
- Click "Create Party"
- Repeat to create multiple users

### 3. Issue IOUs

In the "Issue IOU" section:
- Select a bank (EUR or USD)
- Select a user to receive the IOU
- Enter the amount
- Click "Issue IOU"
- The IOU will appear as a pending transfer for the user

### 4. Accept IOUs

In the "Pending IOU Transfers" section:
- Users will see IOUs sent to them
- Click "Accept Transfer" to accept the IOU
- The IOU will move to the user's balance

### 5. Transfer IOUs Between Users

In the "User Balances" section:
- Each IOU has a "Transfer to User" button
- Click it to see transfer options
- Select the recipient from the dropdown
- Click "Send" to initiate the transfer
- The recipient can then accept it in their pending transfers

### 6. View Balances

The "User Balances" section shows:
- All IOUs owned by each user
- The amount and currency
- The original issuer (bank)
- Transfer options for each IOU

## Complete Workflow Example

```
1. Create Banks: EUR_Bank, USD_Bank (automatic)
2. Create Users: Alice, Bob, Charlie
3. EUR_Bank issues 100 EUR to Alice
4. Alice accepts the IOU → Now has 100 EUR
5. Alice transfers 30 EUR to Bob
6. Bob accepts the transfer → Now has 30 EUR
7. Alice's balance: 70 EUR, Bob's balance: 30 EUR
```

## Project Structure

```
capstone/
├── daml/                    # Daml smart contracts
│   └── Main.daml           # IOU template with Transfer choice
├── webapp/                  # React web application
│   ├── src/
│   │   ├── App.js          # Main application component
│   │   ├── App.css         # TailwindCSS styles
│   │   └── setupProxy.js   # Proxy configuration for Canton API
│   ├── Dockerfile          # Docker configuration for webapp
│   └── package.json        # NPM dependencies
├── docker-compose.yml       # Docker Compose configuration
├── .daml/                   # Daml build outputs
│   └── dist/
│       └── quickstart-0.0.1.dar  # Compiled smart contract
└── README.md               # This file
```

## API Integration

The webapp integrates with Canton's JSON Ledger API v2:

- **Party Management**: `/v2/parties` - Create and list parties
- **Command Submission**: `/v2/commands/submit-and-wait-for-transaction` - Execute choices
- **Active Contracts**: `/v2/state/active-contracts` - Query current state

All API calls are proxied through the webapp to avoid CORS issues.

## Contributing

Contributions are welcome! This project demonstrates:
- Canton/Daml smart contract development
- React frontend integration with Canton ledger
- Docker containerization for blockchain applications
- Propose-accept patterns for asset transfers

## License

MIT

## Support

For issues or questions:
- Check the troubleshooting section above
- Review Canton documentation: https://docs.daml.com/
- Open an issue on GitHub

---

Built with ❤️ using Canton and Daml
