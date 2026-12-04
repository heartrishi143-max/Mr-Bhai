import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ImageOff, Pencil, Plus, Search, Sparkles, Trash2, UtensilsCrossed,
} from 'lucide-react';
import { categoryApi, foodApi } from '../../api';
import {
  ConfirmDialog, EmptyState, Field, Input, Loader, Modal, Pagination,
  Select, Textarea,
} from '../../components/ui';
import { money } from '../../utils/format';

const LIMIT = 10;
const EMPTY_FORM = {
  name: '', category_id: '', description: '', price: '', discount_price: '',
  image_url: '', is_available: true, is_popular: false,
  preparation_time_minutes: '', stock_quantity: '', sku: '',
};

const flag = (value, fallback = false) => (value == null ? fallback : Number(value) !== 0);

function toForm(item) {
  return {
    name: item.name || '',
    category_id: item.category_id ?? item.category?.id ?? '',
    description: item.description || '',
    price: item.price ?? '',
    discount_price: item.discount_price ?? '',
    image_url: item.image_url || item.image || '',
    is_available: flag(item.is_available, true),
    is_popular: flag(item.is_popular),
    preparation_time_minutes: item.preparation_time_minutes ?? item.prep_time_minutes ?? '',
    stock_quantity: item.stock_quantity ?? '',
    sku: item.sku || '',
  };
}

function buildPayload(form) {
  return {
    name: form.name.trim(),
    category_id: form.category_id === '' ? null : form.category_id,
    description: form.description.trim(),
    price: Number(form.price),
    discount_price: form.discount_price === '' ? null : Number(form.discount_price),
    image_url: form.image_url.trim(),
    is_available: Boolean(form.is_available),
    is_popular: Boolean(form.is_popular),
    preparation_time_minutes: form.preparation_time_minutes === '' ? null : Number(form.preparation_time_minutes),
    stock_quantity: form.stock_quantity === '' ? null : Number(form.stock_quantity),
    sku: form.sku.trim() || null,
  };
}

export default function Foods() {
  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: LIMIT, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => { setPage(1); }, [category, sort]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await foodApi.list({
        page,
        limit: LIMIT,
        search: search || undefined,
        category: category || undefined,
        sort,
        available: 'false',
      });
      const payload = res.data || {};
      const list = Array.isArray(payload) ? payload : (payload.foods || payload.items || []);
      setFoods(Array.isArray(list) ? list : []);
      const p = res.pagination || payload.pagination || res.meta?.pagination || {};
      setPagination({
        page: Number(p.page || page),
        limit: Number(p.limit || LIMIT),
        total: Number(p.total ?? (Array.isArray(list) ? list.length : 0)),
        totalPages: Number(p.totalPages || 1),
      });
    } catch (err) {
      toast.error(err.message || 'Could not load foods.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [page, search, category, sort]);

  useEffect(() => {
    let active = true;
    categoryApi.list(false)
      .then((res) => {
        if (!active) return;
        const payload = res.data || [];
        setCategories(Array.isArray(payload) ? payload : (payload.categories || []));
      })
      .catch(() => { /* category filter remains optional */ });
    return () => { active = false; };
  }, []);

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

  const openEdit = async (id) => {
    setFormOpen(true);
    setBusyId(id);
    try {
      const res = await foodApi.get(id);
      setEditingId(id);
      setForm(toForm(res.data || {}));
      setErrors({});
    } catch (err) {
      toast.error(err.message || 'Could not load this food item.');
      setFormOpen(false);
    } finally {
      setBusyId(null);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    const price = Number(form.price);
    if (!form.name.trim()) nextErrors.name = 'Food name is required.';
    if (form.price === '' || Number.isNaN(price) || price < 0) nextErrors.price = 'Enter a price of 0 or more.';
    if (form.discount_price !== '') {
      const discount = Number(form.discount_price);
      if (Number.isNaN(discount) || discount < 0 || !(discount < price)) {
        nextErrors.discount_price = 'Discount price must be less than the regular price.';
      }
    }
    if (form.preparation_time_minutes !== '' && Number(form.preparation_time_minutes) < 0) {
      nextErrors.preparation_time_minutes = 'Preparation time cannot be negative.';
    }
    if (form.stock_quantity !== '' && Number(form.stock_quantity) < 0) {
      nextErrors.stock_quantity = 'Stock cannot be negative.';
    }
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }

    setSaving(true);
    try {
      const payload = buildPayload(form);
      const res = editingId ? await foodApi.update(editingId, payload) : await foodApi.create(payload);
      toast.success(res.message || (editingId ? 'Food item updated.' : 'Food item created.'));
      setFormOpen(false);
      setEditingId(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not save this food item.');
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailable = async (food) => {
    const next = !flag(food.is_available, true);
    setBusyId(food.id);
    try {
      const res = await foodApi.patch(food.id, { is_available: next });
      toast.success(res.message || (next ? 'Food marked as available.' : 'Food marked as unavailable.'));
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not change availability.');
    } finally {
      setBusyId(null);
    }
  };

  const removeFood = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id || deleteTarget;
    setBusyId(id);
    try {
      const res = await foodApi.remove(id);
      toast.success(res.message || 'Food item deactivated.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not deactivate this food item.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />Menu</span>
          <h1 className="section-title mt-3 text-3xl">Foods</h1>
          <p className="section-subtitle">Manage the Mr Bhai menu, pricing and availability. All prices in LKR.</p>
        </div>
        <button className="btn-primary btn-sm" onClick={openCreate}><Plus size={15} /> Add Food</button>
      </div>

      <section className="card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-600/50" />
            <Input className="pl-9" placeholder="Search foods or SKU…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search foods" />
          </div>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort foods">
            <option value="newest">Newest first</option>
            <option value="name">Name (A–Z)</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </Select>
          <div className="flex items-center justify-between rounded-xl border border-navy-900/8 bg-cream-50 px-4 py-2.5 text-xs font-semibold text-navy-600">
            <span>Including unavailable items</span>
            <span className="badge-gold">{pagination.total}</span>
          </div>
        </div>
      </section>

      {loading ? <Loader label="Loading foods…" /> : foods.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No foods found"
          description="Adjust your filters or add a new item to the menu."
          action={<button className="btn-primary btn-sm" onClick={openCreate}><Plus size={14} /> Add Food</button>}
        />
      ) : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="bg-cream-50 text-[11px] uppercase tracking-wider text-navy-600/60">
                <tr>
                  <th className="px-5 py-3">Food</th><th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3 text-right">Price</th><th className="px-5 py-3">Flags</th>
                  <th className="px-5 py-3 text-center">Prep</th><th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3">Available</th><th className="px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {foods.map((food) => {
                  const available = flag(food.is_available, true);
                  return (
                    <tr key={food.id} className="border-t border-navy-900/5 hover:bg-cream-50/60">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {food.image_url || food.image ? (
                            <img src={food.image_url || food.image} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                          ) : (
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-cream-200 text-navy-600/50"><ImageOff size={16} /></span>
                          )}
                          <span className="min-w-0">
                            <span className="block max-w-[190px] truncate font-semibold text-navy-900">{food.name}</span>
                            <span className="block text-xs text-navy-600/60">{food.description ? String(food.description).slice(0, 48) : 'No description'}</span>
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-navy-700">{food.category_name || food.category?.name || '—'}</td>
                      <td className="px-5 py-3 text-right">
                        <span className="font-bold text-navy-900">{money(food.price)}</span>
                        {Number(food.discount_price) > 0 && (
                          <span className="mt-0.5 block text-xs font-semibold text-emerald-700">{money(food.discount_price)}</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {flag(food.is_popular) && <span className="badge-gold"><Sparkles size={12} /> Popular</span>}
                          {Number(food.stock_quantity) === 0 && <span className="badge-red">Out of stock</span>}
                          {!flag(food.is_popular) && Number(food.stock_quantity) !== 0 && <span className="badge-gray">Standard</span>}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-center text-navy-700">{food.preparation_time_minutes ? `${food.preparation_time_minutes} min` : '—'}</td>
                      <td className="px-5 py-3 font-mono text-xs text-navy-600/70">{food.sku || '—'}</td>
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => toggleAvailable(food)}
                          disabled={busyId === food.id}
                          className={available ? 'badge-green' : 'badge-gray'}
                          title={available ? 'Click to make unavailable' : 'Click to make available'}
                        >
                          {available ? 'Available' : 'Unavailable'}
                        </button>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button className="btn-navy btn-sm" onClick={() => openEdit(food.id)} disabled={busyId === food.id}><Pencil size={14} /> Edit</button>
                          <button className="btn-ghost btn-sm text-red-600" onClick={() => setDeleteTarget(food)}><Trash2 size={14} /></button>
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

      <Pagination page={pagination.page} pages={pagination.totalPages} total={pagination.total} onPage={setPage} />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editingId ? 'Edit Food Item' : 'Add Food Item'} size="lg">
        <form onSubmit={submit} className="space-y-4">
          {form.image_url && (
            <img src={form.image_url} alt="Preview" className="h-36 w-full rounded-xl object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Food name" required error={errors.name} className="sm:col-span-2">
              <Input value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. Chicken Mandi" />
            </Field>
            <Field label="Category">
              <Select value={form.category_id} onChange={(e) => setField('category_id', e.target.value)}>
                <option value="">No category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="SKU">
              <Input value={form.sku} onChange={(e) => setField('sku', e.target.value)} placeholder="e.g. MANDI-001" />
            </Field>
            <Field label="Price (LKR)" required error={errors.price}>
              <Input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setField('price', e.target.value)} placeholder="0.00" />
            </Field>
            <Field label="Discount price (LKR)" error={errors.discount_price} hint="Optional — must be lower than the regular price.">
              <Input type="number" min="0" step="0.01" value={form.discount_price} onChange={(e) => setField('discount_price', e.target.value)} placeholder="No discount" />
            </Field>
            <Field label="Preparation time (minutes)" error={errors.preparation_time_minutes}>
              <Input type="number" min="0" value={form.preparation_time_minutes} onChange={(e) => setField('preparation_time_minutes', e.target.value)} placeholder="e.g. 25" />
            </Field>
            <Field label="Stock quantity" error={errors.stock_quantity} hint="Leave blank for unlimited stock.">
              <Input type="number" min="0" value={form.stock_quantity} onChange={(e) => setField('stock_quantity', e.target.value)} placeholder="Unlimited" />
            </Field>
            <Field label="Image URL" className="sm:col-span-2">
              <Input value={form.image_url} onChange={(e) => setField('image_url', e.target.value)} placeholder="https://…" />
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <Textarea value={form.description} onChange={(e) => setField('description', e.target.value)} placeholder="Describe this dish…" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-6">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-navy-800">
              <input type="checkbox" className="h-4 w-4 accent-gold-500" checked={form.is_available} onChange={(e) => setField('is_available', e.target.checked)} />
              Available for ordering
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-navy-800">
              <input type="checkbox" className="h-4 w-4 accent-gold-500" checked={form.is_popular} onChange={(e) => setField('is_popular', e.target.checked)} />
              Mark as popular
            </label>
          </div>
          <div className="flex justify-end gap-3 border-t border-navy-900/8 pt-4">
            <button type="button" className="btn-ghost" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : (editingId ? 'Save Changes' : 'Create Food')}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeFood}
        title="Deactivate food item?"
        message={`“${deleteTarget?.name || 'This food'}” will be deactivated and hidden from customers. This action can be reversed from the availability toggle.`}
        confirmLabel="Deactivate"
        danger
      />
    </div>
  );
}
