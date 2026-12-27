import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { hasPermission } from '@/lib/auth/permissions';
import { requireApiPermission, type SessionUser } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  createBookingPolicyVersion,
  getActiveBookingPolicy,
  isServiceHour,
  listServiceHours,
  updateServiceHours,
  type BookingPolicyRecord,
} from '@/lib/booking/inventory';
import { runInTransaction } from '@/lib/db';
import {
  getCafeSettings,
  isSiteContentUpdate,
  updateCafeSettings,
  updateSiteContent,
  validateCafeSettingsInput,
} from '@/lib/repositories/content';

type Section = 'all' | 'settings' | 'policies' | 'content';
type PolicyValues = Omit<BookingPolicyRecord, 'version' | 'createdAt'>;
class InvalidSettings extends Error {}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function parsePolicy(raw: unknown, current: BookingPolicyRecord): PolicyValues {
  if (!isObject(raw)) throw new InvalidSettings('Invalid booking policy.');
  const values: Record<string, unknown> = { ...current, ...raw };
  function integer(key: keyof PolicyValues, label: string, min: number, max: number) {
    const value = values[key];
    const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < min || n > max) {
      throw new InvalidSettings(`${label} must be a whole number from ${min} to ${max}.`);
    }
    return n;
  }
  function flag(key: keyof PolicyValues) {
    const value = values[key];
    if (typeof value !== 'boolean') throw new InvalidSettings('Booking options must be true or false.');
    return value;
  }
  const slotIntervalMin = integer('slotIntervalMin', 'Slot interval (minutes)', 15, 60);
  if (![15, 30, 60].includes(slotIntervalMin)) {
    throw new InvalidSettings('Slot interval must be 15, 30, or 60 minutes.');
  }
  const minPartySize = integer('minPartySize', 'Minimum party size', 1, 20);
  return {
    slotIntervalMin,
    diningDurationMin: integer('diningDurationMin', 'Dining duration (minutes)', 30, 360),
    turnoverBufferMin: integer('turnoverBufferMin', 'Turnover buffer (minutes)', 0, 120),
    advanceHorizonDays: integer('advanceHorizonDays', 'Advance horizon (days)', 1, 180),
    minNoticeMin: integer('minNoticeMin', 'Minimum notice (minutes)', 0, 1440),
    minPartySize,
    maxOnlinePartySize: integer('maxOnlinePartySize', 'Maximum online party size', minPartySize, 100),
    cancellationCutoffMin: integer('cancellationCutoffMin', 'Cancellation cutoff (minutes)', 0, 2880),
    allowInstantConfirmation: flag('allowInstantConfirmation'),
    allowCelebrationInstant: flag('allowCelebrationInstant'),
    enforceBufferInClosing: flag('enforceBufferInClosing'),
    pendingConsumesInventory: flag('pendingConsumesInventory'),
  };
}

function policyChanged(next: PolicyValues, current: BookingPolicyRecord) {
  return (Object.keys(next) as Array<keyof PolicyValues>).some(key => next[key] !== current[key]);
}

function parseHours(value: unknown) {
  if (!Array.isArray(value) || !value.length || value.length > 7 || !value.every(isServiceHour)) {
    throw new InvalidSettings('Check weekly hours. Last arrival must be at or after opening and before closing.');
  }
  if (new Set(value.map(h => h.dayOfWeek)).size !== value.length) {
    throw new InvalidSettings('Each weekday can appear only once.');
  }
  return value;
}

async function parseSettings(raw: unknown) {
  if (!isObject(raw)) throw new InvalidSettings('Invalid café settings.');
  const parsed = validateCafeSettingsInput({ ...await getCafeSettings(), ...raw });
  if (!parsed.ok) throw new InvalidSettings(parsed.error);
  return parsed.data;
}

function parseContent(raw: unknown) {
  if (!isSiteContentUpdate(raw)) throw new InvalidSettings('Each homepage field must contain 1–400 characters.');
  return raw;
}

async function save(section: Section, body: Record<string, unknown>, actor: SessionUser) {
  const all = section === 'all';
  const schedule = all || section === 'policies';
  const audit = { actorUserId: actor.id, actorEmail: actor.email };

  // Read PATCH defaults under the same write lock as the updates and their audit records.
  return await runInTransaction(async db => {
    const settings = all || section === 'settings' ? await parseSettings(all ? body.settings : body) : undefined;
    const content = all || section === 'content' ? parseContent(all ? body.content : body) : undefined;
    const hours = all || (schedule && 'serviceHours' in body) ? parseHours(body.serviceHours) : undefined;
    const current = schedule ? await getActiveBookingPolicy(db) : undefined;
    const patch = current && (all || 'policy' in body) ? parsePolicy(body.policy, current) : undefined;
    if (schedule && !hours && !patch) throw new InvalidSettings('Specify a policy or service hours.');

    const updated = settings && await updateCafeSettings(settings, db);
    if (updated) {
      await recordAuditEvent({
        ...audit, action: 'admin.settings.update', entityType: 'cafe_settings', entityId: '1',
        summary: `Updated cafe settings (menuApproved=${updated.menuApproved}, whatsappConfirmed=${updated.whatsappConfirmed}, inventoryEnabled=${updated.inventoryEnabled}, publicLaunch=${updated.publicLaunchApproved})`,
      });
    }

    const policy = current && patch && policyChanged(patch, current)
      ? await createBookingPolicyVersion(patch, actor.id, db)
      : current;
    const serviceHours = hours ? await updateServiceHours(hours, db) : schedule ? await listServiceHours(db) : undefined;
    if (policy) {
      await recordAuditEvent({
        ...audit, action: 'admin.policies.update', entityType: 'booking_policy', entityId: String(policy.version),
        summary: `Updated service hours / policy v${policy.version} (instant=${policy.allowInstantConfirmation}, dur=${policy.diningDurationMin}m, buf=${policy.turnoverBufferMin}m)`,
      });
    }

    const copy = content && await updateSiteContent(content, actor.id, db);
    if (copy) {
      await recordAuditEvent({
        ...audit, action: 'admin.content.update', entityType: 'site_content', entityId: 'homepage',
        summary: 'Updated editable homepage/footer copy',
      });
    }
    return { settings: updated, policy, serviceHours, content: copy };
  });
}

/** The form submits all sections together. Standalone PATCH routes keep their existing payloads. */
export async function handleSettingsSave(req: NextRequest, section: Section) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;
  const auth = await requireApiPermission(req, section === 'content' ? 'content:manage' : 'settings:manage');
  if (!auth.ok) return auth.response;
  if (section === 'all' && !hasPermission(auth.session.user.role, 'content:manage')) {
    return NextResponse.json({ error: 'Content permission required.' }, { status: 403 });
  }
  const body = await readJsonBody(req);
  if (!body.ok) return body.response;

  try {
    return NextResponse.json(await save(section, body.data, auth.session.user));
  } catch (error) {
    if (error instanceof InvalidSettings) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('admin.settings.save_failed', section);
    return NextResponse.json({ error: 'Could not save changes. Please try again.' }, { status: 500 });
  }
}
