import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { getDb, runInTransaction } from '@/lib/db';
import type { MediaApprovalStatus } from '@/lib/constants';

const ORIGINALS_DIR_DEFAULT = '.data/media-originals';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MiB
const MAX_PIXEL_COUNT = 25_000_000; // 25 MP decode guard
const MAX_OUTPUT_WIDTH = 1600;
const ALLOWED_INPUT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export interface MediaAssetRecord {
  id: string;
  originalFilename: string;
  mimeType: string;
  byteSize: number;
  width: number;
  height: number;
  sha256: string;
  altText: string;
  sourceCredit: string;
  rightsNote: string | null;
  approvalStatus: MediaApprovalStatus;
  storageKey: string | null;
  derivativePath: string | null;
  version: number;
  referenceCount: number;
  createdAt: string;
  updatedAt: string;
}

function getOriginalsDir(): string {
  const configured = process.env.MEDIA_ORIGINALS_DIR || ORIGINALS_DIR_DEFAULT;
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

function mapMediaRow(row: Record<string, unknown>, refCount = 0): MediaAssetRecord {
  return {
    id: String(row.id),
    originalFilename: String(row.original_filename),
    mimeType: String(row.mime_type),
    byteSize: Number(row.byte_size),
    width: Number(row.width),
    height: Number(row.height),
    sha256: String(row.sha256),
    altText: String(row.alt_text),
    sourceCredit: String(row.source_credit),
    rightsNote: row.rights_note ? String(row.rights_note) : null,
    approvalStatus: row.approval_status as MediaApprovalStatus,
    storageKey: row.storage_key ? String(row.storage_key) : null,
    derivativePath: row.derivative_path ? String(row.derivative_path) : null,
    version: Number(row.version),
    referenceCount: refCount,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function sanitizeFilename(raw: string): string {
  return path
    .basename(raw || 'upload.webp')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
}

export function countAssetReferences(id: string): number {
  const db = getDb();
  const menu = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM menu_items WHERE asset_id = ?').get(id) as { c: number }).c,
  );
  const gallery = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM gallery_photos WHERE asset_id = ?').get(id) as { c: number }).c,
  );
  const placements = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM media_placements WHERE asset_id = ?').get(id) as { c: number }).c,
  );
  return menu + gallery + placements;
}

export function listMediaAssets(status?: MediaApprovalStatus): MediaAssetRecord[] {
  const db = getDb();
  const rows = (
    status
      ? db
          .prepare('SELECT * FROM media_assets WHERE approval_status = ? ORDER BY created_at DESC')
          .all(status)
      : db.prepare('SELECT * FROM media_assets ORDER BY created_at DESC').all()
  ) as Array<Record<string, unknown>>;
  return rows.map((row) => mapMediaRow(row, countAssetReferences(String(row.id))));
}

export function getMediaAssetById(id: string): MediaAssetRecord | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM media_assets WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapMediaRow(row, countAssetReferences(id)) : null;
}

export function resolveDerivativeFilePath(asset: MediaAssetRecord): string | null {
  if (!asset.storageKey) return null;
  const fullPath = path.join(getOriginalsDir(), 'derivatives', `${asset.storageKey}-v${asset.version}.webp`);
  return fs.existsSync(fullPath) ? fullPath : null;
}

export async function ingestMediaUpload(input: {
  bytes: Buffer;
  filename: string;
  mimeType: string;
  altText: string;
  sourceCredit: string;
  rightsNote?: string | null;
  actorUserId: string;
}): Promise<{ ok: true; asset: MediaAssetRecord } | { ok: false; error: string }> {
  if (!ALLOWED_INPUT_TYPES.has(input.mimeType)) {
    return { ok: false, error: 'Only JPEG, PNG, WebP, or AVIF images are allowed.' };
  }
  if (input.bytes.byteLength === 0 || input.bytes.byteLength > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'Image must be between 1 byte and 5 MB.' };
  }
  const altText = input.altText.trim();
  const sourceCredit = input.sourceCredit.trim();
  if (altText.length < 5 || altText.length > 200) {
    return { ok: false, error: 'Alt text must be 5–200 characters.' };
  }
  if (sourceCredit.length < 2 || sourceCredit.length > 160) {
    return { ok: false, error: 'Source / credit must be 2–160 characters.' };
  }

  let metadata: sharp.Metadata;
  try {
    const inspector = sharp(input.bytes, { limitInputPixels: MAX_PIXEL_COUNT });
    metadata = await inspector.metadata();
  } catch {
    return { ok: false, error: 'Uploaded file is not a valid image or exceeds pixel limits.' };
  }

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (width < 1 || height < 1 || width * height > MAX_PIXEL_COUNT) {
    return { ok: false, error: 'Image dimensions are invalid or exceed 25 MP.' };
  }

  const id = `asset-${crypto.randomUUID().slice(0, 12)}`;
  const storageKey = `${id}-${crypto.randomBytes(6).toString('hex')}`;
  const originalsDir = getOriginalsDir();
  const derivDir = path.join(originalsDir, 'derivatives');
  fs.mkdirSync(originalsDir, { recursive: true });
  fs.mkdirSync(derivDir, { recursive: true });

  // Strip EXIF/metadata and create a safe versioned WebP derivative stored OUTSIDE public/.
  const derivativeBuffer = await sharp(input.bytes, { limitInputPixels: MAX_PIXEL_COUNT })
    .rotate()
    .resize({ width: MAX_OUTPUT_WIDTH, withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer();

  const outMeta = await sharp(derivativeBuffer).metadata();
  const sha256 = crypto.createHash('sha256').update(derivativeBuffer).digest('hex');

  const safeOrigExt =
    input.mimeType === 'image/png'
      ? '.png'
      : input.mimeType === 'image/webp'
        ? '.webp'
        : input.mimeType === 'image/avif'
          ? '.avif'
          : '.jpg';

  fs.writeFileSync(path.join(originalsDir, `${storageKey}${safeOrigExt}`), input.bytes, {
    mode: 0o600,
  });
  fs.writeFileSync(path.join(derivDir, `${storageKey}-v1.webp`), derivativeBuffer, {
    mode: 0o600,
  });

  const publicApiUrl = `/api/media/${id}`;
  const now = new Date().toISOString();
  const db = getDb();
  db.prepare(`
    INSERT INTO media_assets (
      id, original_filename, mime_type, byte_size, width, height, sha256,
      alt_text, source_credit, rights_note, approval_status, storage_key,
      derivative_path, version, created_by, approved_by, approved_at, created_at, updated_at
    ) VALUES (?, ?, 'image/webp', ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, 1, ?, NULL, NULL, ?, ?)
  `).run(
    id,
    sanitizeFilename(input.filename),
    derivativeBuffer.byteLength,
    outMeta.width ?? width,
    outMeta.height ?? height,
    sha256,
    altText,
    sourceCredit,
    input.rightsNote?.trim().slice(0, 240) || null,
    storageKey,
    publicApiUrl,
    input.actorUserId,
    now,
    now,
  );

  return { ok: true, asset: getMediaAssetById(id)! };
}

export function updateMediaAssetApproval(
  id: string,
  input: {
    altText?: string;
    sourceCredit?: string;
    rightsNote?: string | null;
    approvalStatus?: MediaApprovalStatus;
    actorUserId: string;
  },
): MediaAssetRecord | null {
  return runInTransaction((db) => {
    const existing = getMediaAssetById(id);
    if (!existing) return null;
    const altText = input.altText !== undefined ? input.altText.trim() : existing.altText;
    const sourceCredit =
      input.sourceCredit !== undefined ? input.sourceCredit.trim() : existing.sourceCredit;
    const rightsNote =
      input.rightsNote !== undefined
        ? input.rightsNote?.trim().slice(0, 240) || null
        : existing.rightsNote;
    const status = input.approvalStatus ?? existing.approvalStatus;
    const now = new Date().toISOString();
    const approvedBy = status === 'approved' ? input.actorUserId : null;
    const approvedAt = status === 'approved' ? now : null;

    db.prepare(`
      UPDATE media_assets
      SET alt_text = ?, source_credit = ?, rights_note = ?, approval_status = ?,
          approved_by = ?, approved_at = ?, updated_at = ?
      WHERE id = ?
    `).run(altText, sourceCredit, rightsNote, status, approvedBy, approvedAt, now, id);
    return getMediaAssetById(id);
  });
}

export function deleteMediaAsset(
  id: string,
): { ok: true } | { ok: false; code: 'not_found' | 'in_use'; referenceCount?: number } {
  const existing = getMediaAssetById(id);
  if (!existing) return { ok: false, code: 'not_found' };
  const refs = countAssetReferences(id);
  if (refs > 0) {
    return { ok: false, code: 'in_use', referenceCount: refs };
  }
  const db = getDb();
  db.prepare('DELETE FROM media_assets WHERE id = ?').run(id);
  if (existing.storageKey) {
    const deriv = resolveDerivativeFilePath(existing);
    if (deriv) {
      try {
        fs.unlinkSync(deriv);
      } catch {
        // Ignore cleanup failure for missing file
      }
    }
  }
  return { ok: true };
}
