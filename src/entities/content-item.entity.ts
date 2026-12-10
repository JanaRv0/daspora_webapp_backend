import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
export const CONTENT_KINDS = [
  'page',
  'partner',
  'team',
  'news',
  'event',
  'publication',
  'conference',
  'meeting',
  'newsletter',
  'gallery',
  'video',
] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];
export const GENERAL_KINDS: string[] = ['page', 'partner', 'team'];
export interface ContentDocument {
  bodyFormat?: 'plain' | 'html';

  title: string;
  slug: string;
  summary: string;
  body: string;
  country?: string;
  category?: string;
  eventDate?: string;
  eventTimeKnown?: boolean;
  endDate?: string;
  location?: string;
  doi?: string;
  externalUrl?: string;
  videoUrl?: string;
  mediaIds: string[];
  imageAlt?: string;
  imageCredit?: string;
  designation?: string;
  institution?: string;
  email?: string;
  phone?: string;
}
@Entity({ schema: 'website', name: 'content_items' })
@Index(['kind', 'slug'], { unique: true })
export class ContentItem {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ default: false }) isDemo: boolean;
  @Column({ type: 'varchar', length: 30 }) kind: ContentKind;
  @Column({ length: 160 }) slug: string;
  @Column('uuid') creatorId: string;
  @Column({ type: 'varchar', length: 30, default: 'draft' }) status: string;
  @Column({ type: 'jsonb' }) working: ContentDocument;
  @Column({ type: 'jsonb', nullable: true }) published: ContentDocument | null;
  @Column({ default: 1 }) revision: number;
  @Column({ type: 'text', default: '' }) reviewNote: string;
  @Column({ default: false }) archived: boolean;
  @Column({ type: 'timestamptz', nullable: true }) publishedAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
