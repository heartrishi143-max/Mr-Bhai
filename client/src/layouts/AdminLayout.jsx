import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, ShoppingBag, UtensilsCrossed, Tags, Users, UserCog, Bike,
  MapPinned, TicketPercent, CreditCard, Star, Package, ChartNoAxesCombined,
  Settings, ScrollText, ExternalLink, LogOut, Menu, X, Bell, Search,
} from 'lucide-react';
import { Logo } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { avatarSrc, formatDateTime } from '../utils/format';

const groups = [
  {
    label: 'Overview', items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
      { to: '/admin/reports', label: 'Sales Reports', icon: ChartNoAxesCombined },
    ],
  },
  {
    label: 'Menu', items: [
      { to: '/admin/foods', label: 'Foods', icon: UtensilsCrossed },
      { to: '/admin/categories', label: 'Categories', icon: Tags },
      { to: '/admin/inventory', label: 'Inventory', icon: Package },
    ],
  },
  {
    label: 'People', items: [
      { to: '/admin/customers', label: 'Customers', icon: Users },
      { to: '/admin/staff', label: 'Staff', icon: UserCog, adminOnly: true },
      { to: '/admin/riders', label: 'Delivery Riders', icon: Bike },
    ],
  },
  {
    label: 'Operations', items: [
      { to: '/admin/areas', label: 'Delivery Areas', icon: MapPinned },
      { to: '/admin/coupons', label: 'Coupons', icon: TicketPercent },
      { to: '/admin/payments', label: 'Payments', icon: CreditCard },
      { to: '/admin/reviews', label: 'Reviews', icon: Star },
    ],
  },
  {
    label: 'System', items: [
      { to: '/admin/settings', label: 'Restaurant Settings', icon: Settings },
      { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText, adminOnly: true },
    ],
  },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAllRead } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => { setOpen(false); setNotifOpen(false); }, [location.pathname]);

  const side = (
    <div className="flex h-full flex-col bg-navy-950 text-cream-200/70">
      <div className="flex h-[72px] items-center justify-between border-b border-white/8 px-5">
        <Logo light />
        <button className="rounded-lg p-2 text-cream-200/70 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
      </div>
      <div className="border-b border-white/8 px-5 py-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-gold-400/80">Control Center</p>
        <p className="mt-1 text-xs text-cream-200/50">Sri Lanka · LKR · 4 delivery areas</p>
      </div>
      <nav className="no-scrollbar flex-1 overflow-y-auto px-3 py-4">
        {groups.map((group) => {
          const items = group.items.filter((i) => !i.adminOnly || user?.role === 'admin');
          if (!items.length) return null;
          return (
            <div key={group.label} className="mb-5">
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-400/60">{group.label}</p>
              <div className="space-y-0.5">
                {items.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to} to={to} end={end}
                    className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-semibold transition ${
                      isActive ? 'bg-gold-400/15 text-gold-300 shadow-inner' : 'hover:bg-white/5 hover:text-cream-100'
                    }`}
                  >{<Icon size={17} className="shrink-0" />}<span>{label}</span></NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-white/8 p-3">
        <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-semibold transition hover:bg-white/5"><ExternalLink size={16} /> View website</Link>
        <button onClick={async () => { await logout(); navigate('/login'); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold text-red-300 transition hover:bg-red-500/10"><LogOut size={16} /> Logout</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream-100">
      {open && <div className="fixed inset-0 z-40 bg-navy-950/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 transition-transform duration-300 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>{side}</aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-navy-900/8 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 text-navy-700 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <div className="hidden items-center gap-2 rounded-xl bg-cream-100 px-4 py-2 text-navy-600/60 sm:flex">
            <Search size={16} /><span className="text-xs">Mr Bhai · Admin Console</span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="relative">
              <button onClick={() => setNotifOpen((v) => !v)} className="relative rounded-xl border border-navy-900/8 p-2.5 text-navy-700 transition hover:bg-cream-100" aria-label="Notifications">
                <Bell size={18} />
                {unreadCount > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-gold-400 px-1 text-[10px] font-bold text-navy-950">{unreadCount}</span>}
              </button>
              {notifOpen && (
                <div className="animate-slide-down absolute right-0 mt-2 w-80 rounded-xl border border-navy-900/8 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-navy-900/8 px-4 py-3">
                    <p className="text-sm font-bold text-navy-900">Notifications</p>
                    <button onClick={markAllRead} className="text-xs font-bold text-gold-600 hover:underline">Mark all read</button>
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? <p className="p-4 text-center text-xs text-navy-600/60">No notifications yet.</p> : notifications.slice(0, 10).map((n) => (
                      <button key={n.id} onClick={() => !n.is_read && markAllRead()} className="block w-full border-b border-navy-900/5 px-4 py-3 text-left hover:bg-cream-50">
                        <p className="text-xs font-bold text-navy-900">{n.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-navy-600/70">{n.message}</p>
                        <p className="mt-1 text-[10px] text-navy-600/40">{formatDateTime(n.created_at)}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 border-l border-navy-900/8 pl-3">
              {avatarSrc(user?.avatar_url) ? (
                <img src={avatarSrc(user.avatar_url)} alt="" className="h-9 w-9 rounded-full border border-gold-400/50 object-cover" />
              ) : (
                <span className="grid h-9 w-9 place-items-center rounded-full bg-navy-800 text-xs font-bold text-gold-300">{user?.name?.[0]}</span>
              )}
              <div className="hidden sm:block">
                <p className="text-xs font-bold text-navy-900">{user?.name}</p>
                <p className="text-[10px] uppercase tracking-wider text-gold-600">{user?.role}</p>
              </div>
            </div>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
