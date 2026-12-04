import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight, ShieldCheck, MapPin } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { money } from '../utils/format';
import { EmptyState, Loader, ConfirmDialog, AreaNotice } from '../components/ui';
import { useState } from 'react';

export default function Cart() {
  const { items, subtotal, loading, updateItem, removeItem, clearCart, count } = useCart();
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="container-af py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="eyebrow">Your basket</span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">Shopping cart</h1>
          <p className="mt-2 text-sm text-navy-600/70">{count} item{count === 1 ? '' : 's'} ready for checkout.</p>
        </div>
        <Link to="/menu" className="btn-outline btn-sm">Continue shopping <ArrowRight size={14} /></Link>
      </div>

      {loading ? <Loader label="Opening your basket…" /> : items.length === 0 ? (
        <EmptyState
          icon={ShoppingBag} title="Your cart is empty"
          description="Add some delicious Arabian food from our menu — mandi, biriyani, shawarma and more."
          action={<Link to="/menu" className="btn-primary">Explore the menu <ArrowRight size={16} /></Link>}
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {items.map((item) => {
              const price = Number(item.effective_price || item.current_price || item.unit_price || 0);
              return (
                <div key={item.id} className="card flex gap-4 p-4 sm:gap-5 sm:p-5">
                  <img src={item.image_url || 'https://images.unsplash.com/photo-1546039907-7fa05f864c02?auto=format&fit=crop&w=400&q=70'} alt={item.food_name} className="h-24 w-24 shrink-0 rounded-xl object-cover sm:h-28 sm:w-28" />
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-base font-bold text-navy-900 sm:text-lg">{item.food_name}</p>
                        <p className="mt-1 text-xs text-navy-600/60">{money(price)} each</p>
                        {Number(item.is_available) === 0 && <p className="mt-1 text-xs font-bold text-red-600">Currently unavailable</p>}
                      </div>
                      <button onClick={() => removeItem(item.food_id)} className="rounded-lg p-2 text-navy-600/50 transition hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${item.food_name}`}><Trash2 size={17} /></button>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center rounded-xl border border-navy-900/10 bg-white">
                        <button onClick={() => updateItem(item.food_id, Number(item.quantity) - 1)} className="p-2 text-navy-700 hover:text-gold-600" aria-label="Decrease"><Minus size={15} /></button>
                        <span className="w-8 text-center text-sm font-bold">{item.quantity}</span>
                        <button onClick={() => updateItem(item.food_id, Number(item.quantity) + 1)} className="p-2 text-navy-700 hover:text-gold-600" aria-label="Increase"><Plus size={15} /></button>
                      </div>
                      <span className="font-display text-lg font-extrabold text-navy-900">{money(price * Number(item.quantity))}</span>
                    </div>
                  </div>
                </div>
              );
            })}
            <button onClick={() => setConfirmClear(true)} className="text-xs font-bold text-red-600 hover:underline">Clear entire cart</button>
          </div>

          <aside className="h-fit space-y-4 lg:sticky lg:top-24">
            <div className="card p-6">
              <h2 className="font-display text-xl font-bold text-navy-900">Order summary</h2>
              <div className="mt-5 space-y-3 border-b border-navy-900/8 pb-5 text-sm">
                <div className="flex justify-between"><span className="text-navy-600">Subtotal ({count} items)</span><span className="font-bold text-navy-900">{money(subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-navy-600">Delivery</span><span className="text-navy-600/60">Calculated at checkout</span></div>
                <div className="flex justify-between"><span className="text-navy-600">Discounts</span><span className="text-navy-600/60">At checkout</span></div>
              </div>
              <div className="mt-5 flex items-center justify-between">
                <span className="text-sm font-bold text-navy-900">Subtotal</span>
                <span className="font-display text-2xl font-extrabold text-navy-900">{money(subtotal)}</span>
              </div>
              <Link to="/checkout" className="btn-primary mt-6 w-full">Proceed to checkout <ArrowRight size={16} /></Link>
              <p className="mt-3 text-center text-[10px] text-navy-600/50">Prices in LKR · Pay in cash on delivery.</p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="flex items-center gap-2 text-xs font-bold text-emerald-800"><ShieldCheck size={15} /> Secure ordering</p>
              <p className="mt-1 text-[11px] leading-relaxed text-emerald-900/70">Your order total is calculated by our server. Cash on Delivery is available.</p>
            </div>
            <AreaNotice compact />
            <div className="flex items-center gap-2 px-1 text-[11px] text-navy-600/60"><MapPin size={13} className="text-gold-600" /> Sri Lanka only · Four delivery areas</div>
          </aside>
        </div>
      )}

      <ConfirmDialog open={confirmClear} onClose={() => setConfirmClear(false)} onConfirm={clearCart} title="Clear your cart?" message="All items will be removed from your cart." confirmLabel="Clear cart" danger />
    </div>
  );
}
