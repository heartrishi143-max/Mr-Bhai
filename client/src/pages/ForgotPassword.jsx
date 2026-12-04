import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { Field, Input, Logo } from '../components/ui';

export default function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) return toast.error('Enter your email or phone number');
    setBusy(true);
    try {
      const res = await forgotPassword(identifier.trim());
      setResult(res.data || {});
      toast.success(res.message || 'Check your email for a reset link');
    } catch (err) { toast.error(err.message || 'Request failed'); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-af flex min-h-[70vh] items-center justify-center py-12">
      <div className="w-full max-w-md">
        <Logo />
        <div className="card mt-8 p-7">
          <span className="eyebrow">Account recovery</span>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-navy-900">Forgot your password?</h1>
          <p className="mt-2 text-sm text-navy-600/70">Enter your email or Sri Lankan mobile number and we'll send you a reset link.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="Email or phone number" required>
              <div className="relative"><Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-600/40" />
                <Input className="pl-11" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@example.com or 0771234567" /></div>
            </Field>
            <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? 'Sending…' : <><Send size={16} /> Send reset link</>}</button>
          </form>
          {result?.resetUrl && (
            <div className="mt-5 rounded-xl border border-gold-300 bg-gold-50 p-4">
              <p className="text-xs font-bold text-gold-800">Development mode — no email configured</p>
              <p className="mt-1 text-[11px] text-gold-900/75">Use this one-time link to reset your password:</p>
              <Link className="mt-2 block break-all text-xs font-bold text-gold-700 underline" to={`/reset-password?token=${encodeURIComponent(result.resetToken || '')}`}>Reset password →</Link>
            </div>
          )}
          <Link to="/login" className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-navy-600 hover:text-gold-600"><ArrowLeft size={14} /> Back to login</Link>
        </div>
      </div>
    </div>
  );
}
