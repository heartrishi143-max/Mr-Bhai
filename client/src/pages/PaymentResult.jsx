import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle, ArrowRight, ReceiptText } from 'lucide-react';

export default function PaymentResult() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const success = pathname.includes('success');
  const order = params.get('order') || params.get('order_id') || '';

  return (
    <div className="container-af flex min-h-[60vh] items-center justify-center py-16">
      <div className="card w-full max-w-lg p-8 text-center">
        <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${success ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
          {success ? <CheckCircle2 size={32} /> : <XCircle size={32} />}
        </span>
        <h1 className="mt-6 font-display text-3xl font-extrabold text-navy-900">{success ? 'Payment complete' : 'Payment cancelled'}</h1>
        <p className="mt-3 text-sm leading-relaxed text-navy-600/75">
          {success
            ? 'Thank you! Your order has been placed and your payment is being processed. You can track its status below.'
            : 'Your payment was not completed. Your order was still created — you can contact us or place a new order with Cash on Delivery.'}
        </p>
        {order && <p className="mt-4 rounded-xl bg-cream-100 px-4 py-3 text-xs font-bold text-navy-800">Order reference: {order}</p>}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link to={order ? `/orders/${encodeURIComponent(order)}` : '/orders'} className="btn-primary"><ReceiptText size={16} /> View my order <ArrowRight size={15} /></Link>
          <Link to="/menu" className="btn-outline">Back to menu</Link>
        </div>
      </div>
    </div>
  );
}
