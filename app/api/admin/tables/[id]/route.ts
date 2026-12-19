import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  deleteDiningTable,
  deleteServiceException,
  deleteTableCombination,
} from '@/lib/booking/inventory';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req, { requireJson: false });
  if (guardError) return guardError;

  const auth = requireApiPermission(req, 'tables:manage');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const kind = req.nextUrl.searchParams.get('type') || 'table';

  if (kind === 'combination') {
    const deleted = deleteTableCombination(id);
    if (!deleted) return NextResponse.json({ error: 'Combination not found.' }, { status: 404 });
    recordAuditEvent({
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
    const deleted = deleteServiceException(id);
    if (!deleted) return NextResponse.json({ error: 'Exception not found.' }, { status: 404 });
    recordAuditEvent({
      actorUserId: auth.session.user.id,
      actorEmail: auth.session.user.email,
      action: 'staff.exception.delete',
      entityType: 'service_exception',
      entityId: id,
      summary: `Deleted schedule exception ${id}`,
    });
    return NextResponse.json({ ok: true });
  }

  const res = deleteDiningTable(id);
  if (!res.ok) {
    if (res.code === 'in_use') {
      return NextResponse.json(
        { error: 'Cannot delete a table with active confirmed bookings. Disable it after resolving bookings.' },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: 'Table not found.' }, { status: 404 });
  }
  recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'staff.table.delete',
    entityType: 'dining_table',
    entityId: id,
    summary: `Deleted dining table ${id}`,
  });
  return NextResponse.json({ ok: true });
}
