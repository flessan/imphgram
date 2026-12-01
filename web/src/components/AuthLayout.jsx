import React from 'react';
import { Link } from 'react-router-dom';
import BrandMark from './BrandMark.jsx';
import { IconShield, IconFeather, IconUsers } from './Icons.jsx';
export default function AuthLayout({ title, subtitle, children, footer }) {
  return <main className="auth-layout" id="main-content"><section className="auth-story" aria-label="Tentang IMPHGRAM"><Link to="/" className="auth-brand"><BrandMark size={34}/><span>IMPHGRAM</span></Link><h1>Ngobrol bareng.<br/>Berbagi lebih mudah.</h1><p>Ruang komunitas untuk memulai percakapan, bertukar ide, dan berbagi dokumen tanpa alur yang berbelit.</p><ul><li><IconFeather size={18}/><span><strong>Diskusi terbuka</strong>Mulai percakapan dan balas dengan mudah.</span></li><li><IconShield size={18}/><span><strong>Privasi terjaga</strong>Kontrol akun dan identitas tetap di tangan Anda.</span></li><li><IconUsers size={18}/><span><strong>Berbagi bersama</strong>Temukan anggota dan resource komunitas.</span></li></ul><small>© {new Date().getFullYear()} IMPHGRAM</small></section><section className="auth-panel"><div className="auth-card"><header><h2>{title}</h2><p>{subtitle}</p></header>{children}<footer>{footer}</footer></div></section></main>;
}
