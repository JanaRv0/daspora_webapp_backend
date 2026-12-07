import 'dotenv/config';
import { Client } from 'pg';
import dataSource from './data-source';
async function migrate() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : false,
  });
  await client.connect();
  await client.query('CREATE SCHEMA IF NOT EXISTS website');
  await client.end();
  await dataSource.initialize();
  await dataSource.runMigrations({ transaction: 'all' });
  await dataSource.destroy();
  console.log('Website migrations completed');
}
migrate().catch((e) => {
  console.error('Migration failed:', e.message);
  process.exit(1);
});
