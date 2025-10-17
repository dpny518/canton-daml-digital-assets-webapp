# Canton IOU Management Web App

A modern React-based web application for managing IOUs on the Canton ledger.

## Prerequisites Setup

### Step 1: Install Daml SDK 3.3.0
```bash
curl -sSL https://get.daml.com/ | sh -s 3.3.0-snapshot.20250930.0
```
You may need to adjust your PATH: `fpath=(~/.daml/zsh $fpath)`

### Step 2: Create Daml Project
```bash
daml new capstone --template quickstart-java
cd capstone
```

### Step 3: Build the Daml Archive
```bash
daml build
```
This creates `.daml/dist/quickstart-0.0.1.dar`

### Step 4: Test Smart Contracts
```bash
daml test
```

### Step 5: Start Canton Sandbox
```bash
daml sandbox --json-api-port 7575
```
Keep this terminal running. The sandbox will be available at `localhost:7575`

### Step 6: Upload DAR File (New Terminal)
```bash
curl -v -X POST 'http://localhost:7575/v2/packages' \
  -H "Content-Type: application/octet-stream" \
  --data-binary @.daml/dist/quickstart-0.0.1.dar
```
You should see `HTTP/1.1 200 OK`

### Step 7: Verify API is Working
```bash
curl localhost:7575/docs/openapi > openapi.yaml
```

### Step 8: Allocate Initial Parties
```bash
# Alice
curl -d '{"partyIdHint":"Alice", "identityProviderId": ""}' -H "Content-Type: application/json" -X POST localhost:7575/v2/parties

# Bob  
curl -d '{"partyIdHint":"Bob", "identityProviderId": ""}' -H "Content-Type: application/json" -X POST localhost:7575/v2/parties

# USD Bank
curl -d '{"partyIdHint":"USD_Bank", "identityProviderId": ""}' -H "Content-Type: application/json" -X POST localhost:7575/v2/parties

# EUR Bank
curl -d '{"partyIdHint":"EUR_Bank", "identityProviderId": ""}' -H "Content-Type: application/json" -X POST localhost:7575/v2/parties
```

### Step 9: Verify Parties
```bash
daml ledger list-parties
```
Should show: Alice, Bob, USD_Bank, EUR_Bank, sandbox

## Web App Setup

### Step 10: Install and Run Web App
```bash
cd webapp
npm install
npm start
```
Access at `http://localhost:3000`

## Features

- **Party Management**: Create new parties (users like Alice, Bob)
- **IOU Issuance**: Banks can issue IOUs to users
- **Balance Viewing**: See all user balances and IOUs
- **Transfer Management**: Accept IOU transfers
- **Real-time Updates**: Live data from Canton ledger

## Usage

1. **Create Parties**: Add new users like Alice, Bob using the "Create New Party" section
2. **Issue IOUs**: Select a bank (EUR/USD), user, and amount to issue an IOU
3. **View Balances**: See all user IOUs in the "User Balances" section
4. **Accept Transfers**: IOUs will automatically be accepted (can be extended for manual acceptance)

## API Integration

The app connects to your Canton ledger via:
- `/v2/parties` - Party management
- `/v2/commands/submit-and-wait-for-transaction` - Command submission
- `/v2/state/active-contracts` - Contract queries

## Architecture

- **Frontend**: React with Tailwind CSS
- **HTTP Client**: Axios for API calls
- **State Management**: React hooks
- **Styling**: Tailwind CSS for modern UI

## Extending

To add trading functionality:
1. Add trade proposal components
2. Implement observer management
3. Add trade acceptance flows
4. Extend contract queries for trade contracts

## Troubleshooting

- Ensure Canton sandbox is running on port 7575
- Verify DAR file is uploaded successfully
- Check that parties are allocated before using the web app
- Make sure you're in the correct directory for each command
