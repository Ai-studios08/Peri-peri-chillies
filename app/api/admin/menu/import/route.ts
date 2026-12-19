import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { parseMenuCsv } from '@/lib/booking/csv-import';
import { listMediaAssets } from '@/lib/media/storage';
import { upsertMenuItem } from '@/lib/repositories/content';

export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = requireApiPermission(req, 'menu:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const csvText = typeof bodyResult.data.csvText === 'string' ? bodyResult.data.csvText : '';
  const dryRun = bodyResult.data.dryRun !== false;

  const parsed = parseMenuCsv(csvText);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const hasErrors = parsed.rows.some((r) => r.error !== null);
  if (dryRun) {
    return NextResponse.json({
      dryRun: true,
      validCount: parsed.rows.filter((r) => !r.error).length,
      errorCount: parsed.rows.filter((r) => r.error).length,
      rows: parsed.rows,
    });
  }

  if (hasErrors) {
    return NextResponse.json(
      {
        error: 'Fix all CSV row errors before importing.',
        rows: parsed.rows,
      },
      { status: 400 },
    );
  }

  const mediaAssets = listMediaAssets();
  const imported = [];
  for (let i = 0; i < parsed.rows.length; i += 1) {
    const row = parsed.rows[i];
    const matchedAsset = row.photoFilename
      ? mediaAssets.find(
          (a) =>
            a.originalFilename.toLowerCase() === row.photoFilename.toLowerCase() ||
            a.id === row.photoFilename,
        )
      : undefined;
    const saved = upsertMenuItem({
      id: row.id,
      name: row.name,
      category: row.category,
      description: row.description,
      priceINR: row.priceINR,
      diet: row.diet,
      image: matchedAsset?.derivativePath || '/images/hero-cafe-spread.webp',
      assetId: matchedAsset?.id ?? null,
      alt: matchedAsset?.altText || `${row.name} at Perii Chillies Ashiyana`,
      featuredOnHome: false,
      approved: row.ownerApproved && row.priceINR !== null,
      isAvailable: true,
      allergenNotes: row.allergenNotes,
      sortOrder: (i + 1) * 10,
    });
    imported.push(saved);
  }

  recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.menu.csv_import',
    entityType: 'menu_item',
    entityId: 'bulk',
    summary: `Imported ${imported.length} menu row(s) via CSV`,
  });

  return NextResponse.json({
    importedCount: imported.length,
    items: imported,
  });
}
