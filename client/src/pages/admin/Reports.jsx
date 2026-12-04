import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ChartNoAxesCombined, CalendarDays, BarChart3, MapPinned, ShoppingBag,
  TrendingUp, ReceiptText, Truck, BadgePercent, Download,
} from 'lucide-react';
import { adminApi } from '../../api';
import {
  Field, Input, Select, Loader, EmptyState, Alert, StatCard,
} from '../../components/ui';
import { money, moneyShort, formatDate } from '../../utils/format';

const pad = (n) => String(n).padStart(2, '0');
const toYMD = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const defaultTo = () => new Date();
const defaultFrom = () => { const d = new Date(); d.setDate(d.getDate() - 30); return d; };

const emptyRange = () => ({ from: toYMD(defaultFrom()), to: toYMD(defaultTo()), groupBy: 'day' });

export default function Reports() {
  const [form, setForm] = useState(emptyRange);
  const [applied, setApplied] = useState(emptyRange);
  const [report, setReport] = useState(null);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [areasLoading, setAreasLoading] = useState(true);

  const loadSales = useCallback(async (params) => {
    setLoading(true);
    try {
      const res = await adminApi.salesReport(params);
      setReport(res.data || null);
    } catch (err) {
      toast.error(err.message || 'Could not load sales report.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAreas = useCallback(async () => {
    setAreasLoading(true);
    try {
      const res = await adminApi.areaReport();
      setAreas(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error(err.message || 'Could not load area breakdown.');
    } finally {
      setAreasLoading(false);
    }
  }, []);

  useEffect(() => { loadSales(applied); }, [loadSales, applied]);
  useEffect(() => { loadAreas(); }, [loadAreas]);

  const submit = (e) => {
    e.preventDefault();
    if (form.from && form.to && form.from > form.to) {
      toast.error('The start date must be before the end date.');
      return;
    }
    setApplied({ ...form });
  };

  const rows = report?.rows || [];
  const totals = report?.totals || {};
  const maxRevenue = Math.max(...rows.map((r) => Number(r.revenue || 0)), 1);
  const totalAreaRevenue = areas.reduce((sum, a) => sum + Number(a.revenue || 0), 0);

  const exportCsv = () => {
    if (!rows.length) { toast.error('No rows to export.'); return; }
    const header = ['Period', 'Orders', 'Subtotal', 'Discount', 'Delivery', 'Revenue'];
    const lines = rows.map((r) => [r.period, r.orders, r.subtotal, r.discount, r.delivery, r.revenue].join(','));
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mr-bhai-sales-${applied.from}-to-${applied.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Sales report exported.');
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />Overview</span>
          <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">Sales Reports</h1>
          <p className="mt-1 text-sm text-navy-600/70">Revenue performance and delivery area breakdown for Mr Bhai.</p>
        </div>
        <button className="btn-outline btn-sm self-start" onClick={exportCsv}><Download size={14} /> Export CSV</button>
      </div>

      <form onSubmit={submit} className="card mb-6 p-5">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-navy-900"><CalendarDays size={16} className="text-gold-600" />Report period</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <Field label="From" required>
            <Input type="date" value={form.from} max={form.to || undefined} onChange={(e) => setForm({ ...form, from: e.target.value })} />
          </Field>
          <Field label="To" required>
            <Input type="date" value={form.to} min={form.from || undefined} onChange={(e) => setForm({ ...form, to: e.target.value })} />
          </Field>
          <Field label="Group results by">
            <Select value={form.groupBy} onChange={(e) => setForm({ ...form, groupBy: e.target.value })}>
              <option value="day">Day</option>
              <option value="month">Month</option>
              <option value="year">Year</option>
            </Select>
          </Field>
          <button type="submit" className="btn-primary w-full lg:w-auto" disabled={loading}>
            {loading ? 'Generating…' : 'Generate report'}
          </button>
        </div>
        <p className="mt-3 flex items-center gap-2 text-xs text-navy-600/60">
          <CalendarDays size={13} /> Showing {formatDate(applied.from)} – {formatDate(applied.to)} · grouped by {applied.groupBy} · {report?.currency || 'LKR'}
        </p>
      </form>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total orders" value={totals.orders ?? 0} sub="In selected period" icon={ShoppingBag} tone="navy" />
        <StatCard label="Net revenue" value={money(totals.revenue)} sub="After discounts & delivery" icon={TrendingUp} tone="gold" />
        <StatCard label="Revenue peak" value={rows.length ? money(Math.max(...rows.map((r) => Number(r.revenue || 0)))) : money(0)} sub="Best single period" icon={BarChart3} tone="green" />
        <StatCard label="Delivery areas" value={areas.length} sub="Sri Lanka only" icon={MapPinned} tone="blue" />
      </div>

      <div className="card mb-6 overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-navy-900/8 px-5 py-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><ChartNoAxesCombined size={16} className="text-gold-600" />Revenue by period</h2>
          <span className="text-xs text-navy-600/50">{rows.length} period{rows.length === 1 ? '' : 's'}</span>
        </div>
        {loading ? <Loader label="Loading sales report…" /> : rows.length === 0 ? (
          <div className="p-5"><EmptyState icon={BarChart3} title="No sales in this period" description="Try widening the date range." /></div>
        ) : (
          <>
            <div className="p-5">
              <div className="flex h-52 items-end gap-1.5 overflow-x-auto pb-1 sm:gap-3">
                {rows.map((r, i) => {
                  const revenue = Number(r.revenue || 0);
                  const height = Math.max(4, (revenue / maxRevenue) * 100);
                  return (
                    <div key={`${r.period}-${i}`} className="group flex min-w-[38px] flex-1 flex-col items-center justify-end gap-2">
                      <span className="hidden text-[10px] font-bold text-navy-700 sm:block">{moneyShort(revenue)}</span>
                      <div
                        className="w-full max-w-14 rounded-t-md bg-gradient-to-t from-gold-500 to-gold-300 shadow-gold transition-all duration-300 group-hover:from-navy-800 group-hover:to-navy-600"
                        style={{ height: `${height}%` }}
                        title={`${r.period}: ${money(revenue)}`}
                      />
                      <span className="w-full truncate text-center text-[9px] font-semibold text-navy-600/60">{r.period}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center gap-2 border-t border-navy-900/5 pt-3 text-[11px] text-navy-600/60">
                <span className="h-2.5 w-2.5 rounded-sm bg-gold-400" /> Net revenue (LKR)
              </div>
            </div>
            <div className="overflow-x-auto border-t border-navy-900/8">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="bg-cream-100/70 text-[11px] font-bold uppercase tracking-wider text-navy-600/60">
                    <th className="px-5 py-3">Period</th>
                    <th className="px-4 py-3 text-center">Orders</th>
                    <th className="px-4 py-3 text-right">Subtotal</th>
                    <th className="px-4 py-3 text-right"><span className="inline-flex items-center gap-1"><BadgePercent size={12} /> Discount</span></th>
                    <th className="px-4 py-3 text-right"><span className="inline-flex items-center gap-1"><Truck size={12} /> Delivery</span></th>
                    <th className="px-5 py-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-900/5">
                  {rows.map((r, i) => (
                    <tr key={`${r.period}-${i}`} className="transition hover:bg-cream-100/40">
                      <td className="px-5 py-3 font-bold text-navy-900">{r.period}</td>
                      <td className="px-4 py-3 text-center text-navy-700">{r.orders ?? 0}</td>
                      <td className="px-4 py-3 text-right text-navy-700">{money(r.subtotal)}</td>
                      <td className="px-4 py-3 text-right text-red-600">− {money(r.discount)}</td>
                      <td className="px-4 py-3 text-right text-navy-700">{money(r.delivery)}</td>
                      <td className="px-5 py-3 text-right font-bold text-navy-900">{money(r.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-gold-400/40 bg-cream-100/60 font-bold text-navy-900">
                    <td className="px-5 py-3">Total</td>
                    <td className="px-4 py-3 text-center">{totals.orders ?? 0}</td>
                    <td className="px-4 py-3 text-right" colSpan={3}>{report?.currency || 'LKR'}</td>
                    <td className="px-5 py-3 text-right text-gold-700">{money(totals.revenue)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="card mb-6 overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-navy-900/8 px-5 py-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><MapPinned size={16} className="text-gold-600" />Revenue by delivery area</h2>
          <span className="text-xs text-navy-600/50">Lifetime totals</span>
        </div>
        {areasLoading ? <Loader label="Loading area breakdown…" /> : areas.length === 0 ? (
          <div className="p-5"><EmptyState icon={MapPinned} title="No area data" description="Area statistics will appear once orders are placed." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="bg-cream-100/70 text-[11px] font-bold uppercase tracking-wider text-navy-600/60">
                  <th className="px-5 py-3">Delivery area</th>
                  <th className="px-4 py-3 text-center">Orders</th>
                  <th className="px-4 py-3 text-right">Revenue</th>
                  <th className="px-5 py-3 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/5">
                {areas.map((a) => {
                  const share = totalAreaRevenue ? (Number(a.revenue || 0) / totalAreaRevenue) * 100 : 0;
                  return (
                    <tr key={a.delivery_area} className="transition hover:bg-cream-100/40">
                      <td className="px-5 py-3 font-semibold text-navy-900">{a.delivery_area}</td>
                      <td className="px-4 py-3 text-center text-navy-700">{a.orders ?? 0}</td>
                      <td className="px-4 py-3 text-right font-bold text-navy-900">{money(a.revenue)}</td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-navy-900/8">
                            <div className="h-full rounded-full bg-gold-400" style={{ width: `${Math.min(100, share)}%` }} />
                          </div>
                          <span className="w-12 text-right text-xs text-navy-600/70">{share.toFixed(1)}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Alert type="info">
        Reports reflect completed order data. Delivery is available only in Maradankadawala, Ihala Puliyanakulam, Ganewalpola and Kekirawa, Sri Lanka.
      </Alert>
      <span className="sr-only"><ReceiptText size={12} /> Sales reporting</span>
    </div>
  );
}
