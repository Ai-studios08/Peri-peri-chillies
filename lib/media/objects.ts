import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

let client: S3Client | undefined;

export function hasBucket() {
  if (process.env.BUCKET_NAME) return true;
  if (process.env.AMPLIFY_BACKEND_BRANCH_ARN || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    throw new Error('Connect the private Amazon S3 integration to this environment.');
  }
  return false;
}

function object(root: string, file: string) {
  const key = path.relative(root, file).split(path.sep).join('/');
  if (!key || key.startsWith('..') || path.isAbsolute(key)) throw new Error('Invalid media path');
  return { Bucket: process.env.BUCKET_NAME, Key: 'media/' + key };
}

function bucketClient() {
  return client ??= new S3Client({
    region: process.env.BUCKET_REGION || process.env.AWS_REGION,
    forcePathStyle: Boolean(process.env.AWS_ENDPOINT_URL_S3),
    maxAttempts: 2,
  });
}

export async function writeMedia(root: string, file: string, bytes: Buffer, mime: string) {
  const target = object(root, file);
  if (hasBucket()) {
    await bucketClient().send(new PutObjectCommand({ ...target, Body: bytes, ContentType: mime }));
    return;
  }
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes, { mode: 0o600 });
}

export async function readMedia(root: string, file: string): Promise<Uint8Array | null> {
  const target = object(root, file);
  try {
    if (!hasBucket()) return await readFile(file);
    const result = await bucketClient().send(new GetObjectCommand(target));
    return result.Body ? await result.Body.transformToByteArray() : null;
  } catch (error) {
    if (error instanceof Error && (error.name === 'NoSuchKey' ||
      ('code' in error && error.code === 'ENOENT'))) return null;
    throw error;
  }
}
