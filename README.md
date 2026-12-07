# Lendsqr Wallet Backend

[![CI](https://github.com/Ghost-tech-ng/lendsqr-wallet-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/Ghost-tech-ng/lendsqr-wallet-backend/actions/workflows/ci.yml)

A wallet service for the Demo Credit mobile lending app, built with Node.js and TypeScript. Users can create an account, fund a wallet, transfer funds peer-to-peer and withdraw. Every sign-up is checked against the Lendsqr Adjutor Karma blacklist before the account is created.

## Why it's structured this way

This started as the Lendsqr backend engineering assessment (the "Demo Credit" wallet brief) and is built the way a fintech wallet service has to behave:

- **Atomic money movement.** Every balance change and its ledger entry are written in one database transaction. Transfers lock both wallets with `SELECT ... FOR UPDATE` in a fixed order, so concurrent requests cannot overdraw a wallet or deadlock each other.
- **Double-entry ledger.** A transfer writes a debit on the sender's wallet and a matching credit on the recipient's.
- **Idempotent funding.** The payment reference is stored under a unique constraint, so a replayed funding callback is rejected with `409` instead of crediting twice.
- **Fails closed.** If the Karma API is down or returns an unexpected response, registration is refused (`503`) rather than letting an unchecked user through.
- **No account enumeration.** Wrong password and unknown email return the same `401`.

## Architecture

```
src/
├── app.ts            Express app: security headers, rate limiting, routes, health check
├── index.ts          Entry point: env validation, server start, graceful shutdown
├── migrate.ts        Applies pending migrations (run by the container on start)
├── routes/           Route definitions with OpenAPI annotations
├── controllers/      HTTP layer, delegates to services
├── services/         Auth and wallet business logic, ledger operations
├── middleware/       JWT auth, Karma blacklist check, error handler
├── validators/       Joi request validation
├── errors/           Typed HTTP errors
├── config/           Knex/MySQL connection, Swagger spec
└── __tests__/        Jest + Supertest integration tests against a real MySQL database
```

## API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account and wallet (blocked if Karma-blacklisted) |
| POST | `/api/auth/login` | Authenticate and receive a JWT |
| GET | `/api/wallets/balance` | Current wallet balance |
| POST | `/api/wallets/fund` | Fund a wallet (idempotent on `payment_reference`) |
| POST | `/api/wallets/transfer` | Transfer funds to another user by email |
| POST | `/api/wallets/withdraw` | Withdraw funds |
| GET | `/health` | Liveness and database check |

Interactive docs are served at `/api-docs`.

## Run it with Docker

```bash
docker compose up --build
```

This starts MySQL 8.4 and the API on `http://localhost:3000`. The API container waits for the database to be healthy, applies migrations, then starts as a non-root user with a health check. Override `JWT_SECRET`, `KARMA_API_KEY` and `PORT` through your shell or a `.env` file.

## Run it locally

```bash
npm ci
cp .env.example .env   # point DATABASE_URL at your MySQL and add your Adjutor key
npm run migrate:dev
npm run dev
```

## Tests

The suite runs against a real MySQL database, because the guarantees that matter here (row locks, unique constraints, transactions) only exist in the database. The Karma API is stubbed.

```bash
docker run -d --name wallet-test-db -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=lendsqr_wallet_test -p 3307:3306 mysql:8.4
DATABASE_URL="mysql://root:root@127.0.0.1:3307/lendsqr_wallet_test?allowPublicKeyRetrieval=true" \
JWT_SECRET=test KARMA_API_URL=https://adjutor.example.test/v2 KARMA_API_KEY=test \
npm test
```

They cover registration, the blacklist and outage paths, login, auth guards, funding idempotency, transfers (including a concurrent overdraw attempt) and withdrawals.

## CI

GitHub Actions runs on every push and pull request:

1. **Typecheck, build and test.** Runs against a MySQL 8.4 service container.
2. **Docker smoke test.** Builds the image, starts the full `docker compose` stack, waits for both health checks, then calls `/health`, `/api-docs` and an API route through the running container.

## Stack

TypeScript · Node.js 22 · Express · Knex · MySQL 8 · JWT · Joi · Jest · Supertest · Swagger · Docker · GitHub Actions
