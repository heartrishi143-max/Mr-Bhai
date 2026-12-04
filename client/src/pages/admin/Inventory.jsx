import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Package, RefreshCw, Save, Search } from 'lucide-react';
import { adminApi } from '../../api';
import { EmptyState, Field, Input, Loader } from '../../components/ui';

const availableOf = (row) => Number(row.is_available) !== 0;

function buildDrafts(rows) {
  return Object.fromEntries(rows.map((row) => [
    row.id,
    {
      stock: row.stock_quantity == null ? '' : String(row.stock_quantity),
      available: availableOf(row),
    },
  ]));
}

export default function Inventory() {
  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.inventory();
      const payload = res.data || [];
      const list = Array.isArray(payload) ? payload : (payload.inventory || payload.items || []);
      const safe = Array.isArray(list) ? list : [];
      setRows(safe);
      setDrafts(buildDrafts(safe));
    } catch (err) {
      toast.error(err.message || 'Could not load inventory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((row) => [row.name, row.sku, row.category_name]
      .some((value) => String(value || '').toLowerCase().includes(query)));
  }, [rows, search]);

  const setDraft = (id, patch) => setDrafts((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), ...patch } }));

  const saveStock = async (row) => {
    const raw = String(drafts[row.id]?.stock ?? '').trim();
    if (raw !== '' && (!/^\d+$/.test(raw) || Number(raw) < 0)) {
      toast.error('Stock must be a whole number of 0 or more — leave blank for unlimited.');
      return;
    }
    setSavingId(row.id);
    try {
      const res = await adminApi.updateInventory(row.id, {
        stock_quantity: raw === '' ? null : Number(raw),
        is_available: availableOf(row),
      });
      toast.success(res.message || `${row.name} stock updated.`);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not update stock.');
    } finally {
      setSavingId(null);
    }
  };

  const toggleAvailable = async (row) => {
    const next = !availableOf(row);
    setSavingId(row.id);
    try {
      const res = await adminApi.updateInventory(row.id, {
        stock_quantity: row.stock_quantity ?? null,
        is_available: next,
      });
      toast.success(res.message || `${row.name} is now ${next ? 'available' : 'unavailable'}.`);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not change availability.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />Menu Operations</span>
          <h1 className="section-title mt-3 text-3xl">Inventory</h1>
          <p className="section-subtitle">Adjust stock levels and availability. Leave stock blank for an unlimited supply.</p>
        </div>
        <button className="btn-navy btn-sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <section className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-600/50" />
            <Input className="pl-9" placeholder="Search food, SKU or category…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search inventory" />
          </div>
          <span className="badge-gray">{visible.length} of {rows.length} items</span>
        </div>
      </section>

      {loading ? <Loader label="Loading inventory…" /> : visible.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No inventory items"
          description={search ? 'No items match your search.' : 'Add foods to the menu to manage their stock here.'}
        />
      ) : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-cream-50 text-[11px] uppercase tracking-wider text-navy-600/60">
                <tr>
                  <th className="px-5 py-3">Food</th><th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3">Stock</th><th className="px-5 py-3">Level</th>
                  <th className="px-5 py-3">Availability</th><th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const draft = drafts[row.id] || {};
                  const unlimited = row.stock_quantity == null;
                  const low = !unlimited && Number(row.stock_quantity) < 10;
                  const available = availableOf(row);
                  const busy = savingId === row.id;
                  return (
                    <tr key={row.id} className={`border-t border-navy-900/5 hover:bg-cream-50/60 ${low ? 'bg-amber-50/40' : ''}`}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-navy-900">{row.name}</p>
                        <p className="text-xs text-navy-600/60">{row.category_name || 'Uncategorised'}</p>
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-navy-600/70">{row.sku || '—'}</td>
                      <td className="px-5 py-3">
                        <div className="w-32">
                          <Field>
                            <Input
                              type="number"
                              min="0"
                              value={draft.stock ?? ''}
                              placeholder="Unlimited"
                              onChange={(e) => setDraft(row.id, { stock: e.target.value })}
                              onKeyDown={(e) => { if (e.key === 'Enter') saveStock(row); }}
                              aria-label={`Stock quantity for ${row.name}`}
                            />
                          </Field>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        {unlimited ? <span className="badge-blue">Unlimited</span>
                          : low ? <span className="badge-red">Low stock · {row.stock_quantity}</span>
                            : <span className="badge-green">In stock · {row.stock_quantity}</span>}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={available}
                            aria-label={`Availability for ${row.name}`}
                            disabled={busy}
                            onClick={() => toggleAvailable(row)}
                            className={`relative h-6 w-11 shrink-0 rounded-full transition ${available ? 'bg-emerald-500' : 'bg-navy-900/20'}`}
                          >
                            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${available ? 'left-[22px]' : 'left-0.5'}`} />
                          </button>
                          <span className={`text-xs font-bold ${available ? 'text-emerald-700' : 'text-navy-600/60'}`}>
                            {available ? 'Available' : 'Unavailable'}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button className="btn-primary btn-sm" onClick={() => saveStock(row)} disabled={busy}>
                          {busy ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />} {busy ? 'Saving…' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
