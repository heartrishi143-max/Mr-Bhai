import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Star, MessageSquareText, CheckCircle2, Clock3, Trash2, UtensilsCrossed,
  UserRound, ShieldCheck,
} from 'lucide-react';
import { reviewApi } from '../../api';
import {
  Select, Stars, EmptyState, Loader, ConfirmDialog, Alert,
} from '../../components/ui';
import { formatDateTime, timeAgo } from '../../utils/format';

const ALL = 'all';

export default function Reviews() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState(ALL);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reviewApi.all();
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error(err.message || 'Could not load reviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => rows.filter((r) => {
    if (filter === 'approved') return Boolean(r.is_approved);
    if (filter === 'pending') return !r.is_approved;
    return true;
  }), [rows, filter]);

  const approvedCount = rows.filter((r) => r.is_approved).length;

  const toggleApproval = async (review) => {
    setBusyId(review.id);
    try {
      const next = !review.is_approved;
      const res = await reviewApi.approve(review.id, next);
      toast.success(res.message || (next ? 'Review approved.' : 'Review hidden from the website.'));
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not update review.');
    } finally {
      setBusyId(null);
    }
  };

  const doDelete = async () => {
    if (!confirmTarget) return;
    setBusyId(confirmTarget.id);
    try {
      const res = await reviewApi.remove(confirmTarget.id);
      toast.success(res.message || 'Review deleted.');
      setConfirmTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not delete review.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />Operations</span>
        <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">Customer Reviews</h1>
        <p className="mt-1 text-sm text-navy-600/70">Approve, hide or remove feedback from your customers.</p>
      </div>

      <div className="mb-5"><Alert type="info">
        <strong>{approvedCount}</strong> of {rows.length} reviews are publicly visible. New reviews require approval before appearing on the website.
      </Alert></div>

      <div className="card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Select className="w-full sm:w-52" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter reviews">
            <option value={ALL}>All reviews</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending approval</option>
          </Select>
          <span className="text-xs text-navy-600/60">{visible.length} shown</span>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? <Loader label="Loading reviews…" /> : visible.length === 0 ? (
          <div className="p-5"><EmptyState icon={MessageSquareText} title="No reviews found" description="Reviews from customers will appear here." /></div>
        ) : (
          <div className="divide-y divide-navy-900/5">
            {visible.map((r) => (
              <div key={r.id} className="flex flex-col gap-4 p-5 transition hover:bg-cream-100/40 sm:flex-row sm:items-start">
                <div className="flex shrink-0 items-center gap-3 sm:w-56">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-navy-800 text-sm font-bold text-gold-300">
                    {(r.user_name || '?')[0].toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 truncate text-sm font-bold text-navy-900"><UserRound size={13} className="text-gold-600" />{r.user_name || 'Customer'}</p>
                    <p className="mt-0.5 text-[10px] text-navy-600/50">{formatDateTime(r.created_at)}</p>
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <Stars value={r.rating} showValue />
                    <span className="flex items-center gap-1 text-xs font-semibold text-navy-700"><UtensilsCrossed size={13} className="text-gold-600" />{r.food_name || r.food?.name || 'Unknown item'}</span>
                    <span className={`badge ${r.is_approved ? 'badge-green' : 'badge-gray'}`}>
                      {r.is_approved ? <><CheckCircle2 size={12} /> Approved</> : <><Clock3 size={12} /> Pending</>}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-navy-700">{r.comment || <span className="italic text-navy-600/50">No comment provided.</span>}</p>
                  {r.created_at && <p className="mt-1 text-[10px] text-navy-600/45">{timeAgo(r.created_at)}</p>}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                  <button
                    className={r.is_approved ? 'btn-ghost btn-sm' : 'btn-outline btn-sm'}
                    disabled={busyId === r.id}
                    onClick={() => toggleApproval(r)}
                    title={r.is_approved ? 'Hide review' : 'Approve review'}
                  >
                    {r.is_approved ? <><Clock3 size={14} /> Hide</> : <><CheckCircle2 size={14} /> Approve</>}
                  </button>
                  <button className="btn-ghost btn-sm text-red-600" onClick={() => setConfirmTarget(r)} title="Delete review"><Trash2 size={14} /> <span className="hidden xl:inline">Delete</span></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={doDelete}
        title="Delete this review?"
        message={`The review by ${confirmTarget?.user_name || 'this customer'} will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete review"
        danger
      />
      <p className="mt-4 flex items-center gap-2 text-xs text-navy-600/60"><ShieldCheck size={14} className="text-emerald-600" />Only approved reviews are shown to customers on the website.</p>
      <span className="sr-only"><Star size={12} /> Review moderation</span>
    </div>
  );
}
