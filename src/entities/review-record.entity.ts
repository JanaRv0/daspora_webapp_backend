import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';
@Entity({ schema: 'website', name: 'review_records' })
export class ReviewRecord {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') contentId: string;
  @Column('uuid') actorId: string;
  @Column() action: string;
  @Column() revision: number;
  @Column({ type: 'text', default: '' }) note: string;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
