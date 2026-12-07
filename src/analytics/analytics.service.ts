import demoMetrics from './demo-metrics.json';
import { BadRequestException } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { createHmac } from 'crypto';
import { PageViewDto } from './analytics.dto';
@Injectable()
export class AnalyticsService {
  constructor(private db: DataSource) {}
  enabled() {
    return process.env.ENABLE_ANALYTICS === 'true';
  }
  async record(dto: PageViewDto) {
    if (!this.enabled()) return { recorded: false };
    const secret = process.env.ANALYTICS_SECRET;
    if (!secret || secret.length < 32) throw new Error('Analytics secret is not configured');
    const day = new Date().toISOString().slice(0, 10),
      hash = createHmac('sha256', secret)
        .update(day + ':' + dto.sessionId)
        .digest('hex');
    if (dto.path.startsWith('/stories/')) {
      const [, , kind, slug] = dto.path.split('/');
      const rows = await this.db.query(
        'SELECT 1 FROM website.content_items WHERE kind=$1 AND slug=$2 AND published IS NOT NULL AND archived=false AND ("isDemo"=false OR $3::boolean) LIMIT 1',
        [kind, slug, process.env.SHOW_DEMO_CONTENT === 'true'],
      );
      if (!rows.length) return { recorded: false };
    }
    await this.db.transaction(async (m) => {
      const added = await m.query(
        'INSERT INTO website.analytics_sessions(day,session_hash) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING day',
        [day, hash],
      );
      await m.query(
        'INSERT INTO website.analytics_daily(day,views,sessions) VALUES($1,1,$2) ON CONFLICT(day) DO UPDATE SET views=website.analytics_daily.views+1,sessions=website.analytics_daily.sessions+EXCLUDED.sessions',
        [day, added.length ? 1 : 0],
      );
      await m.query(
        'INSERT INTO website.analytics_pages(day,path,views) VALUES($1,$2,1) ON CONFLICT(day,path) DO UPDATE SET views=website.analytics_pages.views+1',
        [day, dto.path],
      );
    });
    return { recorded: true };
  }
  async summary(days: number, demo = false) {
    const from = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
    if (demo) {
      if (process.env.SHOW_DEMO_CONTENT !== 'true')
        throw new BadRequestException('Demo analytics is disabled. Choose live metrics.');
      const daily = demoMetrics.filter((d) => d.day >= from),
        totals = daily.reduce(
          (a, d) => ({ views: a.views + d.views, sessions: a.sessions + d.sessions }),
          { views: 0, sessions: 0 },
        );
      const paths = [
        '/',
        '/about',
        '/partners',
        '/portal',
        '/news',
        '/events',
        '/publications',
        '/gallery',
        '/contact',
        '/credits',
      ];
      let remaining = totals.views;
      const pages = paths.map((path, i) => {
        const views =
          i === paths.length - 1 ? remaining : Math.floor((totals.views * (paths.length - i)) / 55);
        remaining -= views;
        return { path, views };
      });
      return {
        enabled: this.enabled(),
        demo: true,
        days,
        from,
        to: new Date().toISOString().slice(0, 10),
        totals,
        daily,
        pages,
      };
    }

    const daily = await this.db.query(
      'SELECT day::text,views,sessions FROM website.analytics_daily WHERE day >= $1 ORDER BY day',
      [from],
    );
    const pages = await this.db.query(
      'SELECT path,SUM(views)::int AS views FROM website.analytics_pages WHERE day >= $1 GROUP BY path ORDER BY views DESC,path LIMIT 15',
      [from],
    );
    return {
      enabled: this.enabled(),
      days,
      from,
      to: new Date().toISOString().slice(0, 10),
      totals: daily.reduce(
        (a: any, d: any) => ({ views: a.views + d.views, sessions: a.sessions + d.sessions }),
        { views: 0, sessions: 0 },
      ),
      daily,
      pages,
    };
  }
}
