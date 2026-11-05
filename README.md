# Anonimbuz — Platform Menulis & Berdiskusi

**Text-first social platform.** Dibangun untuk membaca, menulis, berdiskusi, dan berbagi ide melalui tulisan.

> "Tulisan adalah produk utama. Media hanya memperkaya konteks."

## ✨ Fitur Utama

- 📝 **Rich Text Editor** — Bold, italic, code, link, gambar, GIF, emoji, drag & drop
- 💬 **Komentar Berlapis** — Diskusi bertingkat, reaksi pada komentar dan balasan
- 📊 **Polling** — Jajak pendapat dengan hasil langsung dan batas waktu
- 😄 **15 Reactions** — 7 reaksi inti (👍 ❤️ 🫂 😂 😮 😢 😡) + 8 reaksi tambahan, lengkap dengan "siapa yang bereaksi"
- 🖼️ **Galeri Media** — Semua unggahan di satu tempat, dengan pemakaian penyimpanan
- 🔁 **Migrasi Cloudinary** — Aset lama dipindahkan ke Telegraph Cloud tanpa merusak URL lama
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
| **Media** | Telegraph Cloud (all new profile and post image uploads) |
| **GIF** | Telegraph Cloud (uploaded GIF files) |
| **Security** | Cloudflare Turnstile |
| **Design** | Material You (M3 Design System) |

## 🏗️ Arsitektur

```
Anonimbuz/
├── functions/api/       # Backend Hono
│   ├── [[route]].js     # Main router
│   ├── middleware/       # Auth, rate limiting, security
│   ├── routes/          # API endpoints, including authenticated media uploads
│   └── services/        # Business logic and Telegraph Cloud media adapter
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

# Apply production migrations (run once for an existing database)
npm run prisma:migrate:deploy

# Build for production
npm run build

# Tests, syntax check and build in one go
npm run verify
npm test            # unit + API + component tests (Vitest)
```

## ✅ Testing

`npm test` menjalankan tiga lapis pengujian tanpa membutuhkan database:

| Suite | What it covers |
|---|---|
| `tests/migrations.test.js` | Every `prisma/migrations/*/migration.sql` replayed against a real in-process PostgreSQL (PGlite) — tables, columns, enums and indexes |
| `tests/api.test.js`, `tests/admin.test.js`, `tests/feed.test.js`, `tests/reactions.test.js` | The real Hono app with an in-memory Prisma double: auth, posts, comments, reactions, polls, bookmarks, blocks, notifications, moderation, media, feed and search |
| `tests/components/ui.test.jsx` | React components rendered in jsdom (reaction picker, poll card, media grid + lightbox, comment threading) |
| `tests/format.test.js`, `tests/media-utils.test.js` | Pure helpers (formatting, markdown media extraction, URL classification) |

`node scripts/check-syntax.mjs` runs `node --check` on every backend module and
parses every JSX file with esbuild, so CI fails on a broken component before the
full production build runs.

`npm run build` runs `prisma migrate deploy` before generating the client. This is
intentional: Cloudflare Pages does not run Prisma migrations automatically, and
deploying the API without them causes errors such as `Post.scheduleAt does not
exist` or `Draft does not exist`. Make sure `DATABASE_URL` is configured as a
Cloudflare Pages **build-time** and **production** environment variable. Do not
use `prisma db push` for the production database.

For an existing production database, the migration history must be present before
building. Run `npm run prisma:migrate:deploy` locally with the same production
`DATABASE_URL` (or trigger a Pages build after configuring it), then verify
`/api/health/db` returns `schema: "current"`.

## Media Storage: Telegraph Cloud

All **new uploads** are stored in Telegraph Cloud. Anonimbuz keeps media credentials on the Cloudflare Pages server and never sends a Telegraph API key to the browser.

The integration currently covers:
- Profile avatars and banners.
- Images and animated GIFs attached to posts, comments, and threaded replies.
- JPEG, PNG, WebP, GIF, and AVIF uploads.
- Up to 4 images per upload selection, with a 5 MiB limit per file.

Configure these variables in **Cloudflare Pages → Settings → Environment variables** for both Production and Preview:

| Variable | Example / purpose |
|---|---|
| `TELEGRAPH_CLOUD_BASE_URL` | `https://telestorage.pages.dev` — your Telegraph Cloud deployment origin |
| `TELEGRAPH_CLOUD_PROJECT_ID` | The project ID belonging to the same Telegraph Cloud project as the API key |
| `TELEGRAPH_CLOUD_BUCKET` | `media` |
| `TELEGRAPH_CLOUD_API_KEY` | A Telegraph Cloud Developer API key with `storage:write` scope; store it as a secret |

The key's project is the authority boundary for uploads. Do not accept a project ID, bucket, or object key from the browser as authorization input. The server generates object keys and public links using its own configuration.

Telegraph Cloud must have its own Telegram and KV bindings configured. Anonimbuz uses the project-scoped object API and the public read-only `/p/:projectId/:bucket/:key` delivery route. It does not use the legacy `/upload` endpoint or expose Telegram identifiers.

The application deliberately caps files at 5 MiB even though Telegraph Cloud has a higher configurable object ceiling. This keeps uploads bounded for Cloudflare Pages Functions and the Telegram-backed object engine.

Existing media URLs already saved in user profiles or post content are not rewritten by this change. Existing Cloudinary URLs continue to render; after a user changes their avatar/banner or uploads new post media, the new asset is stored in Telegraph Cloud. The Cloudinary credentials are no longer needed for new profile uploads.

## 🧭 Layout & Navigasi

Rails tiga kolom yang tetap terasa seperti platform sosial:

- **Rail kiri** — identitas anggota, tombol buat post, grup kanal (Jelajahi / Ruang Saya),
  dan footer pengaturan/tema/keluar. Di layar kecil rail menjadi drawer.
- **Kolom tengah** — feed dengan tab (Untuk kamu / Mengikuti / Terbaru), stories rail
  "aktif hari ini" yang berasal dari `GET /api/feed/stories`, dan kartu post yang sama
  di semua halaman.
- **Rail kanan** — trending, tag populer, dan saran pengguna.

Semua ikon reaksi memakai vektor (crisp di segala ukuran), animasi menghormati
`prefers-reduced-motion`, setiap kontrol punya label aksesibel, dan navigasi keyboard
memakai skip link, `aria-current`, serta focus ring yang konsisten.

## 🔒 Prinsip Keamanan

- Cloudflare Turnstile (anti-bot)
- Rate limiting per endpoint
- Input validation & HTML sanitization
- JWT authentication
- SSRF prevention untuk embed
- CSP ketat lewat `web/public/_headers` (img/frame/connect dibatasi ke Telegraph Cloud, Cloudinary lama, dan Turnstile; `/embed/*` tetap bisa di-iframe)

## 📐 Design Philosophy

- **Typography > Decoration** — Fokus pada keterbacaan
- **Mobile-first** — Nyaman digunakan satu tangan
- **Minimal & Clean** — UI yang menghilang
- **Text-first** — Tulisan adalah raja
- **Telegraph-first media** — Avatar, banner, dan gambar/GIF postingan tersimpan melalui Telegraph Cloud
