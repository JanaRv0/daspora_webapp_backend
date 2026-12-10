const fs = require('node:fs');
const path = require('node:path');
const PDFDocument = require('pdfkit');

const outPath = path.resolve(__dirname, '../../Global_Health_Diasporas_Budget_and_Invoice.pdf');

const doc = new PDFDocument({
  size: 'A4',
  margin: 42,
  info: {
    Title: 'Global Health Diasporas - Project Budget Proposal & Invoice',
    Author: 'Full-Stack Engineering Partner',
    Subject: 'Project Budget Proposal, Scope of Work & Commercial Invoice (Includes 1-Year Maintenance)',
  },
});

const stream = fs.createWriteStream(outPath);
doc.pipe(stream);

// Brand Palette
const FOREST = '#1d3a1f';
const LEAF = '#3b611a';
const LIME = '#c9e265';
const SAGE_BG = '#f1f5ea';
const SAGE_CARD = '#e6efe0';
const INK = '#152416';
const MUTED = '#526354';
const LINE = '#cad8c0';
const WHITE = '#ffffff';

function drawHeader(title, subtitle, badgeText) {
  doc.save();
  doc.roundedRect(42, 36, 511, 86, 12).fill(FOREST);

  // Pill badge
  doc.roundedRect(58, 50, 178, 18, 9).fill('#2b5229');
  doc.fillColor(LIME).font('Helvetica-Bold').fontSize(8.5).text(badgeText, 68, 55);

  // Main title
  doc.fillColor(WHITE).font('Helvetica-Bold').fontSize(18).text(title, 58, 74);
  doc.fillColor('#d7e6cd').font('Helvetica').fontSize(9.5).text(subtitle, 58, 98);

  // Right meta box
  doc.fillColor(LIME).font('Helvetica-Bold').fontSize(9).text('GLOBAL HEALTH DIASPORAS', 365, 54, {
    width: 172,
    align: 'right',
  });
  doc.fillColor('#d7e6cd').font('Helvetica').fontSize(8.5).text('Date: 25 Nov 2026\nRef: GHD-2026-PROPOSAL', 365, 70, {
    width: 172,
    align: 'right',
  });
  doc.restore();
}

// ============================================================================
// PAGE 1: PROJECT BUDGET & TECHNICAL SCOPE PROPOSAL
// ============================================================================
drawHeader(
  'Project Budget & Technical Proposal',
  'Full-Stack Digital Platform, Migration Health Portal & 1-Year Maintenance',
  'PROPOSAL & SCOPE OF WORK',
);

let y = 136;

// Overview Banner
doc.save();
doc.roundedRect(42, y, 511, 52, 8).fillAndStroke(SAGE_BG, LINE);
doc.fillColor(INK).font('Helvetica-Bold').fontSize(10).text('Executive Summary', 54, y + 10);
doc
  .fillColor(MUTED)
  .font('Helvetica')
  .fontSize(8.8)
  .text(
    'Design, engineering, shared PostgreSQL integration and 12-month maintenance for the public website and Migration Health Portal workspace. Includes six months of Claude and ChatGPT subscriptions at $20 per service per month.',
    54,
    y + 24,
    { width: 487, lineGap: 1.5 },
  );
doc.restore();

y += 66;

// Section Title
doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(11.5).text('1. Itemized Scope & Budget Breakdown (Recommended Package)', 42, y);
y += 18;

// Table Header
doc.save();
doc.roundedRect(42, y, 511, 22, 5).fill(FOREST);
doc.fillColor(WHITE).font('Helvetica-Bold').fontSize(8.5);
doc.text('#', 52, y + 7);
doc.text('System / Deliverable & Included Engineering Scope', 74, y + 7);
doc.text('Amount (USD)', 460, y + 7, { width: 82, align: 'right' });
doc.restore();
y += 26;

const items = [
  {
    num: '01',
    title: 'Public Research Website & Interactive Visuals (webpage)',
    desc: 'Next.js 15 & React 19 app, sunlit tree canopy hero, interactive 3D rotating global health globe, 3D tilt event deck, 3D flip cards, Nature/Lancet-style academic paper reader with inline PDF viewer & APA/BibTeX citations, mobile-responsive UI.',
    price: '$850.00',
  },
  {
    num: '02',
    title: 'Editorial CMS & Multi-Role Publishing API (webpage-backend)',
    desc: 'NestJS 11 + TypeScript + TypeORM backend (website schema), role-based Editor / Reviewer / Admin publishing workflow, media asset pipeline, strict DTO validation, and privacy-safe analytics.',
    price: '$600.00',
  },
  {
    num: '03',
    title: 'Migration Health Workspace & dashboaraadmin Console (dasborar)',
    desc: 'Member & Organization registration, profile editors, multi-phase project builder, team applications, and dedicated dashboaraadmin approval console gating all public directory & map entries.',
    price: '$550.00',
  },
  {
    num: '04',
    title: 'Shared PostgreSQL Multi-Schema Architecture, RBAC & World Maps',
    desc: 'Unified PostgreSQL database (website + dashboard schemas), least-privilege runtime roles (website_runtime & dashboard_runtime), live SQL views, watermark-free maps with hover/click preview cards & directory jump, plus automated integration tests.',
    price: '$400.00',
  },
  {
    num: '05',
    title: '1-Year Maintenance & Technical Support Agreement (12 Months)',
    desc: '12 months of bug fixes, security & dependency patches, automated PostgreSQL backup configuration, deployment assistance, and up to 4 hours/month of minor UI or content updates (cloud hosting/domain billed directly to client).',
    price: '$600.00',
  },
  { num: '06', title: 'Claude and ChatGPT Subscriptions (6 Months)', desc: 'Claude: $20/month x 6 = $120. ChatGPT: $20/month x 6 = $120. Combined subscription allowance: $40/month for 6 months.', price: '$240.00' },
];

items.forEach((item, idx) => {
  const rowH = 54;
  doc.save();
  doc
    .roundedRect(42, y, 511, rowH, 6)
    .fillAndStroke(idx % 2 === 0 ? WHITE : SAGE_BG, LINE);
  doc.fillColor(LEAF).font('Helvetica-Bold').fontSize(9.5).text(item.num, 52, y + 10);
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(9.5).text(item.title, 74, y + 9, { width: 380 });
  doc
    .fillColor(MUTED)
    .font('Helvetica')
    .fontSize(8.1)
    .text(item.desc, 74, y + 22, { width: 380, lineGap: 1.2 });
  doc
    .fillColor(FOREST)
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(item.price, 458, y + 18, { width: 84, align: 'right' });
  doc.restore();
  y += rowH + 5;
});

// Total Bar
y += 3;
doc.save();
doc.roundedRect(42, y, 511, 28, 6).fill(SAGE_CARD);
doc
  .fillColor(FOREST)
  .font('Helvetica-Bold')
  .fontSize(10.5)
  .text('TOTAL PACKAGE INCLUDING 6-MONTH AI SUBSCRIPTIONS', 54, y + 9);
doc
  .fillColor(FOREST)
  .font('Helvetica-Bold')
  .fontSize(12)
  .text('$3,240.00 USD', 430, y + 8, { width: 112, align: 'right' });
doc.restore();

y += 42;

// 3 Flexible Package Options Comparison
doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(11.5).text('2. Flexible Budget Options (Select One Tier)', 42, y);
y += 16;

const tiers = [
  {
    name: 'OPTION A: Academic / Regional Tier',
    dev: 'Development: $1,400',
    maint: '1-Yr Maintenance: $400',
    total: '$2,040 USD',
    note: 'Best for local university department or direct faculty budget (includes $240 AI subscriptions).',
    highlight: false,
  },
  {
    name: 'OPTION B: Recommended Partner Tier',
    dev: 'Development: $2,400',
    maint: '1-Yr Maintenance: $600',
    total: '$3,240 USD',
    note: 'Balanced full-stack rate + priority 12-month support (includes $240 AI subscriptions).',
    highlight: true,
  },
  {
    name: 'OPTION C: International Grant Tier',
    dev: 'Development: $3,900',
    maint: '1-Yr Maintenance: $900',
    total: '$5,040 USD',
    note: 'Includes $240 for Claude and ChatGPT subscriptions over six months.',
    highlight: false,
  },
];

tiers.forEach((t, i) => {
  const boxW = 164;
  const x = 42 + i * (boxW + 9.5);
  doc.save();
  doc
    .roundedRect(x, y, boxW, 100, 8)
    .fillAndStroke(t.highlight ? SAGE_CARD : WHITE, t.highlight ? LEAF : LINE);
  doc
    .fillColor(t.highlight ? LEAF : INK)
    .font('Helvetica-Bold')
    .fontSize(7.3)
    .text(t.name, x + 10, y + 10, { width: boxW - 20 });
  doc
    .fillColor(FOREST)
    .font('Helvetica-Bold')
    .fontSize(14)
    .text(t.total, x + 10, y + 32);
  doc
    .fillColor(INK)
    .font('Helvetica-Bold')
    .fontSize(8)
    .text(`${t.dev}  |  ${t.maint}`, x + 10, y + 50, { width: boxW - 20 });
  doc
    .fillColor(MUTED)
    .font('Helvetica')
    .fontSize(7.6)
    .text(t.note, x + 10, y + 70, { width: boxW - 20, lineGap: 1 });
  doc.restore();
});

// Footer Page 1
doc
  .fillColor(MUTED)
  .font('Helvetica')
  .fontSize(8)
  .text(
    'Page 1 of 2  ·  Global Health Diasporas Digital Platform Proposal  ·  All 4 applications built, tested (6/6 integration tests), and ready for deployment.',
    42,
    780,
    { width: 511, align: 'center' },
  );

// ============================================================================
// PAGE 2: COMMERCIAL INVOICE
// ============================================================================
doc.addPage();

drawHeader(
  'Commercial Invoice',
  'Full-Stack Platform Delivery & 1-Year Maintenance Agreement',
  'INVOICE # INV-GHD-2026-001',
);

let y2 = 138;

// From / Bill To Cards
doc.save();
doc.roundedRect(42, y2, 248, 86, 8).fillAndStroke(SAGE_BG, LINE);
doc.fillColor(LEAF).font('Helvetica-Bold').fontSize(8.5).text('FROM (CONTRACTOR / ENGINEER)', 54, y2 + 10);
doc.fillColor(INK).font('Helvetica-Bold').fontSize(10).text('[Your Full Name]', 54, y2 + 24);
doc
  .fillColor(MUTED)
  .font('Helvetica')
  .fontSize(8.5)
  .text(
    'Full-Stack Software Engineer (BSc Undergraduate)\nEmail: [your.email@example.com]\nPhone: [+94 / +91 / Your Phone]\nLocation: [Your City, Country]',
    54,
    y2 + 38,
    { lineGap: 1.5 },
  );

doc.roundedRect(305, y2, 248, 86, 8).fillAndStroke(SAGE_BG, LINE);
doc.fillColor(LEAF).font('Helvetica-Bold').fontSize(8.5).text('BILL TO (CLIENT)', 317, y2 + 10);
doc.fillColor(INK).font('Helvetica-Bold').fontSize(10).text('Global Health Diasporas Partnership', 317, y2 + 24);
doc
  .fillColor(MUTED)
  .font('Helvetica')
  .fontSize(8.5)
  .text(
    'Attn: Project Director / Principal Investigator\nInternational Research Consortium\nColombia · Ghana · Sri Lanka · Germany · UK · USA',
    317,
    y2 + 38,
    { lineGap: 1.5 },
  );
doc.restore();

y2 += 104;

// Invoice Table
doc.save();
doc.roundedRect(42, y2, 511, 22, 5).fill(FOREST);
doc.fillColor(WHITE).font('Helvetica-Bold').fontSize(8.5);
doc.text('Description', 54, y2 + 7);
doc.text('Qty / Term', 350, y2 + 7, { width: 80, align: 'center' });
doc.text('Line Total (USD)', 450, y2 + 7, { width: 92, align: 'right' });
doc.restore();
y2 += 26;

const invLines = [
  ['Full-Stack Public Website & Interactive 3D Visuals (webpage)', '1 Platform', '$1,100.00'],
  ['Editorial CMS, Review Workflow & Media API (webpage-backend)', '1 API System', '$750.00'],
  ['Migration Health Portal Workspace & dashboaraadmin Console (dasborar)', '1 Portal App', '$750.00'],
  ['Shared Multi-Schema PostgreSQL DB, RBAC Security & Interactive Maps', '1 Architecture', '$600.00'],
  ['Undergraduate Academic Partner Discount (-25% on Development)', 'Partner Grant', '-$800.00'],
  ['Annual Maintenance, Backups, Security Updates & Support (12 Months)', '1 Year (12 Mo)', '$600.00'],
  ['Claude + ChatGPT ($20 each/month x 6 months)', '6 Months', '$240.00'],
];

invLines.forEach((row, i) => {
  const isDiscount = row[2].startsWith('-');
  doc.save();
  doc
    .roundedRect(42, y2, 511, 26, 4)
    .fillAndStroke(i % 2 === 0 ? WHITE : SAGE_BG, LINE);
  doc
    .fillColor(isDiscount ? LEAF : INK)
    .font(isDiscount ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(8)
    .text(row[0], 54, y2 + 7, { width: 286 });
  doc.fillColor(MUTED).font('Helvetica').fontSize(8.5).text(row[1], 350, y2 + 8, { width: 80, align: 'center' });
  doc
    .fillColor(isDiscount ? LEAF : FOREST)
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .text(row[2], 450, y2 + 8, { width: 92, align: 'right' });
  doc.restore();
  y2 += 30;
});

// Totals Box
y2 += 6;
doc.save();
doc.roundedRect(295, y2, 258, 72, 8).fillAndStroke(SAGE_CARD, LEAF);
doc.fillColor(MUTED).font('Helvetica').fontSize(9).text('Net development subtotal:', 307, y2 + 11);
doc.fillColor(INK).font('Helvetica-Bold').fontSize(9).text('$2,400.00', 465, y2 + 11, { width: 76, align: 'right' });

doc.fillColor(MUTED).font('Helvetica').fontSize(9).text('Maintenance + AI subscriptions:', 307, y2 + 27);
doc.fillColor(INK).font('Helvetica-Bold').fontSize(9).text('$840.00', 465, y2 + 27, { width: 76, align: 'right' });

doc.moveTo(307, y2 + 44).lineTo(541, y2 + 44).strokeColor(LINE).stroke();
doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(11).text('TOTAL INVOICE AMOUNT:', 307, y2 + 51);
doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(12.5).text('$3,240.00 USD', 440, y2 + 50, { width: 101, align: 'right' });
doc.restore();

y2 += 88;

// Payment Schedule
doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(11).text('Payment Milestone Schedule', 42, y2);
y2 += 16;

const milestones = [
  ['Milestone 1 (50%) — Due Upon Staging Demo Approval', 'Full 4-app platform delivery & database verification', '$1,620.00 USD'],
  ['Milestone 2 (30%) — Due Upon Live Server Deployment', 'Production deployment, SSL, domain & admin handover', '$972.00 USD'],
  ['Milestone 3 (20%) — 1-Year Maintenance Activation', '12 months of backups, updates & up to 4 hrs/mo support', '$648.00 USD'],
];

milestones.forEach((m) => {
  doc.save();
  doc.roundedRect(42, y2, 511, 24, 5).fillAndStroke(WHITE, LINE);
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(8.8).text(m[0], 54, y2 + 7, { width: 385 });
  doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(9.2).text(m[2], 455, y2 + 7, { width: 87, align: 'right' });
  doc.restore();
  y2 += 28;
});

y2 += 10;

// Footer Page 2
doc
  .fillColor(MUTED)
  .font('Helvetica')
  .fontSize(8)
  .text(
    'Page 2 of 2  ·  Thank you for partnering on the Global Health Diasporas platform. Hosting/domain infrastructure is billed directly to the client account.',
    42,
    780,
    { width: 511, align: 'center' },
  );

doc.end();

stream.on('finish', () => {
  const stat = fs.statSync(outPath);
  console.log(`PDF_CREATED: ${outPath} (${stat.size} bytes)`);
});
