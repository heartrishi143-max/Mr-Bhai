import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ReceiptText, MapPin, Phone, Clock3, CheckCircle2, XCircle, Truck, Star, PackageCheck, Navigation, Radio } from 'lucide-react';
import toast from 'react-hot-toast';
import { orderApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { Loader, EmptyState, StatusBadge, Modal, Field, Textarea, Select } from '../components/ui';
import LiveMap from '../components/LiveMap';
import { useLiveLocation } from '../hooks/useLiveLocation';
import { money, formatDateTime, timeAgo } from '../utils/format';
import { ORDER_STEPS } from '../utils/constants';

export default function OrderDetail() {
  const { key } = useParams();
  const { isAuthenticated } = useAuth();
  const order = useAsync(() => orderApi.get(key), [key]);
  const track = useAsync(() => orderApi.tracking(key), [key]);
  const { subscribeOrder, unsubscribeOrder, onOrderEvent } = useNotifications();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [review, setReview] = useState({ rating: 5, comment: '' });
  const [busy, setBusy] = useState(false);
  const [locations, setLocations] = useState({ rider: null, customer: null });
  const live = useLiveLocation({ role: 'customer', orderId: order.data?.id, orderKey: key });

  const loadLocations = useCallback(async () => {
    try {
      const res = await orderApi.locations(key);
      setLocations({ rider: res.data?.rider || null, customer: res.data?.customer || null });
    } catch { /* live updates will fill this in */ }
  }, [key]);

  useEffect(() => {
    subscribeOrder(key);
    loadLocations();
    const off = onOrderEvent((event, payload) => {
      if (event === 'delivery:location' || event === 'customer:location') {
        setLocations((prev) => ({ ...prev, [payload?.kind]: payload }));
      } else {
        order.reload(); track.reload();
      }
    });
    return () => { unsubscribeOrder(key); off(); };
  }, [key, subscribeOrder, unsubscribeOrder, onOrderEvent, loadLocations]);

  const o = order.data;
  const t = track.data;
  const current = o ? ORDER_STEPS.indexOf(o.status) : -1;
  const terminal = o && (o.status === 'Delivered' || o.status === 'Cancelled');

  const cancel = async () => {
    setBusy(true);
    try { await orderApi.cancel(o.id, reason); toast.success('Order cancelled'); setCancelOpen(false); order.reload(); track.reload(); }
    catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };
  const submitReview = async () => {
    if (!review.comment.trim()) return toast.error('Please write a short comment');
    setBusy(true);
    try {
      await orderApi.review(o.id, { rating: Number(review.rating), comment: review.comment.trim() });
      toast.success('Thank you for your review!'); setReviewOpen(false); setReview({ rating: 5, comment: '' });
    } catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  if (order.loading) return <div className="container-af py-16"><Loader label="Fetching your order…" /></div>;
  if (order.error || !o) return <div className="container-af py-16"><EmptyState title="Order not found" description={order.error || 'This order does not exist.'} action={<Link to="/orders" className="btn-primary btn-sm">My orders</Link>} /></div>;

  return (
    <div className="container-af py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link to={isAuthenticated ? '/orders' : '/'} className="inline-flex items-center gap-2 text-xs font-bold text-navy-600 hover:text-gold-600"><ArrowLeft size={15} /> {isAuthenticated ? 'My orders' : 'Home'}</Link>
        <a href={orderApi.invoiceUrl(o.order_number)} target="_blank" rel="noreferrer" className="btn-outline btn-sm"><ReceiptText size={14} /> Print invoice</a>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="eyebrow">Order details</span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">{o.order_number}</h1>
          <p className="mt-2 text-xs text-navy-600/60">Placed {formatDateTime(o.created_at)} · {timeAgo(o.created_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2"><StatusBadge status={o.status} /><StatusBadge status={o.payment_status} /></div>
      </div>

      {o.estimated_delivery_at && (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-700"><Truck size={19} /></span>
          <div><p className="text-xs font-bold text-emerald-900">Estimated delivery</p><p className="text-sm font-semibold text-emerald-800">{formatDateTime(o.estimated_delivery_at)}</p></div>
        </div>
      )}

      {/* LIVE LOCATION */}
      <section className="card mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-navy-900"><Radio size={18} className="text-gold-600" /> Live delivery tracking</h2>
            <p className="mt-1 text-xs text-navy-600/60">See your rider on the map. Share your own location so they can find your house easily.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => (live.sharing ? live.stop() : live.start())}
              className={live.sharing ? 'btn-danger btn-sm' : 'btn-primary btn-sm'}
              disabled={!live.connected || !o.id || ['Delivered', 'Cancelled'].includes(o.status)}
            >
              <Navigation size={14} /> {live.sharing ? 'Stop sharing' : 'Share my location'}
            </button>
          </div>
        </div>
        <div className="mt-4">
          <LiveMap
            points={[
              ...(locations.rider ? [{ ...locations.rider, label: 'Rider' }] : []),
              ...(locations.customer ? [{ ...locations.customer, label: 'You' }] : []),
            ]}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px]">
          <span className={`badge ${live.sharing ? 'badge-green' : 'badge-gray'}`}>{live.sharing ? 'Sharing your GPS' : 'Not sharing'}</span>
          <span className={`badge ${locations.rider ? 'badge-green' : 'badge-gray'}`}>{locations.rider ? 'Rider location live' : 'Rider has not shared yet'}</span>
          {live.error && <span className="font-semibold text-red-600">{live.error}</span>}
        </div>
      </section>

      {/* TIMELINE */}
      <section className="card mt-8 p-6">
        <h2 className="font-display text-xl font-bold text-navy-900">Order status</h2>
        {o.status === 'Cancelled' && <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-red-600"><XCircle size={16} /> This order was cancelled.</p>}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {ORDER_STEPS.map((step, i) => {
            const done = i <= current;
            const active = i === current;
            return (
              <div key={step} className={`relative flex flex-col items-center rounded-xl border p-3 text-center ${active ? 'border-gold-400 bg-gold-50' : done ? 'border-emerald-200 bg-emerald-50/50' : 'border-navy-900/8 bg-cream-50'}`}>
                <span className={`grid h-8 w-8 place-items-center rounded-full ${done ? 'bg-emerald-500 text-white' : 'bg-navy-900/8 text-navy-600/50'}`}>
                  {done ? <CheckCircle2 size={17} /> : <span className="text-xs font-bold">{i + 1}</span>}
                </span>
                <p className={`mt-2 text-[11px] font-bold leading-tight ${done ? 'text-navy-900' : 'text-navy-600/50'}`}>{step}</p>
              </div>
            );
          })}
        </div>
        {t?.history?.length > 0 && (
          <div className="mt-6 border-t border-navy-900/8 pt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-navy-600/60">Status history</p>
            <div className="mt-3 space-y-2">
              {t.history.map((h) => <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className="font-semibold text-navy-800">{h.status}{h.note ? ` — ${h.note}` : ''}</span><span className="text-navy-600/50">{formatDateTime(h.created_at)}</span></div>)}
            </div>
          </div>
        )}
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="font-display text-xl font-bold text-navy-900">Items</h2>
            <div className="mt-4 divide-y divide-navy-900/5">
              {o.items?.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div><p className="text-sm font-bold text-navy-900">{item.food_name}</p><p className="text-xs text-navy-600/60">{item.quantity} × {money(item.unit_price)}</p></div>
                  <span className="font-bold text-navy-900">{money(item.subtotal)}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-navy-900"><MapPin size={18} className="text-gold-600" /> Delivery address</h2>
            <div className="mt-4 text-sm leading-relaxed text-navy-700">
              <p className="font-bold text-navy-900">{o.customer_name}</p>
              <p className="mt-1 flex items-center gap-2 text-xs"><Phone size={13} className="text-gold-600" /> {o.customer_phone}</p>
              <p className="mt-3">No. {o.house_number}, {o.street_name}</p>
              <p>{o.town}{o.city ? `, ${o.city}` : ''}</p>
              <p className="font-semibold text-gold-700">{o.delivery_area}, Sri Lanka</p>
              <p className="mt-1 text-xs text-navy-600/60">Near {o.nearby_landmark}</p>
              {o.delivery_instructions && <p className="mt-2 rounded-lg bg-cream-100 p-3 text-xs italic">“{o.delivery_instructions}”</p>}
            </div>
          </section>
        </div>

        <aside className="h-fit space-y-4 lg:sticky lg:top-24">
          <section className="card p-6">
            <h2 className="font-display text-xl font-bold text-navy-900">Bill summary</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-navy-600">Subtotal</span><span>{money(o.subtotal)}</span></div>
              {Number(o.discount_amount) > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>− {money(o.discount_amount)}</span></div>}
              <div className="flex justify-between"><span className="text-navy-600">Delivery</span><span>{money(o.delivery_charge)}</span></div>
              {Number(o.tax_amount) > 0 && <div className="flex justify-between"><span className="text-navy-600">Tax</span><span>{money(o.tax_amount)}</span></div>}
              <div className="flex justify-between border-t border-navy-900/10 pt-3 font-display text-lg font-bold text-navy-900"><span>Total</span><span className="text-gold-600">{money(o.total_amount)}</span></div>
            </div>
            <div className="mt-5 border-t border-navy-900/8 pt-4 text-xs text-navy-600/70">
              <p><strong>Payment:</strong> {o.payment_method} · {o.payment_status}</p>
              <p className="mt-1"><strong>Currency:</strong> {o.currency}</p>
              {o.coupon_code && <p className="mt-1"><strong>Coupon:</strong> {o.coupon_code}</p>}
            </div>
          </section>

          {isAuthenticated && !terminal && (
            <button onClick={() => setCancelOpen(true)} className="btn-danger btn-sm w-full">Cancel order</button>
          )}
          {isAuthenticated && o.status === 'Delivered' && (
            <button onClick={() => setReviewOpen(true)} className="btn-outline btn-sm w-full"><Star size={14} /> Leave a review</button>
          )}
          {o.assignments?.length > 0 && (
            <div className="card p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-navy-600/60">Delivery assignment</p>
              {o.assignments.map((a) => <p key={a.id} className="mt-2 text-xs text-navy-700">Status: <strong>{a.status}</strong> · Assigned {formatDateTime(a.assigned_at)}</p>)}
            </div>
          )}
          <Link to="/menu" className="btn-navy btn-sm w-full"><PackageCheck size={14} /> Order again</Link>
        </aside>
      </div>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this order?" size="sm">
        <p className="text-sm text-navy-600/75">Cancellation is only possible before the order is out for delivery. Please tell us why (optional).</p>
        <Field label="Reason" className="mt-4"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional reason" /></Field>
        <div className="mt-5 flex justify-end gap-2"><button onClick={() => setCancelOpen(false)} className="btn-ghost">Keep order</button><button onClick={cancel} disabled={busy} className="btn-danger">Cancel order</button></div>
      </Modal>

      <Modal open={reviewOpen} onClose={() => setReviewOpen(false)} title="Review your order">
        <div className="space-y-4">
          <Field label="Rating"><Select value={review.rating} onChange={(e) => setReview((r) => ({ ...r, rating: e.target.value }))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}</Select></Field>
          <Field label="Your comment"><Textarea value={review.comment} onChange={(e) => setReview((r) => ({ ...r, comment: e.target.value }))} placeholder="How was your meal?" maxLength={1000} /></Field>
          <div className="flex justify-end gap-2"><button onClick={() => setReviewOpen(false)} className="btn-ghost">Cancel</button><button onClick={submitReview} disabled={busy} className="btn-primary">Submit review</button></div>
        </div>
      </Modal>
    </div>
  );
}
