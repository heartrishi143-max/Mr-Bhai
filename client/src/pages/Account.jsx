import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { User, Phone, Mail, CalendarDays, MapPin, ShoppingBag, Bell, Lock, ArrowRight, Camera, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api';
import { Field, Input, Modal } from '../components/ui';
import { avatarSrc, formatDate, isValidPhone } from '../utils/format';
import { COUNTRY } from '../utils/constants';

export default function Account() {
  const { user, addresses, updateProfile, changePassword, updateAvatar } = useAuth();
  const [profile, setProfile] = useState({ name: '', email: '', phone: '' });
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwOpen, setPwOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef(null);

  const handlePhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast.error('Choose a JPG, PNG or WebP image');
    if (file.size > 2 * 1024 * 1024) return toast.error('Image must be smaller than 2 MB');
    setPhotoBusy(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read the image'));
        reader.readAsDataURL(file);
      });
      const res = await authApi.uploadAvatar(dataUrl);
      updateAvatar(res.data?.avatarUrl);
      toast.success(res.message || 'Profile photo updated');
    } catch (err) { toast.error(err.message || 'Could not update the photo'); }
    finally { setPhotoBusy(false); event.target.value = ''; }
  };

  const removePhoto = async () => {
    if (!user?.avatar_url) return;
    setPhotoBusy(true);
    try {
      const res = await authApi.uploadAvatar(null);
      updateAvatar(null);
      toast.success(res.message || 'Profile photo removed');
    } catch (err) { toast.error(err.message || 'Could not remove the photo'); }
    finally { setPhotoBusy(false); }
  };

  useEffect(() => {
    if (user) setProfile({ name: user.name || '', email: user.email || '', phone: user.phone || '' });
  }, [user]);

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!profile.name.trim()) return toast.error('Name is required');
    if (profile.email && !/^\S+@\S+\.\S+$/.test(profile.email)) return toast.error('Enter a valid email');
    if (profile.phone && !isValidPhone(profile.phone)) return toast.error('Enter a valid Sri Lankan mobile number');
    setBusy(true);
    try {
      const res = await updateProfile({ name: profile.name.trim(), email: profile.email.trim(), phone: profile.phone.trim() });
      toast.success(res.message || 'Profile updated');
    } catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (!/(?=.*[A-Za-z])(?=.*\d).{8,}/.test(password.newPassword)) return toast.error('New password needs 8+ chars, a letter and a number');
    if (password.newPassword !== password.confirm) return toast.error('New passwords do not match');
    setBusy(true);
    try {
      const res = await changePassword(password.currentPassword, password.newPassword);
      toast.success(res.message || 'Password changed');
      setPwOpen(false);
      setPassword({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-af py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow">Your space</span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">My account</h1>
          <p className="mt-2 text-sm text-navy-600/70">Manage your details, addresses and orders.</p>
        </div>
        <Link to="/menu" className="btn-primary btn-sm">Order again <ArrowRight size={14} /></Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-navy-900"><User size={18} className="text-gold-600" /> Personal details</h2>
            <form onSubmit={saveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required><Input value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} /></Field>
              <Field label="Phone number"><Input value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} placeholder="077 123 4567" /></Field>
              <Field label="Email" className="sm:col-span-2"><Input type="email" value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} placeholder="Add an email to receive order updates" /></Field>
              <div className="sm:col-span-2"><button disabled={busy} className="btn-primary btn-sm">Save changes</button></div>
            </form>
          </section>

          <section className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-navy-900"><MapPin size={18} className="text-gold-600" /> Delivery addresses</h2>
              <Link to="/account/addresses" className="btn-outline btn-sm">Manage addresses</Link>
            </div>
            {addresses.length ? (
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {addresses.slice(0, 4).map((a) => (
                  <div key={a.id} className="rounded-xl border border-navy-900/8 p-4">
                    <p className="text-sm font-bold text-navy-900">{a.label} {Number(a.is_default) === 1 && <span className="badge-gold ml-1">Default</span>}</p>
                    <p className="mt-1 text-xs text-navy-600/70">{a.house_number}, {a.street_name}, {a.delivery_area}</p>
                    <p className="mt-1 text-[11px] text-navy-600/50">{a.phone}</p>
                  </div>
                ))}
              </div>
            ) : <p className="mt-4 text-sm text-navy-600/60">No saved addresses yet. <Link to="/account/addresses" className="link-gold">Add one</Link> to check out faster.</p>}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="card p-6">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                {avatarSrc(user?.avatar_url) ? (
                  <img src={avatarSrc(user.avatar_url)} alt="Profile" className="h-14 w-14 rounded-full border-2 border-gold-400 object-cover" />
                ) : (
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-navy-800 text-lg font-bold text-gold-300">{user?.name?.[0]}</span>
                )}
                <button type="button" onClick={() => fileRef.current?.click()} disabled={photoBusy} className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-gold-400 text-navy-950 shadow" aria-label="Change profile photo"><Camera size={12} /></button>
              </div>
              <div>
                <p className="text-xs font-bold text-navy-900">Profile photo</p>
                <p className="mt-0.5 text-[10px] text-navy-600/60">JPG, PNG or WebP · max 2 MB</p>
              </div>
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePhoto} />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={photoBusy} className="btn-outline btn-sm">{photoBusy ? 'Uploading…' : 'Change photo'}</button>
              <button type="button" onClick={removePhoto} disabled={photoBusy || !user?.avatar_url} className="btn-ghost btn-sm text-red-600"><Trash2 size={13} /> Remove</button>
            </div>
            <h3 className="mt-5 font-display text-lg font-bold text-navy-900">{user?.name}</h3>
            <p className="text-xs capitalize text-gold-600">{user?.role}</p>
            <div className="mt-4 space-y-3 border-t border-navy-900/8 pt-4 text-xs text-navy-600/75">
              <p className="flex items-center gap-2"><Mail size={14} className="text-gold-600" /> {user?.email || 'No email set'}</p>
              <p className="flex items-center gap-2"><Phone size={14} className="text-gold-600" /> {user?.phone || 'No phone set'}</p>
              <p className="flex items-center gap-2"><CalendarDays size={14} className="text-gold-600" /> Joined {formatDate(user?.created_at)}</p>
              <p className="flex items-center gap-2"><MapPin size={14} className="text-gold-600" /> {COUNTRY}</p>
            </div>
            <button onClick={() => setPwOpen(true)} className="btn-navy btn-sm mt-5 w-full"><Lock size={14} /> Change password</button>
          </div>
          <div className="card space-y-1 p-2">
            <Link to="/orders" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-navy-800 hover:bg-cream-100"><ShoppingBag size={17} className="text-gold-600" /> My orders <ArrowRight size={14} className="ml-auto" /></Link>
            <Link to="/notifications" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-navy-800 hover:bg-cream-100"><Bell size={17} className="text-gold-600" /> Notifications <ArrowRight size={14} className="ml-auto" /></Link>
          </div>
        </aside>
      </div>

      <Modal open={pwOpen} onClose={() => setPwOpen(false)} title="Change password">
        <form onSubmit={savePassword} className="space-y-4">
          <Field label="Current password" required><Input type="password" value={password.currentPassword} onChange={(e) => setPassword((p) => ({ ...p, currentPassword: e.target.value }))} /></Field>
          <Field label="New password" required><Input type="password" value={password.newPassword} onChange={(e) => setPassword((p) => ({ ...p, newPassword: e.target.value }))} placeholder="Min. 8 chars, letter + number" /></Field>
          <Field label="Confirm new password" required><Input type="password" value={password.confirm} onChange={(e) => setPassword((p) => ({ ...p, confirm: e.target.value }))} /></Field>
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setPwOpen(false)} className="btn-ghost">Cancel</button><button disabled={busy} className="btn-primary">Save password</button></div>
        </form>
      </Modal>
    </div>
  );
}
