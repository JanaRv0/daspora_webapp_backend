import { MigrationInterface, QueryRunner } from 'typeorm';
export class InitialWebsite1795300000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query('CREATE SCHEMA IF NOT EXISTS website');
    await q.query(`CREATE TABLE website.staff_users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email varchar(254) NOT NULL UNIQUE,
 name varchar(120) NOT NULL, "passwordHash" varchar NOT NULL,
 role varchar(20) NOT NULL CHECK(role IN ('admin','creator')), active boolean NOT NULL DEFAULT true,
 "createdAt" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE website.content_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind varchar(30) NOT NULL,
 slug varchar(160) NOT NULL, "creatorId" uuid NOT NULL REFERENCES website.staff_users(id),
 status varchar(30) NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','changes_requested','published')),
 working jsonb NOT NULL, published jsonb, revision integer NOT NULL DEFAULT 1,
 "reviewNote" text NOT NULL DEFAULT '', archived boolean NOT NULL DEFAULT false,
 "publishedAt" timestamptz, "createdAt" timestamptz NOT NULL DEFAULT now(),
 "updatedAt" timestamptz NOT NULL DEFAULT now(), UNIQUE(kind,slug))`);
    await q.query(`CREATE TABLE website.media_assets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL REFERENCES website.staff_users(id),
 "originalName" varchar NOT NULL, "relativePath" varchar NOT NULL, "mimeType" varchar NOT NULL,
 size integer NOT NULL CHECK(size>0), "createdAt" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE website.review_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "contentId" uuid NOT NULL REFERENCES website.content_items(id),
 "actorId" uuid NOT NULL REFERENCES website.staff_users(id), action varchar NOT NULL,
 revision integer NOT NULL, note text NOT NULL DEFAULT '', "createdAt" timestamptz NOT NULL DEFAULT now())`);
    await q.query(
      'CREATE INDEX content_public_idx ON website.content_items(kind,archived,"publishedAt")',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    for (const table of ['review_records', 'media_assets', 'content_items', 'staff_users'])
      await q.query('DROP TABLE website.' + table);
  }
}
