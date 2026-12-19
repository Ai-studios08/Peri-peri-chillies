'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { CheckCircle2, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminModal } from '@/components/admin/AdminModal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { GalleryCategory } from '@/data/gallery';
import { ALLOWED_LOCAL_IMAGES } from '@/lib/constants';
import type { AdminGalleryPhoto } from '@/lib/repositories/content';

const GALLERY_CATS: Exclude<GalleryCategory, 'All'>[] = [
  'Food',
  'Coffee & Drinks',
  'Social Moments',
];

interface GalleryDraft {
  src: string;
  alt: string;
  caption: string;
  category: Exclude<GalleryCategory, 'All'>;
  aspectClass: 'aspect-[4/3]' | 'aspect-[3/2]' | 'aspect-[16/10]';
  sourceStatus: 'illustrative-demo' | 'owner-approved';
  featuredOnHome: boolean;
  sortOrder: string;
}

const EMPTY_GALLERY: GalleryDraft = {
  src: ALLOWED_LOCAL_IMAGES[0],
  alt: '',
  caption: '',
  category: 'Food',
  aspectClass: 'aspect-[4/3]',
  sourceStatus: 'illustrative-demo',
  featuredOnHome: false,
  sortOrder: '100',
};

export function GalleryManager({
  initialItems,
}: {
  initialItems: AdminGalleryPhoto[];
}) {
  const [items, setItems] = useState<AdminGalleryPhoto[]>(initialItems);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<GalleryDraft>(EMPTY_GALLERY);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminGalleryPhoto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_GALLERY);
    setModalError(null);
    setFeedback(null);
    setModalOpen(true);
  };

  const openEdit = (photo: AdminGalleryPhoto) => {
    setEditingId(photo.id);
    setForm({
      src: photo.src,
      alt: photo.alt,
      caption: photo.caption,
      category: photo.category,
      aspectClass:
        photo.aspectClass === 'aspect-[16/10]' || photo.aspectClass === 'aspect-[3/2]'
          ? photo.aspectClass
          : 'aspect-[4/3]',
      sourceStatus: photo.sourceStatus,
      featuredOnHome: photo.featuredOnHome,
      sortOrder: String(photo.sortOrder),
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
      const url = editingId ? `/api/admin/gallery/${editingId}` : '/api/admin/gallery';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          width: form.aspectClass === 'aspect-[16/10]' ? 1376 : 1200,
          height: form.aspectClass === 'aspect-[16/10]' ? 768 : 900,
          sortOrder: Number(form.sortOrder || '100'),
        }),
      });
      const payload = (await res.json()) as { error?: string; item?: AdminGalleryPhoto };
      if (!res.ok || !payload.item) {
        setModalError(payload.error || 'Could not save photo.');
        return;
      }
      if (editingId) {
        setItems((prev) => prev.map((p) => (p.id === payload.item!.id ? payload.item! : p)));
        setFeedback({ kind: 'ok', text: 'Gallery photo updated.' });
      } else {
        setItems((prev) => [...prev, payload.item!]);
        setFeedback({ kind: 'ok', text: 'Gallery photo added.' });
      }
      setModalOpen(false);
    } catch {
      setModalError('Network error while saving photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/gallery/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedback({ kind: 'err', text: payload.error || 'Could not delete gallery photo.' });
        return;
      }
      setItems((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setFeedback({ kind: 'ok', text: 'Gallery photo deleted.' });
      setDeleteTarget(null);
    } catch {
      setFeedback({ kind: 'err', text: 'Network error while deleting photo.' });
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
          <span>Add Photo</span>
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

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((photo) => (
          <article
            key={photo.id}
            className="flex flex-col overflow-hidden rounded-2xl border border-border bg-warm-white shadow-2xs"
          >
            <div className="relative aspect-[4/3] bg-cream-deep">
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="object-cover"
              />
              <span
                className={`absolute top-2.5 left-2.5 rounded-md px-2 py-0.5 text-[11px] font-bold text-warm-white ${
                  photo.sourceStatus === 'owner-approved'
                    ? 'bg-herb/90'
                    : 'bg-charcoal/85'
                }`}
              >
                {photo.sourceStatus === 'owner-approved'
                  ? 'Owner Approved'
                  : 'Illustrative Demo'}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-4">
              <p className="text-xs font-semibold uppercase text-coffee">
                {photo.category} {photo.featuredOnHome ? '· Featured' : ''}
              </p>
              <p className="mt-1 flex-1 text-sm font-medium text-charcoal">
                {photo.caption}
              </p>
              <div className="mt-4 flex gap-2 border-t border-border/70 pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(photo)}
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg border border-border bg-cream px-3 text-xs font-semibold text-charcoal hover:border-chilli hover:text-chilli"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(photo)}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-chilli/30 px-3 text-xs font-semibold text-chilli hover:bg-chilli/5"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <AdminModal
        open={modalOpen}
        title={editingId ? 'Edit Gallery Photo' : 'Add Gallery Photo'}
        maxWidthClass="max-w-[540px]"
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
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="g-src" className="mb-1 block text-xs font-semibold text-charcoal">
                    Image Asset *
                  </label>
                  <select
                    id="g-src"
                    value={form.src}
                    onChange={(e) => setForm((f) => ({ ...f, src: e.target.value }))}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
                  >
                    {ALLOWED_LOCAL_IMAGES.map((src) => (
                      <option key={src} value={src}>
                        {src.replace('/images/', '')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="g-cat" className="mb-1 block text-xs font-semibold text-charcoal">
                    Category *
                  </label>
                  <select
                    id="g-cat"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as Exclude<GalleryCategory, 'All'> }))}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
                  >
                    {GALLERY_CATS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="g-caption" className="mb-1 block text-xs font-semibold text-charcoal">
                  Caption *
                </label>
                <input
                  id="g-caption"
                  type="text"
                  required
                  minLength={3}
                  maxLength={160}
                  value={form.caption}
                  onChange={(e) => setForm((f) => ({ ...f, caption: e.target.value }))}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
                />
              </div>

              <div>
                <label htmlFor="g-alt" className="mb-1 block text-xs font-semibold text-charcoal">
                  Alt Text *
                </label>
                <input
                  id="g-alt"
                  type="text"
                  required
                  minLength={5}
                  maxLength={200}
                  value={form.alt}
                  onChange={(e) => setForm((f) => ({ ...f, alt: e.target.value }))}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
                />
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="g-status" className="mb-1 block text-xs font-semibold text-charcoal">
                    Approval Status
                  </label>
                  <select
                    id="g-status"
                    value={form.sourceStatus}
                    onChange={(e) => setForm((f) => ({ ...f, sourceStatus: e.target.value as 'illustrative-demo' | 'owner-approved' }))}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
                  >
                    <option value="illustrative-demo">Illustrative Demo</option>
                    <option value="owner-approved">Owner Approved</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="g-sort" className="mb-1 block text-xs font-semibold text-charcoal">
                    Sort Order
                  </label>
                  <input
                    id="g-sort"
                    type="number"
                    min={0}
                    max={9999}
                    value={form.sortOrder}
                    onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
                  />
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-charcoal">
                <input
                  type="checkbox"
                  checked={form.featuredOnHome}
                  onChange={(e) => setForm((f) => ({ ...f, featuredOnHome: e.target.checked }))}
                  className="h-4 w-4 accent-chilli"
                />
                <span>Feature in homepage gallery preview</span>
              </label>

              <div className="flex justify-end gap-2.5 border-t border-border pt-4">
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
                  <span>Save Photo</span>
                </button>
              </div>
            </form>
      </AdminModal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete gallery photo?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.caption}" from the public gallery?`
            : ''
        }
        confirmLabel="Delete photo"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
