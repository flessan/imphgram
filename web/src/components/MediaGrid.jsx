import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { mediaGridClass, isGifUrl, isImageUrl } from '../utils/media.js';
import { formatBytes } from '../utils/format.js';
import { acquireBodyScrollLock } from '../utils/scrollLock.js';
import { IconChevronLeft, IconChevronRight, IconClose, IconDownload, IconGif, IconPlay, IconFileText } from './Icons.jsx';

/* ============================================
   MEDIA GRID
   ---------------------------------------------------------------
   * 1-4 image layouts with reserved space (no layout shift)
   * Keyboard-navigable lightbox with focus trap and Escape support
   * Legacy Cloudinary URLs render exactly like new Telegraph URLs
   ============================================ */

function altFor(item, index) {
  return item.alt || `Lampiran ${index + 1}${item.width && item.height ? ` (${item.width}×${item.height})` : ''}`;
}

function MediaTile({ item, index, onOpen, className = '' }) {
  const [status, setStatus] = useState('loading');
  const videoRef = useRef(null);
  const isVideo = item.kind === 'VIDEO' || /\.(mp4|webm|mov)(\?|$)/i.test(item.url || '');
  const isGif = item.kind === 'GIF' || isGifUrl(item.url);
  const ratio = item.width && item.height ? item.width / item.height : 4 / 3;

  if (isVideo) {
    return (
      <button type="button" className={`media-tile media-tile-video ${className}`} style={{ aspectRatio: item.width && item.height ? `${item.width} / ${item.height}` : '16 / 9' }} onClick={() => onOpen(index)} aria-label={`Putar video ${index + 1}`}>
        <video
          ref={videoRef}
          src={item.url}
          poster={item.thumbnailUrl || undefined}
          muted
          playsInline
          preload="metadata"
          onLoadedData={() => setStatus('ready')}
          onError={() => setStatus('error')}
        />
        <span className="media-play-badge"><IconPlay size={16} /></span>
        {status === 'error' && <span className="media-error">Video gagal dimuat</span>}
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`media-tile ${className} ${status === 'error' ? 'is-broken' : ''}`}
      style={{ aspectRatio: item.width && item.height ? `${item.width} / ${item.height}` : '4 / 3' }}
      onClick={() => onOpen(index)}
      aria-label={`Buka gambar ${index + 1}: ${altFor(item, index)}`}
    >
      <img
        className="media-tile-blur-backdrop"
        src={item.url}
        alt=""
        aria-hidden="true"
        loading={index === 0 ? 'eager' : 'lazy'}
        decoding="async"
      />
      <img
        src={item.url}
        alt={altFor(item, index)}
        loading={index === 0 ? 'eager' : 'lazy'}
        decoding="async"
        width={item.width || undefined}
        height={item.height || undefined}
        onLoad={() => setStatus('ready')}
        onError={() => setStatus('error')}
      />
      {status === 'loading' && <span className="media-skeleton" aria-hidden="true" />}
      {status === 'error' && (
        <span className="media-error">
          Media tidak dapat dimuat
          <a href={item.url} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}>Buka langsung</a>
        </span>
      )}
      {isGif && status === 'ready' && <span className="media-gif-badge">GIF</span>}
      {item.provider === 'CLOUDINARY' && <span className="media-provider-badge" title="Media lama (Cloudinary)">arsip</span>}
      <span className="media-zoom-hint" aria-hidden="true">{ratio > 1.4 ? 'perbesar' : ''}</span>
    </button>
  );
}

export default function MediaGrid({ media = [], postId }) {
  const valid = (media || []).filter((item) => item?.url);
  const files = valid.filter((item) => item.kind === 'FILE' && !item.contentType?.startsWith('image/') && !item.contentType?.startsWith('video/'));
  const items = valid.filter((item) => !files.includes(item));
  const [openIndex, setOpenIndex] = useState(-1);
  const closeRef = useRef(null);
  const galleryRef = useRef(null);

  const close = useCallback(() => setOpenIndex(-1), []);
  const step = useCallback((direction) => {
    setOpenIndex((current) => {
      if (current < 0) return current;
      const next = current + direction;
      if (next < 0) return items.length - 1;
      if (next >= items.length) return 0;
      return next;
    });
  }, [items.length]);

  const isOpen = openIndex >= 0;

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousFocus = document.activeElement;
    closeRef.current?.focus();
    const releaseScrollLock = acquireBodyScrollLock();

    const onKey = (event) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'Tab' && galleryRef.current) {
        const focusables = galleryRef.current.querySelectorAll('button, a[href]');
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      releaseScrollLock();
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [isOpen, close, step]);

  if (!items.length && !files.length) return null;

  const active = openIndex >= 0 ? items[openIndex] : null;

  return (
    <>
      {items.length > 0 && <div className={`${mediaGridClass(items.length)} ${items.length === 1 ? 'media-single-wrap' : ''}`} data-post={postId}>
        {items.map((item, index) => (
          <MediaTile
            key={`${item.url}-${index}`}
            item={item}
            index={index}
            onOpen={setOpenIndex}
            className={index === 0 ? 'media-primary' : ''}
          />
        ))}
      </div>}
      {files.length > 0 && <div className="media-file-list" aria-label="Berkas terlampir">
        {files.map((file) => (
          <a key={file.id || file.url} className="media-file-card" href={file.url} target="_blank" rel="noopener noreferrer" download>
            <span className="media-file-icon"><IconFileText size={21}/></span>
            <span className="media-file-main"><strong>{file.name || file.alt || 'Berkas'}</strong><small>{file.contentType || 'application/octet-stream'}{file.size ? ` · ${formatBytes(file.size)}` : ''}</small></span>
            <IconDownload size={16}/>
          </a>
        ))}
      </div>}

      {active && createPortal(
        <div
          className="media-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau media"
          onClick={(event) => { if (event.target === event.currentTarget) close(); }}
          ref={galleryRef}
        >
          <div className="media-lightbox-bar">
            <span className="media-lightbox-counter">{openIndex + 1} / {items.length}</span>
            <div className="media-lightbox-actions">
              <a className="icon-button" href={active.url} target="_blank" rel="noopener noreferrer" download aria-label="Unduh media">
                <IconDownload size={18} />
              </a>
              <button ref={closeRef} type="button" className="icon-button" onClick={close} aria-label="Tutup pratinjau">
                <IconClose size={20} />
              </button>
            </div>
          </div>

          <div className="media-lightbox-stage">
            {items.length > 1 && (
              <button type="button" className="media-lightbox-nav prev" onClick={() => step(-1)} aria-label="Media sebelumnya">
                <IconChevronLeft size={26} />
              </button>
            )}
            {active.kind === 'VIDEO' || /\.(mp4|webm|mov)(\?|$)/i.test(active.url) ? (
              <video src={active.url} controls autoPlay playsInline />
            ) : (
              <img src={active.url} alt={altFor(active, openIndex)} />
            )}
            {items.length > 1 && (
              <button type="button" className="media-lightbox-nav next" onClick={() => step(1)} aria-label="Media berikutnya">
                <IconChevronRight size={26} />
              </button>
            )}
          </div>

          <div className="media-lightbox-meta">
            {active.kind === 'GIF' && <span className="badge"><IconGif size={13} /> GIF</span>}
            {isImageUrl(active.url) && <span>{active.mimeType || 'gambar'}</span>}
            {active.size ? <span>{formatBytes(active.size)}</span> : null}
            {active.width && active.height ? <span>{active.width}×{active.height}</span> : null}
            <a href={active.url} target="_blank" rel="noopener noreferrer">Buka di tab baru</a>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
