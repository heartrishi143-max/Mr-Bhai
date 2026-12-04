import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Inbox, Loader2, Star, X } from 'lucide-react';
import { statusColor } from '../utils/format';
import { useSiteSettings } from '../hooks/useSiteSettings';

/** Brand wordmark: "Mr" in gold, "Bhai" in cream on dark backgrounds / navy on light. */
export function BrandName({ light = false, className = '' }) {
  return (
    <span className={className}>
      <span className={light ? 'text-gold-400' : 'text-gold-600'}>Mr</span>{' '}
      <span className={light ? 'text-cream-100' : 'text-navy-900'}>Bhai</span>
    </span>
  );
}

export function Logo({ compact = false, light = false, to = '/' }) {
  const { logo_url: logoUrl } = useSiteSettings();
  return (
    <Link to={to} className="inline-flex items-center gap-3 group" aria-label="Mr Bhai home">
      {logoUrl ? (
        <img src={logoUrl} alt="Mr Bhai logo" className="max-h-11 max-w-[180px] shrink-0 object-contain" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
      ) : (
        <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-gold-400/60 bg-navy-900 text-gold-300 shadow-gold">
          <span className="font-arabic text-2xl leading-none">ط</span>
          <span className="absolute -bottom-1 -right-1 h-3 w-3 rotate-45 border border-gold-400 bg-gold-400/80" />
        </span>
      )}
      {!compact && !logoUrl && (
        <span className="leading-none">
          <BrandName light={light} className="block font-display text-lg font-extrabold tracking-wide" />
          <span className={`mt-1 block text-[9px] font-bold uppercase tracking-[0.3em] ${light ? 'text-gold-300/80' : 'text-navy-600/60'}`}>
            Taste of Arabia
          </span>
        </span>
      )}
    </Link>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, center = false, action, light = false }) {
  return (
    <div className={`${center ? 'text-center' : ''} mb-10`}>
      {eyebrow && <span className={`eyebrow ${center ? 'justify-center' : ''}`}><span className="h-px w-6 bg-gold-500" />{eyebrow}</span>}
      <h2 className={`mt-3 ${light ? 'text-cream-100' : ''} section-title ${center ? 'mx-auto' : ''}`}>{title}</h2>
      {subtitle && <p className={`section-subtitle ${center ? 'mx-auto text-center' : ''} ${light ? 'text-cream-200/70' : ''}`}>{subtitle}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Loader({ label = 'Loading…', full = false }) {
  return (
    <div className={`flex items-center justify-center gap-3 text-navy-600 ${full ? 'min-h-[50vh]' : 'py-10'}`}>
      <Loader2 className="h-5 w-5 animate-spin text-gold-500" />
      <span className="text-sm font-semibold">{label}</span>
    </div>
  );
}

export function PageLoader() { return <Loader full label="Preparing something delicious…" />; }

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-navy-900/15 bg-white/60 px-6 py-16 text-center">
      <span className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-gold-100 text-gold-600"><Icon size={28} /></span>
      <h3 className="font-display text-xl font-bold text-navy-900">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm text-navy-600/75">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function StatusBadge({ status, className = '' }) {
  return <span className={`badge ${statusColor(status)} ${className}`}>{status || '—'}</span>;
}

export function Stars({ value = 0, size = 14, showValue = false }) {
  return (
    <span className="inline-flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= Math.round(value) ? 'fill-gold-400 text-gold-400' : 'text-navy-900/20'} />
      ))}
      {showValue && <span className="ml-1 text-xs font-bold text-navy-700">{Number(value || 0).toFixed(1)}</span>}
    </span>
  );
}

export function Modal({ open, onClose, title, children, size = 'md' }) {
  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-navy-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={onClose}>
      <div className={`animate-fade-in max-h-[92vh] w-full ${widths[size]} overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-navy-900/8 px-6 py-4">
          <h3 className="font-display text-lg font-bold text-navy-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-2 text-navy-600 transition hover:bg-navy-900/5" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title = 'Are you sure?', message, confirmLabel = 'Confirm', danger = false }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-sm leading-relaxed text-navy-600">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function Alert({ type = 'info', title, children, onClose }) {
  const styles = {
    info: 'border-sky-200 bg-sky-50 text-sky-900',
    warn: 'border-amber-200 bg-amber-50 text-amber-900',
    error: 'border-red-200 bg-red-50 text-red-900',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  };
  const Icon = type === 'warn' || type === 'error' ? AlertTriangle : Inbox;
  return (
    <div className={`flex gap-3 rounded-xl border px-4 py-3 text-sm ${styles[type] || styles.info}`}>
      <Icon size={18} className="mt-0.5 shrink-0" />
      <div className="flex-1">{title && <p className="font-bold">{title}</p>}<div className="mt-0.5 leading-relaxed">{children}</div></div>
      {onClose && <button onClick={onClose} className="shrink-0 opacity-60 hover:opacity-100" aria-label="Dismiss"><X size={16} /></button>}
    </div>
  );
}

export function Field({ label, required, error, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}{required && <span className="ml-1 text-red-500">*</span>}</span>}
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-navy-600/60">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}

export const Input = forwardRef(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} className={`input ${className}`} {...props} />;
});

export const Select = forwardRef(function Select({ className = '', children, ...props }, ref) {
  return <select ref={ref} className={`input ${className}`} {...props}>{children}</select>;
});

export const Textarea = forwardRef(function Textarea({ className = '', ...props }, ref) {
  return <textarea ref={ref} className={`input min-h-[100px] resize-y ${className}`} {...props} />;
});

export function Pagination({ page, pages, onPage, total }) {
  if (!pages || pages <= 1) return null;
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-navy-600/70">Page {page} of {pages}{total != null ? ` · ${total} results` : ''}</p>
      <div className="flex gap-2">
        <button className="btn-navy btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button className="btn-navy btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'gold' }) {
  const tones = {
    gold: 'bg-gold-100 text-gold-700', navy: 'bg-navy-800/8 text-navy-700',
    green: 'bg-emerald-100 text-emerald-700', red: 'bg-red-100 text-red-700',
    blue: 'bg-sky-100 text-sky-700',
  };
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-600/60">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold text-navy-900">{value}</p>
          {sub && <p className="mt-1 text-xs text-navy-600/60">{sub}</p>}
        </div>
        {Icon && <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tones[tone] || tones.gold}`}><Icon size={20} /></span>}
      </div>
    </div>
  );
}

export function AreaNotice({ compact = false, className = '' }) {
  return (
    <div className={`flex ${compact ? 'gap-2' : 'gap-3'} rounded-xl border border-gold-300/60 bg-gold-50 text-gold-900 ${compact ? 'px-3 py-2' : 'px-4 py-3'} ${className}`}>
      <AlertTriangle size={compact ? 15 : 18} className="mt-0.5 shrink-0 text-gold-600" />
      <p className={`${compact ? 'text-xs' : 'text-sm'} leading-relaxed`}>
        <strong>Delivery is limited to four areas in Sri Lanka:</strong> Maradankadawala, Ihala Puliyanakulam, Ganewalpola &amp; Kekirawa. Orders from other locations cannot be accepted.
      </p>
    </div>
  );
}
