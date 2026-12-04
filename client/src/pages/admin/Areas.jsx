import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BarChart3, Lock, MapPin, Save, ShieldCheck } from 'lucide-react';
import { areasApi } from '../../api';
import { AreaNotice, Field, Input, Loader, Modal, StatusBadge } from '../../components/ui';
import { formatDateTime, money } from '../../utils/format';
import { COUNTRY, DEFAULT_AREA_FEES, SUPPORTED_DELIVERY_AREAS } from '../../utils/constants';

const sameArea = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

function toDraft(record, name) {
  const fallback = DEFAULT_AREA_FEES[name] || { delivery_charge: 0, min_order_amount: 0, estimated_minutes: 30 };
  return {
    deliveryCharge: record?.delivery_charge ?? record?.deliveryCharge ?? fallback.delivery_charge,
    minOrderAmount: record?.min_order_amount ?? record?.minOrderAmount ?? fallback.min_order_amount,
    estimatedMinutes: record?.estimated_minutes ?? record?.estimatedMinutes ?? fallback.estimated_minutes,
    isActive: record ? Number(record.is_active ?? record.isActive ?? 1) !== 0 : true,
  };
}

export default function Areas() {
  const [areas, setAreas] = useState([]);
  const [meta, setMeta] = useState({});
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingArea, setSavingArea] = useState('');
  const [statsArea, setStatsArea] = useState('');
  const [stats, setStats] = useState(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await areasApi.list();
      const payload = res.data || [];
      const list = Array.isArray(payload) ? payload : (payload.areas || []);
      const safe = Array.isArray(list) ? list : [];
      setAreas(safe);
      setMeta(res.meta || {});

      const next = {};
      SUPPORTED_DELIVERY_AREAS.forEach((name) => {
        const record = safe.find((a) => sameArea(a.name ?? a.area, name));
        next[name] = toDraft(record, name);
      });
      setDrafts(next);
    } catch (err) {
      toast.error(err.message || 'Could not load delivery areas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const setDraft = (name, patch) => setDrafts((prev) => ({ ...prev, [name]: { ...(prev[name] || {}), ...patch } }));

  const save = async (name) => {
    const draft = drafts[name] || {};
    const deliveryCharge = Number(draft.deliveryCharge);
    const minOrderAmount = Number(draft.minOrderAmount);
    const estimatedMinutes = Number(draft.estimatedMinutes);
    if ([deliveryCharge, minOrderAmount, estimatedMinutes].some((n) => Number.isNaN(n) || n < 0)) {
      toast.error('Enter valid numbers of 0 or more for charges, minimums and minutes.');
      return;
    }
    setSavingArea(name);
    try {
      const res = await areasApi.update(name, {
        deliveryCharge,
        minOrderAmount,
        estimatedMinutes,
        isActive: Boolean(draft.isActive),
      });
      toast.success(res.message || `${name} settings saved.`);
      await load();
    } catch (err) {
      toast.error(err.message || `Could not save settings for ${name}.`);
    } finally {
      setSavingArea('');
    }
  };

  const openStats = async (name) => {
    setStatsArea(name);
    setStats(null);
    setStatsOpen(true);
    setStatsLoading(true);
    try {
      const res = await areasApi.stats(name);
      setStats(res.data || {});
    } catch (err) {
      toast.error(err.message || `Could not load stats for ${name}.`);
    } finally {
      setStatsLoading(false);
    }
  };

  const country = meta.country || COUNTRY;
  const statsData = stats?.stats || {};
  const recentOrders = Array.isArray(stats?.recentOrders) ? stats.recentOrders : [];

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow"><span className="h-px w-6 bg-gold-500" />Operations</span>
        <h1 className="section-title mt-3 text-3xl">Delivery Areas</h1>
        <p className="section-subtitle">Configure delivery charges and minimum orders for each supported area.</p>
      </div>

      <AreaNotice />
      {meta.message && <p className="rounded-xl border border-navy-900/8 bg-white px-4 py-3 text-xs text-navy-600/70">{meta.message}</p>}

      {loading ? <Loader label="Loading delivery areas…" /> : (
        <>
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-navy-900/8 bg-white px-4 py-3 text-xs text-navy-600/75">
            <ShieldCheck size={16} className="text-gold-600" />
            <span>The area list is fixed by Mr Bhai business rules. Only these four areas can be served.</span>
          </div>

          <section className="grid gap-5 lg:grid-cols-2">
            {SUPPORTED_DELIVERY_AREAS.map((name) => {
              const draft = drafts[name] || {};
              const saving = savingArea === name;
              const record = areas.find((a) => sameArea(a.name ?? a.area, name));
              return (
                <article key={name} className="card p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-700"><MapPin size={20} /></span>
                      <div>
                        <h2 className="font-display text-lg font-bold text-navy-900">{name}</h2>
                        <p className="text-xs text-navy-600/60">Delivery settings · Sri Lanka</p>
                      </div>
                    </div>
                    <span className="badge-gold"><Lock size={12} /> Locked area</span>
                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label">Area name <Lock size={11} className="ml-1 inline text-gold-600" /></label>
                      <input className="input cursor-not-allowed bg-cream-50 text-navy-600/70" value={name} readOnly aria-label={`Locked area name ${name}`} />
                    </div>
                    <div>
                      <label className="label">Country <Lock size={11} className="ml-1 inline text-gold-600" /></label>
                      <input className="input cursor-not-allowed bg-cream-50 text-navy-600/70" value={country} readOnly aria-label="Locked country" />
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-navy-600/60">Area name and country are fixed business rules and cannot be changed here.</p>

                  <div className="mt-5 grid gap-4 sm:grid-cols-3">
                    <Field label="Delivery charge (LKR)">
                      <Input type="number" min="0" value={draft.deliveryCharge ?? ''} onChange={(e) => setDraft(name, { deliveryCharge: e.target.value })} aria-label={`Delivery charge for ${name}`} />
                    </Field>
                    <Field label="Min order (LKR)">
                      <Input type="number" min="0" value={draft.minOrderAmount ?? ''} onChange={(e) => setDraft(name, { minOrderAmount: e.target.value })} aria-label={`Minimum order for ${name}`} />
                    </Field>
                    <Field label="Est. minutes">
                      <Input type="number" min="0" value={draft.estimatedMinutes ?? ''} onChange={(e) => setDraft(name, { estimatedMinutes: e.target.value })} aria-label={`Estimated minutes for ${name}`} />
                    </Field>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(draft.isActive)}
                        aria-label={`Active status for ${name}`}
                        onClick={() => setDraft(name, { isActive: !draft.isActive })}
                        className={`relative h-6 w-11 shrink-0 rounded-full transition ${draft.isActive ? 'bg-emerald-500' : 'bg-navy-900/20'}`}
                      >
                        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${draft.isActive ? 'left-[22px]' : 'left-0.5'}`} />
                      </button>
                      <span className={`text-xs font-bold ${draft.isActive ? 'text-emerald-700' : 'text-navy-600/60'}`}>
                        {draft.isActive ? 'Accepting orders' : 'Paused'}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button className="btn-ghost btn-sm" onClick={() => openStats(name)}><BarChart3 size={14} /> Stats</button>
                      <button className="btn-primary btn-sm" onClick={() => save(name)} disabled={saving}>
                        {saving ? <Loader label="" /> : <Save size={14} />} Save
                      </button>
                    </div>
                  </div>
                  {record && <p className="mt-3 text-[11px] text-navy-600/50">Last saved configuration loaded from the server.</p>}
                </article>
              );
            })}
          </section>

          <Modal open={statsOpen} onClose={() => setStatsOpen(false)} title={`${statsArea} · Delivery Stats`} size="lg">
            {statsLoading ? <Loader label="Loading area stats…" /> : (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    ['Orders', statsData.total_orders ?? 0],
                    ['Revenue', money(statsData.total_revenue)],
                    ['Delivered', statsData.delivered ?? 0],
                    ['Cancelled', statsData.cancelled ?? 0],
                    ['Pending', statsData.pending ?? 0],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl border border-navy-900/8 bg-cream-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-navy-600/60">{label}</p>
                      <p className="mt-1 font-display text-base font-bold text-navy-900">{value}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <h4 className="mb-2 font-display text-sm font-bold text-navy-900">Recent orders</h4>
                  {recentOrders.length === 0 ? <p className="py-6 text-center text-sm text-navy-600/60">No recent orders for this area.</p> : (
                    <div className="overflow-x-auto rounded-xl border border-navy-900/8">
                      <table className="w-full min-w-[520px] text-left text-sm">
                        <thead className="bg-cream-50 text-[11px] uppercase tracking-wider text-navy-600/60">
                          <tr><th className="px-4 py-2">Order</th><th className="px-4 py-2">Customer</th><th className="px-4 py-2 text-right">Total</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Date</th></tr>
                        </thead>
                        <tbody>
                          {recentOrders.map((order, index) => (
                            <tr key={order.id ?? order.order_key ?? index} className="border-t border-navy-900/5">
                              <td className="px-4 py-2 font-semibold text-navy-900">#{String(order.order_key || order.order_number || order.id || '—').slice(-8)}</td>
                              <td className="px-4 py-2 text-navy-700">{order.customer_name || order.customer?.name || '—'}</td>
                              <td className="px-4 py-2 text-right font-semibold text-navy-900">{money(order.total ?? order.total_amount ?? 0)}</td>
                              <td className="px-4 py-2"><StatusBadge status={order.status || order.order_status} /></td>
                              <td className="px-4 py-2 text-xs text-navy-600/70">{formatDateTime(order.created_at || order.placed_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Modal>
        </>
      )}
    </div>
  );
}
