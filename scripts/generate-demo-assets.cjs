const fs = require('node:fs/promises');
const path = require('node:path');
const PDFDocument = require('pdfkit');
const sharp = require('sharp');
const { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun } = require('docx');
const countries = [
  'Colombia',
  'Ghana',
  'Sri Lanka',
  'Germany',
  'United Kingdom',
  'United States',
  'Canada',
  'Australia',
  'Switzerland',
  'France',
  'Norway',
  'United Arab Emirates',
];
const colors = ['#08776d', '#225b7f', '#74652f', '#47795c', '#5c5789', '#96624e'];
async function generate() {
  const root = path.resolve('../.local/demo-assets');
  for (const dir of ['images', 'pdf', 'word'])
    await fs.mkdir(path.join(root, dir), { recursive: true });
  const manifest = [];
  for (let i = 1; i <= 12; i++) {
    const number = String(i).padStart(2, '0'),
      country = countries[i - 1],
      color = colors[(i - 1) % colors.length];
    const cover = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="750"><rect width="1200" height="750" fill="${color}"/><circle cx="980" cy="200" r="300" fill="none" stroke="#ffffff" stroke-opacity=".16" stroke-width="1"/><ellipse cx="980" cy="200" rx="160" ry="300" fill="none" stroke="#ffffff" stroke-opacity=".16"/><path d="M680 200h600M720 80h520M720 320h520" stroke="#ffffff" stroke-opacity=".16"/><circle cx="910" cy="330" r="12" fill="#dfb56c"/><path d="M130 470 Q500 80 910 330" fill="none" stroke="#bed9c8" stroke-width="3" stroke-dasharray="8 8"/><text x="85" y="130" fill="#d6e9df" font-size="24" font-family="Arial" letter-spacing="5">DEMO FIELD NOTES / ${number}</text><text x="85" y="570" fill="white" font-size="68" font-family="Arial">${country}</text><text x="88" y="635" fill="#e0e8e2" font-size="26" font-family="Arial">Health knowledge across borders</text></svg>`,
    );
    const coverPath = path.join(root, 'images', 'cover-' + number + '.png');
    await sharp(cover).png().toFile(coverPath);
    for (const kind of ['avatar', 'partner']) {
      const svg = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#edf4ef"/><circle cx="300" cy="265" r="145" fill="${color}"/><text x="300" y="300" text-anchor="middle" fill="white" font-family="Arial" font-size="105">${kind === 'avatar' ? 'R' : 'P'}${number}</text><text x="300" y="490" text-anchor="middle" fill="${color}" font-family="Arial" font-size="23">DEMO ${kind === 'avatar' ? 'RESEARCHER' : 'PARTNER'}</text></svg>`,
      );
      await sharp(svg)
        .png()
        .toFile(path.join(root, 'images', kind + '-' + number + '.png'));
    }
    const pdfPath = path.join(root, 'pdf', 'demo-research-brief-' + number + '.pdf');
    await new Promise((resolve, reject) => {
      const stream = require('node:fs').createWriteStream(pdfPath);
      const doc = new PDFDocument({
        size: 'LETTER',
        margin: 54,
        info: {
          Title: 'Demo Research Brief ' + number,
          Author: 'Demo content generator',
          Subject: 'Fictional website testing material',
        },
      });
      doc.pipe(stream);
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(color)
        .text('GLOBAL HEALTH DIASPORAS / DEMONSTRATION MATERIAL');
      doc.moveDown(1.5);
      doc
        .fontSize(25)
        .fillColor('#000000')
        .text('Demo Research Brief ' + number);
      doc
        .font('Helvetica')
        .fontSize(12)
        .fillColor('#42534c')
        .text(country + ' | Sample newsletter and publication attachment');
      doc.moveDown();
      doc.image(coverPath, 54, 170, { fit: [504, 190], align: 'center', valign: 'center' });
      doc.y = 385;
      doc.font('Helvetica-Bold').fontSize(14).fillColor('#000000').text('Purpose of this sample');
      doc.moveDown(0.5);
      doc
        .font('Helvetica')
        .fontSize(11)
        .fillColor('#263d33')
        .text(
          'This fictional document is included to test PDF previews, downloads, content approvals and resource listings. It does not report real research, events, organisations or findings.',
          { lineGap: 5 },
        );
      doc.moveDown();
      doc
        .font('Helvetica-Bold')
        .fontSize(14)
        .fillColor('#000000')
        .text('Topics for the demonstration');
      doc.moveDown(0.5);
      doc
        .font('Helvetica')
        .fontSize(11)
        .fillColor('#263d33')
        .list(
          [
            'Diaspora knowledge exchange and community partnerships',
            'Methods, meeting notes and sample programme planning',
            'Accessible sharing of publications and project updates',
          ],
          { bulletRadius: 2, lineGap: 5 },
        );
      doc
        .fontSize(9)
        .fillColor('#5b6e65')
        .text(
          'Demo edition ' + number + ' / All people and activities described here are fictional.',
          54,
          710,
          { width: 504 },
        );
      doc.end();
      stream.on('finish', resolve);
      stream.on('error', reject);
    });
    const avatar = await fs.readFile(path.join(root, 'images', 'avatar-' + number + '.png'));
    const document = new Document({
      styles: {
        paragraphStyles: [
          {
            id: 'Title',
            name: 'Title',
            basedOn: 'Normal',
            run: { font: 'Arial', size: 36, color: '000000' },
            paragraph: { spacing: { after: 280 } },
          },
          {
            id: 'Heading1',
            name: 'Heading 1',
            basedOn: 'Normal',
            run: { font: 'Arial', size: 28, bold: true, color: '000000' },
            paragraph: { spacing: { before: 200, after: 140 } },
          },
        ],
        default: {
          document: {
            run: { font: 'Arial', size: 22, color: '000000' },
            paragraph: { spacing: { after: 180 } },
          },
        },
      },
      sections: [
        {
          properties: {
            page: {
              size: { width: 12240, height: 15840 },
              margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 },
            },
          },
          children: [
            new Paragraph({
              text: 'Demo Project Resource ' + number,
              heading: HeadingLevel.TITLE,
              spacing: { after: 280 },
            }),
            new Paragraph({
              children: [new TextRun({ text: 'Fictional website testing material', bold: true })],
            }),
            new Paragraph(
              'This Word document is a sample attachment for the Global Health Diasporas website. It is provided to test uploads, file downloads, review workflows and resource presentation. It does not describe real research or participants.',
            ),
            new Paragraph({
              children: [
                new ImageRun({
                  type: 'png',
                  data: avatar,
                  transformation: { width: 100, height: 100 },
                  altText: {
                    title: 'Generated demo illustration',
                    description: 'Initials illustration for demo resource ' + number,
                    name: 'Demo illustration',
                  },
                }),
              ],
            }),
            new Paragraph({ text: 'Research setting', heading: HeadingLevel.HEADING_1 }),
            new Paragraph(
              country +
                ' is used as the country filter for this fictional resource. The document contains no personal contact information.',
            ),
            new Paragraph({ text: 'Sample discussion topics', heading: HeadingLevel.HEADING_1 }),
            new Paragraph({
              text: 'Community engagement and knowledge exchange',
              bullet: { level: 0 },
            }),
            new Paragraph({
              text: 'Research communication and accessible resources',
              bullet: { level: 0 },
            }),
            new Paragraph({
              text: 'Publication review and approval responsibilities',
              bullet: { level: 0 },
            }),
            new Paragraph({ text: 'Suggested use', heading: HeadingLevel.HEADING_1 }),
            new Paragraph(
              'Upload this sample, attach it to a draft, submit the draft for review, and check that the file becomes publicly accessible only after approval.',
            ),
          ],
        },
      ],
    });
    const wordPath = path.join(root, 'word', 'demo-project-resource-' + number + '.docx');
    await fs.writeFile(wordPath, await Packer.toBuffer(document));
    manifest.push({
      number,
      country,
      cover: coverPath,
      avatar: path.join(root, 'images', 'avatar-' + number + '.png'),
      logo: path.join(root, 'images', 'partner-' + number + '.png'),
      pdf: pdfPath,
      word: wordPath,
    });
  }
  await fs.writeFile(path.join(root, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log('Generated 36 original demo illustrations, 12 PDFs and 12 Word documents.');
  return manifest;
}
module.exports = { generate };
if (require.main === module)
  generate().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
