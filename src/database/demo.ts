import 'dotenv/config';
import { hash } from 'bcryptjs';
import { randomBytes, createHash } from 'crypto';
import { readFile, writeFile, mkdir, copyFile, stat } from 'fs/promises';
import { resolve, dirname, extname, basename } from 'path';
import dataSource from './data-source';
import { ContentItem, ContentKind } from '../entities/content-item.entity';
import { StaffUser } from '../entities/staff-user.entity';
import { MediaAsset } from '../entities/media-asset.entity';
import { ReviewRecord } from '../entities/review-record.entity';
import { DemoPortalRecord } from '../entities/demo-portal-record.entity';
import { cleanRichContent } from '../common/rich-content';
import { detectFile } from '../media_storage/file-policy';
const { generate } = require('../../scripts/generate-demo-assets.cjs');
const countries = [
  ['Colombia', 4.57, -74.3],
  ['Ghana', 7.95, -1.02],
  ['Sri Lanka', 7.87, 80.77],
  ['Germany', 51.16, 10.45],
  ['United Kingdom', 55.38, -3.44],
  ['United States', 37.09, -95.71],
  ['Canada', 56.13, -106.35],
  ['Australia', -25.27, 133.78],
  ['Switzerland', 46.82, 8.23],
  ['France', 46.23, 2.21],
  ['Norway', 60.47, 8.47],
  ['United Arab Emirates', 23.42, 53.85],
] as const;
const labels: Record<string, string> = {
  page: 'Project page',
  partner: 'Partner institution',
  team: 'Researcher profile',
  news: 'Research update',
  event: 'Community exchange',
  publication: 'Research brief',
  conference: 'Conference contribution',
  meeting: 'Team meeting',
  newsletter: 'Project newsletter',
  gallery: 'Field perspectives',
  video: 'Video conversation',
};
async function run() {
  const assets = await generate();
  await dataSource.initialize();
  const users = dataSource.getRepository(StaffUser),
    content = dataSource.getRepository(ContentItem);
  await content.createQueryBuilder().update(ContentItem).set({ archived: true })
    .where('"isDemo" = true AND kind IN (:...kinds) AND archived = false', { kinds: ['team', 'partner'] })
    .execute();
  const seedAdmin = await users.findOneBy({
    email: process.env.ADMIN_EMAIL,
    role: 'admin',
    active: true,
  });
  if (!seedAdmin) throw new Error('Run the project seed before adding demo content');
  const admin: StaffUser = seedAdmin;
  const privacy = await content.findOneBy({ kind: 'page', slug: 'privacy' });
  if (
    privacy &&
    privacy.revision === 1 &&
    privacy.working.body.includes(
      'This initial development version has no visitor analytics enabled.',
    )
  ) {
    const text = privacy.working.body.replace(
      'This initial development version has no visitor analytics enabled.',
      'When enabled, website analytics records aggregate page views and daily browsing-session counts. The analytics database does not store raw session identifiers, IP addresses or browser fingerprints. A session identifier is kept in browser session storage and converted to a daily hash by the server.',
    );
    privacy.working.body = text;
    if (privacy.published) privacy.published.body = text;
    await content.save(privacy);
  }
  const accountsPath = resolve('../.local/demo-accounts.json');
  let credentials: any[] = [];
  try {
    credentials = JSON.parse(await readFile(accountsPath, 'utf8'));
  } catch {}
  const creators: StaffUser[] = [];
  for (let i = 1; i <= 13; i++) {
    const num = String(i).padStart(2, '0'),
      role = i === 13 ? 'admin' : 'creator',
      email = (i === 13 ? 'admin' : 'creator') + num + '@demo.invalid';
    let user = await users.findOneBy({ email });
    if (user && !user.isDemo) throw new Error('A demo email is already assigned to a real account');
    if (!user) {
      const password = 'Demo' + randomBytes(15).toString('base64url') + '9A';
      user = await users.save(
        users.create({
          name: i === 13 ? 'Demo Administrator' : 'Demo Content Creator ' + num,
          email,
          role,
          passwordHash: await hash(password, 12),
          isDemo: true,
        }),
      );
      credentials.push({ name: user.name, email, password, role });
    }
    if (i <= 12) creators.push(user);
  }
  await mkdir(dirname(accountsPath), { recursive: true });
  await writeFile(accountsPath, JSON.stringify(credentials, null, 2));
  let created = 0;
  const counts: Record<string, number> = {};
  async function media(file: string, category: string, ownerId: string) {
    const key = createHash('sha256')
        .update(file + ':' + category + ':' + ownerId)
        .digest('hex')
        .slice(0, 28),
      relativePath = category + '/demo/' + key + extname(file);
    const repo = dataSource.getRepository(MediaAsset),
      existing = await repo.findOneBy({ relativePath, ownerId });
    if (existing) return existing.id;
    const bytes = await readFile(file),
      type = await detectFile(bytes);
    const destination = resolve(process.env.UPLOAD_ROOT || './uploads', relativePath);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(file, destination);
    const result = await repo.save(
      repo.create({
        ownerId,
        relativePath,
        originalName: basename(file),
        mimeType: type.mime,
        size: bytes.length,
      }),
    );
    return result.id;
  }
  async function item(kind: ContentKind, index: number, status = 'published', suffix = '') {
    const num = String(index + 1).padStart(2, '0'),
      slug = 'demo-' + kind + '-' + num + suffix,
      existing = await content.findOneBy({ kind, slug });
    if (existing) {
      if (!existing.isDemo) throw new Error('A demo URL is already assigned to real content');
      return;
    }
    const asset = assets[index],
      country = countries[index][0],
      owner = ['page', 'partner', 'team'].includes(kind) ? admin : creators[index];
    const categories: Record<string, string> = {
      page: 'pages',
      partner: 'partners',
      team: 'team',
      news: 'news',
      event: 'events',
      publication: 'publications',
      conference: 'conferences',
      meeting: 'meetings',
      newsletter: 'newsletters',
      gallery: 'galleries',
      video: 'videos',
    };
    const category = categories[kind];
    const files = [kind === 'team' ? asset.avatar : kind === 'partner' ? asset.logo : asset.cover];
    if (kind === 'gallery') {
      files.push(assets[(index + 1) % 12].cover, assets[(index + 2) % 12].cover);
    }
    if (['event', 'publication', 'conference', 'newsletter', 'partner'].includes(kind))
      files.push(asset.pdf);
    if (['page', 'team', 'news', 'publication', 'meeting', 'video'].includes(kind))
      files.push(asset.word);
    const mediaIds = [];
    for (const file of files) mediaIds.push(await media(file, category, owner.id));
    const title =
      kind === 'partner'
        ? 'Demo Partner ' + num
        : kind === 'team'
          ? 'Demo Researcher ' + num
          : 'Demo: ' + labels[kind] + ' ' + num + ' in ' + country;
    const working: any = {
      title: title + (suffix ? ' - ' + status.replace('_', ' ') : ''),
      slug,
      summary:
        'Demonstration entry ' +
        num +
        ' for ' +
        country +
        '. Fictional content for testing the website, filters and approval workflow.',
      bodyFormat: 'html',
      body: cleanRichContent(
        '<p><strong>Demonstration material.</strong> This entry is fictional. It is not a real research finding, project event, partner institution or participant profile.</p><h2>About this example</h2><p>This ' +
          labels[kind].toLowerCase() +
          ' explores the website presentation for ' +
          country +
          '. It provides realistic lengths of content so visitors can test reading, searching and opening attachments.</p><h3>Topics in this example</h3><ul><li>Knowledge exchange and diaspora engagement</li><li>Community partnerships and health equity</li><li>Research communication and accessible resources</li></ul><p>The attached images, PDF brief and Word resource are demonstration assets. Follow the content approval process before publishing real material.</p>',
      ),
      mediaIds,
      country,
      category: ['Community health', 'Knowledge exchange', 'Research methods'][index % 3],
      imageAlt: 'Generated illustration for demo content ' + num,
      imageCredit: 'Original vector illustration generated for this demo',
    };
    if (['event', 'conference', 'meeting'].includes(kind)) {
      working.eventDate = new Date(Date.UTC(2026, 10, 1 + index * 2, 9, 0)).toISOString();
      working.endDate = new Date(Date.UTC(2026, 10, 1 + index * 2, 11, 0)).toISOString();
      working.location = 'Demo venue ' + num + ', ' + country;
    }
    if (kind === 'team') {
      working.designation = 'Demo Research Fellow';
      working.institution = 'Demo Partner ' + num;
      working.externalUrl = 'https://example.org';
    }
    if (kind === 'partner') working.externalUrl = 'https://example.org';
    if (['publication', 'conference', 'newsletter'].includes(kind)) delete working.category;
    if (kind === 'publication') working.doi = '10.0000/demo-global-health-' + num;
    if (kind === 'video') {
      working.videoUrl = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ';
      working.body +=
        '<p>The embedded public sample film tests the video player. It is not a project video.</p>';
    }
    const item = await content.save(
      content.create({
        kind,
        slug,
        creatorId: owner.id,
        isDemo: true,
        status,
        working,
        published: status === 'published' ? structuredClone(working) : null,
        publishedAt: status === 'published' ? new Date(Date.UTC(2026, 10, 22, 6, index)) : null,
        reviewNote:
          status === 'changes_requested'
            ? 'Demo feedback: clarify the audience and add a short summary of the next steps.'
            : '',
      }),
    );
    if (status !== 'draft') {
      const reviews = dataSource.getRepository(ReviewRecord);
      await reviews.save(
        reviews.create({
          contentId: item.id,
          actorId: status === 'submitted' ? owner.id : admin.id,
          action: status === 'published' ? 'approve' : status === 'submitted' ? 'submit' : 'return',
          revision: 1,
          note: item.reviewNote || 'Demo workflow record.',
        }),
      );
    }
    created++;
    counts[kind] = (counts[kind] || 0) + 1;
  }
  const kinds: ContentKind[] = [
    'page',
    'news',
    'event',
    'publication',
    'conference',
    'meeting',
    'newsletter',
    'gallery',
    'video',
  ];
  for (const kind of kinds) for (let i = 0; i < 12; i++) await item(kind, i);
  const recurring: ContentKind[] = [
    'news',
    'event',
    'publication',
    'conference',
    'meeting',
    'newsletter',
    'gallery',
    'video',
  ];
  for (let i = 0; i < 12; i++) {
    await item(recurring[i % 8], i, 'draft', '-draft');
    await item(recurring[(i + 1) % 8], i, 'submitted', '-review');
    await item(recurring[(i + 2) % 8], i, 'changes_requested', '-changes');
  }
  const memberPhotos = [
    '/images/profiles-colombian-team-image1.jpeg',
    '/images/sl-team-image1.png',
    '/images/fulda-team--germany-image1.jpeg',
    '/images/profiles-colombian-team-image2.jpeg',
    '/images/sl-team-image2.png',
    '/images/fulda-team--germany-image2.png',
    '/images/profiles-colombian-team-image3.jpg',
    '/images/sl-team-image3.jpeg',
    '/images/fulda-team--germany-image3.jpeg',
    '/images/profiles-colombian-team-image4.png',
    '/images/sl-team-image4.jpeg',
    '/images/profiles-colombian-team-image5.jpeg',
  ];
  const orgPhotos = [
    '/images/colombia.jpg',
    '/images/ghana.jpg',
    '/images/sri-lanka.jpg',
    '/images/research.jpg',
  ];
  const portal = dataSource.getRepository(DemoPortalRecord);
  for (let i = 0; i < 12; i++) {
    const [country, latitude, longitude] = countries[i],
      num = String(i + 1).padStart(2, '0');
    for (const type of ['member', 'organization', 'project'] as const) {
      const name = 'Demo ' + type[0].toUpperCase() + type.slice(1) + ' ' + num;
      const imageUrl =
        type === 'member'
          ? memberPhotos[i % memberPhotos.length]
          : type === 'organization'
            ? orgPhotos[i % orgPhotos.length]
            : null;
      const projectsCount = type === 'project' ? 1 : 1 + (i % 4);
      const existing = await portal.findOneBy({ type, name });
      if (existing) {
        if (!existing.imageUrl && imageUrl) {
          existing.imageUrl = imageUrl;
          existing.projectsCount = projectsCount;
          await portal.save(existing);
        }
        continue;
      }
      await portal.save(
        portal.create({
          type,
          name,
          country,
          latitude,
          longitude,
          email: type === 'project' ? null : type + num + '@example.invalid',
          website: type === 'project' ? null : 'https://example.org',
          designation:
            type === 'member'
              ? 'Demo Health Researcher'
              : type === 'organization'
                ? 'Demo Community Organisation'
                : 'Demo Health Partnership',
          imageUrl,
          projectsCount,
        }),
      );
    }
  }
  const manifest = {
    created,
    createdByType: counts,
    publishedDemoRecords: await content.countBy({ isDemo: true, status: 'published' }),
    demoRecords: await content.countBy({ isDemo: true }),
    demoStaff: await users.countBy({ isDemo: true }),
    portalRecords: await portal.count(),
    uniqueAssetFiles: 60,
    credentialsFile: '.local/demo-accounts.json',
    note: 'All demo records are fictional. Real source content and dashboard tables were not modified.',
  };
  await writeFile(resolve('../.local/demo-manifest.json'), JSON.stringify(manifest, null, 2));
  await dataSource.destroy();
  console.log(
    JSON.stringify(
      { ...manifest, credentialsFile: 'Saved locally; passwords are not printed' },
      null,
      2,
    ),
  );
}
run().catch((e) => {
  console.error('Demo seed failed:', e.message);
  process.exit(1);
});
