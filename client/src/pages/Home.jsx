import { Link } from 'react-router-dom';
import {
  ArrowRight, Bike, ShieldCheck, ChefHat, Clock3, MapPin, Star, Flame,
  Sparkles, PhoneCall, CheckCircle2, UtensilsCrossed,
} from 'lucide-react';
import { foodApi, categoryApi, reviewApi, areasApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import { HERO_IMAGE, SUPPORTED_DELIVERY_AREAS, DELIVERY_UNAVAILABLE_MESSAGE } from '../utils/constants';
import { money } from '../utils/format';
import { SectionHeading, Loader, Stars, AreaNotice } from '../components/ui';
import FoodCard from '../components/FoodCard';

const FEATURED = [
  { name: 'Arabian Mandi', image: 'https://images.unsplash.com/photo-1562967914-608f82629447?auto=format&fit=crop&w=900&q=75', blurb: 'Slow-cooked rice, tender meat and royal Arabian spices.' },
  { name: 'Biriyani', image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=75', blurb: 'Fragrant layers of saffron rice and fiery Sri Lankan masala.' },
  { name: 'Shawarma', image: 'https://images.unsplash.com/photo-1529006557810-2740c6335b4c?auto=format&fit=crop&w=900&q=75', blurb: 'Spit-grilled wraps with garlic sauce and fresh salad.' },
  { name: 'Grilled Chicken', image: 'https://images.unsplash.com/photo-1598103442079-342d0e34ec1e?auto=format&fit=crop&w=900&q=75', blurb: 'Charcoal-grilled chicken marinated in Arabian herbs.' },
  { name: 'Kottu', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=900&q=75', blurb: 'Chopped roti, spices and your favourite filling.' },
  { name: 'Burgers', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=75', blurb: 'Juicy patties, soft buns and generous toppings.' },
];

const FALLBACK_REVIEWS = [
  { id: 1, rating: 5, comment: 'The chicken mandi is absolutely incredible. Arrived hot and fresh!', user_name: 'Ahmad' },
  { id: 2, rating: 5, comment: 'Finally, proper Arabian food delivered in Kekirawa. Highly recommend.', user_name: 'Nimal' },
  { id: 3, rating: 4, comment: 'Great shawarma and quick delivery. Will order again.', user_name: 'Fathima' },
];

function AreaChip({ name }) {
  return (
    <Link to="/menu" className="inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-white/5 px-4 py-2 text-xs font-semibold text-cream-100 transition hover:border-gold-400 hover:bg-gold-400/10">
      <MapPin size={13} className="text-gold-400" /> {name}
    </Link>
  );
}

export default function Home() {
  const popular = useAsync(() => foodApi.popular(), []);
  const all = useAsync(() => foodApi.list({ limit: 100, available: 'true', sort: 'popular' }), []);
  const categories = useAsync(() => categoryApi.list(), []);
  const reviews = useAsync(() => reviewApi.list(), []);
  const areas = useAsync(() => areasApi.list(), []);

  const foods = all.data || [];
  const byCategory = (name) => foods.filter((f) => f.category_name === name).slice(0, 4);
  const reviewList = reviews.data?.length ? reviews.data.slice(0, 6) : FALLBACK_REVIEWS;
  const activeAreas = (areas.data || []).filter((a) => Number(a.is_active) === 1);

  return (
    <div>
      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-navy-950">
        <img src={HERO_IMAGE} alt="Arabian feast" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/90 to-navy-950/30" />
        <div className="pointer-events-none absolute inset-0 bg-arabian-pattern opacity-30" />
        <div className="container-af relative grid min-h-[600px] items-center gap-10 py-20 lg:grid-cols-2 lg:py-28">
          <div className="animate-fade-in">
            <span className="eyebrow !text-gold-300"><span className="h-px w-8 bg-gold-400" /> Welcome to Mr Bhai</span>
            <p className="mt-6 font-arabic text-2xl text-gold-400/90">أهلاً وسهلاً بكم</p>
            <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.1] text-cream-50 sm:text-5xl lg:text-6xl">
              A taste of <span className="text-gold-400">Arabia</span>,<br />delivered to your door.
            </h1>
            <p className="mt-6 max-w-xl text-sm leading-relaxed text-cream-200/75 sm:text-base">
              Slow-cooked mandi, aromatic biriyani, sizzling grills and street-food favourites — crafted fresh and delivered across four areas of Sri Lanka.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/menu" className="btn-primary btn-lg">Order Now <ArrowRight size={18} /></Link>
              <Link to="/about" className="btn btn-lg border border-white/20 text-cream-100 hover:border-gold-400 hover:text-gold-300">Our Story</Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-2">
              {(activeAreas.length ? activeAreas.map((a) => a.name) : SUPPORTED_DELIVERY_AREAS).map((name) => <AreaChip key={name} name={name} />)}
            </div>
            <p className="mt-3 text-[11px] text-cream-200/50">Delivering only within these four Sri Lankan areas.</p>
          </div>

          <div className="relative hidden lg:block">
            <div className="relative mx-auto aspect-square max-w-lg">
              <div className="absolute inset-0 rotate-3 rounded-[3rem] border border-gold-400/30" />
              <img
                src="https://images.unsplash.com/photo-1544025162-d76694221a52?auto=format&fit=crop&w=1000&q=80"
                alt="Arabian mandi platter"
                className="relative h-full w-full rounded-[3rem] object-cover shadow-2xl"
              />
              <div className="glass-dark absolute -bottom-6 -left-8 flex items-center gap-3 rounded-2xl px-5 py-4">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-gold-400 text-navy-950"><Star size={20} className="fill-current" /></span>
                <div><p className="font-display text-lg font-bold text-cream-50">4.9 / 5</p><p className="text-[10px] text-cream-200/60">Loved by our customers</p></div>
              </div>
              <div className="glass-dark absolute -right-6 top-8 flex items-center gap-3 rounded-2xl px-5 py-4">
                <Bike size={22} className="text-gold-400" />
                <div><p className="text-xs font-bold text-cream-50">30–35 min</p><p className="text-[10px] text-cream-200/60">Average delivery</p></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE STRIP */}
      <section className="border-b border-navy-900/5 bg-white">
        <div className="container-af grid grid-cols-2 gap-4 py-7 lg:grid-cols-4">
          {[
            [ChefHat, 'Freshly prepared', 'Made to order, every time'],
            [ShieldCheck, 'Quality ingredients', 'Authentic Arabian spices'],
            [Bike, 'Fast delivery', '30–35 minutes average'],
            [PhoneCall, 'Real support', 'Call us any day, 10–23'],
          ].map(([Icon, title, sub]) => (
            <div key={title} className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-600"><Icon size={20} /></span>
              <div><p className="text-xs font-bold text-navy-900 sm:text-sm">{title}</p><p className="text-[10px] text-navy-600/60 sm:text-xs">{sub}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* POPULAR */}
      <section className="section container-af">
        <SectionHeading
          eyebrow="Most loved" title="Popular right now"
          subtitle="The dishes our customers keep coming back for."
          action={<Link to="/menu" className="btn-outline btn-sm mt-4">View full menu <ArrowRight size={15} /></Link>}
        />
        {popular.loading ? <Loader label="Loading popular dishes…" /> : popular.error ? <AreaNotice compact className="max-w-xl" /> : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {popular.data?.slice(0, 8).map((f) => <FoodCard key={f.id} food={f} />)}
          </div>
        )}
      </section>

      {/* CATEGORIES */}
      <section className="section section-dark bg-pattern">
        <div className="container-af">
          <SectionHeading light center eyebrow="Our menu" title="Explore by category"
            subtitle="From royal mandi to sweet treats — there is something for every craving." />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {(categories.data || []).map((c) => (
              <Link key={c.id} to={`/categories/${c.slug}`} className="group card flex flex-col items-center overflow-hidden p-0 text-center">
                <div className="relative aspect-square w-full overflow-hidden bg-cream-200">
                  <img src={c.image_url || FEATURED.find((f) => f.name === c.name)?.image || 'https://images.unsplash.com/photo-1546039907-7fa05f864c02?auto=format&fit=crop&w=500&q=70'}
                    alt={c.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
                </div>
                <div className="w-full px-2 py-4">
                  <p className="text-xs font-bold text-navy-900">{c.name}</p>
                  <p className="mt-1 text-[10px] font-semibold text-gold-600 opacity-0 transition group-hover:opacity-100">Explore →</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* MANDI & BIRIYANI SPECIALS */}
      <section className="section container-af">
        <SectionHeading center eyebrow="Chef's signature" title="Mandi & Biriyani specials"
          subtitle="Our signature rice dishes — slow-cooked with time-honoured recipes." />
        <div className="grid gap-6 lg:grid-cols-2">
          {FEATURED.slice(0, 2).map((item, idx) => (
            <div key={item.name} className={`card card-hover relative overflow-hidden ${idx === 1 ? 'lg:mt-8' : ''}`}>
              <img src={item.image} alt={item.name} loading="lazy" className="h-64 w-full object-cover" />
              <div className="p-6">
                <span className="eyebrow">Signature · {item.name}</span>
                <h3 className="mt-2 font-display text-2xl font-bold text-navy-900">{item.name}</h3>
                <p className="mt-2 text-sm text-navy-600/75">{item.blurb}</p>
                <div className="mt-5 flex items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {byCategory(item.name).map((f) => (
                      <Link key={f.id} to={`/food/${f.id}`} className="rounded-lg bg-cream-100 px-3 py-2 text-xs font-semibold text-navy-800 transition hover:bg-gold-100">{f.name} · {money(Math.min(Number(f.price), Number(f.discount_price || f.price)))}</Link>
                    ))}
                  </div>
                  <Link to={`/categories/${item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} className="btn-primary btn-sm shrink-0">Order <ArrowRight size={14} /></Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAVOURITES */}
      <section className="section bg-cream-200/60">
        <div className="container-af">
          <SectionHeading center eyebrow="Something for everyone" title="More favourites"
            subtitle="Grills, wraps, kottu, burgers — the Mr Bhai classics." />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURED.slice(2).map((item) => {
              const first = byCategory(item.name)[0] || foods.find((f) => f.category_name?.toLowerCase().includes(item.name.split(' ')[0].toLowerCase()));
              return (
                <Link key={item.name} to={first ? `/food/${first.id}` : '/menu'} className="card card-hover group overflow-hidden">
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img src={item.image} alt={item.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
                    <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/10 to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4">
                      <p className="font-display text-lg font-bold text-white">{item.name}</p>
                      <p className="mt-1 line-clamp-2 text-[11px] text-cream-200/80">{item.blurb}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="text-xs font-bold text-gold-600">Explore category</span>
                    <ArrowRight size={16} className="text-gold-600 transition group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* OFFERS */}
      <section className="section container-af">
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 px-6 py-12 text-cream-100 sm:px-12">
          <div className="pointer-events-none absolute inset-0 bg-arabian-pattern opacity-40" />
          <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full border border-gold-400/20" />
          <div className="absolute -bottom-24 right-32 h-64 w-64 rounded-full border border-gold-400/10" />
          <div className="relative grid items-center gap-8 lg:grid-cols-2">
            <div>
              <span className="eyebrow !text-gold-300"><Sparkles size={14} /> Special offers</span>
              <h2 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">Save more on every order</h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-cream-200/70">Use a promo code at checkout and enjoy discounts on your favourites. New customers can start with <strong className="text-gold-300">WELCOME10</strong>.</p>
              <Link to="/menu" className="btn-primary mt-6">Browse the menu <ArrowRight size={16} /></Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[['WELCOME10', '10% off', 'Min. LKR 500'], ['ARABIAN20', '20% off', 'Min. LKR 1,000'], ['SAVE100', 'LKR 100 off', 'Min. LKR 1,000']].map(([code, title, sub]) => (
                <div key={code} className="rounded-2xl border border-dashed border-gold-400/50 bg-white/5 p-4 text-center">
                  <p className="font-display text-sm font-bold tracking-wider text-gold-300">{code}</p>
                  <p className="mt-2 text-lg font-extrabold text-cream-50">{title}</p>
                  <p className="mt-1 text-[10px] text-cream-200/60">{sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* REVIEWS */}
      <section className="section bg-cream-200/60">
        <div className="container-af">
          <SectionHeading center eyebrow="Customer stories" title="Loved across Sri Lanka" subtitle="Real words from our happy customers." />
          <div className="grid gap-5 md:grid-cols-3">
            {reviewList.map((r) => (
              <div key={r.id} className="card p-6">
                <Stars value={r.rating} size={16} />
                <p className="mt-4 text-sm leading-relaxed text-navy-700">“{r.comment}”</p>
                <div className="mt-5 flex items-center gap-3 border-t border-navy-900/8 pt-4">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-gold-100 text-xs font-bold text-gold-700">{r.user_name?.[0] || 'C'}</span>
                  <div><p className="text-xs font-bold text-navy-900">{r.user_name || 'Customer'}</p><p className="text-[10px] text-navy-600/50">Verified order</p></div>
                  <CheckCircle2 size={15} className="ml-auto text-emerald-500" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DELIVERY AREAS */}
      <section className="section container-af">
        <SectionHeading center eyebrow="Where we deliver" title="Four areas. One kitchen."
          subtitle={DELIVERY_UNAVAILABLE_MESSAGE} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SUPPORTED_DELIVERY_AREAS.map((name, i) => {
            const area = (areas.data || []).find((a) => a.name === name);
            return (
              <div key={name} className="card card-hover p-6 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-gold-100 text-gold-600"><MapPin size={22} /></span>
                <h3 className="mt-4 font-display text-lg font-bold text-navy-900">{name}</h3>
                <p className="mt-1 text-[11px] text-navy-600/60">Sri Lanka · Area {i + 1}</p>
                {area && <>
                  <p className="mt-3 text-sm font-bold text-gold-600">{money(area.delivery_charge)} delivery</p>
                  <p className="text-[11px] text-navy-600/60">Min. {money(area.min_order_amount)} · {area.estimated_minutes} min</p>
                </>}
                <Link to="/menu" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-navy-800 hover:text-gold-600">Order now <ArrowRight size={13} /></Link>
              </div>
            );
          })}
        </div>
        <AreaNotice className="mt-8 max-w-4xl mx-auto" />
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/contact" className="btn-outline btn-sm"><PhoneCall size={15} /> Questions? Contact us</Link>
          <Link to="/faq" className="btn-ghost btn-sm">Read our FAQ</Link>
        </div>
      </section>
    </div>
  );
}
