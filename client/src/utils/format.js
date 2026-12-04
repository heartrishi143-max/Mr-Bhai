import { CURRENCY, SUPPORTED_DELIVERY_AREAS } from './constants';
import { API_URL } from '../api/client';

/** Turns a server-side /uploads/... path into a usable image URL. */
export const avatarSrc = (url) => {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  const origin = API_URL.replace(/\/api\/?$/, '');
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
};

export const money = (value) => {
  const n = Number(value || 0);
  return `${CURRENCY} ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const moneyShort = (value) => Number(value || 0).toLocaleString('en-LK');

export const formatDate = (value, opts = {}) => {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-LK', {
    year: 'numeric', month: 'short', day: 'numeric', ...opts,
  });
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-LK', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
};

export const timeAgo = (value) => {
  if (!value) return '';
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  if (Number.isNaN(seconds)) return '';
  if (seconds < 60) return 'just now';
  const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [unit, size] of units) {
    const n = Math.floor(seconds / size);
    if (n >= 1) return `${n} ${unit}${n > 1 ? 's' : ''} ago`;
  }
  return 'just now';
};

/** Normalizes a Sri Lankan mobile number to the +94XXXXXXXXX form the API expects. */
export function normalizePhone(input) {
  if (!input) return '';
  let p = String(input).replace(/[\s\-()]/g, '').trim();
  if (p.startsWith('00')) p = `+${p.slice(2)}`;
  if (p.startsWith('94') && !p.startsWith('+94')) p = `+${p}`;
  if (p.startsWith('+94')) {
    const ns = p.slice(3);
    if (/^0?7\d{8}$/.test(ns)) return `+94${ns.replace(/^0/, '')}`;
    return '';
  }
  if (/^07\d{8}$/.test(p)) return `+94${p.slice(1)}`;
  if (/^7\d{8}$/.test(p)) return `+94${p}`;
  return '';
}

export const isValidPhone = (input) => /^\+94\d{9}$/.test(normalizePhone(input));

export const isSupportedArea = (area) =>
  SUPPORTED_DELIVERY_AREAS.some((a) => a.toLowerCase() === String(area || '').trim().toLowerCase());

export const canonicalArea = (area) =>
  SUPPORTED_DELIVERY_AREAS.find((a) => a.toLowerCase() === String(area || '').trim().toLowerCase()) || null;

export const slugify = (value) =>
  String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const statusColor = (status) => {
  switch (status) {
    case 'Order Placed': return 'bg-slate-100 text-slate-700';
    case 'Order Confirmed': return 'bg-sky-100 text-sky-700';
    case 'Preparing Food': return 'bg-amber-100 text-amber-800';
    case 'Ready for Pickup': return 'bg-violet-100 text-violet-700';
    case 'Out for Delivery': return 'bg-orange-100 text-orange-700';
    case 'Delivered': return 'bg-emerald-100 text-emerald-700';
    case 'Cancelled': return 'bg-red-100 text-red-700';
    case 'Paid': return 'bg-emerald-100 text-emerald-700';
    case 'Pending': return 'bg-amber-100 text-amber-800';
    case 'Failed': case 'Refunded': return 'bg-red-100 text-red-700';
    default: return 'bg-navy-800/10 text-navy-700';
  }
};
