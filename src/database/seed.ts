import 'dotenv/config';
import { hash } from 'bcryptjs';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { readFile, mkdir, copyFile } from 'fs/promises';
import { resolve, dirname, extname } from 'path';
import { randomUUID } from 'crypto';
import dataSource from './data-source';
import { StaffUser } from '../entities/staff-user.entity';
import { ContentItem } from '../entities/content-item.entity';
import { MediaAsset } from '../entities/media-asset.entity';
import { CreateStaffDto } from '../common/dto';
import { usesObjectStorage, putObject } from '../common/object-storage';
async function importAsset(image: string, kind: string, ownerId: string) {
  const source = resolve('../webpage/public' + image);
  const bytes = await readFile(source);
  const extension = extname(source).toLowerCase();
  const mimeType =
    extension === '.png' ? 'image/png' : extension === '.webp' ? 'image/webp' : 'image/jpeg';
  const relativePath = `${kind === 'team' ? 'team' : kind === 'partner' ? 'partners' : 'pages'}/seed/${randomUUID()}${extension}`;
  const destination = resolve(process.env.UPLOAD_ROOT || './uploads', relativePath);
  if (usesObjectStorage()) await putObject('website/' + relativePath, bytes, mimeType);
  else {
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(source, destination);
  }
  const media = dataSource.getRepository(MediaAsset);
  return media.save(
    media.create({
      ownerId,
      originalName: image.split('/').pop(),
      relativePath,
      mimeType,
      size: bytes.length,
    }),
  );
}
async function seed() {
  const credentials = plainToInstance(CreateStaffDto, {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    name: process.env.ADMIN_NAME || 'Project Administrator',
    role: 'admin',
  });
  if ((await validate(credentials)).length)
    throw new Error(
      'Set a valid ADMIN_EMAIL, ADMIN_NAME and a strong ADMIN_PASSWORD (12+ characters, uppercase, lowercase, number)',
    );
  await dataSource.initialize();
  const users = dataSource.getRepository(StaffUser);
  let admin = await users.findOneBy({ email: credentials.email });
  if (!admin)
    admin = await users.save(
      users.create({
        email: credentials.email,
        name: credentials.name,
        passwordHash: await hash(credentials.password, 12),
        role: 'admin',
      }),
    );
  if (admin.role !== 'admin' || !admin.active)
    throw new Error('The configured seed email is not an active Admin account');
  const records = JSON.parse(
    await readFile(resolve('../webpage/src/lib/initial-content.json'), 'utf8'),
  );
  const repository = dataSource.getRepository(ContentItem);
  // Only supplied real people and institutions belong in these categories.
  // Archive earlier generated examples without deleting staff-created real records.
  const removed = await repository.createQueryBuilder().update(ContentItem)
    .set({ archived: true })
    .where('"isDemo" = true AND kind IN (:...kinds) AND archived = false', { kinds: ['team', 'partner'] })
    .execute();
  let count = 0;
  for (const record of records) {
    const existing = await repository.findOneBy({ kind: record.kind, slug: record.slug });
    if (existing) {
      // Enrich untouched seed records only; never replace edited or reviewed content.
      if (
        existing.revision === 1 &&
        existing.status === 'published' &&
        existing.creatorId === admin.id
      ) {
        let changed = false;
        for (const key of ['title', 'summary'] as const) {
          if (existing.working[key].includes('?') && existing.working[key] !== record[key]) {
            existing.working[key] = record[key];
            if (existing.published) existing.published[key] = record[key];
            changed = true;
          }
        }
        for (const key of ['imageAlt', 'imageCredit', 'country'] as const) {
          if (record[key] && !existing.working[key]) {
            existing.working[key] = record[key];
            if (existing.published) existing.published[key] = record[key];
            changed = true;
          }
        }
        if (record.externalUrl && !existing.working.externalUrl) {
          existing.working.externalUrl = record.externalUrl;
          if (existing.published) existing.published.externalUrl = record.externalUrl;
          changed = true;
        }
        if (record.image && !existing.working.mediaIds.length) {
          const asset = await importAsset(record.image, record.kind, admin.id);
          existing.working.mediaIds = [asset.id];
          if (existing.published) existing.published.mediaIds = [asset.id];
          changed = true;
        }
        if (changed) await repository.save(existing);
      }
      continue;
    }
    const { id, kind, image, ...working } = record;
    working.mediaIds = [];
    if (image) {
      const asset = await importAsset(image, kind, admin.id);
      working.mediaIds = [asset.id];
    }
    await repository.save(
      repository.create({
        kind,
        slug: working.slug,
        creatorId: admin.id,
        working,
        published: structuredClone(working),
        status: 'published',
        publishedAt: new Date(),
      }),
    );
    count++;
  }
  await dataSource.destroy();
  console.log(
    `Seed completed: ${count} supplied project records added; ${removed.affected || 0} fictional team/partner entries archived. Real existing content was preserved.`,
  );
}
seed().catch((e) => {
  console.error('Seed failed:', e.message);
  process.exit(1);
});
