import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  deleteDiningTable,
  deleteServiceException,
  deleteTableCombination,
  TableBookingConflict,
} from '@/lib/booking/inventory';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req, { requireJson: false });
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'tables:manage');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const kind = req.nextUrl.searchParams.get('type') ?? 'table';

  if (kind === 'combination') {
    try {
      if (!await deleteTableCombination(id)) {
        return NextResponse.json({ error: 'Combination not found.' }, { status: 404 });
      }
    } catch (err) {
      if (!(err instanceof TableBookingConflict)) throw err;
      return NextResponse.json(
        { error: err.message, code: 'affected_bookings', affected: err.affected },
        { status: 409 },
      );
    }
    await recordAuditEvent({
      actorUserId: auth.session.user.id,
      actorEmail: auth.session.user.email,
      action: 'staff.combination.delete',
      entityType: 'table_combination',
      entityId: id,
      summary: `Deleted table combination ${id}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (kind === 'exception') {
    const deleted = await deleteServiceException(id);
    if (!deleted) return NextResponse.json({ error: 'Exception not found.' }, { status: 404 });
    await recordAuditEvent({
      actorUserId: auth.session.user.id,
      actorEmail: auth.session.user.email,
      action: 'staff.exception.delete',
      entityType: 'service_exception',
      entityId: id,
      summary: `Deleted schedule exception ${id}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (kind !== 'table') {
    return NextResponse.json({ error: 'Unsupported entity type.' }, { status: 400 });
  }
  const res = await deleteDiningTable(id);
  if (!res.ok) {
    if (res.code === 'in_use') {
      return NextResponse.json(
        { error: 'This table is linked to bookings, a combination or a schedule exception. Disable it to keep those records.' },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: 'Table not found.' }, { status: 404 });
  }
  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'staff.table.delete',
    entityType: 'dining_table',
    entityId: id,
    summary: `Deleted dining table ${id}`,
  });
  return NextResponse.json({ ok: true });
}
