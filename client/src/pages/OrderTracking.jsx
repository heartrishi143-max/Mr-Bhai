import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Truck, Clock3, MapPin, CheckCircle2, PackageCheck, Navigation, Radio } from 'lucide-react';
import { orderApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { Input, Loader, EmptyState, StatusBadge } from '../components/ui';
import LiveMap from '../components/LiveMap';
import { useLiveLocation } from '../hooks/useLiveLocation';
import { formatDateTime } from '../utils/format';
import { ORDER_STEPS } from '../utils/constants';

export default function OrderTracking() {
  const { key: paramKey } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const key = paramKey || params.get('order') || '';
  const [input, setInput] = useState(key);
  const track = useAsync(() => key ? orderApi.tracking(key) : Promise.resolve(null), [key]);
  const { subscribeOrder, unsubscribeOrder, onOrderEvent } = useNotifications();
  const { isAuthenticated } = useAuth();
  const [locations, setLocations] = useState({ rider: null, customer: null });
  const live = useLiveLocation({ role: 'customer', orderId: track.data?.id, orderKey: key });

  const loadLocations = useCallback(async () => {
    if (!key) return;
    try {
      const res = await orderApi.locations(key);
      setLocations({ rider: res.data?.rider || null, customer: res.data?.customer || null });
    } catch { /* live events will fill this in */ }
  }, [key]);

  useEffect(() => { setInput(key); }, [key]);
  useEffect(() => {
    if (!key) return undefined;
    subscribeOrder(key);
    loadLocations();
    const off = onOrderEvent((event, payload) => {
      if (event === 'delivery:location' || event === 'customer:location') {
        setLocations((prev) => ({ ...prev, [payload?.kind]: payload }));
      } else track.reload();
    });
    return () => { unsubscribeOrder(key); off(); };
  }, [key, loadLocations]);

  const t = track.data;
  const current = t ? ORDER_STEPS.indexOf(t.status) : -1;

  return (
    <div className="container-af py-12">
      <div className="mx-auto max-w-3xl text-center">
        <span className="eyebrow justify-center">Live updates</span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">Track your order</h1>
        <p className="mt-2 text-sm text-navy-600/70">Enter the order number from your confirmation to see its live status.</p>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); navigate(input.trim() ? `/track/${encodeURIComponent(input.trim())}` : '/track'); }} className="mx-auto mt-8 flex max-w-2xl gap-2">
        <div className="relative flex-1"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-600/40" />
          <Input className="pl-11" value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. AF-20260101-ABC123" /></div>
        <button className="btn-primary shrink-0">Track</button>
      </form>

      <div className="mx-auto mt-10 max-w-3xl">
        {!key ? <EmptyState icon={PackageCheck} title="Ready to track?" description="Enter your order number above to follow your food from our kitchen to your door." /> : track.loading ? <Loader label="Finding your order…" /> : track.error || !t ? (
          <EmptyState title="Order not found" description={track.error || 'Check the order number and try again.'} action={<Link to="/orders" className="btn-primary btn-sm">My orders</Link>} />
        ) : (
          <div className="card p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="font-display text-xl font-bold text-navy-900">{t.order_number}</p>
                <p className="mt-1 text-xs text-navy-600/60">Placed {formatDateTime(t.created_at)}</p></div>
              <StatusBadge status={t.status} />
            </div>

            {t.estimated_delivery_at && <div className="mt-5 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <Truck size={19} className="text-emerald-700" /><div><p className="text-xs font-bold text-emerald-900">Estimated delivery</p><p className="text-sm text-emerald-800">{formatDateTime(t.estimated_delivery_at)}</p></div>
            </div>}

            <div className="mt-7 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {ORDER_STEPS.map((step, i) => {
                const done = i <= current;
                return <div key={step} className={`rounded-xl border p-3 text-center ${i === current ? 'border-gold-400 bg-gold-50' : done ? 'border-emerald-200 bg-emerald-50/40' : 'border-navy-900/8 bg-cream-50'}`}>
                  <span className={`mx-auto grid h-7 w-7 place-items-center rounded-full ${done ? 'bg-emerald-500 text-white' : 'bg-navy-900/10 text-navy-600/50'}`}>{done ? <CheckCircle2 size={15} /> : <span className="text-[10px] font-bold">{i + 1}</span>}</span>
                  <p className={`mt-2 text-[10px] font-bold leading-tight ${done ? 'text-navy-900' : 'text-navy-600/50'}`}>{step}</p>
                </div>;
              })}
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-cream-50 p-4">
                <p className="flex items-center gap-2 text-xs font-bold text-navy-800"><MapPin size={14} className="text-gold-600" /> Delivery area</p>
                <p className="mt-1 text-sm text-navy-700">{t.delivery_area}, Sri Lanka</p>
                <p className="mt-2 flex items-center gap-2 text-xs font-bold text-navy-800"><Clock3 size={14} className="text-gold-600" /> Payment</p>
                <p className="mt-1 text-sm text-navy-700">{t.payment_method} · {t.payment_status}</p>
              </div>
              <div className="rounded-xl bg-cream-50 p-4">
                <p className="text-xs font-bold text-navy-800">Status history</p>
                <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto">
                  {(t.history || []).map((h) => <div key={h.id} className="flex justify-between gap-2 text-[11px]"><span className="text-navy-700">{h.status}</span><span className="shrink-0 text-navy-600/50">{formatDateTime(h.created_at)}</span></div>)}
                  {!t.history?.length && <p className="text-[11px] text-navy-600/50">No history yet.</p>}
                </div>
              </div>
            </div>
            <div className="mt-6 rounded-2xl border border-navy-900/8 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900"><Radio size={17} className="text-gold-600" /> Live location</h3>
                {isAuthenticated && !['Delivered', 'Cancelled'].includes(t.status) && (
                  <button onClick={() => (live.sharing ? live.stop() : live.start())} disabled={!live.connected} className={live.sharing ? 'btn-danger btn-sm' : 'btn-primary btn-sm'}>
                    <Navigation size={14} /> {live.sharing ? 'Stop sharing' : 'Share my location'}
                  </button>
                )}
              </div>
              <div className="mt-3"><LiveMap points={[
                ...(locations.rider ? [{ ...locations.rider, label: 'Rider' }] : []),
                ...(locations.customer ? [{ ...locations.customer, label: 'You' }] : []),
              ]} /></div>
              <p className="mt-2 text-[11px] text-navy-600/60">{live.error || 'Location is shared only while you keep this page open.'}</p>
            </div>
            <p className="mt-5 text-center text-xs text-navy-600/70">Need help? <Link to="/contact" className="link-gold">Contact us</Link></p>
          </div>
        )}
      </div>
    </div>
  );
}
