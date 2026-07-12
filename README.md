# Anonimbuz — Platform Menulis & Berdiskusi

**Text-first social platform.** Dibangun untuk membaca, menulis, berdiskusi, dan berbagi ide melalui tulisan.

> "Tulisan adalah produk utama. Media hanya memperkaya konteks."

## ✨ Fitur Utama

- 📝 **Rich Text Editor** — Bold, italic, code, link, GIF, emoji
- 💬 **Komentar Berlapis** — Diskusi terstruktur dengan thread
- 📊 **Polling** — Buat jajak pendapat interaktif
- 😄 **Reactions** — 👍 ❤️ 😂 😮 😢 🔥
- 🔖 **Bookmark** — Simpan postingan favorit
- 📌 **Pin Post** — Sematkan postingan di profil
- 🔍 **Pencarian** — Postingan, pengguna, tag
- 🔥 **Trending** — Postingan populer 7 hari terakhir
- 🌓 **Dark/Light Theme** — Material You dynamic color
- 📱 **PWA** — Installable, offline-capable
- 🎨 **Material You** — Modern, clean, typography-first design

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite, Cloudflare Pages |
| **Backend** | Hono (Edge-first) |
| **Database** | Neon PostgreSQL (Serverless) |
| **ORM** | Prisma |
| **Media** | Cloudinary (avatars & banners only) |
| **GIF** | Giphy API |
| **Security** | Cloudflare Turnstile |
| **Design** | Material You (M3 Design System) |

## 🏗️ Arsitektur

```
Anonimbuz/
├── functions/api/       # Backend Hono
│   ├── [[route]].js     # Main router
│   ├── middleware/       # Auth, rate limiting, security
│   ├── routes/          # API endpoints
│   └── services/        # Business logic
├── web/                 # Frontend React
│   └── src/
│       ├── pages/       # Route pages
│       ├── components/  # Reusable components
│       ├── hooks/       # Custom hooks
│       ├── utils/       # Utilities
│       └── context/     # React context
└── prisma/              # Database schema
```

## 🚀 Development

```bash
# Install dependencies
npm install
cd web && npm install

# Run frontend dev server
cd web && npm run dev

# Run backend locally
npx wrangler pages dev --port 3000

# Build for production
npm run build
```

## 🔒 Prinsip Keamanan

- Cloudflare Turnstile (anti-bot)
- Rate limiting per endpoint
- Input validation & HTML sanitization
- JWT authentication
- SSRF prevention untuk embed
- CSP headers

## 📐 Design Philosophy

- **Typography > Decoration** — Fokus pada keterbacaan
- **Mobile-first** — Nyaman digunakan satu tangan
- **Minimal & Clean** — UI yang menghilang
- **Text-first** — Tulisan adalah raja
- **No media bloat** — Hanya avatar & banner yang diizinkan
