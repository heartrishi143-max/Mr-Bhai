import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Eye, History as HistoryIcon, MapPin, Search, Phone, UserRound } from 'lucide-react';

import { riderApi } from '../../api';
import { Alert, EmptyState, Loader, StatusBadge } from '../../components/ui';
import { formatDateTime, money } from '../../utils/format';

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
const orderId = (o) => pick(o, ['id', 'order_id']);

function customerOf(order) {
  const c = (order?.customer && typeof order.customer === 'object')
    ? order.customer
    : (order?.user && typeof order.user === 'object' ? order.user : {});
  return {
    name: pick(order, ['customer_name', 'customerName']) || pick(c, ['name', 'full_name', 'fullName'], 'Customer'),
    phone: pick(order, ['customer_phone', 'customerPhone', 'phone']) || pick(c, ['phone', 'mobile', 'phone_number'], ''),
  };
}

function areaOf(order) {
  const a = (order?.address && typeof order.address === 'object') ? order.address : {};
  for (const k of ['delivery_area', 'area']) {
    const v = a[k] ?? order?.[k];
    if (v !== undefined && v !== null && String(v).trim()) return String(v).trim();
  }
  const raw = typeof order?.address === 'string' ? order.address : (typeof order?.delivery_address === 'string' ? order.delivery_address : '');
  return raw || '—';
}

function totalOf(order) {
  const t = pick(order, ['total', 'total_amount', 'grand_total', 'order_total'], null);
  if (t !== null) return Number(t) || 0;
  return Number(pick(order?.totals, ['total', 'grand_total', 'total_amount', 'amount'], 0)) || 0;
}

const assignmentStatusOf = (o) => String(pick(o, ['assignment_status', 'assign_status'], '') || pick(o?.assignment, ['status'], ''));
const assignedAt = (o) => pick(o, ['assigned_at'], '') || pick(o?.assignment, ['assigned_at'], '');
const acceptedAt = (o) => pick(o, ['accepted_at'], '') || pick(o?.assignment, ['accepted_at'], '');
const deliveredAt = (o) => pick(o, ['delivered_at'], '') || pick(o?.assignment, ['delivered_at'], '');

function AssignmentBadge({ status }) {
  if (!status) return null;
  const n = norm(status);
  const tone = n.includes('deliver') ? 'bg-orange-100 text-orange-700'
    : ['accepted', 'in progress'].includes(n) ? 'bg-sky-100 text-sky-700'
      : n === 'assigned' ? 'bg-violet-100 text-violet-700'
        : n === 'delivered' ? 'bg-emerald-100 text-emerald-700'
          : 'bg-navy-800/8 text-navy-700';
  return <span className={`badge ${tone}`}>{status}</span>;
}

function Timeline({ order }) {
  const events = [
    { label: 'Assigned', at: assignedAt(order) },
    { label: 'Accepted', at: acceptedAt(order) },
    { label: 'Delivered', at: deliveredAt(order) },
  ];
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t border-navy-900/5 pt-3">
      {events.map(({ label, at }) => (
        <div key={label} className="flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${at ? 'bg-emerald-500' : 'bg-navy-900/15'}`} />
          <span className="text-[11px] text-navy-600/60">{label}</span>
          {at && <span className="text-[11px] font-semibold text-navy-800">{formatDateTime(at)}</span>}
        </div>
      ))}
    </div>
  );
}

function Cell({ label, children, className = '' }) {
  return (
    <div className={className}>
      <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-navy-600/50 lg:hidden">{label}</p>
      {children}
    </div>
  );
}

export default function History() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await riderApi.history();
      setOrders(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err?.message || 'Unable to load your delivery history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) => {
      const customer = customerOf(o);
      return [pick(o, ['order_number', 'orderNumber'], ''), customer.name, customer.phone]
        .some((value) => String(value || '').toLowerCase().includes(q));
    });
  }, [orders, query]);

  return (
    <div>
      <div className="mb-6">
        <span className="eyebrow"><span className="h-px w-6 bg-gold-500" /> Rider portal</span>
        <h1 className="section-title mt-2 text-2xl sm:text-3xl">Delivery history</h1>
        <p className="section-subtitle">A record of your completed and cancelled deliveries, with full timelines.</p>
      </div>

      <div className="card p-3 sm:p-4">
        <div className="relative">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-600/40" />
          <input
            className="input pl-10"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by order number or customer name…"
            aria-label="Search delivery history"
          />
        </div>
      </div>

      {error && (
        <div className="mt-5">
          <Alert type="error" title="Something went wrong">
            {error}
            <button className="link-gold ml-1" onClick={load}>Try again</button>
          </Alert>
        </div>
      )}

      {loading ? (
        <Loader full label="Loading delivery history…" />
      ) : orders.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={HistoryIcon}
            title="No deliveries yet"
            description="Deliveries you complete or that get cancelled will appear here with their full timeline."
            action={<Link to="/rider" className="btn-outline btn-sm">View assigned orders</Link>}
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={Search}
            title="No matching deliveries"
            description={`No orders match “${query}”. Try a different order number or customer name.`}
            action={<button className="btn-outline btn-sm" onClick={() => setQuery('')}>Clear search</button>}
          />
        </div>
      ) : (
        <div className="card mt-6 overflow-hidden">
          <div className="hidden grid-cols-6 gap-4 border-b border-navy-900/8 bg-cream-50 px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-navy-600/60 lg:grid">
            <span>Date</span>
            <span>Order</span>
            <span>Customer</span>
            <span>Area</span>
            <span>Total</span>
            <span>Status</span>
          </div>

          {filtered.map((order) => {
            const id = orderId(order);
            const customer = customerOf(order);
            const status = String(pick(order, ['status', 'order_status'], ''));
            const date = pick(order, ['created_at', 'placed_at'], '') || assignedAt(order);

            return (
              <div
                key={id || pick(order, ['order_number'])}
                className="grid gap-4 border-b border-navy-900/5 p-4 last:border-b-0 sm:p-5 lg:grid-cols-6 lg:items-center"
              >
                <Cell label="Date" className="text-sm text-navy-700">
                  <span className="font-semibold text-navy-900">{formatDateTime(date)}</span>
                </Cell>

                <Cell label="Order">
                  <Link to={`/rider/orders/${id}`} className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-navy-900 hover:text-gold-600">
                    #{pick(order, ['order_number', 'orderNumber'], id)}
                    <Eye size={13} className="text-gold-500" />
                  </Link>
                  <Timeline order={order} />
                </Cell>

                <Cell label="Customer">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-navy-900"><UserRound size={14} className="text-gold-600" /> {customer.name}</p>
                  {customer.phone && (
                    <a href={`tel:${String(customer.phone).replace(/[^+\d]/g, '')}`} className="mt-1 flex items-center gap-1.5 text-xs text-gold-600 hover:underline">
                      <Phone size={12} /> {customer.phone}
                    </a>
                  )}
                </Cell>

                <Cell label="Area">
                  <p className="flex items-center gap-1.5 text-sm text-navy-700"><MapPin size={14} className="shrink-0 text-gold-600" /> {areaOf(order)}</p>
                </Cell>

                <Cell label="Total">
                  <p className="text-sm font-bold text-navy-900">{money(totalOf(order))}</p>
                </Cell>

                <Cell label="Status">
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge status={status || '—'} />
                    <AssignmentBadge status={assignmentStatusOf(order)} />
                  </div>
                </Cell>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-5 flex items-center justify-center gap-2 text-xs text-navy-600/50">
        <ClipboardList size={13} /> Showing {filtered.length} of {orders.length} delivery records
      </p>
    </div>
  );
}
