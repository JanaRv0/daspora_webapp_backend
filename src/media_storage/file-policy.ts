import { BadRequestException } from '@nestjs/common';
import { fromBuffer } from 'yauzl';
export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
async function verifyWordDocument(buffer: Buffer) {
  return new Promise<void>((resolve, reject) => {
    fromBuffer(buffer, { lazyEntries: true, validateEntrySizes: true }, (error, zip) => {
      if (error || !zip) {
        reject(
          new BadRequestException(
            'This Word document cannot be opened. Choose a valid .docx file.',
          ),
        );
        return;
      }
      let total = 0,
        count = 0,
        types = '',
        document = '',
        root = false,
        done = false;
      const fail = () => {
        if (done) return;
        done = true;
        zip.close();
        reject(
          new BadRequestException(
            'Choose a valid, macro-free Word .docx document smaller than 32 MB when opened.',
          ),
        );
      };
      zip.on('error', fail);
      zip.on('entry', (entry) => {
        count++;
        total += entry.uncompressedSize;
        if (
          count > 2000 ||
          total > 32 * 1024 * 1024 ||
          entry.fileName.includes('..') ||
          entry.fileName.startsWith('/') ||
          entry.fileName.includes('\\') ||
          entry.generalPurposeBitFlag & 1 ||
          /vbaProject\.bin|\.docm$/i.test(entry.fileName)
        ) {
          fail();
          return;
        }
        if (entry.fileName === '_rels/.rels') root = true;
        if (!['[Content_Types].xml', 'word/document.xml'].includes(entry.fileName)) {
          zip.readEntry();
          return;
        }
        if (entry.uncompressedSize > 2 * 1024 * 1024) {
          fail();
          return;
        }
        zip.openReadStream(entry, (error, stream) => {
          if (error || !stream) {
            fail();
            return;
          }
          const chunks: Buffer[] = [];
          stream.on('error', fail);
          stream.on('data', (chunk) => chunks.push(chunk));
          stream.on('end', () => {
            if (done) return;
            const xml = Buffer.concat(chunks).toString('utf8');
            if (entry.fileName === '[Content_Types].xml') types = xml;
            else document = xml;
            zip.readEntry();
          });
        });
      });
      zip.on('end', () => {
        if (done) return;
        if (
          !root ||
          !types.includes(
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
          ) ||
          !document.includes('http://schemas.openxmlformats.org/wordprocessingml/2006/main') ||
          /macroEnabled|vbaProject/i.test(types)
        ) {
          fail();
          return;
        }
        done = true;
        resolve();
      });
      zip.readEntry();
    });
  });
}
export async function detectFile(buffer: Buffer): Promise<{ mime: string; extension: string }> {
  if (buffer.length < 12) throw new BadRequestException('File is empty or invalid');
  if (buffer.toString('ascii', 4, 8) === 'ftyp') {
    // Validate complete ISO BMFF boxes, rather than trusting a filename or MIME type.
    let offset = 0, movie = false, data = false, compatible = false;
    while (offset + 8 <= buffer.length) {
      let size = buffer.readUInt32BE(offset);
      const type = buffer.toString('ascii', offset + 4, offset + 8);
      let header = 8;
      if (size === 1) {
        if (offset + 16 > buffer.length) break;
        const extended = buffer.readBigUInt64BE(offset + 8);
        if (extended > BigInt(buffer.length)) break;
        size = Number(extended); header = 16;
      } else if (size === 0) size = buffer.length - offset;
      if (size < header || offset + size > buffer.length) break;
      if (type === 'ftyp') {
        for (let i = offset + header; i + 4 <= offset + size; i += 4)
          if (/^(isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(buffer.toString('ascii', i, i + 4))) compatible = true;
      }
      if (type === 'moov') movie = size > header;
      if (type === 'mdat') data = size > header;
      offset += size;
    }
    if (offset === buffer.length && compatible && movie && data) return { mime: 'video/mp4', extension: '.mp4' };
    throw new BadRequestException('This MP4 is incomplete or unsupported. Export a complete H.264 MP4 video.');
  }
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])))
    return { mime: 'image/jpeg', extension: '.jpg' };
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return { mime: 'image/png', extension: '.png' };
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP')
    return { mime: 'image/webp', extension: '.webp' };
  if (buffer.toString('ascii', 0, 5) === '%PDF-')
    return { mime: 'application/pdf', extension: '.pdf' };
  if (buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) {
    await verifyWordDocument(buffer);
    return { mime: DOCX_MIME, extension: '.docx' };
  }
  throw new BadRequestException('Choose a JPEG, PNG, WebP, PDF or Word .docx file');
}
