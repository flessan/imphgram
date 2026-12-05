# IMPHGRAM

**Ruang komunitas untuk ngobrol, berdiskusi, dan berbagi dokumen.**

IMPHGRAM adalah proyek komunitas independen yang berfokus pada komunikasi yang mudah dan berbagi berkas antaranggota. Layanan ini dirancang untuk tetap **100% gratis bagi komunitas**. Tidak ada paket premium atau paywall; batas penggunaan wajar dapat diterapkan agar layanan tetap sehat dan berkelanjutan.

> Ngobrol. Berbagi. Terhubung.

## Tentang IMPHNEN

IMPHGRAM **tidak berafiliasi, tidak dikelola, tidak disponsori, dan tidak didukung secara resmi oleh IMPHNEN**. Nama dan pengalaman produk ini mengambil referensi dari komunitas serta desain [imphnen.dev](https://imphnen.dev), kemudian dikembangkan sebagai proyek independen. IMPHGRAM bukan produk resmi IMPHNEN.

## Arah produk

Prinsip utamanya sederhana: komunikasi lebih dulu, dokumen menyatu dengan percakapan.

- **Diskusi komunitas** — timeline publik, postingan, komentar, balasan, dan reaksi.
- **Percakapan langsung** — komunikasi antaranggota tanpa alur yang berbelit. Fitur DM masih dalam tahap perencanaan.
- **Berbagi dokumen** — kirim PDF, arsip, dan berkas lain melalui percakapan atau tautan. Dukungan dokumen umum masih dalam pengembangan.
- **Profil dan identitas** — profil anggota, aktivitas, dan pengaturan privasi.
- **Moderasi komunitas** — pelaporan, blokir, dan alat moderasi untuk menjaga ruang tetap nyaman.

## Status implementasi

Rework ini mempertahankan fondasi Anonimbuz yang sudah ada. Fitur yang tersedia mencakup akun pengguna, feed diskusi, komentar bertingkat, reaksi, notifikasi, bookmark, profil, moderasi, unggahan gambar, dan berbagi file umum.

**Direct message pribadi belum tersedia.** Halaman Berkas sudah memiliki uploader dan perpustakaan file. Composer diskusi mendukung lampiran gambar maupun berkas umum, termasuk `.bin`, tanpa batas jumlah lampiran per postingan.

Semua kredensial penyimpanan tetap berada di backend. File umum dibatasi 10 MiB per berkas agar upload tetap stabil; format yang tidak dikenali disimpan dan disajikan sebagai `application/octet-stream`, bukan dijalankan sebagai konten aktif. Konten lama yang menyimpan gambar dalam Markdown tetap didukung.

Penyedia penyimpanan dokumen akan dipisahkan melalui adapter di sisi backend. API provider tidak boleh dipanggil langsung dari browser dan kredensial tidak boleh dikirim ke frontend. Dukungan kedaluwarsa hanya boleh ditampilkan setelah penghapusan dari provider benar-benar dapat dijamin.

## Prinsip UI/UX

- **Simple, not generic:** tidak menggunakan pola dashboard SaaS, grafik aktivitas, atau widget dekoratif yang tidak membantu.
- **Communication first:** diskusi, balasan, dan pesan menjadi pusat pengalaman.
- **Documents belong in context:** dokumen nantinya dapat dikirim di dalam percakapan atau dibagikan lewat tautan.
- **Clear actions:** pengguna selalu tahu cara memulai diskusi atau membagikan sesuatu.
- **Mobile-first:** alur utama nyaman digunakan dari ponsel; tidak ada sidebar permanen di mobile.
- **Independent identity:** mengambil inspirasi pengalaman komunitas, bukan menyalin logo atau aset identitas resmi pihak lain.
- **Accessible motion:** animasi ringan dan menghormati `prefers-reduced-motion`.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Cloudflare Pages |
| API | Hono on Cloudflare Pages Functions |
| Database | Neon PostgreSQL |
| ORM | Prisma |
| Image and file storage | Telegraph Cloud |
| Security | Cloudflare Turnstile, JWT auth, rate limiting, validation |

## Architecture

```text
Anonimbuz/
├── functions/api/       # Hono API and edge middleware
│   ├── middleware/      # Auth, rate limiting, security checks
│   ├── routes/          # Auth, posts, comments, media, moderation, etc.
│   ├── services/        # Telegraph Cloud image and generic file adapter
│   └── lib/             # Validation, serialization, privacy helpers
├── web/                 # React + Vite application
│   └── src/
│       ├── pages/       # Application routes
│       ├── components/  # Reusable interface components
│       ├── hooks/       # Client hooks
│       └── utils/       # API, formatting, motion, and theme helpers
└── prisma/              # PostgreSQL schema and migrations
```

## Google Sign-In with Neon Auth

Google sign-in is provided by Managed Neon Auth. IMPHGRAM keeps its own `User.id` as the application identity so existing posts, comments, follows, notifications, and other relations remain intact.

Configure these variables in Cloudflare Pages:

| Variable | Where | Purpose |
|---|---|---|
| `VITE_NEON_AUTH_URL` | Build environment | Neon Auth base URL used by the React client |
| `NEON_AUTH_BASE_URL` | Pages Functions runtime | Expected JWT issuer when verifying Neon Auth tokens |
| `NEON_AUTH_JWKS_URL` | Pages Functions runtime | Public JWKS endpoint used to verify EdDSA session tokens |
| `JWT_SECRET` | Pages Functions runtime | Retained for existing username/password sessions during migration |

Use the URLs shown by Neon for the production branch. Do not place Google's OAuth Client Secret in Cloudflare Pages, frontend variables, or GitHub; the secret belongs only in Neon Auth's Google provider configuration. The public `VITE_NEON_AUTH_URL` is not a secret.

The app supports two sign-in paths during the transition:

- Existing members can keep signing in with username and password. From **Pengaturan → Akun**, they can explicitly connect Google to their current IMPHGRAM account.
- New Google users choose an IMPHGRAM username during profile setup. Google email and profile name are not copied into public profile fields, and accounts are never auto-linked by matching email addresses.

The migration adds only a nullable, unique `User.neonAuthId` column. It does not rewrite local user IDs or existing relations. The production build runs `prisma migrate deploy`; deploy only after the updated application and environment variables are ready.

Add the production origin (and local development origin when needed) to the branch's Neon Auth trusted domains. Keep the existing password login enabled until Google sign-in and account linking have been tested in production.

## Development

Install dependencies:

```bash
npm install
npm install --prefix web
```

Run the frontend:

```bash
npm run dev --prefix web
```

Run the Cloudflare Pages Functions backend locally:

```bash
npx wrangler pages dev --port 3000
```

Build only the frontend:

```bash
npm run build --prefix web
```

Run the complete verification suite:

```bash
npm run verify
npm test
```

### Production database

The root `npm run build` uses `CF_PAGES_BRANCH` to apply migrations only when Cloudflare Pages builds the configured production branch (default: `main`). Preview branch builds and ordinary local builds skip database migrations, so a preview cannot accidentally mutate the production schema.

Set the Cloudflare Pages project build command to `npm run build` at the repository root. Configure `DATABASE_URL` for both the build and Pages Functions runtime. For an intentional manual production build, use:

```bash
npm run build:production
```

Or apply migrations explicitly with `npm run prisma:migrate:deploy`. Verify that `/api/health/db` reports `schema: "current"`. Do not use `prisma db push` against the production database.

### Tests

`npm test` runs the unit, API, migration, and component suites:

- Migration tests replay `prisma/migrations/*/migration.sql` against PGlite.
- API tests cover authentication, posts, comments, reactions, polls, bookmarks, blocks, notifications, moderation, media, feed, and search.
- Component tests cover shared UI, reaction picker, polls, media grid, lightbox, and comment threading.
- Utility tests cover formatting, media helpers, and URL handling.

`node scripts/check-syntax.mjs` checks backend JavaScript and parses JSX before the production build.

## Media and file storage: Telegraph Cloud

All new image and file uploads are handled by server-side Telegraph Cloud adapters. Storage credentials stay in Cloudflare Pages Functions and must never be sent to the browser.

The current integration supports:

- Profile avatars and banners.
- Images and animated GIFs attached to posts, comments, and replies.
- General files of any extension, including `.bin`, attached to discussions or uploaded to Berkas.
- Known image, PDF, ZIP, gzip, and RAR signatures receive a suitable passive content type; unknown types remain `application/octet-stream`.
- Profile avatars and banners retain smaller image-specific limits.
- The chat composer and Berkas library accept any file extension, including `.bin`, without a fixed attachment-count limit.
- General files are limited to 10 MiB per file; unknown or executable-like formats are served as `application/octet-stream` rather than inline HTML.

Configure these variables in Cloudflare Pages for both Production and Preview:

| Variable | Purpose |
|---|---|
| `TELEGRAPH_CLOUD_BASE_URL` | Telegraph Cloud deployment origin, e.g. `https://telestorage.pages.dev` |
| `TELEGRAPH_CLOUD_PROJECT_ID` | ID of the project that owns the API key |
| `TELEGRAPH_CLOUD_BUCKET` | Storage bucket, usually `media` |
| `TELEGRAPH_CLOUD_API_KEY` | Secret API key with `storage:write` scope |

Telegraph Cloud also needs its own Telegram and KV bindings. The server generates object keys and public links. Never accept a project ID, bucket, or object key from the browser as an authorization input.

Existing media URLs are not rewritten. Previously stored Cloudinary URLs continue to render, while new image and file uploads use Telegraph Cloud.

## Community map attribution

The GeoJSON province boundaries used by the member map are based on **Indonesia GeoJSON & TopoJSON Maps (38 Provinces)** by [denyherianto](https://github.com/denyherianto/indonesia-geojson-topojson-maps-with-38-provinces), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Province counts are aggregate totals only; member identity and precise location are not exposed.

## Security

- Cloudflare Turnstile for bot protection.
- JWT-based authentication.
- Per-endpoint rate limiting.
- Input validation and HTML sanitization.
- SSRF prevention for link embeds.
- Content Security Policy configured through `web/public/_headers`.

## Roadmap

1. **Community foundation:** simplify navigation, add the dynamic homepage, and establish the independent IMPHGRAM identity.
2. **Direct conversations:** private one-to-one messages, conversation list, unread state, and safe message delivery.
3. **File collaboration:** richer document previews, optional sharing controls, access management, and provider-side deletion tools.
4. **Community spaces:** optional topic-based rooms and better document discovery.

The roadmap does not imply that unfinished features are already available.

## License

See [LICENSE](LICENSE).
