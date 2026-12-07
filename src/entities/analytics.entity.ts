import { Entity, PrimaryColumn, Column } from 'typeorm';
@Entity({ schema: 'website', name: 'analytics_daily' })
export class AnalyticsDaily {
  @PrimaryColumn({ type: 'date' }) day: string;
  @Column({ default: 0 }) views: number;
  @Column({ default: 0 }) sessions: number;
}
@Entity({ schema: 'website', name: 'analytics_pages' })
export class AnalyticsPage {
  @PrimaryColumn({ type: 'date' }) day: string;
  @PrimaryColumn({ length: 250 }) path: string;
  @Column({ default: 0 }) views: number;
}
@Entity({ schema: 'website', name: 'analytics_sessions' })
export class AnalyticsSession {
  @PrimaryColumn({ type: 'date' }) day: string;
  @PrimaryColumn({ name: 'session_hash', type: 'char', length: 64 }) sessionHash: string;
}
