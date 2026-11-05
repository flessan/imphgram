import React, { useEffect, useState, useRef, useMemo } from 'react';
import { Turnstile } from '@marsidev/react-turnstile';
import api from '../api';
import { useAuth } from '../auth.jsx';
import { parsePostContent } from '../utils/markdownParser.js';
import {
  ACCEPT_ATTRIBUTE, MAX_FILES_PER_POST, DEFAULT_MAX_BYTES,
  insertImageMarkdown, extractImageUrls, isGifUrl,
} from '../utils/media.js';
import { formatBytes } from '../utils/format.js';
import useFormTimer from '../hooks/useFormTimer';
import { getFingerprint } from '../utils/fingerprint';

function ComposerAvatar({ user, size = 40 }) {
  const initial = (user?.displayName || user?.username || '?').charAt(0).toUpperCase();
  if (user?.avatarUrl) {
    return <img className="avatar-img" src={user.avatarUrl} alt="" style={{ width: size, height: size }} />;
  }
  return <div className="avatar-placeholder" style={{ width: size, height: size, fontSize: size * 0.37 }}>{initial}</div>;
}

/* ---- CreatePostBar ---- */
export function CreatePostBar() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="create-post-bar" onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}>
      <ComposerAvatar user={user} size={40} />
      <div className="create-post-bar-input">Apa yang ingin kamu tulis?</div>
    </div>
  );
}

/* ---- ComposerModal ---- */
export function ComposerModal({ isOpen, onClose, initialContent = '' }) {
  const { user } = useAuth();
  const textareaRef = useRef(null);
  const { getElapsedMs } = useFormTimer();
  const DRAFT_KEY = useMemo(() => `anmbz_draft_${user?.id || 'guest'}`, [user?.id]);

  const [content, setContent] = useState('');
  const [tags, setTags] = useState([]);
  const [tagName, setTagName] = useState('');
  const [embedUrl, setEmbedUrl] = useState('');
  const [detectedUrls, setDetectedUrls] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [autoTagging, setAutoTagging] = useState(false);
  const mediaInputRef = useRef(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [focusMode, setFocusMode] = useState(false); // ⭐ Focus mode: fullscreen distraction-free

  // Poll
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollDuration, setPollDuration] = useState('1');

  // Init on open
  useEffect(() => {
    if (isOpen) {
      if (initialContent) {
        setContent(initialContent);
      } else {
        const saved = localStorage.getItem(DRAFT_KEY);
        if (saved) {
          try {
            const draft = JSON.parse(saved);
            if (draft.content) { setContent(draft.content); setHasDraft(true); }
          } catch { /* ignore */ }
        }
      }
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }, [isOpen, DRAFT_KEY, initialContent]);

  // Auto-save draft
  useEffect(() => {
    if (!isOpen || busy) return;
    const timer = setTimeout(() => {
      if (content.trim()) {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ content, savedAt: Date.now() }));
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [content, isOpen, DRAFT_KEY, busy]);

  // Auto-detect URLs
  useEffect(() => {
    const urlRegex = /(https?:\/\/[^\s]+)/gi;
    const matches = content.match(urlRegex) || [];
    setDetectedUrls([...new Set(matches)]);
    if (matches.length > 0 && !embedUrl) setEmbedUrl(matches[0]);
  }, [content, embedUrl]);

  function discardDraft() {
    localStorage.removeItem(DRAFT_KEY);
    setContent('');
    setHasDraft(false);
  }

  if (!isOpen) return null;

  // Save to server-side drafts
  async function saveToServer() {
    if (!content.trim()) return;
    try {
      await api.post('/drafts', { content, tags, embedUrl, mood: 'default' });
      setHasDraft(false);
      localStorage.removeItem(DRAFT_KEY);
    } catch { /* silent */ }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!content.trim() || busy || uploadingMedia) return;
    if (!turnstileToken) { setErr('Selesaikan verifikasi keamanan.'); return; }

    setBusy(true);
    setErr('');

    try {
      let pollData = undefined;
      const cleanOptions = pollOptions.filter(o => o.trim());
      if (showPollForm && cleanOptions.length >= 2) {
        pollData = { options: cleanOptions, durationDays: parseInt(pollDuration) };
      }

      const elapsed = getElapsedMs();
      const deviceId = await getFingerprint();

      const res = await api.post('/posts', {
        content: content.trim(),
        embedUrl: embedUrl || undefined,
        tags,
        turnstileToken,
        poll: pollData,
        _ft: elapsed,
        _did: deviceId
      });

      window.dispatchEvent(new CustomEvent('new-post-created', { detail: res.data.post }));

      // Reset
      setContent(''); setTags([]); setTagName(''); setEmbedUrl('');
      setDetectedUrls([]); setTurnstileToken('');
      setShowPollForm(false); setPollOptions(['', '']); setPollDuration('1');
      setPreviewMode(false); setHasDraft(false); setFocusMode(false);
      localStorage.removeItem(DRAFT_KEY);
      onClose();
    } catch (error) {
      setErr(error.response?.data?.error || 'Gagal membuat postingan');
    } finally {
      setBusy(false);
    }
  }

  function insertText(before, after = '') {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = content.substring(start, end);
    const newText = content.substring(0, start) + before + selected + after + content.substring(end);
    setContent(newText);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 0);
  }

  async function uploadFiles(files) {
    const list = Array.from(files || []).filter(Boolean);
    if (!list.length || uploadingMedia) return;

    if (list.length > MAX_FILES_PER_POST) {
      setErr(`Maksimal ${MAX_FILES_PER_POST} gambar dalam satu postingan.`);
      return;
    }

    setUploadingMedia(true);
    setUploadProgress(0);
    setErr('');
    try {
      for (const file of list) {
        if (!file.type?.startsWith('image/')) {
          throw new Error(`${file.name}: hanya berkas gambar yang didukung.`);
        }
        if (file.size > DEFAULT_MAX_BYTES.media) {
          throw new Error(`${file.name}: ukuran maksimal ${formatBytes(DEFAULT_MAX_BYTES.media)}.`);
        }

        const formData = new FormData();
        formData.append('file', file);
        formData.append('kind', 'media');
        const response = await api.post('/media/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 90000,
          onUploadProgress: (event) => {
            if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100));
          },
        });
        const mediaUrl = response.data?.media?.url;
        if (!mediaUrl) throw new Error('Telegraph Cloud tidak mengembalikan URL media.');

        const alt = (file.name || (isGifUrl(mediaUrl) ? 'gif' : 'gambar')).replace(/[\[\]\\]/g, '').slice(0, 80);
        const markdown = insertImageMarkdown('', mediaUrl, alt);
        setContent((current) => (current.trim() ? `${current.trimEnd()}\n\n${markdown}` : markdown));
      }
      setPreviewMode(false);
    } catch (error) {
      setErr(error.response?.data?.error || error.message || 'Gagal mengunggah media.');
    } finally {
      setUploadingMedia(false);
      setUploadProgress(0);
    }
  }

  async function handleMediaFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    await uploadFiles(files);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragActive(false);
    const files = Array.from(event.dataTransfer?.files || []);
    if (files.length) uploadFiles(files);
  }

  function removeMedia(url) {
    setContent((current) => current.replace(new RegExp(`!\\[[^\\]]*\\]\\(${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`, 'g'), '').replace(/\n{3,}/g, '\n\n').trim());
  }

  /**
   * Suggest tags from the draft text via /tags/popular + a naive keyword match,
   * so members do not have to type tags by hand every time.
   */
  async function suggestTags() {
    if (!content.trim() || autoTagging) return;
    setAutoTagging(true);
    try {
      const response = await api.get('/tags/popular');
      const popular = response.data.tags || [];
      const words = new Set(content.toLowerCase().match(/[a-z]{4,}/g) || []);
      const suggestions = popular
        .filter((tag) => !tags.some((existing) => existing.name.toLowerCase() === tag.name.toLowerCase()))
        .filter((tag) => words.has(String(tag.slug || tag.name).toLowerCase()) || words.has(String(tag.name).toLowerCase()))
        .slice(0, 3)
        .map((tag) => ({ name: tag.name, category: tag.category || 'general' }));
      if (suggestions.length === 0) {
        setErr('Belum ada tag yang cocok dengan teks Anda.');
      } else {
        setTags((current) => [...current, ...suggestions]);
        setErr('');
      }
    } catch {
      setErr('Gagal memuat saran tag.');
    } finally {
      setAutoTagging(false);
    }
  }

  function handleAddTag(e) {
    e.preventDefault();
    if (!tagName.trim()) return;
    const newTag = { name: tagName.trim(), category: 'general' };
    if (tags.some(t => t.name.toLowerCase() === newTag.name.toLowerCase())) {
      setErr('Tag sudah ada'); return;
    }
    setTags([...tags, newTag]);
    setTagName('');
    setErr('');
  }

  function handlePollChange(idx, val) {
    const updated = [...pollOptions];
    updated[idx] = val;
    setPollOptions(updated);
  }

  return (
    <div className="fullscreen-modal" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 600 }}>
        <div className="modal-header">
          <button className="modal-close-btn" onClick={onClose} disabled={busy}>Batal</button>
          <span className="modal-header-title">Tulis Postingan</span>
          {uploadingMedia && <span className="composer-upload-status">Mengunggah ke Telegraph Cloud…</span>}
          <button className="modal-submit-btn" onClick={handleSubmit} disabled={!content.trim() || busy || uploadingMedia || !turnstileToken}>
            {busy ? '...' : 'Kirim'}
          </button>
        </div>

        <div className="modal-body">
          {/* User info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ComposerAvatar user={user} size={40} />
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{user?.displayName || user?.username}</div>
              <div style={{ fontSize: 13, color: 'var(--md-on-surface-variant)' }}>@{user?.username}</div>
            </div>
          </div>

          {/* Draft banner */}
          {hasDraft && (
            <div className="draft-restored-banner">
              📝 Draft tersimpan
              <button type="button" className="draft-discard-btn" onClick={discardDraft}>Buang</button>
            </div>
          )}

          {/* Rich text toolbar */}
          {!focusMode && (
          <div className="composer-toolbar">
            <button type="button" className={`composer-toolbar-btn ${!previewMode ? 'active-tab' : ''}`}
              onClick={() => setPreviewMode(false)}>✏️ Tulis</button>
            <button type="button" className={`composer-toolbar-btn ${previewMode ? 'active-tab' : ''}`}
              onClick={() => setPreviewMode(true)} disabled={!content.trim()}>👁 Pratinjau</button>
            <div className="composer-toolbar-divider" />
            <button type="button" className="composer-toolbar-btn" onClick={() => insertText('**', '**')}
              style={{ fontWeight: 'bold' }} disabled={previewMode}>B</button>
            <button type="button" className="composer-toolbar-btn" onClick={() => insertText('*', '*')}
              style={{ fontStyle: 'italic' }} disabled={previewMode}>I</button>
            <button type="button" className="composer-toolbar-btn" onClick={() => insertText('`', '`')}
              style={{ fontFamily: 'monospace' }} disabled={previewMode}>&lt;/&gt;</button>
            <button type="button" className="composer-toolbar-btn" onClick={() => insertText('[', '](url)')}
              disabled={previewMode}>🔗</button>
            <div className="composer-toolbar-divider" />
            <input
              ref={mediaInputRef}
              type="file"
              accept={ACCEPT_ATTRIBUTE}
              multiple
              onChange={handleMediaFiles}
              style={{ display: 'none' }}
              aria-label="Pilih gambar"
            />
            <button
              type="button"
              className={`composer-toolbar-btn ${uploadingMedia ? 'uploading' : ''}`}
              onClick={() => mediaInputRef.current?.click()}
              style={{ color: 'var(--md-primary)' }}
              disabled={previewMode || busy || uploadingMedia}
            >
              {uploadingMedia ? `Mengunggah ${uploadProgress}%` : 'Foto / GIF'}
            </button>
            <div className="composer-toolbar-divider" />
            <button type="button" className="composer-toolbar-btn"
              onClick={() => setShowPollForm(!showPollForm)}
              style={showPollForm ? { background: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)' } : {}}
              disabled={previewMode}>📊 Poll</button>
            <div className="composer-toolbar-divider" />
            <button type="button" className="composer-toolbar-btn"
              onClick={() => setFocusMode(!focusMode)}
              title="Mode Fokus — layar penuh tanpa distraksi">🧘 {focusMode ? 'Keluar Fokus' : 'Fokus'}</button>
            <button type="button" className="composer-toolbar-btn"
              onClick={saveToServer} disabled={!content.trim()}
              title="Simpan ke draft server">💾 Simpan Draft</button>
          </div>
          )}

          {/* Media preview strip */}
          {extractImageUrls(content).length > 0 && (
            <div className="composer-media-strip" aria-label="Media yang dilampirkan">
              {extractImageUrls(content).map((image) => (
                <div key={image.url} className={`composer-media-item ${isGifUrl(image.url) ? 'is-gif' : ''}`}>
                  <img src={image.url} alt={image.alt || 'Lampiran'} loading="lazy" />
                  <button
                    type="button"
                    className="composer-media-remove"
                    onClick={() => removeMedia(image.url)}
                    aria-label={`Hapus lampiran ${image.alt || image.url}`}
                    title="Hapus lampiran"
                  >
                    ×
                  </button>
                  {isGifUrl(image.url) && <span className="composer-media-gif">GIF</span>}
                </div>
              ))}
            </div>
          )}

          {uploadingMedia && (
            <div className="upload-progress" role="status" aria-live="polite">
              <div className="upload-progress-bar" style={{ width: `${uploadProgress}%` }} />
              <span>{uploadProgress}%</span>
            </div>
          )}

          {/* Content */}
          {previewMode ? (
            <div className="composer-preview post-content"
              dangerouslySetInnerHTML={{ __html: parsePostContent(content) }} />
          ) : (
            <div
              className={`composer-dropzone ${dragActive ? 'is-dragging' : ''}`}
              onDragOver={(event) => { event.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
            >
              <textarea ref={textareaRef} className="modal-textarea"
                placeholder="Tulis sesuatu yang bermakna... (seret gambar ke sini untuk mengunggah)"
                value={content} onChange={e => setContent(e.target.value)}
                maxLength={2000} disabled={busy}
                onPaste={(event) => {
                  const items = Array.from(event.clipboardData?.items || []);
                  const images = items.filter((item) => item.type.startsWith('image/')).map((item) => item.getAsFile()).filter(Boolean);
                  if (images.length) { event.preventDefault(); uploadFiles(images); }
                }}
                style={{ minHeight: 150 }} />
              {dragActive && <div className="composer-dropzone-hint">Lepaskan gambar untuk mengunggah</div>}
            </div>
          )}

          {/* Character counter */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              {showPollForm && <span style={{ fontSize: 12, color: 'var(--md-primary)', fontWeight: 600 }}>Poll aktif</span>}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <svg width="20" height="20" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="10" cy="10" r="8" fill="none" stroke="var(--md-outline-variant)" strokeWidth="2" />
                <circle cx="10" cy="10" r="8" fill="none"
                  stroke={content.length >= 2000 ? 'var(--md-error)' : content.length >= 1900 ? '#fbbf24' : 'var(--md-primary)'}
                  strokeWidth="2"
                  strokeDasharray={2 * Math.PI * 8}
                  strokeDashoffset={2 * Math.PI * 8 - (Math.min(content.length, 2000) / 2000) * (2 * Math.PI * 8)}
                  style={{ transition: 'stroke-dashoffset 0.1s ease' }} />
              </svg>
              <span style={{
                fontSize: 12,
                color: content.length >= 2000 ? 'var(--md-error)' : content.length >= 1900 ? '#fbbf24' : 'var(--md-on-surface-variant)',
                fontWeight: content.length >= 1900 ? 600 : 400
              }}>{content.length}/2000</span>
            </div>
          </div>

          {/* Poll form */}
          {showPollForm && (
            <div style={{ padding: 12, borderRadius: 8, border: '1px solid var(--md-outline-variant)', background: 'var(--md-surface-container)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>Polling</span>
                <button type="button" onClick={() => { setShowPollForm(false); setPollOptions(['', '']); }}
                  style={{ background: 'none', border: 'none', color: 'var(--md-error)', cursor: 'pointer', fontSize: 12 }}>Hapus</button>
              </div>
              {pollOptions.map((opt, idx) => (
                <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <input type="text" placeholder={`Pilihan ${idx + 1}`} value={opt}
                    onChange={e => handlePollChange(idx, e.target.value)} maxLength={80} disabled={busy}
                    style={{ flex: 1, padding: '8px', fontSize: 13 }} />
                  {pollOptions.length > 2 && (
                    <button type="button" onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                      style={{ background: 'none', border: 'none', color: 'var(--md-on-surface-variant)', fontSize: 18 }}>×</button>
                  )}
                </div>
              ))}
              {pollOptions.length < 4 && (
                <button type="button" onClick={() => setPollOptions([...pollOptions, ''])}
                  style={{ background: 'none', border: 'none', color: 'var(--md-primary)', fontSize: 12, fontWeight: 600 }}>+ Tambah</button>
              )}
              <div style={{ marginTop: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>Durasi: </span>
                <select value={pollDuration} onChange={e => setPollDuration(e.target.value)}
                  style={{ padding: '4px 8px', fontSize: 12 }} disabled={busy}>
                  <option value="1">1 Hari</option>
                  <option value="3">3 Hari</option>
                  <option value="7">7 Hari</option>
                </select>
              </div>
            </div>
          )}

          {/* Detected URLs */}
          {detectedUrls.length > 0 && (
            <div>
              {detectedUrls.map((url, i) => (
                <div key={i} style={{ padding: 8, background: 'var(--md-surface-container)', borderRadius: 8, marginBottom: 4 }}>
                  <div style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>Link {i + 1}:</div>
                  <div style={{ fontSize: 13, wordBreak: 'break-all', color: 'var(--md-primary)' }}>{url}</div>
                </div>
              ))}
            </div>
          )}

          {/* Tags */}
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Tag ({tags.length})</div>
            {tags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {tags.map(tag => (
                  <span key={tag.name} style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    padding: '4px 10px', background: 'var(--md-primary)', color: 'white',
                    borderRadius: 'var(--md-shape-corner-full)', fontSize: 12
                  }}>
                    {tag.name}
                    <button type="button" onClick={() => setTags(tags.filter(t => t.name !== tag.name))}
                      style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', padding: 0, fontSize: 14 }}>×</button>
                  </span>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="text" placeholder="Nama tag" value={tagName}
                onChange={e => setTagName(e.target.value)} disabled={busy}
                style={{ flex: 1, padding: '8px' }} />
              <button type="button" onClick={handleAddTag} disabled={busy || !tagName.trim()}
                className="btn-filled" style={{ padding: '8px 16px' }}>Tambah</button>
              <button type="button" onClick={suggestTags} disabled={busy || autoTagging || !content.trim()}
                className="btn-tonal" style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}
                title="Sarankan tag dari teks Anda">{autoTagging ? '…' : 'Saran'}</button>
            </div>
          </div>

          {/* Turnstile */}
          <div>
            <Turnstile
              siteKey="0x4AAAAAADptq3u1zNIT7v01"
              onSuccess={token => setTurnstileToken(token)}
              onExpire={() => setTurnstileToken('')}
              onError={() => setErr('Gagal memuat verifikasi keamanan.')}
            />
          </div>

          {err && (
            <div style={{ padding: 8, background: 'var(--md-error-container)', color: 'var(--md-on-error-container)', borderRadius: 6, fontSize: 14 }}>
              {err}
            </div>
          )}
        </div>
      </div>


      {/* ⭐ Focus Mode — distraction-free fullscreen writing */}
      {focusMode && (
        <div className="composer-focus-overlay" onClick={e => { if (e.target === e.currentTarget) setFocusMode(false); }}>
          <div className="composer-focus-wrapper" onClick={e => e.stopPropagation()}>
            <textarea
              ref={textareaRef}
              className="composer-focus-textarea"
              placeholder="Tulis tanpa distraksi..."
              value={content}
              onChange={e => setContent(e.target.value)}
              maxLength={2000}
              autoFocus
            />
            <div className="composer-focus-footer">
              <button className="btn-text" onClick={() => setFocusMode(false)}>
                ✕ Keluar Fokus
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ color: content.length >= 1900 ? '#fbbf24' : 'inherit' }}>
                  {content.length}/2000 kata
                </span>
                <button className="btn-tonal" onClick={saveToServer} disabled={!content.trim()}>
                  💾 Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
