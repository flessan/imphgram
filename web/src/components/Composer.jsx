import React, { useEffect, useState, useRef, useMemo } from 'react';
import { Turnstile } from '@marsidev/react-turnstile';
import api from '../api';
import { useAuth } from '../auth.jsx';
import { parsePostContent } from '../utils/markdownParser.js';
import { ACCEPT_ATTRIBUTE, MAX_FILES_PER_POST, DEFAULT_MAX_BYTES, insertImageMarkdown, extractImageUrls, stripImages, isGifUrl } from '../utils/media.js';
import { formatBytes } from '../utils/format.js';
import useFormTimer from '../hooks/useFormTimer';
import { getFingerprint } from '../utils/fingerprint';
import Modal from './Modal.jsx';
import { useSnackbar } from './Snackbar.jsx';
import { IconClose, IconEdit, IconEye, IconFileText, IconFocus, IconLink, IconSave, IconVote, IconImage, IconBold, IconItalic, IconCode, IconSparkles, IconCreate, IconSend, IconLock, IconGlobe, IconCheck, IconAlert, IconTag, IconMinimize2 as IconMinimize, IconTrash } from './Icons.jsx';

function restoreAttachments(rawContent = '', savedAttachments = []) {
  const legacy = extractImageUrls(rawContent).map((item) => ({ ...item, assetId: null }));
  const merged = new Map();
  for (const item of [...legacy, ...(Array.isArray(savedAttachments) ? savedAttachments : [])]) {
    if (item?.url) merged.set(item.url, { ...item, assetId: item.assetId || null });
  }
  return { content: stripImages(rawContent), attachments: [...merged.values()].slice(0, MAX_FILES_PER_POST) };
}

function contentWithAllAttachments(content, attachments) {
  return (attachments || []).filter((item) => item?.url)
    .reduce((value, item) => insertImageMarkdown(value, item.url, item.alt || 'gambar'), String(content || ''));
}

function contentWithLegacyAttachments(content, attachments) {
  return (attachments || []).filter((item) => item?.url && !item.assetId)
    .reduce((value, item) => insertImageMarkdown(value, item.url, item.alt || 'gambar'), String(content || ''));
}

function ComposerAvatar({ user, size = 36 }) {
  const initial = (user?.displayName || user?.username || '?').charAt(0).toUpperCase();
  return user?.avatarUrl ? <img className="avatar-img" src={user.avatarUrl} alt="" style={{ width: size, height: size }}/> : <span className="avatar-placeholder" style={{ width: size, height: size, fontSize: size * .37 }}>{initial}</span>;
}
export function CreatePostBar() {
  const { user } = useAuth();
  if (!user) return null;
  return <div className="create-post-bar"><ComposerAvatar user={user} size={35}/><button type="button" className="create-post-bar-input" onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}>Kirim sesuatu ke komunitas…</button><button type="button" className="create-post-bar-action" aria-label="Mulai diskusi" title="Mulai diskusi (N)" onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}><IconCreate size={15}/></button></div>;
}

export function ComposerModal({ isOpen, onClose, initialContent = '', initialDraft = null }) {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const textareaRef = useRef(null);
  const mediaInputRef = useRef(null);
  const { getElapsedMs } = useFormTimer();
  const draftKey = useMemo(() => `anmbz_draft_${user?.id || 'guest'}`, [user?.id]);
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [tags, setTags] = useState([]);
  const [tagName, setTagName] = useState('');
  const [embedUrl, setEmbedUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [autoTagging, setAutoTagging] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollDuration, setPollDuration] = useState('1');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [discardConfirm, setDiscardConfirm] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const disabled = busy || uploadingMedia || saving;
  const images = attachments;
  const hasContent = Boolean(content.trim() || attachments.length);
  const detectedUrls = useMemo(() => [...new Set(content.match(/https?:\/\/[^\s]+/gi) || [])], [content]);

  useEffect(() => {
    if (!isOpen) return;
    setErr(''); setSaveStatus(''); setDiscardConfirm(false); setTurnstileToken('');
    if (initialDraft) {
      const restored = restoreAttachments(initialDraft.content || initialContent, initialDraft.attachments);
      setContent(restored.content); setAttachments(restored.attachments);
      setTags(initialDraft.tags || []); setEmbedUrl(initialDraft.embedUrl || '');
      setIsAnonymous(Boolean(initialDraft.isAnonymous)); setHasDraft(false);
    } else if (initialContent) {
      const restored = restoreAttachments(initialContent);
      setContent(restored.content); setAttachments(restored.attachments); setHasDraft(false);
    } else {
      try {
        const draft = JSON.parse(localStorage.getItem(draftKey));
        if (draft?.content || draft?.attachments?.length) {
          const restored = restoreAttachments(draft.content || '', draft.attachments);
          setContent(restored.content); setAttachments(restored.attachments);
          setTags(draft.tags || []); setEmbedUrl(draft.embedUrl || ''); setHasDraft(true);
        } else {
          setContent(''); setAttachments([]); setTags([]); setEmbedUrl(''); setHasDraft(false);
        }
      } catch {
        setContent(''); setAttachments([]); setTags([]); setEmbedUrl(''); setHasDraft(false);
      }
    }
  }, [isOpen, draftKey, initialContent, initialDraft]);
  useEffect(() => {
    if (!isOpen || disabled || !hasContent || initialDraft) return undefined;
    setSaveStatus('Menyimpan draft…');
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ content, attachments, tags, embedUrl, savedAt: Date.now() }));
        setSaveStatus('Draft tersimpan di perangkat');
      } catch {
        setSaveStatus('Draft tidak dapat disimpan di perangkat');
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [content, attachments, tags, embedUrl, isOpen, disabled, draftKey, initialDraft, hasContent]);
  useEffect(() => { if (detectedUrls.length && !embedUrl) setEmbedUrl(detectedUrls[0]); }, [detectedUrls, embedUrl]);

  function requestClose() { if (disabled) return; if (hasContent && !initialDraft) { setSaveStatus('Draft tersimpan di perangkat'); try { localStorage.setItem(draftKey, JSON.stringify({ content, attachments, tags, embedUrl, savedAt: Date.now() })); } catch {} } onClose(); }
  function discardDraft() { localStorage.removeItem(draftKey); setContent(''); setAttachments([]); setTags([]); setEmbedUrl(''); setHasDraft(false); setDiscardConfirm(false); setSaveStatus(''); textareaRef.current?.focus(); }
  async function saveToServer() {
    if (!hasContent || disabled) return;
    setSaving(true); setErr('');
    try { await api.post('/drafts', { content: contentWithAllAttachments(content, attachments), tags, embedUrl, mood: 'default' }); localStorage.removeItem(draftKey); setHasDraft(false); setSaveStatus('Draft tersimpan ke akun'); showSnackbar('Draft tersimpan. Lanjutkan kapan saja.', { label: 'Lihat draft', onClick: () => { onClose(); window.location.assign('/drafts'); } }); }
    catch (error) { setErr(error.response?.data?.error || 'Draft gagal disimpan. Tulisan Anda tetap ada di sini.'); }
    finally { setSaving(false); }
  }
  async function handleSubmit(event) {
    event.preventDefault();
    if (!hasContent || disabled) return;
    if (!turnstileToken) { setErr('Selesaikan verifikasi keamanan sebelum mengirim.'); return; }
    const cleanOptions = pollOptions.map((option) => option.trim()).filter(Boolean);
    if (showPollForm && cleanOptions.length < 2) { setErr('Polling membutuhkan setidaknya dua pilihan.'); return; }
    const mediaAssetIds = attachments.map((item) => item.assetId).filter(Boolean);
    const postContent = contentWithLegacyAttachments(content, attachments);
    setBusy(true); setErr('');
    try {
      const response = await api.post('/posts', {
        content: postContent,
        mediaAssetIds,
        embedUrl: embedUrl || undefined,
        tags,
        isAnonymous,
        turnstileToken,
        poll: showPollForm ? { options: cleanOptions, durationDays: Number(pollDuration) } : undefined,
        _ft: getElapsedMs(),
        _did: await getFingerprint(),
      });
      if (initialDraft?.id) await api.delete(`/drafts/${initialDraft.id}`).catch(() => {});
      window.dispatchEvent(new CustomEvent('new-post-created', { detail: response.data.post }));
      localStorage.removeItem(draftKey);
      setContent(''); setAttachments([]); setTags([]); setEmbedUrl(''); setTurnstileToken('');
      setShowPollForm(false); setPollOptions(['', '']); setFocusMode(false); setHasDraft(false); setIsAnonymous(false);
      showSnackbar(isAnonymous ? 'Cerita anonim berhasil dibagikan.' : 'Diskusi berhasil dibagikan.');
      onClose();
    } catch (error) {
      setErr(error.response?.data?.error || 'Gagal mengirim. Konten dan lampiran Anda tetap aman.');
    } finally {
      setBusy(false);
    }
  }
  function insertText(before, after = '') {
    const textarea = textareaRef.current; if (!textarea) return;
    const start = textarea.selectionStart; const end = textarea.selectionEnd; const selected = content.slice(start, end);
    setContent(content.slice(0, start) + before + selected + after + content.slice(end));
    setTimeout(() => { textarea.focus(); textarea.setSelectionRange(start + before.length, start + before.length + selected.length); }, 0);
  }
  async function uploadFiles(files) {
    const list = Array.from(files || []).filter(Boolean); if (!list.length || uploadingMedia) return;
    if (list.length + images.length > MAX_FILES_PER_POST) { setErr(`Maksimal ${MAX_FILES_PER_POST} gambar per postingan.`); return; }
    setUploadingMedia(true); setUploadProgress(0); setErr('');
    try {
      for (const file of list) {
        if (!file.type?.startsWith('image/')) throw new Error(`${file.name}: hanya berkas gambar yang didukung.`);
        if (file.size > DEFAULT_MAX_BYTES.media) throw new Error(`${file.name}: maksimal ${formatBytes(DEFAULT_MAX_BYTES.media)}.`);
        const alt = (file.name || 'gambar').replace(/[\\[\\]\\\\]/g, '').slice(0, 80);
        const form = new FormData(); form.append('file', file); form.append('kind', 'media'); form.append('alt', alt);
        const response = await api.post('/media/upload', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 90000, onUploadProgress: (event) => { if (event.total) setUploadProgress(Math.round(event.loaded / event.total * 100)); } });
        const url = response.data?.media?.url;
        if (!url) throw new Error('Penyimpanan tidak mengembalikan lampiran gambar.');
        const alt = (file.name || 'gambar').replace(/[\[\]\\]/g, '').slice(0, 80);
        setAttachments((current) => current.some((item) => item.url === url) ? current : [...current, {
          assetId: response.data?.asset?.id || null,
          url,
          alt,
          name: file.name || 'gambar',
          size: file.size,
          kind: isGifUrl(url) ? 'GIF' : 'IMAGE',
        }]);
      }
      setPreviewMode(false); showSnackbar(`${list.length} gambar terunggah ke Telegraph Cloud.`);
    } catch (error) { setErr(error.response?.data?.error || error.message || 'Gagal mengunggah media.'); }
    finally { setUploadingMedia(false); setUploadProgress(0); }
  }
  function removeMedia(url) { setAttachments((current) => current.filter((item) => item.url !== url)); }
  async function suggestTags() {
    if (!content.trim() || autoTagging) return; setAutoTagging(true); setErr('');
    try { const response = await api.get('/tags/popular'); const words = new Set(content.toLowerCase().match(/[a-z]{4,}/g) || []); const suggestions = (response.data.tags || []).filter((tag) => !tags.some((existing) => existing.name.toLowerCase() === tag.name.toLowerCase()) && (words.has(String(tag.slug || tag.name).toLowerCase()) || words.has(tag.name.toLowerCase()))).slice(0, 3).map((tag) => ({ name: tag.name, category: tag.category || 'general' })); if (!suggestions.length) setErr('Belum ada tag populer yang cocok. Anda bisa menambah tag sendiri.'); else setTags((current) => [...current, ...suggestions]); }
    catch { setErr('Saran tag belum bisa dimuat.'); } finally { setAutoTagging(false); }
  }
  function addTag(event) { event.preventDefault(); const name = tagName.trim().replace(/^#/, ''); if (!name) return; if (tags.some((tag) => tag.name.toLowerCase() === name.toLowerCase())) { setErr('Tag sudah ditambahkan.'); return; } if (tags.length >= 5) { setErr('Maksimal lima tag per postingan.'); return; } setTags([...tags, { name, category: 'general' }]); setTagName(''); setErr(''); }

  return <Modal open={isOpen} onClose={requestClose} busy={disabled} title={focusMode ? 'Ruang fokus' : 'Mulai diskusi'} description={focusMode ? 'Hanya Anda dan kata-kata berikutnya.' : 'Tulis pesan, lampirkan gambar, lalu bagikan.'} className={`composer-modal ${focusMode ? 'is-focused' : ''}`} footer={<><span className="modal-footer-note">{uploadingMedia ? `Mengunggah ${uploadProgress}%` : saveStatus || 'Draft otomatis tersimpan di perangkat.'}</span><button type="button" className="btn-tonal" onClick={saveToServer} disabled={!hasContent || disabled}>{saving ? <span className="spinner"/> : <IconSave size={14}/>}Simpan draft</button><button type="submit" form="composer-form" className="btn-filled" disabled={!hasContent || disabled || !turnstileToken}>{busy ? <span className="spinner"/> : <IconSend size={14}/>} {busy ? 'Mengirim…' : 'Bagikan'}</button></>}>
    <form id="composer-form" className="modal-body" onSubmit={handleSubmit}>
      <div className="composer-author"><ComposerAvatar user={user}/><div><strong>{isAnonymous ? 'Penulis anonim' : user?.displayName || user?.username}</strong><small>{isAnonymous ? 'Identitas akun tidak ditampilkan' : `@${user?.username}`}</small></div><button type="button" className={`btn-text small ${isAnonymous ? 'is-active' : ''}`} style={{ marginLeft: 'auto' }} onClick={() => setIsAnonymous((value) => !value)} aria-pressed={isAnonymous}>{isAnonymous ? <IconLock size={13}/> : <IconGlobe size={13}/>} {isAnonymous ? 'Anonim' : 'Publik'}</button></div>
      {hasDraft && <div className="draft-restored-banner"><IconFileText size={14}/>Draft terakhir dipulihkan<button type="button" className="draft-discard-btn" onClick={() => setDiscardConfirm(true)}>Buang draft</button></div>}
      {!focusMode && <div className="composer-toolbar" role="toolbar" aria-label="Format tulisan"><button type="button" className={`composer-toolbar-btn ${!previewMode ? 'active-tab' : ''}`} onClick={() => setPreviewMode(false)} aria-pressed={!previewMode}><IconEdit size={14}/>Tulis</button><button type="button" className={`composer-toolbar-btn ${previewMode ? 'active-tab' : ''}`} onClick={() => setPreviewMode(true)} disabled={!content.trim()} aria-pressed={previewMode}><IconEye size={14}/>Pratinjau</button><span className="composer-toolbar-divider"/><button type="button" className="composer-toolbar-btn" onClick={() => insertText('**', '**')} disabled={previewMode} aria-label="Tebal" title="Tebal"><IconBold size={13}/></button><button type="button" className="composer-toolbar-btn" onClick={() => insertText('*', '*')} disabled={previewMode} aria-label="Miring" title="Miring"><IconItalic size={13}/></button><button type="button" className="composer-toolbar-btn" onClick={() => insertText('`', '`')} disabled={previewMode} aria-label="Kode inline" title="Kode inline"><IconCode size={13}/></button><button type="button" className="composer-toolbar-btn" onClick={() => insertText('[', '](url)')} disabled={previewMode} aria-label="Sisipkan tautan" title="Sisipkan tautan"><IconLink size={14}/></button><span className="composer-toolbar-divider"/><button type="button" className="composer-toolbar-btn" onClick={() => mediaInputRef.current?.click()} disabled={previewMode || disabled}><IconImage size={14}/>Foto / GIF</button><button type="button" className={`composer-toolbar-btn ${showPollForm ? 'active-tab' : ''}`} onClick={() => setShowPollForm((value) => !value)} disabled={previewMode} aria-expanded={showPollForm}><IconVote size={14}/>Polling</button><button type="button" className="composer-toolbar-btn" onClick={() => { setFocusMode(true); setPreviewMode(false); setTimeout(() => textareaRef.current?.focus(), 30); }} aria-label={focusMode ? 'Keluar mode fokus' : 'Mode fokus'} title="Mode fokus"><IconFocus size={14}/></button></div>}
      {focusMode && <button type="button" className="btn-text small" onClick={() => setFocusMode(false)}><IconMinimize size={14}/>Keluar mode fokus</button>}
      <input ref={mediaInputRef} type="file" accept={ACCEPT_ATTRIBUTE} multiple onChange={(event) => { const files = [...event.target.files]; event.target.value = ''; uploadFiles(files); }} hidden aria-label="Pilih gambar"/>
      {images.length > 0 && <div className="composer-media-strip" aria-label="Media yang dilampirkan">{images.map((image) => <div key={image.url} className="composer-media-item"><img src={image.url} alt={image.alt || 'Lampiran'}/><button type="button" className="composer-media-remove" onClick={() => removeMedia(image.url)} disabled={disabled} aria-label={`Hapus lampiran ${image.alt || 'gambar'}`} title="Hapus lampiran"><IconClose size={12}/></button>{(image.kind === 'GIF' || isGifUrl(image.url)) && <span className="composer-media-gif">GIF</span>}</div>)}</div>}
      {uploadingMedia && <div className="upload-progress" role="progressbar" aria-label="Progres unggah" aria-valuenow={uploadProgress} aria-valuemin={0} aria-valuemax={100}><div className="upload-progress-bar" style={{ width: `${uploadProgress}%` }}/><span>{uploadProgress}%</span></div>}
      {previewMode ? <div className="composer-preview post-content" dangerouslySetInnerHTML={{ __html: parsePostContent(content) }}/> : <div className={`composer-dropzone ${dragActive ? 'is-dragging' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragActive(true); }} onDragLeave={() => setDragActive(false)} onDrop={(event) => { event.preventDefault(); setDragActive(false); uploadFiles(event.dataTransfer.files); }}><textarea ref={textareaRef} data-autofocus className="modal-textarea" aria-label="Isi postingan" placeholder="Tulis pesan ke komunitas… kamu juga bisa tempel gambar di sini." value={content} onChange={(event) => setContent(event.target.value)} maxLength={2000} disabled={busy || uploadingMedia} onPaste={(event) => { const files = [...(event.clipboardData?.items || [])].filter((item) => item.type.startsWith('image/')).map((item) => item.getAsFile()).filter(Boolean); if (files.length) { event.preventDefault(); uploadFiles(files); } }}/>{dragActive && <div className="composer-dropzone-hint">Lepaskan gambar untuk melampirkan</div>}</div>}
      <div className="composer-meta"><span><IconImage size={11}/> Maks. 4 gambar · 5 MiB per berkas</span><span className={`composer-counter ${content.length >= 1900 ? 'is-near-limit' : ''}`} aria-live="polite">{content.length}/2000</span></div>
      {showPollForm && <section className="composer-section"><div className="composer-section-head"><span><IconVote size={14}/> Polling</span><button type="button" className="btn-text small" onClick={() => { setShowPollForm(false); setPollOptions(['', '']); }}>Hapus polling</button></div>{pollOptions.map((option, index) => <div className="composer-section-row" key={index}><input aria-label={`Pilihan ${index + 1}`} placeholder={`Pilihan ${index + 1}`} value={option} onChange={(event) => setPollOptions(pollOptions.map((value, i) => i === index ? event.target.value : value))} maxLength={80} disabled={busy}/>{pollOptions.length > 2 && <button type="button" className="icon-button" aria-label={`Hapus pilihan ${index + 1}`} onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== index))}><IconClose size={13}/></button>}</div>)}{pollOptions.length < 4 && <button type="button" className="btn-text small" onClick={() => setPollOptions([...pollOptions, ''])}><IconCreate size={12}/>Tambah pilihan</button>}<div className="field" style={{ marginTop: 12, marginBottom: 0 }}><label htmlFor="poll-duration">Durasi polling</label><select id="poll-duration" value={pollDuration} onChange={(event) => setPollDuration(event.target.value)} disabled={busy}><option value="1">1 hari</option><option value="3">3 hari</option><option value="7">7 hari</option></select></div></section>}
      {!focusMode && <><section className="composer-section"><div className="composer-section-head"><span><IconTag size={13}/> Tag ({tags.length}/5)</span><button type="button" className="btn-text small" onClick={suggestTags} disabled={disabled || autoTagging || !content.trim()}><IconSparkles size={12}/>{autoTagging ? 'Mencari…' : 'Sarankan tag'}</button></div>{tags.length > 0 && <div className="composer-tags">{tags.map((tag) => <span className="composer-tag" key={tag.name}>#{tag.name}<button type="button" onClick={() => setTags(tags.filter((item) => item.name !== tag.name))} disabled={disabled} aria-label={`Hapus tag ${tag.name}`}><IconClose size={11}/></button></span>)}</div>}<div className="composer-section-row"><input aria-label="Nama tag" placeholder="Tambahkan topik…" value={tagName} onChange={(event) => setTagName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') addTag(event); }} disabled={busy || tags.length >= 5}/><button type="button" className="btn-tonal small" onClick={addTag} disabled={busy || !tagName.trim() || tags.length >= 5}>Tambah</button></div></section>{detectedUrls.length > 0 && <div aria-label="Tautan terdeteksi">{detectedUrls.map((url, index) => <div className="composer-detected-url" key={url}><IconLink size={12}/><span>{url}</span></div>)}</div>}<div className="composer-verification"><Turnstile siteKey="0x4AAAAAADptq3u1zNIT7v01" onSuccess={setTurnstileToken} onExpire={() => setTurnstileToken('')} onError={() => setErr('Verifikasi keamanan belum bisa dimuat. Periksa koneksi atau blokir pelacak, lalu coba lagi.')}/><small>Verifikasi singkat untuk menjaga komunitas tetap aman.</small></div></>}
      {err && <div className="inline-alert error" role="alert" style={{ marginBottom: 0 }}><IconAlert size={16}/>{err}</div>}
    </form>
    <Modal open={discardConfirm} onClose={() => setDiscardConfirm(false)} title="Buang draft ini?" description="Tulisan yang belum dibagikan akan dihapus dari perangkat ini." className="confirmation-modal" footer={<><button className="btn-text" onClick={() => setDiscardConfirm(false)}>Batal</button><button className="btn-danger" onClick={discardDraft}><IconTrash size={14}/>Buang draft</button></>}><div className="modal-body"><p className="field-hint">Postingan yang sudah dibagikan tidak terpengaruh.</p></div></Modal>
  </Modal>;
}
