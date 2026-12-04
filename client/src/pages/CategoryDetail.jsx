import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { categoryApi } from '../api';
import { useAsync } from '../hooks/useAsync';
import FoodCard from '../components/FoodCard';
import { Loader, EmptyState } from '../components/ui';

export default function CategoryDetail() {
  const { slug } = useParams();
  const cat = useAsync(() => categoryApi.get(slug), [slug]);

  return (
    <div className="container-af py-10">
      <Link to="/categories" className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-navy-600 hover:text-gold-600"><ArrowLeft size={15} /> All categories</Link>
      {cat.loading ? <Loader /> : cat.error ? <EmptyState title="Category not found" description={cat.error} action={<Link to="/categories" className="btn-primary btn-sm">Browse categories</Link>} /> : (
        <>
          <div className="mb-10 flex flex-col gap-4 rounded-2xl bg-navy-900 p-6 text-cream-100 sm:flex-row sm:items-end sm:justify-between sm:p-10">
            <div>
              <span className="eyebrow !text-gold-300">Category</span>
              <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">{cat.data?.name}</h1>
              <p className="mt-2 max-w-xl text-sm text-cream-200/70">{cat.data?.description}</p>
            </div>
            <p className="text-sm font-bold text-gold-300">{cat.data?.foods?.length || 0} dishes available</p>
          </div>
          {cat.data?.foods?.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {cat.data.foods.map((f) => <FoodCard key={f.id} food={{ ...f, category_name: cat.data.name }} />)}
            </div>
          ) : <EmptyState title="No dishes here yet" description="Check back soon — our chefs are preparing something delicious." action={<Link to="/menu" className="btn-primary btn-sm">See the full menu</Link>} />}
        </>
      )}
    </div>
  );
}
