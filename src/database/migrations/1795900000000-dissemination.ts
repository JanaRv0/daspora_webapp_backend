import { MigrationInterface, QueryRunner } from 'typeorm';

export class Dissemination1795900000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`UPDATE website.content_items
      SET working = working - 'category',
          published = CASE WHEN published IS NULL THEN NULL ELSE published - 'category' END,
          revision = revision + 1, "updatedAt" = now()
      WHERE kind IN ('publication','conference','newsletter')
        AND (working ? 'category' OR published ? 'category')`);
    await q.query(`UPDATE website.content_items
      SET slug = 'dissemination',
          working = (working || '{"slug":"dissemination","title":"Dissemination","summary":"Research papers, conference papers and newsletters from the research partnership."}'::jsonb),
          published = CASE WHEN published IS NULL THEN NULL ELSE published || '{"slug":"dissemination","title":"Dissemination","summary":"Research papers, conference papers and newsletters from the research partnership."}'::jsonb END,
          revision = revision + 1, "updatedAt" = now()
      WHERE kind = 'page' AND slug = 'publications'
        AND NOT EXISTS (SELECT 1 FROM website.content_items WHERE kind='page' AND slug='dissemination')`);
  }
  async down(q: QueryRunner) {
    // Removed category values cannot be reconstructed. Preserve all content and attachments.
    await q.query(`UPDATE website.content_items SET slug='publications',
      working=working || '{"slug":"publications","title":"Publications"}'::jsonb,
      published=CASE WHEN published IS NULL THEN NULL ELSE published || '{"slug":"publications","title":"Publications"}'::jsonb END,
      revision=revision+1, "updatedAt"=now()
      WHERE kind='page' AND slug='dissemination'
      AND NOT EXISTS (SELECT 1 FROM website.content_items WHERE kind='page' AND slug='publications')`);
  }
}
