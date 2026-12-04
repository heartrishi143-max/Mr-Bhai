import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  Bike, CheckCircle2, ClipboardList, Eye, Info, Loader2, MapPin,
  Package, Phone, RefreshCw, Truck, UserRound, Wifi, WifiOff,
} from 'lucide-react';

import { riderApi } from '../../api';
import { Alert, AreaNotice, EmptyState, Field, Loader, Modal, StatCard, StatusBadge } from '../../components/ui';
import { money } from '../../utils/format';
import { ORDER_STATUS } from '../../utils/constants';
import { useNotifications } from '../../context/NotificationContext';

/* ---------- defensive data helpers (API shape may vary slightly) ---------- */
const pick = (source, keys, fallback = '') => {
  if (!source || typeof source !== 'object') return fallback;
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return fallback;
};
const norm = (value) => String(value || '').trim().toLowerCase();
const asBool = (value) => value === true || value === 1 || value === '1' || String(value).toLowerCase() === 'true';
const orderId = (o) => pick(o, ['id', 'order_id']);
const statusOf = (o) => String(pick(o, ['status', 'order_status'], ''));
const assignmentStatusOf = (o) => String(pick(o, ['assignment_status', 'assign_status'], '') || pick(o?.assignment, ['status'], ''));
const isTerminal = (o) => ['delivered', 'cancelled'].includes(norm(statusOf(o)));
const isAccepted = (o) => ['accepted', 'accepted by rider', 'in progress', 'picked up', 'out for delivery'].includes(norm(assignmentStatusOf(o)));

function customerOf(order) {
  const c = (order?.customer && typeof order.customer === 'object')
    ? order.customer
    : (order?.user && typeof order.user === 'object' ? order.user : {});
  const name = pick(order, ['customer_name', 'customerName']) || pick(c, ['name', 'full_name', 'fullName'], 'Customer');
  const phone = pick(order, ['customer_phone', 'customerPhone', 'phone']) || pick(c, ['phone', 'mobile', 'phone_number'], '');
  return { name, phone };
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

export default function Dashboard() {
  const { onOrderEvent } = useNotifications();
  const [me, setMe] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [available, setAvailable] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [busy, setBusy] = useState({});
  const [deliverOrder, setDeliverOrder] = useState(null);
  const [note, setNote] = useState('');

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await riderApi.orders();
      setOrders(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      if (!silent) setError(err?.message || 'Unable to load your assigned orders.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes] = await Promise.all([riderApi.me(), loadOrders({ silent: true })]);
      const data = meRes?.data || {};
      setMe(data);
      const rider = data.rider && typeof data.rider === 'object' ? data.rider : {};
      setAvailable(asBool(rider.is_available ?? rider.available ?? data.is_available ?? false));
    } catch (err) {
      setError(err?.message || 'Unable to load your rider profile.');
    } finally {
      setLoading(false);
    }
  }, [loadOrders]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => onOrderEvent(() => { loadOrders({ silent: true }); }), [loadOrders, onOrderEvent]);

  const isBusy = (id, action) => Boolean(busy[`${id}:${action}`]);
  const setActionBusy = (id, action, value) =>
    setBusy((prev) => ({ ...prev, [`${id}:${action}`]: value }));

  const toggleAvailability = async () => {
    const next = !available;
    setToggling(true);
    try {
      const res = await riderApi.availability(next);
      toast.success(res?.message || (next ? 'You are now available for deliveries.' : 'You are now offline.'));
      setAvailable(next);
      try {
        const meRes = await riderApi.me();
        setMe(meRes?.data || {});
      } catch { /* optimistic value is fine */ }
    } catch (err) {
      toast.error(err?.message || 'Could not update your availability.');
    } finally {
      setToggling(false);
    }
  };

  const runAction = async (order, action, fn, fallbackMessage) => {
    const id = orderId(order);
    setActionBusy(id, action, true);
    try {
      const res = await fn();
      toast.success(res?.message || fallbackMessage);
      await loadOrders({ silent: true });
    } catch (err) {
      toast.error(err?.message || 'Could not update this delivery.');
    } finally {
      setActionBusy(id, action, false);
    }
  };

  const confirmDelivered = async () => {
    if (!deliverOrder) return;
    const id = orderId(deliverOrder);
    setActionBusy(id, 'delivered', true);
    try {
      const res = await riderApi.delivered(id, note.trim() || undefined);
      toast.success(res?.message || 'Order marked as delivered.');
      setDeliverOrder(null);
      setNote('');
      await loadOrders({ silent: true });
    } catch (err) {
      toast.error(err?.message || 'Could not mark this order as delivered.');
    } finally {
      setActionBusy(id, 'delivered', false);
    }
  };

  const activeCount = orders.filter((o) => !isTerminal(o)).length;
  const acceptedCount = orders.filter((o) => isAccepted(o) && !isTerminal(o)).length;
  const riderName = pick(me?.user, ['name', 'full_name'], '');

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow"><span className="h-px w-6 bg-gold-500" /> Rider portal</span>
          <h1 className="section-title mt-2 text-2xl sm:text-3xl">Assigned orders</h1>
          <p className="section-subtitle">
            {riderName ? `Welcome back, ${riderName}. ` : ''}Review your deliveries and keep customers updated in real time.
          </p>
        </div>
        <button className="btn-ghost btn-sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${available ? 'bg-emerald-100 text-emerald-700' : 'bg-navy-800/8 text-navy-600'}`}>
              {available ? <Wifi size={20} /> : <WifiOff size={20} />}
            </span>
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-navy-900">
                {available ? 'Available for deliveries' : 'Currently offline'}
                {toggling && <Loader2 size={14} className="animate-spin text-gold-500" />}
              </p>
              <p className="mt-0.5 text-xs text-navy-600/60">
                {available ? 'New assignments reach you instantly.' : 'Go online to receive new delivery assignments.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={available}
            aria-label="Toggle delivery availability"
            disabled={toggling}
            onClick={toggleAvailability}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${available ? 'bg-emerald-500' : 'bg-navy-900/20'}`}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${available ? 'left-6' : 'left-1'}`} />
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <StatCard label="Active deliveries" value={activeCount} sub="Assigned or in progress" icon={Bike} tone="gold" />
        <StatCard label="Accepted" value={acceptedCount} sub="Ready to complete" icon={CheckCircle2} tone="green" />
      </div>

      <AreaNotice compact className="mt-5" />

      {error && !loading && (
        <div className="mt-5">
          <Alert type="error" title="Something went wrong">
            {error}
            <button className="link-gold ml-1" onClick={load}>Try again</button>
          </Alert>
        </div>
      )}

      {loading ? (
        <Loader full label="Loading your deliveries…" />
      ) : orders.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={ClipboardList}
            title="No assigned orders yet"
            description="When the restaurant assigns a delivery to you, it will appear here with the customer's full address and instructions."
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-5 xl:grid-cols-2">
          {orders.map((order) => {
            const id = orderId(order);
            const customer = customerOf(order);
            const address = addressOf(order);
            const items = itemsOf(order);
            const aStatus = assignmentStatusOf(order);
            const status = statusOf(order);
            const terminal = isTerminal(order);

            return (
              <article key={id || pick(order, ['order_number'])} className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-navy-600/60">Order</p>
                    <h2 className="font-display text-lg font-bold text-navy-900">#{pick(order, ['order_number', 'orderNumber'], id)}</h2>
                    <p className="mt-0.5 text-[11px] text-navy-600/50">Placed {pick(order, ['created_at'], 'recently')}</p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <StatusBadge status={status || '—'} />
                    <AssignmentBadge status={aStatus} />
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="flex items-start gap-2 rounded-xl bg-cream-50 px-3 py-2">
                    <UserRound size={16} className="mt-0.5 shrink-0 text-gold-600" />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-navy-600/50">Customer</p>
                      <p className="text-sm font-semibold text-navy-900">{customer.name}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-xl bg-cream-50 px-3 py-2">
                    <Phone size={16} className="mt-0.5 shrink-0 text-gold-600" />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-navy-600/50">Phone</p>
                      {customer.phone ? (
                        <a href={`tel:${String(customer.phone).replace(/[^+\d]/g, '')}`} className="text-sm font-semibold text-gold-600 hover:underline">{customer.phone}</a>
                      ) : <p className="text-sm font-semibold text-navy-900">—</p>}
                    </div>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-navy-900/8 bg-white p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gold-600"><MapPin size={14} /> Delivery address</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-navy-800">{address.text}</p>
                  {address.area && <span className="badge-gold mt-2">{address.area}</span>}
                </div>

                {address.instructions && (
                  <div className="mt-3 flex gap-2 rounded-xl border border-gold-300/50 bg-gold-50 px-3 py-2 text-xs leading-relaxed text-gold-900">
                    <Info size={14} className="mt-0.5 shrink-0" />
                    <span><strong>Instructions:</strong> {address.instructions}</span>
                  </div>
                )}

                <div className="mt-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-navy-600/60"><Package size={13} /> Items ({items.length})</p>
                  {items.length ? (
                    <ul className="mt-1 divide-y divide-navy-900/5">
                      {items.map((item, index) => (
                        <li key={index} className="flex items-center justify-between gap-3 py-2 text-sm">
                          <span className="text-navy-800"><span className="font-bold text-gold-600">{itemQty(item)}×</span> {itemName(item)}</span>
                          <span className="shrink-0 font-semibold text-navy-900">{money(itemTotal(item))}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-xs text-navy-600/60">No item details available.</p>}
                </div>

                <div className="mt-2 flex items-center justify-between border-t border-navy-900/8 pt-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-navy-600/60">Order total</span>
                  <span className="font-display text-lg font-bold text-navy-900">{money(totalOf(order))}</span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-navy-900/5 pt-4">
                  <Link to={`/rider/orders/${id}`} className="btn-outline btn-sm"><Eye size={14} /> View details</Link>

                  {norm(aStatus) === 'assigned' && (
                    <button
                      className="btn-primary btn-sm"
                      disabled={isBusy(id, 'accept')}
                      onClick={() => runAction(order, 'accept', () => riderApi.accept(id), 'Delivery accepted.')}
                    >
                      {isBusy(id, 'accept') ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                      Accept delivery
                    </button>
                  )}

                  {isAccepted(order) && !terminal && norm(status) !== 'out for delivery' && (
                    <button
                      className="btn-navy btn-sm"
                      disabled={isBusy(id, 'out')}
                      onClick={() => runAction(order, 'out', () => riderApi.updateStatus(id, ORDER_STATUS.OUT_FOR_DELIVERY, 'Picked up from the restaurant'), 'Order is out for delivery.')}
                    >
                      {isBusy(id, 'out') ? <Loader2 size={14} className="animate-spin" /> : <Truck size={14} />}
                      Out for Delivery
                    </button>
                  )}

                  {norm(status) === 'out for delivery' && (
                    <button className="btn-navy btn-sm" onClick={() => { setDeliverOrder(order); setNote(''); }}>
                      <CheckCircle2 size={14} /> Mark Delivered
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(deliverOrder)}
        onClose={() => setDeliverOrder(null)}
        title={`Mark #${deliverOrder ? pick(deliverOrder, ['order_number', 'orderNumber'], orderId(deliverOrder)) : ''} as delivered`}
        size="sm"
      >
        <p className="text-sm leading-relaxed text-navy-600">Confirm the order was handed over to the customer before marking it delivered.</p>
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
          <button className="btn-ghost" onClick={() => setDeliverOrder(null)}>Cancel</button>
          <button
            className="btn-primary"
            disabled={deliverOrder && isBusy(orderId(deliverOrder), 'delivered')}
            onClick={confirmDelivered}
          >
            {deliverOrder && isBusy(orderId(deliverOrder), 'delivered')
              ? <Loader2 size={16} className="animate-spin" />
              : <CheckCircle2 size={16} />}
            Confirm delivery
          </button>
        </div>
      </Modal>
    </div>
  );
}
