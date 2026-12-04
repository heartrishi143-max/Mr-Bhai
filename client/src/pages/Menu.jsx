import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, MapPin } from 'lucide-react';
import { foodApi, categoryApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import FoodCard from '../components/FoodCard';
import { SectionHeading, Loader, EmptyState, Pagination, AreaNotice } from '../components/ui';
import { SUPPORTED_DELIVERY_AREAS } from '../utils/constants';

export default function Menu() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const [debounced, setDebounced] = useState(search);
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'popular';
  const page = Number(params.get('page') || 1);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const foods = useAsync(
    () => foodApi.list({ page, limit: 12, search: debounced || undefined, category: category || undefined, sort, available: 'true' }),
    [page, debounced, category, sort],
  );
  const categories = useAsync(() => categoryApi.list(), []);

  return (
    <div>
      <section className="relative overflow-hidden bg-navy-900 py-14 text-cream-100">
        <div className="pointer-events-none absolute inset-0 bg-arabian-pattern opacity-30" />
        <div className="container-af relative">
          <span className="eyebrow !text-gold-300"><span className="h-px w-8 bg-gold-400" /> The full menu</span>
          <h1 className="mt-3 font-display text-4xl font-extrabold sm:text-5xl">Find your next <span className="text-gold-400">favourite</span></h1>
          <p className="mt-3 max-w-2xl text-sm text-cream-200/70">Freshly prepared Arabian and Sri Lankan favourites, priced in LKR and delivered to your door.</p>
        </div>
      </section>

      <section className="container-af py-10">
        <div className="card mb-8 flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-600/50" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search mandi, biriyani, shawarma…" className="input pl-11" />
          </div>
          <div className="relative">
            <SlidersHorizontal size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-600/50" />
            <select value={sort} onChange={(e) => update('sort', e.target.value)} className="input appearance-none pl-10 pr-8">
              <option value="popular">Most popular</option>
              <option value="name">Name A–Z</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </div>
        </div>

        <div className="no-scrollbar mb-8 flex gap-2 overflow-x-auto pb-2">
          <button onClick={() => update('category', '')} className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${!category ? 'bg-navy-800 text-gold-300' : 'bg-white text-navy-700 hover:bg-gold-100'}`}>All dishes</button>
          {(categories.data || []).map((c) => (
            <button key={c.id} onClick={() => update('category', c.slug)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${category === c.slug ? 'bg-navy-800 text-gold-300' : 'bg-white text-navy-700 hover:bg-gold-100'}`}>{c.name}</button>
          ))}
        </div>

        <div className="mb-6 flex items-center justify-between gap-3">
          <p className="text-xs text-navy-600/70">
            {foods.result?.pagination ? `${foods.result.pagination.total} dishes found` : 'Discover our menu'}
          </p>
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-navy-700"><MapPin size={14} className="text-gold-600" /> Delivering in {SUPPORTED_DELIVERY_AREAS.join(', ')}</div>
        </div>

        {foods.loading ? <Loader label="Loading delicious food…" /> : foods.error ? (
          <EmptyState title="Couldn't load the menu" description={foods.error} action={<button className="btn-primary btn-sm" onClick={foods.reload}>Try again</button>} />
        ) : foods.data?.length ? (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {foods.data.map((f) => <FoodCard key={f.id} food={f} />)}
            </div>
            <Pagination page={page} pages={foods.result?.pagination?.totalPages} onPage={(p) => update('page', String(p))} total={foods.result?.pagination?.total} />
          </>
        ) : (
          <EmptyState title="No dishes found" description="Try a different search or category." action={<Link to="/menu" className="btn-primary btn-sm">Show all dishes</Link>} />
        )}

        <AreaNotice compact className="mt-10" />
      </section>
    </div>
  );
}
