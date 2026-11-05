import React from 'react';
import { Link } from 'react-router-dom';
import BrandMark from './BrandMark.jsx';
import { IconShield, IconFeather, IconUsers } from './Icons.jsx';
export default function AuthLayout({ title, subtitle, children, footer }) {
  return <main className="auth-layout" id="main-content"><section className="auth-story" aria-label="Tentang Anonimbuz"><Link to="/" className="auth-brand"><BrandMark size={34}/><span>Anonimbuz</span></Link><h1>Tulisan Anda.<br/>Ruang Anda.</h1><p>Tempat membaca, menulis, dan berdiskusi tanpa bising. Bagikan ide dengan nama Anda, atau biarkan tulisan berbicara sendiri.</p><ul><li><IconFeather size={18}/><span><strong>Text-first</strong>Tulisan adalah pusat percakapan.</span></li><li><IconShield size={18}/><span><strong>Privasi terkelola</strong>Pilih publik atau anonim per postingan.</span></li><li><IconUsers size={18}/><span><strong>Komunitas nyata</strong>Reaksi, komentar, dan ikuti suara menarik.</span></li></ul><small>© {new Date().getFullYear()} Anonimbuz</small></section><section className="auth-panel"><div className="auth-card"><header><h2>{title}</h2><p>{subtitle}</p></header>{children}<footer>{footer}</footer></div></section></main>;
}
