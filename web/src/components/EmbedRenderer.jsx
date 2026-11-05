import React, { useEffect, useState } from 'react';
import { IconLink, IconPlay } from './Icons.jsx';
import { getEmbedUrl, isDirectImage, isDirectVideo } from '../utils/embedParser.js';
import api from '../api';

export default function EmbedRenderer({ embed }) {
    if (!embed?.url) return null;

    if (isDirectImage(embed.url)) {
        return <DirectImage url={embed.url} />;
    }

    if (isDirectVideo(embed.url)) {
        return (
            <div className="embed-container video-embed" onClick={(event) => event.stopPropagation()}>
                <video src={embed.url} controls playsInline preload="metadata" />
            </div>
        );
    }

    if (/\.(mp3|m4a|aac|wav|flac|ogg|opus)(\?.*)?$/i.test(embed.url)) {
        return (
            <div className="embed-container audio-embed" onClick={(event) => event.stopPropagation()}>
                <audio src={embed.url} controls preload="metadata" />
            </div>
        );
    }

    const embedUrl = getEmbedUrl(embed);
    if (embedUrl) return <IframeEmbed embed={embed} src={embedUrl} />;

    return <RichLinkPreview url={embed.url} />;
}

function DirectImage({ url }) {
    const [failed, setFailed] = useState(false);

    return (
        <div className="embed-container image-embed" onClick={(event) => event.stopPropagation()}>
            {failed ? (
                <div className="embed-error" role="status">Gambar tidak dapat dimuat. <a href={url} target="_blank" rel="noopener noreferrer">Buka gambar</a></div>
            ) : (
                <img src={url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
            )}
        </div>
    );
}

function IframeEmbed({ embed, src }) {
    const [loaded, setLoaded] = useState(false);
    const [failed, setFailed] = useState(false);
    const isSpotify = embed.type === 'spotify';

    return (
        <div
            className={`embed-container iframe-embed ${embed.type}-embed`}
            onClick={(event) => event.stopPropagation()}
        >
            {!loaded && !failed && <div className="embed-loading" role="status">Menyiapkan {embed.type}…</div>}
            {failed ? (
                <a className="embed-fallback-link" href={embed.url} target="_blank" rel="noopener noreferrer">
                    <IconPlay size={16} /> Buka di {embed.type}
                </a>
            ) : (
                <iframe
                    src={src}
                    title={embed.type + ' embed'}
                    frameBorder="0"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; web-share"
                    allowFullScreen
                    loading="lazy"
                    onLoad={() => setLoaded(true)}
                    onError={() => setFailed(true)}
                    style={isSpotify ? { height: '152px' } : undefined}
                />
            )}
        </div>
    );
}

function getDomain(url) {
    try {
        return new URL(url).hostname.replace(/^www\./i, '');
    } catch {
        return url;
    }
}

function safeThumbnail(value, baseUrl) {
    if (!value) return null;
    try {
        const parsed = new URL(value, baseUrl);
        return parsed.protocol === 'https:' ? parsed.href : null;
    } catch {
        return null;
    }
}

function RichLinkPreview({ url }) {
    const [metadata, setMetadata] = useState(null);

    useEffect(() => {
        let cancelled = false;
        const fallback = {
            title: url,
            description: '',
            domain: getDomain(url),
            thumbnail: null,
        };

        setMetadata(null);
        api.get('/embeds/preview?url=' + encodeURIComponent(url))
            .then((response) => {
                if (cancelled) return;
                const data = response.data || {};
                setMetadata({
                    title: data.title || fallback.title,
                    description: data.description || '',
                    domain: data.domain || fallback.domain,
                    thumbnail: safeThumbnail(data.thumbnail, url),
                });
            })
            .catch(() => {
                if (!cancelled) setMetadata(fallback);
            });

        return () => { cancelled = true; };
    }, [url]);

    const preview = metadata || {
        title: url,
        description: '',
        domain: getDomain(url),
        thumbnail: null,
    };

    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="link-preview-card embed-rich-preview"
            onClick={(event) => event.stopPropagation()}
        >
            {preview.thumbnail && (
                <img
                    src={preview.thumbnail}
                    alt=""
                    className="link-preview-image"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(event) => { event.currentTarget.hidden = true; }}
                />
            )}
            <div className="link-preview-body">
                <span className="link-preview-domain"><IconLink size={13} /> {preview.domain}</span>
                <span className="link-preview-title">{preview.title}</span>
                {preview.description && <span className="link-preview-desc">{preview.description}</span>}
                <span className="embed-preview-open">Buka tautan <IconPlay size={11} /></span>
            </div>
        </a>
    );
}
