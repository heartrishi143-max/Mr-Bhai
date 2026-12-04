import { Link } from 'react-router-dom';
import { ArrowRight, UtensilsCrossed } from 'lucide-react';
import { categoryApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import { Loader, EmptyState } from '../components/ui';

const IMAGES = {
  'Arabian Mandi': 'photo-1562967914-608f82629447',
  Biriyani: 'photo-1563379091339-03b21ab4a4f8',
  Shawarma: 'photo-1529006557810-2740c6335b4c',
  'Grilled Chicken': 'photo-1598103442079-342d0e34ec1e',
  Kottu: 'photo-1601050690597-df0568f70950',
  Burgers: 'photo-1568901346375-23c9450c58cd',
  Pizza: 'photo-1565299624946-b28f40a0ae38',
  Noodles: 'photo-1612929633738-8fe44f7eccd5',
  'Short Eats': 'photo-1573080496219-bb080dd4f877',
  Beverages: 'photo-1622483767028-3f66f323ef04',
  Desserts: 'photo-1578985545062-69928f1d958c',
};

export default function Categories() {
  const cats = useAsync(() => categoryApi.list(), []);
  return (
    <div>
      <section className="relative overflow-hidden bg-navy-900 py-14 text-cream-100">
        <div className="pointer-events-none absolute inset-0 bg-arabian-pattern opacity-30" />
        <div className="container-af relative">
          <span className="eyebrow !text-gold-300">Our kitchen</span>
          <h1 className="mt-3 font-display text-4xl font-extrabold sm:text-5xl">Explore our <span className="text-gold-400">categories</span></h1>
          <p className="mt-3 max-w-2xl text-sm text-cream-200/70">Eleven kitchens, one passion. Pick a category and discover something delicious.</p>
        </div>
      </section>
      <section className="container-af py-12">
        {cats.loading ? <Loader /> : cats.error ? <EmptyState title="Couldn't load categories" description={cats.error} action={<button className="btn-primary btn-sm" onClick={cats.reload}>Try again</button>} /> : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {(cats.data || []).map((c) => (
              <Link key={c.id} to={`/categories/${c.slug}`} className="card card-hover group overflow-hidden">
                <div className="relative aspect-[16/9] overflow-hidden">
                  <img src={c.image_url || `https://images.unsplash.com/${IMAGES[c.name] || 'photo-1546039907-7fa05f864c02'}?auto=format&fit=crop&w=900&q=75`} alt={c.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 to-transparent" />
                  <span className="absolute bottom-4 left-5 grid h-11 w-11 place-items-center rounded-xl bg-gold-400 text-navy-950"><UtensilsCrossed size={20} /></span>
                </div>
                <div className="p-5">
                  <h2 className="font-display text-xl font-bold text-navy-900">{c.name}</h2>
                  <p className="mt-2 line-clamp-2 text-sm text-navy-600/70">{c.description || 'Discover our delicious range.'}</p>
                  <span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-gold-600">View dishes <ArrowRight size={14} className="transition group-hover:translate-x-1" /></span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
