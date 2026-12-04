import { Link } from 'react-router-dom';
import { ChefHat, Flame, HeartHandshake, Leaf, MapPin, ArrowRight } from 'lucide-react';
import { SectionHeading, AreaNotice } from '../components/ui';
import { SUPPORTED_DELIVERY_AREAS } from '../utils/constants';

export default function About() {
  return (
    <div>
      <section className="relative overflow-hidden bg-navy-900 py-20 text-cream-100">
        <img src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1800&q=80" alt="Our kitchen" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="pointer-events-none absolute inset-0 bg-arabian-pattern opacity-30" />
        <div className="container-af relative">
          <span className="eyebrow !text-gold-300">Our story</span>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">Bringing the <span className="text-gold-400">Arabian table</span> to Sri Lanka</h1>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-cream-200/75 sm:text-base">Mr Bhai began with a simple idea: authentic, generous Arabian cuisine should be within reach of every home in our neighbourhood. Today, we cook fresh every day and deliver to four communities we proudly call our own.</p>
        </div>
      </section>

      <section className="section container-af">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="relative">
            <img src="https://images.unsplash.com/photo-1544025162-d76694221a52?auto=format&fit=crop&w=1200&q=80" alt="Arabian feast" className="aspect-[4/3] w-full rounded-3xl object-cover shadow-card" />
            <div className="absolute -bottom-6 -right-4 grid h-28 w-28 place-items-center rounded-2xl bg-gold-400 text-center text-navy-950 shadow-gold">
              <div><p className="font-display text-3xl font-extrabold">10+</p><p className="text-[10px] font-bold uppercase tracking-wider">Years of flavour</p></div>
            </div>
          </div>
          <div>
            <SectionHeading eyebrow="Why we cook" title="Tradition meets your table" subtitle="Every dish is prepared with recipes passed down through generations, adapted for the Sri Lankan palate and made fresh to order." />
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {[
                [Flame, 'Authentic recipes', 'Slow-cooked mandi, aromatic biriyani and charcoal-grilled favourites.'],
                [Leaf, 'Fresh ingredients', 'Quality spices, marinated meats and freshly prepared sides.'],
                [ChefHat, 'Made to order', 'Your food leaves our kitchen when you order — never reheated.'],
                [HeartHandshake, 'Community first', 'We employ and serve the neighbourhoods we deliver to.'],
              ].map(([Icon, title, text]) => (
                <div key={title} className="card p-5">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-gold-100 text-gold-600"><Icon size={20} /></span>
                  <h3 className="mt-4 font-display text-lg font-bold text-navy-900">{title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-navy-600/70">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section section-dark bg-pattern">
        <div className="container-af">
          <SectionHeading light center eyebrow="Our home turf" title="Proudly serving four areas"
            subtitle="We keep our delivery radius small so every order arrives hot and fresh." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SUPPORTED_DELIVERY_AREAS.map((area, i) => (
              <div key={area} className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-gold-400/15 text-gold-300"><MapPin size={22} /></span>
                <h3 className="mt-4 font-display text-lg font-bold text-cream-50">{area}</h3>
                <p className="mt-1 text-[11px] text-cream-200/50">Area {String(i + 1).padStart(2, '0')} · Sri Lanka</p>
              </div>
            ))}
          </div>
          <AreaNotice className="mx-auto mt-8 max-w-3xl !border-gold-400/30 !bg-gold-400/10 !text-gold-100" />
          <div className="mt-8 text-center"><Link to="/menu" className="btn-primary">Order from our menu <ArrowRight size={16} /></Link></div>
        </div>
      </section>
    </div>
  );
}
