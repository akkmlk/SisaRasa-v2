import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import ReviewModal from '../components/ReviewModal';
import { ErrorState } from '../components/Feedback';
import { useApi } from '../lib/useApi';
import { api } from '../lib/api';
import { fmtDate } from '../lib/geo';
import { photo } from '../lib/images';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const PREFS = ['Halal', 'Di bawah Rp 15.000', 'Sayur & Buah', 'Roti & Kafe', 'Siap Santap'];
const initials = (n) => n.split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('');

export default function Profile() {
  const nav = useNavigate();
  const toast = useToast();
  const { refreshUser, logout } = useAuth();
  const { data, error, reload } = useApi('/me/overview', { auth: true });
  const orders = useApi('/orders', { auth: true });
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState(null);

  useEffect(() => {
    if (!data) return;
    setForm({ name: data.user.name, phone: data.user.phone, address: data.user.address, preferences: data.user.preferences });
  }, [data]);

  if (error) return <div className="wrap--md"><ErrorState error={error} onRetry={reload} /></div>;
  if (!data || !form) return <div className="wrap--md" style={{ paddingTop: 24 }}><div className="skeleton" style={{ height: 420 }} /></div>;
  const u = data.user;
  const dirty = form.name !== u.name || form.phone !== u.phone || form.address !== u.address || JSON.stringify(form.preferences) !== JSON.stringify(u.preferences);
  const togglePref = (p) => setForm((f) => ({ ...f, preferences: f.preferences.includes(p) ? f.preferences.filter((x) => x !== p) : [...f.preferences, p] }));

  async function save(e) {
    e.preventDefault(); setSaving(true);
    try { await api('/me', { method: 'PATCH', body: form }); await Promise.all([refreshUser(), reload()]); toast('Profil tersimpan.', 'success'); }
    catch (x) { toast(x.message, 'error'); } finally { setSaving(false); }
  }

  const focusAddress = () => {
    const el = document.getElementById('alamat-input');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.focus();
  };

  return (
    <div className="wrap--md pagepad">
      <div className="pconsum">
        <div className="profgrid profgrid--c">
          {/* Kolom Kiri */}
          <div className="profgrid__l">
            {/* Ringkasan Akun & Kelengkapan */}
            <div className="pcard-box">
              <div className="row" style={{ gap: 14 }}>
                <span className="avatar avatar--circle">{initials(u.name)}</span>
                <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <h1 style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.2 }}>{u.name}</h1>
                  <small className="ell" style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>{u.email}</small>
                  <span className="ptag"><Icon name="shield-check" size={13} color="var(--green)" />{u.role}</span>
                </div>
              </div>
              <div className="pcomp">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <b style={{ fontSize: 12.5 }}>Kelengkapan Profil</b>
                  <b style={{ fontSize: 12.5, color: 'var(--green)' }}>{data.completion}%</b>
                </div>
                <div className="bar"><i style={{ width: `${data.completion}%` }} /></div>
                {data.completion < 100 && <small>Lengkapi nomor WhatsApp, alamat &amp; preferensi makananmu.</small>}
              </div>
            </div>

            {/* Aktivitas Akun */}
            <div className="pcard-box" style={{ gap: 14, padding: '20px 22px' }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <b style={{ fontSize: 14 }}>Aktivitas Akun</b>
              </div>
              <div className="pstats">
                <div className="pstat">
                  <b>{orders.data?.counts.semua || '0'}</b>
                  <small>Pesanan</small>
                </div>
                <div className="pstat">
                  <b>{data.reviews.recent.length || '0'}</b>
                  <small>Ulasan</small>
                </div>
                <div className="pstat">
                  <b>0</b>
                  <small>Mitra Favorit</small>
                </div>
              </div>
            </div>

            {/* Keamanan & Pengaturan */}
            <div className="pcard-box" style={{ gap: 12, padding: '20px 22px' }}>
              <div className="row" style={{ gap: 8 }}>
                <Icon name="shield-check" size={17} color="var(--green)" />
                <b style={{ fontSize: 14 }}>Keamanan &amp; Pengaturan</b>
              </div>
              <div className="pset-list">
                <button type="button" className="pset" onClick={() => toast('Fitur ubah kata sandi belum tersedia.')}>
                  <span className="pset__ic"><Icon name="lock" size={15} color="var(--green)" /></span>
                  <span className="pset__t"><b>Ubah Kata Sandi</b></span>
                  <Icon name="chevron-right" size={15} color="var(--muted)" />
                </button>
                <button type="button" className="pset" onClick={focusAddress}>
                  <span className="pset__ic"><Icon name="map-pin" size={15} color="var(--green)" /></span>
                  <span className="pset__t">
                    <b>Alamat Tersimpan{u.address ? ' (1)' : ''}</b>
                    {u.address && <small>{u.address}</small>}
                  </span>
                  <Icon name="chevron-right" size={15} color="var(--muted)" />
                </button>
                <button type="button" className="pset" onClick={() => toast('Pengaturan preferensi notifikasi belum tersedia.')}>
                  <span className="pset__ic"><Icon name="bell" size={15} color="var(--green)" /></span>
                  <span className="pset__t"><b>Preferensi Notifikasi</b></span>
                  <Icon name="chevron-right" size={15} color="var(--muted)" />
                </button>
              </div>
              <button type="button" className="plogout" onClick={() => { logout(); nav('/masuk'); }}>
                <Icon name="log-out" size={16} color="#b93829" />Keluar dari Akun
              </button>
            </div>
          </div>

          {/* Kolom Kanan */}
          <div className="profgrid__r">
            {/* Edit & Lengkapi Profil */}
            <form id="edit-profil" className="pcard-box pcard-box--lg" onSubmit={save}>
              <div className="panel__h">
                <div>
                  <h2 style={{ fontSize: 19, fontWeight: 800 }}>Edit &amp; Lengkapi Profil</h2>
                  <small style={{ display: 'block', marginTop: 3 }}>Data ini membantu Sira merekomendasikan surplus terdekat sesuai kebutuhanmu.</small>
                </div>
                <button className="psavebtn" disabled={!dirty || saving}>
                  <Icon name="check" size={14} color="#fff" />{saving ? 'Menyimpan…' : 'Simpan Perubahan'}
                </button>
              </div>

              <div className="fgrid" style={{ gap: '16px 20px' }}>
                <label className="pfld">
                  <span>Nama Lengkap</span>
                  <span className="pfld__box">
                    <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={80} />
                  </span>
                </label>
                <label className="pfld">
                  <span>Email Terdaftar</span>
                  <span className="pfld__box is-ro">
                    <input value={u.email} readOnly />
                  </span>
                </label>
                <label className="pfld">
                  <span>Nomor WhatsApp</span>
                  <span className="pfld__box">
                    <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+62 8xx-xxxx-xxxx" />
                  </span>
                </label>
                <label className="pfld">
                  <span>Peran Pengguna</span>
                  <span className="pfld__box is-ro">
                    <input value={u.role} readOnly />
                    <Icon name="chevron-down" size={15} color="var(--muted)" />
                  </span>
                </label>
                <label className="pfld fld--full">
                  <span>Alamat Geolocation Utama</span>
                  <span className="pfld__box">
                    <Icon name="map-pin" size={16} color="var(--green)" />
                    <input id="alamat-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} maxLength={255} placeholder="Jl. …, Sleman, DI Yogyakarta" />
                  </span>
                </label>
              </div>

              <div className="pprefs">
                <b style={{ fontSize: 12.5, color: 'var(--ink-2)', marginRight: 4 }}>Preferensi:</b>
                {PREFS.map((p) => {
                  const on = form.preferences.includes(p);
                  return (
                    <button type="button" key={p} className={`pchip${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => togglePref(p)}>
                      {on && <Icon name="check" size={12} color="var(--green)" />}{p}
                    </button>
                  );
                })}
              </div>
            </form>

            {/* Mitra Produk & Ulasan Produk */}
            <div className="two" style={{ gap: 22 }}>
              <section id="mitra" className="pcard-box">
                <div className="panel__h">
                  <span className="row" style={{ gap: 8 }}>
                    <Icon name="store" size={18} color="var(--green)" />
                    <b style={{ fontSize: 16 }}>Mitra Produk</b>
                  </span>
                  <Link to="/cari" className="ppillbtn">Jelajahi Mitra</Link>
                </div>

                <div className="pbanner">
                  <b>Mitra surplus aktif di sekitarmu</b>
                  <p>Untuk menyalurkan surplus dari usahamu, buat akun baru khusus peran Mitra saat registrasi.</p>
                </div>

                {data.partners.map((p) => (
                  <Link key={p.id} to={`/mitra/${p.id}`} className="prow--soft">
                    <img src={photo(p.image)} alt="" />
                    <span>
                      <b>{p.name} · {p.type}</b>
                      <small>{p.activePackages} paket surplus aktif · ★ {p.rating.toFixed(1)} · {p.distanceKm} km</small>
                    </span>
                    <Icon name="chevron-right" size={15} color="var(--muted)" />
                  </Link>
                ))}
              </section>

              <section id="ulasan" className="pcard-box">
                <div className="panel__h">
                  <span className="row" style={{ gap: 8 }}>
                    <Icon name="message-square" size={18} color="var(--green)" />
                    <b style={{ fontSize: 16 }}>Ulasan Produk</b>
                  </span>
                  {data.reviews.pending.length > 0 && (
                    <small style={{ color: 'var(--green)', fontWeight: 700 }}>{data.reviews.pending.length} menunggu ulasan</small>
                  )}
                </div>

                {data.reviews.pending.map((r) => (
                  <div key={r.code} className="prv-pend">
                    <div className="row" style={{ justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                      <div className="prv-pend__t">
                        <b>{r.itemName}</b>
                        <small>{r.partnerName} · Diambil {fmtDate(r.completedAt)}</small>
                      </div>
                      <button type="button" className="prv-btn" onClick={() => setReviewing(r)}>Tulis Ulasan</button>
                    </div>
                    <button type="button" className="prv-stars" onClick={() => setReviewing(r)}>
                      <span className="row" style={{ gap: 3 }}>
                        {[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="star" size={14} color="var(--yellow)" fill />)}
                      </span>
                      <small>Ketuk bintang untuk menilai rasa &amp; pelayanan</small>
                    </button>
                  </div>
                ))}

                {data.reviews.recent.map((r) => (
                  <div key={r.code} className="prv-done">
                    <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                      <b style={{ fontSize: 13 }}>{r.itemName} · {r.partnerName}</b>
                      <span className="rate"><Icon name="star" size={13} fill />{r.rating.toFixed(1)}</span>
                    </div>
                    {r.comment && <p>“{r.comment}”</p>}
                  </div>
                ))}
              </section>
            </div>
          </div>
        </div>
      </div>

      {reviewing && <ReviewModal code={reviewing.code} title={reviewing.itemName} onClose={() => setReviewing(null)} onDone={reload} />}
    </div>
  );
}
