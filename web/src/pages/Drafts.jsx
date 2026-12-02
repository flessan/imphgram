import React, { useEffect, useState } from 'react';
import { IconClock, IconClose, IconFileText, IconTag } from '../components/Icons.jsx';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import { useSnackbar } from '../components/Snackbar.jsx';

export default function Drafts() {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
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
      showSnackbar('Draft berhasil dihapus.');
    } catch { showSnackbar('Gagal menghapus draft.', { error: true }); }
  }

  function openInComposer(draft) {
    // The shell passes `detail.initialContent` to ComposerModal. Using `content`
    // silently opened an empty composer.
    window.dispatchEvent(new CustomEvent('open-composer-modal', {
      detail: { initialContent: draft.content || draft.preview || '', draft }
    }));
    // Keep the server draft until the composer successfully publishes it.
  }

  if (loading) return <div className="center"><div className="ptr-spinner" style={{ width: 24, height: 24 }} /></div>;

  return (
    <div className="drafts-page">
      <header className="drafts-heading">
        <div>
          <p className="page-eyebrow">RUANG KERJA</p>
          <h1 className="page-title"><IconFileText size={20}/> Draft saya</h1>
          <p className="page-subtitle">Tulisan yang belum diterbitkan, siap dilanjutkan kapan saja.</p>
        </div>
        <span className="drafts-count">{drafts.length} draft</span>
      </header>

      {drafts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><IconFileText size={22}/></div>
          <h3 className="empty-state-title">Tidak Ada Draft</h3>
          <p className="empty-state-text">Draft yang kamu simpan akan muncul di sini. Mulai menulis dan simpan untuk nanti!</p>
        </div>
      ) : (
        <div className="drafts-list">
          {drafts.map(draft => (
            <article key={draft.id} className="draft-card">
              <button type="button" className="draft-open" onClick={() => openInComposer(draft)}>
                {draft.title && <strong className="draft-title">{draft.title}</strong>}
                <span className="draft-preview">{draft.preview || 'Draft kosong'}</span>
                <span className="draft-meta">
                  <span><IconFileText size={12}/> {draft.wordCount} kata</span>
                  <span><IconClock size={12}/> {new Date(draft.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  {draft.tags?.length > 0 && <span><IconTag size={12}/> {draft.tags.length} tag</span>}
                </span>
              </button>
              <button type="button" className="draft-delete" onClick={() => deleteDraft(draft.id)} title="Hapus draft" aria-label={`Hapus draft ${draft.title || 'tanpa judul'}`}>
                <IconClose size={16}/>
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
