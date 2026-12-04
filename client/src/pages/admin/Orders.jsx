import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Bike, CreditCard, ExternalLink, Eye, FileText, MapPin, Package,
  RefreshCw, Search, User,
} from 'lucide-react';
import { adminApi, orderApi } from '../../api';
import {
  Field, Input, Loader, Modal, Pagination, Select, StatusBadge,
} from '../../components/ui';
import { useNotifications } from '../../context/NotificationContext';
import { formatDateTime, money } from '../../utils/format';
import {
  ORDER_STATUSES, ORDER_STEPS, ORDER_STATUS, PAYMENT_STATUS, SUPPORTED_DELIVERY_AREAS,
} from '../../utils/constants';

const LIMIT = 12;
const TERMINAL_STATUSES = [ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED];

const keyOf = (order) => order?.order_key || order?.orderKey || order?.key || order?.order_number || order?.id;
// Admin REST endpoints (/admin/orders/:id/...) require the NUMERIC database id,
// not the human-readable order number.
const idOf = (order) => order?.id ?? order?.order_id ?? order?.orderId ?? null;
const statusOf = (order) => order?.status || order?.order_status || 'Order Placed';
const paymentOf = (order) => order?.payment_status || order?.paymentStatus || order?.payment?.status || 'Pending';
const totalOf = (order) => order?.total ?? order?.total_amount ?? order?.grand_total ?? 0;
const customerOf = (order) => order?.customer_name || order?.customer?.name || order?.user?.name || '—';
const phoneOf = (order) => order?.customer_phone || order?.customer?.phone || order?.user?.phone || '';
const areaOf = (order) => order?.delivery_area || order?.area || order?.address?.area || '—';
const riderName = (rider) => rider?.name || rider?.full_name || rider?.fullName || `Rider #${rider?.id}`;
const itemsOf = (order) => (Array.isArray(order?.items) ? order.items : (Array.isArray(order?.order_items) ? order.order_items : []));

function addressOf(order) {
  const address = order?.delivery_address || order?.address || order || {};
  const parts = [
    address.address_line1 || address.line1 || address.street,
    address.address_line2 || address.line2,
    address.city,
    order?.delivery_area || address.area,
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : '—';
}

function allowedStatuses(current) {
  if (!current) return [ORDER_STATUS.CANCELLED];
  const index = ORDER_STEPS.indexOf(current);
  const at = index < 0 ? 0 : index;
  const next = at < ORDER_STEPS.length - 1 ? [ORDER_STEPS[at + 1]] : [];
  if (!TERMINAL_STATUSES.includes(current)) next.push(ORDER_STATUS.CANCELLED);
  return next;
}

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: LIMIT, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [area, setArea] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [note, setNote] = useState('');
  const [riders, setRiders] = useState([]);
  const [riderId, setRiderId] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const reloadTimer = useRef(null);
  const { onOrderEvent } = useNotifications();

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => { setPage(1); }, [status, area]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.orders({
        page,
        limit: LIMIT,
        status: status || undefined,
        delivery_area: area || undefined,
        search: search || undefined,
      });
      const payload = res.data || {};
      const list = Array.isArray(payload) ? payload : (payload.orders || payload.items || []);
      setOrders(Array.isArray(list) ? list : []);
      const p = res.pagination || payload.pagination || res.meta?.pagination || {};
      setPagination({
        page: Number(p.page || page),
        limit: Number(p.limit || LIMIT),
        total: Number(p.total ?? (Array.isArray(list) ? list.length : 0)),
        totalPages: Number(p.totalPages || 1),
      });
    } catch (err) {
      toast.error(err.message || 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, [page, status, area, search]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    let active = true;
    adminApi.riders()
      .then((res) => {
        if (!active) return;
        const payload = res.data || [];
        setRiders(Array.isArray(payload) ? payload : (payload.riders || []));
      })
      .catch(() => { /* rider list is optional for this screen */ });
    return () => { active = false; };
  }, []);

  const openOrder = useCallback(async (id, quiet = false) => {
    if (!id) return;
    if (!quiet) { setDetailOpen(true); setDetailLoading(true); }
    try {
      const res = await adminApi.order(id);
      setDetail(res.data || null);
      setNote('');
      setRiderId('');
      setAssignNotes('');
    } catch (err) {
      if (!quiet) toast.error(err.message || 'Could not load order details.');
    } finally {
      if (!quiet) setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    const off = onOrderEvent(() => {
      clearTimeout(reloadTimer.current);
      reloadTimer.current = setTimeout(() => {
        load();
        if (detailOpen && detail) openOrder(idOf(detail), true);
      }, 500);
    });
    return () => {
      if (typeof off === 'function') off();
      clearTimeout(reloadTimer.current);
    };
  }, [onOrderEvent, load, detailOpen, detail, openOrder]);

  const refresh = async () => {
    if (detailOpen && detail) await openOrder(idOf(detail), true);
    await load();
  };

  const changeStatus = async (next) => {
    if (!detail || !next || next === statusOf(detail)) return;
    setBusy(true);
    try {
      const res = await adminApi.updateStatus(idOf(detail), next, note.trim() || undefined);
      toast.success(res.message || `Order moved to ${next}.`);
      setNote('');
      await refresh();
    } catch (err) {
      toast.error(err.message || 'Could not update the order status.');
    } finally {
      setBusy(false);
    }
  };

  const changePayment = async (next) => {
    if (!detail || !next || next === paymentOf(detail)) return;
    setBusy(true);
    try {
      const res = await adminApi.updatePayment(idOf(detail), next);
      toast.success(res.message || `Payment marked as ${next}.`);
      await refresh();
    } catch (err) {
      toast.error(err.message || 'Could not update the payment status.');
    } finally {
      setBusy(false);
    }
  };

  const assign = async () => {
    if (!detail || !riderId) { toast.error('Choose a rider to assign.'); return; }
    setBusy(true);
    try {
      const res = await adminApi.assignRider(idOf(detail), riderId, assignNotes.trim() || undefined);
      toast.success(res.message || 'Rider assigned successfully.');
      setAssignNotes('');
      await refresh();
    } catch (err) {
      toast.error(err.message || 'Could not assign the rider.');
    } finally {
      setBusy(false);
    }
  };

  const currentStatus = detail ? statusOf(detail) : '';
  const currentPayment = detail ? paymentOf(detail) : 'Pending';
  const items = detail ? itemsOf(detail) : [];
  const assignedRider = detail?.rider_name || detail?.rider?.name || detail?.assignment?.rider_name || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />Operations</span>
          <h1 className="section-title mt-3 text-3xl">Orders</h1>
          <p className="section-subtitle">Track, progress and assign incoming Mr Bhai orders in real time.</p>
        </div>
        <button className="btn-navy btn-sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <section className="card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-600/50" />
            <Input className="pl-9" placeholder="Search order or customer…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search orders" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Filter by delivery area">
            <option value="">All delivery areas</option>
            {SUPPORTED_DELIVERY_AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
          </Select>
          <div className="flex items-center justify-between rounded-xl border border-navy-900/8 bg-cream-50 px-4 py-2.5 text-xs font-semibold text-navy-600">
            <span>Live order feed</span>
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          </div>
        </div>
      </section>

      {loading ? <Loader label="Loading orders…" /> : orders.length === 0 ? (
        <div className="card p-5">
          <div className="rounded-2xl border border-dashed border-navy-900/15 px-6 py-14 text-center">
            <Package size={28} className="mx-auto mb-3 text-gold-500" />
            <p className="font-display text-lg font-bold text-navy-900">No orders found</p>
            <p className="mt-1 text-sm text-navy-600/70">Try adjusting the filters, or check back after a new order arrives.</p>
          </div>
        </div>
      ) : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="bg-cream-50 text-[11px] uppercase tracking-wider text-navy-600/60">
                <tr>
                  <th className="px-5 py-3">Order</th><th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Area</th><th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3">Status</th><th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Date</th><th className="px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const key = keyOf(order);
                  return (
                    <tr key={key ?? Math.random()} className="border-t border-navy-900/5 hover:bg-cream-50/60">
                      <td className="px-5 py-3 font-bold text-navy-900">#{String(key ?? '—').slice(-8)}</td>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-navy-900">{customerOf(order)}</p>
                        {phoneOf(order) && <p className="text-xs text-navy-600/60">{phoneOf(order)}</p>}
                      </td>
                      <td className="px-5 py-3 text-navy-700">{areaOf(order)}</td>
                      <td className="px-5 py-3 text-right font-bold text-navy-900">{money(totalOf(order))}</td>
                      <td className="px-5 py-3"><StatusBadge status={statusOf(order)} /></td>
                      <td className="px-5 py-3"><StatusBadge status={paymentOf(order)} /></td>
                      <td className="px-5 py-3 text-xs text-navy-600/70">{formatDateTime(order.created_at || order.placed_at || order.createdAt)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button className="btn-navy btn-sm" onClick={() => openOrder(idOf(order))}><Eye size={14} /> View</button>
                          {key && (
                            <a className="btn-ghost btn-sm" href={orderApi.invoiceUrl(key)} target="_blank" rel="noopener noreferrer" title="Open invoice in a new tab">
                              <ExternalLink size={14} /> Invoice
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Pagination page={pagination.page} pages={pagination.totalPages} total={pagination.total} onPage={setPage} />

      <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title={detail ? `Order #${String(keyOf(detail)).slice(-8)}` : 'Order details'} size="lg">
        {detailLoading ? <Loader label="Loading order details…" /> : !detail ? (
          <p className="py-8 text-center text-sm text-navy-600/70">Order details are unavailable.</p>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={currentStatus} />
              <StatusBadge status={currentPayment} />
              <span className="text-xs text-navy-600/60">{formatDateTime(detail.created_at || detail.placed_at || detail.createdAt)}</span>
              {keyOf(detail) && (
                <a className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-gold-600 hover:underline" href={orderApi.invoiceUrl(keyOf(detail))} target="_blank" rel="noopener noreferrer">
                  <FileText size={14} /> Open invoice <ExternalLink size={12} />
                </a>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-navy-900/8 bg-cream-50 p-4">
                <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy-600/60"><User size={14} /> Customer</p>
                <p className="font-semibold text-navy-900">{customerOf(detail)}</p>
                <p className="text-sm text-navy-600/70">{phoneOf(detail) || 'No phone number'}</p>
              </div>
              <div className="rounded-xl border border-navy-900/8 bg-cream-50 p-4">
                <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy-600/60"><MapPin size={14} /> Delivery address</p>
                <p className="text-sm font-medium text-navy-900">{addressOf(detail)}</p>
                <p className="mt-1 text-xs text-gold-700">Area: {areaOf(detail)}</p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-display text-sm font-bold text-navy-900">Items</h4>
              {items.length === 0 ? <p className="text-sm text-navy-600/60">No item details available.</p> : (
                <div className="overflow-x-auto rounded-xl border border-navy-900/8">
                  <table className="w-full min-w-[420px] text-left text-sm">
                    <thead className="bg-cream-50 text-[11px] uppercase tracking-wider text-navy-600/60">
                      <tr><th className="px-4 py-2">Item</th><th className="px-4 py-2 text-center">Qty</th><th className="px-4 py-2 text-right">Unit</th><th className="px-4 py-2 text-right">Line total</th></tr>
                    </thead>
                    <tbody>
                      {items.map((item, index) => {
                        const qty = Number(item.quantity ?? item.qty ?? 0);
                        const price = Number(item.price ?? item.unit_price ?? item.food_price ?? 0);
                        return (
                          <tr key={item.id ?? item.food_id ?? index} className="border-t border-navy-900/5">
                            <td className="px-4 py-2 font-semibold text-navy-900">{item.name || item.food_name || 'Item'}</td>
                            <td className="px-4 py-2 text-center text-navy-700">{qty}</td>
                            <td className="px-4 py-2 text-right text-navy-700">{money(price)}</td>
                            <td className="px-4 py-2 text-right font-bold text-navy-900">{money(qty * price)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="grid gap-2 rounded-xl bg-cream-50 p-4 text-sm sm:grid-cols-2">
              <p className="flex justify-between gap-3"><span className="text-navy-600/70">Subtotal</span><span className="font-semibold text-navy-900">{money(detail.subtotal ?? detail.sub_total)}</span></p>
              <p className="flex justify-between gap-3"><span className="text-navy-600/70">Delivery</span><span className="font-semibold text-navy-900">{money(detail.delivery_fee ?? detail.delivery_charge)}</span></p>
              <p className="flex justify-between gap-3"><span className="text-navy-600/70">Discount</span><span className="font-semibold text-navy-900">{money(detail.discount ?? detail.discount_amount)}</span></p>
              <p className="flex justify-between gap-3 border-t border-navy-900/10 pt-2"><span className="font-bold text-navy-900">Grand total</span><span className="font-display text-base font-bold text-gold-700">{money(totalOf(detail))}</span></p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-3">
                <h4 className="flex items-center gap-2 font-display text-sm font-bold text-navy-900"><RefreshCw size={15} className="text-gold-600" /> Update status</h4>
                <Field label="Next status" hint="Only the next step in the order flow — or Cancelled — can be selected.">
                  <Select value={currentStatus} onChange={(e) => changeStatus(e.target.value)} disabled={busy}>
                    <option value={currentStatus} disabled>{currentStatus} (current)</option>
                    {allowedStatuses(currentStatus).map((option) => <option key={option} value={option}>{option}</option>)}
                  </Select>
                </Field>
                <Field label="Note (optional)">
                  <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for this status change…" disabled={busy} />
                </Field>
              </div>
              <div className="space-y-3">
                <h4 className="flex items-center gap-2 font-display text-sm font-bold text-navy-900"><CreditCard size={15} className="text-gold-600" /> Payment status</h4>
                <Field label="Payment">
                  <Select value={currentPayment} onChange={(e) => changePayment(e.target.value)} disabled={busy}>
                    {Object.values(PAYMENT_STATUS).map((option) => <option key={option} value={option}>{option}</option>)}
                  </Select>
                </Field>
                <p className="text-xs text-navy-600/60">Payment method: {detail.payment_method || detail.payment?.method || '—'}</p>
              </div>
            </div>

            <div className="rounded-xl border border-navy-900/8 p-4">
              <h4 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-navy-900"><Bike size={15} className="text-gold-600" /> Delivery assignment</h4>
              {assignedRider && <p className="mb-3 text-sm text-navy-700">Current rider: <span className="font-bold">{assignedRider}</span></p>}
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <Field label="Assign rider">
                  <Select value={riderId} onChange={(e) => setRiderId(e.target.value)} disabled={busy}>
                    <option value="">Select a rider…</option>
                    {riders.map((rider) => <option key={rider.id} value={rider.id}>{riderName(rider)}</option>)}
                  </Select>
                </Field>
                <Field label="Notes (optional)">
                  <Input value={assignNotes} onChange={(e) => setAssignNotes(e.target.value)} placeholder="Delivery instructions…" disabled={busy} />
                </Field>
                <button className="btn-primary btn-sm" onClick={assign} disabled={busy || !riderId}><Bike size={14} /> Assign</button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
