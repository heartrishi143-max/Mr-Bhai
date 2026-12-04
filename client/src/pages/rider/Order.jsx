import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  ArrowLeft, Bike, Check, CheckCircle2, Clock3, Info, Loader2, MapPin,
  Navigation, Phone, Receipt, Truck, UserRound,
} from 'lucide-react';

import { orderApi, riderApi } from '../../api';
import { Alert, AreaNotice, Field, Loader, Modal, StatusBadge } from '../../components/ui';
import LiveMap from '../../components/LiveMap';
import { useLiveLocation } from '../../hooks/useLiveLocation';
import { formatDateTime, money } from '../../utils/format';
import { ORDER_STATUS, ORDER_STEPS, SUPPORTED_DELIVERY_AREAS } from '../../utils/constants';
import { useNotifications } from '../../context/NotificationContext';

/* ---------- defensive data helpers ---------- */
const pick = (source, keys, fallback = '') => {
  if (!source || typeof source !== 'object') return fallback;
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return fallback;
};
const norm = (value) => String(value || '').trim().toLowerCase();
const statusOf = (o) => String(pick(o, ['status', 'order_status'], ''));
const assignmentStatusOf = (o) => String(pick(o, ['assignment_status', 'assign_status'], '') || pick(o?.assignment, ['status'], ''));
const isTerminal = (o) => ['delivered', 'cancelled'].includes(norm(statusOf(o)));
const isAccepted = (o) => ['accepted', 'accepted by rider', 'in progress', 'picked up', 'out for delivery'].includes(norm(assignmentStatusOf(o)));

function customerOf(order) {
  const c = (order?.customer && typeof order.customer === 'object')
    ? order.customer
    : (order?.user && typeof order.user === 'object' ? order.user : {});
  return {
    name: pick(order, ['customer_name', 'customerName']) || pick(c, ['name', 'full_name', 'fullName'], 'Customer'),
    phone: pick(order, ['customer_phone', 'customerPhone', 'phone']) || pick(c, ['phone', 'mobile', 'phone_number'], ''),
    email: pick(order, ['customer_email', 'email']) || pick(c, ['email'], ''),
  };
}

function addressOf(order) {
  const a = (order?.address && typeof order.address === 'object') ? order.address : {};
  const raw = typeof order?.address === 'string' ? order.address : (typeof order?.delivery_address === 'string' ? order.delivery_address : '');
  const get = (key) => {
    for (const k of [key, key.replace(/^delivery_/, ''), `delivery_${key}`]) {
      const v = a[k] ?? order?.[k];
      if (v !== undefined && v !== null && String(v).trim()) return String(v).trim();
    }
    return '';
  };
  const parts = [
    get('house_number'), get('street_name'), get('town'),
    get('city'), get('nearby_landmark'), get('delivery_area') || get('area'),
  ].filter(Boolean);
  return {
    parts,
    text: parts.join(', ') || raw || 'Address not provided',
    area: get('delivery_area') || get('area'),
    instructions: String(pick(order, ['delivery_instructions', 'deliveryInstructions', 'instructions'], '')),
  };
}

const itemsOf = (o) => (Array.isArray(o?.items) ? o.items : []);
const itemName = (it) => pick(it, ['name', 'food_name', 'title']) || pick(it?.food, ['name', 'title'], 'Item');
const itemQty = (it) => Number(pick(it, ['quantity', 'qty'], 1)) || 1;
const itemPrice = (it) => Number(pick(it, ['price', 'unit_price', 'unitPrice'], 0)) || 0;
const itemTotal = (it) => {
  const t = pick(it, ['subtotal', 'line_total', 'lineTotal', 'total'], null);
  return t !== null ? (Number(t) || 0) : itemPrice(it) * itemQty(it);
};
const totalOf = (o) => {
  const t = pick(o, ['total', 'total_amount', 'grand_total', 'order_total'], null);
  if (t !== null) return Number(t) || 0;
  return Number(pick(o?.totals, ['total', 'grand_total', 'total_amount', 'amount'], 0)) || 0;
};
const subtotalOf = (o) => {
  const t = pick(o, ['subtotal', 'items_total'], null);
  if (t !== null) return Number(t) || 0;
  const nested = pick(o?.totals, ['subtotal', 'items_total'], null);
  if (nested !== null) return Number(nested) || 0;
  return itemsOf(o).reduce((sum, item) => sum + itemTotal(item), 0);
};
const deliveryFeeOf = (o) => {
  const t = pick(o, ['delivery_fee', 'delivery_charge', 'deliveryFee'], null);
  if (t !== null) return Number(t) || 0;
  return Number(pick(o?.totals, ['delivery_fee', 'delivery_charge'], 0)) || 0;
};
const assignedAt = (o) => pick(o, ['assigned_at'], '') || pick(o?.assignment, ['assigned_at'], '');
const acceptedAt = (o) => pick(o, ['accepted_at'], '') || pick(o?.assignment, ['accepted_at'], '');
const deliveredAt = (o) => pick(o, ['delivered_at'], '') || pick(o?.assignment, ['delivered_at'], '');

function AssignmentBadge({ status }) {
  if (!status) return null;
  const n = norm(status);
  const tone = n.includes('deliver') ? 'bg-orange-100 text-orange-700'
    : ['accepted', 'in progress', 'picked up'].includes(n) ? 'bg-sky-100 text-sky-700'
      : n === 'assigned' ? 'bg-violet-100 text-violet-700'
        : n === 'delivered' ? 'bg-emerald-100 text-emerald-700'
          : 'bg-navy-800/8 text-navy-700';
  return <span className={`badge ${tone}`}>{status}</span>;
}

function BillRow({ label, value, strong = false }) {
  return (
    <div className={`flex items-center justify-between ${strong ? 'font-display text-lg font-bold text-navy-900' : 'text-sm text-navy-600'}`}>
      <span className={strong ? '' : 'font-medium'}>{label}</span>
      <span className={strong ? '' : 'font-semibold text-navy-900'}>{money(value)}</span>
    </div>
  );
}

function TimelineEvent({ label, at }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-navy-600/60">{label}</span>
      <span className={`font-semibold ${at ? 'text-navy-800' : 'text-navy-600/40'}`}>{at ? formatDateTime(at) : '—'}</span>
    </div>
  );
}

export default function Order() {
  const { id } = useParams();
  const { onOrderEvent } = useNotifications();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [note, setNote] = useState('');
  const [customerLocation, setCustomerLocation] = useState(null);
  const live = useLiveLocation({ role: 'rider', orderId: id });

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await riderApi.order(id);
      setOrder(res?.data || null);
      return res;
    } catch (err) {
      if (!silent) setError(err?.message || 'Unable to load this delivery. It may not be assigned to you.');
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  useEffect(() => { setError(''); load(); }, [load]);
  useEffect(() => {
    orderApi.locations(id).then((res) => setCustomerLocation(res.data?.customer || null)).catch(() => {});
  }, [id]);
  useEffect(() => onOrderEvent((event, payload) => {
    if (event === 'customer:location') setCustomerLocation(payload);
    else load({ silent: true });
  }), [load, onOrderEvent]);

  const runAction = async (action, fn, successMessage) => {
    setBusy(action);
    try {
      const res = await fn();
      toast.success(res?.message || successMessage);
      await load({ silent: true });
    } catch (err) {
      toast.error(err?.message || 'Could not update this delivery.');
    } finally {
      setBusy('');
    }
  };

  const confirmDelivered = async () => {
    await runAction('delivered', () => riderApi.delivered(id, note.trim() || undefined), 'Order marked as delivered.');
    setDeliverOpen(false);
    setNote('');
  };

  if (loading) return <Loader full label="Loading delivery details…" />;

  if (error || !order) {
    return (
      <div className="mx-auto max-w-2xl">
        <Alert type="error" title="Unable to open this delivery">
          {error || 'This order is not available. Only orders assigned to you can be opened.'}
        </Alert>
        <Link to="/rider" className="btn-navy mt-5"><ArrowLeft size={16} /> Back to assigned orders</Link>
      </div>
    );
  }

  const customer = customerOf(order);
  const address = addressOf(order);
  const items = itemsOf(order);
  const status = statusOf(order);
  const aStatus = assignmentStatusOf(order);
  const terminal = isTerminal(order);
  const statusIndex = ORDER_STEPS.findIndex((step) => norm(step) === norm(status));
  const assignmentId = pick(order, ['assignment_id'], '') || pick(order?.assignment, ['id'], '');

  return (
    <div>
      <Link to="/rider" className="inline-flex items-center gap-2 text-sm font-semibold text-navy-600 transition hover:text-gold-600">
        <ArrowLeft size={16} /> Back to assigned orders
      </Link>

      <div className="card mt-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="eyebrow"><span className="h-px w-6 bg-gold-500" /> Delivery details</span>
            <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">
              Order #{pick(order, ['order_number', 'orderNumber'], id)}
            </h1>
            <p className="mt-1 text-sm text-navy-600/70">
              Placed {formatDateTime(pick(order, ['created_at', 'placed_at'], ''))}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <StatusBadge status={status || '—'} />
            <AssignmentBadge status={aStatus} />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-navy-900/8 pt-5">
          {norm(aStatus) === 'assigned' && (
            <button className="btn-primary btn-sm" disabled={busy === 'accept'} onClick={() => runAction('accept', () => riderApi.accept(id), 'Delivery accepted.')}>
              {busy === 'accept' ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              Accept delivery
            </button>
          )}

          {isAccepted(order) && !terminal && norm(status) !== 'out for delivery' && (
            <button
              className="btn-navy btn-sm"
              disabled={busy === 'out'}
              onClick={() => runAction('out', () => riderApi.updateStatus(id, ORDER_STATUS.OUT_FOR_DELIVERY, 'Picked up from the restaurant'), 'Order is out for delivery.')}
            >
              {busy === 'out' ? <Loader2 size={15} className="animate-spin" /> : <Truck size={15} />}
              Out for Delivery
            </button>
          )}

          {norm(status) === 'out for delivery' && (
            <button className="btn-navy btn-sm" onClick={() => { setNote(''); setDeliverOpen(true); }}>
              <CheckCircle2 size={15} /> Mark Delivered
            </button>
          )}

          {terminal && (
            <p className="flex items-center gap-2 text-sm font-semibold text-navy-600/60">
              <Check size={15} className="text-emerald-600" /> This delivery is {status.toLowerCase()}.
            </p>
          )}
        </div>
      </div>

      <section className="card mt-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900"><Navigation size={18} className="text-gold-500" /> Live navigation</h2>
            <p className="mt-1 text-xs text-navy-600/60">Share your GPS so the customer can track you. Their location appears here if they share it.</p>
          </div>
          <button
            onClick={() => (live.sharing ? live.stop() : live.start())}
            disabled={!live.connected || terminal}
            className={live.sharing ? 'btn-danger btn-sm' : 'btn-primary btn-sm'}
          >
            <Navigation size={14} /> {live.sharing ? 'Stop sharing' : 'Share my location'}
          </button>
        </div>
        <div className="mt-4">
          <LiveMap
            points={customerLocation ? [{ ...customerLocation, label: 'Customer' }] : []}
            emptyLabel="Customer has not shared a live location yet"
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-[11px]">
          <span className={`badge ${live.sharing ? 'badge-green' : 'badge-gray'}`}>{live.sharing ? 'Your GPS is live' : 'Not sharing'}</span>
          <span className={`badge ${customerLocation ? 'badge-green' : 'badge-gray'}`}>{customerLocation ? 'Customer location received' : 'Waiting for customer'}</span>
          {live.error && <span className="font-semibold text-red-600">{live.error}</span>}
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900"><UserRound size={18} className="text-gold-500" /> Customer</h2>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-navy-600/50">Name</p>
                <p className="mt-1 font-display text-lg font-bold text-navy-900">{customer.name}</p>
                {customer.email && <p className="mt-1 text-xs text-navy-600/60">{customer.email}</p>}
              </div>
              {customer.phone && (
                <a
                  href={`tel:${String(customer.phone).replace(/[^+\d]/g, '')}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-gold-300/60 bg-gold-50 px-4 py-2.5 text-sm font-bold text-gold-700 transition hover:bg-gold-100"
                >
                  <Phone size={16} /> Call {customer.phone}
                </a>
              )}
            </div>
            {assignmentId && <p className="mt-4 border-t border-navy-900/8 pt-3 text-xs text-navy-600/50">Assignment #{assignmentId}</p>}
          </section>

          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-900/8 px-5 py-3">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900"><MapPin size={18} className="text-gold-500" /> Delivery location</h2>
              {address.area && <span className="badge-gold">{address.area}</span>}
            </div>
            <div className="bg-arabian-pattern p-4 sm:p-5">
              <div
                className="relative overflow-hidden rounded-xl border border-gold-300/60 bg-white/90 p-4 shadow-sm"
                style={{ backgroundImage: 'linear-gradient(rgba(11,27,43,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(11,27,43,0.04) 1px, transparent 1px)', backgroundSize: '22px 22px' }}
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-gold-600">Full delivery address</p>
                <address className="mt-2 not-italic text-sm leading-relaxed text-navy-800">
                  {address.parts.length
                    ? address.parts.map((part, index) => <span key={index} className="block">{part}</span>)
                    : (address.text || 'Address not provided')}
                </address>
                <div className="mt-3 flex items-center gap-2 border-t border-navy-900/8 pt-3 text-xs text-navy-600/70">
                  <Navigation size={14} className="text-gold-500" /> {address.area || SUPPORTED_DELIVERY_AREAS.join(' · ')}
                </div>
              </div>
            </div>
          </section>

          {address.instructions && (
            <Alert type="warn" title="Delivery instructions">
              {address.instructions}
            </Alert>
          )}

          <section className="card overflow-hidden">
            <div className="border-b border-navy-900/8 px-5 py-3">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900"><Receipt size={18} className="text-gold-500" /> Itemized bill</h2>
            </div>
            <div className="p-5 sm:p-6">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[360px] text-sm">
                  <thead>
                    <tr className="border-b border-navy-900/8 text-left text-[11px] font-bold uppercase tracking-wider text-navy-600/60">
                      <th className="pb-2">Item</th>
                      <th className="pb-2 text-center">Qty</th>
                      <th className="pb-2 text-right">Unit price</th>
                      <th className="pb-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-900/5">
                    {items.length ? items.map((item, index) => (
                      <tr key={index}>
                        <td className="py-2.5 font-semibold text-navy-900">{itemName(item)}</td>
                        <td className="py-2.5 text-center text-navy-700">{itemQty(item)}</td>
                        <td className="py-2.5 text-right text-navy-700">{money(itemPrice(item))}</td>
                        <td className="py-2.5 text-right font-semibold text-navy-900">{money(itemTotal(item))}</td>
                      </tr>
                    )) : (
                      <tr><td colSpan={4} className="py-4 text-center text-xs text-navy-600/60">No item details available.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 space-y-2 border-t border-navy-900/8 pt-4">
                <BillRow label="Subtotal" value={subtotalOf(order)} />
                {deliveryFeeOf(order) > 0 && <BillRow label="Delivery" value={deliveryFeeOf(order)} />}
                <div className="pt-2"><BillRow label="Total" value={totalOf(order)} strong /></div>
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900"><Clock3 size={18} className="text-gold-500" /> Order timeline</h2>
            {norm(status) === 'cancelled' && (
              <p className="mt-3 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"><Info size={14} /> This order was cancelled.</p>
            )}
            <ol className="mt-5">
              {ORDER_STEPS.map((step, index) => {
                const done = statusIndex >= 0 && index <= statusIndex;
                const active = index === statusIndex;
                return (
                  <li key={step} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${done ? 'bg-gold-400 text-navy-950' : 'bg-navy-900/8 text-navy-600/50'}`}>
                        {done ? <Check size={14} /> : <span className="h-2 w-2 rounded-full bg-current" />}
                      </span>
                      {index < ORDER_STEPS.length - 1 && (
                        <span className={`w-px flex-1 min-h-[22px] ${index < statusIndex ? 'bg-gold-300' : 'bg-navy-900/10'}`} />
                      )}
                    </div>
                    <div className="pb-5">
                      <p className={`text-sm font-semibold ${done ? 'text-navy-900' : 'text-navy-600/50'}`}>{step}</p>
                      {active && <p className="mt-0.5 text-[11px] font-bold text-gold-600">Current status</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="space-y-2 border-t border-navy-900/8 pt-4 text-xs">
              <TimelineEvent label="Assigned to rider" at={assignedAt(order)} />
              <TimelineEvent label="Accepted by rider" at={acceptedAt(order)} />
              <TimelineEvent label="Delivered" at={deliveredAt(order)} />
            </div>
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-navy-900"><Bike size={17} className="text-gold-500" /> Delivery reminder</h2>
            <p className="mt-2 text-xs leading-relaxed text-navy-600/70">
              Verify the customer's name and hand the order over directly. Add a note when marking it delivered.
            </p>
            <AreaNotice compact className="mt-4" />
          </section>
        </aside>
      </div>

      <Modal open={deliverOpen} onClose={() => setDeliverOpen(false)} title="Mark as delivered" size="sm">
        <p className="text-sm leading-relaxed text-navy-600">
          Confirm that order #{pick(order, ['order_number', 'orderNumber'], id)} was handed over to the customer.
        </p>
        <div className="mt-4">
          <Field label="Delivery note (optional)" hint="e.g. handed to customer, left at reception">
            <textarea
              className="input min-h-[90px] resize-y"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a short note…"
            />
          </Field>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button className="btn-ghost" onClick={() => setDeliverOpen(false)}>Cancel</button>
          <button className="btn-primary" disabled={busy === 'delivered'} onClick={confirmDelivered}>
            {busy === 'delivered' ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
            Confirm delivery
          </button>
        </div>
      </Modal>
    </div>
  );
}
