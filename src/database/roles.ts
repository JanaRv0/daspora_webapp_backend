import 'dotenv/config';
import { Client } from 'pg';
async function roles() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url || !process.env.WEBSITE_DB_PASSWORD)
    throw new Error('Set MIGRATION_DATABASE_URL and WEBSITE_DB_PASSWORD');
  const client = new Client({
    connectionString: url,
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : false,
  });
  await client.connect();
  const password = process.env.WEBSITE_DB_PASSWORD;
  if (password.length < 24) throw new Error('Use a database password with at least 24 characters');
  const literal = "'" + password.replace(/'/g, "''") + "'";
  await client.query('CREATE SCHEMA IF NOT EXISTS dashboard');
  const existing = await client.query("SELECT 1 FROM pg_roles WHERE rolname='website_runtime'");
  if (!existing.rowCount)
    await client.query('CREATE ROLE website_runtime LOGIN PASSWORD ' + literal);
  await client.query('GRANT USAGE ON SCHEMA website, dashboard TO website_runtime');
  await client.query(
    'GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA website TO website_runtime',
  );
  await client.query('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA website TO website_runtime');
  await client.query('REVOKE ALL ON ALL TABLES IN SCHEMA dashboard FROM website_runtime');
  for (const view of ['public_country_statistics', 'public_contacts', 'public_map_items']) {
    const r = await client.query('SELECT to_regclass($1) AS name', ['dashboard.' + view]);
    if (r.rows[0].name)
      await client.query('GRANT SELECT ON dashboard.' + view + ' TO website_runtime');
  }
  await client.end();
  console.log(
    'Runtime role configured. Website tables are writable; dashboard tables are not. Only existing public portal views are readable.',
  );
}
roles().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
