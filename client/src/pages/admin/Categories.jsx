import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ImageOff, Pencil, Plus, Search, Tags, Trash2 } from 'lucide-react';
import { categoryApi } from '../../api';
import {
  ConfirmDialog, EmptyState, Field, Input, Loader, Modal, Textarea,
} from '../../components/ui';

const EMPTY_FORM = { name: '', slug: '', description: '', image_url: '', sort_order: 0, is_active: true };

function toForm(item) {
  return {
    name: item.name || '',
    slug: item.slug || '',
    description: item.description || '',
    image_url: item.image_url || item.image || '',
    sort_order: item.sort_order ?? 0,
    is_active: item.is_active == null ? true : Number(item.is_active) !== 0,
  };
}

function slugify(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function foodCountOf(item) {
  const value = item.food_count ?? item.foods_count ?? item.total_foods ?? item.foodCount ?? item.foods?.length;
  return value == null ? null : Number(value);
}

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await categoryApi.list(false);
      const payload = res.data || [];
      const list = Array.isArray(payload) ? payload : (payload.categories || []);
      setCategories(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(err.message || 'Could not load categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm(toForm(item));
    setErrors({});
    setFormOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Category name is required.';
    if (Number(form.sort_order) < 0) nextErrors.sort_order = 'Sort order cannot be negative.';
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }

    const payload = {
      name: form.name.trim(),
      slug: (form.slug.trim() || slugify(form.name)).toLowerCase(),
      description: form.description.trim(),
      image_url: form.image_url.trim(),
      sort_order: Number(form.sort_order) || 0,
      is_active: form.is_active ? 1 : 0,
    };

    setSaving(true);
    try {
      const res = editingId ? await categoryApi.update(editingId, payload) : await categoryApi.create(payload);
      toast.success(res.message || (editingId ? 'Category updated.' : 'Category created.'));
      setFormOpen(false);
      setEditingId(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not save this category.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item) => {
    const next = Number(item.is_active) === 0;
    setBusyId(item.id);
    try {
      const res = await categoryApi.update(item.id, {
        name: item.name,
        slug: item.slug || slugify(item.name),
        description: item.description || '',
        image_url: item.image_url || '',
        sort_order: Number(item.sort_order || 0),
        is_active: next ? 1 : 0,
      });
      toast.success(res.message || (next ? 'Category activated.' : 'Category deactivated.'));
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not change category status.');
    } finally {
      setBusyId(null);
    }
  };

  const removeCategory = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id || deleteTarget;
    setBusyId(id);
    try {
      const res = await categoryApi.remove(id);
      toast.success(res.message || 'Category deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not delete this category.');
    } finally {
      setBusyId(null);
    }
  };

  const query = searchInput.trim().toLowerCase();
  const visible = query
    ? categories.filter((c) => String(c.name || '').toLowerCase().includes(query) || String(c.slug || '').toLowerCase().includes(query))
    : categories;
  const activeCount = categories.filter((c) => Number(c.is_active) !== 0).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />Menu</span>
          <h1 className="section-title mt-3 text-3xl">Categories</h1>
          <p className="section-subtitle">Organise the menu into categories and control which ones customers can browse.</p>
        </div>
        <button className="btn-primary btn-sm" onClick={openCreate}><Plus size={15} /> Add Category</button>
      </div>

      <section className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-600/50" />
            <Input className="pl-9" placeholder="Search categories…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search categories" />
          </div>
          <span className="badge-green">{activeCount} active</span>
          <span className="badge-gray">{categories.length} total</span>
        </div>
      </section>

      {loading ? <Loader label="Loading categories…" /> : visible.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories found"
          description="Add a category to group your menu items."
          action={<button className="btn-primary btn-sm" onClick={openCreate}><Plus size={14} /> Add Category</button>}
        />
      ) : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="bg-cream-50 text-[11px] uppercase tracking-wider text-navy-600/60">
                <tr>
                  <th className="px-5 py-3">Category</th><th className="px-5 py-3">Slug</th>
                  <th className="px-5 py-3">Description</th><th className="px-5 py-3 text-center">Foods</th>
                  <th className="px-5 py-3 text-center">Order</th><th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => {
                  const active = Number(item.is_active) !== 0;
                  const count = foodCountOf(item);
                  return (
                    <tr key={item.id} className="border-t border-navy-900/5 hover:bg-cream-50/60">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {item.image_url || item.image ? (
                            <img src={item.image_url || item.image} alt="" className="h-10 w-10 rounded-lg object-cover" />
                          ) : (
                            <span className="grid h-10 w-10 place-items-center rounded-lg bg-cream-200 text-navy-600/50"><ImageOff size={16} /></span>
                          )}
                          <span className="font-semibold text-navy-900">{item.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-navy-600/70">{item.slug || '—'}</td>
                      <td className="px-5 py-3 text-navy-600/75">{item.description ? String(item.description).slice(0, 60) : '—'}</td>
                      <td className="px-5 py-3 text-center font-semibold text-navy-900">{count == null ? '—' : count}</td>
                      <td className="px-5 py-3 text-center text-navy-700">{item.sort_order ?? 0}</td>
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => toggleActive(item)}
                          disabled={busyId === item.id}
                          className={active ? 'badge-green' : 'badge-gray'}
                          title={active ? 'Click to deactivate' : 'Click to activate'}
                        >
                          {active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button className="btn-navy btn-sm" onClick={() => openEdit(item)}><Pencil size={14} /> Edit</button>
                          <button className="btn-ghost btn-sm text-red-600" onClick={() => setDeleteTarget(item)}><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editingId ? 'Edit Category' : 'Add Category'}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Category name" required error={errors.name}>
            <Input value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. Arabian Mandi" />
          </Field>
          <Field label="Slug" hint="Leave blank to generate from the name.">
            <Input value={form.slug} onChange={(e) => setField('slug', e.target.value)} placeholder="arabian-mandi" />
          </Field>
          <Field label="Description">
            <Textarea value={form.description} onChange={(e) => setField('description', e.target.value)} placeholder="Short description…" />
          </Field>
          <Field label="Image URL">
            <Input value={form.image_url} onChange={(e) => setField('image_url', e.target.value)} placeholder="https://…" />
          </Field>
          <Field label="Sort order" error={errors.sort_order}>
            <Input type="number" min="0" value={form.sort_order} onChange={(e) => setField('sort_order', e.target.value)} />
          </Field>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-navy-800">
            <input type="checkbox" className="h-4 w-4 accent-gold-500" checked={form.is_active} onChange={(e) => setField('is_active', e.target.checked)} />
            Active (visible to customers)
          </label>
          <div className="flex justify-end gap-3 border-t border-navy-900/8 pt-4">
            <button type="button" className="btn-ghost" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : (editingId ? 'Save Changes' : 'Create Category')}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeCategory}
        title="Delete category?"
        message={`“${deleteTarget?.name || 'This category'}” will be permanently removed. Foods in this category may become uncategorised.`}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
