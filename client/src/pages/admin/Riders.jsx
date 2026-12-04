import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Bike, Plus, Pencil, UserX, UserCheck, Phone, Mail, BadgeCheck,
  PackageCheck, ToggleLeft, ToggleRight, Truck,
} from 'lucide-react';
import { adminApi } from '../../api';
import {
  Modal, ConfirmDialog, Field, Input, Select, Stars, EmptyState, Loader, Alert,
} from '../../components/ui';
import { formatDate, formatDateTime, normalizePhone } from '../../utils/format';

const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VEHICLE_TYPES = ['Motorcycle', 'Scooter', 'Three-wheeler', 'Van', 'Car', 'Other'];
const emptyForm = {
  name: '', phone: '', password: '', email: '', vehicle_type: '',
  vehicle_number: '', license_number: '',
};

export default function Riders() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editForm, setEditForm] = useState({ name: '', vehicle_type: '', vehicle_number: '', is_active: 1, is_available: 1 });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.riders();
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error(err.message || 'Could not load riders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setForm(emptyForm); setErrors({}); setModal({ mode: 'create' }); };
  const openEdit = (r) => {
    setEditForm({
      name: r.name || '', vehicle_type: r.vehicle_type || '',
      vehicle_number: r.vehicle_number || '',
      is_active: r.is_active ? 1 : 0, is_available: r.is_available ? 1 : 0,
    });
    setErrors({});
    setModal({ mode: 'edit', rider: r });
  };

  const validateCreate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Name is required.';
    const phone = normalizePhone(form.phone);
    if (!phone) next.phone = 'Enter a valid Sri Lankan mobile number (e.g. 077 123 4567).';
    if (!PASSWORD_RE.test(form.password)) next.password = 'Use at least 8 characters with a letter and a digit.';
    if (form.email && !EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (!form.vehicle_type) next.vehicle_type = 'Select a vehicle type.';
    if (!form.vehicle_number.trim()) next.vehicle_number = 'Vehicle number is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submitCreate = async (e) => {
    e.preventDefault();
    if (!validateCreate()) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(), phone: normalizePhone(form.phone), password: form.password,
        vehicle_type: form.vehicle_type, vehicle_number: form.vehicle_number.trim(),
        license_number: form.license_number.trim(),
      };
      if (form.email.trim()) payload.email = form.email.trim();
      const res = await adminApi.createRider(payload);
      toast.success(res.message || 'Rider created.');
      setModal(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not create rider.');
    } finally {
      setSaving(false);
    }
  };

  const submitEdit = async (e) => {
    e.preventDefault();
    if (!editForm.name.trim()) { setErrors({ name: 'Name is required.' }); return; }
    if (!editForm.vehicle_number.trim()) { setErrors({ vehicle_number: 'Vehicle number is required.' }); return; }
    setSaving(true);
    try {
      const res = await adminApi.updateRider(modal.rider.id, {
        name: editForm.name.trim(), vehicle_type: editForm.vehicle_type,
        vehicle_number: editForm.vehicle_number.trim(),
        is_active: Number(editForm.is_active), is_available: Number(editForm.is_available),
      });
      toast.success(res.message || 'Rider updated.');
      setModal(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not update rider.');
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailability = async (rider) => {
    setSaving(true);
    try {
      const res = await adminApi.updateRider(rider.id, { is_available: rider.is_available ? 0 : 1 });
      toast.success(res.message || (rider.is_available ? 'Rider marked unavailable.' : 'Rider is now available.'));
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not change availability.');
    } finally {
      setSaving(false);
    }
  };

  const doDeactivate = async () => {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      const res = await adminApi.deactivateRider(confirmTarget.id);
      toast.success(res.message || 'Rider deactivated.');
      setConfirmTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not deactivate rider.');
    } finally {
      setSaving(false);
    }
  };

  const activeCount = rows.filter((r) => r.is_available && r.is_active).length;

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />People</span>
          <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">Delivery Riders</h1>
          <p className="mt-1 text-sm text-navy-600/70">Manage rider accounts, vehicles and delivery availability.</p>
        </div>
        <button className="btn-primary btn-sm self-start" onClick={openCreate}><Plus size={15} /> Add rider</button>
      </div>

      <div className="mb-5"><Alert type="info">
        <strong>{activeCount}</strong> rider{activeCount === 1 ? '' : 's'} currently available for delivery. Phone numbers are stored in Sri Lankan <strong>+94</strong> format.
      </Alert></div>

      <div className="card overflow-hidden">
        {loading ? <Loader label="Loading riders…" /> : rows.length === 0 ? (
          <div className="p-5"><EmptyState icon={Bike} title="No riders yet" description="Add a rider to start assigning deliveries." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-900/8 bg-cream-100/70 text-[11px] font-bold uppercase tracking-wider text-navy-600/60">
                  <th className="px-5 py-3">Rider</th>
                  <th className="px-4 py-3">Vehicle</th>
                  <th className="px-4 py-3">Rating</th>
                  <th className="px-4 py-3 text-center">Delivered</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Availability</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/5">
                {rows.map((r) => (
                  <tr key={r.id} className="transition hover:bg-cream-100/50">
                    <td className="px-5 py-3">
                      <p className="font-bold text-navy-900">{r.name || '—'}</p>
                      <p className="mt-1 flex items-center gap-1 text-xs text-navy-600/70"><Phone size={12} />{r.phone || '—'}</p>
                      {r.email && <p className="mt-0.5 flex items-center gap-1 text-xs text-navy-600/60"><Mail size={12} />{r.email}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-navy-700">
                      <span className="flex items-center gap-1 font-semibold"><Truck size={13} className="text-gold-600" />{r.vehicle_type || '—'}</span>
                      <span className="mt-1 block font-mono text-[11px] text-navy-600/70">{r.vehicle_number || '—'}</span>
                    </td>
                    <td className="px-4 py-3"><Stars value={r.rating} showValue /></td>
                    <td className="px-4 py-3 text-center font-semibold text-navy-800">
                      <span className="inline-flex items-center gap-1"><PackageCheck size={14} className="text-emerald-600" />{r.delivered_count ?? 0}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge ${r.is_active || r.account_active ? 'badge-green' : 'badge-gray'}`}>
                        {r.is_active || r.account_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        className={`badge ${r.is_available ? 'badge-green' : 'badge-gray'} transition hover:opacity-80`}
                        disabled={saving}
                        onClick={() => toggleAvailability(r)}
                        title="Toggle availability"
                      >
                        {r.is_available ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                        {r.is_available ? 'Available' : 'Unavailable'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs text-navy-600/75">
                      {formatDate(r.created_at)}
                      <span className="mt-0.5 block text-[10px] text-navy-600/45">{formatDateTime(r.last_login_at)}</span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button className="btn-ghost btn-sm" onClick={() => openEdit(r)} title="Edit rider"><Pencil size={14} /> <span className="hidden xl:inline">Edit</span></button>
                        <button className="btn-ghost btn-sm text-red-600" disabled={saving} onClick={() => setConfirmTarget(r)} title="Deactivate rider"><UserX size={14} /> <span className="hidden xl:inline">Deactivate</span></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modal?.mode === 'create'} onClose={() => setModal(null)} title="Add a delivery rider">
        <form onSubmit={submitCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required error={errors.name}>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Sunil Fernando" />
            </Field>
            <Field label="Mobile number" required error={errors.phone} hint="Sri Lankan number: 077 123 4567 or +94 77 123 4567">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="077 123 4567" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Password" required error={errors.password} hint="At least 8 characters, with a letter and a digit.">
              <Input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
            </Field>
            <Field label="Email (optional)" error={errors.email}>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="rider@arabianfood.lk" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vehicle type" required error={errors.vehicle_type}>
              <Select value={form.vehicle_type} onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}>
                <option value="">Select vehicle</option>
                {VEHICLE_TYPES.map((v) => <option key={v} value={v}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Vehicle number" required error={errors.vehicle_number}>
              <Input value={form.vehicle_number} onChange={(e) => setForm({ ...form, vehicle_number: e.target.value })} placeholder="e.g. 64 Sri 1234" />
            </Field>
          </div>
          <Field label="License number">
            <Input value={form.license_number} onChange={(e) => setForm({ ...form, license_number: e.target.value })} placeholder="Driving license number" />
          </Field>
          <div className="flex justify-end gap-3 border-t border-navy-900/8 pt-4">
            <button type="button" className="btn-ghost btn-sm" onClick={() => setModal(null)}>Cancel</button>
            <button type="submit" className="btn-primary btn-sm" disabled={saving}>{saving ? 'Creating…' : 'Create rider'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={modal?.mode === 'edit'} onClose={() => setModal(null)} title="Edit delivery rider">
        <form onSubmit={submitEdit} className="space-y-4">
          <Field label="Full name" required error={errors.name}>
            <Input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vehicle type">
              <Select value={editForm.vehicle_type} onChange={(e) => setEditForm({ ...editForm, vehicle_type: e.target.value })}>
                <option value="">Select vehicle</option>
                {VEHICLE_TYPES.map((v) => <option key={v} value={v}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Vehicle number" required error={errors.vehicle_number}>
              <Input value={editForm.vehicle_number} onChange={(e) => setEditForm({ ...editForm, vehicle_number: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Account status">
              <Select value={editForm.is_active} onChange={(e) => setEditForm({ ...editForm, is_active: Number(e.target.value) })}>
                <option value={1}>Active</option>
                <option value={0}>Inactive</option>
              </Select>
            </Field>
            <Field label="Delivery availability">
              <Select value={editForm.is_available} onChange={(e) => setEditForm({ ...editForm, is_available: Number(e.target.value) })}>
                <option value={1}>Available</option>
                <option value={0}>Unavailable</option>
              </Select>
            </Field>
          </div>
          <div className="flex justify-end gap-3 border-t border-navy-900/8 pt-4">
            <button type="button" className="btn-ghost btn-sm" onClick={() => setModal(null)}>Cancel</button>
            <button type="submit" className="btn-primary btn-sm" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={doDeactivate}
        title="Deactivate rider?"
        message={`${confirmTarget?.name || 'This rider'} will no longer be able to accept deliveries. Past delivery records are kept.`}
        confirmLabel="Deactivate"
        danger
      />
      <span className="sr-only"><BadgeCheck size={12} /> Rider management</span>
    </div>
  );
}
