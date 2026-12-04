import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ScrollText, Search, ChevronDown, ChevronUp, UserRound, Globe,
  Clock3, FileClock, RotateCcw,
} from 'lucide-react';
import { adminApi } from '../../api';
import {
  Field, Input, Pagination, EmptyState, Loader, Alert,
} from '../../components/ui';
import { formatDateTime, timeAgo } from '../../utils/format';

const LIMIT = 10;
const pretty = (value) => {
  if (value == null || value === '') return '—';
  if (typeof value === 'string') {
    try { return JSON.stringify(JSON.parse(value), null, 2); } catch { return value; }
  }
  try { return JSON.stringify(value, null, 2); } catch { return String(value); }
};

export default function Audit() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({});
  const [page, setPage] = useState(1);
  const [actionInput, setActionInput] = useState('');
  const [action, setAction] = useState('');
  const [expanded, setExpanded] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.auditLogs({ page, limit: LIMIT });
      setRows(Array.isArray(res.data) ? res.data : []);
      setPagination(res.pagination || res.meta || {});
    } catch (err) {
      toast.error(err.message || 'Could not load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    const term = action.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((log) => [log.action, log.entity_type, log.user_name]
      .some((v) => String(v || '').toLowerCase().includes(term)));
  }, [rows, action]);

  const total = Number(pagination?.total ?? 0);
  const pages = total ? Math.max(1, Math.ceil(total / LIMIT)) : 1;

  return (
    <div>
      <div className="mb-6">
        <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />System</span>
        <h1 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">Audit Logs</h1>
        <p className="mt-1 text-sm text-navy-600/70">A record of administrative actions and changes made in the console.</p>
      </div>

      <div className="mb-5"><Alert type="info">
        Each entry records who made a change, what was changed and when. Expand a row to inspect the previous and new values.
      </Alert></div>

      <div className="card mb-5 p-4">
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => { e.preventDefault(); setPage(1); setAction(actionInput.trim()); }}
        >
          <Field label="Filter by action" className="flex-1">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-600/50" />
              <Input
                className="pl-9" value={actionInput}
                onChange={(e) => setActionInput(e.target.value)}
                placeholder="e.g. update, delete, order, coupon"
                aria-label="Filter audit logs by action"
              />
            </div>
          </Field>
          <div className="flex gap-2">
            <button type="submit" className="btn-navy btn-sm">Apply filter</button>
            {action && (
              <button type="button" className="btn-ghost btn-sm" onClick={() => { setActionInput(''); setAction(''); setPage(1); }}>
                <RotateCcw size={14} /> Clear
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card overflow-hidden">
        {loading ? <Loader label="Loading audit logs…" /> : visible.length === 0 ? (
          <div className="p-5"><EmptyState icon={ScrollText} title="No audit entries" description={action ? 'No entries match that action.' : 'Administrative actions will be recorded here.'} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-left text-sm">
              <thead>
                <tr className="border-b border-navy-900/8 bg-cream-100/70 text-[11px] font-bold uppercase tracking-wider text-navy-600/60">
                  <th className="px-5 py-3">ID</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">IP address</th>
                  <th className="px-4 py-3">When</th>
                  <th className="px-5 py-3 text-right">Changes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/5">
                {visible.map((log) => {
                  const isOpen = expanded === log.id;
                  return (
                    <FragmentRow
                      key={log.id}
                      log={log}
                      isOpen={isOpen}
                      onToggle={() => setExpanded(isOpen ? null : log.id)}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && rows.length > 0 && (
          <div className="px-5 pb-5"><Pagination page={page} pages={pages} total={total} onPage={setPage} /></div>
        )}
      </div>
    </div>
  );
}

function FragmentRow({ log, isOpen, onToggle }) {
  return (
    <>
      <tr className={`transition hover:bg-cream-100/40 ${isOpen ? 'bg-cream-100/60' : ''}`}>
        <td className="px-5 py-3 font-mono text-xs text-navy-600/60">#{log.id}</td>
        <td className="px-4 py-3">
          <span className="flex items-center gap-2 font-semibold text-navy-800"><UserRound size={14} className="text-gold-600" />{log.user_name || `User #${log.user_id ?? '—'}`}</span>
        </td>
        <td className="px-4 py-3">
          <span className="badge-gold !text-[11px]">{log.action || '—'}</span>
        </td>
        <td className="px-4 py-3 text-xs text-navy-700">
          <span className="font-semibold">{log.entity_type || '—'}</span>
          <span className="mt-0.5 block text-[10px] text-navy-600/50">ID: {log.entity_id ?? '—'}</span>
        </td>
        <td className="px-4 py-3 font-mono text-[11px] text-navy-600/75">
          <span className="inline-flex items-center gap-1"><Globe size={12} />{log.ip_address || '—'}</span>
        </td>
        <td className="px-4 py-3 text-xs text-navy-600/75">
          <span className="inline-flex items-center gap-1"><Clock3 size={12} />{formatDateTime(log.created_at)}</span>
          <span className="mt-0.5 block text-[10px] text-navy-600/45">{timeAgo(log.created_at)}</span>
        </td>
        <td className="px-5 py-3 text-right">
          <button className="btn-ghost btn-sm" onClick={onToggle} aria-expanded={isOpen}>
            {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {isOpen ? 'Hide' : 'Details'}
          </button>
        </td>
      </tr>
      {isOpen && (
        <tr>
          <td colSpan={7} className="bg-cream-100/70 px-5 py-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-700"><FileClock size={14} /> Previous values</p>
                <pre className="max-h-56 overflow-auto rounded-xl border border-navy-900/8 bg-white p-3 text-[11px] leading-relaxed text-navy-700">{pretty(log.old_values)}</pre>
              </div>
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700"><FileClock size={14} /> New values</p>
                <pre className="max-h-56 overflow-auto rounded-xl border border-navy-900/8 bg-white p-3 text-[11px] leading-relaxed text-navy-700">{pretty(log.new_values)}</pre>
              </div>
            </div>
            {log.user_agent && (
              <p className="mt-3 break-all text-[10px] text-navy-600/50">User agent: {log.user_agent}</p>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
