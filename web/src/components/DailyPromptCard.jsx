import React, { useEffect, useState } from 'react';
import api from '../api';
import { IconSparkles, IconArrowRight, IconFeather } from './Icons.jsx';
export default function DailyPromptCard() {
  const [prompt, setPrompt] = useState(null);
  useEffect(() => { let active = true; api.get('/prompts/today').then((response) => { if (active) setPrompt(response.data.prompt); }).catch(() => {}); return () => { active = false; }; }, []);
  if (!prompt) return null;
  return <section className="daily-prompt" aria-label="Prompt hari ini"><div className="daily-prompt-head"><span className="daily-prompt-label"><IconSparkles size={12}/>Pemantik cerita</span><span className="daily-prompt-category">{prompt.category}</span></div><p>{prompt.text}</p><button type="button" onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal', { detail: { initialContent: '' } }))}><IconFeather size={12}/>Tulis tanggapan <IconArrowRight size={12}/></button></section>;
}
