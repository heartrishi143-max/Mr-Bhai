import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, ArrowRight, ReceiptText, Clock3, MapPin, RefreshCw } from 'lucide-react';
import { orderApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import { useNotifications } from '../context/NotificationContext';
import { Loader, EmptyState, StatusBadge, Pagination } from '../components/ui';
import { money, formatDateTime } from '../utils/format';
import { ORDER_STEPS } from '../utils/constants';

export default function Orders() {
  const [page, setPage] = useState(1);
  const orders = useAsync(() => orderApi.mine({ page, limit: 10 }), [page]);
  const { onOrderEvent, connected } = useNotifications();

  useEffect(() => onOrderEvent(() => orders.reload()), [onOrderEvent]);

  return (
    <div className="container-af py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><span className="eyebrow">Order history</span><h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">My orders</h1>
          <p className="mt-2 text-sm text-navy-600/70">Track, review and revisit everything you've ordered.</p></div>
        <div className="flex items-center gap-2">
          <span className={`badge ${connected ? 'badge-green' : 'badge-gray'}`}><span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-navy-500'}`} /> {connected ? 'Live updates on' : 'Updates offline'}</span>
          <button onClick={orders.reload} className="btn-outline btn-sm"><RefreshCw size={14} /> Refresh</button>
        </div>
      </div>

      <div className="mt-8">
        {orders.loading ? <Loader /> : orders.error ? <EmptyState title="Couldn't load orders" description={orders.error} action={<button className="btn-primary btn-sm" onClick={orders.reload}>Try again</button>} /> : orders.data?.length ? (
          <div className="space-y-4">
            {orders.data.map((o) => (
              <div key={o.id} className="card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Link to={`/orders/${o.order_number}`} className="font-display text-lg font-bold text-navy-900 hover:text-gold-600">{o.order_number}</Link>
                      <StatusBadge status={o.status} />
                      <StatusBadge status={o.payment_status} />
                    </div>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-navy-600/60">
                      <span className="inline-flex items-center gap-1.5"><Clock3 size={13} /> {formatDateTime(o.created_at)}</span>
                      <span className="inline-flex items-center gap-1.5"><MapPin size={13} /> {o.delivery_area}, Sri Lanka</span>
                      <span>{o.items?.length || 0} item(s)</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-xl font-extrabold text-navy-900">{money(o.total_amount)}</p>
                    <p className="text-[10px] text-navy-600/50">{o.payment_method}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-navy-900/5 pt-4">
                  {ORDER_STEPS.map((step, i) => {
                    const current = ORDER_STEPS.indexOf(o.status);
                    const done = o.status === 'Cancelled' ? false : i <= current;
                    return <span key={step} className={`h-1.5 flex-1 min-w-6 rounded-full ${done ? 'bg-gold-400' : 'bg-navy-900/8'}`} title={step} />;
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-md truncate text-xs text-navy-600/70">{o.items?.map((i) => `${i.quantity}× ${i.food_name}`).join(' · ')}</p>
                  <div className="flex gap-2">
                    <a href={orderApi.invoiceUrl(o.order_number)} target="_blank" rel="noreferrer" className="btn-ghost btn-sm"><ReceiptText size={14} /> Invoice</a>
                    <Link to={`/orders/${o.order_number}`} className="btn-navy btn-sm">Track order <ArrowRight size={14} /></Link>
                  </div>
                </div>
              </div>
            ))}
            <Pagination page={page} pages={orders.result?.pagination?.totalPages} onPage={setPage} total={orders.result?.pagination?.total} />
          </div>
        ) : (
          <EmptyState icon={ShoppingBag} title="No orders yet" description="Your first Mr Bhai feast is only a few clicks away."
            action={<Link to="/menu" className="btn-primary">Explore the menu <ArrowRight size={16} /></Link>} />
        )}
      </div>
    </div>
  );
}
