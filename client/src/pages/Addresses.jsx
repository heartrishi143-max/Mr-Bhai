import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MapPin, Plus, Pencil, Trash2, Star, Phone } from 'lucide-react';
import toast from 'react-hot-toast';
import { addressApi, areasApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/AuthContext';
import { Field, Input, Select, Textarea, Modal, ConfirmDialog, EmptyState, Loader, AreaNotice } from '../components/ui';
import { isValidPhone } from '../utils/format';
import { SUPPORTED_DELIVERY_AREAS } from '../utils/constants';

const EMPTY = { label: 'Home', recipientName: '', phone: '', deliveryArea: '', houseNumber: '', streetName: '', town: '', city: '', nearbyLandmark: '', deliveryInstructions: '', isDefault: false };

export default function Addresses() {
  const { user, addresses, refreshMe } = useAuth();
  const areas = useAsync(() => areasApi.list(), []);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  const options = (areas.data || []).filter((a) => Number(a.is_active) === 1).map((a) => a.name);
  const areaOptions = options.length ? options : SUPPORTED_DELIVERY_AREAS;

  const open = (address) => {
    setForm(address ? {
      label: address.label || 'Home', recipientName: address.recipient_name || '', phone: address.phone || '',
      deliveryArea: address.delivery_area || '', houseNumber: address.house_number || '', streetName: address.street_name || '',
      town: address.town || '', city: address.city || '', nearbyLandmark: address.nearby_landmark || '',
      deliveryInstructions: address.delivery_instructions || '', isDefault: Number(address.is_default) === 1,
    } : { ...EMPTY, recipientName: user?.name || '', phone: user?.phone || '' });
    setEditing(address || { id: null });
  };
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    if (!form.recipientName.trim()) return toast.error('Recipient name is required');
    if (!isValidPhone(form.phone)) return toast.error('Enter a valid Sri Lankan mobile number');
    if (!SUPPORTED_DELIVERY_AREAS.includes(form.deliveryArea)) return toast.error('Select one of the four supported delivery areas');
    if (!form.houseNumber.trim() || !form.streetName.trim() || !form.nearbyLandmark.trim()) return toast.error('House number, street and landmark are required');
    setBusy(true);
    try {
      const payload = {
        label: form.label.trim() || 'Home',
        recipientName: form.recipientName.trim(), phone: form.phone.trim(), deliveryArea: form.deliveryArea,
        houseNumber: form.houseNumber.trim(), streetName: form.streetName.trim(), town: form.town.trim() || undefined,
        city: form.city.trim() || form.town.trim() || undefined, nearbyLandmark: form.nearbyLandmark.trim(),
        deliveryInstructions: form.deliveryInstructions.trim() || undefined, isDefault: form.isDefault,
      };
      if (editing.id) await addressApi.update(editing.id, payload);
      else await addressApi.create(payload);
      toast.success(editing.id ? 'Address updated' : 'Address added');
      setEditing(null);
      await refreshMe();
    } catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  const makeDefault = async (id) => {
    try { await addressApi.setDefault(id); toast.success('Default address updated'); await refreshMe(); }
    catch (err) { toast.error(err.message); }
  };
  const remove = async (id) => {
    try { await addressApi.remove(id); toast.success('Address removed'); await refreshMe(); }
    catch (err) { toast.error(err.message); }
    finally { setConfirm(null); }
  };

  return (
    <div className="container-af py-12">
      <Link to="/account" className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-navy-600 hover:text-gold-600"><ArrowLeft size={15} /> My account</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><span className="eyebrow">Saved places</span><h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900">Delivery addresses</h1>
          <p className="mt-2 text-sm text-navy-600/70">Save addresses for faster checkout. Only the four supported Sri Lankan areas are accepted.</p></div>
        <button onClick={() => open(null)} className="btn-primary btn-sm"><Plus size={15} /> Add address</button>
      </div>
      <AreaNotice compact className="mt-5 max-w-4xl" />

      {!user ? <Loader /> : addresses.length === 0 ? (
        <div className="mt-8"><EmptyState icon={MapPin} title="No saved addresses" description="Add your delivery address to check out in seconds."
          action={<button onClick={() => open(null)} className="btn-primary btn-sm">Add your first address</button>} /></div>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {addresses.map((a) => (
            <div key={a.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-navy-900">{a.label}
                  {Number(a.is_default) === 1 && <span className="badge-gold ml-2"><Star size={11} /> Default</span>}
                </h2>
                <div className="flex gap-1">
                  <button onClick={() => open(a)} className="rounded-lg p-2 text-navy-600/50 hover:bg-cream-100 hover:text-gold-600" aria-label="Edit"><Pencil size={15} /></button>
                  <button onClick={() => setConfirm(a)} className="rounded-lg p-2 text-navy-600/50 hover:bg-red-50 hover:text-red-600" aria-label="Delete"><Trash2 size={15} /></button>
                </div>
              </div>
              <p className="mt-3 text-sm font-semibold text-navy-800">{a.recipient_name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-navy-600/70"><Phone size={12} /> {a.phone}</p>
              <div className="mt-3 flex-1 rounded-xl bg-cream-50 p-3 text-xs leading-relaxed text-navy-700">
                <p className="font-bold text-gold-700">{a.delivery_area} · Sri Lanka</p>
                <p className="mt-1">No. {a.house_number}, {a.street_name}</p>
                {a.town && <p>{a.town}{a.city && `, ${a.city}`}</p>}
                <p className="mt-1 text-navy-600/60">Near {a.nearby_landmark}</p>
                {a.delivery_instructions && <p className="mt-1 italic text-navy-600/60">“{a.delivery_instructions}”</p>}
              </div>
              {Number(a.is_default) !== 1 && <button onClick={() => makeDefault(a.id)} className="mt-4 text-xs font-bold text-gold-600 hover:underline">Set as default</button>}
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit address' : 'Add address'} size="lg">
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label="Label"><Select value={form.label} onChange={(e) => set('label', e.target.value)}><option>Home</option><option>Work</option><option>Other</option></Select></Field>
          <Field label="Recipient name" required><Input value={form.recipientName} onChange={(e) => set('recipientName', e.target.value)} /></Field>
          <Field label="Phone number" required><Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="077 123 4567" /></Field>
          <Field label="Delivery area" required><Select value={form.deliveryArea} onChange={(e) => set('deliveryArea', e.target.value)}><option value="">— Select area —</option>{areaOptions.map((a) => <option key={a} value={a}>{a}</option>)}</Select></Field>
          <Field label="House number" required><Input value={form.houseNumber} onChange={(e) => set('houseNumber', e.target.value)} placeholder="42/A" /></Field>
          <Field label="Street name" required><Input value={form.streetName} onChange={(e) => set('streetName', e.target.value)} /></Field>
          <Field label="Town"><Input value={form.town} onChange={(e) => set('town', e.target.value)} /></Field>
          <Field label="City"><Input value={form.city} onChange={(e) => set('city', e.target.value)} /></Field>
          <Field label="Nearby landmark" required className="sm:col-span-2"><Input value={form.nearbyLandmark} onChange={(e) => set('nearbyLandmark', e.target.value)} /></Field>
          <Field label="Delivery instructions" className="sm:col-span-2"><Textarea value={form.deliveryInstructions} onChange={(e) => set('deliveryInstructions', e.target.value)} maxLength={500} /></Field>
          <label className="flex items-center gap-2 sm:col-span-2 text-sm font-semibold text-navy-800">
            <input type="checkbox" checked={form.isDefault} onChange={(e) => set('isDefault', e.target.checked)} className="h-4 w-4 accent-[#d99a22]" /> Set as default address
          </label>
          <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" onClick={() => setEditing(null)} className="btn-ghost">Cancel</button><button disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Save address'}</button></div>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(confirm)} onClose={() => setConfirm(null)} onConfirm={() => remove(confirm.id)} title="Delete address?" message="This address will be permanently removed from your profile." confirmLabel="Delete" danger />
    </div>
  );
}
