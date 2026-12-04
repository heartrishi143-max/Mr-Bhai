import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Minus, HelpCircle } from 'lucide-react';
import { SectionHeading, AreaNotice } from '../components/ui';
import { SUPPORTED_DELIVERY_AREAS } from '../utils/constants';

const FAQS = [
  ['Which areas do you deliver to?', 'We deliver only within Maradankadawala, Ihala Puliyanakulam, Ganewalpola and Kekirawa in Sri Lanka. Orders from any other location are not accepted — this rule is enforced by our system, not just the website.'],
  ['What currency do you use?', 'All prices and payments are in Sri Lankan Rupees (LKR). We do not accept international orders or foreign currencies.'],
  ['How do I place an order?', 'Browse the menu, add items to your cart, then go to checkout. Enter your Sri Lankan phone number, choose your delivery area, complete your address and pay in cash when your order arrives.'],
  ['Is there a minimum order?', 'Yes. Each delivery area has its own minimum order amount (typically LKR 500). The exact minimum and delivery charge for your area are shown at checkout.'],
  ['How much is delivery?', 'Delivery charges are set per area: LKR 250 for Maradankadawala and Kekirawa, LKR 200 for Ihala Puliyanakulam and Ganewalpola. Administrators can adjust these amounts.'],
  ['How long does delivery take?', 'Most orders arrive within 30–35 minutes, depending on your area and how busy the kitchen is. You can track your order live after placing it.'],
  ['Can I pay online?', 'No. We currently accept Cash on Delivery only — pay the rider in cash when your food arrives. No card details are collected or stored.'],
  ['Can I track my order?', 'Absolutely. After placing an order you will be taken to its tracking page with live status updates. You can also find it under My Orders.'],
  ['How do I use a promo code?', 'Enter your code in the promo field at checkout and click Apply. The discount is validated by our server before your order is confirmed. Try WELCOME10 on your first order.'],
  ['How do I cancel an order?', 'Open the order from My Orders and use Cancel order. Cancellation is possible while the order is still being prepared; once it is out for delivery, please call us.'],
  ['Do you store my card details?', 'We do not accept card payments, so no card details are collected or stored. Please pay in cash when your order arrives.'],
  ['I forgot my password — what now?', 'Use the Forgot password link on the login page. Enter your email or Sri Lankan mobile number and follow the reset link.'],
];

export default function FAQ() {
  const [open, setOpen] = useState(0);
  return (
    <div className="container-af py-12">
      <div className="text-center"><span className="eyebrow justify-center">Help centre</span>
        <h1 className="mt-3 font-display text-4xl font-extrabold text-navy-900">Frequently asked <span className="text-gold-500">questions</span></h1>
        <p className="mt-3 text-sm text-navy-600/70">Everything you need to know about ordering from Mr Bhai.</p></div>
      <div className="mx-auto mt-10 max-w-3xl space-y-3">
        {FAQS.map(([q, a], i) => (
          <div key={q} className="card overflow-hidden">
            <button onClick={() => setOpen(open === i ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left">
              <span className="flex items-center gap-3 text-sm font-bold text-navy-900"><HelpCircle size={17} className="shrink-0 text-gold-600" /> {q}</span>
              <span className="shrink-0 text-gold-600">{open === i ? <Minus size={17} /> : <Plus size={17} />}</span>
            </button>
            {open === i && <p className="animate-fade-in border-t border-navy-900/5 px-5 py-4 pl-12 text-sm leading-relaxed text-navy-600/80">{a}</p>}
          </div>
        ))}
      </div>
      <div className="mx-auto mt-10 max-w-3xl">
        <AreaNotice />
        <p className="mt-4 text-center text-sm text-navy-600/70">Still have a question? <Link to="/contact" className="link-gold">Contact us</Link> — we're happy to help.</p>
      </div>
    </div>
  );
}
