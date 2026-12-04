import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { Field, Input, Logo } from '../components/ui';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!token) return toast.error('Missing or invalid reset token');
    if (!/(?=.*[A-Za-z])(?=.*\d).{8,}/.test(password)) return toast.error('At least 8 characters with a letter and a number');
    if (password !== confirm) return toast.error('Passwords do not match');
    setBusy(true);
    try {
      const res = await resetPassword(token, password);
      toast.success(res.message || 'Password reset successful');
      navigate('/login', { replace: true });
    } catch (err) { toast.error(err.message || 'Could not reset password'); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-af flex min-h-[70vh] items-center justify-center py-12">
      <div className="w-full max-w-md">
        <Logo />
        <form onSubmit={submit} className="card mt-8 space-y-5 p-7">
          <span className="eyebrow">Choose a new password</span>
          <h1 className="font-display text-2xl font-extrabold text-navy-900">Reset password</h1>
          {!token && <p className="rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-700">No reset token found. Request a new link from the forgot-password page.</p>}
          <Field label="New password" required>
            <div className="relative"><Input className="pr-11" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 8 chars, letter + number" />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-navy-600/50" aria-label="Toggle">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
          </Field>
          <Field label="Confirm new password" required><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat password" /></Field>
          <button type="submit" disabled={busy || !token} className="btn-primary w-full">{busy ? 'Saving…' : <>Set new password <ArrowRight size={16} /></>}</button>
          <Link to="/forgot-password" className="block text-center text-xs font-bold text-gold-600 hover:underline">Request a new link</Link>
        </form>
      </div>
    </div>
  );
}
