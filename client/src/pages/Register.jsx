import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, MapPin, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { areasApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import { Field, Input, Select, Logo, AreaNotice } from '../components/ui';
import { isValidPhone } from '../utils/format';
import { COUNTRY, SUPPORTED_DELIVERY_AREAS } from '../utils/constants';

const EMPTY = {
  name: '', email: '', phone: '', password: '', confirm: '', deliveryArea: '',
  houseNumber: '', streetName: '', town: '', city: '', nearbyLandmark: '', deliveryInstructions: '',
};

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const areas = useAsync(() => areasApi.list(), []);
  const [form, setForm] = useState(EMPTY);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  const activeAreas = (areas.data || []).filter((a) => Number(a.is_active) === 1).map((a) => a.name);
  const options = activeAreas.length ? activeAreas : SUPPORTED_DELIVERY_AREAS;
  useEffect(() => { if (!form.deliveryArea && options.length === 1) setForm((f) => ({ ...f, deliveryArea: options[0] })); }, [options]);

  const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setErrors((e) => ({ ...e, [key]: '' })); };

  const submit = async (e) => {
    e.preventDefault();
    const err = {};
    if (form.name.trim().length < 2) err.name = 'Enter your name';
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) err.email = 'Enter a valid email';
    if (!isValidPhone(form.phone)) err.phone = 'Enter a valid Sri Lankan mobile number';
    if (!/(?=.*[A-Za-z])(?=.*\d).{8,}/.test(form.password)) err.password = 'At least 8 characters with a letter and a number';
    if (form.password !== form.confirm) err.confirm = 'Passwords do not match';
    if (!SUPPORTED_DELIVERY_AREAS.includes(form.deliveryArea)) err.deliveryArea = 'Choose one of the four supported areas';
    const hasAddress = [form.houseNumber, form.streetName, form.nearbyLandmark].some((v) => v.trim());
    if (hasAddress) {
      if (!form.houseNumber.trim()) err.houseNumber = 'Required with an address';
      if (!form.streetName.trim()) err.streetName = 'Required with an address';
      if (!form.nearbyLandmark.trim()) err.nearbyLandmark = 'Required with an address';
    }
    setErrors(err);
    if (Object.keys(err).length) return toast.error('Please check the highlighted fields');

    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim() || undefined,
        phone: form.phone.trim(),
        password: form.password,
        country: COUNTRY,
        deliveryArea: form.deliveryArea,
      };
      if (hasAddress) {
        Object.assign(payload, {
          houseNumber: form.houseNumber.trim(),
          streetName: form.streetName.trim(),
          town: form.town.trim() || undefined,
          city: form.city.trim() || form.town.trim() || undefined,
          nearbyLandmark: form.nearbyLandmark.trim(),
          deliveryInstructions: form.deliveryInstructions.trim() || undefined,
        });
      }
      const res = await register(payload);
      toast.success(res.message || 'Welcome to Mr Bhai!');
      navigate('/account', { replace: true });
    } catch (err2) { toast.error(err2.message || 'Registration failed'); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-af py-12">
      <div className="mx-auto max-w-2xl">
        <div className="text-center"><Logo /><span className="mt-6 eyebrow justify-center">Join us</span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">Create your account</h1>
          <p className="mt-2 text-sm text-navy-600/70">Already registered? <Link to="/login" className="link-gold">Log in</Link></p>
        </div>

        <form onSubmit={submit} className="card mt-8 space-y-6 p-6 sm:p-8">
          <AreaNotice compact />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required error={errors.name}><Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Your name" /></Field>
            <Field label="Email (optional)" error={errors.email}><Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" /></Field>
            <Field label="Mobile number" required error={errors.phone} hint="0771234567, +94771234567 or +94 77 123 4567"><Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="077 123 4567" inputMode="tel" /></Field>
            <Field label="Delivery area" required error={errors.deliveryArea}>
              <Select value={form.deliveryArea} onChange={(e) => set('deliveryArea', e.target.value)}>
                <option value="">— Select your area —</option>
                {options.map((a) => <option key={a} value={a}>{a}</option>)}
              </Select>
            </Field>
            <Field label="Password" required error={errors.password}>
              <div className="relative"><Input className="pr-11" type={show ? 'text' : 'password'} value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="Min. 8 chars, letter + number" />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-navy-600/50" aria-label="Toggle password">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            </Field>
            <Field label="Confirm password" required error={errors.confirm}><Input type="password" value={form.confirm} onChange={(e) => set('confirm', e.target.value)} placeholder="Repeat password" /></Field>
          </div>

          <div className="rounded-2xl border border-navy-900/8 bg-cream-50 p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-navy-900"><MapPin size={16} className="text-gold-600" /> Delivery address (optional now)</p>
            <p className="mt-1 text-xs text-navy-600/60">Add it now for faster checkout, or save an address later in your profile. Fields marked * become required if you start filling this section.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="House number" error={errors.houseNumber}><Input value={form.houseNumber} onChange={(e) => set('houseNumber', e.target.value)} placeholder="42/A" /></Field>
              <Field label="Street name" error={errors.streetName}><Input value={form.streetName} onChange={(e) => set('streetName', e.target.value)} placeholder="Main Street" /></Field>
              <Field label="Town"><Input value={form.town} onChange={(e) => set('town', e.target.value)} placeholder="Kekirawa" /></Field>
              <Field label="Nearby landmark" error={errors.nearbyLandmark}><Input value={form.nearbyLandmark} onChange={(e) => set('nearbyLandmark', e.target.value)} placeholder="Opposite the mosque" /></Field>
            </div>
          </div>

          <button type="submit" disabled={busy} className="btn-primary w-full btn-lg">{busy ? 'Creating account…' : <>Create account <ArrowRight size={17} /></>}</button>
          <p className="flex items-center justify-center gap-2 text-center text-[11px] text-navy-600/60"><ShieldCheck size={14} className="text-emerald-600" /> Sri Lanka only · LKR currency · Secure password hashing</p>
        </form>
      </div>
    </div>
  );
}
