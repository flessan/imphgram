import React, { useEffect, useState } from 'react';
import { IconCheck, IconHand, IconLink, IconSearch, IconShield, IconSparkles, IconUsers, IconAlert, IconArrowRight } from './Icons.jsx';
import Modal from './Modal.jsx';
import { Avatar, EmptyState, ErrorState } from './UI.jsx';
import BadgeRole from './BadgeRole.jsx';
import api from '../api';

const STEPS = [
  { icon: IconHand, title: 'Selamat datang di Anonimbuz', text: 'Ruang sosial yang mengutamakan tulisan, percakapan, dan privasi. Kenali fitur utamanya dalam satu menit.' },
  { icon: IconShield, title: 'Privasi ada di tangan Anda', text: 'Pilih publik untuk tampil dengan nama profil, atau anonim untuk memakai pseudonim otomatis. Identitas akun tidak ditampilkan pada postingan anonim.' },
  { icon: IconLink, title: 'Lebih dari sekadar teks', text: 'Sematkan tautan, unggah hingga empat gambar atau GIF ke Telegraph Cloud, buat polling, dan gunakan tag agar tulisan mudah ditemukan.' },
  { icon: IconUsers, title: 'Temukan suara yang relevan', text: 'Ikuti anggota menarik untuk memperkaya lini masa Mengikuti. Anda selalu bisa berhenti mengikuti kapan saja.' },
  { icon: IconSparkles, title: 'Mulai percakapan pertama', text: 'Gunakan tombol Tulis atau tekan N. Draft tersimpan otomatis di perangkat, dan bisa disimpan ke akun untuk dilanjutkan nanti.' },
];
export default function OnboardingModal({ user, onClose }) {
  const [step, setStep] = useState(0);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [followState, setFollowState] = useState({});
  const [busy, setBusy] = useState({});
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (step !== 3) return undefined;
    let cancelled = false; setLoadingUsers(true); setLoadError('');
    api.get('/users/suggested', { params: { limit: 5 } }).then((response) => {
      if (cancelled) return;
      const users = (response.data.users || []).filter((item) => item.username !== user?.username);
      setSuggestedUsers(users); setFollowState(Object.fromEntries(users.map((item) => [item.username, Boolean(item.isFollowing)])));
    }).catch(() => { if (!cancelled) setLoadError('Saran anggota belum bisa dimuat.'); }).finally(() => { if (!cancelled) setLoadingUsers(false); });
    return () => { cancelled = true; };
  }, [step, user?.username, attempt]);
  async function handleFollow(username) {
    if (busy[username] || username === user?.username) return;
    setBusy((prev) => ({ ...prev, [username]: true }));
    try { const response = await api.post(`/users/${username}/follow`); const followed = Boolean(response.data.followed); setFollowState((prev) => ({ ...prev, [username]: followed })); setSuggestedUsers((prev) => prev.map((item) => item.username === username ? { ...item, isFollowing: followed } : item)); }
    catch (error) { if (!/diri sendiri|yourself/i.test(error.response?.data?.error || '')) setLoadError(`Belum bisa mengikuti @${username}. Coba lagi.`); }
    finally { setBusy((prev) => ({ ...prev, [username]: false })); }
  }
  function finish() { localStorage.setItem('anonimbuz_onboarded', 'true'); onClose(); }
  const current = STEPS[step]; const Icon = current.icon;
  return <Modal open onClose={finish} title={current.title} description={`Langkah ${step + 1} dari ${STEPS.length}`} className="onboarding-modal" footer={<><button type="button" className="btn-text" onClick={finish}>{step === STEPS.length - 1 ? 'Lewati' : 'Lewati tur'}</button>{step > 0 && <button type="button" className="btn-tonal" onClick={() => setStep((value) => value - 1)}>Kembali</button>}<button type="button" className="btn-filled" onClick={() => step < STEPS.length - 1 ? setStep((value) => value + 1) : finish()}>{step === STEPS.length - 1 ? 'Mulai menjelajah' : 'Lanjut'}<IconArrowRight size={14}/></button></>}>
    <div className="modal-body onboarding-body"><div className="onboarding-progress" aria-hidden="true">{STEPS.map((_, index) => <span key={index} className={index <= step ? 'is-active' : ''}/>)}</div><div className="onboarding-illustration"><Icon size={42}/></div><h3>{current.title}</h3><p>{current.text}</p>
      {step === 3 && <div className="onboarding-suggestions" aria-live="polite">{loadingUsers ? [1,2,3].map((i) => <div className="skeleton-row" key={i}><div className="skeleton skeleton-avatar"/><div className="skeleton-lines"><div className="skeleton skeleton-line"/><div className="skeleton skeleton-line short"/></div></div>) : loadError ? <ErrorState description={loadError} onRetry={() => setAttempt((n) => n + 1)}/> : suggestedUsers.length === 0 ? <EmptyState icon={<IconUsers size={24}/>} title="Belum ada saran" description="Jelajahi Jelajah untuk menemukan anggota."/> : suggestedUsers.map((person) => <div className="suggested-user" key={person.id || person.username}><Avatar user={person} size={40}/><span><strong>{person.displayName || person.username} <BadgeRole role={person.role}/></strong><small>@{person.username}</small></span><button type="button" className={followState[person.username] ? 'btn-tonal small' : 'btn-filled small'} onClick={() => handleFollow(person.username)} disabled={busy[person.username]} aria-pressed={Boolean(followState[person.username])}>{busy[person.username] ? <span className="spinner"/> : followState[person.username] ? <IconCheck size={13}/> : null}{followState[person.username] ? 'Mengikuti' : 'Ikuti'}</button></div>)}</div>}
      {step === 4 && <div className="onboarding-shortcut"><kbd>N</kbd><span>Tulis postingan baru</span><kbd>/</kbd><span>Cari di Anonimbuz</span></div>}
    </div>
  </Modal>;
}
