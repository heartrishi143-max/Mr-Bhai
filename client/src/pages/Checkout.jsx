import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Phone, User, Home, Navigation, Stamp, Info, Banknote, Tag, ShieldCheck, Check, LocateFixed } from 'lucide-react';
import toast from 'react-hot-toast';
import { areasApi, couponApi, orderApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useNotifications } from '../context/NotificationContext';
import { Field, Input, Select, Textarea, Loader, AreaNotice, EmptyState } from '../components/ui';
import { money, normalizePhone, isValidPhone, isSupportedArea, canonicalArea } from '../utils/format';
import { COUNTRY, PAYMENT_METHOD, SUPPORTED_DELIVERY_AREAS, DEFAULT_AREA_FEES, DELIVERY_UNAVAILABLE_MESSAGE } from '../utils/constants';

const EMPTY = {
  customerName: '', customerPhone: '', customerEmail: '',
  deliveryArea: '', houseNumber: '', streetName: '', town: '', city: '',
  nearbyLandmark: '', deliveryInstructions: '',
};

export default function Checkout() {
  const navigate = useNavigate();
  const { user, addresses } = useAuth();
  const { items, subtotal, count, clearCart } = useCart();
  const { subscribeOrder } = useNotifications();
  const areas = useAsync(() => areasApi.list(), []);
  const [form, setForm] = useState(EMPTY);
  const [areaInfo, setAreaInfo] = useState(null);
  const [promo, setPromo] = useState('');
  const [applied, setApplied] = useState(null);
  const [checkingPromo, setCheckingPromo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const areaRows = areas.data || [];
  const activeAreas = areaRows.filter((a) => Number(a.is_active) === 1);
  const options = activeAreas.length ? activeAreas.map((a) => a.name) : SUPPORTED_DELIVERY_AREAS;

  useEffect(() => {
    if (!user) return;
    const addr = addresses.find((a) => Number(a.is_default) === 1) || addresses[0];
    setForm((f) => ({
      ...f,
      customerName: f.customerName || user.name || '',
      customerPhone: f.customerPhone || user.phone || '',
      customerEmail: f.customerEmail || user.email || '',
      deliveryArea: f.deliveryArea || (addr && isSupportedArea(addr.delivery_area) ? addr.delivery_area : ''),
      houseNumber: f.houseNumber || addr?.house_number || '',
      streetName: f.streetName || addr?.street_name || '',
      town: f.town || addr?.town || '',
      city: f.city || addr?.city || addr?.town || '',
      nearbyLandmark: f.nearbyLandmark || addr?.nearby_landmark || '',
      deliveryInstructions: f.deliveryInstructions || addr?.delivery_instructions || '',
    }));
  }, [user, addresses]);

  useEffect(() => {
    const area = canonicalArea(form.deliveryArea);
    if (!area) { setAreaInfo(null); return; }
    let alive = true;
    areasApi.check(area).then((res) => {
      if (!alive) return;
      if (res.data?.available) setAreaInfo(res.data);
      else setAreaInfo({ available: false, message: res.data?.message || DELIVERY_UNAVAILABLE_MESSAGE });
    }).catch(() => {
      if (alive) setAreaInfo({ ...DEFAULT_AREA_FEES[area], available: true, offline: true });
    });
    return () => { alive = false; };
  }, [form.deliveryArea]);

  const charge = Number(areaInfo?.deliveryCharge ?? DEFAULT_AREA_FEES[canonicalArea(form.deliveryArea)]?.delivery_charge ?? 0);
  const minOrder = Number(areaInfo?.minOrderAmount ?? DEFAULT_AREA_FEES[canonicalArea(form.deliveryArea)]?.min_order_amount ?? 0);
  const discount = applied?.valid ? Number(applied.discount || 0) : 0;
  const total = useMemo(() => Math.max(0, Number(subtotal) - discount + charge), [subtotal, discount, charge]);

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error('This device does not support location sharing');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const gps = `GPS ${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)} (±${Math.round(coords.accuracy || 0)}m)`;
        setForm((f) => ({ ...f, deliveryInstructions: `${f.deliveryInstructions.trim() ? `${f.deliveryInstructions.trim()} · ` : ''}${gps}` }));
        toast.success('GPS coordinates added. Please still choose your delivery area below.');
      },
      (err) => toast.error(err.message || 'Could not read your location'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 },
    );
  };

  const applyPromo = async () => {
    if (!promo.trim()) return toast.error('Enter a promo code first');
    setCheckingPromo(true);
    try {
      const res = await couponApi.validate(promo.trim().toUpperCase(), subtotal);
      if (res.data?.valid) { setApplied(res.data); toast.success(res.data.message || 'Promo applied!'); }
      else { setApplied(null); toast.error(res.data?.message || 'Invalid promo code'); }
    } catch (err) { toast.error(err.message); }
    finally { setCheckingPromo(false); }
  };

  const validate = () => {
    const e = {};
    if (form.customerName.trim().length < 2) e.customerName = 'Enter your full name';
    if (!isValidPhone(form.customerPhone)) e.customerPhone = 'Enter a valid Sri Lankan mobile number (e.g. 0771234567 or +94771234567)';
    if (!isSupportedArea(form.deliveryArea)) e.deliveryArea = DELIVERY_UNAVAILABLE_MESSAGE;
    else if (areaInfo?.available === false) e.deliveryArea = areaInfo.message || 'Delivery is disabled for this area';
    if (!form.houseNumber.trim()) e.houseNumber = 'House number is required';
    if (!form.streetName.trim()) e.streetName = 'Street name is required';
    if (!form.town.trim() && !form.city.trim()) e.town = 'Town or city is required';
    if (!form.nearbyLandmark.trim()) e.nearbyLandmark = 'Nearby landmark is required';
    if (!items.length) e.items = 'Your cart is empty';
    if (minOrder && Number(subtotal) < minOrder) e.items = `Minimum order for ${form.deliveryArea} is ${money(minOrder)}`;
    setErrors(e);
    if (Object.keys(e).length) { toast.error('Please check the highlighted fields'); return false; }
    return true;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!validate() || submitting) return;
    setSubmitting(true);
    try {
      const phone = normalizePhone(form.customerPhone);
      const payload = {
        customerName: form.customerName.trim(),
        customerPhone: phone,
        customerEmail: form.customerEmail.trim() || undefined,
        deliveryArea: canonicalArea(form.deliveryArea),
        houseNumber: form.houseNumber.trim(),
        streetName: form.streetName.trim(),
        town: form.town.trim() || undefined,
        city: form.city.trim() || form.town.trim() || undefined,
        nearbyLandmark: form.nearbyLandmark.trim(),
        deliveryInstructions: form.deliveryInstructions.trim() || undefined,
        country: COUNTRY,
        paymentMethod: PAYMENT_METHOD.CASH_ON_DELIVERY,
        couponCode: applied?.valid ? applied.code : undefined,
        notes: undefined,
        items: items.map((i) => ({ foodId: i.food_id, quantity: Number(i.quantity) })),
      };
      const res = await orderApi.create(payload);
      const order = res.data?.order;
      if (order?.order_number) subscribeOrder(order.order_number);

      await clearCart();
      toast.success(`Order placed! ${order?.order_number || ''}`);
      navigate(`/orders/${order?.order_number || order?.id}`, { state: { placed: true } });
    } catch (err) {
      toast.error(err.message || 'Could not place your order');
      if (err.code === 'DELIVERY_AREA_NOT_SUPPORTED' || err.code === 'COUNTRY_NOT_SUPPORTED') navigate('/menu');
    } finally { setSubmitting(false); }
  };

  if (!items.length) return (
    <div className="container-af py-12">
      <EmptyState icon={MapPin} title="Nothing to check out" description="Add dishes to your cart before placing an order."
        action={<Link to="/menu" className="btn-primary">Browse the menu</Link>} />
    </div>
  );

  return (
    <div className="container-af py-12">
      <Link to="/cart" className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-navy-600 hover:text-gold-600"><ArrowLeft size={15} /> Back to cart</Link>
      <span className="eyebrow">Almost there</span>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">Checkout</h1>
      <p className="mt-2 text-sm text-navy-600/70">We deliver only within the four authorized Sri Lankan areas.</p>
      <AreaNotice className="mt-5 max-w-4xl" />

      {areas.loading && <Loader label="Checking delivery areas…" />}

      <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* CUSTOMER */}
          <section className="card p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-navy-900"><User size={18} className="text-gold-600" /> Customer details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required error={errors.customerName}>
                <Input value={form.customerName} onChange={(e) => set('customerName', e.target.value)} placeholder="Your name" />
              </Field>
              <Field label="Phone number" required error={errors.customerPhone} hint="Sri Lankan mobile: 0771234567 or +94771234567">
                <Input value={form.customerPhone} onChange={(e) => set('customerPhone', e.target.value)} placeholder="077 123 4567" inputMode="tel" />
              </Field>
              <Field label="Email (optional)" className="sm:col-span-2">
                <Input type="email" value={form.customerEmail} onChange={(e) => set('customerEmail', e.target.value)} placeholder="you@example.com" />
              </Field>
            </div>
          </section>

          {/* DELIVERY */}
          <section className="card p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-navy-900"><MapPin size={18} className="text-gold-600" /> Delivery address</h2>
            <p className="mt-1 text-xs text-navy-600/60">Sri Lanka only. Unsupported areas cannot place orders.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Delivery area" required error={errors.deliveryArea} className="sm:col-span-2">
                <Select value={form.deliveryArea} onChange={(e) => set('deliveryArea', e.target.value)}>
                  <option value="">— Select your delivery area —</option>
                  {options.map((name) => <option key={name} value={name}>{name}</option>)}
                </Select>
              </Field>
              {form.deliveryArea && (
                <div className={`sm:col-span-2 rounded-xl px-4 py-3 text-xs ${areaInfo?.available === false ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
                  {areaInfo?.available === false ? areaInfo.message : areaInfo ? (
                    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="font-bold">Delivery available</span>
                      <span>Charge: <strong>{money(charge)}</strong></span>
                      <span>Minimum: <strong>{money(minOrder)}</strong></span>
                      <span>ETA: <strong>{areaInfo.estimatedMinutes ?? DEFAULT_AREA_FEES[canonicalArea(form.deliveryArea)]?.estimated_minutes ?? 30} min</strong></span>
                    </span>
                  ) : 'Checking availability…'}
                </div>
              )}
              <button type="button" onClick={useMyLocation} className="btn-outline btn-sm sm:col-span-2 self-start"><LocateFixed size={14} /> Use my current location</button>
              <Field label="House / building number" required error={errors.houseNumber}>
                <Input value={form.houseNumber} onChange={(e) => set('houseNumber', e.target.value)} placeholder="e.g. 42/A" />
              </Field>
              <Field label="Street name" required error={errors.streetName}>
                <Input value={form.streetName} onChange={(e) => set('streetName', e.target.value)} placeholder="e.g. Main Street" />
              </Field>
              <Field label="Town" error={errors.town}>
                <Input value={form.town} onChange={(e) => set('town', e.target.value)} placeholder="e.g. Kekirawa" />
              </Field>
              <Field label="City">
                <Input value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="e.g. Anuradhapura" />
              </Field>
              <Field label="Nearby landmark" required error={errors.nearbyLandmark} className="sm:col-span-2">
                <Input value={form.nearbyLandmark} onChange={(e) => set('nearbyLandmark', e.target.value)} placeholder="e.g. Opposite the mosque / Main bus stop" />
              </Field>
              <Field label="Delivery instructions" className="sm:col-span-2" hint="Optional — gate code, where to leave the order, etc.">
                <Textarea value={form.deliveryInstructions} onChange={(e) => set('deliveryInstructions', e.target.value)} placeholder="Tell our rider how to find you…" maxLength={500} />
              </Field>
            </div>
          </section>

          {/* PAYMENT */}
          <section className="card p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-navy-900"><Banknote size={18} className="text-gold-600" /> Payment method</h2>
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-gold-400 bg-gold-50 p-4 ring-2 ring-gold-200">
              <Banknote size={20} className="text-gold-600" />
              <span>
                <span className="block text-sm font-bold text-navy-900">Cash on Delivery</span>
                <span className="mt-0.5 block text-[11px] text-navy-600/60">Pay the rider in cash when your food arrives</span>
              </span>
              <Check size={16} className="ml-auto text-gold-600" />
            </div>
            <p className="mt-4 flex items-center gap-2 text-[11px] text-navy-600/60"><ShieldCheck size={14} className="text-emerald-600" /> No online card payment. Currency: LKR only.</p>
          </section>
        </div>

        {/* SUMMARY */}
        <aside className="h-fit space-y-4 lg:sticky lg:top-24">
          <div className="card p-6">
            <h2 className="font-display text-xl font-bold text-navy-900">Your order</h2>
            <div className="no-scrollbar mt-4 max-h-64 space-y-3 overflow-y-auto border-b border-navy-900/8 pb-4">
              {items.map((i) => (
                <div key={i.id} className="flex items-center justify-between gap-3 text-xs">
                  <span className="min-w-0 truncate text-navy-700"><strong>{i.quantity}×</strong> {i.food_name}</span>
                  <span className="shrink-0 font-bold text-navy-900">{money(Number(i.effective_price || i.unit_price) * i.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-navy-600">Subtotal</span><span className="font-semibold">{money(subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-navy-600">Delivery ({form.deliveryArea || '—'})</span><span className="font-semibold">{money(charge)}</span></div>
              {discount > 0 && <div className="flex justify-between text-emerald-700"><span>Promo discount</span><span className="font-bold">− {money(discount)}</span></div>}
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-navy-900/10 pt-4">
              <span className="font-display text-lg font-bold text-navy-900">Total</span>
              <span className="font-display text-2xl font-extrabold text-gold-600">{money(total)}</span>
            </div>

            <div className="mt-5">
              <label className="label"><Tag size={13} className="mr-1 inline text-gold-600" /> Promo code</label>
              <div className="flex gap-2">
                <Input value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} placeholder="e.g. WELCOME10" />
                <button type="button" onClick={applyPromo} disabled={checkingPromo} className="btn-navy btn-sm shrink-0">{checkingPromo ? '…' : 'Apply'}</button>
              </div>
              {applied?.valid && <p className="mt-2 text-xs font-semibold text-emerald-700">{applied.code} applied — {applied.message}</p>}
            </div>

            {errors.items && <p className="mt-3 text-xs font-medium text-red-600">{errors.items}</p>}

            <button type="submit" disabled={submitting || areas.loading} className="btn-primary mt-6 w-full btn-lg">
              {submitting ? 'Placing your order…' : `Place order · ${money(total)}`}
            </button>
            <p className="mt-3 flex items-start gap-2 text-[10px] leading-relaxed text-navy-600/60"><Info size={13} className="mt-0.5 shrink-0" /> By placing an order you confirm that your delivery address is within {SUPPORTED_DELIVERY_AREAS.join(', ')}. Orders outside these four areas are rejected.</p>
          </div>
          <div className="card flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold-100 text-gold-600"><Phone size={18} /></span>
            <div><p className="text-xs font-bold text-navy-900">Need help?</p><p className="text-[11px] text-navy-600/60">+94 789313861 · Daily 10–23</p></div>
          </div>
        </aside>
      </form>
    </div>
  );
}
