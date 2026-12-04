import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowUpRight, CalendarDays, CheckCircle2, ClipboardList, Clock3,
  MapPinned, ShoppingBag, TrendingUp, UtensilsCrossed, Users, Wallet, XCircle,
} from 'lucide-react';
import { adminApi } from '../../api';
import { AreaNotice, EmptyState, Loader, StatCard, StatusBadge } from '../../components/ui';
import { money, moneyShort } from '../../utils/format';

const quickLinks = [
  { to: '/admin/orders', label: 'Manage Orders', hint: 'Review and update live orders', icon: ClipboardList },
  { to: '/admin/foods', label: 'Manage Foods', hint: 'Prices, availability and stock', icon: UtensilsCrossed },
  { to: '/admin/areas', label: 'Delivery Areas', hint: 'Fees and coverage rules', icon: MapPinned },
];

function shortDay(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || '—');
  return date.toLocaleDateString('en-LK', { month: 'short', day: 'numeric' });
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await adminApi.dashboard();
        if (active) setData(res.data || {});
      } catch (err) {
        if (active) toast.error(err.message || 'Could not load the dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  if (loading) return <Loader full label="Loading dashboard…" />;

  const totals = data?.totals || {};
  const popularFoods = Array.isArray(data?.popularFoods) ? data.popularFoods : [];
  const salesByDay = Array.isArray(data?.salesByDay) ? data.salesByDay.slice(-14) : [];
  const byStatus = Array.isArray(data?.byStatus) ? data.byStatus : [];
  const maxRevenue = Math.max(1, ...salesByDay.map((s) => Number(s.revenue || 0)));
  const statusTotal = byStatus.reduce((sum, s) => sum + Number(s.count || 0), 0);

  return (
    <div className="space-y-7">
      <div>
        <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />Overview</span>
        <h1 className="section-title mt-3 text-3xl">Admin Dashboard</h1>
        <p className="section-subtitle">A live snapshot of Mr Bhai orders, revenue and menu performance.</p>
      </div>

      <AreaNotice />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Orders" value={totals.total_orders ?? 0} sub="All time" icon={ShoppingBag} tone="navy" />
        <StatCard label="Total Revenue" value={money(totals.total_revenue)} sub="All time earnings" icon={Wallet} />
        <StatCard label="Today's Sales" value={money(totals.todays_sales)} sub={`${totals.todays_orders ?? 0} orders today`} icon={CalendarDays} tone="green" />
        <StatCard label="Monthly Sales" value={money(totals.monthly_sales)} sub="This month" icon={TrendingUp} />
        <StatCard label="Pending Orders" value={totals.pending_orders ?? 0} sub="Need attention" icon={Clock3} tone="gold" />
        <StatCard label="Completed Orders" value={totals.completed_orders ?? 0} sub="Delivered successfully" icon={CheckCircle2} tone="green" />
        <StatCard label="Total Customers" value={totals.total_customers ?? 0} sub={`${totals.new_today ?? 0} new today`} icon={Users} tone="blue" />
        <StatCard label="Cancelled Orders" value={totals.cancelled_orders ?? 0} sub="Need review" icon={XCircle} tone="red" />
      </section>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-navy-900">Revenue · Last 14 Days</h2>
            <p className="mt-1 text-xs text-navy-600/60">Daily order revenue in Sri Lankan Rupees.</p>
          </div>
          <span className="badge-gold"><TrendingUp size={13} /> {money(totals.monthly_sales)} this month</span>
        </div>
        {salesByDay.length === 0 ? (
          <div className="mt-6">
            <EmptyState icon={CalendarDays} title="No sales data yet" description="Revenue will appear here once orders start coming in." />
          </div>
        ) : (
          <div className="no-scrollbar mt-6 overflow-x-auto pb-2">
            <div className="flex h-60 min-w-[720px] items-end gap-2">
              {salesByDay.map((sale, index) => {
                const revenue = Number(sale.revenue || 0);
                const height = Math.max(revenue > 0 ? 6 : 2, Math.round((revenue / maxRevenue) * 100));
                return (
                  <div
                    key={`${sale.day}-${index}`}
                    className="group flex h-full flex-1 flex-col justify-end gap-2"
                    title={`${shortDay(sale.day)} · ${money(revenue)} · ${sale.orders || 0} orders`}
                  >
                    <span className="text-center text-[10px] font-bold text-navy-700 opacity-0 transition group-hover:opacity-100">
                      {moneyShort(revenue)}
                    </span>
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-navy-800 to-gold-400 transition-all duration-300 group-hover:from-navy-700"
                      style={{ height: `${height}%` }}
                    />
                    <span className="text-center text-[10px] font-semibold text-navy-600/60">{shortDay(sale.day)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <p className="mt-3 text-[11px] text-navy-600/50">Amounts shown in LKR · hover a bar for the exact value and order count.</p>
      </section>

      <div className="grid gap-5 lg:grid-cols-5">
        <section className="card overflow-hidden lg:col-span-3">
          <div className="border-b border-navy-900/8 px-5 py-4">
            <h2 className="font-display text-lg font-bold text-navy-900">Popular Foods</h2>
            <p className="mt-1 text-xs text-navy-600/60">Best sellers by quantity ordered.</p>
          </div>
          {popularFoods.length === 0 ? (
            <div className="p-5"><EmptyState icon={UtensilsCrossed} title="No popular foods yet" description="Sales rankings will appear once orders are placed." /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] text-left text-sm">
                <thead className="bg-cream-50 text-[11px] uppercase tracking-wider text-navy-600/60">
                  <tr><th className="px-5 py-3">#</th><th className="px-5 py-3">Food</th><th className="px-5 py-3 text-right">Qty Sold</th><th className="px-5 py-3 text-right">Revenue</th></tr>
                </thead>
                <tbody>
                  {popularFoods.map((food, index) => (
                    <tr key={food.food_id ?? index} className="border-t border-navy-900/5 hover:bg-cream-50/60">
                      <td className="px-5 py-3 text-xs font-bold text-gold-600">{index + 1}</td>
                      <td className="px-5 py-3 font-semibold text-navy-900">{food.food_name || 'Unknown food'}</td>
                      <td className="px-5 py-3 text-right font-semibold text-navy-700">{food.total_qty ?? 0}</td>
                      <td className="px-5 py-3 text-right font-bold text-navy-900">{money(food.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card p-5 sm:p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-bold text-navy-900">Orders by Status</h2>
          <p className="mt-1 text-xs text-navy-600/60">Where current orders stand in the pipeline.</p>
          {byStatus.length === 0 ? (
            <div className="mt-5"><EmptyState icon={ClipboardList} title="No orders yet" /></div>
          ) : (
            <div className="mt-5 space-y-4">
              {byStatus.map((entry) => {
                const count = Number(entry.count || 0);
                const width = statusTotal ? Math.round((count / statusTotal) * 100) : 0;
                return (
                  <div key={entry.status}>
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <StatusBadge status={entry.status} />
                      <span className="text-sm font-bold text-navy-900">{count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-cream-200">
                      <div className="h-full rounded-full bg-gradient-to-r from-navy-700 to-gold-400" style={{ width: `${width}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {data?.orderStatuses && (
            <p className="mt-5 border-t border-navy-900/5 pt-4 text-[11px] text-navy-600/50">
              Tracking statuses: {Array.isArray(data.orderStatuses) ? data.orderStatuses.join(' → ') : data.orderStatuses}
            </p>
          )}
        </section>
      </div>

      <section>
        <h2 className="mb-4 font-display text-lg font-bold text-navy-900">Quick Links</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {quickLinks.map(({ to, label, hint, icon: Icon }) => (
            <Link key={to} to={to} className="card card-hover group flex items-center gap-4 p-5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-700"><Icon size={22} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-sm font-bold text-navy-900">{label}</span>
                <span className="mt-0.5 block text-xs text-navy-600/60">{hint}</span>
              </span>
              <ArrowUpRight size={18} className="shrink-0 text-gold-600 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
