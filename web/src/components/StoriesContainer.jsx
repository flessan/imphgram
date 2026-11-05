import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import { relativeTime } from '../utils/format.js';
import { IconClose, IconChevronLeft, IconChevronRight, IconCreate } from '../components/Icons.jsx';

/* ============================================
   STORIES RAIL
   "Active today" rail built from GET /feed/stories (one recent post per author
   in the last 24h). Clicking opens an inline viewer; the full post is one tap
   away. Horizontal scroll with keyboard support and no fake data.
   ============================================ */

export default function StoriesContainer() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewerIndex, setViewerIndex] = useState(-1);
  const railRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const response = await api.get('/feed/stories');
      setStories(response.data.stories || []);
    } catch {
      setStories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (viewerIndex < 0) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setViewerIndex(-1);
      if (event.key === 'ArrowRight') setViewerIndex((index) => Math.min(stories.length - 1, index + 1));
      if (event.key === 'ArrowLeft') setViewerIndex((index) => Math.max(0, index - 1));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [viewerIndex, stories.length]);

  function scrollRail(direction) {
    railRef.current?.scrollBy({ left: direction * 240, behavior: 'smooth' });
  }

  if (loading) {
    return (
      <div className="stories-container" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="story-item">
            <div className="story-skeleton" />
            <div className="story-label-skeleton" />
          </div>
        ))}
      </div>
    );
  }

  if (stories.length === 0) return null;

  const active = viewerIndex >= 0 ? stories[viewerIndex] : null;

  return (
    <>
      <div className="stories-wrap">
        <button type="button" className="stories-scroll prev" onClick={() => scrollRail(-1)} aria-label="Geser ke kiri">
          <IconChevronLeft size={16} />
        </button>

        <div className="stories-container" ref={railRef} role="list" aria-label="Aktif hari ini">
          {user && (
            <button
              type="button"
              className="story-item story-mine"
              onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}
              role="listitem"
            >
              <span className="story-ring story-ring-add">
                <span className="story-avatar avatar-placeholder" aria-hidden="true">
                  {(user.displayName || user.username || '?').charAt(0).toUpperCase()}
                </span>
                <span className="story-add-badge"><IconCreate size={12} /></span>
              </span>
              <span className="story-name">Posting</span>
            </button>
          )}

          {stories.map((story, index) => (
            <button
              key={story.id}
              type="button"
              className={`story-item ${story.isMine ? 'is-mine' : ''}`}
              onClick={() => setViewerIndex(index)}
              role="listitem"
              title={`${story.displayName} · ${relativeTime(story.createdAt)}`}
            >
              <span className="story-ring">
                {story.avatarUrl ? (
                  <img src={story.avatarUrl} alt="" className="story-avatar" loading="lazy" />
                ) : (
                  <span className="story-avatar avatar-placeholder" aria-hidden="true">
                    {(story.displayName || story.username || '?').charAt(0).toUpperCase()}
                  </span>
                )}
              </span>
              <span className="story-name">{story.isMine ? 'Anda' : story.displayName.split(' ')[0]}</span>
            </button>
          ))}
        </div>

        <button type="button" className="stories-scroll next" onClick={() => scrollRail(1)} aria-label="Geser ke kanan">
          <IconChevronRight size={16} />
        </button>
      </div>

      {active && (
        <div className="story-viewer" role="dialog" aria-modal="true" aria-label={`Postingan ${active.displayName}`} onClick={() => setViewerIndex(-1)}>
          <div className="story-viewer-card" onClick={(event) => event.stopPropagation()}>
            <header className="story-viewer-head">
              <Link to={`/u/${active.username}`} className="story-viewer-author">
                {active.avatarUrl
                  ? <img src={active.avatarUrl} alt="" className="story-avatar small" />
                  : <span className="story-avatar small avatar-placeholder">{(active.displayName || '?').charAt(0).toUpperCase()}</span>}
                <span>
                  <strong>{active.displayName}</strong>
                  <small>@{active.username} · {relativeTime(active.createdAt)}</small>
                </span>
              </Link>
              <button type="button" className="icon-button" onClick={() => setViewerIndex(-1)} aria-label="Tutup">
                <IconClose size={18} />
              </button>
            </header>

            <div className="story-viewer-body">
              <p>{active.preview || 'Postingan tanpa teks.'}</p>
            </div>

            <footer className="story-viewer-foot">
              <button type="button" className="btn-text" onClick={() => setViewerIndex(Math.max(0, viewerIndex - 1))} disabled={viewerIndex === 0}>
                Sebelumnya
              </button>
              <button type="button" className="btn-filled small" onClick={() => navigate(`/p/${active.postId}`)}>
                Buka postingan
              </button>
              <button type="button" className="btn-text" onClick={() => setViewerIndex(Math.min(stories.length - 1, viewerIndex + 1))} disabled={viewerIndex >= stories.length - 1}>
                Berikutnya
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
