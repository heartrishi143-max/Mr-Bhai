import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  CreditCard, CheckCircle2, Clock3, XCircle, RotateCcw, Wallet,
  Banknote, ShieldCheck, ReceiptText,
} from 'lucide-react';
import { paymentApi } from '../../api';
import {
  Select, Pagination, EmptyState, Loader, Alert, StatCard, StatusBadge,
} from '../../components/ui';
import { PAYMENT_STATUS, PAYMENT_METHOD } from '../../utils/constants';
import { money, formatDateTime, formatDate } from '../../utils/format';

const LIMIT = 10;
const ALL = 'all';

export default function Payments() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({});
  const [summary, setSummary] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState(ALL);
  const [method, setMethod] = useState(ALL);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await paymentApi.list({
        page, limit: LIMIT,
        status: status === ALL ? undefined : status,
        method: method === ALL ? undefined : method,
      });
      setRows(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta || {});
    } catch (err) {
      toast.error(err.message || 'Could not load payments.');
    } finally {
      setLoading(false);
    }
  }, [page, status, method]);

  const loadSummary = useCallback(async () => {
    try {
      const res = await paymentApi.summary();
      setSummary(res.data || null);
    } catch (err) {
      toast.error(err.message || 'Could not load payment summary.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadSummary(); }, [loadSummary]);

  const s = summary?.summary || {};
  const total = Number(meta?.total ?? 0);
  const pages = total ? Math.max(1, Math.ceil(total / LIMIT)) : 1;

  const resetFilters = () => { setStatus(ALL); setMethod(ALL); setPage(1); };

  return (
    <div>
      <div className="mb-6">
        <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />Operations</span>
        <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">Payments</h1>
        <p className="mt-1 text-sm text-navy-600/70">Track every payment received across all orders.</p>
      </div>

      <div className="mb-5"><Alert type="info" title="Secure by design">
        Card numbers and CVV are <strong>never stored</strong> by Mr Bhai. Only the payment method,
        status, amount and reference are recorded. All amounts are in LKR.
      </Alert></div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total paid" value={money(s.total_paid)} sub={`${s.total_payments ?? 0} recorded payments`} icon={CheckCircle2} tone="green" />
        <StatCard label="Pending" value={money(s.total_pending)} sub="Awaiting confirmation" icon={Clock3} tone="gold" />
        <StatCard label="Failed" value={money(s.total_failed)} sub="Unsuccessful attempts" icon={XCircle} tone="red" />
        <StatCard label="Refunded" value={money(s.total_refunded)} sub="Returned to customers" icon={RotateCcw} tone="blue" />
      </div>

      {summary?.byMethod?.length > 0 && (
        <div className="card mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
          <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy-600/60"><Wallet size={15} className="text-gold-600" />By method</span>
          {summary.byMethod.map((m) => (
            <span key={m.payment_method} className="text-xs text-navy-700">
              <strong className="text-navy-900">{m.payment_method || 'Unknown'}</strong>
              <span className="mx-1.5 text-navy-600/30">·</span>{m.count ?? 0} payments
              <span className="mx-1.5 text-navy-600/30">·</span><strong className="text-gold-700">{money(m.amount)}</strong>
            </span>
          ))}
        </div>
      )}

      <div className="card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Select className="sm:w-52" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
            <option value={ALL}>All statuses</option>
            {Object.values(PAYMENT_STATUS).map((v) => <option key={v} value={v}>{v}</option>)}
          </Select>
          <Select className="sm:w-60" value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }} aria-label="Filter by method">
            <option value={ALL}>All methods</option>
            {Object.values(PAYMENT_METHOD).map((v) => <option key={v} value={v}>{v}</option>)}
          </Select>
        </div>
        {(status !== ALL || method !== ALL) && (
          <button className="btn-ghost btn-sm self-start" onClick={resetFilters}>Clear filters</button>
        )}
      </div>

      <div className="card overflow-hidden">
        {loading ? <Loader label="Loading payments…" /> : rows.length === 0 ? (
          <div className="p-5"><EmptyState icon={CreditCard} title="No payments found" description="Try changing your filters." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-900/8 bg-cream-100/70 text-[11px] font-bold uppercase tracking-wider text-navy-600/60">
                  <th className="px-5 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/5">
                {rows.map((p) => (
                  <tr key={p.id} className="transition hover:bg-cream-100/50">
                    <td className="px-5 py-3">
                      <span className="flex items-center gap-2 font-bold text-navy-900"><ReceiptText size={15} className="text-gold-600" />{p.order_number || `#${p.order_id || p.id}`}</span>
                      <span className="mt-0.5 block text-[10px] text-navy-600/50">Payment #{p.id}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-navy-800">{p.customer_name || 'Guest'}</span>
                      <span className="mt-0.5 block text-xs text-navy-600/60">{p.customer_phone || '—'}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-navy-700">
                      <span className="inline-flex items-center gap-1.5">
                        {p.payment_method === PAYMENT_METHOD.ONLINE_PAYMENT ? <CreditCard size={14} className="text-gold-600" /> : <Banknote size={14} className="text-emerald-600" />}
                        {p.payment_method || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-navy-600/75">{p.transaction_reference || p.reference || p.payment_reference || '—'}</td>
                    <td className="px-4 py-3"><StatusBadge status={p.payment_status || p.status || 'Pending'} /></td>
                    <td className="px-4 py-3 text-right font-bold text-navy-900">{money(p.amount)}</td>
                    <td className="px-5 py-3 text-xs text-navy-600/75">
                      {formatDateTime(p.created_at || p.paid_at)}
                      <span className="mt-0.5 block text-[10px] text-navy-600/45">{formatDate(p.paid_at)}</span>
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

      <p className="mt-4 flex items-center gap-2 text-xs text-navy-600/60"><ShieldCheck size={14} className="text-emerald-600" />Payment records are kept for audit and reconciliation purposes.</p>
    </div>
  );
}
