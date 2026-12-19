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
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const saveAll = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const [sRes, pRes, cRes] = await Promise.all([
        fetch('/api/admin/settings', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(settings),
        }),
        fetch('/api/admin/policies', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ serviceHours: hours, policy }),
        }),
        fetch('/api/admin/content', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(content),
        }),
      ]);
      const sData = await sRes.json();
      const pData = await pRes.json();
      const cData = await cRes.json();
      if (!sRes.ok) throw new Error(sData.error || 'Could not save cafe settings.');
      if (!pRes.ok) throw new Error(pData.error || 'Could not save schedule/policy.');
      if (!cRes.ok) throw new Error(cData.error || 'Could not save homepage copy.');
      setSettings(sData.settings);
      setPolicy(pData.policy);
      setHours(pData.serviceHours);
      setContent(cData.content);
      setMsg(`Saved settings, policy v${pData.policy.version}, weekly hours, and site copy.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={saveAll} className="space-y-6">
      {err && <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-3 text-sm text-chilli">{err}</p>}
      {msg && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-herb/30 bg-herb/10 px-4 py-3 text-sm text-herb">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {msg}
        </p>
      )}

      {/* Cafe identity & channels */}
      <section className="space-y-4 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-xl font-bold text-charcoal">Contact, WhatsApp & Publication Flags</h2>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <input value={settings.phoneDisplay} onChange={(e) => setSettings((s) => ({ ...s, phoneDisplay: e.target.value }))} placeholder="Display phone" className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
          <input value={settings.phoneE164} onChange={(e) => setSettings((s) => ({ ...s, phoneE164: e.target.value }))} placeholder="+918935093569" className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
          <input value={settings.whatsappNumber ?? ''} onChange={(e) => setSettings((s) => ({ ...s, whatsappNumber: e.target.value || null }))} placeholder="WhatsApp 91XXXXXXXXXX" className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
          <input value={settings.hoursDisplay} onChange={(e) => setSettings((s) => ({ ...s, hoursDisplay: e.target.value }))} placeholder="Hours label" className="min-h-[42px] rounded-xl border border-border px-3 text-sm sm:col-span-2" />
          <input value={settings.menuPdfUrl ?? ''} onChange={(e) => setSettings((s) => ({ ...s, menuPdfUrl: e.target.value || null }))} placeholder="/menu.pdf (optional)" className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          {([
            ['whatsappConfirmed', 'WhatsApp number confirmed by owner'],
            ['inventoryEnabled', 'Enable live physical table inventory'],
            ['menuApproved', 'Menu approved by owner'],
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

      {/* Booking Policy (creates new version row on save) */}
      <section className="space-y-4 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-xl font-bold text-charcoal">Booking Policy (current v{policy.version})</h2>
        <div className="grid gap-3 sm:grid-cols-4">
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
        <div className="grid gap-2 sm:grid-cols-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={policy.allowInstantConfirmation} onChange={(e) => setPolicy((p) => ({ ...p, allowInstantConfirmation: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Allow instant online table confirmation</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={policy.allowCelebrationInstant} onChange={(e) => setPolicy((p) => ({ ...p, allowCelebrationInstant: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Allow instant celebration confirmation</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={policy.enforceBufferInClosing} onChange={(e) => setPolicy((p) => ({ ...p, enforceBufferInClosing: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Include turnover buffer in closing boundary</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={policy.pendingConsumesInventory} onChange={(e) => setPolicy((p) => ({ ...p, pendingConsumesInventory: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Pending requests consume inventory</label>
        </div>
      </section>

      {/* Weekly Service Hours */}
      <section className="space-y-3 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-xl font-bold text-charcoal">Weekly Service Hours (IST)</h2>
        <div className="space-y-2">
          {hours.map((h) => (
            <div key={h.dayOfWeek} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-5 text-sm">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={h.isOpen}
                  onChange={(e) =>
                    setHours((prev) => prev.map((x) => (x.dayOfWeek === h.dayOfWeek ? { ...x, isOpen: e.target.checked } : x)))
                  }
                  className="h-4 w-4 accent-chilli"
                />
                {DAY_NAMES_SHORT[h.dayOfWeek]}
              </label>
              <input type="time" value={h.opensLocal} onChange={(e) => setHours((prev) => prev.map((x) => (x.dayOfWeek === h.dayOfWeek ? { ...x, opensLocal: e.target.value } : x)))} className="min-h-[38px] rounded-lg border border-border px-2 text-xs" />
              <input type="time" value={h.closesLocal} onChange={(e) => setHours((prev) => prev.map((x) => (x.dayOfWeek === h.dayOfWeek ? { ...x, closesLocal: e.target.value } : x)))} className="min-h-[38px] rounded-lg border border-border px-2 text-xs" />
              <input type="time" value={h.lastArrivalLocal} onChange={(e) => setHours((prev) => prev.map((x) => (x.dayOfWeek === h.dayOfWeek ? { ...x, lastArrivalLocal: e.target.value } : x)))} className="min-h-[38px] rounded-lg border border-border px-2 text-xs" />
              <span className="text-xs text-muted">{h.isOpen ? 'Open' : 'Closed'}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Editable Homepage Copy */}
      <section className="space-y-3 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-xl font-bold text-charcoal">Editable Homepage Copy</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input value={content.hero_eyebrow} onChange={(e) => setContent((c) => ({ ...c, hero_eyebrow: e.target.value }))} placeholder="Hero eyebrow" className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
          <input value={content.hero_headline} onChange={(e) => setContent((c) => ({ ...c, hero_headline: e.target.value }))} placeholder="Hero headline" className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
          <textarea rows={2} value={content.hero_body} onChange={(e) => setContent((c) => ({ ...c, hero_body: e.target.value }))} className="rounded-lg border border-border px-3 py-2 text-sm sm:col-span-2" />
          <input value={content.vibe_heading} onChange={(e) => setContent((c) => ({ ...c, vibe_heading: e.target.value }))} placeholder="Vibe heading" className="min-h-[40px] rounded-lg border border-border px-3 text-sm sm:col-span-2" />
          <textarea rows={2} value={content.vibe_body} onChange={(e) => setContent((c) => ({ ...c, vibe_body: e.target.value }))} className="rounded-lg border border-border px-3 py-2 text-sm sm:col-span-2" />
        </div>
      </section>

      <button type="submit" disabled={saving} className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-chilli px-6 py-2.5 text-sm font-bold text-warm-white disabled:opacity-60">
        {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Save All Settings & Policies
      </button>
    </form>
  );
}
