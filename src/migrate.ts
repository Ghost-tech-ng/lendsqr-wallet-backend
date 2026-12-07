import db from './config/database';

async function main(): Promise<void> {
  const [batch, applied] = await db.migrate.latest();
  console.log(applied.length ? `Batch ${batch}: ${applied.join(', ')}` : 'Database already up to date');
}

main()
  .catch((error: unknown) => {
    console.error('Migration failed', error);
    process.exitCode = 1;
  })
  .finally(() => db.destroy());
