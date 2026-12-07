// Add illustrative photo albums only to published demo events. Safe to rerun.
require('dotenv').config({ quiet: true });
const { Client } = require('pg');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const sharp = require('sharp');
async function run() {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  let updated = 0;
  try {
    const rows = (
      await db.query(
        `SELECT id,"creatorId" FROM website.content_items WHERE kind='event' AND "isDemo"=true AND status='published' AND archived=false ORDER BY slug`,
      )
    ).rows;
    for (const row of rows) {
      const added = [];
      for (const [slug, name] of [
        ['colombia', 'Colombia'],
        ['ghana', 'Ghana'],
        ['sri-lanka', 'Sri Lanka'],
      ]) {
        const bytes = await sharp(path.resolve('../webpage/public/images/' + slug + '.jpg'))
          .rotate()
          .resize({ width: 1600, withoutEnlargement: true })
          .jpeg({ quality: 88 })
          .toBuffer();
        const digest = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 24);
        const relativePath = 'events/demo-gallery/' + row.creatorId + '/' + digest + '.jpg';
        let asset = (
          await db.query(
            'SELECT id FROM website.media_assets WHERE "relativePath"=$1 AND "ownerId"=$2',
            [relativePath, row.creatorId],
          )
        ).rows[0];
        if (!asset) {
          const target = path.resolve(process.env.UPLOAD_ROOT || './uploads', relativePath);
          await fs.mkdir(path.dirname(target), { recursive: true });
          await fs.writeFile(target, bytes);
          asset = (
            await db.query(
              'INSERT INTO website.media_assets (id,"ownerId","originalName","relativePath","mimeType",size) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
              [
                crypto.randomUUID(),
                row.creatorId,
                'Example only - ' + name + ' landscape.jpg',
                relativePath,
                'image/jpeg',
                bytes.length,
              ],
            )
          ).rows[0];
        }
        added.push(asset.id);
      }
      await db.query('BEGIN');
      try {
        const current = (
          await db.query(
            'SELECT working,published FROM website.content_items WHERE id=$1 AND "isDemo"=true FOR UPDATE',
            [row.id],
          )
        ).rows[0];
        let changed = false;
        for (const doc of [current.working, current.published])
          if (doc)
            for (const id of added)
              if (!doc.mediaIds.includes(id)) {
                doc.mediaIds.push(id);
                changed = true;
              }
        if (changed) {
          await db.query(
            'UPDATE website.content_items SET working=$1,published=$2,revision=revision+1,"updatedAt"=now() WHERE id=$3',
            [current.working, current.published, row.id],
          );
          updated++;
        }
        await db.query('COMMIT');
      } catch (e) {
        await db.query('ROLLBACK');
        throw e;
      }
    }
    console.log(
      'Event galleries ready: ' +
        rows.length +
        ' demo events, ' +
        updated +
        ' updated, 3 example photographs per event.',
    );
  } finally {
    await db.end();
  }
}
run().catch((e) => {
  console.error('Demo event gallery setup failed:', e.message);
  process.exitCode = 1;
});
