import { runInTransaction } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  createServiceException,
  getActiveBookingPolicy,
  listDiningTables,
  listServiceExceptions,
  listServiceHours,
  listTableCombinations,
  upsertDiningTable,
  upsertTableCombination,
} from '@/lib/booking/inventory';
import { findAffectedConfirmedBookings } from '@/lib/booking/service';
import {
  SEATING_AREAS,
  SERVICE_EXCEPTION_KINDS,
  type SeatingArea,
  type ServiceExceptionKind,
} from '@/lib/constants';
import { isValidDateFormat, isValidTimeFormat } from '@/lib/date-time';

export async function GET(req: NextRequest) {
  const auth = requireApiPermission(req, 'tables:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    tables: listDiningTables(),
    combinations: listTableCombinations(),
    serviceHours: listServiceHours(),
    exceptions: listServiceExceptions(),
    policy: getActiveBookingPolicy(),
  });
}

export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = requireApiPermission(req, 'tables:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;
  const entity = typeof body.entity === 'string' ? body.entity : 'table';

  try {
    if (entity === 'table') {
      const code = typeof body.code === 'string' ? body.code.trim() : '';
      const label = typeof body.label === 'string' ? body.label.trim() : '';
      const minCapacity = Number(body.minCapacity);
      const maxCapacity = Number(body.maxCapacity);
      const seatingArea = SEATING_AREAS.includes(body.seatingArea as SeatingArea)
        ? (body.seatingArea as SeatingArea)
        : 'any';
      const isActive = body.isActive !== false;
      const id = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : undefined;

      if (code.length < 1 || code.length > 20 || label.length < 2 || label.length > 60) {
        return NextResponse.json({ error: 'Provide a valid table code and label.' }, { status: 400 });
      }
      if (!Number.isSafeInteger(minCapacity) || minCapacity < 1 || !Number.isSafeInteger(maxCapacity) || maxCapacity < minCapacity || maxCapacity > 50) {
        return NextResponse.json({ error: 'Invalid table capacity range.' }, { status: 400 });
      }

      // If taking an existing table out of service, check confirmed bookings first
      if (id && !isActive && !body.acknowledgeAffected) {
        const affected = findAffectedConfirmedBookings({ tableId: id });
        if (affected.length > 0) {
          return NextResponse.json(
            {
              error: `${affected.length} confirmed booking(s) currently occupy this table. Review and resolve them before disabling.`,
              code: 'affected_bookings',
              affected: affected.map((b) => ({
                id: b.id,
                referenceCode: b.referenceCode,
                name: b.name,
                date: b.reservationDate,
                timeLabel: b.arrivalTimeLabel,
                guests: b.guests,
              })),
            },
            { status: 409 },
          );
        }
      }

      const table = upsertDiningTable({
        id,
        code,
        label,
        minCapacity,
        maxCapacity,
        seatingArea,
        isActive,
        outOfServiceReason: typeof body.outOfServiceReason === 'string' ? body.outOfServiceReason : null,
        sortOrder: Number.isSafeInteger(Number(body.sortOrder)) ? Number(body.sortOrder) : 100,
      });

      recordAuditEvent({
        actorUserId: auth.session.user.id,
        actorEmail: auth.session.user.email,
        action: 'staff.table.upsert',
        entityType: 'dining_table',
        entityId: table.id,
        summary: `${id ? 'Updated' : 'Created'} table ${table.code} (${table.minCapacity}-${table.maxCapacity}, active=${table.isActive})`,
      });
      return NextResponse.json({ table }, { status: id ? 200 : 201 });
    }

    if (entity === 'combination') {
      const code = typeof body.code === 'string' ? body.code.trim() : '';
      const label = typeof body.label === 'string' ? body.label.trim() : '';
      const minCapacity = Number(body.minCapacity);
      const maxCapacity = Number(body.maxCapacity);
      const seatingArea = SEATING_AREAS.includes(body.seatingArea as SeatingArea)
        ? (body.seatingArea as SeatingArea)
        : 'any';
      const memberTableIds = Array.isArray(body.memberTableIds)
        ? body.memberTableIds.filter((v): v is string => typeof v === 'string' && v.length > 0)
        : [];
      const id = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : undefined;

      if (code.length < 1 || label.length < 2 || memberTableIds.length < 2) {
        return NextResponse.json(
          { error: 'Combination requires code, label, and at least 2 member tables.' },
          { status: 400 },
        );
      }

      const combination = upsertTableCombination({
        id,
        code,
        label,
        minCapacity,
        maxCapacity,
        seatingArea,
        isActive: body.isActive !== false,
        memberTableIds,
        sortOrder: Number.isSafeInteger(Number(body.sortOrder)) ? Number(body.sortOrder) : 100,
      });
      recordAuditEvent({
        actorUserId: auth.session.user.id,
        actorEmail: auth.session.user.email,
        action: 'staff.combination.upsert',
        entityType: 'table_combination',
        entityId: combination.id,
        summary: `Saved combination ${combination.code} (${combination.memberTableIds.length} tables)`,
      });
      return NextResponse.json({ combination }, { status: id ? 200 : 201 });
    }

    if (entity === 'exception') {
      const exceptionDate = typeof body.exceptionDate === 'string' ? body.exceptionDate.trim() : '';
      const kind = typeof body.kind === 'string' ? body.kind : '';
      const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
      const startLocal = typeof body.startLocal === 'string' && body.startLocal.trim() ? body.startLocal.trim() : null;
      const endLocal = typeof body.endLocal === 'string' && body.endLocal.trim() ? body.endLocal.trim() : null;
      const tableId = typeof body.tableId === 'string' && body.tableId.trim() ? body.tableId.trim() : null;
      const opensLocal = typeof body.opensLocal === 'string' && body.opensLocal.trim() ? body.opensLocal.trim() : null;
      const closesLocal = typeof body.closesLocal === 'string' && body.closesLocal.trim() ? body.closesLocal.trim() : null;
      const lastArrivalLocal =
        typeof body.lastArrivalLocal === 'string' && body.lastArrivalLocal.trim()
          ? body.lastArrivalLocal.trim()
          : null;

      if (!isValidDateFormat(exceptionDate) || !SERVICE_EXCEPTION_KINDS.includes(kind as ServiceExceptionKind)) {
        return NextResponse.json({ error: 'Provide a valid exception date and type.' }, { status: 400 });
      }
      if (reason.length < 3) {
        return NextResponse.json({ error: 'Provide a brief reason for this schedule exception.' }, { status: 400 });
      }
      if ((startLocal && !isValidTimeFormat(startLocal)) || (endLocal && !isValidTimeFormat(endLocal))) {
        return NextResponse.json({ error: 'Block start/end times must use HH:mm.' }, { status: 400 });
      }

      return runInTransaction(() => {
        const affected = findAffectedConfirmedBookings({
          date: exceptionDate,
          tableId: kind === 'override_hours' ? undefined : tableId ?? undefined,
          startLocal: kind === 'override_hours' ? null : startLocal,
          endLocal: kind === 'override_hours' ? null : endLocal,
        });
        // Re-read under the same write lock as the closure. Never accept a blind acknowledgement.
        const reviewed = Array.isArray(body.reviewed) ? body.reviewed : [];
        if (affected.some(b => !reviewed.includes(b.id + ':' + b.version))) {
          return NextResponse.json(
            {
              error: `${affected.length} confirmed booking(s) need review for this date or block. Review them before saving.`,
              code: 'affected_bookings',
              affected: affected.map((b) => ({
                id: b.id,
                version: b.version,
                referenceCode: b.referenceCode,
                name: b.name,
                date: b.reservationDate,
                timeLabel: b.arrivalTimeLabel,
                guests: b.guests,
              })),
            },
            { status: 409 },
          );
        }

        const exception = createServiceException({
          exceptionDate,
          kind: kind as ServiceExceptionKind,
          startLocal,
          endLocal,
          tableId,
          opensLocal,
          closesLocal,
          lastArrivalLocal,
          reason,
          actorUserId: auth.session.user.id,
        });
        recordAuditEvent({
          actorUserId: auth.session.user.id,
          actorEmail: auth.session.user.email,
          action: 'staff.exception.create',
          entityType: 'service_exception',
          entityId: exception.id,
          summary: `Added ${exception.kind} on ${exception.exceptionDate}`,
        });
        return NextResponse.json({ exception }, { status: 201 });
      });
    }

    return NextResponse.json({ error: 'Unsupported entity type.' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not save resource.';
    if (/UNIQUE constraint/i.test(msg)) {
      return NextResponse.json(
        { error: 'That table or combination code already exists.' },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
