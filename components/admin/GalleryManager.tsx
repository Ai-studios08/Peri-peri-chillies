'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { CheckCircle2, Loader2, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { AdminModal } from '@/components/admin/AdminModal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import type { GalleryCategory } from '@/data/gallery';
import type { GallerySourceStatus } from '@/lib/constants';
import type { MediaAssetRecord } from '@/lib/media/storage';
import type { AdminGalleryPhoto } from '@/lib/repositories/content';

const GALLERY_CATS: Exclude<GalleryCategory, 'All'>[] = [
  'Food',
  'Coffee & Drinks',
  'Social Moments',
];

export function GalleryManager({
  initialItems,
  initialAssets,
}: {
  initialItems: AdminGalleryPhoto[];
  initialAssets: MediaAssetRecord[];
}) {
  const [items, setItems] = useState(initialItems);
  const [assets, setAssets] = useState(initialAssets);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const blankPhoto = {
    assetId: '',
    src: '',
    alt: '',
    caption: '',
    category: 'Food' as Exclude<GalleryCategory, 'All'>,
    aspectClass: 'aspect-[4/3]' as 'aspect-[4/3]' | 'aspect-[3/2]' | 'aspect-[16/10]',
    sourceStatus: 'draft' as GallerySourceStatus,
    featuredOnHome: false,
    sortOrder: '100',
  };
  const [form, setForm] = useState(blankPhoto);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadAlt, setUploadAlt] = useState('');
  const [uploadCredit, setUploadCredit] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminGalleryPhoto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const handleUploadAsset = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!uploadFile) return;
    setSaving(true);
    setFeedback(null);
    try {
      const uploadForm = e.currentTarget;
      const fd = new FormData(uploadForm);
      fd.set('file', uploadFile);
      fd.set('altText', uploadAlt);
      fd.set('sourceCredit', uploadCredit);
      const res = await fetch('/api/admin/media', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data.item) {
        setFeedback({ kind: 'err', text: data.error || 'Upload failed.' });
        return;
      }
      setAssets((prev) => [data.item, ...prev]);
      uploadForm.reset();
      setUploadFile(null);
      setUploadAlt('');
      setUploadCredit('');
      setFeedback({ kind: 'ok', text: `Uploaded draft asset "${data.item.originalFilename}". Approve below when ready.` });
    } catch {
      setFeedback({ kind: 'err', text: 'Could not confirm this upload. Refresh the library before retrying.' });
    } finally {
      setSaving(false);
    }
  };

  const setAssetStatus = async (id: string, approvalStatus: 'approved' | 'draft') => {
    const res = await fetch(`/api/admin/media/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalStatus }),
    });
    const data = await res.json();
    if (res.ok && data.item) {
      setAssets((prev) => prev.map((a) => (a.id === id ? data.item : a)));
      setFeedback({ kind: 'ok', text: `Asset status set to ${approvalStatus}.` });
    } else {
      setFeedback({ kind: 'err', text: data.error || 'Could not update asset.' });
    }
  };

  const handleSaveGallery = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const url = editingId ? `/api/admin/gallery/${editingId}` : '/api/admin/gallery';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          assetId: form.assetId || null,
          sortOrder: Number(form.sortOrder || '100'),
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.item) {
        setModalError(payload.error || 'Could not save gallery item.');
        return;
      }
      if (editingId) {
        setItems((prev) => prev.map((p) => (p.id === payload.item.id ? payload.item : p)));
      } else {
        setItems((prev) => [...prev, payload.item]);
      }
      setModalOpen(false);
      setFeedback({ kind: 'ok', text: 'Gallery entry saved.' });
    } catch {
      setModalError('Could not confirm the change. Check the gallery before retrying.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {feedback && (
        <p role={feedback.kind === 'err' ? 'alert' : 'status'} className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${feedback.kind === 'err' ? 'border-chilli/30 bg-chilli/5 text-chilli' : 'border-herb/30 bg-herb/10 text-herb'}`}>
          {feedback.kind === 'ok' && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          <span>{feedback.text}</span>
        </p>
      )}

      {/* Controlled Media Library Upload */}
      <section className="space-y-4 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-xl font-bold text-charcoal">Upload to controlled media library</h2>
        <p className="text-xs text-muted">
          Originals stay private. AVIF and WebP copies have metadata removed. Review rights and the preview before approval. Maximum 5 MiB and 25 MP.
        </p>
        <form onSubmit={handleUploadAsset} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="admin-field">
            Image source
            <select name="sourceKind" aria-label="Image source" className="min-h-11 rounded-lg border border-border px-3">
              <option value="unverified">Source unverified</option>
              <option value="photo">Original photograph</option>
              <option value="illustration">Illustration or generated</option>
            </select>
          </label>
          <label className="admin-field">
            Provider and model (if generated)
            <input name="providerModel" placeholder="Optional" className="min-h-11 rounded-lg border border-border px-3" />
          </label>
          <label className="admin-field sm:col-span-2">
            Permission and usage terms
            <input name="rightsNote" className="min-h-11 rounded-lg border border-border px-3" />
          </label>
          <label className="admin-field sm:col-span-2">
            Image file
            <input type="file" aria-label="Choose image to upload" accept="image/jpeg,image/png,image/webp,image/avif" required onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)} className="min-h-11 rounded-lg border border-border p-2 text-xs" />
          </label>
          <label className="admin-field">
            Alt text
            <input required placeholder="Alt text (5+ chars)" value={uploadAlt} onChange={(e) => setUploadAlt(e.target.value)} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
          </label>
          <label className="admin-field">
            Photographer or source
            <input required value={uploadCredit} onChange={(e) => setUploadCredit(e.target.value)} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
          </label>
          <button type="submit" disabled={saving} className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-charcoal px-4 text-xs font-bold text-warm-white sm:w-fit">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Upload draft
          </button>
        </form>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-4">
          {assets.map((asset) => (
            <div key={asset.id} className="rounded-xl border border-border bg-cream/40 p-3 text-xs">
              <Image unoptimized src={'/api/media/' + asset.id + (asset.width >= 240 ? '?w=240' : '')} width={asset.width} height={asset.height} alt={asset.altText} className="mb-2 h-28 w-full rounded-lg object-contain" />
              <p>{asset.sourceKind} · {asset.providerModel || asset.sourceCredit} · {asset.rightsNote || 'Check rights'}</p>
              {asset.approvalStatus === 'approved' && (
                <select aria-label={'Place ' + asset.originalFilename} defaultValue="" className="my-2 min-h-11 max-w-full rounded-lg border border-border"
                  onChange={async event => {
                    const surface = event.target.value;
                    event.target.value = '';
                    if (!surface) return;
                    const res = await fetch('/api/admin/media/' + asset.id, {
                      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ surface }),
                    });
                    if (!res.ok) return setFeedback({ kind: 'err', text: 'Placement failed. Please refresh.' });
                    const latest = await fetch('/api/admin/media', { cache: 'no-store' });
                    if (latest.ok) setAssets((await latest.json()).items);
                    setFeedback({ kind: 'ok', text: 'Updated ' + surface + ' image.' });
                  }}>
                  <option value="">Use approved image on…</option>
                  <option value="hero">Home and reservation</option>
                  <option value="about">About and home story</option>
                  <option value="celebrations">Celebrations</option>
                  <option value="auth">Sign in</option>
                </select>
              )}
              <p className="truncate font-semibold text-charcoal">{asset.originalFilename}</p>
              <p className="text-muted">{asset.width}×{asset.height} · refs: {asset.referenceCount} · <strong>{asset.approvalStatus}</strong></p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setAssetStatus(asset.id, asset.approvalStatus === 'approved' ? 'draft' : 'approved')}
                  className="min-h-11 rounded-md border border-border bg-warm-white px-2 py-1 font-semibold"
                >
                  {asset.approvalStatus === 'approved' ? 'Set draft' : 'Approve'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch(`/api/admin/media/${asset.id}`, { method: 'DELETE' });
                    const d = await res.json();
                    if (!res.ok) setFeedback({ kind: 'err', text: d.error || 'Could not delete.' });
                    else setAssets((prev) => prev.filter((a) => a.id !== asset.id));
                  }}
                  className="rounded-md border border-chilli/30 px-2 py-1 font-semibold text-chilli"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Gallery placements */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-charcoal">Gallery placements</h2>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setForm(blankPhoto);
            setModalError(null);
            setModalOpen(true);
          }}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-chilli px-4 text-sm font-bold text-warm-white"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Add Photo
        </button>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-5">
        {items.map((photo) => (
          <article key={photo.id} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-warm-white">
            <div className="relative aspect-[4/3] bg-cream-deep">
              <Image unoptimized src={photo.src} alt={photo.alt} fill sizes="33vw" className="object-cover" />
              <span className={`absolute top-2.5 left-2.5 rounded-md px-2 py-0.5 text-[11px] font-bold text-warm-white ${photo.sourceStatus === 'owner-approved' ? 'bg-herb/90' : 'bg-charcoal/85'}`}>
                {photo.sourceStatus === 'owner-approved' ? 'Published' : 'Draft'}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-4">
              <p className="text-xs font-semibold uppercase text-coffee">{photo.category}{photo.featuredOnHome ? ' · Featured' : ''}</p>
              <p className="mt-1 flex-1 text-sm font-medium text-charcoal">{photo.caption}</p>
              <div className="mt-3 flex gap-2 border-t border-border/70 pt-3">
                <button type="button" onClick={() => {
                  setEditingId(photo.id);
                  setForm({
                    assetId: photo.assetId || '',
                    src: photo.src,
                    alt: photo.alt,
                    caption: photo.caption,
                    category: photo.category,
                    aspectClass: photo.aspectClass === 'aspect-[16/10]' || photo.aspectClass === 'aspect-[3/2]' ? photo.aspectClass : 'aspect-[4/3]',
                    sourceStatus: photo.sourceStatus,
                    featuredOnHome: photo.featuredOnHome,
                    sortOrder: String(photo.sortOrder),
                  });
                  setModalError(null);
                  setModalOpen(true);
                }} className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-border bg-cream text-xs font-semibold">
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                </button>
                <button type="button" onClick={() => setDeleteTarget(photo)} className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-chilli/30 px-3 text-xs font-semibold text-chilli">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <AdminModal open={modalOpen} title={editingId ? 'Edit Gallery Photo' : 'Add Gallery Photo'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSaveGallery} className="space-y-4">
          {modalError && <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-3 py-2 text-sm text-chilli">{modalError}</p>}
          <label className="admin-field">
            Library image
            <select required value={form.assetId} onChange={(e) => {
              const asset = assets.find((a) => a.id === e.target.value);
              setForm((f) => ({ ...f, assetId: asset?.id || '', src: asset?.derivativePath || '', alt: asset?.altText || '' }));
            }} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm">
              <option value="">Choose library asset...</option>
              {assets.map((a) => <option key={a.id} value={a.id}>{a.originalFilename} ({a.approvalStatus})</option>)}
            </select>
          </label>
          <label className="admin-field">
            Category
            <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as Exclude<GalleryCategory, 'All'> }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm">
              {GALLERY_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="admin-field">
            Caption
            <input required placeholder="Caption" value={form.caption} onChange={(e) => setForm((f) => ({ ...f, caption: e.target.value }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm" />
          </label>
          <label className="admin-field">
            Alt text
            <input required placeholder="Alt text" value={form.alt} onChange={(e) => setForm((f) => ({ ...f, alt: e.target.value }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm" />
          </label>
          <label className="admin-field">
            Publication status
            <select value={form.sourceStatus} onChange={(e) => setForm((f) => ({ ...f, sourceStatus: e.target.value as GallerySourceStatus }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm">
              <option value="draft">Draft (hidden from public)</option>
              <option value="owner-approved">Owner Approved (published)</option>
            </select>
          </label>
          <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.featuredOnHome} onChange={(e) => setForm((f) => ({ ...f, featuredOnHome: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Feature on homepage</label>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="min-h-[42px] rounded-xl border border-border bg-cream px-4 text-sm font-semibold">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-chilli px-5 text-sm font-bold text-warm-white">
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Save Photo
            </button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog open={deleteTarget !== null} title="Delete gallery photo?" description={deleteTarget ? `Remove "${deleteTarget.caption}"?` : ''} confirmLabel="Delete photo" busy={saving} onConfirm={async () => {
        if (!deleteTarget || saving) return;
        setSaving(true);
        try {
          const res = await fetch(`/api/admin/gallery/${deleteTarget.id}`, { method: 'DELETE' });
          if (!res.ok) throw new Error();
          setItems((prev) => prev.filter((p) => p.id !== deleteTarget.id));
          setFeedback({ kind: 'ok', text: 'Gallery entry removed.' });
        } catch {
          setFeedback({ kind: 'err', text: 'Could not confirm deletion. Check the gallery before retrying.' });
        } finally {
          setDeleteTarget(null);
          setSaving(false);
        }
      }} onCancel={() => setDeleteTarget(null)} />
    </div>
  );
}
