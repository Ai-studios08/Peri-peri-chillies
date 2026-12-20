'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { DAY_NAMES_SHORT } from '@/lib/constants';
import type {
  BookingPolicyRecord,
  ServiceHourRecord,
} from '@/lib/booking/inventory';
import type {
  CafeSettingsRecord,
  SiteContentMap,
} from '@/lib/repositories/content';

export function SettingsManager({
  initialSettings,
  initialPolicy,
  initialHours,
  initialContent,
}: {
  initialSettings: CafeSettingsRecord;
  initialPolicy: BookingPolicyRecord;
  initialHours: ServiceHourRecord[];
  initialContent: SiteContentMap;
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [policy, setPolicy] = useState(initialPolicy);
  const [hours, setHours] = useState(initialHours);
  const [content, setContent] = useState(initialContent);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const saveAll = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings, policy, serviceHours: hours, content }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save settings.');
      setSettings(data.settings);
      setPolicy(data.policy);
      setHours(data.serviceHours);
      setContent(data.content);
      setFeedback({
        kind: 'success',
        text: `Saved settings, policy v${data.policy.version}, weekly hours, and site copy.`,
      });
    } catch (error) {
      setFeedback({ kind: 'error', text: error instanceof Error ? error.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={saveAll} aria-busy={saving} onChange={() => setFeedback(null)}>
      <fieldset aria-label="Café settings and booking policies" disabled={saving} className="min-w-0 space-y-6">
        {/* Cafe identity & channels */}
        <section className="space-y-4 rounded-2xl border border-border bg-warm-white p-6">
          <h2 className="font-display text-xl font-bold text-charcoal">Contact, WhatsApp & Publication Flags</h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            <label className="admin-field">
              Display phone
              <input aria-label="Display phone" value={settings.phoneDisplay} onChange={(e) => setSettings((s) => ({ ...s, phoneDisplay: e.target.value }))} placeholder="Display phone" className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
            </label>
            <label className="admin-field">
              Phone with country code
              <input aria-label="Phone with country code" value={settings.phoneE164} onChange={(e) => setSettings((s) => ({ ...s, phoneE164: e.target.value }))} placeholder="+918935093569" className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
            </label>
            <label className="admin-field">
              WhatsApp number
              <input aria-label="WhatsApp number" value={settings.whatsappNumber ?? ''} onChange={(e) => setSettings((s) => ({ ...s, whatsappNumber: e.target.value || null }))} placeholder="WhatsApp 91XXXXXXXXXX" className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
            </label>
            <label className="admin-field xl:col-span-2">
              Hours shown to guests
              <input aria-label="Hours label" value={settings.hoursDisplay} onChange={(e) => setSettings((s) => ({ ...s, hoursDisplay: e.target.value }))} placeholder="Hours label" className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
            </label>
            <label className="admin-field">
              Menu PDF path (optional)
              <input aria-describedby="menu-pdf-help" aria-label="Local menu PDF path" value={settings.menuPdfUrl ?? ''} onChange={(e) => setSettings((s) => ({ ...s, menuPdfUrl: e.target.value || null }))} placeholder="/menu.pdf (optional)" className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
            </label>
          </div>
          <p id="menu-pdf-help" className="text-xs text-muted">The optional menu PDF appears on the public menu as soon as you save. Use the path to an approved file already on this site.</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3 text-sm">
            {([
              ['whatsappConfirmed', 'WhatsApp number confirmed by owner'],
              ['inventoryEnabled', 'Enable live physical table inventory'],
              ['menuApproved', 'Owner approved the menu (publish dishes individually)'],
              ['venuePhotosApproved', 'Venue photos approved'],
              ['officialLogoApproved', 'Official logo approved'],
              ['publicLaunchApproved', 'Public launch approved (enables SEO indexing if domain set)'],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 rounded-xl border border-border bg-cream/40 px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={Boolean(settings[key])}
                  onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.checked }))}
                  className="h-4 w-4 accent-chilli"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </section>

        {/* Booking policy */}
        <section className="space-y-4 rounded-2xl border border-border bg-warm-white p-6">
          <h2 className="font-display text-xl font-bold text-charcoal">Booking Policy (current v{policy.version})</h2>
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-xs font-semibold">Interval (min)
              <select value={policy.slotIntervalMin} onChange={(e) => setPolicy((p) => ({ ...p, slotIntervalMin: Number(e.target.value) }))} className="mt-1 min-h-[40px] w-full rounded-lg border border-border px-2 text-sm">
                <option value={15}>15</option><option value={30}>30</option><option value={60}>60</option>
              </select>
            </label>
            <label className="text-xs font-semibold">Dining duration (min)
              <input type="number" value={policy.diningDurationMin} onChange={(e) => setPolicy((p) => ({ ...p, diningDurationMin: Number(e.target.value) }))} className="mt-1 min-h-[40px] w-full rounded-lg border border-border px-2 text-sm" />
            </label>
            <label className="text-xs font-semibold">Turnover buffer (min)
              <input type="number" value={policy.turnoverBufferMin} onChange={(e) => setPolicy((p) => ({ ...p, turnoverBufferMin: Number(e.target.value) }))} className="mt-1 min-h-[40px] w-full rounded-lg border border-border px-2 text-sm" />
            </label>
            <label className="text-xs font-semibold">Advance horizon (days)
              <input type="number" value={policy.advanceHorizonDays} onChange={(e) => setPolicy((p) => ({ ...p, advanceHorizonDays: Number(e.target.value) }))} className="mt-1 min-h-[40px] w-full rounded-lg border border-border px-2 text-sm" />
            </label>
            <label className="text-xs font-semibold">Min notice (min)
              <input type="number" value={policy.minNoticeMin} onChange={(e) => setPolicy((p) => ({ ...p, minNoticeMin: Number(e.target.value) }))} className="mt-1 min-h-[40px] w-full rounded-lg border border-border px-2 text-sm" />
            </label>
            <label className="text-xs font-semibold">Max online party
              <input type="number" value={policy.maxOnlinePartySize} onChange={(e) => setPolicy((p) => ({ ...p, maxOnlinePartySize: Number(e.target.value) }))} className="mt-1 min-h-[40px] w-full rounded-lg border border-border px-2 text-sm" />
            </label>
            <label className="text-xs font-semibold">Cancel cutoff (min)
              <input type="number" value={policy.cancellationCutoffMin} onChange={(e) => setPolicy((p) => ({ ...p, cancellationCutoffMin: Number(e.target.value) }))} className="mt-1 min-h-[40px] w-full rounded-lg border border-border px-2 text-sm" />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <label className="flex items-center gap-2"><input type="checkbox" checked={policy.allowInstantConfirmation} onChange={(e) => setPolicy((p) => ({ ...p, allowInstantConfirmation: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Allow instant online table confirmation</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={policy.allowCelebrationInstant} onChange={(e) => setPolicy((p) => ({ ...p, allowCelebrationInstant: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Allow instant celebration confirmation</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={policy.enforceBufferInClosing} onChange={(e) => setPolicy((p) => ({ ...p, enforceBufferInClosing: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Include turnover buffer in closing boundary</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={policy.pendingConsumesInventory} onChange={(e) => setPolicy((p) => ({ ...p, pendingConsumesInventory: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Pending requests consume inventory</label>
          </div>
        </section>

        {/* Weekly Service Hours */}
        <section className="space-y-3 rounded-2xl border border-border bg-warm-white p-6">
          <h2 className="font-display text-xl font-bold text-charcoal">Weekly Service Hours (IST)</h2>
          <p className="text-xs text-muted">Select each service day and set the times for that day.</p>
          <div className="space-y-2">
            {hours.map((h) => (
              <div key={h.dayOfWeek} className="grid grid-cols-1 items-end gap-3 border-b border-border/60 pb-3 text-sm last:border-0 last:pb-0 md:grid-cols-[7rem_repeat(3,minmax(0,1fr))]">
                <label className="flex min-h-10 items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={h.isOpen}
                    onChange={(e) =>
                      setHours((prev) => prev.map((x) => (x.dayOfWeek === h.dayOfWeek ? { ...x, isOpen: e.target.checked } : x)))
                    }
                    className="h-4 w-4 accent-chilli"
                  />
                  {DAY_NAMES_SHORT[h.dayOfWeek]}
                  <span className="text-xs font-normal text-muted">{h.isOpen ? 'Open' : 'Closed'}</span>
                </label>
                {([
                  ['opensLocal', 'Opening'],
                  ['closesLocal', 'Closing'],
                  ['lastArrivalLocal', 'Last arrival'],
                ] as const).map(([key, label]) => (
                  <label key={key} className="grid grid-cols-[5rem_1fr] items-center gap-1 text-xs font-semibold md:grid-cols-1">
                    {label}
                    <input
                      type="time"
                      aria-label={`${DAY_NAMES_SHORT[h.dayOfWeek]} ${label}`}
                      value={h[key]}
                      onChange={(e) => setHours((prev) => prev.map((x) =>
                        x.dayOfWeek === h.dayOfWeek ? { ...x, [key]: e.target.value } : x,
                      ))}
                      className="min-h-10 w-full rounded-lg border border-border px-2 text-sm font-normal"
                    />
                  </label>
                ))}
              </div>
            ))}
          </div>
        </section>

        {/* Editable Homepage Copy */}
        <section className="space-y-3 rounded-2xl border border-border bg-warm-white p-6">
          <h2 className="font-display text-xl font-bold text-charcoal">Editable Homepage Copy</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="admin-field">
              Homepage intro
              <input aria-label="Hero eyebrow" maxLength={400} value={content.hero_eyebrow} onChange={(e) => setContent((c) => ({ ...c, hero_eyebrow: e.target.value }))} placeholder="Hero eyebrow" className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
            </label>
            <label className="admin-field">
              Main headline
              <input aria-label="Hero headline" maxLength={400} value={content.hero_headline} onChange={(e) => setContent((c) => ({ ...c, hero_headline: e.target.value }))} placeholder="Hero headline" className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
            </label>
            <label className="admin-field sm:col-span-2">
              Homepage description
              <textarea rows={2} aria-label="Hero body" maxLength={400} value={content.hero_body} onChange={(e) => setContent((c) => ({ ...c, hero_body: e.target.value }))} className="rounded-lg border border-border px-3 py-2 text-sm" />
            </label>
            <label className="admin-field sm:col-span-2">
              Our Vibe heading
              <input aria-label="Vibe heading" maxLength={400} value={content.vibe_heading} onChange={(e) => setContent((c) => ({ ...c, vibe_heading: e.target.value }))} placeholder="Vibe heading" className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
            </label>
            <label className="admin-field sm:col-span-2">
              Our Vibe description
              <textarea rows={2} aria-label="Vibe body" maxLength={400} value={content.vibe_body} onChange={(e) => setContent((c) => ({ ...c, vibe_body: e.target.value }))} className="rounded-lg border border-border px-3 py-2 text-sm" />
            </label>
          </div>
        </section>

        {feedback?.kind === 'error' && <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-3 text-sm text-chilli">{feedback.text}</p>}
        {feedback?.kind === 'success' && (
          <p role="status" className="flex items-center gap-2 rounded-xl border border-herb/30 bg-herb/10 px-4 py-3 text-sm text-herb">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {feedback.text}
          </p>
        )}

        <button type="submit" disabled={saving} className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-chilli px-6 py-2.5 text-sm font-bold text-warm-white disabled:opacity-60">
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Save All Settings & Policies
        </button>
      </fieldset>
    </form>
  );
}
