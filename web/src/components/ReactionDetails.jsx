import React, { useEffect, useState } from 'react';
import api from '../api';
import { ReactionGlyph, reactionLabel } from './Reactions.jsx';
import { IconClose, IconUsers } from './Icons.jsx';
import { relativeTime } from '../utils/format.js';

/* ============================================
   REACTION DETAILS
   "Who reacted" sheet: grouped by reaction with tabs.
   Falls back to the counts already embedded in the post payload, then
   hydrates the full reactor list from GET /posts/:id/reactions.
   ============================================ */

export default function ReactionDetails({ open, onClose, postId, reactions = [], onSelect }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    if (!open || !postId) return undefined;
    let cancelled = false;
    setLoading(true);
    setError('');
    setActiveTab('all');

    api.get(`/posts/${postId}/reactions`)
      .then((response) => {
        if (cancelled) return;
        setDetail(response.data);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.error || 'Gagal memuat daftar reaksi');
        setDetail(null);
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    const onKey = (event) => { if (event.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      cancelled = true;
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, postId, onClose]);

  if (!open) return null;

  const source = detail?.reactions || reactions || [];
  const total = detail?.total ?? source.reduce((sum, reaction) => sum + (reaction.count || 0), 0);

  // The endpoint always returns `reactors` as flat rows
  // ({ id, username, displayName, avatarUrl, emoji }); grouped `reactions`
  // supply the tab counts. Older payloads nested reactors inside groups, so
  // support that shape too.
  const flat = [];
  if (Array.isArray(detail?.reactors) && detail.reactors.length) {
    for (const row of detail.reactors) {
      const person = row.user || row;
      flat.push({ ...person, emoji: row.emoji, createdAt: row.createdAt });
    }
  } else {
    for (const reaction of source) {
      for (const reactor of reaction.reactors || []) {
        flat.push({ ...reactor, emoji: reaction.emoji });
      }
    }
  }

  const tabs = source.filter((reaction) => reaction.count > 0);
  const visible = activeTab === 'all' ? flat : flat.filter((row) => row.emoji === activeTab);

  return (
    <div className="modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
      <div className="modal-surface reaction-modal" role="dialog" aria-modal="true" aria-label="Siapa yang bereaksi">
        <header className="modal-head">
          <h2>Reaksi <span className="modal-head-count">{total}</span></h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Tutup">
            <IconClose size={18} />
          </button>
        </header>

        <div className="reaction-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            className={`reaction-tab ${activeTab === 'all' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            Semua <span>{total}</span>
          </button>
          {tabs.map((reaction) => (
            <button
              key={reaction.emoji}
              type="button"
              role="tab"
              aria-selected={activeTab === reaction.emoji}
              className={`reaction-tab ${activeTab === reaction.emoji ? 'is-active' : ''}`}
              onClick={() => setActiveTab(reaction.emoji)}
              title={reactionLabel(reaction.emoji)}
            >
              <ReactionGlyph reaction={reaction.emoji} size={16} />
              <span>{reaction.count}</span>
            </button>
          ))}
        </div>

        <div className="modal-body reaction-list" role="tabpanel">
          {loading && (
            <div className="reaction-list-skeleton" aria-live="polite">
              {[0, 1, 2].map((row) => <div key={row} className="skeleton-row" />)}
            </div>
          )}

          {!loading && error && (
            <div className="empty-state small">
              <p>{error}</p>
              <button type="button" className="btn-tonal" onClick={() => setActiveTab('all')}>Coba lagi</button>
            </div>
          )}

          {!loading && !error && visible.length === 0 && (
            <div className="empty-state small">
              <IconUsers size={22} />
              <p>Belum ada yang bereaksi.</p>
              {source.length > 0 && (
                <div className="reaction-quickpick">
                  {source.slice(0, 7).map((reaction) => (
                    <button key={reaction.emoji} type="button" onClick={() => onSelect?.(reaction.emoji)} title={reactionLabel(reaction.emoji)}>
                      <ReactionGlyph reaction={reaction.emoji} size={20} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!loading && !error && visible.map((row) => (
            <a
              key={`${row.id || row.username}-${row.emoji}`}
              className="reaction-person"
              href={`/u/${row.username}`}
              onClick={(event) => { event.preventDefault(); onClose?.(); window.location.assign(`/u/${row.username}`); }}
            >
              {row.avatarUrl
                ? <img src={row.avatarUrl} alt="" className="avatar-img" width={36} height={36} loading="lazy" />
                : <span className="avatar-placeholder" style={{ width: 36, height: 36, fontSize: 14 }}>{(row.displayName || row.username || '?').charAt(0).toUpperCase()}</span>}
              <span className="reaction-person-main">
                <span className="reaction-person-name">{row.displayName || row.username}</span>
                <span className="reaction-person-meta">@{row.username}{row.createdAt ? ` · ${relativeTime(row.createdAt)}` : ''}</span>
              </span>
              <ReactionGlyph reaction={row.emoji} size={20} />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
