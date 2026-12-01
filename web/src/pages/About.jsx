import React, { useState } from 'react';
import { IconBan, IconCheck, IconComment, IconFeather, IconFileText, IconHeart, IconKeyboard, IconLink, IconPalette, IconRocket, IconShield, IconSmartphone, IconVote } from '../components/Icons.jsx';
import { Link } from 'react-router-dom';
import BrandMark from '../components/BrandMark.jsx';

export default function About() {
  const [activeTab, setActiveTab] = useState('features');

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '20px 16px' }}>
      {/* Brand Header - Material 3 */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        padding: '40px 24px',
        marginBottom: 24,
        background: 'var(--md-surface-1)',
        borderRadius: 'var(--md-shape-xl)',
        border: '1px solid var(--md-outline-variant)',
      }}>
        <div style={{
          width: 88,
          height: 88,
          borderRadius: 24,
          background: 'var(--md-primary-container)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 20,
          boxShadow: 'var(--md-elevation-2)',
        }}>
          <BrandMark size={48}/>
        </div>
        <h1 style={{
          fontSize: 28,
          fontWeight: 700,
          marginBottom: 8,
          color: 'var(--md-on-surface)',
        }}>
          IMPHGRAM
        </h1>
        <p style={{
          fontSize: 15,
          color: 'var(--md-on-surface-variant)',
          maxWidth: 520,
          lineHeight: 1.6,
          margin: 0,
        }}>
          Ruang komunitas independen untuk berdiskusi, berkomunikasi, dan berbagi dokumen. Gratis untuk komunitas, dengan pengalaman yang sederhana dan terbuka.
        </p>

        {/* Version badge */}
        <div style={{
          marginTop: 16,
          padding: '4px 14px',
          borderRadius: 'var(--md-shape-full)',
          background: 'var(--md-surface-3)',
          fontSize: 12,
          fontWeight: 500,
          color: 'var(--md-on-surface-variant)',
        }}>
          Beta • Komunitas independen
        </div>
        <div className="imphgram-affiliation-note" role="note">
          <strong>IMPHGRAM adalah proyek independen, bukan layanan resmi IMPHNEN.</strong>
          <p>IMPHGRAM tidak berafiliasi, dikelola, disponsori, maupun didukung secara resmi oleh IMPHNEN. Produk ini mengambil referensi dari komunitas dan pengalaman desain <a href="https://imphnen.dev" target="_blank" rel="noreferrer">imphnen.dev</a>, lalu dikembangkan sebagai layanan independen.</p>
        </div>
      </div>

      {/* Material 3 Segmented Tabs */}
      <div style={{
        display: 'flex',
        gap: 4,
        marginBottom: 24,
        padding: 4,
        borderRadius: 'var(--md-shape-full)',
        background: 'var(--md-surface-2)',
        border: '1px solid var(--md-outline-variant)',
        overflowX: 'auto',
        scrollbarWidth: 'none',
      }}>
        {[
          { id: 'features', label: 'Fitur' },
          { id: 'guide', label: 'Panduan' },
          { id: 'dev', label: 'Developer' },
          { id: 'changelog', label: 'Changelog' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id); navigator.vibrate?.(10); }}
            style={{
              flex: 1,
              minWidth: 80,
              padding: '10px 16px',
              borderRadius: 'var(--md-shape-full)',
              border: 'none',
              background: activeTab === tab.id ? 'var(--md-primary)' : 'transparent',
              color: activeTab === tab.id ? 'var(--md-on-primary)' : 'var(--md-on-surface-variant)',
              cursor: 'pointer',
              fontWeight: 500,
              fontSize: 14,
              transition: 'all 0.2s ease',
              whiteSpace: 'nowrap',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      <div style={{ animation: 'page-enter 0.25s cubic-bezier(0.05, 0.7, 0.1, 1)' }}>

        {/* FEATURES TAB */}
        {activeTab === 'features' && (
          <div style={{ display: 'grid', gap: 12 }}>
            {[
              { icon: <IconFileText size={18}/>, title: 'Postingan Teks (2000 Karakter)', desc: 'Tulis dengan format Markdown lengkap - tebal, miring, kode, tautan, mentions, dan hashtags.' },
              { icon: <IconLink size={16}/>, title: 'Super Embed System', desc: 'Sematkan YouTube, Spotify, TikTok, Instagram, dan gambar langsung hanya dengan menempel tautan.' },
              { icon: <IconShield size={20}/>, title: 'Mode Anonim', desc: 'Posting dengan nama samaran acak. Identitas aslimu tetap aman dan terjaga.' },
              { icon: <IconVote size={16}/>, title: 'Poling & Reaksi Emoji', desc: 'Buat jajak pendapat hingga 4 pilihan. Berikan reaksi emoji pada postingan favorit.' },
              { icon: <IconComment size={24}/>, title: 'Komentar Bersarang', desc: 'Diskusi interaktif dengan thread bersarang. Simpan ke bookmark untuk dibaca lagi.' },
              { icon: <IconPalette size={18}/>, title: 'Tema Kustom Material 3', desc: '6 pilihan warna aksen, mode gelap/terang otomatis, dan desain yang ramah di semua device.' },
              { icon: <IconSmartphone size={22}/>, title: 'Native App Experience', desc: 'PWA dengan install prompt, haptic feedback, dan animasi fluida seperti aplikasi Android.' },
              { icon: <IconBan size={19}/>, title: 'Sistem Blokir & Moderasi', desc: 'Kontrol lini masa dengan blokir pengguna. Tim moderasi aktif menjaga keamanan komunitas.' },
            ].map((feature, i) => (
              <div key={i} style={{
                display: 'flex',
                gap: 16,
                alignItems: 'flex-start',
                padding: '18px 20px',
                background: 'var(--md-surface-1)',
                borderRadius: 'var(--md-shape-lg)',
                border: '1px solid var(--md-outline-variant)',
                transition: 'all 0.2s ease',
              }}>
                <div style={{
                  fontSize: 24,
                  width: 44,
                  height: 44,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--md-surface-3)',
                  borderRadius: 'var(--md-shape-md)',
                  flexShrink: 0,
                }}>
                  {feature.icon}
                </div>
                <div>
                  <h3 style={{ marginBottom: 4, fontSize: 15, fontWeight: 600, color: 'var(--md-on-surface)' }}>
                    {feature.title}
                  </h3>
                  <p style={{ color: 'var(--md-on-surface-variant)', fontSize: 13, lineHeight: 1.5, margin: 0 }}>
                    {feature.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* GUIDE TAB */}
        {activeTab === 'guide' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{
              padding: '20px',
              background: 'var(--md-surface-1)',
              borderRadius: 'var(--md-shape-lg)',
              border: '1px solid var(--md-outline-variant)',
            }}>
              <h3 style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 600 }}>
                <IconFeather size={22}/> Format Markdown
              </h3>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 10,
              }}>
                {[
                  { label: 'Tebal', syntax: '**teks**', result: 'teks' },
                  { label: 'Miring', syntax: '*teks*', result: 'teks' },
                  { label: 'Kode', syntax: '`kode`', result: 'kode' },
                  { label: 'Tautan', syntax: '[Nama](url)', result: 'Nama' },
                  { label: 'Mention', syntax: '@username', result: '@username' },
                  { label: 'Tagar', syntax: '#tag', result: '#tag' },
                ].map((item, i) => (
                  <div key={i} style={{
                    padding: '10px 12px',
                    background: 'var(--md-surface-3)',
                    borderRadius: 'var(--md-shape-sm)',
                    fontSize: 13,
                  }}>
                    <strong style={{ color: 'var(--md-on-surface)' }}>{item.label}</strong>
                    <div style={{ marginTop: 4, color: 'var(--md-on-surface-variant)' }}>
                      <code style={{
                        background: 'var(--md-surface-4)',
                        padding: '1px 6px',
                        borderRadius: 4,
                        fontFamily: 'var(--md-font-mono)',
                        fontSize: 12,
                        color: 'var(--md-primary)',
                      }}>{item.syntax}</code>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{
              padding: '20px',
              background: 'var(--md-surface-1)',
              borderRadius: 'var(--md-shape-lg)',
              border: '1px solid var(--md-outline-variant)',
            }}>
              <h3 style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 600 }}>
                <IconMusic size={17}/> Embed Media
              </h3>
              <p style={{ fontSize: 14, color: 'var(--md-on-surface-variant)', lineHeight: 1.6, margin: 0 }}>
                Cukup salin dan tempel tautan URL lengkap ke dalam postingan. Sistem akan merender otomatis:
              </p>
              <ul style={{ paddingLeft: 20, marginTop: 12, fontSize: 14, color: 'var(--md-on-surface-variant)', lineHeight: 2 }}>
                <li><strong>YouTube</strong> - Video & Shorts</li>
                <li><strong>Spotify</strong> - Lagu, Album, Playlist</li>
                <li><strong>Instagram / TikTok</strong> - Postingan publik</li>
                <li><strong>Gambar & Video</strong> - URL langsung (.png, .jpg, .gif, .mp4)</li>
              </ul>
            </div>

            <div style={{
              padding: '20px',
              background: 'var(--md-surface-1)',
              borderRadius: 'var(--md-shape-lg)',
              border: '1px solid var(--md-outline-variant)',
            }}>
              <h3 style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 600 }}>
                <IconKeyboard size={20}/> Pintasan Keyboard
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginTop: 12 }}>
                {[
                  { keys: 'N', desc: 'Buat post baru' },
                  { keys: 'T', desc: 'Ganti tema' },
                  { keys: '?', desc: 'Lihat pintasan' },
                  { keys: 'Esc', desc: 'Tutup modal' },
                ].map((s, i) => (
                  <div key={i} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 12px',
                    background: 'var(--md-surface-3)',
                    borderRadius: 'var(--md-shape-sm)',
                    fontSize: 13,
                  }}>
                    <span style={{
                      background: 'var(--md-surface-4)',
                      border: '1px solid var(--md-outline-variant)',
                      padding: '2px 8px',
                      borderRadius: 4,
                      fontWeight: 600,
                      fontFamily: 'var(--md-font-mono)',
                      fontSize: 12,
                    }}>{s.keys}</span>
                    <span style={{ color: 'var(--md-on-surface-variant)' }}>{s.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* DEVELOPER TAB */}
        {activeTab === 'dev' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{
              padding: '24px',
              background: 'linear-gradient(135deg, var(--md-primary-container) 0%, var(--md-surface-1) 100%)',
              borderRadius: 'var(--md-shape-xl)',
              border: '1px solid var(--md-outline-variant)',
            }}>
              <h3 style={{ marginBottom: 8, fontSize: 18, fontWeight: 600, color: 'var(--md-on-primary-container)' }}>
                <IconCoffee size={17}/> Dukung Pengembangan
              </h3>
              <p style={{ fontSize: 14, color: 'var(--md-on-surface-variant)', lineHeight: 1.6, marginBottom: 20 }}>
                IMPHGRAM dikembangkan secara independen. Setiap donasi sangat berarti untuk kelangsungan platform ini!
              </p>
              <a
                href="https://tako.id/fLeSs/gift"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-filled"
                style={{ display: 'inline-flex', textDecoration: 'none' }}
              >
                <IconHeart size={16}/> Donasi via Tako.id
              </a>
            </div>

            <div style={{
              padding: '20px',
              background: 'var(--md-surface-1)',
              borderRadius: 'var(--md-shape-lg)',
              border: '1px solid var(--md-outline-variant)',
            }}>
              <h3 style={{ marginBottom: 12, fontSize: 16, fontWeight: 600 }}><IconFeather size={16}/> Teknologi</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {['React 18', 'Vite', 'Hono.js', 'Prisma ORM', 'PostgreSQL (Neon)', 'Cloudflare Pages', 'Material Design 3'].map((tech, i) => (
                  <span key={i} className="chip selected" style={{ fontSize: 12 }}>{tech}</span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* CHANGELOG TAB */}
        {activeTab === 'changelog' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              {
                version: 'v2.0.0',
                date: 'Juli 2026',
                title: <><IconPalette size={18}/> Redesign Total - Material Design 3</>,
                changes: [
                  'UI/UX baru terinspirasi Material Design 3 (Android)',
                  'Sistem warna dinamis dengan 6 pilihan aksen',
                  'Navigasi bottom bar & drawer ala native Android',
                  'Fitur Stories di feed utama',
                  'Snackbar notification system',
                  'Page transitions yang halus',
                  'Haptic feedback pada interaksi',
                  'Optimasi performa & skeleton loading',
                ]
              },
              {
                version: 'v1.0.0',
                date: 'Juni 2026',
                title: <><IconRocket size={22}/> Rilis Stabilitas</>,
                changes: [
                  'Poling & reaksi emoji',
                  'Komentar bersarang (nested threads)',
                  'PWA install prompt',
                  'Pintasan keyboard',
                  'Live markdown preview',
                ]
              },
            ].map((release, i) => (
              <div key={i} style={{
                padding: '20px',
                background: 'var(--md-surface-1)',
                borderRadius: 'var(--md-shape-lg)',
                border: '1px solid var(--md-outline-variant)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <span style={{
                    padding: '3px 10px',
                    borderRadius: 'var(--md-shape-full)',
                    background: i === 0 ? 'var(--md-primary)' : 'var(--md-surface-3)',
                    color: i === 0 ? 'var(--md-on-primary)' : 'var(--md-on-surface-variant)',
                    fontSize: 12,
                    fontWeight: 600,
                  }}>{release.version}</span>
                  <span style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>{release.date}</span>
                </div>
                <h4 style={{ marginBottom: 10, fontSize: 15, fontWeight: 600, color: 'var(--md-on-surface)' }}>
                  {release.title}
                </h4>
                <ul style={{ paddingLeft: 18, margin: 0, fontSize: 13, color: 'var(--md-on-surface-variant)', lineHeight: 1.8 }}>
                  {release.changes.map((change, j) => (
                    <li key={j}>{change}</li>
                  ))}
                </ul>
              </div>
            ))}

            {/* Roadmap */}
            <div style={{
              padding: '20px',
              background: 'var(--md-surface-1)',
              borderRadius: 'var(--md-shape-lg)',
              border: '1px solid var(--md-outline-variant)',
            }}>
              <h4 style={{ marginBottom: 12, fontSize: 15, fontWeight: 600 }}><IconCompass size={17}/> Roadmap</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
                {[
                  { done: true, text: 'Material Design 3 redesign' },
                  { done: true, text: 'Stories & pull-to-refresh' },
                  { done: false, text: 'Direct messaging (DM)' },
                  { done: false, text: 'Voice notes' },
                  { done: false, text: 'AI-powered content suggestions' },
                  { done: false, text: 'Real-time collaborative threads' },
                ].map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: item.done ? 'var(--md-primary)' : 'var(--md-surface-3)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 11,
                      color: item.done ? 'var(--md-on-primary)' : 'var(--md-on-surface-variant)',
                      flexShrink: 0,
                    }}>
                      {item.done ? <IconCheck size={13}/> : <IconMinus size={12}/>}
                    </span>
                    <span style={{ color: item.done ? 'var(--md-on-surface)' : 'var(--md-on-surface-variant)' }}>
                      {item.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{
        marginTop: 32,
        textAlign: 'center',
        fontSize: 12,
        color: 'var(--md-on-surface-variant)',
        padding: '16px 0',
        borderTop: '1px solid var(--md-outline-variant)',
      }}>
        IMPHGRAM v2.0 • Dibuat dengan <IconHeart size={12}/> untuk komunitas
      </div>
    </div>
  );
}
