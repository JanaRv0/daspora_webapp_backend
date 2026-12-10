import { cleanRichContent, visibleText } from '../common/rich-content';
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { ContentItem, ContentDocument, GENERAL_KINDS } from '../entities/content-item.entity';
import { MediaAsset } from '../entities/media-asset.entity';
import { ReviewRecord } from '../entities/review-record.entity';
import { StaffUser } from '../entities/staff-user.entity';
import { ContentDto, ContentQueryDto, ReviewDto } from '../common/dto';
@Injectable()
export class ContentService {
  constructor(private db: DataSource) {}
  private own(item: ContentItem, user: StaffUser) {
    if (user.role !== 'admin' && (item.creatorId !== user.id || GENERAL_KINDS.includes(item.kind)))
      throw new ForbiddenException('You can edit only your own submissions');
  }
  private async document(
    dto: ContentDto,
    user: StaffUser,
    manager: EntityManager,
  ): Promise<ContentDocument> {
    if (['publication', 'conference', 'newsletter'].includes(dto.kind) && dto.category !== undefined)
      throw new BadRequestException('Dissemination items use a publication or newsletter type. Category is not supported.');
    if (user.role !== 'admin' && GENERAL_KINDS.includes(dto.kind))
      throw new ForbiddenException('General website content is managed by Admin');
    if (dto.endDate && (!dto.eventDate || new Date(dto.endDate) < new Date(dto.eventDate)))
      throw new BadRequestException('End date must follow the start date');
    if (dto.kind === 'video' && dto.videoUrl) {
      const host = new URL(dto.videoUrl).hostname;
      if (
        !['www.youtube.com', 'youtube.com', 'youtu.be', 'vimeo.com', 'www.vimeo.com'].includes(host)
      )
        throw new BadRequestException('Use a YouTube or Vimeo video URL');
    }
    const ids = [...new Set(dto.mediaIds)];
    if (ids.length) {
      const files = await manager.getRepository(MediaAsset).findBy({ id: In(ids) });
      const videos = files.filter(file => file.mimeType.startsWith('video/'));
      if (videos.length && (user.role !== 'admin' || dto.kind !== 'page' || dto.slug !== 'about' || videos.length > 1))
        throw new BadRequestException('Attach one featured video to the About page, using an administrator account.');
      if (
        files.length !== ids.length ||
        files.some((f) => user.role !== 'admin' && f.ownerId !== user.id)
      )
        throw new BadRequestException('An attachment is missing or belongs to another creator');
    }
    const { kind, revision, ...doc } = dto;
    if (doc.bodyFormat === 'html') {
      doc.body = cleanRichContent(doc.body);
      if (doc.body.length > 60000)
        throw new BadRequestException(
          'This formatted content is too long. Shorten it and try again.',
        );
    }
    return {
      ...doc,
      mediaIds: ids,
      ...(doc.eventDate ? { eventDate: new Date(doc.eventDate).toISOString() } : {}),
      ...(doc.endDate ? { endDate: new Date(doc.endDate).toISOString() } : {}),
    };
  }
  async list(query: ContentQueryDto, user?: StaffUser) {
    const dissemination = query.scope === 'dissemination' || query.scope === 'publications';
    if ((query.disseminationType || query.paperType) && !dissemination)
      throw new BadRequestException('Publication and newsletter filters require the dissemination scope.');
    if ((dissemination || ['publication', 'conference', 'newsletter'].includes(query.kind || '')) && query.category !== undefined)
      throw new BadRequestException('Category filtering is not supported for dissemination.');
    if (query.disseminationType === 'newsletter' && query.paperType)
      throw new BadRequestException('A newsletter cannot have a paper type.');
    if (dissemination && query.kind && !['publication', 'conference', 'newsletter'].includes(query.kind))
      throw new BadRequestException('Choose a research paper, conference paper or newsletter.');
    const b = this.db.getRepository(ContentItem).createQueryBuilder('c');
    if (user) {
      if (user.role !== 'admin')
        b.andWhere('c.creatorId = :owner', { owner: user.id }).andWhere(
          'c.kind NOT IN (:...general)',
          { general: GENERAL_KINDS },
        );
    } else {
      b.andWhere('c.published IS NOT NULL').andWhere('c.archived = false');
      if (process.env.SHOW_DEMO_CONTENT !== 'true') b.andWhere('c.isDemo = false');
    }
    if (query.scope) {
      const scopes: Record<string, string[]> = {
        updates: ['news', 'event', 'meeting', 'video', 'gallery'],
        dissemination: ['publication', 'conference', 'newsletter'],
        publications: ['publication', 'conference', 'newsletter'],
        partners: ['partner', 'team'],
        gallery: ['gallery'],
        events: ['event'],
        pages: ['page'],
        recurring: [
          'news',
          'event',
          'publication',
          'conference',
          'meeting',
          'newsletter',
          'gallery',
          'video',
        ],
      };
      b.andWhere('c.kind IN (:...scopeKinds)', { scopeKinds: scopes[query.scope] });
    }
    if (user && query.status) b.andWhere('c.status = :status', { status: query.status });
    if (user && query.mine === 'true') b.andWhere('c.creatorId = :mine', { mine: user.id });
    if (query.kind) b.andWhere('c.kind = :kind', { kind: query.kind });
    if (dissemination && query.disseminationType)
      b.andWhere('c.kind IN (:...disseminationKinds)', {
        disseminationKinds: query.disseminationType === 'newsletter' ? ['newsletter'] : ['publication', 'conference'],
      });
    if (dissemination && query.paperType)
      b.andWhere('c.kind = :paperKind', { paperKind: query.paperType === 'research' ? 'publication' : 'conference' });
    const field = user ? 'working' : 'published';
    if (query.dateFrom)
      b.andWhere(`c.${field} ->> 'eventDate' >= :dateFrom`, { dateFrom: query.dateFrom });
    if (query.dateTo) b.andWhere(`c.${field} ->> 'eventDate' < :dateTo`, { dateTo: query.dateTo });

    if (query.country)
      b.andWhere(`c.${field} ->> 'country' = :country`, { country: query.country });
    if (query.category)
      b.andWhere(`c.${field} ->> 'category' = :category`, { category: query.category });
    if (query.year)
      b.andWhere(`COALESCE(c.${field} ->> 'eventDate', c."publishedAt"::text) LIKE :year`, {
        year: query.year + '%',
      });
    if (query.search)
      b.andWhere(
        `(c.${field} ->> 'title' ILIKE :search OR c.${field} ->> 'summary' ILIKE :search)`,
        { search: '%' + query.search + '%' },
      );
    const [items, total] = await b
      .orderBy('c.updatedAt', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    const ids = [...new Set(items.flatMap((i) => i.published?.mediaIds || []))];
    const assets =
      !user && ids.length ? await this.db.getRepository(MediaAsset).findBy({ id: In(ids) }) : [];
    return {
      items: user ? items : items.map((i) => this.publicItem(i, assets)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }
  publicItem(i: ContentItem, assets: MediaAsset[] = []) {
    const document = { ...i.published };
    if (['publication', 'conference', 'newsletter'].includes(i.kind)) delete document.category;
    return {
      id: i.id,
      isDemo: i.isDemo,
      kind: i.kind,
      ...document,
      attachments: (i.published?.mediaIds || [])
        .map((id) => assets.find((a) => a.id === id))
        .filter((a): a is MediaAsset => !!a)
        .map((a) => ({ id: a.id, name: a.originalName, mimeType: a.mimeType })),
      publishedAt: i.publishedAt,
    };
  }
  async getPublic(kind: string, slug: string) {
    const item = await this.db
      .getRepository(ContentItem)
      .findOneBy({ kind: kind as any, slug, archived: false });
    if (!item?.published || (item.isDemo && process.env.SHOW_DEMO_CONTENT !== 'true'))
      throw new NotFoundException();
    const assets = item.published.mediaIds.length
      ? await this.db.getRepository(MediaAsset).findBy({ id: In(item.published.mediaIds) })
      : [];
    return this.publicItem(item, assets);
  }
  async get(id: string, user: StaffUser) {
    const item = await this.db.getRepository(ContentItem).findOneBy({ id });
    if (!item) throw new NotFoundException();
    this.own(item, user);
    const history = await this.db
      .getRepository(ReviewRecord)
      .find({ where: { contentId: id }, order: { createdAt: 'DESC' } });
    return { ...item, history };
  }
  async create(dto: ContentDto, user: StaffUser) {
    return this.db.transaction(async (m) => {
      const working = await this.document(dto, user, m);
      return m.save(
        ContentItem,
        m.create(ContentItem, {
          kind: dto.kind,
          slug: dto.slug,
          creatorId: user.id,
          working,
          published: null,
        }),
      );
    });
  }
  async update(id: string, dto: ContentDto, user: StaffUser) {
    return this.db.transaction(async (m) => {
      const item = await m.findOne(ContentItem, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!item) throw new NotFoundException();
      this.own(item, user);
      if (dto.revision !== item.revision)
        throw new ConflictException('This content changed. Reload before saving.');
      if (item.archived) throw new ConflictException('Restore this content before editing.');
      if (item.status === 'submitted')
        throw new ConflictException('Return or review this submission before editing');
      if (dto.kind !== item.kind || dto.slug !== item.slug)
        throw new BadRequestException('Content type and URL slug cannot change after creation');
      item.working = await this.document(dto, user, m);
      item.revision++;
      item.status = 'draft';
      item.reviewNote = '';
      return m.save(item);
    });
  }
  async action(id: string, action: string, dto: ReviewDto, user: StaffUser) {
    return this.db.transaction(async (m) => {
      const item = await m.findOne(ContentItem, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!item) throw new NotFoundException();
      this.own(item, user);
      if (dto.revision !== item.revision)
        throw new ConflictException('Revision changed. Reload before reviewing.');
      if (action === 'submit') {
        if (item.archived) throw new BadRequestException('Restore this content before submitting');
        if (!['draft', 'changes_requested'].includes(item.status))
          throw new ConflictException('Only drafts can be submitted');
        if (
          !item.working.summary.trim() ||
          !visibleText(item.working.body, item.working.bodyFormat)
        )
          throw new BadRequestException('Summary and body are required before submission');
        item.status = 'submitted';
        item.reviewNote = '';
      } else {
        if (user.role !== 'admin') throw new ForbiddenException();
        if (action === 'approve') {
          if (item.status !== 'submitted' || item.archived)
            throw new ConflictException('Only submitted content can be approved');
          item.published = structuredClone(item.working);
          item.publishedAt = new Date();
          item.status = 'published';
          item.reviewNote = dto.note ?? '';
        } else if (action === 'return') {
          if (item.status !== 'submitted')
            throw new ConflictException('Only submitted content can be returned');
          if (!dto.note?.trim())
            throw new BadRequestException('Please explain the changes required');
          item.status = 'changes_requested';
          item.reviewNote = dto.note;
        } else if (action === 'archive') {
          item.archived = true;
        } else if (action === 'restore') {
          item.archived = false;
        } else if (action === 'unpublish') {
          item.published = null;
          item.publishedAt = null;
          item.status = 'draft';
        } else throw new BadRequestException('Unknown action');
      }
      await m.save(
        ReviewRecord,
        m.create(ReviewRecord, {
          contentId: id,
          actorId: user.id,
          action,
          revision: item.revision,
          note: dto.note ?? '',
        }),
      );
      return m.save(item);
    });
  }
}
