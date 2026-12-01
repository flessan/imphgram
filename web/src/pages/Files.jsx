import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { formatBytes, relativeTime } from '../utils/format.js';
import { DEFAULT_MAX_BYTES } from '../utils/media.js';
import { IconArrowRight, IconCamera, IconDownload, IconFileText, IconRefreshCw, IconUpload } from '../components/Icons.jsx';

function extensionOf(file) {
  const name = String(file?.name || '');
  const candidate = name.includes('.') ? name.split('.').pop() : 'FILE';
  return /^[a-z0-9]{1,10}$/i.test(candidate) ? candidate.toUpperCase() : 'FILE';
}

export default function Files() {
  const inputRef = useRef(null);
  const [assets, setAssets] = useState([]);
  const [usage, setUsage] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadFiles = useCallback(async (nextCursor = null) => {
    setLoading(true);
    setError('');
    try {
      const [gallery, usageResponse] = await Promise.all([
        api.get('/media/gallery?limit=48' + (nextCursor ? `&cursor=${encodeURIComponent(nextCursor)}` : '')),
        api.get('/media/usage'),
      ]);
      const incoming = (gallery.data.media || gallery.data.assets || []).filter((asset) => !['AVATAR', 'BANNER'].includes(asset.kind));
      setAssets((current) => nextCursor ? [...current, ...incoming] : incoming);
      setCursor(gallery.data.nextCursor || null);
      setHasMore(Boolean(gallery.data.hasMore));
      setUsage(usageResponse.data);
    } catch (cause) {
      setError(cause.response?.data?.message || cause.response?.data?.error || 'Berkas gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadFiles(); }, [loadFiles]);

  async function uploadFiles(fileList) {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length || uploading) return;
    setUploading(true);
    setProgress(0);
    setNotice('');
    setError('');
    let complete = 0;
    let failed = 0;

    for (const file of files) {
      if (file.size > DEFAULT_MAX_BYTES.file) {
        failed += 1;
        setError(`${file.name}: ukuran maksimal ${formatBytes(DEFAULT_MAX_BYTES.file)} per berkas.`);
        continue;
      }
      try {
        const form = new FormData();
        form.append('file', file);
        form.append('kind', 'file');
        form.append('alt', file.name || 'Berkas');
        await api.post('/media/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 120000,
          onUploadProgress: (event) => {
            if (event.total) setProgress(Math.round((complete + event.loaded / event.total) / files.length * 100));
          },
        });
        complete += 1;
        setProgress(Math.round(complete / files.length * 100));
      } catch (cause) {
        failed += 1;
        setError(cause.response?.data?.message || cause.response?.data?.error || `${file.name}: unggahan gagal.`);
      }
    }

    setUploading(false);
    setProgress(0);
    if (complete) setNotice(`${complete} berkas berhasil diunggah.${failed ? ` ${failed} gagal.` : ''}`);
    await loadFiles();
  }

  const openPicker = () => inputRef.current?.click();
  const recentFiles = assets;

  return (
    <div className="imphgram-files-page">
      <header className="imphgram-page-heading">
        <p className="imphgram-kicker">RUANG BERKAS</p>
        <h1>Semua file, tinggal kirim.</h1>
        <p>Gambar, PDF, arsip, dokumen, audio, video, sampai berkas BIN. Simpan di sini atau lampirkan langsung ke diskusi.</p>
      </header>

      <section className="imphgram-upload-panel">
        <input ref={inputRef} type="file" multiple hidden onChange={(event) => { const selected = [...event.target.files]; event.target.value = ''; uploadFiles(selected); }} />
        <div className="imphgram-upload-copy">
          <span className="imphgram-upload-icon"><IconUpload size={22}/></span>
          <div><strong>Seret file ke sini, atau pilih dari perangkat.</strong><small>Jumlah file per unggahan tidak dibatasi. Maksimal {formatBytes(DEFAULT_MAX_BYTES.file)} per file.</small></div>
        </div>
        <button type="button" className="imphgram-yellow-button" onClick={openPicker} disabled={uploading}>
          <IconCamera size={16}/> Pilih berkas
        </button>
        <div className="imphgram-upload-drop" onDragOver={(event) => { event.preventDefault(); event.currentTarget.classList.add('is-dragging'); }} onDragLeave={(event) => event.currentTarget.classList.remove('is-dragging')} onDrop={(event) => { event.preventDefault(); event.currentTarget.classList.remove('is-dragging'); uploadFiles(event.dataTransfer.files); }}>
          Lepaskan file di area ini untuk mulai mengunggah
        </div>
        {uploading && <div className="imphgram-upload-progress" role="progressbar" aria-label="Progres unggahan" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }}/></div>}
        {error && <p className="imphgram-inline-error" role="alert">{error}</p>}
        {notice && <p className="imphgram-inline-success" role="status">{notice}</p>}
      </section>

      <section className="imphgram-files-library">
        <div className="imphgram-files-library-head">
          <div><p className="imphgram-kicker">PERPUSTAKAAN</p><h2>Berkas yang kamu bagikan</h2></div>
          <button type="button" className="imphgram-soft-button" onClick={() => loadFiles()} disabled={loading}><IconRefreshCw size={15}/> Segarkan</button>
        </div>
        {usage && <div className="imphgram-storage-meter"><div><strong>{formatBytes(usage.bytes || 0)}</strong><span>tersimpan · {usage.count || 0} file</span></div><div className="imphgram-storage-track"><span style={{ width: `${Math.min(100, Math.round((usage.bytes || 0) / Math.max(1, usage.limitBytes || 1) * 100))}%` }}/></div><small>Kapasitas akun {formatBytes(usage.limitBytes || 0)}</small></div>}
        {loading && !recentFiles.length ? <div className="imphgram-files-empty">Memuat berkas…</div>
          : !recentFiles.length ? <div className="imphgram-files-empty"><IconFileText size={28}/><strong>Belum ada berkas di sini.</strong><span>File yang kamu unggah akan muncul di perpustakaan ini.</span></div>
          : <div className="imphgram-file-list">
              {recentFiles.map((asset) => {
                const isImage = asset.contentType?.startsWith('image/');
                return <article className="imphgram-file-row" key={asset.id}>
                  <span className={`imphgram-file-type ${isImage ? 'is-image' : ''}`}>{isImage && asset.url ? <img src={asset.url} alt=""/> : <IconFileText size={21}/>}</span>
                  <div className="imphgram-file-row-main"><strong title={asset.name || asset.url}>{asset.name || asset.url.split('/').pop()}</strong><small>{extensionOf({ name: asset.name || asset.url })} · {formatBytes(asset.byteSize || asset.size || 0)} · {relativeTime(asset.createdAt)}</small></div>
                  <a className="imphgram-file-download" href={asset.url} target="_blank" rel="noopener noreferrer" download aria-label={`Buka atau unduh ${asset.name || 'berkas'}`}><IconDownload size={17}/></a>
                </article>;
              })}
            </div>}
        {hasMore && cursor && <button type="button" className="imphgram-soft-button imphgram-load-more" onClick={() => loadFiles(cursor)} disabled={loading}>Muat berkas lainnya <IconArrowRight size={14}/></button>}
      </section>
      <p className="imphgram-files-footnote">Lampiran dapat dibagikan langsung lewat <Link to="/">diskusi komunitas</Link>. File dibatasi ukuran per item agar unggahan tetap stabil.</p>
    </div>
  );
}
