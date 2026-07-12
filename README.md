# Anonimbuz v2.0

Platform media sosial anonim berbasis teks dengan desain **Material Design 3** dan pengalaman seperti aplikasi Android native.

## ✨ Fitur Utama

- 📝 **Postingan Teks** - Hingga 2000 karakter dengan format Markdown
- 🛡️ **Mode Anonim** - Posting dengan nama samaran tanpa identitas
- 📊 **Poling & Reaksi** - Jajak pendapat interaktif dan emoji reactions
- 💬 **Komentar Bersarang** - Diskusi thread yang terstruktur
- 🔗 **Super Embed** - YouTube, Spotify, TikTok, Instagram, dan lainnya
- 🎨 **Material Design 3** - 6 warna aksen, dark/light mode
- 📱 **Native App Feel** - PWA, haptic feedback, smooth animations
- 📖 **Stories** - Fitur cerita di halaman utama
- ⚡ **Pull to Refresh** - Refresh feed dengan gesture

## 🛠️ Teknologi

| Layer | Stack |
|-------|-------|
| Frontend | React 18, Vite, React Router |
| Backend | Hono.js (Cloudflare Pages Functions) |
| Database | PostgreSQL (Neon DB), Prisma ORM |
| Design | Material Design 3, CSS Custom Properties |
| PWA | Service Worker, Web Manifest |

## 🚀 Getting Started

```bash
# Install dependencies
npm install
npm install --prefix web

# Generate Prisma client
npx prisma generate

# Development (backend)
npm run dev:backend

# Development (frontend)
cd web && npm run dev
```

## 📱 Install sebagai PWA

1. Buka Anonimbuz di browser
2. Klik banner "Pasang" atau icon install di address bar
3. Aplikasi akan terinstall seperti aplikasi native

## ⌨️ Pintasan Keyboard

| Key | Action |
|-----|--------|
| `N` | Buat post baru |
| `T` | Toggle tema |
| `?` | Tampilkan pintasan |
| `Esc` | Tutup modal |

## 📄 Lisensi

MIT

---

Dibuat dengan 💜 untuk komunitas.
