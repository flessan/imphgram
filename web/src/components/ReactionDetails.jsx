import React, { useCallback, useEffect, useState } from 'react';
import api from '../api';
import Modal from './Modal.jsx';
import { EmptyState, Tabs, Tab, Avatar } from './UI.jsx';
import { ReactionGlyph, reactionLabel } from './Reactions.jsx';
import { IconUsers } from './Icons.jsx';
import { relativeTime } from '../utils/format.js';

export default function ReactionDetails({ open, onClose, postId, reactions = [], onSelect }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!open || !postId) return undefined;
    let cancelled = false;
    setLoading(true); setError('');
    api.get(`/posts/${postId}/reactions`).then((response) => { if (!cancelled) setDetail(response.data); }).catch((err) => { if (!cancelled) { setError(err.response?.data?.error || 'Daftar reaksi belum bisa dimuat.'); setDetail(null); } }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, postId, attempt]);
  useEffect(() => { if (open) setActiveTab('all'); }, [open]);
  const source = detail?.reactions || reactions || [];
  const total = detail?.total ?? source.reduce((sum, reaction) => sum + (reaction.count || 0), 0);
  const flat = [];
  if (Array.isArray(detail?.reactors)) {
    for (const row of detail.reactors) { const person = row.user || row; flat.push({ ...person, emoji: row.emoji, createdAt: row.createdAt }); }
  } else for (const reaction of source) for (const reactor of reaction.reactors || []) flat.push({ ...reactor, emoji: reaction.emoji });
  const tabs = source.filter((reaction) => reaction.count > 0);
  const visible = activeTab === 'all' ? flat : flat.filter((row) => row.emoji === activeTab);
  return <Modal open={open} onClose={onClose} title="Reaksi" description={`${total} respons dari pembaca`} className="reaction-modal">
    <Tabs value={activeTab} onChange={setActiveTab} label="Jenis reaksi"><Tab value="all" label="Semua" count={total}/>{tabs.map((reaction) => <Tab key={reaction.emoji} value={reaction.emoji} label={reactionLabel(reaction.emoji)} count={reaction.count} icon={<ReactionGlyph reaction={reaction.emoji} size={15}/>}/>)}</Tabs>
    <div className="modal-body">
      {loading ? <div aria-label="Memuat daftar reaksi" aria-busy="true">{[1,2,3].map((i) => <div key={i} className="skeleton-row" style={{ padding: '10px 0' }}><div className="skeleton skeleton-avatar"/><div className="skeleton-lines"><div className="skeleton skeleton-line"/><div className="skeleton skeleton-line short"/></div></div>)}</div> : error ? <div className="inline-alert warning"><span>{error}</span><button className="btn-text small" onClick={() => setAttempt((n) => n + 1)}>Coba lagi</button></div> : visible.length === 0 ? <EmptyState icon={<IconUsers size={24}/>} title={activeTab === 'all' ? 'Belum ada reaksi' : `Belum ada reaksi ${reactionLabel(activeTab)}`} description="Jadilah yang pertama memberikan respons."/> : <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{visible.map((person, index) => <li key={`${person.id || person.username}-${index}`} className="reactor-row"><button type="button" className="reactor-button" onClick={() => onSelect?.(person.emoji)} aria-label={`Berikan reaksi ${reactionLabel(person.emoji)} seperti ${person.displayName || person.username}`}><Avatar user={person} size={38}/><span className="reactor-name"><strong>{person.displayName || person.username || 'Anggota'}</strong><small>@{person.username}{person.createdAt ? ` · ${relativeTime(person.createdAt)}` : ''}</small></span><span className="reaction-chip" style={{ pointerEvents: 'none' }}><ReactionGlyph reaction={person.emoji} size={20}/></span></button></li>)}</ul>}
    </div>
  </Modal>;
}
