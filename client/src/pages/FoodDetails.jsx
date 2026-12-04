import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock3, Flame, Minus, Plus, ShoppingBag, Star, MapPin, ShieldCheck } from 'lucide-react';
import { foodApi, reviewApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import { useCart } from '../context/CartContext';
import { money } from '../utils/format';
import { DELIVERY_UNAVAILABLE_MESSAGE } from '../utils/constants';
import { Loader, EmptyState, Stars, AreaNotice } from '../components/ui';
import FoodCard from '../components/FoodCard';

export default function FoodDetails() {
  const { id } = useParams();
  const food = useAsync(() => foodApi.get(id), [id]);
  const reviews = useAsync(() => reviewApi.list(), []);
  const { addItem } = useCart();
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);

  const f = food.data;
  const related = useAsync(() => f?.category_id ? foodApi.list({ category: String(f.category_id), limit: 5, available: 'true' }) : Promise.resolve({ data: [] }), [f?.category_id]);
  const available = Number(f?.is_available ?? 1) === 1;
  const price = Number(f?.discount_price ?? f?.price ?? 0);

  const handleAdd = async () => {
    if (!available || adding) return;
    setAdding(true);
    try { await addItem(f.id, qty); } catch { /* toast */ } finally { setAdding(false); }
  };

  if (food.loading) return <div className="container-af py-16"><Loader label="Preparing your dish…" /></div>;
  if (food.error || !f) return <div className="container-af py-16"><EmptyState title="Dish not found" description={food.error} action={<Link to="/menu" className="btn-primary btn-sm">Back to menu</Link>} /></div>;

  return (
    <div className="container-af py-10">
      <Link to="/menu" className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-navy-600 hover:text-gold-600"><ArrowLeft size={15} /> Back to menu</Link>

      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-cream-200">
            <img src={f.image_url || 'https://images.unsplash.com/photo-1546039907-7fa05f864c02?auto=format&fit=crop&w=1200&q=80'} alt={f.name} className="h-full w-full object-cover" />
            {f.discount_price && <span className="absolute left-5 top-5 badge bg-red-600 text-white text-sm">Save {money(Number(f.price) - price)}</span>}
          </div>
        </div>

        <div>
          {f.category_name && <Link to={`/categories/${f.category_slug || ''}`} className="eyebrow hover:underline">{f.category_name}</Link>}
          <h1 className="mt-2 font-display text-4xl font-extrabold leading-tight text-navy-900">{f.name}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {Number(f.is_popular) === 1 && <span className="badge-gold"><Flame size={12} /> Popular</span>}
            <span className="badge-gray flex items-center gap-1.5"><Clock3 size={12} /> {f.preparation_time_minutes || 15} min prep</span>
            <span className="badge-green flex items-center gap-1.5"><ShieldCheck size={12} /> {available ? 'Available' : 'Unavailable'}</span>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-navy-600/80">{f.description || 'Freshly prepared with authentic Mr Bhai spices.'}</p>

          <div className="mt-7 flex items-end gap-3">
            <span className="font-display text-4xl font-extrabold text-navy-900">{money(price)}</span>
            {f.discount_price && <span className="pb-1 text-lg text-navy-600/40 line-through">{money(f.price)}</span>}
          </div>
          <p className="mt-1 text-[11px] text-navy-600/50">All prices in Sri Lankan Rupees (LKR). Delivery charged separately by area.</p>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div className="flex items-center rounded-xl border border-navy-900/10 bg-white">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3 text-navy-700 hover:text-gold-600" aria-label="Decrease"><Minus size={16} /></button>
              <span className="w-10 text-center text-sm font-bold">{qty}</span>
              <button onClick={() => setQty((q) => Math.min(99, q + 1))} className="p-3 text-navy-700 hover:text-gold-600" aria-label="Increase"><Plus size={16} /></button>
            </div>
            <button onClick={handleAdd} disabled={!available || adding} className="btn-primary flex-1 sm:max-w-xs">
              <ShoppingBag size={17} /> {adding ? 'Adding…' : available ? `Add ${qty} to cart · ${money(price * qty)}` : 'Currently unavailable'}
            </button>
            <Link to="/cart" className="btn-outline btn-sm">Go to cart</Link>
          </div>

          <div className="mt-8 rounded-2xl border border-gold-300/50 bg-gold-50 p-4">
            <p className="flex items-center gap-2 text-xs font-bold text-gold-800"><MapPin size={15} /> Delivery availability</p>
            <p className="mt-1.5 text-xs leading-relaxed text-gold-900/80">{DELIVERY_UNAVAILABLE_MESSAGE}</p>
          </div>
        </div>
      </div>

      <div className="mt-16 grid gap-10 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="font-display text-2xl font-bold text-navy-900">Customer reviews</h2>
          <div className="mt-5 space-y-4">
            {(reviews.data || []).slice(0, 5).map((r) => (
              <div key={r.id} className="card p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-bold text-navy-900">{r.user_name || 'Customer'}</p>
                  <Stars value={r.rating} size={14} />
                </div>
                <p className="mt-2 text-sm text-navy-600/75">{r.comment}</p>
              </div>
            ))}
            {!reviews.data?.length && <p className="rounded-xl bg-white p-6 text-center text-sm text-navy-600/60">No reviews yet. Be the first to share your experience after your order!</p>}
          </div>
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">You may also like</h2>
          <div className="mt-5 grid gap-4">
            {(related.data || []).filter((r) => r.id !== f.id).slice(0, 3).map((r) => <FoodCard key={r.id} food={r} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
