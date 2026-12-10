import 'reflect-metadata';
import 'dotenv/config';
if (process.env.GHD_DATABASE_TASK === 'true' && process.env.MIGRATION_DATABASE_URL)
  process.env.DATABASE_URL = process.env.MIGRATION_DATABASE_URL;
import { ContentEnhancements1795400000000 } from './migrations/1795400000000-content-enhancements';
import { PortalContactDetails1795500000000 } from './migrations/1795500000000-portal-contact-details';
import { Dissemination1795900000000 } from './migrations/1795900000000-dissemination';
import { DataSource } from 'typeorm';
import { entities } from '../entities';
import { InitialWebsite1795300000000 } from './migrations/1795300000000-initial-website';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : false,
  schema: 'website',
  entities,
  synchronize: false,
  migrations: [
    InitialWebsite1795300000000,
    ContentEnhancements1795400000000,
    PortalContactDetails1795500000000,
    Dissemination1795900000000,
  ],
  migrationsTableName: 'website_migrations',
});
