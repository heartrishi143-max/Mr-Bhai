import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Settings as SettingsIcon, Save, LockKeyhole, MapPinned, Coins,
  Store, Clock3, FileText, RotateCcw, Info,
} from 'lucide-react';
import { adminApi } from '../../api';
import { publishSiteSettings } from '../../hooks/useSiteSettings';
import {
  Field, Input, Textarea, Loader, Alert,
} from '../../components/ui';
import { COUNTRY, CURRENCY, SUPPORTED_DELIVERY_AREAS } from '../../utils/constants';
import { money } from '../../utils/format';

const KEYS = [
  'restaurant_name', 'tagline', 'phone', 'email', 'address', 'opening_hours',
  'about', 'delivery_areas_note', 'min_order_amount', 'delivery_charge',
  'estimated_delivery_minutes', 'favicon_url', 'logo_url',
];
const emptyForm = Object.fromEntries(KEYS.map((k) => [k, '']));

export default function Settings() {
  const [form, setForm] = useState(emptyForm);
  const [original, setOriginal] = useState(emptyForm);
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.settings();
      const payload = res.data || {};
      const settings = payload.settings || {};
      const next = { ...emptyForm };
      KEYS.forEach((k) => { next[k] = settings[k] != null ? String(settings[k]) : ''; });
      setForm(next);
      setOriginal(next);
      setInfo(payload);
    } catch (err) {
      toast.error(err.message || 'Could not load restaurant settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const validate = () => {
    const next = {};
    if (!form.restaurant_name.trim()) next.restaurant_name = 'Restaurant name is required.';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
    ['min_order_amount', 'delivery_charge', 'estimated_delivery_minutes'].forEach((k) => {
      if (form[k] !== '' && (!Number.isFinite(Number(form[k])) || Number(form[k]) < 0)) {
        next[k] = 'Enter a non-negative number.';
      }
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {};
      KEYS.forEach((k) => { payload[k] = form[k]; });
      const res = await adminApi.saveSettings({ settings: payload });
      publishSiteSettings(res.data?.settings || payload);
      toast.success(res.message || 'Restaurant settings saved.');
      setOriginal(form);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const dirty = KEYS.some((k) => form[k] !== original[k]);

  if (loading) {
    return (
      <div>
        <div className="mb-6">
          <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />System</span>
          <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">Restaurant Settings</h1>
        </div>
        <div className="card"><Loader label="Loading settings…" /></div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />System</span>
        <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">Restaurant Settings</h1>
        <p className="mt-1 text-sm text-navy-600/70">Update the details shown across the website, checkout and invoices.</p>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <div className="card flex items-start gap-3 p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-700"><MapPinned size={20} /></span>
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy-600/60">Country <LockKeyhole size={12} /></p>
            <p className="mt-1 font-display text-lg font-bold text-navy-900">{info?.country || COUNTRY}</p>
            <p className="mt-1 text-xs text-navy-600/60">Locked — Mr Bhai operates only in Sri Lanka.</p>
          </div>
        </div>
        <div className="card flex items-start gap-3 p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-800/8 text-navy-700"><Coins size={20} /></span>
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy-600/60">Currency <LockKeyhole size={12} /></p>
            <p className="mt-1 font-display text-lg font-bold text-navy-900">{info?.currency || CURRENCY}</p>
            <p className="mt-1 text-xs text-navy-600/60">Locked — all prices are in Sri Lankan Rupees.</p>
          </div>
        </div>
      </div>

      <div className="mb-6"><Alert type="info" title="Supported delivery areas (locked)">
        {SUPPORTED_DELIVERY_AREAS.map((area, i) => (
          <span key={area}>
            {i > 0 && ' · '}<strong>{area}</strong>
          </span>
        ))}. Orders from other locations cannot be accepted.
      </Alert></div>

      <form onSubmit={submit} className="space-y-6">
        <div className="card p-5 sm:p-6">
          <h2 className="mb-5 flex items-center gap-2 text-sm font-bold text-navy-900"><Store size={16} className="text-gold-600" />Restaurant identity</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Restaurant name" required error={errors.restaurant_name}>
              <Input value={form.restaurant_name} onChange={(e) => set('restaurant_name', e.target.value)} placeholder="Mr Bhai" />
            </Field>
            <Field label="Tagline">
              <Input value={form.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder="Taste of Arabia" />
            </Field>
            <Field label="Phone">
              <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+94 789313861" />
            </Field>
            <Field label="Email" error={errors.email}>
              <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="hello@arabianfood.lk" />
            </Field>
            <Field label="Website logo URL" hint="Paste an image URL (PNG/JPG/SVG). Leave empty for the default Mr Bhai emblem.">
              <div className="flex items-center gap-3">
                <Input value={form.logo_url} onChange={(e) => set('logo_url', e.target.value)} placeholder="https://example.com/logo.png" />
                {form.logo_url && <img src={form.logo_url} alt="Logo preview" className="h-9 max-w-[110px] shrink-0 rounded-lg border border-navy-900/10 object-contain p-1" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
              </div>
            </Field>
            <Field label="Browser tab icon (favicon URL)" hint="Use /favicon.svg for the default Mr Bhai icon, or paste a full image URL.">
              <div className="flex items-center gap-3">
                <Input value={form.favicon_url} onChange={(e) => set('favicon_url', e.target.value)} placeholder="/favicon.svg" />
                {form.favicon_url && <img src={form.favicon_url} alt="Favicon preview" className="h-9 w-9 shrink-0 rounded-lg border border-navy-900/10 object-contain" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
              </div>
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Address">
              <Textarea className="min-h-[80px]" value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Street, city, Sri Lanka" />
            </Field>
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <h2 className="mb-5 flex items-center gap-2 text-sm font-bold text-navy-900"><Clock3 size={16} className="text-gold-600" />Delivery &amp; opening hours</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Opening hours" hint="e.g. Daily 10:00 AM – 11:00 PM">
              <Input value={form.opening_hours} onChange={(e) => set('opening_hours', e.target.value)} placeholder="Daily 10:00 AM – 11:00 PM" />
            </Field>
            <Field label="Estimated delivery (minutes)" error={errors.estimated_delivery_minutes}>
              <Input type="number" min="0" step="1" value={form.estimated_delivery_minutes} onChange={(e) => set('estimated_delivery_minutes', e.target.value)} placeholder="35" />
            </Field>
            <Field label={`Minimum order amount (${CURRENCY})`} error={errors.min_order_amount}>
              <Input type="number" min="0" step="0.01" value={form.min_order_amount} onChange={(e) => set('min_order_amount', e.target.value)} placeholder="500" />
            </Field>
            <Field label={`Delivery charge (${CURRENCY})`} error={errors.delivery_charge} hint={`Currently ${money(form.delivery_charge || 0)}`}>
              <Input type="number" min="0" step="0.01" value={form.delivery_charge} onChange={(e) => set('delivery_charge', e.target.value)} placeholder="250" />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Delivery areas note">
              <Textarea className="min-h-[80px]" value={form.delivery_areas_note} onChange={(e) => set('delivery_areas_note', e.target.value)} placeholder="Delivery available only in the four supported areas." />
            </Field>
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <h2 className="mb-5 flex items-center gap-2 text-sm font-bold text-navy-900"><FileText size={16} className="text-gold-600" />About the restaurant</h2>
          <Field label="About text">
            <Textarea value={form.about} onChange={(e) => set('about', e.target.value)} placeholder="Tell customers about Mr Bhai…" />
          </Field>
        </div>

        <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-xs text-navy-600/60"><Info size={14} className="text-gold-600" />{dirty ? 'You have unsaved changes.' : 'All changes are saved.'}</p>
          <div className="flex gap-3">
            <button
              type="button" className="btn-ghost btn-sm"
              disabled={!dirty || saving}
              onClick={() => { setForm(original); setErrors({}); toast('Changes discarded.'); }}
            ><RotateCcw size={14} /> Reset</button>
            <button type="submit" className="btn-primary btn-sm" disabled={saving || !dirty}>
              {saving ? 'Saving…' : <><Save size={14} /> Save settings</>}
            </button>
          </div>
        </div>
      </form>
      <span className="sr-only"><SettingsIcon size={12} /> Restaurant configuration</span>
    </div>
  );
}
