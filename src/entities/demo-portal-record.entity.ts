import { Entity, PrimaryGeneratedColumn, Column, Index } from 'typeorm';
@Entity({ schema: 'website', name: 'demo_portal_records' })
@Index(['type', 'name'], { unique: true })
export class DemoPortalRecord {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ length: 20 }) type: 'member' | 'organization' | 'project';
  @Column({ length: 180 }) name: string;
  @Column({ length: 80 }) country: string;
  @Column({ type: 'double precision' }) latitude: number;
  @Column({ type: 'double precision' }) longitude: number;
  @Column({ type: 'varchar', length: 254, nullable: true }) email: string | null;
  @Column({ type: 'varchar', length: 250, nullable: true }) website: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true }) designation: string | null;
  @Column({ name: 'image_url', type: 'varchar', length: 400, nullable: true }) imageUrl: string | null;
  @Column({ name: 'projects_count', type: 'int', default: 1 }) projectsCount: number;
}
