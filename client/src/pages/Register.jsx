import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import PillInput from '../components/PillInput';
import Icon from '../components/Icon';
import { AuthHeading, GoogleButton } from './Login';
import { useAuth } from '../context/AuthContext';

const ROLES = ['Konsumen', 'Mitra'];
const TYPES = ['Restoran', 'Katering', 'Ritel', 'Rumah Tangga', 'Pasar'];
const PHONE = /^\+?[0-9 ()-]{8,20}$/;

export default function Register() {
  const { user, register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Konsumen',
    partnerName: '',
    partnerType: 'Restoran',
    partnerPhone: '',
    partnerAddress: '',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={user.role === 'Mitra' ? '/m' : '/'} replace />;

  const isMitra = f.role === 'Mitra';

  async function submit(e) {
    e.preventDefault();
    if (f.name.trim().length < 2) return setErr('Nama lengkap minimal 2 karakter.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setErr('Format email tidak valid.');
    if (f.password.length < 8) return setErr('Kata sandi minimal 8 karakter.');
    if (isMitra) {
      if (f.partnerName.trim().length < 3) return setErr('Nama usaha minimal 3 karakter.');
      if (!TYPES.includes(f.partnerType)) return setErr('Pilih kategori usaha mitra.');
      if (!f.partnerPhone.trim() || !PHONE.test(f.partnerPhone.trim())) return setErr('Nomor WhatsApp usaha wajib diisi dan harus valid.');
      if (f.partnerAddress.trim().length < 10) return setErr('Isi alamat lengkap usaha minimal 10 karakter.');
    }
    setBusy(true); setErr('');
    try {
      const payload = isMitra
        ? f
        : { name: f.name, email: f.email, password: f.password, role: 'Konsumen' };
      const u = await register(payload);
      nav(u.role === 'Mitra' ? '/m' : '/', { replace: true });
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
    return undefined;
  }

  return (
    <AuthShell cardTop={isMitra ? 88 : 196}>
      <AuthHeading
        title={isMitra ? 'Daftar Akun Mitra' : 'Buat Akun Baru'}
        text={isMitra
          ? 'Daftarkan usahamu untuk menyalurkan surplus makanan layak konsumsi. Satu akun khusus untuk peran Mitra.'
          : 'Gabung SisaRasa dan nikmati akses makanan layak konsumsi dengan harga hemat!'}
      />
      <form className="authform" onSubmit={submit} noValidate>
        <div className="roles" role="radiogroup" aria-label="Pilih Peran Akun">
          {ROLES.map((r) => (
            <button
              type="button"
              key={r}
              role="radio"
              aria-checked={f.role === r}
              className={`role${f.role === r ? ' is-on' : ''}`}
              onClick={() => { setF({ ...f, role: r }); setErr(''); }}
            >
              {f.role === r && <Icon name="check" size={13} color="var(--green)" />}
              Daftar sebagai {r}
            </button>
          ))}
        </div>

        <PillInput
          icon="user"
          label={isMitra ? 'Nama Pemilik / Penanggung Jawab' : 'Nama Lengkap'}
          autoComplete="name"
          value={f.name}
          onChange={(v) => setF({ ...f, name: v })}
        />
        <PillInput
          icon="mail"
          label={isMitra ? 'Email Akun Usaha' : 'Email'}
          type="email"
          autoComplete="email"
          value={f.email}
          onChange={(v) => setF({ ...f, email: v })}
        />
        <PillInput
          icon="lock"
          label="Kata Sandi (min. 8 karakter)"
          type="password"
          autoComplete="new-password"
          value={f.password}
          onChange={(v) => setF({ ...f, password: v })}
        />

        {isMitra && (
          <div className="mitra-reg">
            <div className="mitra-reg__head">
              <Icon name="store" size={15} color="var(--green)" />
              <span>Informasi Usaha Mitra (Wajib)</span>
            </div>
            <PillInput
              icon="store"
              label="Nama Usaha / Toko (mis. Warung Bu Tini)"
              value={f.partnerName}
              onChange={(v) => setF({ ...f, partnerName: v })}
            />
            <div className="auth-split">
              <label className="pill-in pill-in--select">
                <span className="pill-in__ic"><Icon name="utensils" size={19} color="#fff" /></span>
                <select
                  aria-label="Kategori Penyedia Usaha"
                  value={f.partnerType}
                  onChange={(e) => setF({ ...f, partnerType: e.target.value })}
                >
                  {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <Icon name="chevron-down" size={16} color="var(--muted)" />
              </label>
              <PillInput
                icon="phone"
                label="No. WhatsApp Usaha"
                type="tel"
                autoComplete="tel"
                value={f.partnerPhone}
                onChange={(v) => setF({ ...f, partnerPhone: v })}
              />
            </div>
            <PillInput
              icon="map-pin"
              label="Alamat Lengkap Usaha (min. 10 karakter)"
              autoComplete="street-address"
              value={f.partnerAddress}
              onChange={(v) => setF({ ...f, partnerAddress: v })}
            />
          </div>
        )}

        <p className="auth-note">
          Satu akun hanya berlaku untuk satu peran ({isMitra ? 'Mitra' : 'Konsumen'}) dan tidak dapat beralih peran setelah terdaftar.
        </p>

        {err && <p className="autherr" role="alert">{err}</p>}
        <button className="btn btn--primary" disabled={busy}>
          {busy ? 'MEMPROSES…' : isMitra ? 'DAFTAR SEBAGAI MITRA' : 'DAFTAR SEKARANG'}
          <Icon name="arrow-right" size={17} color="#fff" />
        </button>
      </form>

      {!isMitra && (
        <>
          <div className="or"><i />atau daftar dengan<i /></div>
          <GoogleButton>Daftar cepat dengan Google</GoogleButton>
        </>
      )}
      <p className="swap">Sudah punya akun SisaRasa? <Link to="/masuk">Masuk di sini</Link></p>
    </AuthShell>
  );
}
