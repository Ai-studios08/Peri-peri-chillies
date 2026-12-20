'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminModal } from '@/components/admin/AdminModal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import type { AdminFaqItem } from '@/lib/repositories/content';

interface FaqDraft {
  question: string;
  answer: string;
  sortOrder: string;
  isPublished: boolean;
}

const EMPTY_FAQ: FaqDraft = {
  question: '',
  answer: '',
  sortOrder: '100',
  isPublished: true,
};

export function FaqsManager({ initialItems }: { initialItems: AdminFaqItem[] }) {
  const [items, setItems] = useState<AdminFaqItem[]>(initialItems);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FaqDraft>(EMPTY_FAQ);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminFaqItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FAQ);
    setModalError(null);
    setFeedback(null);
    setModalOpen(true);
  };

  const openEdit = (item: AdminFaqItem) => {
    setEditingId(item.id);
    setForm({
      question: item.question,
      answer: item.answer,
      sortOrder: String(item.sortOrder),
      isPublished: item.isPublished,
    });
    setModalError(null);
    setFeedback(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    setFeedback(null);
    try {
      const url = editingId ? `/api/admin/faqs/${editingId}` : '/api/admin/faqs';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          sortOrder: Number(form.sortOrder || '100'),
        }),
      });
      const payload = (await res.json()) as { error?: string; item?: AdminFaqItem };
      if (!res.ok || !payload.item) {
        setModalError(payload.error || 'Could not save FAQ.');
        return;
      }
      if (editingId) {
        setItems((prev) => prev.map((f) => (f.id === payload.item!.id ? payload.item! : f)));
        setFeedback({ kind: 'ok', text: 'FAQ updated.' });
      } else {
        setItems((prev) => [...prev, payload.item!]);
        setFeedback({ kind: 'ok', text: 'FAQ created.' });
      }
      setModalOpen(false);
    } catch {
      setModalError('Network error while saving FAQ.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/faqs/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedback({ kind: 'err', text: payload.error || 'Could not delete FAQ.' });
        return;
      }
      setItems((prev) => prev.filter((f) => f.id !== deleteTarget.id));
      setFeedback({ kind: 'ok', text: 'FAQ deleted.' });
      setDeleteTarget(null);
    } catch {
      setFeedback({ kind: 'err', text: 'Network error while deleting FAQ.' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chilli px-4 py-2 text-sm font-bold text-warm-white hover:bg-chilli-dark"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add FAQ</span>
        </button>
      </div>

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

      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
        {items.map((faq) => (
          <article
            key={faq.id}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-warm-white p-5 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    faq.isPublished
                      ? 'bg-herb/15 text-herb'
                      : 'bg-charcoal/10 text-muted'
                  }`}
                >
                  {faq.isPublished ? 'Published' : 'Hidden'}
                </span>
                <span className="text-xs text-muted">Order: {faq.sortOrder}</span>
              </div>
              <h2 className="font-display mt-2 text-base font-bold text-charcoal">
                {faq.question}
              </h2>
              <p className="mt-1 max-w-[80ch] text-sm text-muted">{faq.answer}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => openEdit(faq)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border bg-cream px-3 text-xs font-semibold text-charcoal hover:border-chilli hover:text-chilli"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(faq)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-chilli/30 px-3 text-xs font-semibold text-chilli hover:bg-chilli/5"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </article>
        ))}
      </div>

      <AdminModal
        open={modalOpen}
        title={editingId ? 'Edit FAQ' : 'Add FAQ'}
        maxWidthClass="max-w-[520px]"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
              {modalError && (
                <p
                  role="alert"
                  className="rounded-xl border border-chilli/30 bg-chilli/5 px-3.5 py-2.5 text-sm font-medium text-chilli"
                >
                  {modalError}
                </p>
              )}
              <div>
                <label htmlFor="f-q" className="mb-1 block text-xs font-semibold text-charcoal">
                  Question *
                </label>
                <input
                  id="f-q"
                  type="text"
                  required
                  minLength={5}
                  maxLength={200}
                  value={form.question}
                  onChange={(e) => setForm((f) => ({ ...f, question: e.target.value }))}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
                />
              </div>
              <div>
                <label htmlFor="f-a" className="mb-1 block text-xs font-semibold text-charcoal">
                  Answer *
                </label>
                <textarea
                  id="f-a"
                  rows={4}
                  required
                  minLength={5}
                  maxLength={800}
                  value={form.answer}
                  onChange={(e) => setForm((f) => ({ ...f, answer: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-cream/35 px-3 py-2 text-sm text-charcoal"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <label htmlFor="f-sort" className="mb-1 block text-xs font-semibold text-charcoal">
                    Sort Order
                  </label>
                  <input
                    id="f-sort"
                    type="number"
                    min={0}
                    max={9999}
                    value={form.sortOrder}
                    onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
                    className="min-h-[40px] w-28 rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
                  />
                </div>
                <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-charcoal">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setForm((f) => ({ ...f, isPublished: e.target.checked }))}
                    className="h-4 w-4 accent-chilli"
                  />
                  <span>Published on /contact</span>
                </label>
              </div>
              <div className="flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chilli px-5 py-2 text-sm font-bold text-warm-white hover:bg-chilli-dark disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>Save FAQ</span>
                </button>
              </div>
            </form>
      </AdminModal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete FAQ?"
        description={
          deleteTarget ? `Remove "${deleteTarget.question}" from /contact?` : ''
        }
        confirmLabel="Delete FAQ"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
