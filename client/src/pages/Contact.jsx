import { useState } from 'react';
import { MapPin, Phone, Mail, Clock, Send, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { contactApi } from '../api';
import { Field, Input, Textarea, SectionHeading } from '../components/ui';
import { SUPPORTED_DELIVERY_AREAS } from '../utils/constants';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.message.trim()) return toast.error('Name and message are required');
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return toast.error('Enter a valid email');
    setBusy(true);
    try {
      const res = await contactApi.send(form);
      toast.success(res.message || 'Message sent!');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) { toast.error(err.message || 'Could not send your message'); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <section className="relative overflow-hidden bg-navy-900 py-16 text-cream-100">
        <div className="pointer-events-none absolute inset-0 bg-arabian-pattern opacity-30" />
        <div className="container-af relative"><span className="eyebrow !text-gold-300">Say hello</span>
          <h1 className="mt-3 font-display text-4xl font-extrabold sm:text-5xl">Contact <span className="text-gold-400">us</span></h1>
          <p className="mt-3 max-w-2xl text-sm text-cream-200/70">Questions about an order, delivery area or a special request? We're happy to help.</p>
        </div>
      </section>

      <section className="container-af py-14">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <SectionHeading eyebrow="Reach out" title="We're here to help" subtitle="Our team is available every day from 10:00 to 23:00." />
            <div className="mt-8 space-y-4">
              {[
                [MapPin, 'Address', 'Maradankadawala, Anuradhapura, Sri Lanka'],
                [Phone, 'Phone', '+94 789313861'],
                [Mail, 'Email', 'hello@arabianfood.lk'],
                [Clock, 'Opening hours', 'Daily · 10:00 – 23:00'],
              ].map(([Icon, title, value]) => (
                <div key={title} className="card flex items-center gap-4 p-5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-600"><Icon size={19} /></span>
                  <div><p className="text-[11px] font-bold uppercase tracking-wider text-navy-600/50">{title}</p><p className="mt-0.5 text-sm font-bold text-navy-900">{value}</p></div>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-2xl border border-gold-300/50 bg-gold-50 p-5">
              <p className="flex items-center gap-2 text-xs font-bold text-gold-800"><MapPin size={15} /> Delivery coverage</p>
              <p className="mt-2 text-xs leading-relaxed text-gold-900/75">We deliver only to {SUPPORTED_DELIVERY_AREAS.join(', ')}. If your area is not listed, please contact us before ordering.</p>
            </div>
          </div>

          <form onSubmit={submit} className="card p-6 sm:p-8">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-navy-900"><MessageCircle size={20} className="text-gold-600" /> Send a message</h2>
            <p className="mt-1 text-xs text-navy-600/60">Fill in the form and our team will get back to you.</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Your name" required><Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Your name" /></Field>
              <Field label="Email (optional)"><Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" /></Field>
              <Field label="Subject" className="sm:col-span-2"><Input value={form.subject} onChange={(e) => set('subject', e.target.value)} placeholder="What is this about?" /></Field>
              <Field label="Message" required className="sm:col-span-2"><Textarea className="min-h-[160px]" value={form.message} onChange={(e) => set('message', e.target.value)} placeholder="Tell us how we can help…" maxLength={2000} /></Field>
            </div>
            <button type="submit" disabled={busy} className="btn-primary mt-6 w-full sm:w-auto">{busy ? 'Sending…' : <><Send size={16} /> Send message</>}</button>
          </form>
        </div>
      </section>
    </div>
  );
}
