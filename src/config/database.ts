import path from 'path';
import knex, { Knex } from 'knex';
import dotenv from 'dotenv';

dotenv.config();

export const knexConfig: Knex.Config = {
  client: 'mysql2',
  connection: process.env.DATABASE_URL,
  pool: { min: 0, max: 10 },
  migrations: {
    tableName: 'knex_migrations',
    // Resolved from this file so it works from both src/ (ts-node, jest) and dist/ (compiled).
    directory: path.join(__dirname, '..', 'database', 'migrations'),
    loadExtensions: [path.extname(__filename)],
  },
};

const db = knex(knexConfig);

export default db;
