import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock, Instagram, Facebook, Youtube, Send, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Logo } from './ui';
import { SUPPORTED_DELIVERY_AREAS } from '../utils/constants';

export default function Footer() {
  const [email, setEmail] = useState('');
  const subscribe = (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast.error('Please enter a valid email address');
    toast.success('Thank you! You are on the Mr Bhai list.');
    setEmail('');
  };

  return (
    <footer className="relative overflow-hidden bg-navy-950 text-cream-200/70">
      <div className="pointer-events-none absolute inset-0 bg-arabian-pattern opacity-40" />
      <div className="relative">
        <div className="container-af grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Logo light />
            <p className="mt-5 max-w-sm text-sm leading-relaxed">
              Authentic Arabian flavours crafted with care in Sri Lanka. From slow-cooked mandi to sizzling grills — delivered to your door.
            </p>
            <p className="mt-3 font-arabic text-lg text-gold-400/80">طعم الجزيرة العربية في سريلانكا</p>
            <form onSubmit={subscribe} className="mt-6 flex max-w-sm gap-2">
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email for offers" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-cream-100 placeholder:text-cream-200/40 focus:border-gold-400 focus:outline-none" />
              <button className="btn-primary btn-sm px-4" aria-label="Subscribe"><Send size={16} /></button>
            </form>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-widest text-gold-300">Explore</h4>
            <ul className="mt-5 space-y-3 text-sm">
              {[['/', 'Home'], ['/menu', 'Food Menu'], ['/categories', 'Categories'], ['/about', 'About Us'], ['/faq', 'FAQ'], ['/contact', 'Contact Us']].map(([to, label]) => (
                <li key={to}><Link to={to} className="inline-flex items-center gap-2 transition hover:text-gold-300"><ArrowRight size={12} /> {label}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-widest text-gold-300">Delivery Areas</h4>
            <p className="mt-3 text-xs leading-relaxed text-cream-200/50">Sri Lanka only. We deliver to:</p>
            <ul className="mt-4 space-y-3 text-sm">
              {SUPPORTED_DELIVERY_AREAS.map((area) => (
                <li key={area} className="inline-flex items-center gap-2"><MapPin size={13} className="text-gold-400" /> {area}</li>
              ))}
            </ul>
            <p className="mt-4 rounded-lg border border-gold-400/20 bg-gold-400/5 p-3 text-xs leading-relaxed text-gold-200/80">
              Delivery is not available in any other area.
            </p>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-widest text-gold-300">Get in Touch</h4>
            <ul className="mt-5 space-y-4 text-sm">
              <li className="flex gap-3"><MapPin size={16} className="mt-0.5 shrink-0 text-gold-400" /> Maradankadawala, Anuradhapura, Sri Lanka</li>
              <li className="flex gap-3"><Phone size={16} className="mt-0.5 shrink-0 text-gold-400" /> +94 789313861</li>
              <li className="flex gap-3"><Mail size={16} className="mt-0.5 shrink-0 text-gold-400" /> hello@arabianfood.lk</li>
              <li className="flex gap-3"><Clock size={16} className="mt-0.5 shrink-0 text-gold-400" /> Daily 10:00 – 23:00</li>
            </ul>
            <div className="mt-5 flex gap-2">
              {[Instagram, Facebook, Youtube].map((Icon, i) => (
                <a key={i} href="https://www.instagram.com/" target="_blank" rel="noreferrer" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 transition hover:border-gold-400 hover:text-gold-300" aria-label="Social link"><Icon size={16} /></a>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-white/8">
          <div className="container-af flex flex-col items-center justify-between gap-3 py-5 text-center text-xs sm:flex-row sm:text-left">
            <p>© {new Date().getFullYear()} Mr Bhai. All rights reserved. Made with ♥ in Sri Lanka.</p>
            <p className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Now delivering in four areas across Sri Lanka</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
