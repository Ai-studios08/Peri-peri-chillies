'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, Save } from 'lucide-react';
import type { CafeSettingsRecord } from '@/lib/repositories/content';

export function SettingsManager({
  initialSettings,
}: {
  initialSettings: CafeSettingsRecord;
}) {
  const [form, setForm] = useState(initialSettings);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hoursOpens: form.hoursOpens,
          hoursCloses: form.hoursCloses,
          hoursDisplay: form.hoursDisplay,
          lastArrival: form.lastArrival,
          intervalMinutes: Number(form.intervalMinutes),
          phoneDisplay: form.phoneDisplay,
          phoneE164: form.phoneE164,
          whatsappNumber: form.whatsappNumber,
          whatsappConfirmed: form.whatsappConfirmed,
          allowDemoWhatsappPreview: form.allowDemoWhatsappPreview,
          tagline: form.tagline,
          secondaryTagline: form.secondaryTagline,
          menuApproved: form.menuApproved,
          venuePhotosApproved: form.venuePhotosApproved,
          officialLogoApproved: form.officialLogoApproved,
          demoMode: form.demoMode,
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        settings?: CafeSettingsRecord;
      };
      if (!res.ok || !payload.settings) {
        setFeedback({ kind: 'err', text: payload.error || 'Could not save settings.' });
        return;
      }
      setForm(payload.settings);
      setFeedback({
        kind: 'ok',
        text: 'Cafe settings saved. Changes are live across customer pages.',
      });
    } catch {
      setFeedback({ kind: 'err', text: 'Network error while saving settings.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="space-y-4 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-lg font-bold text-charcoal">
          Hours & Reservation Slots
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="s-opens" className="mb-1 block text-xs font-semibold text-charcoal">
              Opens (HH:mm)
            </label>
            <input
              id="s-opens"
              type="text"
              pattern="(?:[01]\d|2[0-3]):[0-5]\d"
              required
              value={form.hoursOpens}
              onChange={(e) => setForm((s) => ({ ...s, hoursOpens: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 font-mono text-sm text-charcoal"
            />
          </div>
          <div>
            <label htmlFor="s-closes" className="mb-1 block text-xs font-semibold text-charcoal">
              Closes (HH:mm)
            </label>
            <input
              id="s-closes"
              type="text"
              pattern="(?:[01]\d|2[0-3]):[0-5]\d"
              required
              value={form.hoursCloses}
              onChange={(e) => setForm((s) => ({ ...s, hoursCloses: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 font-mono text-sm text-charcoal"
            />
          </div>
          <div>
            <label htmlFor="s-last" className="mb-1 block text-xs font-semibold text-charcoal">
              Last Arrival Slot
            </label>
            <input
              id="s-last"
              type="text"
              pattern="(?:[01]\d|2[0-3]):[0-5]\d"
              required
              value={form.lastArrival}
              onChange={(e) => setForm((s) => ({ ...s, lastArrival: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 font-mono text-sm text-charcoal"
            />
          </div>
          <div>
            <label htmlFor="s-int" className="mb-1 block text-xs font-semibold text-charcoal">
              Slot Interval
            </label>
            <select
              id="s-int"
              value={form.intervalMinutes}
              onChange={(e) => setForm((s) => ({ ...s, intervalMinutes: Number(e.target.value) }))}
              className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
            >
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="s-hours-disp" className="mb-1 block text-xs font-semibold text-charcoal">
            Hours Display Text
          </label>
          <input
            id="s-hours-disp"
            type="text"
            required
            value={form.hoursDisplay}
            onChange={(e) => setForm((s) => ({ ...s, hoursDisplay: e.target.value }))}
            className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
          />
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-lg font-bold text-charcoal">
          Contact & Brand Copy
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="s-phone-disp" className="mb-1 block text-xs font-semibold text-charcoal">
              Display Phone
            </label>
            <input
              id="s-phone-disp"
              type="text"
              required
              value={form.phoneDisplay}
              onChange={(e) => setForm((s) => ({ ...s, phoneDisplay: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
            />
          </div>
          <div>
            <label htmlFor="s-phone-e164" className="mb-1 block text-xs font-semibold text-charcoal">
              Phone (E.164)
            </label>
            <input
              id="s-phone-e164"
              type="text"
              required
              value={form.phoneE164}
              onChange={(e) => setForm((s) => ({ ...s, phoneE164: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 font-mono text-sm text-charcoal"
            />
          </div>
          <div>
            <label htmlFor="s-wa" className="mb-1 block text-xs font-semibold text-charcoal">
              WhatsApp Number (91...)
            </label>
            <input
              id="s-wa"
              type="text"
              required
              value={form.whatsappNumber}
              onChange={(e) => setForm((s) => ({ ...s, whatsappNumber: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 font-mono text-sm text-charcoal"
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="s-tag1" className="mb-1 block text-xs font-semibold text-charcoal">
              Primary Tagline
            </label>
            <input
              id="s-tag1"
              type="text"
              required
              value={form.tagline}
              onChange={(e) => setForm((s) => ({ ...s, tagline: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
            />
          </div>
          <div>
            <label htmlFor="s-tag2" className="mb-1 block text-xs font-semibold text-charcoal">
              Secondary Tagline
            </label>
            <input
              id="s-tag2"
              type="text"
              required
              value={form.secondaryTagline}
              onChange={(e) => setForm((s) => ({ ...s, secondaryTagline: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
            />
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-lg font-bold text-charcoal">
          Owner Approval & Demo Flags
        </h2>
        <p className="text-xs text-muted">
          Secrets, credentials, and canonical production domain remain controlled solely by server configuration/env.
        </p>
        <div className="grid gap-3 pt-1 sm:grid-cols-2">
          {[
            { key: 'demoMode', label: 'Demo mode active (shows demo notes & draft menu items)' },
            { key: 'menuApproved', label: 'Official menu approved (shows only approved menu items)' },
            { key: 'venuePhotosApproved', label: 'Official venue photos approved' },
            { key: 'officialLogoApproved', label: 'Official logo approved' },
            { key: 'whatsappConfirmed', label: 'WhatsApp number confirmed by owner' },
            { key: 'allowDemoWhatsappPreview', label: 'Allow WhatsApp preview links in demo mode' },
          ].map((flag) => (
            <label
              key={flag.key}
              className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-cream/35 p-3 text-sm font-medium text-charcoal"
            >
              <input
                type="checkbox"
                checked={Boolean(form[flag.key as keyof CafeSettingsRecord])}
                onChange={(e) =>
                  setForm((s) => ({
                    ...s,
                    [flag.key]: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 accent-chilli"
              />
              <span>{flag.label}</span>
            </label>
          ))}
        </div>
      </section>

      {feedback && (
        <p
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.kind === 'err'
              ? 'border-chilli/30 bg-chilli/5 text-chilli'
              : 'border-herb/30 bg-herb/10 text-herb'
          }`}
        >
          {feedback.kind === 'ok' && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          <span>{feedback.text}</span>
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-chilli px-6 py-3 text-sm font-bold text-warm-white shadow-sm hover:bg-chilli-dark disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Save Settings</span>
        </button>
      </div>
    </form>
  );
}
