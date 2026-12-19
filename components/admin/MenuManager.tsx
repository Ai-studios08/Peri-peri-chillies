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
} from 'lucide-react';
import { AdminModal } from '@/components/admin/AdminModal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { DietType, MENU_CATEGORIES, MenuCategory } from '@/data/menu';
import { ALLOWED_LOCAL_IMAGES } from '@/lib/constants';
import type { AdminMenuItem } from '@/lib/repositories/content';

interface MenuManagerProps {
  initialItems: AdminMenuItem[];
}

interface MenuDraftForm {
  name: string;
  category: MenuCategory;
  description: string;
  priceINR: string;
  diet: DietType;
  image: string;
  alt: string;
  featuredOnHome: boolean;
  approved: boolean;
  dietaryNote: string;
  sortOrder: string;
}

const EMPTY_FORM: MenuDraftForm = {
  name: '',
  category: 'Coffee',
  description: '',
  priceINR: '',
  diet: 'veg',
  image: ALLOWED_LOCAL_IMAGES[0],
  alt: '',
  featuredOnHome: false,
  approved: false,
  dietaryNote: '',
  sortOrder: '100',
};

export function MenuManager({ initialItems }: MenuManagerProps) {
  const [items, setItems] = useState<AdminMenuItem[]>(initialItems);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | MenuCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MenuDraftForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminMenuItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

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
    setForm(EMPTY_FORM);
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
      alt: item.alt,
      featuredOnHome: item.featuredOnHome,
      approved: item.approved,
      dietaryNote: item.dietaryNote ?? '',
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

    const payloadBody = {
      ...form,
      priceINR: form.priceINR.trim() === '' ? null : Number(form.priceINR),
      sortOrder: Number(form.sortOrder || '100'),
    };

    try {
      const url = editingId ? `/api/admin/menu/${editingId}` : '/api/admin/menu';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadBody),
      });
      const payload = (await res.json()) as { error?: string; item?: AdminMenuItem };
      if (!res.ok || !payload.item) {
        setModalError(payload.error || 'Could not save menu item.');
        return;
      }

      if (editingId) {
        setItems((prev) =>
          prev.map((row) => (row.id === payload.item!.id ? payload.item! : row)),
        );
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
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/menu/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const payload = (await res.json()) as { error?: string };
        setFeedback({ kind: 'err', text: payload.error || 'Could not delete item.' });
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setFeedback({ kind: 'ok', text: `Deleted "${deleteTarget.name}".` });
      setDeleteTarget(null);
    } catch {
      setFeedback({ kind: 'err', text: 'Network error while deleting item.' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap gap-2.5">
          <div className="relative w-full sm:max-w-xs">
            <label htmlFor="admin-menu-search" className="sr-only">
              Search menu items
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="admin-menu-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes..."
              className="min-h-[44px] w-full rounded-xl border border-border bg-warm-white py-2 pr-3 pl-10 text-sm text-charcoal focus:border-chilli focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'All' | MenuCategory)}
            className="min-h-[44px] rounded-xl border border-border bg-warm-white px-3 text-sm text-charcoal focus:border-chilli focus:outline-none"
          >
            <option value="All">All categories</option>
            {MENU_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-chilli px-4 py-2 text-sm font-bold text-warm-white shadow-xs hover:bg-chilli-dark"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Menu Item</span>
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

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-warm-white p-10 text-center text-sm text-muted">
          No menu items match this filter.
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="menu-table-caption"
          className="admin-table-wrapper"
        >
          <table className="admin-table">
            <caption id="menu-table-caption" className="sr-only">
              Manage Perii Chillies menu items
            </caption>
            <thead>
              <tr>
                <th>Dish</th>
                <th>Category</th>
                <th>Price (INR)</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <th scope="row">
                    <div className="flex items-center gap-3">
                      <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-cream-deep">
                        <Image
                          src={item.image}
                          alt={item.alt}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-charcoal">{item.name}</div>
                        <div className="max-w-[260px] truncate text-xs font-normal text-muted">
                          {item.description}
                        </div>
                      </div>
                    </div>
                  </th>
                  <td data-label="Category">
                    <span className="font-medium text-charcoal">{item.category}</span>
                    <div className="text-xs capitalize text-muted">{item.diet}</div>
                  </td>
                  <td data-label="Price">
                    {item.priceINR !== null ? (
                      <span className="font-semibold text-charcoal">₹{item.priceINR}</span>
                    ) : (
                      <span className="text-xs text-muted">Pending</span>
                    )}
                  </td>
                  <td data-label="Status">
                    <div className="flex flex-wrap gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          item.approved
                            ? 'bg-herb/15 text-herb'
                            : 'bg-paprika/15 text-[#9B3B0D]'
                        }`}
                      >
                        {item.approved ? 'Approved' : 'Draft'}
                      </span>
                      {item.featuredOnHome && (
                        <span className="rounded-full bg-cream-deep px-2.5 py-0.5 text-[11px] font-bold text-coffee">
                          Featured
                        </span>
                      )}
                    </div>
                  </td>
                  <td data-label="Actions">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border bg-cream px-2.5 py-1.5 text-xs font-semibold text-charcoal hover:border-chilli hover:text-chilli"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-chilli/30 px-2.5 py-1.5 text-xs font-semibold text-chilli hover:bg-chilli/5"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create/Edit Modal */}
      <AdminModal
        open={modalOpen}
        title={editingId ? 'Edit Menu Item' : 'Add Menu Item'}
        maxWidthClass="max-w-[600px]"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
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
                  <label htmlFor="m-name" className="mb-1 block text-xs font-semibold text-charcoal">
                    Dish Name *
                  </label>
                  <input
                    id="m-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="m-cat" className="mb-1 block text-xs font-semibold text-charcoal">
                    Category *
                  </label>
                  <select
                    id="m-cat"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as MenuCategory }))}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                  >
                    {MENU_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="m-desc" className="mb-1 block text-xs font-semibold text-charcoal">
                  Description *
                </label>
                <textarea
                  id="m-desc"
                  rows={2}
                  required
                  minLength={8}
                  maxLength={320}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-cream/35 px-3 py-2 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                />
              </div>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <div>
                  <label htmlFor="m-price" className="mb-1 block text-xs font-semibold text-charcoal">
                    Price (₹, blank if draft)
                  </label>
                  <input
                    id="m-price"
                    type="number"
                    min={0}
                    max={100000}
                    step={1}
                    value={form.priceINR}
                    onChange={(e) => setForm((f) => ({ ...f, priceINR: e.target.value }))}
                    placeholder="e.g. 180"
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="m-diet" className="mb-1 block text-xs font-semibold text-charcoal">
                    Diet Label *
                  </label>
                  <select
                    id="m-diet"
                    value={form.diet}
                    onChange={(e) => setForm((f) => ({ ...f, diet: e.target.value as DietType }))}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                  >
                    <option value="veg">Veg</option>
                    <option value="non-veg">Non-Veg</option>
                    <option value="unconfirmed">Unconfirmed</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="m-sort" className="mb-1 block text-xs font-semibold text-charcoal">
                    Sort Order
                  </label>
                  <input
                    id="m-sort"
                    type="number"
                    min={0}
                    max={9999}
                    step={1}
                    value={form.sortOrder}
                    onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="m-img" className="mb-1 block text-xs font-semibold text-charcoal">
                    Image Asset (/images/...) *
                  </label>
                  <select
                    id="m-img"
                    value={form.image}
                    onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                  >
                    {ALLOWED_LOCAL_IMAGES.map((src) => (
                      <option key={src} value={src}>
                        {src.replace('/images/', '')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="m-alt" className="mb-1 block text-xs font-semibold text-charcoal">
                    Image Alt Text *
                  </label>
                  <input
                    id="m-alt"
                    type="text"
                    required
                    minLength={5}
                    maxLength={200}
                    value={form.alt}
                    onChange={(e) => setForm((f) => ({ ...f, alt: e.target.value }))}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-charcoal">
                  <input
                    type="checkbox"
                    checked={form.approved}
                    onChange={(e) => setForm((f) => ({ ...f, approved: e.target.checked }))}
                    className="h-4 w-4 accent-chilli"
                  />
                  <span>Owner approved for public menu</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-charcoal">
                  <input
                    type="checkbox"
                    checked={form.featuredOnHome}
                    onChange={(e) => setForm((f) => ({ ...f, featuredOnHome: e.target.checked }))}
                    className="h-4 w-4 accent-chilli"
                  />
                  <span>Feature on homepage</span>
                </label>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chilli px-5 py-2 text-sm font-bold text-warm-white hover:bg-chilli-dark disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{editingId ? 'Save Changes' : 'Create Item'}</span>
                </button>
              </div>
            </form>
      </AdminModal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete menu item?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.name}" from the menu database?`
            : ''
        }
        confirmLabel="Delete item"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
