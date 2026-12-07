import dotenv from 'dotenv';

dotenv.config();

const required = ['DATABASE_URL', 'JWT_SECRET', 'KARMA_API_URL', 'KARMA_API_KEY'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

// Imported after the env check so the DB pool is never created with a missing connection string.
const { default: app } = require('./app') as typeof import('./app');
const { default: db } = require('./config/database') as typeof import('./config/database');

const port = Number(process.env.PORT ?? 3000);
const server = app.listen(port, () => {
  console.log(`Wallet service listening on port ${port}`);
});

const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down`);
  server.close(() => {
    db.destroy().finally(() => process.exit(0));
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
