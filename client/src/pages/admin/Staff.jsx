import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  UserCog, Plus, Pencil, UserX, UserCheck, ShieldCheck, Mail, Phone,
  CalendarDays, Clock3, LockKeyhole,
} from 'lucide-react';
import { adminApi } from '../../api';
import {
  Modal, ConfirmDialog, Field, Input, Select, EmptyState, Loader, Alert,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatDateTime, timeAgo } from '../../utils/format';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
const emptyForm = { name: '', email: '', phone: '', password: '', role: 'staff', is_active: 1 };

export default function Staff() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // { mode: 'create'|'edit', staff }
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.staff();
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error(err.message || 'Could not load staff members.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setForm(emptyForm); setErrors({}); setModal({ mode: 'create' }); };
  const openEdit = (staff) => {
    setForm({
      name: staff.name || '', email: staff.email || '', phone: staff.phone || '',
      password: '', role: staff.role === 'admin' ? 'admin' : 'staff',
      is_active: staff.is_active ? 1 : 0,
    });
    setErrors({});
    setModal({ mode: 'edit', staff });
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Name is required.';
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (form.phone && !/^\+?[\d\s\-()]{7,20}$/.test(form.phone.trim())) next.phone = 'Enter a valid phone number.';
    if (modal?.mode === 'create' && !PASSWORD_RE.test(form.password)) {
      next.password = 'Use at least 8 characters with a letter and a digit.';
    }
    if (form.password && !PASSWORD_RE.test(form.password)) {
      next.password = 'Use at least 8 characters with a letter and a digit.';
    }
    if (!['admin', 'staff'].includes(form.role)) next.role = 'Choose admin or staff.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      if (modal.mode === 'create') {
        const res = await adminApi.createStaff({
          name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(),
          password: form.password, role: form.role,
        });
        toast.success(res.message || 'Staff member created.');
      } else {
        const payload = {
          name: form.name.trim(), role: form.role, is_active: form.is_active ? 1 : 0,
        };
        if (form.password) payload.password = form.password;
        const res = await adminApi.updateStaff(modal.staff.id, payload);
        toast.success(res.message || 'Staff member updated.');
      }
      setModal(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not save staff member.');
    } finally {
      setSaving(false);
    }
  };

  const quickToggle = async (staff) => {
    setSaving(true);
    try {
      const res = await adminApi.updateStaff(staff.id, { is_active: staff.is_active ? 0 : 1 });
      toast.success(res.message || (staff.is_active ? 'Staff member deactivated.' : 'Staff member activated.'));
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not update staff member.');
    } finally {
      setSaving(false);
    }
  };

  const doDeactivate = async () => {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      const res = await adminApi.deactivateStaff(confirmTarget.id);
      toast.success(res.message || 'Staff member deactivated.');
      setConfirmTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not deactivate staff member.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />People</span>
          <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">Staff &amp; Administrators</h1>
          <p className="mt-1 text-sm text-navy-600/70">Manage the team that runs the kitchen, orders and deliveries.</p>
        </div>
        <button className="btn-primary btn-sm self-start" onClick={openCreate}><Plus size={15} /> Add staff</button>
      </div>

      <div className="mb-5"><Alert type="info">
        You are signed in as <strong>{user?.name || 'Administrator'}</strong> ({user?.role || 'admin'}).
        Deactivating an account immediately blocks its access.
      </Alert></div>

      <div className="card overflow-hidden">
        {loading ? <Loader label="Loading staff…" /> : rows.length === 0 ? (
          <div className="p-5"><EmptyState icon={UserCog} title="No staff members" description="Add your first team member to get started." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-900/8 bg-cream-100/70 text-[11px] font-bold uppercase tracking-wider text-navy-600/60">
                  <th className="px-5 py-3">Name</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Last login</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/5">
                {rows.map((s) => {
                  const isMe = user?.id && Number(user.id) === Number(s.id);
                  return (
                    <tr key={s.id} className="transition hover:bg-cream-100/50">
                      <td className="px-5 py-3">
                        <p className="flex items-center gap-2 font-bold text-navy-900">
                          {s.name || '—'}
                          {isMe && <span className="badge-gold !text-[10px]">You</span>}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-navy-600/75">
                        <span className="flex items-center gap-1"><Mail size={12} />{s.email || '—'}</span>
                        {s.phone && <span className="mt-1 flex items-center gap-1"><Phone size={12} />{s.phone}</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`badge ${s.role === 'admin' ? 'badge-gold' : 'badge-blue'}`}>
                          <ShieldCheck size={12} />{s.role || 'staff'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`badge ${s.is_active ? 'badge-green' : 'badge-gray'}`}>{s.is_active ? 'Active' : 'Inactive'}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-navy-600/75"><span className="flex items-center gap-1"><CalendarDays size={12} />{formatDate(s.created_at)}</span></td>
                      <td className="px-4 py-3 text-xs text-navy-600/75">{formatDateTime(s.last_login_at)}<span className="block text-[10px] text-navy-600/45">{timeAgo(s.last_login_at)}</span></td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button className="btn-ghost btn-sm" onClick={() => openEdit(s)} title="Edit staff member"><Pencil size={14} /> <span className="hidden xl:inline">Edit</span></button>
                          {s.is_active ? (
                            <button className="btn-ghost btn-sm text-red-600" disabled={saving || isMe} onClick={() => setConfirmTarget(s)} title="Deactivate"><UserX size={14} /> <span className="hidden xl:inline">Deactivate</span></button>
                          ) : (
                            <button className="btn-outline btn-sm" disabled={saving} onClick={() => quickToggle(s)} title="Activate"><UserCheck size={14} /> <span className="hidden xl:inline">Activate</span></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={Boolean(modal)} onClose={() => setModal(null)} title={modal?.mode === 'edit' ? 'Edit staff member' : 'Add staff member'}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Full name" required error={errors.name}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Kasun Perera" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email address" required error={errors.email}>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="staff@arabianfood.lk" />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+94 77 123 4567" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role" required error={errors.role}>
              <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </Select>
            </Field>
            <Field label={modal?.mode === 'create' ? 'Password' : 'New password (optional)'} required={modal?.mode === 'create'} error={errors.password} hint="At least 8 characters, with a letter and a digit.">
              <Input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
            </Field>
          </div>
          {modal?.mode === 'edit' && (
            <Field label="Account status">
              <Select value={form.is_active} onChange={(e) => setForm({ ...form, is_active: Number(e.target.value) })}>
                <option value={1}>Active</option>
                <option value={0}>Inactive</option>
              </Select>
            </Field>
          )}
          <div className="flex justify-end gap-3 border-t border-navy-900/8 pt-4">
            <button type="button" className="btn-ghost btn-sm" onClick={() => setModal(null)}>Cancel</button>
            <button type="submit" className="btn-primary btn-sm" disabled={saving}>
              {saving ? 'Saving…' : modal?.mode === 'edit' ? 'Save changes' : 'Create staff'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={doDeactivate}
        title="Deactivate staff member?"
        message={`${confirmTarget?.name || 'This account'} will immediately lose access to the admin console. You can reactivate them later from this page.`}
        confirmLabel="Deactivate"
        danger
      />
      {saving && <span className="sr-only"><LockKeyhole size={12} /> Saving…</span>}
    </div>
  );
}
