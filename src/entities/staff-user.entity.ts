import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';
export type StaffRole = 'admin' | 'creator';
@Entity({ schema: 'website', name: 'staff_users' })
export class StaffUser {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ default: false }) isDemo: boolean;
  @Column({ unique: true, length: 254 }) email: string;
  @Column({ length: 120 }) name: string;
  @Column({ select: false }) passwordHash: string;
  @Column({ type: 'varchar', length: 20 }) role: StaffRole;
  @Column({ default: true }) active: boolean;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
