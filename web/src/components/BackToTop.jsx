import React, { useEffect, useState } from 'react';
import { IconArrowUp } from './Icons.jsx';
import { scrollBehavior } from './Modal.jsx';
export default function BackToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => { const onScroll = () => setVisible(window.scrollY > 500); onScroll(); window.addEventListener('scroll', onScroll, { passive: true }); return () => window.removeEventListener('scroll', onScroll); }, []);
  if (!visible) return null;
  return <button type="button" className="back-to-top-btn" onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })} title="Kembali ke atas" aria-label="Kembali ke atas"><IconArrowUp size={16}/></button>;
}
