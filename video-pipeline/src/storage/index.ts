import { copyFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

export interface Storage {
  readonly name: string;
  /** Stores a local file under `key` and returns its public URL. */
  put(localPath: string, key: string, contentType: string): Promise<string>;
}

const joinUrl = (base: string, key: string) =>
  `${base.replace(/\/+$/, '')}/${key.split('/').map(encodeURIComponent).join('/')}`;

/** Copies into a folder served by a web server / CDN (STORAGE_DIR, PUBLIC_BASE_URL). */
export class LocalStorage implements Storage {
  readonly name = 'local';
  constructor(
    private readonly dir = process.env.STORAGE_DIR || path.resolve('out/storage'),
    private readonly publicBase = process.env.PUBLIC_BASE_URL || 'http://localhost:8080/learn-media',
  ) {}

  async put(localPath: string, key: string): Promise<string> {
    const dest = path.join(this.dir, key);
    if (!dest.startsWith(path.resolve(this.dir))) throw new Error('invalid storage key');
    await mkdir(path.dirname(dest), { recursive: true });
    await copyFile(localPath, dest);
    return joinUrl(this.publicBase, key);
  }
}

/**
 * Any S3-compatible bucket (AWS S3, Cloudflare R2, Wasabi, MinIO...).
 * Env: S3_BUCKET, S3_REGION (default us-east-1), S3_ENDPOINT (R2/MinIO), S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY,
 *      S3_PREFIX (default "learn/videos"), S3_PUBLIC_BASE_URL (CDN in front of the bucket).
 */
export class S3Storage implements Storage {
  readonly name = 's3';
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBase: string;

  constructor() {
    this.bucket = process.env.S3_BUCKET ?? '';
    if (!this.bucket) throw new Error('S3_BUCKET is not set');
    const endpoint = process.env.S3_ENDPOINT || undefined;
    this.client = new S3Client({
      region: process.env.S3_REGION || 'us-east-1',
      endpoint,
      forcePathStyle: !!endpoint,
      credentials:
        process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
          ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY }
          : undefined,
    });
    this.publicBase =
      process.env.S3_PUBLIC_BASE_URL ||
      (endpoint ? `${endpoint.replace(/\/+$/, '')}/${this.bucket}` : `https://${this.bucket}.s3.amazonaws.com`);
  }

  async put(localPath: string, key: string, contentType: string): Promise<string> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: await readFile(localPath),
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return joinUrl(this.publicBase, key);
  }
}

export function createStorage(name = process.env.STORAGE): Storage {
  return name === 's3' ? new S3Storage() : new LocalStorage();
}

/** Object key prefix for one video: <prefix>/<lessonId>/<videoId>/ */
export function videoKeyPrefix(lessonId: string, videoId: string): string {
  const prefix = (process.env.S3_PREFIX || 'learn/videos').replace(/^\/+|\/+$/g, '');
  const safe = (s: string) => s.replace(/[^a-zA-Z0-9-]/g, '');
  return `${prefix}/${safe(lessonId)}/${safe(videoId)}`;
}
