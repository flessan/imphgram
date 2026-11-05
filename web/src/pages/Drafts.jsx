import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';

export default function Drafts() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    api.get('/drafts')
      .then(r => setDrafts(r.data.drafts || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user, navigate]);

  async function deleteDraft(id) {
    if (!confirm('Hapus draft ini?')) return;
    try {
      await api.delete(`/drafts/${id}`);
      setDrafts(prev => prev.filter(d => d.id !== id));
    } catch { alert('Gagal menghapus draft'); }
  }

  function openInComposer(draft) {
    // The shell passes `detail.initialContent` to ComposerModal. Using `content`
    // silently opened an empty composer.
    window.dispatchEvent(new CustomEvent('open-composer-modal', {
      detail: { initialContent: draft.content || draft.preview || '' }
    }));
    // Also remove from server drafts since user is now editing
    api.delete(`/drafts/${draft.id}`).catch(() => {});
    setDrafts(prev => prev.filter(d => d.id !== draft.id));
  }

  if (loading) return <div className="center"><div className="ptr-spinner" style={{ width: 24, height: 24 }} /></div>;

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600 }}>📝 Draft Saya</h2>
        <span style={{ fontSize: 13, color: 'var(--md-on-surface-variant)' }}>{drafts.length} draft</span>
      </div>

      {drafts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📄</div>
          <h3 className="empty-state-title">Tidak Ada Draft</h3>
          <p className="empty-state-text">Draft yang kamu simpan akan muncul di sini. Mulai menulis dan simpan untuk nanti!</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {drafts.map(draft => (
            <div key={draft.id} className="card" style={{ cursor: 'pointer' }} onClick={() => openInComposer(draft)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  {draft.title && <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{draft.title}</div>}
                  <div style={{ fontSize: 14, color: 'var(--md-on-surface)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                    {draft.preview}
                  </div>
                  <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: 12, color: 'var(--md-on-surface-variant)' }}>
                    <span>📝 {draft.wordCount} kata</span>
                    <span>🕐 {new Date(draft.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                    {draft.tags?.length > 0 && (
                      <span>🏷️ {draft.tags.length} tag</span>
                    )}
                  </div>
                </div>
                <button className="comment-action-link" style={{ color: 'var(--md-error)', flexShrink: 0 }}
                  onClick={e => { e.stopPropagation(); deleteDraft(draft.id); }} title="Hapus draft">
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
