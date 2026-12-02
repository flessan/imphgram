import React, { useEffect, useMemo, useRef, useState } from 'react';
import api from '../api';
import CommentItem from './CommentItem.jsx';
import { insertImageMarkdown, DEFAULT_MAX_BYTES } from '../utils/media.js';
import { formatBytes } from '../utils/format.js';
import { IconComment, IconImage, IconSend } from './Icons.jsx';
import { useSnackbar } from './Snackbar.jsx';

/* ============================================
   COMMENTS SECTION
   Threaded comments (two levels) with inline media uploads, optimistic
   posting and full loading / empty / error states.
   ============================================ */

const SORTS = [
  { id: 'new', label: 'Terbaru' },
  { id: 'top', label: 'Terpopuler' },
];

export default function CommentsSection({ postId, initialCount = 0, onCountChange, currentUser, highlightId = null }) {
  const { showSnackbar } = useSnackbar();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sort, setSort] = useState('new');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [formError, setFormError] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
  const [collapsed, setCollapsed] = useState({});
  const [moderating, setModerating] = useState(null);
  const [modReason, setModReason] = useState('');

  const fileRef = useRef(null);
  const targetRef = useRef('main');
  const textareaRef = useRef(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get(`/posts/${postId}/comments`);
      setComments(response.data.comments || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Komentar gagal dimuat.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (postId) load();
  }, [postId]);

  const reportCount = (items) => {
    const live = items.filter((comment) => !comment.isDeleted && !comment.deletedAt).length;
    onCountChange?.(live);
  };

  const sorted = useMemo(() => {
    const list = [...comments];
    if (sort === 'top') {
      list.sort((a, b) => (b.reactionCount || 0) - (a.reactionCount || 0));
    } else {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    return list;
  }, [comments, sort]);

  const topLevel = sorted.filter((comment) => !comment.parentId);
  const repliesOf = (id) => comments
    .filter((comment) => String(comment.parentId) === String(id))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  async function submit(e) {
    e.preventDefault();
    if (!content.trim() || busy || uploading) return;
    setBusy(true);
    setFormError('');
    try {
      const response = await api.post(`/posts/${postId}/comments`, { content: content.trim() });
      const created = response.data.comment;
      setComments((prev) => {
        const next = [...prev, created];
        reportCount(next);
        return next;
      });
      setContent('');
      showSnackbar('Komentar berhasil dikirim.');
    } catch (err) {
      setFormError(err.response?.data?.error || 'Gagal mengirim komentar.');
    } finally {
      setBusy(false);
    }
  }

  async function submitReply() {
    if (!replyTo || !replyContent.trim() || replyBusy) return;
    setReplyBusy(true);
    setFormError('');
    try {
      const mention = replyTo.author?.username ? `@${replyTo.author.username} ` : '';
      const body = replyContent.trim().toLowerCase().startsWith(`@${(replyTo.author?.username || '').toLowerCase()}`)
        ? replyContent.trim()
        : `${mention}${replyContent.trim()}`;

      const response = await api.post(`/posts/${postId}/comments`, { content: body, parentId: replyTo.id });
      const created = response.data.comment;
      setComments((prev) => {
        const next = [...prev, created];
        reportCount(next);
        return next;
      });
      setCollapsed((prev) => ({ ...prev, [replyTo.id]: false }));
      setReplyContent('');
      setReplyTo(null);
      showSnackbar('Balasan berhasil dikirim.');
    } catch (err) {
      setFormError(err.response?.data?.error || 'Gagal mengirim balasan.');
    } finally {
      setReplyBusy(false);
    }
  }

  async function remove(id) {
    if (!window.confirm('Hapus komentar ini?')) return;
    try {
      await api.delete(`/posts/${postId}/comments/${id}`);
      setComments((prev) => {
        const next = prev.map((comment) => (
          comment.id === id ? { ...comment, isDeleted: true, deletedAt: new Date().toISOString(), content: '' } : comment
        ));
        reportCount(next);
        return next;
      });
    } catch (err) {
      setFormError(err.response?.data?.error || 'Gagal menghapus komentar.');
    }
  }

  async function moderate(id) {
    if (!modReason.trim()) { setFormError('Alasan penghapusan wajib diisi.'); return; }
    try {
      await api.delete(`/comments/${id}/moderate`, { data: { reason: modReason.trim() } });
      setComments((prev) => {
        const next = prev.map((comment) => (
          comment.id === id ? { ...comment, isDeleted: true, deletedAt: new Date().toISOString(), content: '' } : comment
        ));
        reportCount(next);
        return next;
      });
      setModerating(null);
      setModReason('');
    } catch (err) {
      setFormError(err.response?.data?.error || 'Gagal moderasi komentar.');
    }
  }

  async function handleFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || uploading) return;
    setUploading(true);
    setUploadProgress(0);
    setFormError('');
    try {
      let appended = '';
      for (const file of files) {
        if (file.size > DEFAULT_MAX_BYTES.media) {
          throw new Error(`${file.name}: maksimal ${formatBytes(DEFAULT_MAX_BYTES.media)}.`);
        }
        const form = new FormData();
        form.append('file', file);
        form.append('kind', 'media');
        const response = await api.post('/media/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 90000,
          onUploadProgress: (progress) => {
            if (progress.total) setUploadProgress(Math.round((progress.loaded / progress.total) * 100));
          },
        });
        const url = response.data?.media?.url;
        if (!url) throw new Error('Telegraph Cloud tidak mengembalikan URL media.');
        appended = appendTo(targetRef.current, url, file.name);
      }
      return appended;
    } catch (err) {
      setFormError(err.response?.data?.error || err.message || 'Gagal mengunggah media.');
      return null;
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }

  function appendTo(target, url, filename) {
    const markdown = insertImageMarkdown('', url, filename || 'gambar');
    if (target === 'main') {
      setContent((current) => (current.trim() ? `${current.trimEnd()}\n${markdown}` : markdown));
    } else {
      setReplyContent((current) => (current.trim() ? `${current.trimEnd()}\n${markdown}` : markdown));
    }
    return markdown;
  }

  function openPicker(target) {
    targetRef.current = target;
    fileRef.current?.click();
  }

  function handleReact(id, payload) {
    if (!payload) return;
    setComments((prev) => prev.map((comment) => (
      comment.id === id
        ? { ...comment, reactions: payload.reactions || comment.reactions, userReaction: payload.userReaction ?? null, reactionCount: payload.reactionCount ?? comment.reactionCount }
        : comment
    )));
  }

  return (
    <section className="comments-section" id="comments" aria-label="Komentar">
      <header className="comments-head">
        <h2 className="comments-title">
          <IconComment size={18} /> Komentar
          <span className="comments-count">{comments.filter((comment) => !comment.isDeleted).length || initialCount}</span>
        </h2>
        <div className="comments-sort" role="tablist" aria-label="Urutkan komentar">
          {SORTS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={sort === option.id}
              className={`chip ${sort === option.id ? 'is-active' : ''}`}
              onClick={() => setSort(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </header>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        multiple
        onChange={handleFiles}
        style={{ display: 'none' }}
        aria-label="Pilih gambar untuk komentar"
      />

      {currentUser ? (
        <form className="comment-composer card" onSubmit={submit}>
          <textarea
            ref={textareaRef}
            className="comment-input-textarea"
            placeholder="Tulis komentar yang baik…"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            aria-keyshortcuts="Control+Enter Meta+Enter"
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault();
                submit(event);
              }
            }}
            maxLength={1000}
            rows={3}
            disabled={busy}
            aria-label="Isi komentar"
          />
          <div className="comment-composer-row">
            <button type="button" className="icon-button" onClick={() => openPicker('main')} disabled={uploading || busy} title="Lampirkan foto atau GIF">
              <IconImage size={18} />
            </button>
            {uploading && (
              <div className="upload-progress" role="status" aria-live="polite">
                <div className="upload-progress-bar" style={{ width: `${uploadProgress}%` }} />
                <span>{uploadProgress}%</span>
              </div>
            )}
            <span className="comment-shortcut-hint"><kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd> untuk kirim</span>
            <span className="composer-counter">{content.length}/1000</span>
            <button type="submit" className="btn-filled small" disabled={!content.trim() || busy || uploading}>
              <IconSend size={15} /> {busy ? 'Mengirim…' : 'Kirim'}
            </button>
          </div>
        </form>
      ) : (
        <div className="comment-login-hint card">
          <a href="/login">Masuk</a> untuk ikut berkomentar.
        </div>
      )}

      {formError && <div className="inline-alert error" role="alert">{formError}</div>}

      {loading ? (
        <div className="comment-skeletons" aria-live="polite">
          {[0, 1, 2].map((row) => (
            <div key={row} className="comment-skeleton">
              <div className="skeleton-avatar small" />
              <div className="skeleton-body">
                <div className="skeleton-line short" />
                <div className="skeleton-line long" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="empty-state small" role="alert">
          <p>{error}</p>
          <button type="button" className="btn-tonal" onClick={load}>Coba lagi</button>
        </div>
      ) : topLevel.length === 0 ? (
        <div className="empty-state small">
          <div className="empty-state-icon" aria-hidden="true"><IconComment size={24}/></div>
          <h3 className="empty-state-title">Belum ada komentar</h3>
          <p className="empty-state-text">Jadilah yang pertama membuka percakapan.</p>
        </div>
      ) : (
        <div className="comment-list">
          {topLevel.map((comment) => (
            <div key={comment.id}>
              <CommentItem
                comment={comment}
                currentUser={currentUser}
                replies={repliesOf(comment.id)}
                expanded={collapsed[comment.id] !== true}
                onToggleReplies={(id) => setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))}
                onReply={(target) => {
                  setReplyTo(target);
                  setReplyContent('');
                  setTimeout(() => textareaRef.current?.focus(), 30);
                }}
                onDelete={remove}
                onModerate={(id) => setModerating(id)}
                onReact={handleReact}
                highlight={highlightId === comment.id}
              />

              {replyTo?.id === comment.id && (
                <div className="reply-composer">
                  <textarea
                    className="comment-input-textarea"
                    placeholder={`Balas @${replyTo.author?.username || 'pengguna'}…`}
                    value={replyContent}
                    onChange={(event) => setReplyContent(event.target.value)}
                    aria-keyshortcuts="Control+Enter Meta+Enter"
                    onKeyDown={(event) => {
                      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                        event.preventDefault();
                        submitReply();
                      }
                    }}
                    maxLength={1000}
                    rows={2}
                    disabled={replyBusy}
                    aria-label="Isi balasan"
                  />
                  <div className="comment-composer-row">
                    <button type="button" className="icon-button" onClick={() => openPicker('reply')} disabled={uploading || replyBusy} title="Lampirkan foto atau GIF">
                      <IconImage size={16} />
                    </button>
                    <span className="comment-shortcut-hint"><kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd> untuk balas</span>
                    <span className="composer-counter">{replyContent.length}/1000</span>
                    <button type="button" className="btn-text" onClick={() => { setReplyTo(null); setReplyContent(''); }}>Batal</button>
                    <button type="button" className="btn-filled small" onClick={submitReply} disabled={!replyContent.trim() || replyBusy}>
                      {replyBusy ? 'Mengirim…' : 'Balas'}
                    </button>
                  </div>
                </div>
              )}

              {moderating === comment.id && (
                <div className="moderate-inline">
                  <input
                    type="text"
                    className="text-field"
                    placeholder="Alasan penghapusan…"
                    value={modReason}
                    onChange={(event) => setModReason(event.target.value)}
                    maxLength={200}
                    autoFocus
                  />
                  <button type="button" className="btn-filled small danger" onClick={() => moderate(comment.id)}>Hapus</button>
                  <button type="button" className="btn-text" onClick={() => { setModerating(null); setModReason(''); }}>Batal</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
