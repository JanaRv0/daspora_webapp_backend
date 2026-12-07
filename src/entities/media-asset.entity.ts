import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';
@Entity({ schema: 'website', name: 'media_assets' })
export class MediaAsset {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') ownerId: string;
  @Column() originalName: string;
  @Column() relativePath: string;
  @Column() mimeType: string;
  @Column() size: number;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
