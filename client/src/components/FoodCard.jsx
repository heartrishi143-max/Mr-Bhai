import { Link } from 'react-router-dom';
import { Clock, Plus, Flame, Check } from 'lucide-react';
import { money } from '../utils/format';
import { useCart } from '../context/CartContext';
import { useState } from 'react';

export default function FoodCard({ food }) {
  const { addItem } = useCart();
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState(false);
  const available = Number(food?.is_available ?? 1) === 1;
  const price = Number(food.discount_price ?? food.price);

  const handleAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!available || adding) return;
    setAdding(true);
    try {
      await addItem(food.id, 1);
      setDone(true);
      setTimeout(() => setDone(false), 1200);
    } catch { /* toast handled in context */ }
    finally { setAdding(false); }
  };

  return (
    <article className="card card-hover group flex h-full flex-col overflow-hidden">
      <Link to={`/food/${food.id}`} className="relative block aspect-[4/3] overflow-hidden bg-cream-200">
        <img
          src={food.image_url || 'https://images.unsplash.com/photo-1546039907-7fa05f864c02?auto=format&fit=crop&w=800&q=70'}
          alt={food.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
          onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1546039907-7fa05f864c02?auto=format&fit=crop&w=800&q=70'; }}
        />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-navy-950/70 to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {Number(food.is_popular) === 1 && <span className="badge bg-gold-400 text-navy-950"><Flame size={11} /> Popular</span>}
          {food.discount_price && <span className="badge bg-red-600 text-white">-{Math.round((1 - Number(food.discount_price) / Number(food.price)) * 100)}%</span>}
        </div>
        {!available && <div className="absolute inset-0 grid place-items-center bg-navy-950/60"><span className="badge bg-white text-navy-900">Currently unavailable</span></div>}
        <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-navy-800">
          <Clock size={12} className="text-gold-600" /> {food.preparation_time_minutes || 15} min
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        {food.category_name && <p className="text-[10px] font-bold uppercase tracking-widest text-gold-600">{food.category_name}</p>}
        <Link to={`/food/${food.id}`} className="mt-1 font-display text-base font-bold leading-snug text-navy-900 transition hover:text-gold-600">{food.name}</Link>
        <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-navy-600/70">{food.description || 'A delicious Mr Bhai favourite, prepared fresh for you.'}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <div>
            <span className="font-display text-lg font-extrabold text-navy-900">{money(price)}</span>
            {food.discount_price && <span className="ml-2 text-xs text-navy-600/40 line-through">{money(food.price)}</span>}
          </div>
          <button
            onClick={handleAdd} disabled={!available || adding}
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition ${done ? 'bg-emerald-500 text-white' : 'bg-navy-800 text-gold-300 hover:bg-gold-400 hover:text-navy-950'}`}
            aria-label={`Add ${food.name} to cart`}
          >{done ? <Check size={16} /> : <Plus size={18} />}</button>
        </div>
      </div>
    </article>
  );
}
