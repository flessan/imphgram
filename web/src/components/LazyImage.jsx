import React, { useEffect, useRef, useState } from 'react';
import { IconImage } from './Icons.jsx';

/* ============================================
   LAZY IMAGE
   Progressive loading with blur-up placeholder, retry on error and
   native lazy loading. Used for avatars, banners and gallery thumbnails.
   ============================================ */

export default function LazyImage({
  src,
  alt = '',
  className = '',
  style = {},
  width,
  height,
  aspectRatio,
  priority = false,
  fallback = null,
  onLoad,
  ...rest
}) {
  const [status, setStatus] = useState(src ? 'loading' : 'empty');
  const [attempt, setAttempt] = useState(0);
  const imgRef = useRef(null);

  useEffect(() => {
    setStatus(src ? 'loading' : 'empty');
    setAttempt(0);
  }, [src]);

  // Cached images may fire load before React attaches handlers.
  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setStatus('ready');
    }
  }, [src]);

  if (!src || status === 'empty') {
    return fallback;
  }

  const computedStyle = aspectRatio ? { ...style, aspectRatio: String(aspectRatio) } : style;

  return (
    <span
      className={`lazy-image ${className} is-${status}`}
      style={computedStyle}
      data-status={status}
    >
      {status === 'loading' && <span className="lazy-image-placeholder" aria-hidden="true" />}

      {status !== 'error' && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={(event) => { setStatus('ready'); onLoad?.(event); }}
          onError={() => {
            if (attempt < 1) {
              // One retry covers transient Telegraph/CDN hiccups.
              setAttempt((value) => value + 1);
              setTimeout(() => {
                if (imgRef.current) imgRef.current.src = `${src}${src.includes('?') ? '&' : '?'}retry=${attempt + 1}`;
              }, 700);
            } else {
              setStatus('error');
            }
          }}
          {...rest}
        />
      )}

      {status === 'error' && (
        <span className="lazy-image-error" role="img" aria-label={alt || 'Gambar gagal dimuat'}>
          <span aria-hidden="true"><IconImage size={24}/></span>
        </span>
      )}
    </span>
  );
}
