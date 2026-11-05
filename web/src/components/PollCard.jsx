import React, { useEffect, useMemo, useState } from 'react';
import { IconCheck, IconClock, IconVote } from './Icons.jsx';

/* ============================================
   POLL CARD
   Shows live results, remaining time and the user's own vote.
   ============================================ */

function timeLeft(endsAt, now) {
  if (!endsAt) return null;
  const diff = new Date(endsAt).getTime() - now;
  if (Number.isNaN(diff) || diff <= 0) return null;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes} menit lagi`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lagi`;
  return `${Math.floor(hours / 24)} hari lagi`;
}

export default function PollCard({ poll, busy = false, canVote = true, onVote }) {
  const [now, setNow] = useState(() => Date.now());
  const [pending, setPending] = useState(null);

  useEffect(() => {
    if (!poll?.endsAt) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [poll?.endsAt]);

  const closed = useMemo(() => {
    if (!poll) return true;
    if (poll.isClosed || poll.isExpired) return true;
    return Boolean(poll.endsAt && new Date(poll.endsAt).getTime() <= now);
  }, [poll, now]);

  if (!poll || !Array.isArray(poll.options) || poll.options.length === 0) return null;

  const totalVotes = poll.totalVotes ?? poll.options.reduce((sum, option) => sum + Math.max(0, Number(option.votes ?? option.voteCount ?? option.votesCount ?? 0) || 0), 0);
  const hasVoted = Boolean(poll.userVoteOptionId || poll.hasVoted);
  const showResults = hasVoted || closed || poll.showResults;
  const remaining = timeLeft(poll.endsAt, now);

  async function handleClick(option) {
    if (!canVote || closed || busy || pending) return;
    if (hasVoted && !poll.allowChangeVote) return;
    setPending(option.id);
    try {
      await onVote?.(option.id);
    } finally {
      setPending(null);
    }
  }

  return (
    <section className={`poll-card ${closed ? 'is-closed' : ''}`} aria-label="Polling">
      <header className="poll-head">
        <span className="poll-icon"><IconVote size={15} /></span>
        <span className="poll-question">{poll.question || 'Polling'}</span>
        {closed ? <span className="poll-status">Ditutup</span> : remaining ? <span className="poll-status"><IconClock size={12} /> {remaining}</span> : null}
      </header>

      <div className="poll-options" role={showResults ? 'list' : 'radiogroup'}>
        {poll.options.map((option) => {
          // The API serializer returns votesCount; older clients used votes / voteCount.
          const votes = Math.max(0, Number(option.votes ?? option.voteCount ?? option.votesCount ?? 0) || 0);
          const percent = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
          const mine = poll.userVoteOptionId === option.id;
          const max = Math.max(...poll.options.map((item) => Math.max(0, Number(item.votes ?? item.voteCount ?? item.votesCount ?? 0) || 0)), 1);

          if (showResults) {
            return (
              <div key={option.id} className={`poll-result ${mine ? 'is-mine' : ''}`} role="listitem">
                <div className="poll-result-bar" style={{ width: `${Math.max(percent, votes > 0 ? 2 : 0)}%` }} aria-hidden="true" />
                <span className="poll-result-label">
                  {mine && <IconCheck size={13} aria-hidden="true" />}
                  {option.text || option.label}
                </span>
                <span className="poll-result-value">{percent}%</span>
              </div>
            );
          }

          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={mine}
              className={`poll-option ${mine ? 'is-mine' : ''}`}
              disabled={!canVote || busy || Boolean(pending)}
              onClick={() => handleClick(option)}
            >
              <span className="poll-option-marker" aria-hidden="true">
                {pending === option.id ? <span className="spinner tiny" /> : null}
              </span>
              <span className="poll-option-text">{option.text || option.label}</span>
              {votes > 0 && <span className="poll-option-count">{votes}</span>}
              <span className="poll-option-fill" style={{ transform: `scaleX(${votes / max})` }} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <footer className="poll-foot">
        <span>{totalVotes} suara</span>
        {hasVoted && !closed && <span className="poll-hint">Anda sudah memilih</span>}
        {closed && !hasVoted && <span className="poll-hint">Polling telah berakhir</span>}
        {!canVote && !closed && <span className="poll-hint">Masuk untuk memilih</span>}
      </footer>
    </section>
  );
}
