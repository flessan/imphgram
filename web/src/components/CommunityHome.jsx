import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { compactNumber } from '../utils/format.js';
import { stripImages } from '../utils/media.js';
import { IconArrowRight, IconCamera, IconFileText, IconHeart, IconUsers } from './Icons.jsx';
import IndonesiaMemberMap from './IndonesiaMemberMap.jsx';

function useCommunityData(includeCollections = false) {
  const [stats, setStats] = useState({ memberCount: 0, discussionCount: 0, activeProvinceCount: 0, provinceCounts: {} });
  const [memes, setMemes] = useState([]);
  const [members, setMembers] = useState([]);

  useEffect(() => {
    let alive = true;
    const requests = [api.get('/users/community-stats')];
    if (includeCollections) {
      requests.push(api.get('/feed/recent?page=1&limit=40'));
      requests.push(api.get('/users/suggested?limit=6'));
    }
    Promise.allSettled(requests).then((results) => {
      if (!alive) return;
      if (results[0].status === 'fulfilled') setStats((current) => ({ ...current, ...results[0].value.data }));
      if (!includeCollections) return;
      if (results[1]?.status === 'fulfilled') {
        const posts = results[1].value.data.posts || [];
        const imagePosts = posts.map((post) => ({
          ...post,
          image: (post.media || []).find((media) => media.contentType?.startsWith('image/') || media.kind === 'IMAGE' || media.kind === 'GIF'),
        })).filter((post) => post.image);
        setMemes(imagePosts.slice(0, 4));
      }
      if (results[2]?.status === 'fulfilled') setMembers((results[2].value.data.users || []).slice(0, 6));
    });
    return () => { alive = false; };
  }, [includeCollections]);

  return { stats, memes, members };
}

export function CommunityHomeHero({ user }) {
  const { stats } = useCommunityData(false);
  return (
    <section className="community-hero">
      <div className="community-hero-topline">
        <span className="community-live-indicator"><i/> RUANG NONGKRONG DEVELOPER</span>
        <span className="community-hero-mark">ID / DEV</span>
      </div>
      <div className="community-hero-main">
        <div className="community-hero-copy">
          <p className="community-eyebrow">KODING BOLEH. NGOBROL JUGA WAJIB.</p>
          <h1>Programmer Handal,<br/><span>Enggan Ngoding.</span></h1>
          <p className="community-hero-description">Tempat developer Indonesia berbagi meme, tutorial, lowongan, hackathon, karya, dan cerita di balik layar. Serius saat perlu, receh saat waktunya.</p>
          <div className="community-hero-actions">
            {user
              ? <button type="button" className="community-cta-primary" onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}>Mulai diskusi <IconArrowRight size={16}/></button>
              : <Link to="/register" className="community-cta-primary">Daftar member gratis <IconArrowRight size={16}/></Link>}
            <a href="#member-map" className="community-cta-secondary">Lihat peta <IconArrowRight size={15}/></a>
          </div>
          <p className="community-hero-note">Gratis untuk komunitas. Dibuat independen, untuk saling bantu.</p>
        </div>
        <div className="community-hero-art" aria-label="Ilustrasi percakapan developer">
          <div className="community-art-window">
            <div className="community-art-window-bar"><i/><i/><i/><span>ngoding.exe</span></div>
            <div className="community-art-code"><b>const</b> mood = <em>"community"</em>;<br/><b>while</b> (coffee) &#123;<br/>&nbsp;&nbsp;share(meme);<br/>&nbsp;&nbsp;help(friend);<br/>&#125;</div>
            <div className="community-art-sticker sticker-yellow">works on my machine</div>
            <div className="community-art-sticker sticker-blue">git push origin rebahan</div>
          </div>
          <span className="community-hero-spark community-spark-one">✳</span>
          <span className="community-hero-spark community-spark-two">+</span>
          <span className="community-hero-sticker">404<br/><small>gabut not found</small></span>
        </div>
      </div>
      <div className="community-stats-row" aria-label="Statistik komunitas">
        <div><strong>{compactNumber(stats.memberCount)}</strong><span>anggota terdaftar</span></div>
        <div><strong>{compactNumber(stats.discussionCount)}</strong><span>diskusi aktif</span></div>
        <div><strong>{compactNumber(stats.activeProvinceCount)}</strong><span>provinsi terwakili</span></div>
        <small>Angka langsung dari data komunitas.</small>
      </div>
      <div className="community-identity-note">IMPHGRAM adalah proyek komunitas independen dan <strong>tidak berafiliasi secara resmi dengan IMPHNEN</strong>.</div>
    </section>
  );
}

export function CommunityHomeSections({ user }) {
  const { stats, memes, members } = useCommunityData(true);
  return (
    <div className="community-home-sections">
      <section className="community-meme-section">
        <div className="community-section-heading">
          <div><p className="community-eyebrow">KONTEN KOMUNITAS</p><h2>Internet developer, dirangkum.</h2><p>Meme dan potongan momen yang dibagikan anggota.</p></div>
          <Link to="/explore" className="community-section-link">Jelajahi semua <IconArrowRight size={14}/></Link>
        </div>
        {memes.length ? <div className="community-meme-grid">
          {memes.map((post) => (
            <Link key={post.id} to={`/p/${post.id}`} className="community-meme-card">
              <img src={post.image.url} alt={post.image.alt || 'Media dari diskusi komunitas'} loading="lazy"/>
              <div className="community-meme-meta">
                <span>@{post.author?.username || 'anggota'}</span>
                <span><IconHeart size={13}/> {post.reactionCount || 0}</span>
              </div>
              <p>{stripImages(post.content || '').slice(0, 92) || 'Lihat obrolannya'}</p>
            </Link>
          ))}
        </div> : <div className="community-empty-panel"><IconCamera size={24}/><strong>Belum ada meme yang dibagikan.</strong><span>Jadilah yang pertama mengirim sesuatu yang bikin satu komunitas relate.</span></div>}
      </section>

      <section className="community-spotlight-section">
        <div className="community-section-heading">
          <div><p className="community-eyebrow">KENALAN DULU</p><h2>Member yang bisa kamu temui.</h2><p>Temukan orang baru, saling follow, dan mulai kolaborasi.</p></div>
          <Link to="/explore?tab=accounts" className="community-section-link">Temukan member <IconArrowRight size={14}/></Link>
        </div>
        {members.length ? <div className="community-spotlight-grid">
          {members.map((member, index) => (
            <Link to={`/u/${member.username}`} key={member.id} className="community-spotlight-card">
              <span className="community-spotlight-number">0{index + 1}</span>
              {member.avatarUrl ? <img src={member.avatarUrl} alt="" className="community-spotlight-avatar"/> : <span className="community-spotlight-avatar is-empty">{(member.displayName || member.username || '?').slice(0,1).toUpperCase()}</span>}
              <strong>{member.displayName || member.username}</strong>
              <small>@{member.username}</small>
              <p>{member.bio || 'Bagian dari komunitas IMPHGRAM.'}</p>
              <span className="community-spotlight-follow">{compactNumber(member.followersCount || 0)} pengikut <IconArrowRight size={12}/></span>
            </Link>
          ))}
        </div> : <div className="community-empty-panel"><IconUsers size={24}/><strong>Spotlight anggota sedang disiapkan.</strong><span>Daftar dan mulai berbagi agar komunitas bisa mengenalmu.</span><Link to="/register" className="community-section-link">Gabung komunitas <IconArrowRight size={14}/></Link></div>}
      </section>

      <IndonesiaMemberMap provinceCounts={stats.provinceCounts || {}} memberCount={stats.memberCount || 0} user={user}/>
      <section className="community-bottom-cta">
        <div><p className="community-eyebrow">PUNYA CERITA, MEME, ATAU RESOURCE?</p><h2>Jangan cuma jadi penonton.</h2><p>Mulai percakapan kecil. Bisa jadi kolaborasi besar.</p></div>
        {user
          ? <button type="button" className="community-cta-primary" onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}>Tulis sesuatu <IconArrowRight size={16}/></button>
          : <Link to="/register" className="community-cta-primary">Gabung gratis <IconArrowRight size={16}/></Link>}
      </section>
    </div>
  );
}
