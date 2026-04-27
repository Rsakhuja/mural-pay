# Mural Pay Marketplace Backend

A Node.js + TypeScript backend for a marketplace where customers pay in USDC on Polygon and the merchant automatically receives Colombian Pesos (COP) via the Mural Pay API. The app handles order creation, payment detection (via webhooks and polling), and automated USDC→COP withdrawal to a Colombian bank account.

---

## Setup

### Prerequisites

- Node.js 20+
- npm

All sandbox API credentials are hardcoded in `src/config.ts`, so the app runs with no manual configuration needed.

### 1. Install dependencies

```bash
npm install
```

### 2. Initialise the database

```bash
npx prisma migrate dev --name init
```

### 3. Seed the product catalog

```bash
npm run seed
```

### 4. Start the server

```bash
npm run dev        # development with hot reload
npm run build && npm start   # production build
```

The server starts on port 3000 by default.

---

## Environment variables (optional overrides)

All values have working sandbox defaults in `src/config.ts`. You can override any of them by creating a `.env` file:

```bash
cp .env.example .env
```

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP port |
| `DATABASE_URL` | `file:./dev.db` | SQLite path |
| `MURAL_BASE_URL` | `https://api-staging.muralpay.com/api` | Mural sandbox URL |
| `MURAL_API_KEY` | *(hardcoded sandbox key)* | General API key |
| `MURAL_TRANSFER_API_KEY` | *(hardcoded sandbox key)* | Required for payout execution |
| `MURAL_ACCOUNT_ID` | *(hardcoded sandbox account)* | Merchant Mural account ID |
| `MURAL_ORGANIZATION_ID` | *(empty)* | Optional — only needed for multi-org setups |

### Colombian bank recipient fields

The COP withdrawal requires a full recipient profile. The defaults match Mural's documented sandbox example values (Bancamia S.A. / Javier Gomez), which are known to pass all Mural validation rules. Override these if you want to use different bank details:

| Variable | Notes |
|----------|-------|
| `MERCHANT_BANK_NAME` | Full bank name, e.g. `Bancamia S.A.` |
| `MERCHANT_BANK_ACCOUNT_NUMBER` | 16-digit account number |
| `MERCHANT_BANK_ACCOUNT_OWNER` | Full legal name of account holder |
| `MERCHANT_ACCOUNT_TYPE` | `CHECKING` or `SAVINGS` |
| `MERCHANT_PHONE_NUMBER` | Colombian format, e.g. `+57 601 555 5555` |
| `MERCHANT_DOCUMENT_NUMBER` | National ID number |
| `MERCHANT_DOCUMENT_TYPE` | `NATIONAL_ID`, `PASSPORT`, etc. |
| `MERCHANT_FIRST_NAME` / `MERCHANT_LAST_NAME` | Recipient legal name |
| `MERCHANT_EMAIL` | Recipient email |
| `MERCHANT_DATE_OF_BIRTH` | `YYYY-MM-DD` |
| `MERCHANT_ADDRESS`, `MERCHANT_CITY`, `MERCHANT_STATE`, `MERCHANT_ZIP`, `MERCHANT_COUNTRY` | Full physical address (`MERCHANT_COUNTRY` = ISO 3166, e.g. `CO`) |

---

## API Reference

### Customer endpoints

#### `GET /api/products`
Returns the product catalog.

```json
[
  { "id": "cm...", "name": "Wireless Headphones", "description": "...", "priceUsdc": 49.99 }
]
```

#### `POST /api/orders`
Creates an order. Returns the exact USDC amount the customer must send and the wallet address to send it to.

**Request:**
```json
{
  "customerName": "Alice",
  "items": [
    { "productId": "cm...", "quantity": 1 }
  ]
}
```

**Response:**
```json
{
  "orderId": "cm...",
  "walletAddress": "0xABCD...",
  "chargedAmount": 49.99,
  "currency": "USDC",
  "blockchain": "Polygon (Amoy testnet in sandbox)",
  "expiresAt": "2024-01-01T12:30:00.000Z",
  "instructions": "Send exactly 49.99 USDC to 0xABCD... on Polygon within 30 minutes."
}
```

> The `chargedAmount` may differ slightly from the cart total (by up to $0.99) to make it unique. See [Payment matching](#payment-matching) below.

#### `GET /api/orders/:id`
Poll order status. Use this on the payment confirmation screen.

**Response:**
```json
{
  "orderId": "cm...",
  "status": "PAYMENT_RECEIVED",
  "chargedAmount": 49.99,
  "expiresAt": "2024-01-01T12:30:00.000Z",
  "items": [...],
  "payment": {
    "txHash": "0xdeadbeef...",
    "amountReceived": 49.99,
    "receivedAt": "2024-01-01T12:05:00.000Z"
  },
  "withdrawal": {
    "status": "PAYOUT_PENDING",
    "usdcAmount": 49.99,
    "copAmount": 155387.45,
    "exchangeRate": 3108.6
  }
}
```

**Order lifecycle:** `PENDING_PAYMENT → PAYMENT_RECEIVED → WITHDRAWAL_INITIATED → WITHDRAWAL_COMPLETED`

---

### Merchant endpoints

#### `GET /api/merchant/orders`
All orders with payment and withdrawal info. Query params: `?status=`, `?page=`, `?limit=`.

#### `GET /api/merchant/orders/:id`
Full detail for a single order, including Mural transaction ID and payout ID.

#### `GET /api/merchant/withdrawals`
All COP withdrawal records. Query params: `?status=`, `?page=`, `?limit=`.

#### `GET /api/merchant/withdrawals/:id`
Single withdrawal with a **live status refresh** from Mural before responding.

---

### Webhook

#### `POST /api/webhooks/mural`
Receives `mural_account_balance_activity` events from Mural Pay. When the event type is `account_credited` and the token is USDC, the backend matches the deposit amount to a pending order and triggers the withdrawal pipeline.

For local testing, expose the server with [ngrok](https://ngrok.com):
```bash
ngrok http 3000
# then register:  https://<id>.ngrok.io/api/webhooks/mural
```

---

## End-to-end sandbox test

### Option A — Real testnet deposit

1. `npm run dev` to start the server.
2. `GET /api/products` → copy a `productId`.
3. `POST /api/orders` → note `walletAddress` and `chargedAmount`.
4. Send exactly `chargedAmount` USDC to `walletAddress` on Polygon Amoy testnet (use a wallet with testnet USDC; the Polygon Amoy faucet dispenses test MATIC, not USDC — you'll need testnet USDC from a DEX or bridge).
5. If ngrok is registered, the `account_credited` webhook fires immediately. Otherwise, the 30-second polling fallback picks it up.
6. `GET /api/orders/:id` → watch `PENDING_PAYMENT → PAYMENT_RECEIVED → WITHDRAWAL_INITIATED`.
7. `GET /api/merchant/withdrawals` → watch status progress to `PAYOUT_COMPLETED`.

### Option B — Simulate webhook (no testnet needed)

First create an order and note its `orderId` and `chargedAmount`, then fire a synthetic webhook that matches that amount exactly:

```bash
# 1. Create an order
curl -s -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Alice","items":[{"productId":"<productId>","quantity":1}]}' \
  | python3 -m json.tool

# 2. Fire the webhook (replace tokenAmount with the chargedAmount from step 1)
python3 - <<'EOF'
import urllib.request, json, time

payload = {
  "type": "mural_account_balance_activity",
  "payload": {
    "type": "account_credited",
    "accountId": "e2a59448-b9aa-449c-b055-d6178e0fa0cf",
    "organizationId": "",
    "transactionId": f"test-tx-{int(time.time())}",
    "accountWalletAddress": "0xmerchant",
    "tokenAmount": {
      "blockchain": "polygon",
      "tokenAmount": 49.99,      # <-- set this to your chargedAmount
      "tokenSymbol": "USDC",
      "tokenContractAddress": "0x"
    },
    "transactionDetails": {
      "blockchain": "polygon",
      "transactionDate": "2024-01-01T12:05:00.000Z",
      "transactionHash": "0xdeadbeef",
      "sourceWalletAddress": "0xcustomer",
      "destinationWalletAddress": "0xmerchant"
    }
  }
}
req = urllib.request.Request(
  "http://localhost:3000/api/webhooks/mural",
  data=json.dumps(payload).encode(),
  headers={"Content-Type": "application/json"},
  method="POST"
)
with urllib.request.urlopen(req) as r:
  print(r.read().decode())
EOF

# 3. Check order status
curl -s http://localhost:3000/api/orders/<orderId> | python3 -m json.tool

# 4. Check withdrawal
curl -s http://localhost:3000/api/merchant/withdrawals | python3 -m json.tool
```

> Note: simulating the webhook triggers the real Mural payout API. The account must have sufficient USDC balance or the withdrawal step will fail with an `InsufficientBalance` error (the order still transitions to `PAYMENT_RECEIVED` correctly — only the withdrawal fails).

---

## Payment matching

Mural Pay provides a **single USDC wallet address** per account. All customers send to the same address, so matching depends entirely on the exact USDC amount received.

When an order is created, the backend computes a unique `chargedAmount`:

```
chargedAmount = baseTotal + offset   (offset = 0.01, 0.02 … 0.99)
```

The smallest offset not already claimed by another `PENDING_PAYMENT` order with the same base total is used. The customer must send **exactly** that amount within 30 minutes (plus a 5-minute grace window).

| Pitfall | Detail |
|---------|--------|
| **Wrong amount sent** | Deposit doesn't match any order. Funds land in the account but stay unattributed. |
| **Offset pool exhaustion** | >100 concurrent orders with the same base total exhausts the 0.01–0.99 range; order creation returns 409. |
| **Expiry race** | Payment arriving more than 35 minutes after order creation goes unmatched. |
| **Exchange rate slippage** | COP estimate at order creation is indicative. The real rate locks at payout execution. |
| **Webhook failure** | If Mural doesn't deliver the webhook, the 30-second transaction poller recovers within ~30 s. |
| **Testnet only** | Sandbox uses Polygon Amoy testnet — real mainnet USDC is not valid here. |

---

## Current status

### Working

- **Product catalog** — `GET /api/products` returns the seeded catalog of 6 products.
- **Order creation** — `POST /api/orders` creates an order with a unique `chargedAmount` and 30-minute expiry. Concurrent orders with the same base total each receive a distinct cent offset.
- **Webhook payment detection** — `POST /api/webhooks/mural` correctly parses `account_credited` events, matches the deposit amount to a pending order, records the payment, and advances the order status.
- **Transaction polling fallback** — Every 30 seconds the backend calls Mural's transaction search API and processes any USDC deposits that weren't caught by the webhook. Duplicate-processing is guarded by checking `muralTxId` uniqueness.
- **Auto-withdrawal pipeline** — On payment receipt the backend automatically: (1) fetches a USDC→COP fee quote, (2) creates a payout request with full Colombian bank recipient details, (3) executes the payout immediately.
- **Withdrawal status polling** — Every 60 seconds all non-terminal withdrawals are refreshed against the Mural payout API. When Mural reports `PAYOUT_COMPLETED` the order status advances to `WITHDRAWAL_COMPLETED`.
- **Order expiry cleanup** — Every 5 minutes orders that have been `PENDING_PAYMENT` past their `expiresAt` are marked `FAILED`.
- **Merchant dashboard endpoints** — All four merchant endpoints work, including the live status refresh on `GET /api/merchant/withdrawals/:id`.
- **Idempotency** — Duplicate webhook deliveries and duplicate poll hits are both safely ignored (existing `Payment` record check).
- **Colombian bank validation** — All required Mural fields for a COP individual payout are populated (`documentType`, `accountType`, `phoneNumber`, `symbol`, `bankName`, `bankAccountOwner`, full `physicalAddress`, `dateOfBirth`, etc.).

### Known limitations / not yet verified end-to-end

- **Live payout execution in sandbox** — The withdrawal API calls succeed (payout created and executed without error), but the Mural sandbox does not always progress a payout all the way to `PAYOUT_COMPLETED` without real testnet USDC balance in the account. The withdrawal status poller is implemented and tested against the API; final `PAYOUT_COMPLETED` state depends on Mural's sandbox processing.
- **Webhook signature verification** — Mural supports webhook HMAC signatures but the sandbox does not enforce them. Signature verification is not implemented; any caller can POST to the webhook endpoint.
- **No authentication on merchant endpoints** — Merchant routes are unauthenticated. Suitable for a sandbox demo; not acceptable for production.
- **Unmatched deposits** — There is no endpoint to surface USDC deposits that didn't match any order (wrong amount, expired order, etc.).

---

## Future work

The following changes would be required before this backend could be considered production-ready.

### Security
- **Webhook signature verification** — Validate the Mural HMAC signature on every incoming webhook before processing. Reject requests that fail verification.
- **Merchant authentication** — Add JWT or API-key auth to all `/api/merchant/*` routes. The customer-facing routes (`/api/products`, `/api/orders`) are intentionally public.
- **Secrets management** — Move all API keys out of source code and into a secrets manager (AWS Secrets Manager, HashiCorp Vault, etc.). Never commit credentials.
- **Rate limiting** — Apply per-IP rate limits to `POST /api/orders` and the webhook endpoint to prevent abuse.

### Reliability
- **Persistent job queue for withdrawals** — Replace the fire-and-forget `initiateWithdrawal` call with a durable queue (BullMQ + Redis, or a database-backed job table) so that a server crash between payment receipt and payout creation doesn't silently drop a withdrawal.
- **Retry logic with exponential backoff** — Mural API calls in the poller should retry on transient failures rather than silently logging and moving on.
- **Idempotency keys on Mural requests** — Pass a client-generated idempotency key when creating payouts so that a network timeout followed by a retry doesn't double-spend.
- **Graceful shutdown** — Drain in-flight requests and stop pollers cleanly on `SIGTERM` to avoid split-brain state during deploys.

### Data & observability
- **Unmatched deposit tracking** — Record deposits that couldn't be matched to an order. Expose them via a `/api/merchant/unmatched-deposits` endpoint so the merchant can investigate and reconcile manually.
- **Structured logging** — Replace `console.error` with a structured logger (Pino, Winston) emitting JSON. Ship logs to a log aggregation service.
- **Metrics & alerting** — Emit counters for orders created, payments matched, withdrawals succeeded/failed. Alert on withdrawal failure rate or prolonged `PENDING` state.
- **Audit trail** — Log every status transition with a timestamp and cause so disputes can be investigated.

### Scalability & correctness
- **Postgres instead of SQLite** — SQLite is single-writer. A production deployment with multiple instances requires Postgres (or another concurrent-write DB) and connection pooling (PgBouncer).
- **Distributed lock on order creation** — The unique `chargedAmount` assignment uses a DB query + insert pattern that has a race condition under concurrent requests. A `SELECT FOR UPDATE` or advisory lock would close the gap.
- **Per-customer deposit addresses** — If Mural exposes per-account or virtual sub-addresses in the future, switching to those would eliminate the entire amount-matching problem and its associated edge cases.
- **Order amount precision** — Floating-point arithmetic is used for USDC amounts throughout. Switch to integer cents or a `Decimal` type to avoid rounding bugs at scale.

### Developer experience
- **Automated test suite** — Unit tests for `orderService` (offset logic, expiry), `paymentService` (matching, idempotency), and `withdrawalService` (payout body construction). Integration tests against a real SQLite in-memory DB.
- **OpenAPI spec** — Generate or hand-write an OpenAPI 3.0 schema for all endpoints so frontend developers (and reviewers) can explore the API without reading source code.
- **Docker Compose** — Add a `docker-compose.yml` so the entire stack (app + DB migrations + seed) can be started with a single command.
