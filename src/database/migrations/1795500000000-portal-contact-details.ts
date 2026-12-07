import { MigrationInterface, QueryRunner } from 'typeorm';

export class PortalContactDetails1795500000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      'ALTER TABLE website.demo_portal_records ADD COLUMN IF NOT EXISTS image_url varchar(400), ADD COLUMN IF NOT EXISTS projects_count integer NOT NULL DEFAULT 1',
    );
  }

  async down(q: QueryRunner) {
    await q.query(
      'ALTER TABLE website.demo_portal_records DROP COLUMN IF EXISTS projects_count, DROP COLUMN IF EXISTS image_url',
    );
  }
}
