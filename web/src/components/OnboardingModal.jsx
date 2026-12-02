import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IconArrowRight,
  IconCheck,
  IconHand,
  IconLink,
  IconSearch,
  IconShield,
  IconSparkles,
  IconUsers,
} from './Icons.jsx';
import Modal from './Modal.jsx';
import { Avatar, EmptyState, ErrorState } from './UI.jsx';
import BadgeRole from './BadgeRole.jsx';
import api from '../api';

const STEPS = [
  { icon: IconHand, title: 'Selamat datang di IMPHGRAM', text: 'Ruang komunitas untuk berdiskusi, bertukar ide, dan berbagi bersama anggota lain.' },
  { icon: IconShield, title: 'Privasi ada di tangan Anda', text: 'Pilih publik untuk tampil dengan nama profil, atau anonim untuk memakai pseudonim otomatis. Identitas akun tidak ditampilkan pada postingan anonim.' },
  { icon: IconLink, title: 'Lebih dari sekadar teks', text: 'Sematkan tautan, unggah hingga empat gambar atau GIF ke Telegraph Cloud, buat polling, dan gunakan tag agar tulisan mudah ditemukan.' },
  { icon: IconUsers, title: 'Temukan suara yang relevan', text: 'Ikuti anggota menarik untuk memperkaya lini masa Mengikuti. Anda selalu bisa berhenti mengikuti kapan saja.' },
  { icon: IconSparkles, title: 'Mulai percakapan pertama', text: 'Gunakan tombol Mulai diskusi atau tekan N. Draft tersimpan otomatis di perangkat, dan bisa disimpan ke akun untuk dilanjutkan nanti.' },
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

    let cancelled = false;
    setLoadingUsers(true);
    setLoadError('');

    api.get('/users/suggested', { params: { limit: 5 } })
      .then((response) => {
        if (cancelled) return;
        const users = (response.data.users || []).filter((item) => item.username !== user?.username);
        setSuggestedUsers(users);
        setFollowState(Object.fromEntries(users.map((item) => [item.username, Boolean(item.isFollowing)])));
      })
      .catch(() => {
        if (!cancelled) setLoadError('Saran anggota belum bisa dimuat.');
      })
      .finally(() => {
        if (!cancelled) setLoadingUsers(false);
      });

    return () => { cancelled = true; };
  }, [step, user?.username, attempt]);

  async function handleFollow(username) {
    if (busy[username] || username === user?.username) return;

    setBusy((previous) => ({ ...previous, [username]: true }));
    setLoadError('');

    try {
      const response = await api.post(`/users/${username}/follow`);
      const followed = Boolean(response.data.followed);
      setFollowState((previous) => ({ ...previous, [username]: followed }));
      setSuggestedUsers((previous) => previous.map((item) => (
        item.username === username ? { ...item, isFollowing: followed } : item
      )));
    } catch (error) {
      if (!/diri sendiri|yourself/i.test(error.response?.data?.error || '')) {
        setLoadError(`Belum bisa mengikuti @${username}. Coba lagi.`);
      }
    } finally {
      setBusy((previous) => ({ ...previous, [username]: false }));
    }
  }

  function finish() {
    localStorage.setItem('anonimbuz_onboarded', 'true');
    onClose();
  }

  const current = STEPS[step];
  const StepIcon = current.icon;

  return (
    <Modal
      open
      onClose={finish}
      title="Panduan singkat"
      description={`Langkah ${step + 1} dari ${STEPS.length}`}
      className="onboarding-modal"
      footer={(
        <>
          <button type="button" className="btn-text" onClick={finish}>
            Lewati tur
          </button>
          <div className="onboarding-footer-actions">
            {step > 0 && (
              <button type="button" className="btn-tonal" onClick={() => setStep((value) => value - 1)}>
                Kembali
              </button>
            )}
            <button
              type="button"
              className="btn-filled"
              onClick={() => (step < STEPS.length - 1 ? setStep((value) => value + 1) : finish())}
            >
              {step === STEPS.length - 1 ? 'Mulai menjelajah' : 'Lanjut'}
              <IconArrowRight size={14}/>
            </button>
          </div>
        </>
      )}
    >
      <div className="modal-body onboarding-body">
        <div className="onboarding-progress" aria-label={`Langkah ${step + 1} dari ${STEPS.length}`}>
          {STEPS.map((item, index) => (
            <span key={item.title} className={index <= step ? 'is-active' : ''}/>
          ))}
        </div>

        <section className="onboarding-step" aria-live="polite">
          <div className="onboarding-illustration" aria-hidden="true">
            <StepIcon size={28}/>
          </div>
          <div className="onboarding-step-copy">
            <span className="onboarding-kicker">KENALI RUANGMU · 0{step + 1}</span>
            <h3>{current.title}</h3>
            <p>{current.text}</p>
          </div>
        </section>

        {step === 3 && (
          <section className="onboarding-suggestions" aria-label="Saran anggota untuk diikuti">
            <div className="onboarding-suggestions-head">
              <div>
                <strong>Mulai dengan beberapa anggota</strong>
                <p>Ikuti akun yang menarik. Pilihanmu bisa diubah kapan saja.</p>
              </div>
              {suggestedUsers.length > 0 && (
                <span className="onboarding-suggestion-count">{suggestedUsers.length}</span>
              )}
            </div>

            <div className="onboarding-suggestion-list" aria-busy={loadingUsers}>
              {loadingUsers ? (
                [1, 2, 3].map((index) => (
                  <div className="suggested-user suggested-user-skeleton" key={index}>
                    <span className="skeleton skeleton-avatar"/>
                    <span className="skeleton-lines">
                      <span className="skeleton skeleton-line"/>
                      <span className="skeleton skeleton-line short"/>
                    </span>
                    <span className="skeleton suggested-user-button"/>
                  </div>
                ))
              ) : loadError && suggestedUsers.length === 0 ? (
                <ErrorState description={loadError} onRetry={() => setAttempt((value) => value + 1)}/>
              ) : suggestedUsers.length === 0 ? (
                <EmptyState
                  icon={<IconUsers size={24}/>}
                  title="Belum ada saran"
                  description="Kamu tetap bisa menemukan anggota lewat halaman Jelajah."
                />
              ) : (
                suggestedUsers.map((person) => (
                  <div className="suggested-user" key={person.id || person.username}>
                    <Link to={`/u/${person.username}`} className="suggested-user-profile">
                      <Avatar user={person} size={42}/>
                      <span className="suggested-user-copy">
                        <strong>
                          {person.displayName || person.username}
                          <BadgeRole role={person.role}/>
                        </strong>
                        <small>@{person.username}</small>
                      </span>
                    </Link>
                    <button
                      type="button"
                      className={followState[person.username] ? 'btn-tonal small' : 'btn-filled small'}
                      onClick={() => handleFollow(person.username)}
                      disabled={busy[person.username]}
                      aria-pressed={Boolean(followState[person.username])}
                    >
                      {busy[person.username] ? (
                        <span className="spinner"/>
                      ) : followState[person.username] ? (
                        <IconCheck size={13}/>
                      ) : null}
                      {followState[person.username] ? 'Mengikuti' : 'Ikuti'}
                    </button>
                  </div>
                ))
              )}
            </div>

            {loadError && suggestedUsers.length > 0 && (
              <p className="onboarding-follow-error" role="status">{loadError}</p>
            )}
          </section>
        )}

        {step === 4 && (
          <div className="onboarding-shortcut">
            <span><kbd>N</kbd> Mulai diskusi baru</span>
            <span><kbd>/</kbd> Cari di IMPHGRAM</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
