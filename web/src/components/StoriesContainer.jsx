import React, { useState, useEffect } from 'react';
import { useAuth } from '../auth.jsx';
import api from '../api';

/**
 * Stories Component — Material Design 3
 * Horizontal scrollable story circles at the top of the feed
 */
export default function StoriesContainer() {
  const { user } = useAuth();
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // For now, generate demo stories based on recent interactions
    // In a real implementation, this would fetch from /api/stories
    const generateDemoStories = async () => {
      try {
        // Try to fetch from API (will 404 if not implemented yet)
        const res = await api.get('/feed/stories');
        setStories(res.data.stories || []);
      } catch {
        // Fallback: show empty state or demo
        setStories([]);
      } finally {
        setLoading(false);
      }
    };

    generateDemoStories();
  }, []);

  if (loading) {
    return (
      <div className="stories-container">
        {/* Skeleton stories */}
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="story-item">
            <div style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'var(--md-surface-3)',
              animation: 'skeleton-pulse 1.5s ease-in-out infinite'
            }} />
            <div style={{
              width: 48,
              height: 10,
              borderRadius: 5,
              background: 'var(--md-surface-3)',
              animation: 'skeleton-pulse 1.5s ease-in-out infinite',
              marginTop: 4
            }} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="stories-container">
      {/* Add Story Button */}
      <div className="story-item" onClick={() => {
        navigator.vibrate?.(10);
        // Future: Open story creator
      }}>
        <div className="story-ring add-story">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--md-on-surface-variant)" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
        </div>
        <span className="story-label">Ceritamu</span>
      </div>

      {/* Stories from followed users */}
      {stories.length > 0 ? (
        stories.map((story) => (
          <div
            key={story.id}
            className="story-item"
            onClick={() => {
              navigator.vibrate?.(10);
              // Future: Open story viewer
            }}
          >
            <div className={`story-ring ${story.viewed ? 'viewed' : ''}`}>
              {story.avatar ? (
                <img src={story.avatar} alt={story.username} />
              ) : (
                <div className="avatar-placeholder" style={{ width: '100%', height: '100%' }}>
                  {(story.username || '?')[0].toUpperCase()}
                </div>
              )}
            </div>
            <span className="story-label">{story.username || 'anonim'}</span>
          </div>
        ))
      ) : (
        // Placeholder suggestions
        <>
          {['Komunitas', 'Trending', 'Musik', 'Coding', 'Seni'].map((name, i) => (
            <div
              key={i}
              className="story-item"
              onClick={() => {
                navigator.vibrate?.(10);
                // Future: Navigate to topic
              }}
            >
              <div className={`story-ring ${i > 2 ? 'viewed' : ''}`}>
                <div className="avatar-placeholder" style={{
                  width: '100%',
                  height: '100%',
                  background: `linear-gradient(135deg, 
                    hsl(${(i * 60) + 260}, 70%, 60%), 
                    hsl(${(i * 60) + 300}, 60%, 50%))`,
                  fontSize: 20,
                  fontWeight: 700
                }}>
                  {name[0]}
                </div>
              </div>
              <span className="story-label">{name}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
