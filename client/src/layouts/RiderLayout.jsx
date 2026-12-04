import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bike, ClipboardList, History, LogOut, ExternalLink, Menu, X, MapPin } from 'lucide-react';
import { Logo } from '../components/ui';
import { avatarSrc } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

export default function RiderLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [location.pathname]);

  const nav = (
    <div className="flex h-full flex-col bg-navy-950 text-cream-200/75">
      <div className="flex h-[72px] items-center justify-between border-b border-white/8 px-5">
        <Logo light />
        <button className="p-2 lg:hidden" onClick={() => setOpen(false)} aria-label="Close"><X size={20} /></button>
      </div>
      <div className="px-5 py-4 text-xs">
        <p className="font-bold uppercase tracking-[0.2em] text-gold-400/80">Rider Portal</p>
        <p className="mt-1 flex items-center gap-1.5 text-cream-200/50"><MapPin size={12} /> Sri Lanka deliveries</p>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {[
          { to: '/rider', label: 'Assigned Orders', icon: ClipboardList, end: true },
          { to: '/rider/history', label: 'Delivery History', icon: History },
        ].map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold ${isActive ? 'bg-gold-400/15 text-gold-300' : 'hover:bg-white/5'}`}>
            <Icon size={18} /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-white/8 p-3">
        <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-white/5"><ExternalLink size={16} /> Website</Link>
        <button onClick={async () => { await logout(); navigate('/login'); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-red-300 hover:bg-red-500/10"><LogOut size={16} /> Logout</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream-100">
      {open && <div className="fixed inset-0 z-40 bg-navy-950/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>{nav}</aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-navy-900/8 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open"><Menu size={22} /></button>
          <div className="flex items-center gap-2 text-sm font-bold text-navy-900"><Bike size={18} className="text-gold-500" /> Rider Portal {unreadCount > 0 && <span className="badge-gold">{unreadCount} new</span>}</div>
          <div className="flex items-center gap-2">
            {avatarSrc(user?.avatar_url) ? (
              <img src={avatarSrc(user.avatar_url)} alt="" className="h-9 w-9 rounded-full border border-gold-400/50 object-cover" />
            ) : (
              <span className="grid h-9 w-9 place-items-center rounded-full bg-navy-800 text-xs font-bold text-gold-300">{user?.name?.[0]}</span>
            )}
            <span className="hidden text-xs font-bold text-navy-900 sm:block">{user?.name}</span>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
