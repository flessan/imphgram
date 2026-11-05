import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { IconFlame, IconArrowRight, IconHash, IconShield, IconFeather } from './Icons.jsx';

export default function TrendingSidebar() {
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(false);
    api.get('/tags/popular').then((response) => { if (active) setTags((response.data.tags || []).slice(0, 5)); }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);
  return <aside className="trending-sidebar" aria-label="Temukan komunitas">
    <section className="discovery-panel"><div className="discovery-heading"><IconFlame size={16}/><h2>Sedang ramai</h2></div><p className="discovery-subtitle">Topik yang menghidupkan percakapan.</p>
      <div aria-busy={loading}>{loading ? <div role="status" aria-label="Memuat topik populer">{[0,1,2,3,4].map((i) => <div key={i} className="right-skeleton skeleton"/>)}</div> : error ? <div className="sidebar-fetch-error"><p className="field-hint">Topik belum bisa dimuat.</p><button className="btn-text small" onClick={() => setAttempt((v) => v + 1)}>Coba lagi</button></div> : tags.length ? <div className="trending-tags-list">{tags.map((tag, index) => <Link key={tag.id} to={`/tag/${tag.slug}`} className="trending-tag-item"><span className="trending-tag-rank">{String(index + 1).padStart(2, '0')}</span><span className="trending-tag-info"><span className="trending-tag-name">#{tag.name}</span><span className="trending-tag-count">{tag.usageCount || 0} postingan</span></span><IconArrowRight size={12}/></Link>)}</div> : <p className="field-hint">Percakapan baru akan segera tumbuh di sini.</p>}</div>
      <Link to="/explore?tab=tags" className="discovery-footer">Jelajahi semua topik <IconArrowRight size={12}/></Link>
    </section>
    <section className="community-note"><h3>Berbeda pendapat. Tetap saling menjaga.</h3><p>Ide layak didengar, orangnya layak dihormati. Buat ruang ini nyaman untuk semua cerita.</p><Link to="/about"><IconShield size={12}/>Kenali Anonimbuz</Link></section>
    <div className="community-note"><Link to="/about"><IconFeather size={12}/>Tentang · Privasi · Panduan komunitas</Link></div>
  </aside>;
}
