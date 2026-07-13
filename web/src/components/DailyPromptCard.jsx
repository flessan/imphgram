import React, { useEffect, useState } from 'react';
import api from '../api';

/**
 * DailyPromptCard — Shows today's writing prompt with a "Write" CTA
 */
export default function DailyPromptCard() {
  const [prompt, setPrompt] = useState(null);

  useEffect(() => {
    api.get('/prompts/today')
      .then(r => setPrompt(r.data.prompt))
      .catch(() => {});
  }, []);

  if (!prompt) return null;

  const categoryColors = {
    general: 'var(--md-primary-container)',
    creative: 'var(--md-tertiary-container)',
    reflective: 'var(--md-secondary-container)',
    fun: '#FFF3E0',
  };

  return (
    <div style={{
      margin: '0 16px 0',
      padding: '14px 18px',
      background: categoryColors[prompt.category] || 'var(--md-primary-container)',
      borderRadius: 'var(--md-shape-corner-lg)',
      color: 'var(--md-on-primary-container)',
      cursor: 'pointer'
    }} onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1, opacity: 0.7 }}>
          ✨ Prompt Hari Ini
        </div>
        <div style={{ fontSize: 11, opacity: 0.7 }}>
          {prompt.category}
        </div>
      </div>
      <div style={{ fontSize: 15, fontWeight: 500, marginTop: 6, lineHeight: 1.5 }}>
        {prompt.text}
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, opacity: 0.8 }}>
        ✍️ Tulis sekarang →
      </div>
    </div>
  );
}
