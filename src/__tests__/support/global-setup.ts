import 'dotenv/config';
import db from '../../config/database';

export default async function globalSetup(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must point at a disposable MySQL database to run the tests');
  }
  await db.migrate.latest();
  await db.destroy();
}
