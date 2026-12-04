import { Link } from 'react-router-dom';
import { Bell, CheckCheck, BellRing, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { useNotifications } from '../context/NotificationContext';
import { EmptyState, Loader } from '../components/ui';
import { formatDateTime, timeAgo } from '../utils/format';

export default function Notifications() {
  const { notifications, unreadCount, load, markRead, markAllRead } = useNotifications();

  return (
    <div className="container-af py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><span className="eyebrow">Stay in the loop</span><h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">Notifications</h1>
          <p className="mt-2 text-sm text-navy-600/70">{unreadCount} unread message{unreadCount === 1 ? '' : 's'}.</p></div>
        <div className="flex gap-2">
          <button onClick={load} className="btn-outline btn-sm">Refresh</button>
          {unreadCount > 0 && <button onClick={async () => { await markAllRead(); toast.success('All marked as read'); }} className="btn-navy btn-sm"><CheckCheck size={14} /> Mark all read</button>}
        </div>
      </div>

      <div className="mt-8 mx-auto max-w-3xl space-y-3">
        {notifications.length === 0 ? <EmptyState icon={Bell} title="No notifications yet" description="Order updates and announcements will appear here."
          action={<Link to="/menu" className="btn-primary btn-sm">Explore the menu <ArrowRight size={14} /></Link>} /> : notifications.map((n) => (
          <button key={n.id} onClick={() => !n.is_read && markRead(n.id)} className={`card flex w-full gap-4 p-5 text-left transition ${!n.is_read ? 'border-gold-300 bg-gold-50/40' : 'opacity-80'}`}>
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${!n.is_read ? 'bg-gold-400 text-navy-950' : 'bg-navy-900/8 text-navy-600'}`}>
              {!n.is_read ? <BellRing size={18} /> : <Bell size={18} />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-navy-900">{n.title}</p>
                <span className="text-[10px] text-navy-600/50" title={formatDateTime(n.created_at)}>{timeAgo(n.created_at)}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-navy-600/75">{n.message}</p>
              {n.data?.order_number && <span className="mt-2 inline-block text-xs font-bold text-gold-600">Order {n.data.order_number}</span>}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
