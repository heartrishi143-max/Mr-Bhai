import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu, X, ShoppingBag, User, ChevronDown, LogOut, LayoutDashboard,
  Bike, Phone, MapPin, Search,
} from 'lucide-react';
import { Logo } from './ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { SUPPORTED_DELIVERY_AREAS } from '../utils/constants';
import { avatarSrc } from '../utils/format';

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/menu', label: 'Food Menu' },
  { to: '/categories', label: 'Categories' },
  { to: '/about', label: 'About Us' },
  { to: '/contact', label: 'Contact' },
  { to: '/faq', label: 'FAQ' },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const { count } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => { setOpen(false); setAccountOpen(false); }, [location.pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const dashboardLink = user?.role === 'admin' ? '/admin' : user?.role === 'rider' ? '/rider' : user?.role === 'staff' ? '/admin' : '/account';

  return (
    <header className="sticky top-0 z-50">
      <div className="hidden bg-navy-950 text-cream-200/80 lg:block">
        <div className="container-af flex h-9 items-center justify-between text-[11px] font-medium">
          <span className="inline-flex items-center gap-2">
            <MapPin size={13} className="text-gold-400" />
            Sri Lanka only · Delivering in {SUPPORTED_DELIVERY_AREAS.join(' · ')}
          </span>
          <span className="inline-flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5"><Phone size={12} className="text-gold-400" /> +94 789313861</span>
            <span className="text-gold-300/70">|</span>
            <span>Daily 10:00 – 23:00</span>
          </span>
        </div>
      </div>

      <div className={`border-b border-white/5 transition-all duration-300 ${scrolled ? 'glass-dark shadow-lg' : 'bg-navy-900'}`}>
        <div className="container-af flex h-[72px] items-center justify-between gap-4">
          <Logo light />

          <nav className="hidden items-center gap-1 lg:flex">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) => `rounded-lg px-3 py-2 text-[13px] font-semibold transition ${
                  isActive ? 'bg-gold-400/15 text-gold-300' : 'text-cream-100/75 hover:bg-white/5 hover:text-cream-100'
                }`}
              >{l.label}</NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link to="/menu" className="hidden rounded-xl p-2.5 text-cream-100/80 transition hover:bg-white/10 sm:block" aria-label="Search food"><Search size={19} /></Link>
            <Link to="/cart" className="relative rounded-xl p-2.5 text-cream-100/80 transition hover:bg-white/10" aria-label="Shopping cart">
              <ShoppingBag size={20} />
              {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold-400 px-1 text-[10px] font-extrabold text-navy-950">{count}</span>}
            </Link>

            {isAuthenticated ? (
              <div className="relative">
                <button onClick={() => setAccountOpen((v) => !v)} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-cream-100 transition hover:bg-white/10">
                  {avatarSrc(user?.avatar_url) ? (
                    <img src={avatarSrc(user.avatar_url)} alt="" className="h-6 w-6 rounded-full object-cover" />
                  ) : (
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-gold-400 text-navy-950"><User size={14} /></span>
                  )}
                  <span className="hidden max-w-24 truncate sm:inline">{user?.name?.split(' ')[0]}</span>
                  <ChevronDown size={13} className={accountOpen ? 'rotate-180 transition' : 'transition'} />
                </button>
                {accountOpen && (
                  <div className="animate-slide-down absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-navy-900/8 bg-white py-2 shadow-xl">
                    <div className="border-b border-navy-900/8 px-4 py-2">
                      <p className="truncate text-sm font-bold text-navy-900">{user?.name}</p>
                      <p className="truncate text-[11px] text-navy-600/60">{user?.email || user?.phone}</p>
                    </div>
                    <Link to="/account" className="flex items-center gap-2 px-4 py-2.5 text-sm text-navy-700 hover:bg-cream-100"><User size={15} /> My Profile</Link>
                    <Link to="/orders" className="flex items-center gap-2 px-4 py-2.5 text-sm text-navy-700 hover:bg-cream-100"><ShoppingBag size={15} /> My Orders</Link>
                    <Link to={dashboardLink} className="flex items-center gap-2 px-4 py-2.5 text-sm text-navy-700 hover:bg-cream-100">
                      {user?.role === 'rider' ? <Bike size={15} /> : <LayoutDashboard size={15} />}
                      {user?.role === 'rider' ? 'Rider Dashboard' : user?.role === 'customer' ? 'My Account' : 'Dashboard'}
                    </Link>
                    <button onClick={() => { logout(); navigate('/'); }} className="flex w-full items-center gap-2 border-t border-navy-900/8 px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50"><LogOut size={15} /> Logout</button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link to="/login" className="rounded-xl px-3 py-2 text-xs font-bold text-cream-100/80 hover:text-gold-300">Log in</Link>
                <Link to="/register" className="btn-primary btn-sm">Sign up</Link>
              </div>
            )}

            <button onClick={() => setOpen((v) => !v)} className="rounded-xl p-2.5 text-cream-100 lg:hidden" aria-label="Toggle menu">
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {open && (
          <div className="animate-slide-down border-t border-white/5 bg-navy-900 px-4 py-4 lg:hidden">
            <nav className="grid gap-1">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `rounded-lg px-3 py-3 text-sm font-semibold ${isActive ? 'bg-gold-400/15 text-gold-300' : 'text-cream-100/80'}`}>{l.label}</NavLink>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-4">
                {isAuthenticated ? (
                  <>
                    <Link to="/account" className="btn-outline btn-sm">My Profile</Link>
                    <button onClick={() => { logout(); navigate('/'); }} className="btn-danger btn-sm">Logout</button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="btn-outline btn-sm">Log in</Link>
                    <Link to="/register" className="btn-primary btn-sm">Sign up</Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
