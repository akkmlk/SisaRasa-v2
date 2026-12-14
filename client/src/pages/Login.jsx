import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import PillInput from '../components/PillInput';
import Checkbox from '../components/Checkbox';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function AuthHeading({ title, text }) {
  return (
    <div className="authhead">
      <div className="row" style={{ gap: 14, justifyContent: 'center' }}>
        <Icon name="accent-left" size={26} color="var(--yellow)" /><h1>{title}</h1><Icon name="accent-right" size={26} color="var(--yellow)" />
      </div>
      <p>{text}</p>
    </div>
  );
}

export function GoogleButton({ children }) {
  const toast = useToast();
  return (
    <button type="button" className="gbtn" onClick={() => toast('Masuk dengan Google belum dikonfigurasi. Gunakan email dan kata sandi.')}>
      <Icon name="google" size={18} />{children}
    </button>
  );
}

const destFor = (u, from) => {
  if (u?.role === 'Mitra') return from?.startsWith('/m') ? from : '/m';
  return from && !from.startsWith('/m') ? from : '/';
};

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from;
  const [f, setF] = useState({ email: '', password: '', remember: true });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={destFor(user, from)} replace />;

  async function submit(e) {
    e.preventDefault();
    if (!f.email.trim() || !f.password) { setErr('Isi email dan kata sandi.'); return; }
    setBusy(true); setErr('');
    try {
      const u = await login(f);
      nav(destFor(u, from), { replace: true });
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  return (
    <AuthShell cardTop={222}>
      <AuthHeading title="Masuk ke Akunmu" text="Selamat datang kembali di SisaRasa!" />
      <form className="authform" onSubmit={submit} noValidate>
        <PillInput icon="mail" label="Email" type="email" autoComplete="email" value={f.email} onChange={(v) => setF({ ...f, email: v })} />
        <PillInput icon="lock" label="Kata Sandi" type="password" autoComplete="current-password" value={f.password} onChange={(v) => setF({ ...f, password: v })} />
        <div className="authform__row">
          <label className="row" style={{ gap: 8 }}><Checkbox checked={f.remember} onChange={(v) => setF({ ...f, remember: v })} label="Ingat saya" /><span>Ingat saya</span></label>
          <button type="button" className="linkbtn linkbtn--g" onClick={() => setErr('Pemulihan kata sandi belum tersedia.')}>Lupa kata sandi?</button>
        </div>
        {err && <p className="autherr" role="alert">{err}</p>}
        <button className="btn btn--primary" disabled={busy}>{busy ? 'MEMPROSES…' : 'MASUK'}<Icon name="arrow-right" size={17} color="#fff" /></button>
      </form>
      <div className="or"><i />atau masuk dengan<i /></div>
      <GoogleButton>Lanjutkan dengan Google</GoogleButton>
      <p className="swap">Belum punya akun SisaRasa? <Link to="/daftar">Daftar sekarang</Link></p>
    </AuthShell>
  );
}
