import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  TicketPercent, Plus, Pencil, Trash2, ToggleLeft, ToggleRight,
  Copy, CalendarDays, Users, RotateCcw,
} from 'lucide-react';
import { couponApi } from '../../api';
import {
  Modal, ConfirmDialog, Field, Input, Select, Textarea, EmptyState, Loader, Alert,
} from '../../components/ui';
import { money, formatDateTime } from '../../utils/format';

const emptyForm = {
  code: '', description: '', discount_type: 'percentage', discount_value: '',
  min_order_amount: '0', max_discount: '', usage_limit: '', per_user_limit: '',
  starts_at: '', expires_at: '', is_active: 1,
};

const asDateTimeInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toISO = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

const buildPayload = (form, { forceActive = false } = {}) => {
  const payload = {
    code: form.code.trim().toUpperCase(),
    description: form.description.trim(),
    discount_type: form.discount_type,
    discount_value: Number(form.discount_value),
    min_order_amount: Number(form.min_order_amount || 0),
    // Backend disables only on an explicit 0 — send numeric 1 for active coupons.
    is_active: forceActive ? 1 : Number(form.is_active) ? 1 : 0,
  };
  const optionalNumbers = ['max_discount', 'usage_limit', 'per_user_limit'];
  optionalNumbers.forEach((key) => {
    if (form[key] !== '' && form[key] != null) payload[key] = Number(form[key]);
  });
  const starts = toISO(form.starts_at);
  const expires = toISO(form.expires_at);
  if (starts) payload.starts_at = starts;
  if (expires) payload.expires_at = expires;
  return payload;
};

export default function Coupons() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null); // { coupon, type: 'delete'|'toggle' }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await couponApi.list();
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error(err.message || 'Could not load coupons.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setForm(emptyForm); setErrors({}); setModal({ mode: 'create' }); };
  const openEdit = (c) => {
    setForm({
      code: c.code || '', description: c.description || '',
      discount_type: c.discount_type || 'percentage', discount_value: String(c.discount_value ?? ''),
      min_order_amount: String(c.min_order_amount ?? 0),
      max_discount: c.max_discount == null ? '' : String(c.max_discount),
      usage_limit: c.usage_limit == null ? '' : String(c.usage_limit),
      per_user_limit: c.per_user_limit == null ? '' : String(c.per_user_limit),
      starts_at: asDateTimeInput(c.starts_at), expires_at: asDateTimeInput(c.expires_at),
      is_active: c.is_active ? 1 : 0,
    });
    setErrors({});
    setModal({ mode: 'edit', coupon: c });
  };

  const validate = () => {
    const next = {};
    if (!form.code.trim()) next.code = 'Coupon code is required.';
    if (!form.discount_value || Number(form.discount_value) <= 0) next.discount_value = 'Enter a value greater than zero.';
    if (form.discount_type === 'percentage' && Number(form.discount_value) > 100) next.discount_value = 'Percentage cannot exceed 100.';
    if (Number(form.min_order_amount || 0) < 0) next.min_order_amount = 'Cannot be negative.';
    if (form.starts_at && form.expires_at && new Date(form.expires_at) <= new Date(form.starts_at)) {
      next.expires_at = 'Expiry must be after the start date.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      if (modal.mode === 'create') {
        const res = await couponApi.create(buildPayload(form, { forceActive: true }));
        toast.success(res.message || 'Coupon created.');
      } else {
        const res = await couponApi.update(modal.coupon.id, buildPayload(form));
        toast.success(res.message || 'Coupon updated.');
      }
      setModal(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const toggle = (c) => {
    setConfirmTarget({ coupon: c, type: c.is_active ? 'deactivate' : 'activate' });
  };

  const confirmAction = async () => {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      const { coupon, type } = confirmTarget;
      if (type === 'delete') {
        const res = await couponApi.remove(coupon.id);
        toast.success(res.message || 'Coupon deleted.');
      } else {
        const res = await couponApi.update(coupon.id, { is_active: type === 'activate' ? 1 : 0 });
        toast.success(res.message || (type === 'activate' ? 'Coupon activated.' : 'Coupon deactivated.'));
      }
      setConfirmTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not update coupon.');
    } finally {
      setSaving(false);
    }
  };

  const activeCount = rows.filter((c) => c.is_active).length;

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />Operations</span>
          <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">Coupons</h1>
          <p className="mt-1 text-sm text-navy-600/70">Create and manage discount codes for your customers.</p>
        </div>
        <button className="btn-primary btn-sm self-start" onClick={openCreate}><Plus size={15} /> New coupon</button>
      </div>

      <div className="mb-5"><Alert type="info">
        <strong>{activeCount}</strong> active coupon{activeCount === 1 ? '' : 's'}. All amounts are in Sri Lankan Rupees (LKR).
        New coupons are created as active and can be paused at any time.
      </Alert></div>

      <div className="card overflow-hidden">
        {loading ? <Loader label="Loading coupons…" /> : rows.length === 0 ? (
          <div className="p-5"><EmptyState icon={TicketPercent} title="No coupons yet" description="Create a discount code to run a promotion." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-900/8 bg-cream-100/70 text-[11px] font-bold uppercase tracking-wider text-navy-600/60">
                  <th className="px-5 py-3">Code</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3 text-right">Min order</th>
                  <th className="px-4 py-3 text-right">Max discount</th>
                  <th className="px-4 py-3 text-center">Usage</th>
                  <th className="px-4 py-3">Valid until</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/5">
                {rows.map((c) => (
                  <tr key={c.id} className="transition hover:bg-cream-100/50">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg border border-gold-400/50 bg-gold-50 px-2 py-1 font-mono text-xs font-bold tracking-wider text-gold-700">{c.code}</span>
                        <button
                          className="rounded-lg p-1.5 text-navy-600/50 transition hover:bg-navy-900/5 hover:text-gold-600"
                          title="Copy code"
                          onClick={() => {
                            if (navigator.clipboard?.writeText) {
                              navigator.clipboard.writeText(c.code).then(
                                () => toast.success('Coupon code copied.'),
                                () => toast.error('Could not copy code.'),
                              );
                            } else {
                              toast.error('Clipboard is not available in this browser.');
                            }
                          }}
                        ><Copy size={13} /></button>
                      </div>
                      <p className="mt-1 max-w-[240px] truncate text-xs text-navy-600/65">{c.description || '—'}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-navy-900">
                      {c.discount_type === 'percentage' ? `${c.discount_value}%` : money(c.discount_value)}
                      <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-wider text-navy-600/50">{c.discount_type}</span>
                    </td>
                    <td className="px-4 py-3 text-right text-navy-700">{money(c.min_order_amount)}</td>
                    <td className="px-4 py-3 text-right text-navy-700">{c.max_discount != null ? money(c.max_discount) : '—'}</td>
                    <td className="px-4 py-3 text-center text-xs text-navy-700">
                      <span className="inline-flex items-center gap-1"><Users size={13} className="text-gold-600" />{c.used_count ?? 0}</span>
                      <span className="mt-0.5 block text-[10px] text-navy-600/50">
                        {c.usage_limit != null ? `of ${c.usage_limit}` : 'unlimited'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-navy-600/75">
                      <span className="flex items-center gap-1"><CalendarDays size={12} />{c.expires_at ? formatDateTime(c.expires_at) : 'No expiry'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge ${c.is_active ? 'badge-green' : 'badge-gray'}`}>{c.is_active ? 'Active' : 'Inactive'}</span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button className="btn-ghost btn-sm" onClick={() => openEdit(c)} title="Edit coupon"><Pencil size={14} /> <span className="hidden xl:inline">Edit</span></button>
                        <button
                          className="btn-ghost btn-sm"
                          disabled={saving}
                          onClick={() => toggle(c)}
                          title={c.is_active ? 'Deactivate coupon' : 'Activate coupon'}
                        >
                          {c.is_active ? <ToggleRight size={15} className="text-emerald-600" /> : <ToggleLeft size={15} />}
                          <span className="hidden xl:inline">{c.is_active ? 'Pause' : 'Activate'}</span>
                        </button>
                        <button className="btn-ghost btn-sm text-red-600" onClick={() => setConfirmTarget({ coupon: c, type: 'delete' })} title="Delete coupon"><Trash2 size={14} /> <span className="hidden xl:inline">Delete</span></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={Boolean(modal)} onClose={() => setModal(null)} title={modal?.mode === 'edit' ? 'Edit coupon' : 'Create coupon'} size="lg">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Coupon code" required error={errors.code}>
              <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="E.G. RAMADAN10" />
            </Field>
            <Field label="Discount type" required>
              <Select value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })}>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed amount (LKR)</option>
              </Select>
            </Field>
          </div>
          <Field label="Description">
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. 10% off your first order" className="min-h-[70px]" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={form.discount_type === 'percentage' ? 'Discount percentage' : 'Discount amount (LKR)'} required error={errors.discount_value}>
              <Input type="number" min="0" step="0.01" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} placeholder={form.discount_type === 'percentage' ? '10' : '500'} />
            </Field>
            <Field label="Minimum order amount (LKR)" error={errors.min_order_amount}>
              <Input type="number" min="0" step="0.01" value={form.min_order_amount} onChange={(e) => setForm({ ...form, min_order_amount: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Maximum discount (LKR)" hint="Optional cap for percentage discounts.">
              <Input type="number" min="0" step="0.01" value={form.max_discount} onChange={(e) => setForm({ ...form, max_discount: e.target.value })} placeholder="No cap" />
            </Field>
            <Field label="Total usage limit" hint="Leave blank for unlimited uses.">
              <Input type="number" min="0" step="1" value={form.usage_limit} onChange={(e) => setForm({ ...form, usage_limit: e.target.value })} placeholder="Unlimited" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Per-user limit" hint="Leave blank for no per-user limit.">
              <Input type="number" min="0" step="1" value={form.per_user_limit} onChange={(e) => setForm({ ...form, per_user_limit: e.target.value })} placeholder="No limit" />
            </Field>
            <Field label="Status">
              <Select value={form.is_active} onChange={(e) => setForm({ ...form, is_active: Number(e.target.value) })}>
                <option value={1}>Active</option>
                <option value={0}>Inactive</option>
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts at">
              <Input type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
            </Field>
            <Field label="Expires at" error={errors.expires_at}>
              <Input type="datetime-local" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end gap-3 border-t border-navy-900/8 pt-4">
            <button type="button" className="btn-ghost btn-sm" onClick={() => setModal(null)}>Cancel</button>
            <button type="submit" className="btn-primary btn-sm" disabled={saving}>{saving ? 'Saving…' : modal.mode === 'edit' ? 'Save changes' : 'Create coupon'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={confirmAction}
        title={confirmTarget?.type === 'delete' ? 'Delete this coupon?' : confirmTarget?.type === 'activate' ? 'Activate this coupon?' : 'Pause this coupon?'}
        message={confirmTarget?.type === 'delete'
          ? `${confirmTarget?.coupon?.code || 'This coupon'} will be permanently removed. Customers will no longer be able to use it.`
          : confirmTarget?.type === 'deactivate'
            ? `${confirmTarget?.coupon?.code || 'This coupon'} will stop working immediately. You can activate it again later.`
            : `${confirmTarget?.coupon?.code || 'This coupon'} will become available to customers again.`}
        confirmLabel={confirmTarget?.type === 'delete' ? 'Delete' : confirmTarget?.type === 'activate' ? 'Activate' : 'Pause'}
        danger={confirmTarget?.type !== 'activate'}
      />
      <span className="sr-only"><RotateCcw size={12} /> Coupon management</span>
    </div>
  );
}
