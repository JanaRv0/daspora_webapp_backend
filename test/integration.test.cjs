require('reflect-metadata');
require('dotenv/config');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { Client } = require('pg');
const { randomUUID } = require('node:crypto');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { hash } = require('bcryptjs');
const sharp = require('sharp');
let app, db, admin, alice, bob, http, folder;
const suffix = randomUUID().slice(0, 8);
const password = 'TestPassword123!';
const document = (slug, more = {}) => ({
  kind: 'news',
  title: 'Research update',
  slug: slug + '-' + suffix,
  summary: 'A meaningful research summary.',
  body: 'Project research update for integration testing.',
  mediaIds: [],
  ...more,
});
async function login(email) {
  const r = await http.post('/api/auth/login').send({ email, password });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.accessToken;
}
const auth = (token) => ({ Authorization: 'Bearer ' + token });
before(async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !new URL(url).pathname.endsWith('_test'))
    throw new Error('TEST_DATABASE_URL must point to a dedicated database ending in _test');
  process.env.DATABASE_URL = url;
  process.env.DEMO_PORTAL = 'false';
  process.env.ENABLE_ANALYTICS = 'true';
  process.env.ANALYTICS_SECRET = 'analytics-integration-test-key-at-least-32-characters';
  process.env.JWT_SECRET = 'integration-test-secret-at-least-32-characters';
  folder = await mkdtemp(join(tmpdir(), 'ghd-test-'));
  process.env.UPLOAD_ROOT = folder;
  const client = new Client({ connectionString: url });
  await client.connect();
  await client.query('CREATE SCHEMA IF NOT EXISTS website');
  await client.end();
  const ds = require('../dist/database/data-source').default;
  await ds.initialize();
  await ds.runMigrations();
  await ds.destroy();
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('../dist/modules/app.module');
  const { configureApp } = require('../dist/common/configure-app');
  app = await NestFactory.create(AppModule, { logger: false, bodyParser: false });
  configureApp(app);
  await app.init();
  db = app.get(require('typeorm').DataSource);
  http = request(app.getHttpServer());
  const { StaffUser } = require('../dist/entities/staff-user.entity');
  const repo = db.getRepository(StaffUser);
  for (const [name, role] of [
    ['admin', 'admin'],
    ['alice', 'creator'],
    ['bob', 'creator'],
  ])
    await repo.save(
      repo.create({
        name,
        email: name + '-' + suffix + '@example.org',
        role,
        passwordHash: await hash(password, 4),
      }),
    );
  admin = await login('admin-' + suffix + '@example.org');
  alice = await login('alice-' + suffix + '@example.org');
  bob = await login('bob-' + suffix + '@example.org');
});
after(async () => {
  if (app) {
    for (const table of [
      'analytics_sessions',
      'analytics_pages',
      'analytics_daily',
      'demo_portal_records',
    ])
      await db.query('DELETE FROM website.' + table);
    await db.query('DELETE FROM website.review_records');
    await db.query('DELETE FROM website.content_items');
    await db.query('DELETE FROM website.media_assets');
    await db.query('DELETE FROM website.staff_users');
    await app.close();
  }
  if (folder) await rm(folder, { recursive: true, force: true });
});
test('validation returns readable field errors and rejects unexpected fields', async () => {
  const r = await http
    .post('/api/manage/content')
    .set(auth(alice))
    .send(document('invalid', { title: ' ', unexpected: true }));
  assert.equal(r.status, 400);
  assert.equal(r.body.code, 'VALIDATION_FAILED');
  assert.ok(r.body.fields.title);
  assert.ok(r.body.fields.unexpected);
  assert.ok(r.body.requestId);
  assert.ok(!JSON.stringify(r.body).includes('QueryFailedError'));
  const date = await http
    .post('/api/manage/content')
    .set(auth(alice))
    .send(document('event', { kind: 'event', eventDate: '2026-02-31T10:00:00Z' }));
  assert.equal(date.status, 400);
  assert.ok(date.body.fields.eventDate);
  const range = await http
    .post('/api/manage/content')
    .set(auth(alice))
    .send(
      document('range', {
        kind: 'event',
        eventDate: '2026-12-10T10:00:00Z',
        endDate: '2026-12-09T10:00:00Z',
      }),
    );
  assert.equal(range.status, 400);
  assert.match(range.body.message, /End date/);
});
test('creator can manage only their own recurring content', async () => {
  const created = await http
    .post('/api/manage/content')
    .set(auth(alice))
    .send(document('ownership'));
  assert.equal(created.status, 201);
  const id = created.body.id;
  assert.equal((await http.get('/api/manage/content/' + id).set(auth(bob))).status, 403);
  assert.equal(
    (
      await http
        .put('/api/manage/content/' + id)
        .set(auth(bob))
        .send({ ...document('ownership'), revision: 1 })
    ).status,
    403,
  );
  assert.equal(
    (
      await http
        .post('/api/manage/content')
        .set(auth(alice))
        .send(document('general', { kind: 'page' }))
    ).status,
    403,
  );
  assert.equal((await http.get('/api/staff-users').set(auth(alice))).status, 403);
  const list = await http.get('/api/manage/content').set(auth(bob));
  assert.equal(list.status, 200);
  assert.equal(
    list.body.items.some((i) => i.id === id),
    false,
  );
  assert.equal((await http.get('/api/manage/content')).status, 401);
});
test('approval publishes only reviewed content and preserves live version during edits', async () => {
  const d = document('approval');
  const created = await http.post('/api/manage/content').set(auth(alice)).send(d);
  const id = created.body.id;
  assert.equal((await http.get('/api/content/news/' + d.slug)).status, 404);
  assert.equal(
    (
      await http
        .post('/api/manage/content/' + id + '/approve')
        .set(auth(alice))
        .send({ revision: 1 })
    ).status,
    403,
  );
  assert.equal(
    (
      await http
        .post('/api/manage/content/' + id + '/submit')
        .set(auth(alice))
        .send({ revision: 1 })
    ).status,
    201,
  );
  assert.equal(
    (
      await http
        .put('/api/manage/content/' + id)
        .set(auth(alice))
        .send({ ...d, revision: 1 })
    ).status,
    409,
  );
  assert.equal(
    (
      await http
        .post('/api/manage/content/' + id + '/approve')
        .set(auth(admin))
        .send({ revision: 1 })
    ).status,
    201,
  );
  assert.equal((await http.get('/api/content/news/' + d.slug)).body.title, d.title);
  const edit = await http
    .put('/api/manage/content/' + id)
    .set(auth(alice))
    .send({ ...d, title: 'An edited research update', revision: 1 });
  assert.equal(edit.status, 200);
  assert.equal(edit.body.revision, 2);
  assert.equal((await http.get('/api/content/news/' + d.slug)).body.title, d.title);
  assert.equal(
    (
      await http
        .put('/api/manage/content/' + id)
        .set(auth(alice))
        .send({ ...d, revision: 1 })
    ).status,
    409,
  );
  await http
    .post('/api/manage/content/' + id + '/submit')
    .set(auth(alice))
    .send({ revision: 2 });
  assert.equal(
    (
      await http
        .post('/api/manage/content/' + id + '/approve')
        .set(auth(admin))
        .send({ revision: 1 })
    ).status,
    409,
  );
  assert.equal(
    (
      await http
        .post('/api/manage/content/' + id + '/return')
        .set(auth(admin))
        .send({ revision: 2 })
    ).status,
    400,
  );
  const returned = await http
    .post('/api/manage/content/' + id + '/return')
    .set(auth(admin))
    .send({ revision: 2, note: 'Please add the research context.' });
  assert.equal(returned.body.status, 'changes_requested');
  await http
    .post('/api/manage/content/' + id + '/submit')
    .set(auth(alice))
    .send({ revision: 2 });
  await http
    .post('/api/manage/content/' + id + '/approve')
    .set(auth(admin))
    .send({ revision: 2 });
  assert.equal(
    (await http.get('/api/content/news/' + d.slug)).body.title,
    'An edited research update',
  );
  await http
    .post('/api/manage/content/' + id + '/archive')
    .set(auth(admin))
    .send({ revision: 2 });
  assert.equal((await http.get('/api/content/news/' + d.slug)).status, 404);
  await http
    .post('/api/manage/content/' + id + '/restore')
    .set(auth(admin))
    .send({ revision: 2 });
  assert.equal((await http.get('/api/content/news/' + d.slug)).status, 200);
  await http
    .post('/api/manage/content/' + id + '/unpublish')
    .set(auth(admin))
    .send({ revision: 2 });
  assert.equal((await http.get('/api/content/news/' + d.slug)).status, 404);
});
test('duplicate page addresses and staff emails return actionable errors', async () => {
  const d = document('duplicate');
  await http.post('/api/manage/content').set(auth(alice)).send(d);
  const duplicate = await http.post('/api/manage/content').set(auth(alice)).send(d);
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.code, 'PAGE_ADDRESS_IN_USE');
  assert.ok(duplicate.body.fields.slug);
  assert.ok(!JSON.stringify(duplicate.body).includes('INSERT INTO'));
  const email = await http
    .post('/api/staff-users')
    .set(auth(admin))
    .send({
      name: 'Another Person',
      email: 'alice-' + suffix + '@example.org',
      password,
      role: 'creator',
    });
  assert.equal(email.status, 409);
  assert.equal(email.body.code, 'EMAIL_IN_USE');
  assert.ok(email.body.fields.email);
});
test('About films require an administrator, valid MP4 boxes and a published About page', async () => {
  const box = (type, payload) => { const header = Buffer.alloc(8); header.writeUInt32BE(8 + payload.length); header.write(type, 4); return Buffer.concat([header, payload]); };
  // Container fixture exercises upload validation; browser playback uses a real encoded fixture.
  const mp4 = Buffer.concat([box('ftyp', Buffer.from('isom\x00\x00\x00\x00mp42')), box('moov', Buffer.from('test-metadata')), box('mdat', Buffer.from('test-media'))]);
  const denied = await http.post('/api/media/pages').set(auth(alice)).attach('file', mp4, { filename: 'film.mp4', contentType: 'video/mp4' });
  assert.equal(denied.status, 400);
  assert.equal((await http.post('/api/media/news').set(auth(alice)).attach('file', mp4, { filename: 'film.mp4', contentType: 'video/mp4' })).status, 400);
  assert.equal((await http.post('/api/media/pages').set(auth(admin)).attach('file', mp4.subarray(0, -3), { filename: 'broken.mp4', contentType: 'video/mp4' })).status, 400);
  const uploaded = await http.post('/api/media/pages').set(auth(admin)).attach('file', mp4, { filename: 'film.mp4', contentType: 'video/mp4' });
  assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body));
  // Manual seeds use stable UUID v5 media IDs; those must remain editable too.
  const id = randomUUID().slice(0, 14) + '5' + randomUUID().slice(15);
  await db.query('UPDATE website.media_assets SET id=$1 WHERE id=$2', [id, uploaded.body.id]);
  assert.equal((await http.get('/api/media/' + id)).status, 404);
  assert.equal((await http.post('/api/manage/content').set(auth(admin)).send(document('wrong-video-page', { kind: 'page', mediaIds: [id] }))).status, 400);
  const about = await http.post('/api/manage/content').set(auth(admin)).send(document('about', { kind: 'page', slug: 'about', mediaIds: [id] }));
  assert.equal(about.status, 201, JSON.stringify(about.body));
  assert.equal((await http.post('/api/manage/content/' + about.body.id + '/submit').set(auth(admin)).send({ revision: about.body.revision })).status, 201);
  const published = await http.post('/api/manage/content/' + about.body.id + '/approve').set(auth(admin)).send({ revision: about.body.revision });
  assert.equal(published.status, 201, JSON.stringify(published.body));
  const download = await http.get('/api/media/' + id).set('Range', 'bytes=0-15');
  assert.equal(download.status, 206);
  assert.match(download.headers['content-type'], /video\/mp4/);
  assert.match(download.headers['content-disposition'], /^inline;/);
  const publicPage = await http.get('/api/content/page/about');
  assert.equal(publicPage.status, 200);
  assert.ok(publicPage.body.attachments.some(file => file.id === id && file.mimeType === 'video/mp4'));
});

test('uploads validate real contents, ownership and public visibility', async () => {
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#08776d' } })
    .png()
    .toBuffer();
  const upload = await http
    .post('/api/media/news')
    .set(auth(alice))
    .attach('file', png, { filename: 'photo.png', contentType: 'image/png' });
  assert.equal(upload.status, 201, JSON.stringify(upload.body));
  const id = upload.body.id;
  assert.equal((await http.get('/api/media/' + id)).status, 404);
  assert.equal((await http.get('/api/media/' + id).set(auth(alice))).status, 200);
  assert.equal((await http.get('/api/media/' + id).set(auth(bob))).status, 404);
  assert.equal(
    (
      await http
        .post('/api/manage/content')
        .set(auth(bob))
        .send(document('stolen', { mediaIds: [id] }))
    ).status,
    400,
  );
  const d = document('photo', { mediaIds: [id] });
  const item = await http.post('/api/manage/content').set(auth(alice)).send(d);
  await http
    .post('/api/manage/content/' + item.body.id + '/submit')
    .set(auth(alice))
    .send({ revision: 1 });
  await http
    .post('/api/manage/content/' + item.body.id + '/approve')
    .set(auth(admin))
    .send({ revision: 1 });
  assert.equal((await http.get('/api/media/' + id)).status, 200);
  const published = await http.get('/api/content/news/' + d.slug);
  assert.equal(published.body.attachments[0].mimeType, 'image/png');
  assert.equal(published.body.creatorId, undefined);
  const invalid = await http
    .post('/api/media/news')
    .set(auth(alice))
    .attach('file', Buffer.from('not a real photo'), {
      filename: 'fake.png',
      contentType: 'image/png',
    });
  assert.equal(invalid.status, 400);
  const badImage = await http
    .post('/api/media/news')
    .set(auth(alice))
    .attach(
      'file',
      Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(30)]),
      { filename: 'fake.png', contentType: 'image/png' },
    );
  assert.equal(badImage.status, 400);
  const oversized = await http
    .post('/api/media/news')
    .set(auth(alice))
    .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1), {
      filename: 'large.png',
      contentType: 'image/png',
    });
  assert.equal(oversized.status, 413);
  assert.match(oversized.body.message, /10 MB/);
});
test('bad IDs and expired tokens do not leak internal error details', async () => {
  const bad = await http.get('/api/manage/content/not-an-id').set(auth(admin));
  assert.equal(bad.status, 400);
  assert.ok(!JSON.stringify(bad.body).includes('uuid is expected'));
  const expired = await http.get('/api/auth/me').set(auth('invalid-token'));
  assert.equal(expired.status, 401);
  assert.match(expired.body.message, /sign in/i);
});
test('portal reports migration pending and later reads only approved public views', async () => {
  const before = await http.get('/api/portal');
  assert.equal(before.status, 200);
  assert.equal(before.body.connected, false);
  assert.deepEqual(before.body.contacts, []);
  await db.query('CREATE SCHEMA IF NOT EXISTS dashboard');
  await db.query(
    `CREATE OR REPLACE VIEW dashboard.public_country_statistics AS SELECT 'Sri Lanka'::text country, 7.87::numeric latitude, 80.77::numeric longitude, 2::int members, 1::int organizations, 3::int projects`,
  );
  await db.query(
    `CREATE OR REPLACE VIEW dashboard.public_contacts AS SELECT 'test-contact'::text id, 'Public Contact'::text name, 'Sri Lanka'::text country, 'member'::text type, 'Researcher'::text designation, 'public@example.org'::text public_email, NULL::text public_phone, 'https://example.org'::text website`,
  );
  try {
    const r = await http.get('/api/portal?country=Sri%20Lanka');
    assert.equal(r.status, 200);
    assert.equal(r.body.connected, true);
    assert.equal(r.body.totals.projects, 3);
    assert.equal(r.body.contacts[0].email, 'public@example.org');
    assert.equal(r.body.totalContacts, 1);
  } finally {
    await db.query('DROP VIEW dashboard.public_contacts');
    await db.query('DROP VIEW dashboard.public_country_statistics');
  }
});
test('malformed JSON and unsupported upload fields return readable errors', async () => {
  const malformed = await http
    .post('/api/auth/login')
    .set('Content-Type', 'application/json')
    .send('{bad json');
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.code, 'INVALID_SUBMISSION');
  const badField = await http
    .post('/api/media/news')
    .set(auth(alice))
    .attach('wrong-field', Buffer.from('abc'), { filename: 'test.png', contentType: 'image/png' });
  assert.equal(badField.status, 400);
  assert.ok(!JSON.stringify(badField.body).includes('Unexpected field'));
});
test('section filtering and pagination keep general pages separate from updates', async () => {
  const { ContentItem } = require('../dist/entities/content-item.entity');
  const { StaffUser } = require('../dist/entities/staff-user.entity');
  const aliceUser = await db
    .getRepository(StaffUser)
    .findOneBy({ email: 'alice-' + suffix + '@example.org' });
  const repository = db.getRepository(ContentItem);
  for (let i = 0; i < 30; i++) {
    const working = document('paged-' + i);
    const { kind, ...doc } = working;
    await repository.save(
      repository.create({
        kind,
        slug: doc.slug,
        creatorId: aliceUser.id,
        status: 'published',
        working: doc,
        published: doc,
        publishedAt: new Date(),
      }),
    );
  }
  const first = await http.get('/api/content?scope=updates&limit=24&page=1');
  const second = await http.get('/api/content?scope=updates&limit=24&page=2');
  assert.equal(first.status, 200);
  assert.equal(first.body.items.length, 24);
  assert.ok(second.body.items.length >= 7);
  assert.equal(first.body.total, second.body.total);
  assert.ok(!first.body.items.some((i) => i.kind === 'page'));
  const page = await http
    .post('/api/manage/content')
    .set(auth(admin))
    .send(document('admin-page', { kind: 'page' }));
  assert.equal(page.status, 201);
  const pages = await http.get('/api/manage/content?scope=pages').set(auth(admin));
  assert.equal(pages.status, 200);
  assert.ok(pages.body.items.length >= 1);
  assert.ok(pages.body.items.every((i) => i.kind === 'page'));
  const mine = await http.get('/api/manage/content?mine=true').set(auth(bob));
  assert.equal(mine.status, 200);
  assert.equal(mine.body.total, 0);
  const invalid = await http.get('/api/content?scope=anything');
  assert.equal(invalid.status, 400);
});
test('formatted content keeps useful formatting and removes executable markup', async () => {
  const d = document('rich', {
    bodyFormat: 'html',
    body: '<h2>Research context</h2><p><strong>Useful text</strong><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)" onclick="bad()">Bad link</a><a href="https://example.org">Resource</a></p>',
  });
  const r = await http.post('/api/manage/content').set(auth(alice)).send(d);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.match(r.body.working.body, /<h2>Research context<\/h2>/);
  assert.match(r.body.working.body, /<strong>Useful text<\/strong>/);
  assert.ok(!/script|onerror|onclick|javascript:|<img/.test(r.body.working.body));
  assert.match(r.body.working.body, /noopener noreferrer/);
  const blank = await http
    .post('/api/manage/content')
    .set(auth(alice))
    .send(document('rich-empty', { bodyFormat: 'html', body: '<p><br></p>' }));
  assert.equal(blank.status, 201);
  const submit = await http
    .post('/api/manage/content/' + blank.body.id + '/submit')
    .set(auth(alice))
    .send({ revision: 1 });
  assert.equal(submit.status, 400);
  const spoof = await http
    .post('/api/manage/content')
    .set(auth(alice))
    .send(document('demo-spoof', { isDemo: true }));
  assert.equal(spoof.status, 400);
});
test('Word uploads validate the package and remain private until publication', async () => {
  const { Document, Packer, Paragraph } = require('docx');
  const word = await Packer.toBuffer(
    new Document({ sections: [{ children: [new Paragraph('Demo Word attachment')] }] }),
  );
  const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const r = await http
    .post('/api/media/publications')
    .set(auth(alice))
    .attach('file', word, { filename: 'demo.docx', contentType: mime });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.mimeType, mime);
  assert.equal((await http.get('/api/media/' + r.body.id)).status, 404);
  const own = await http.get('/api/media/' + r.body.id).set(auth(alice));
  assert.equal(own.status, 200);
  assert.match(own.headers['content-disposition'], /attachment/);
  assert.match(own.headers['content-disposition'], /\.docx/);
  const invalid = await http
    .post('/api/media/publications')
    .set(auth(alice))
    .attach('file', Buffer.from('PKfake document content'), {
      filename: 'bad.docx',
      contentType: mime,
    });
  assert.equal(invalid.status, 400);
  const badType = await http
    .post('/api/media/publications')
    .set(auth(alice))
    .attach('file', word, { filename: 'bad.png', contentType: 'image/png' });
  assert.equal(badType.status, 400);
});
test('analytics counts views and daily sessions without storing raw session IDs', async () => {
  const first = randomUUID(),
    second = randomUUID();
  for (const sessionId of [first, first, second]) {
    const r = await http.post('/api/analytics/page-view').send({ path: '/about', sessionId });
    assert.equal(r.status, 202);
    assert.equal(r.body.recorded, true);
  }
  const summary = await http.get('/api/analytics?days=7').set(auth(admin));
  assert.equal(summary.status, 200);
  assert.equal(summary.body.totals.views, 3);
  assert.equal(summary.body.totals.sessions, 2);
  const previousDemo = process.env.SHOW_DEMO_CONTENT;
  process.env.SHOW_DEMO_CONTENT = 'true';
  try {
    const demo = await http.get('/api/analytics?demo=true&days=365').set(auth(admin));
    assert.equal(demo.status, 200);
    assert.equal(demo.body.demo, true);
    assert.equal(demo.body.daily.length, 12);
    const live = await http.get('/api/analytics?days=7').set(auth(admin));
    assert.equal(live.body.totals.views, 3);
  } finally {
    if (previousDemo === undefined) delete process.env.SHOW_DEMO_CONTENT;
    else process.env.SHOW_DEMO_CONTENT = previousDemo;
  }
  assert.equal(summary.body.pages[0].path, '/about');
  const rows = await db.query('SELECT session_hash FROM website.analytics_sessions');
  assert.equal(rows.length, 2);
  assert.ok(
    rows.every(
      (r) => r.session_hash.length === 64 && r.session_hash !== first && r.session_hash !== second,
    ),
  );
  assert.equal((await http.get('/api/analytics').set(auth(alice))).status, 403);
  const privatePath = await http
    .post('/api/analytics/page-view')
    .send({ path: '/staff/users', sessionId: first });
  assert.equal(privatePath.status, 400);
  process.env.ENABLE_ANALYTICS = 'false';
  try {
    const r = await http
      .post('/api/analytics/page-view')
      .send({ path: '/about', sessionId: first });
    assert.equal(r.body.recorded, false);
  } finally {
    process.env.ENABLE_ANALYTICS = 'true';
  }
});
test('portal demo mode is labelled and never creates dashboard records', async () => {
  await db.query(
    "INSERT INTO website.demo_portal_records(type,name,country,latitude,longitude) VALUES ('member','Demo Test Member','Sri Lanka',7.87,80.77),('organization','Demo Test Organisation','Sri Lanka',7.87,80.77),('project','Demo Test Project','Sri Lanka',7.87,80.77)",
  );
  process.env.DEMO_PORTAL = 'true';
  try {
    const r = await http.get('/api/portal?country=Sri%20Lanka');
    assert.equal(r.status, 200);
    assert.equal(r.body.demo, true);
    assert.equal(r.body.connected, false);
    assert.deepEqual(r.body.totals, { members: 1, organizations: 1, projects: 1 });
    assert.equal(r.body.contacts.length, 2);
    assert.ok(r.body.contacts.every((c) => c.type !== 'project'));
  } finally {
    process.env.DEMO_PORTAL = 'false';
  }
});
test('demo content can be hidden publicly while remaining manageable by staff', async () => {
  const { ContentItem } = require('../dist/entities/content-item.entity');
  const { StaffUser } = require('../dist/entities/staff-user.entity');
  const owner = await db
    .getRepository(StaffUser)
    .findOneBy({ email: 'alice-' + suffix + '@example.org' });
  const d = document('demo-visibility'),
    { kind, ...working } = d;
  const item = await db.getRepository(ContentItem).save({
    kind,
    slug: d.slug,
    creatorId: owner.id,
    isDemo: true,
    status: 'published',
    working,
    published: working,
    publishedAt: new Date(),
  });
  const previous = process.env.SHOW_DEMO_CONTENT;
  try {
    process.env.SHOW_DEMO_CONTENT = 'false';
    assert.equal((await http.get('/api/content/news/' + d.slug)).status, 404);
    const list = await http.get('/api/content?search=Research');
    assert.ok(list.body.items.every((i) => !i.isDemo));
    assert.equal((await http.get('/api/manage/content/' + item.id).set(auth(alice))).status, 200);
    process.env.SHOW_DEMO_CONTENT = 'true';
    const shown = await http.get('/api/content/news/' + d.slug);
    assert.equal(shown.status, 200);
    assert.equal(shown.body.isDemo, true);
  } finally {
    if (previous === undefined) delete process.env.SHOW_DEMO_CONTENT;
    else process.env.SHOW_DEMO_CONTENT = previous;
  }
});
test('turning off demo mode also disables demo sign-in and existing demo sessions', async () => {
  const { StaffUser } = require('../dist/entities/staff-user.entity');
  const email = 'demo-auth-' + suffix + '@example.invalid';
  await db
    .getRepository(StaffUser)
    .save({
      name: 'Demo Test Creator',
      email,
      passwordHash: await hash(password, 4),
      role: 'creator',
      isDemo: true,
    });
  const previous = process.env.SHOW_DEMO_CONTENT;
  try {
    process.env.SHOW_DEMO_CONTENT = 'true';
    const session = await login(email);
    process.env.SHOW_DEMO_CONTENT = 'false';
    assert.equal((await http.get('/api/auth/me').set(auth(session))).status, 401);
    assert.equal((await http.post('/api/auth/login').send({ email, password })).status, 401);
  } finally {
    if (previous === undefined) delete process.env.SHOW_DEMO_CONTENT;
    else process.env.SHOW_DEMO_CONTENT = previous;
  }
});
test('disabled staff sessions lose access immediately', async () => {
  const { StaffUser } = require('../dist/entities/staff-user.entity');
  await db
    .getRepository(StaffUser)
    .update({ email: 'bob-' + suffix + '@example.org' }, { active: false });
  assert.equal((await http.get('/api/auth/me').set(auth(bob))).status, 401);
});

test('dissemination groups research papers, conference papers and newsletters without categories', async () => {
  const ids = {};
  for (const kind of ['publication', 'conference', 'newsletter', 'news']) {
    const created = await http.post('/api/manage/content').set(auth(alice)).send(document('dissemination-' + kind, { kind }));
    assert.equal(created.status, 201, JSON.stringify(created.body));
    ids[kind] = created.body.id;
    const submitted = await http.post('/api/manage/content/' + created.body.id + '/submit').set(auth(alice)).send({ revision: created.body.revision });
    assert.equal(submitted.status, 201, JSON.stringify(submitted.body));
    const approved = await http.post('/api/manage/content/' + created.body.id + '/approve').set(auth(admin)).send({ revision: submitted.body.revision });
    assert.equal(approved.status, 201, JSON.stringify(approved.body));
  }
  const all = await http.get('/api/content?scope=dissemination');
  assert.equal(all.status, 200);
  assert.deepEqual(all.body.items.filter(item => Object.values(ids).includes(item.id)).map(item => item.kind).sort(), ['conference', 'newsletter', 'publication']);
  for (const [query, kinds] of [
    ['disseminationType=publication', ['conference', 'publication']],
    ['disseminationType=newsletter', ['newsletter']],
    ['disseminationType=publication&paperType=research', ['publication']],
    ['disseminationType=publication&paperType=conference', ['conference']],
  ]) {
    const result = await http.get('/api/content?scope=dissemination&' + query);
    assert.equal(result.status, 200);
    const selected = result.body.items.filter(item => Object.values(ids).includes(item.id));
    assert.deepEqual(selected.map(item => item.kind).sort(), kinds);
    assert.ok(result.body.items.every(item => !Object.hasOwn(item, 'category')));
  }
  const oldScope = await http.get('/api/content?scope=publications');
  assert.equal(oldScope.status, 200);
  assert.ok(oldScope.body.items.some(item => item.id === ids.newsletter));
  const updates = await http.get('/api/content?scope=updates');
  assert.equal(updates.status, 200);
  assert.ok(!updates.body.items.some(item => item.id === ids.newsletter));
  assert.equal((await http.get('/api/content?scope=dissemination&category=Old')).status, 400);
  assert.equal((await http.get('/api/content?scope=dissemination&disseminationType=newsletter&paperType=conference')).status, 400);
  for (const kind of ['publication', 'conference', 'newsletter']) {
    const rejected = await http.post('/api/manage/content').set(auth(alice)).send(document('removed-category-' + kind, { kind, category: 'Old category' }));
    assert.equal(rejected.status, 400);
  }
  assert.equal((await http.get('/api/manage/content?scope=dissemination')).status, 401);
});
