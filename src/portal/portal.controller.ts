import { Controller, Get, Query } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Public } from '../login/auth.guard';
import { PortalQueryDto } from '../common/dto';

@Controller('portal')
@Public()
export class PortalController {
  constructor(private db: DataSource) {}

  private async getColumnSet(schema: string, table: string): Promise<Set<string>> {
    const rows = await this.db.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2`,
      [schema, table],
    );
    return new Set(rows.map((r: { column_name: string }) => r.column_name));
  }

  @Get() async overview(@Query() query: PortalQueryDto) {
    if (process.env.DEMO_PORTAL === 'true') return this.demoOverview(query);
    const [views] = await this.db.query(
      `SELECT to_regclass('dashboard.public_country_statistics') AS stats, to_regclass('dashboard.public_contacts') AS contacts`,
    );
    if (!views?.stats || !views?.contacts)
      return {
        connected: false,
        message: 'The dashboard data connection is pending its PostgreSQL migration.',
        countries: [],
        contacts: [],
        totalContacts: 0,
        totals: { members: 0, organizations: 0, projects: 0 },
      };
    const countries = await this.db.query(
      'SELECT country, latitude, longitude, members, organizations, projects FROM dashboard.public_country_statistics ORDER BY country',
    );
    const countryProjects = new Map<string, number>(
      countries.map((r: any) => [String(r.country), Number(r.projects) || 0]),
    );
    const selected = query.country
      ? countries.filter((r: any) => r.country === query.country)
      : countries;
    const totals = selected.reduce(
      (a: any, r: any) => ({
        members: a.members + Number(r.members),
        organizations: a.organizations + Number(r.organizations),
        projects: a.projects + Number(r.projects),
      }),
      { members: 0, organizations: 0, projects: 0 },
    );

    const cols = await this.getColumnSet('dashboard', 'public_contacts');
    const imageCol = cols.has('image_url')
      ? 'image_url AS "imageUrl"'
      : cols.has('avatar')
        ? 'avatar AS "imageUrl"'
        : 'NULL::text AS "imageUrl"';
    const projectsCol = cols.has('projects_count')
      ? 'COALESCE(projects_count, 0)::int AS "projectsCount"'
      : 'NULL::int AS "projectsCount"';

    const typeFilter = query.type && query.type !== 'all' ? query.type : null;
    const searchPattern = query.search ? `%${query.search}%` : null;
    const whereClause = `WHERE ($1::text IS NULL OR country = $1)
      AND ($2::text IS NULL OR type = $2)
      AND ($3::text IS NULL OR name ILIKE $3 OR COALESCE(designation, '') ILIKE $3 OR country ILIKE $3 OR COALESCE(public_email, '') ILIKE $3)`;

    const rawContacts = await this.db.query(
      `SELECT id, name, country, type, designation, public_email AS email, public_phone AS phone, website, ${imageCol}, ${projectsCol}
       FROM dashboard.public_contacts
       ${whereClause}
       ORDER BY name LIMIT 24 OFFSET $4`,
      [query.country || null, typeFilter, searchPattern, (query.page - 1) * 24],
    );
    const contacts = rawContacts.map((c: any) => ({
      ...c,
      projectsCount:
        typeof c.projectsCount === 'number'
          ? c.projectsCount
          : Math.max(0, countryProjects.get(String(c.country)) ?? 0),
    }));
    const [mapView] = await this.db.query(
      `SELECT to_regclass('dashboard.public_map_items') AS map_items`,
    );
    const mapItems = mapView?.map_items
      ? await this.db.query(
          `SELECT id, type, name, description, location, country, latitude, longitude, image_url AS "imageUrl", email, website
           FROM dashboard.public_map_items
           WHERE ($1::text IS NULL OR country = $1)
           ORDER BY type, name`,
          [query.country || null],
        )
      : [];

    const [count] = await this.db.query(
      `SELECT count(*)::int AS total FROM dashboard.public_contacts ${whereClause}`,
      [query.country || null, typeFilter, searchPattern],
    );
    return {
      connected: true,
      countries,
      totals,
      contacts,
      mapItems,
      totalContacts: count.total,
      page: query.page,
    };
  }

  private async demoOverview(query: PortalQueryDto) {
    const countries = await this.db.query(
      `SELECT country,MIN(latitude) AS latitude,MIN(longitude) AS longitude,COUNT(*) FILTER(WHERE type='member')::int AS members,COUNT(*) FILTER(WHERE type='organization')::int AS organizations,COUNT(*) FILTER(WHERE type='project')::int AS projects FROM website.demo_portal_records GROUP BY country ORDER BY country`,
    );
    const countryProjects = new Map<string, number>(
      countries.map((c: any) => [String(c.country), Number(c.projects) || 1]),
    );
    const selected = query.country
      ? countries.filter((c: any) => c.country === query.country)
      : countries;

    const cols = await this.getColumnSet('website', 'demo_portal_records');
    const imageCol = cols.has('image_url')
      ? 'image_url AS "imageUrl"'
      : 'NULL::text AS "imageUrl"';
    const projectsCol = cols.has('projects_count')
      ? 'COALESCE(projects_count, 1)::int AS "projectsCount"'
      : 'NULL::int AS "projectsCount"';

    const typeFilter = query.type && query.type !== 'all' ? query.type : null;
    const searchPattern = query.search ? `%${query.search}%` : null;
    const whereClause = `WHERE type IN ('member','organization')
      AND ($1::text IS NULL OR country = $1)
      AND ($2::text IS NULL OR type = $2)
      AND ($3::text IS NULL OR name ILIKE $3 OR COALESCE(designation, '') ILIKE $3 OR country ILIKE $3 OR COALESCE(email, '') ILIKE $3)`;

    const rawContacts = await this.db.query(
      `SELECT id, name, country, type, designation, email, website, ${imageCol}, ${projectsCol}
       FROM website.demo_portal_records
       ${whereClause}
       ORDER BY name LIMIT 24 OFFSET $4`,
      [query.country || null, typeFilter, searchPattern, (query.page - 1) * 24],
    );
    const contacts = rawContacts.map((c: any) => ({
      ...c,
      projectsCount:
        typeof c.projectsCount === 'number'
          ? c.projectsCount
          : Math.max(1, countryProjects.get(String(c.country)) ?? 1),
    }));
    const [count] = await this.db.query(
      `SELECT COUNT(*)::int AS total FROM website.demo_portal_records ${whereClause}`,
      [query.country || null, typeFilter, searchPattern],
    );
    return {
      connected: false,
      demo: true,
      message:
        'Demonstration data: fictional contacts and counts for website testing. The live dashboard is not connected.',
      countries,
      contacts,
      totalContacts: count.total,
      page: query.page,
      totals: selected.reduce(
        (a: any, c: any) => ({
          members: a.members + c.members,
          organizations: a.organizations + c.organizations,
          projects: a.projects + c.projects,
        }),
        { members: 0, organizations: 0, projects: 0 },
      ),
    };
  }
}
