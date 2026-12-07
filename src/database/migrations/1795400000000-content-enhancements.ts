import { MigrationInterface, QueryRunner } from 'typeorm';
export class ContentEnhancements1795400000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      'ALTER TABLE website.content_items ADD COLUMN "isDemo" boolean NOT NULL DEFAULT false',
    );
    await q.query(
      'ALTER TABLE website.staff_users ADD COLUMN "isDemo" boolean NOT NULL DEFAULT false',
    );
    await q.query(
      'CREATE TABLE website.analytics_daily (day date PRIMARY KEY, views integer NOT NULL DEFAULT 0, sessions integer NOT NULL DEFAULT 0)',
    );
    await q.query(
      'CREATE TABLE website.analytics_pages (day date NOT NULL, path varchar(250) NOT NULL, views integer NOT NULL DEFAULT 0, PRIMARY KEY(day,path))',
    );
    await q.query(
      'CREATE TABLE website.analytics_sessions (day date NOT NULL, session_hash char(64) NOT NULL, PRIMARY KEY(day,session_hash))',
    );
    await q.query(
      `CREATE TABLE website.demo_portal_records (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), type varchar(20) NOT NULL CHECK(type IN ('member','organization','project')), name varchar(180) NOT NULL, country varchar(80) NOT NULL, latitude double precision NOT NULL, longitude double precision NOT NULL, email varchar(254), website varchar(250), designation varchar(200), UNIQUE(type,name))`,
    );
  }
  async down(q: QueryRunner) {
    for (const t of [
      'demo_portal_records',
      'analytics_sessions',
      'analytics_pages',
      'analytics_daily',
    ])
      await q.query('DROP TABLE website.' + t);
    await q.query('ALTER TABLE website.content_items DROP COLUMN "isDemo"');
    await q.query('ALTER TABLE website.staff_users DROP COLUMN "isDemo"');
  }
}
