import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Search, Users, Eye, UserCheck, UserX, Mail, Phone, MapPin,
  ShoppingBag, CalendarDays, Clock3, RotateCcw,
} from 'lucide-react';
import { adminApi } from '../../api';
import {
  Modal, ConfirmDialog, Field, Input, Pagination, EmptyState, Loader,
} from '../../components/ui';
import { formatDate, formatDateTime, money, timeAgo } from '../../utils/format';

const LIMIT = 10;

export default function Customers() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({});
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.customers({ page, limit: LIMIT, search: search || undefined });
      setRows(Array.isArray(res.data) ? res.data : []);
      setPagination(res.pagination || res.meta || {});
    } catch (err) {
      toast.error(err.message || 'Could not load customers.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const openDetail = async (id) => {
    setDetailOpen(true);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await adminApi.customer(id);
      setDetail(res.data || null);
    } catch (err) {
      toast.error(err.message || 'Could not load customer details.');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const doToggle = async () => {
    if (!confirmTarget) return;
    setBusy(true);
    try {
      const next = !confirmTarget.is_active;
      const res = await adminApi.toggleCustomer(confirmTarget.id, next);
      toast.success(res.message || (next ? 'Customer activated.' : 'Customer deactivated.'));
      setConfirmTarget(null);
      await load();
      if (detailOpen && detail?.id === confirmTarget.id) {
        const res2 = await adminApi.customer(confirmTarget.id);
        setDetail(res2.data || null);
      }
    } catch (err) {
      toast.error(err.message || 'Could not update customer.');
    } finally {
      setBusy(false);
    }
  };

  const total = Number(pagination?.total ?? 0);
  const pages = total ? Math.max(1, Math.ceil(total / LIMIT)) : 1;

  return (
    <div>
      <div className="mb-6">
        <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />People</span>
        <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">Customers</h1>
        <p className="mt-1 text-sm text-navy-600/70">Registered customers, their activity and account status.</p>
      </div>

      <div className="card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <form
          className="flex flex-1 flex-col gap-3 sm:max-w-md sm:flex-row"
          onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}
        >
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-600/50" />
            <Input
              className="pl-9" value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, email or phone"
              aria-label="Search customers"
            />
          </div>
          <button type="submit" className="btn-navy btn-sm">Search</button>
        </form>
        <div className="flex items-center gap-2 text-xs text-navy-600/70">
          <Users size={16} className="text-gold-600" />
          <span>{total ? `${total} customer${total === 1 ? '' : 's'}` : 'All customers'}</span>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? <Loader label="Loading customers…" /> : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Users} title="No customers found"
              description={search ? 'Try a different search term.' : 'Customers will appear here once they register.'}
              action={search ? (
                <button className="btn-outline btn-sm" onClick={() => { setSearchInput(''); setSearch(''); setPage(1); }}>
                  <RotateCcw size={14} /> Clear search
                </button>
              ) : null}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-900/8 bg-cream-100/70 text-[11px] font-bold uppercase tracking-wider text-navy-600/60">
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3 text-center">Orders</th>
                  <th className="px-4 py-3 text-right">Total spent</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3">Last login</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/5">
                {rows.map((c) => (
                  <tr key={c.id} className="transition hover:bg-cream-100/50">
                    <td className="px-5 py-3">
                      <p className="font-bold text-navy-900">{c.name || '—'}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-navy-600/60"><Mail size={12} />{c.email || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-navy-700">{c.phone || '—'}</td>
                    <td className="px-4 py-3 text-center font-semibold text-navy-800">{c.order_count ?? 0}</td>
                    <td className="px-4 py-3 text-right font-bold text-navy-900">{money(c.total_spent)}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${c.is_active ? 'badge-green' : 'badge-gray'}`}>
                        {c.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-navy-600/75">{formatDate(c.created_at)}</td>
                    <td className="px-4 py-3 text-xs text-navy-600/75">{formatDateTime(c.last_login_at)}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button className="btn-ghost btn-sm" onClick={() => openDetail(c.id)} title="View details">
                          <Eye size={14} /> <span className="hidden xl:inline">View</span>
                        </button>
                        <button
                          className={c.is_active ? 'btn-ghost btn-sm text-red-600' : 'btn-outline btn-sm'}
                          onClick={() => setConfirmTarget(c)}
                          title={c.is_active ? 'Deactivate customer' : 'Activate customer'}
                        >
                          {c.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                          <span className="hidden xl:inline">{c.is_active ? 'Deactivate' : 'Activate'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && rows.length > 0 && (
          <div className="px-5 pb-5"><Pagination page={page} pages={pages} total={total} onPage={setPage} /></div>
        )}
      </div>

      <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title="Customer details" size="lg">
        {detailLoading ? <Loader label="Loading customer…" /> : detail ? (
          <div className="space-y-6">
            <div className="rounded-xl border border-navy-900/8 bg-cream-100/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-bold text-navy-900">{detail.name}</p>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-navy-600/75">
                    <span className="flex items-center gap-1"><Mail size={13} />{detail.email || '—'}</span>
                    <span className="flex items-center gap-1"><Phone size={13} />{detail.phone || '—'}</span>
                    <span className="uppercase font-bold text-gold-600">{detail.role || 'customer'}</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`badge ${detail.is_active ? 'badge-green' : 'badge-gray'}`}>
                    {detail.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <button
                    className={detail.is_active ? 'btn-danger btn-sm' : 'btn-primary btn-sm'}
                    disabled={busy}
                    onClick={() => setConfirmTarget(detail)}
                  >
                    {detail.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                    {detail.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>
              <div className="mt-4 grid gap-3 border-t border-navy-900/8 pt-4 text-xs text-navy-600/75 sm:grid-cols-2">
                <p className="flex items-center gap-2"><CalendarDays size={14} className="text-gold-600" />Joined {formatDate(detail.created_at)}</p>
                <p className="flex items-center gap-2"><Clock3 size={14} className="text-gold-600" />Last login {formatDateTime(detail.last_login_at)} · {timeAgo(detail.last_login_at) || 'never'}</p>
              </div>
            </div>

            <div>
              <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900"><MapPin size={16} className="text-gold-600" />Saved addresses</h4>
              {detail.addresses?.length ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {detail.addresses.map((a) => (
                    <div key={a.id} className="rounded-xl border border-navy-900/8 p-3 text-xs leading-relaxed text-navy-700">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="font-bold text-navy-900">{a.label || 'Address'}</span>
                        {a.is_default ? <span className="badge-gold !text-[10px]">Default</span> : null}
                      </div>
                      <p>{[a.address_line1, a.address_line2, a.city, a.delivery_area].filter(Boolean).join(', ') || '—'}</p>
                      <p className="mt-1 text-navy-600/60">{a.phone || ''}</p>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-navy-600/60">No saved addresses.</p>}
            </div>

            <div>
              <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900"><ShoppingBag size={16} className="text-gold-600" />Order history</h4>
              {detail.orders?.length ? (
                <div className="overflow-x-auto rounded-xl border border-navy-900/8">
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead className="bg-cream-100/70 text-[10px] uppercase tracking-wider text-navy-600/60">
                      <tr><th className="px-3 py-2">Order</th><th className="px-3 py-2">Date</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 text-right">Total</th></tr>
                    </thead>
                    <tbody className="divide-y divide-navy-900/5">
                      {detail.orders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-3 py-2 font-semibold text-navy-900">{o.order_number || `#${o.id}`}</td>
                          <td className="px-3 py-2">{formatDate(o.created_at)}</td>
                          <td className="px-3 py-2">{o.status || '—'}</td>
                          <td className="px-3 py-2 text-right font-bold">{money(o.total ?? o.grand_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="text-sm text-navy-600/60">No orders yet.</p>}
            </div>
          </div>
        ) : <p className="text-sm text-navy-600/70">Customer not found.</p>}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={doToggle}
        title={confirmTarget?.is_active ? 'Deactivate customer?' : 'Activate customer?'}
        message={confirmTarget?.is_active
          ? `${confirmTarget.name} will no longer be able to sign in. Their past orders remain unchanged.`
          : `${confirmTarget?.name || 'This customer'} will be able to sign in and place orders again.`}
        confirmLabel={confirmTarget?.is_active ? 'Deactivate' : 'Activate'}
        danger={Boolean(confirmTarget?.is_active)}
      />
      {busy && <span className="sr-only">Updating customer…</span>}
    </div>
  );
}
