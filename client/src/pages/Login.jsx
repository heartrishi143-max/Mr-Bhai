import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { BrandName, Field, Input, Logo } from '../components/ui';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return toast.error('Enter your email/phone and password');
    setBusy(true);
    try {
      const res = await login(identifier.trim(), password);
      toast.success(res.message || 'Welcome back!');
      const from = location.state?.from;
      const role = res.data?.user?.role;
      navigate(from || (role === 'admin' ? '/admin' : role === 'staff' ? '/admin' : role === 'rider' ? '/rider' : '/account'), { replace: true });
    } catch (err) {
      toast.error(err.message || 'Login failed');
    } finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-[75vh] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-950 lg:block">
        <img src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1400&q=80" alt="Restaurant" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/60 to-navy-950/20" />
        <div className="pointer-events-none absolute inset-0 bg-arabian-pattern opacity-30" />
        <div className="relative flex h-full flex-col justify-end p-14 text-cream-100">
          <p className="font-arabic text-3xl text-gold-400">مرحباً بعودتكم</p>
          <h2 className="mt-4 font-display text-4xl font-extrabold leading-tight">Welcome back to<br /><BrandName light /></h2>
          <p className="mt-4 max-w-md text-sm text-cream-200/70">Your favourite Arabian dishes are just a few clicks away — delivered across four areas of Sri Lanka.</p>
          <div className="mt-8 flex flex-wrap gap-2 text-xs text-gold-300">
            {['Maradankadawala', 'Ihala Puliyanakulam', 'Ganewalpola', 'Kekirawa'].map((a) => <span key={a} className="rounded-full border border-gold-400/30 px-3 py-1.5">{a}</span>)}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center px-4 py-14 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8"><Logo /></div>
          <span className="eyebrow">Welcome back</span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900">Log in to your account</h1>
          <p className="mt-2 text-sm text-navy-600/70">New here? <Link to="/register" className="link-gold">Create an account</Link></p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            <Field label="Email or phone number" required>
              <div className="relative">
                <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-600/40" />
                <Input className="pl-11" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@example.com or 0771234567" autoComplete="username" />
              </div>
            </Field>
            <Field label="Password" required>
              <div className="relative">
                <Lock size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-600/40" />
                <Input className="px-11" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-navy-600/50" aria-label="Toggle password">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>
            </Field>
            <div className="text-right"><Link to="/forgot-password" className="text-xs font-bold text-gold-600 hover:underline">Forgot password?</Link></div>
            <button type="submit" disabled={busy} className="btn-primary w-full btn-lg">{busy ? 'Signing in…' : <>Log in <ArrowRight size={17} /></>}</button>
          </form>

          <div className="mt-8 rounded-xl border border-navy-900/8 bg-white/70 p-4">
            <p className="flex items-center gap-2 text-xs font-bold text-navy-800"><ShieldCheck size={15} className="text-emerald-600" /> Secure access</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-navy-600/60">Passwords are hashed, login attempts are tracked and sessions use JWT. Never share your credentials.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
