'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminModal } from '@/components/admin/AdminModal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { MENU_CATEGORIES, type DietType, type MenuCategory } from '@/data/menu';
import type { CsvMenuPreviewRow } from '@/lib/booking/csv-import';
import type { MediaAssetRecord } from '@/lib/media/storage';
import type { AdminMenuItem } from '@/lib/repositories/content';

interface MenuManagerProps {
  initialItems: AdminMenuItem[];
  mediaAssets: MediaAssetRecord[];
}

interface MenuDraftForm {
  name: string;
  category: MenuCategory;
  description: string;
  priceINR: string;
  diet: DietType;
  image: string;
  assetId: string;
  alt: string;
  featuredOnHome: boolean;
  approved: boolean;
  isAvailable: boolean;
  allergenNotes: string;
  sortOrder: string;
}

export function MenuManager({ initialItems, mediaAssets }: MenuManagerProps) {
  const emptyForm: MenuDraftForm = {
    name: '',
    category: 'Coffee',
    description: '',
    priceINR: '',
    diet: 'veg',
    image: '',
    assetId: '',
    alt: '',
    featuredOnHome: false,
    approved: false,
    isAvailable: true,
    allergenNotes: '',
    sortOrder: '100',
  };

  const [items, setItems] = useState<AdminMenuItem[]>(initialItems);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | MenuCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MenuDraftForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminMenuItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'id,item_name,category,description,dine_in_price_inr,veg_nonveg,allergen_notes,photo_filename,owner_approved\n',
  );
  const [csvPreview, setCsvPreview] = useState<CsvMenuPreviewRow[] | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchCat = catFilter === 'All' || item.category === catFilter;
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [items, search, catFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalError(null);
    setFeedback(null);
    setModalOpen(true);
  };

  const openEdit = (item: AdminMenuItem) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      description: item.description,
      priceINR: item.priceINR !== null ? String(item.priceINR) : '',
      diet: item.diet,
      image: item.image,
      assetId: item.assetId || '',
      alt: item.alt,
      featuredOnHome: item.featuredOnHome,
      approved: item.approved,
      isAvailable: item.isAvailable,
      allergenNotes: item.allergenNotes || '',
      sortOrder: String(item.sortOrder),
    });
    setModalError(null);
    setFeedback(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    setFeedback(null);

    try {
      const url = editingId ? `/api/admin/menu/${editingId}` : '/api/admin/menu';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          assetId: form.assetId || null,
          priceINR: form.priceINR.trim() === '' ? null : Number(form.priceINR),
          sortOrder: Number(form.sortOrder || '100'),
        }),
      });
      const payload = (await res.json()) as { error?: string; item?: AdminMenuItem };
      if (!res.ok || !payload.item) {
        setModalError(payload.error || 'Could not save menu item.');
        return;
      }
      if (editingId) {
        setItems((prev) => prev.map((row) => (row.id === payload.item!.id ? payload.item! : row)));
        setFeedback({ kind: 'ok', text: `Updated "${payload.item.name}".` });
      } else {
        setItems((prev) => [...prev, payload.item!]);
        setFeedback({ kind: 'ok', text: `Added "${payload.item.name}".` });
      }
      setModalOpen(false);
    } catch {
      setModalError('Network error while saving menu item.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/menu/${deleteTarget.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedback({ kind: 'err', text: payload.error || 'Could not delete item.' });
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setFeedback({ kind: 'ok', text: `Deleted "${deleteTarget.name}".` });
    } catch {
      setFeedback({ kind: 'err', text: 'Could not confirm deletion. Refresh before retrying.' });
    } finally {
      setDeleteTarget(null);
      setDeleting(false);
    }
  };

  const runCsvImport = async (dryRun: boolean) => {
    setSaving(true);
    setCsvError(null);
    setCsvPreview(null);
    try {
      const res = await fetch('/api/admin/menu/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvText, dryRun }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.rows) setCsvPreview(data.rows);
        setCsvError(data.error || 'CSV validation failed.');
        return;
      }
      if (dryRun) {
        setCsvPreview(data.rows);
      } else {
        const listRes = await fetch('/api/admin/menu', { cache: 'no-store' });
        const fresh = await listRes.json();
        if (fresh.items) setItems(fresh.items);
        setCsvOpen(false);
        setCsvPreview(null);
        setFeedback({ kind: 'ok', text: `Imported ${data.importedCount} menu row(s).` });
      }
    } catch {
      setCsvError(dryRun ? 'Could not preview this CSV. Try again.' : 'Could not confirm the import. Check the menu before retrying.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-auto flex-wrap gap-2.5">
          <div className="relative w-full sm:max-w-sm">
            <label htmlFor="admin-menu-search" className="sr-only">Search menu items</label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="admin-menu-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes..."
              className="min-h-[44px] w-full rounded-xl border border-border bg-warm-white py-2 pr-3 pl-10 text-sm text-charcoal"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'All' | MenuCategory)}
            className="min-h-[44px] rounded-xl border border-border bg-warm-white px-3 text-sm text-charcoal"
          >
            <option value="All">All categories</option>
            {MENU_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCsvError(null);
              setCsvPreview(null);
              setCsvOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-warm-white px-4 py-2 text-sm font-semibold text-charcoal"
          >
            <Upload className="h-4 w-4 text-chilli" aria-hidden="true" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chilli px-4 py-2 text-sm font-bold text-warm-white hover:bg-chilli-dark"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {feedback && (
        <p role={feedback.kind === 'err' ? 'alert' : 'status'} className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${feedback.kind === 'err' ? 'border-chilli/30 bg-chilli/5 text-chilli' : 'border-herb/30 bg-herb/10 text-herb'}`}>
          {feedback.kind === 'ok' && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          <span>{feedback.text}</span>
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-warm-white p-10 text-center text-sm text-muted">
          {items.length ? 'No dishes match these filters.' : (
            <>No menu items yet. Add dishes or import a CSV matching <code>docs/menu-template.csv</code>.</>
          )}
        </div>
      ) : (
        <div tabIndex={0} role="region" aria-labelledby="menu-table-caption" className="admin-table-wrapper">
          <table className="admin-table">
            <caption id="menu-table-caption" className="sr-only">Manage menu items</caption>
            <thead>
              <tr>
                <th>Dish</th>
                <th>Category</th>
                <th>Price (INR)</th>
                <th>Publication</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <th scope="row">
                    <div className="flex items-center gap-3">
                      <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-cream-deep">
                        {item.image && <Image unoptimized src={item.image} alt={item.alt} fill sizes="64px" className="object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-charcoal">{item.name}</div>
                        <div className="max-w-[240px] truncate text-xs font-normal text-muted">{item.description}</div>
                      </div>
                    </div>
                  </th>
                  <td data-label="Category">{item.category} · <span className="capitalize text-muted">{item.diet}</span></td>
                  <td data-label="Price">{item.priceINR !== null ? `₹${item.priceINR}` : 'Pending'}</td>
                  <td data-label="Status">
                    <div className="flex flex-wrap gap-1.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${item.approved && item.priceINR !== null && item.isAvailable ? 'bg-herb/15 text-herb' : 'bg-paprika/15 text-[#9B3B0D]'}`}>
                        {item.approved && item.priceINR !== null ? (item.isAvailable ? 'Published' : 'Unavailable') : 'Draft'}
                      </span>
                      {item.featuredOnHome && <span className="rounded-full bg-cream-deep px-2.5 py-0.5 text-[11px] font-bold text-coffee">Featured</span>}
                    </div>
                  </td>
                  <td data-label="Actions">
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => openEdit(item)} className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border bg-cream px-2.5 text-xs font-semibold">
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(item)} className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-chilli/30 px-2.5 text-xs font-semibold text-chilli">
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal open={modalOpen} title={editingId ? 'Edit Menu Item' : 'Add Menu Item'} maxWidthClass="max-w-[600px]" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {modalError && <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-3.5 py-2.5 text-sm font-medium text-chilli">{modalError}</p>}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="m-name" className="mb-1 block text-xs font-semibold">Dish Name *</label>
              <input id="m-name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="m-cat" className="mb-1 block text-xs font-semibold">Category *</label>
              <select id="m-cat" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as MenuCategory }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm">
                {MENU_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="m-desc" className="mb-1 block text-xs font-semibold">Description *</label>
            <textarea id="m-desc" rows={2} required value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3.5 sm:grid-cols-3">
            <div>
              <label htmlFor="m-price" className="mb-1 block text-xs font-semibold">Price (₹)</label>
              <input id="m-price" type="number" min={0} max={100000} value={form.priceINR} onChange={(e) => setForm((f) => ({ ...f, priceINR: e.target.value }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="m-diet" className="mb-1 block text-xs font-semibold">Diet</label>
              <select id="m-diet" value={form.diet} onChange={(e) => setForm((f) => ({ ...f, diet: e.target.value as DietType }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm">
                <option value="veg">Veg</option>
                <option value="non-veg">Non-Veg</option>
                <option value="unconfirmed">Unconfirmed</option>
              </select>
            </div>
            <div>
              <label htmlFor="m-sort" className="mb-1 block text-xs font-semibold">Sort Order</label>
              <input id="m-sort" type="number" min={0} max={9999} value={form.sortOrder} onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm" />
            </div>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="m-asset" className="mb-1 block text-xs font-semibold">Media library image (optional)</label>
              <select
                id="m-asset"
                value={form.assetId}
                onChange={(e) => {
                  const asset = mediaAssets.find((a) => a.id === e.target.value);
                  setForm((f) => ({
                    ...f,
                    assetId: asset?.id || '',
                    image: asset?.derivativePath || '',
                    alt: f.alt || asset?.altText || '',
                  }));
                }}
                className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm"
              >
                <option value="">Select asset...</option>
                {mediaAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.originalFilename} ({a.approvalStatus})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="m-alt" className="mb-1 block text-xs font-semibold">Alt Text *</label>
              <input id="m-alt" required={Boolean(form.assetId)} value={form.alt} onChange={(e) => setForm((f) => ({ ...f, alt: e.target.value }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm" />
            </div>
          </div>
          <div>
            <label htmlFor="m-allergen" className="mb-1 block text-xs font-semibold">Allergen notes (optional)</label>
            <input id="m-allergen" value={form.allergenNotes} onChange={(e) => setForm((f) => ({ ...f, allergenNotes: e.target.value }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm" />
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-sm">
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.approved} onChange={(e) => setForm((f) => ({ ...f, approved: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Owner approved (published)</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm((f) => ({ ...f, isAvailable: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Available today</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.featuredOnHome} onChange={(e) => setForm((f) => ({ ...f, featuredOnHome: e.target.checked }))} className="h-4 w-4 accent-chilli" /> Feature on home</label>
          </div>
          <div className="flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="min-h-[42px] rounded-xl border border-border bg-cream px-4 text-sm font-semibold">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-chilli px-5 text-sm font-bold text-warm-white">
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Save Item
            </button>
          </div>
        </form>
      </AdminModal>

      <AdminModal open={csvOpen} title="Import menu from CSV" subtitle="Matches docs/menu-template.csv. Preview validates every row before writing." maxWidthClass="max-w-[680px]" onClose={() => setCsvOpen(false)}>
        <div className="space-y-4">
          {csvError && <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-3 py-2 text-sm text-chilli">{csvError}</p>}
          <textarea
            aria-label="Menu CSV"
            rows={7}
            value={csvText}
            disabled={saving}
            onChange={(e) => {
              setCsvText(e.target.value);
              setCsvPreview(null);
              setCsvError(null);
            }}
            className="w-full rounded-xl border border-border p-3 font-mono text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={saving} onClick={() => runCsvImport(true)} className="min-h-[40px] rounded-lg border border-border bg-cream px-4 text-xs font-bold">Preview & validate</button>
            <button type="button" disabled={saving || Boolean(csvError) || !csvPreview?.length || csvPreview.some((r) => r.error)} onClick={() => runCsvImport(false)} className="min-h-[40px] rounded-lg bg-chilli px-4 text-xs font-bold text-warm-white disabled:opacity-50">Import valid rows</button>
          </div>
          {csvPreview && (
            <ul className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
              {csvPreview.map((r) => (
                <li key={r.lineNumber} className={`rounded-lg px-3 py-1.5 ${r.error ? 'bg-chilli/10 text-chilli' : 'bg-herb/10 text-herb'}`}>
                  Line {r.lineNumber} ({r.id}): {r.error || `OK — ${r.name} (${r.priceINR !== null ? `₹${r.priceINR}` : 'draft'})`}
                </li>
              ))}
            </ul>
          )}
        </div>
      </AdminModal>

      <ConfirmDialog open={deleteTarget !== null} title="Delete menu item?" description={deleteTarget ? `Permanently delete "${deleteTarget.name}"?` : ''} confirmLabel="Delete item" busy={deleting} onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} />
    </div>
  );
}
