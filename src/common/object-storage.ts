import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHmac, timingSafeEqual, randomUUID } from 'crypto';
import { BadRequestException } from '@nestjs/common';

let client: S3Client | undefined;
export function usesObjectStorage() {
  return process.env.STORAGE_DRIVER === 's3';
}
function config() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !region)
    throw new Error('Configure the Neon storage endpoint, bucket, region and credentials');
  if (new URL(endpoint).protocol !== 'https:') throw new Error('Storage requires HTTPS');
  client ||= new S3Client({ endpoint, region, forcePathStyle: true, credentials: { accessKeyId, secretAccessKey } });
  return { client, bucket };
}
export function validateStorageConfiguration() {
  if (process.env.VERCEL && !usesObjectStorage()) throw new Error('Set STORAGE_DRIVER=s3 for Vercel');
  if (usesObjectStorage()) config();
}
export function safeObjectKey(key: string) {
  if (!key || key.startsWith('/') || key.includes('\\') || key.split('/').some(p => !p || p === '.' || p === '..') || /[\x00-\x1f]/.test(key))
    throw new BadRequestException('Invalid file path');
  return key;
}
export async function putObject(key: string, body: Buffer, mime: string) {
  const { client, bucket } = config();
  await client.send(new PutObjectCommand({ Bucket: bucket, Key: safeObjectKey(key), Body: body, ContentType: mime, CacheControl: 'private, no-store' }));
}
export async function deleteObject(key: string) {
  const { client, bucket } = config();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: safeObjectKey(key) }));
}
export async function downloadUrl(key: string, mime?: string, disposition?: string, expiresIn = 60) {
  const { client, bucket } = config();
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: safeObjectKey(key), ResponseContentType: mime, ResponseContentDisposition: disposition, ResponseCacheControl: 'private, no-store' }), { expiresIn });
}
type PendingUpload = { key: string; owner: string; category: string; name: string; mime: string; size: number; expires: number };
function signature(value: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('Configure JWT_SECRET before uploading');
  return createHmac('sha256', secret).update('neon-upload-v1:' + value).digest();
}
export async function prepareUpload(owner: string, category: string, name: string, mime: string, size: number, maximum: number) {
  if (!Number.isInteger(size) || size < 12 || size > maximum || !name || name.length > 200)
    throw new BadRequestException('Invalid file name or size');
  const key = `pending/${owner}/${randomUUID()}`;
  const payload: PendingUpload = { key, owner, category, name, mime, size, expires: Date.now() + 10 * 60 * 1000 };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const token = encoded + '.' + signature(encoded).toString('base64url');
  const { client, bucket } = config();
  const uploadUrl = await getSignedUrl(client, new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: mime, ContentLength: size }), { expiresIn: 600 });
  return { mode: 's3', uploadUrl, token, contentType: mime };
}
export function verifyUpload(token: string, owner: string, category: string): PendingUpload {
  try {
    if (typeof token !== 'string' || token.length > 3000) throw new Error();
    const [encoded, mac, extra] = token.split('.');
    const actual = Buffer.from(mac || '', 'base64url');
    const expected = signature(encoded);
    if (extra || actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error();
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as PendingUpload;
    if (data.owner !== owner || data.category !== category || data.expires < Date.now() || !data.key.startsWith(`pending/${owner}/`)) throw new Error();
    safeObjectKey(data.key);
    return data;
  } catch {
    throw new BadRequestException('Upload expired or invalid. Choose the file again.');
  }
}
export async function readPendingUpload(data: PendingUpload, maximum: number) {
  const { client, bucket } = config();
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: data.key }));
  if (head.ContentLength !== data.size || data.size > maximum) throw new BadRequestException('Uploaded file size does not match');
  const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: data.key }));
  if (!object.Body) throw new BadRequestException('Upload is missing');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of object.Body as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > maximum || size > data.size) throw new BadRequestException('Uploaded file is too large');
    chunks.push(Buffer.from(chunk));
  }
  if (size !== data.size) throw new BadRequestException('Upload is incomplete');
  return Buffer.concat(chunks);
}
