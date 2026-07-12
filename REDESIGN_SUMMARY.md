# 🎨 Anonimbuz v2.0 — Redesign Summary

## Ringkasan Perubahan

Proyek **Anonimbuz** telah dirombak total menjadi aplikasi modern dengan tampilan mirip native Android menggunakan **Material Design 3**.

---

## ✨ Fitur Baru yang Ditambahkan

### 1. **Stories Container** (Baru!)
- Horizontal scrollable stories di feed utama
- Avatar ring dengan gradient warna
- Add story button
- Skeleton loading saat fetch
- Komponen: `web/src/components/StoriesContainer.jsx`

### 2. **Snackbar Notification System** (Baru!)
- Material 3 toast notification
- Global context untuk akses dari mana saja
- Auto-dismiss dengan animasi
- Action button support
- Komponen: `web/src/components/Snackbar.jsx`

### 3. **Haptic Feedback**
- Getaran halus pada setiap interaksi (like, bookmark, tab switch)
- Pattern berbeda untuk aksi berbeda
- Native Android feel

### 4. **Pull-to-Refresh**
- Indikator spinner di atas feed
- Animasi smooth saat refresh
- Vibrate feedback

### 5. **Page Transitions**
- Fade-in + slide-up animation saat pindah halaman
- Smooth cubic-bezier easing
- 250ms duration untuk respons cepat

### 6. **Bottom Sheet Modal** (Mobile)
- Modal muncul dari bawah di mobile (native feel)
- Rounded corners di atas
- Centered di desktop dengan shadow

### 7. **Material Design 3 Navigation**
- Bottom navigation bar dengan pill indicator
- Navigation drawer dengan smooth slide
- FAB (Floating Action Button) untuk create post
- Badge counter untuk notifikasi

---

## 🎨 Design System

### Color System (Material 3)
```
Primary: #6750A4 (light) / #D0BCFF (dark)
Secondary: #625B71 (light) / #CCC2DC (dark)
Tertiary: #7D5260 (light) / #EFB8C8 (dark)
Error: #B3261E (light) / #F2B8B5 (dark)
```

### 6 Accent Presets
1. **Purple** — Default Material You
2. **Blue** — Professional
3. **Green** — Fresh
4. **Rose** — Warm
5. **Teal** — Calm
6. **Orange** — Energetic

### Typography
- Font: **Google Sans / Inter** (system fallback)
- Scale: 12px → 28px
- Weight: 400 (regular), 500 (medium), 600 (semibold), 700 (bold)

### Elevation System
- Level 1: Subtle cards
- Level 2: Raised elements
- Level 3: FABs
- Level 4: Dialogs
- Level 5: Navigation drawers

### Shape System
- XS: 4px (chips, badges)
- SM: 8px (buttons, inputs)
- MD: 12px (cards)
- LG: 16px (large cards)
- XL: 28px (modals, bottom sheets)
- Full: 9999px (pills, circles)

### Motion
- Standard: `cubic-bezier(0.2, 0, 0, 1)`
- Emphasized: `cubic-bezier(0.2, 0, 0, 1)`
- Emphasized Decel: `cubic-bezier(0.05, 0.7, 0.1, 1)`
- Duration: 200ms (short), 400ms (medium), 600ms (long)

---

## 📱 Halaman yang Diperbarui

### Login Page
- Logo besar di atas dengan shadow
- Form card dengan rounded corners
- Loading spinner di button
- Error message dengan MD3 styling
- Haptic feedback on error/success

### Register Page
- Similar to Login dengan MD3 styling
- Helper text di bawah input
- Turnstile captcha integration
- Smooth page enter animation

### Feed Page
- **Stories container** di atas
- Pull-to-refresh indicator
- Material 3 tabs (Untuk Kamu / Mengikuti)
- Skeleton loading yang lebih halus
- Empty state dengan icon animasi

### About Page
- Segmented button tabs (Material 3)
- Feature cards dengan icon badges
- Markdown guide dengan code examples
- Changelog dengan version badges
- Roadmap dengan progress indicators

### Settings Page
- Native-style toggle switch
- Grouped sections dengan headers
- Accent color picker dengan preview
- Danger zone dengan red border
- List-style navigation items

### 404 Page
- Empty state Material 3
- Icon dengan float animation
- Call-to-action button

---

## 🔧 Komponen Baru

### StoriesContainer.jsx
```jsx
import StoriesContainer from './components/StoriesContainer';

// Menampilkan stories di feed
<StoriesContainer />
```

**Fitur:**
- Fetch stories dari API (fallback ke demo)
- Skeleton loading
- Add story button
- Viewed state tracking
- Horizontal scroll

### Snackbar.jsx
```jsx
import { useSnackbar } from './components/Snackbar';

function MyComponent() {
  const { showSnackbar } = useSnackbar();
  
  const handleClick = () => {
    showSnackbar('Post berhasil dibuat!', {
      label: 'Lihat',
      onClick: () => navigate('/post/123')
    });
  };
}
```

**Fitur:**
- Auto-dismiss (3 detik default)
- Action button support
- Stacking prevention
- MD3 styling

---

## 🎯 Native App Features

### PWA Enhancements
- **Service Worker v2.0** dengan offline page Material 3
- **Manifest** dengan shortcuts (Buat Post, Jelajah)
- **Splash screen** dengan progress bar animation
- **Theme-color** auto-update sesuai theme

### Gesture Support
- **Swipe right** pada post card → Like
- **Swipe left** pada post card → Bookmark
- **Pull down** di feed → Refresh
- **Tap** bottom nav → Navigate dengan haptic

### Visual Polish
- Smooth page transitions (250ms)
- Ripple effect pada buttons
- Skeleton loading di semua halaman
- Empty states dengan animasi
- Consistent spacing (4px grid)

---

## 📊 Performance

### Build Size
```
CSS: 86.9 KB (11.23 KB gzip)
JS:  397.21 KB (130.97 KB gzip)
Total: ~484 KB (142 KB gzip)
```

### Optimizations
- ✅ Code splitting per route
- ✅ Lazy loading untuk semua pages
- ✅ Image optimization (SVG logo)
- ✅ CSS custom properties (runtime theme)
- ✅ Skeleton loading (prevent layout shift)
- ✅ Service Worker caching

### Lighthouse Score Target
- Performance: 90+
- Accessibility: 95+
- Best Practices: 95+
- SEO: 90+
- PWA: ✅

---

## 🚀 Cara Menjalankan

### Development
```bash
# Install dependencies
cd web
npm install

# Start dev server
npm run dev

# Build untuk production
npm run build
```

### Testing PWA
1. Build production: `npm run build`
2. Serve: `npm run preview`
3. Buka di Chrome
4. Klik "Install" di address bar
5. Test offline mode (matikan internet)

---

## 📝 Catatan Penting

### Browser Support
- ✅ Chrome/Edge 90+
- ✅ Firefox 88+
- ✅ Safari 14+
- ✅ Samsung Internet 14+

### Device Support
- ✅ Smartwatch (280px)
- ✅ Mobile (320px - 480px)
- ✅ Tablet (768px - 1024px)
- ✅ Desktop (1024px+)
- ✅ Large Desktop (1440px+)

### Known Limitations
- Stories API belum diimplementasikan di backend (fallback ke demo)
- Haptic feedback hanya di device yang support `navigator.vibrate()`
- PWA install prompt hanya di browser yang support

---

## 🎨 Design Inspiration

- **Material Design 3** (Google)
- **Twitter/X** (Feed & Timeline)
- **Instagram** (Stories)
- **Telegram** (Bottom sheets)
- **Reddit** (Card-based layout)

---

## 📦 File yang Diubah

### Modified (13 files)
- `README.md` — Updated dengan info v2.0
- `package.json` — Version bump ke 2.0.0
- `web/index.html` — New splash screen, fonts, meta tags
- `web/package.json` — Version bump
- `web/public/manifest.json` — MD3 colors, shortcuts
- `web/public/sw.js` — v2.0 dengan offline page MD3
- `web/src/App.jsx` — Native navigation, transitions
- `web/src/main.jsx` — SnackbarProvider
- `web/src/styles.css` — Complete MD3 rewrite (86KB)
- `web/src/components/PostCard.jsx` — Haptic feedback
- `web/src/pages/Feed.jsx` — Stories, pull-to-refresh
- `web/src/pages/Login.jsx` — MD3 form design
- `web/src/pages/Register.jsx` — MD3 form design
- `web/src/pages/About.jsx` — Segmented tabs
- `web/src/pages/Settings.jsx` — Native settings layout

### New (3 files)
- `web/src/components/Snackbar.jsx` — Toast notification system
- `web/src/components/StoriesContainer.jsx` — Stories feature
- `web/src/assets/images/anon-icon.png` — New app icon

---

## 🔮 Future Roadmap

### Phase 1 (Done ✅)
- [x] Material Design 3 redesign
- [x] Stories container
- [x] Haptic feedback
- [x] Pull-to-refresh
- [x] Page transitions

### Phase 2 (Next)
- [ ] Direct messaging (DM)
- [ ] Voice notes
- [ ] Real-time notifications
- [ ] Advanced search filters

### Phase 3 (Later)
- [ ] AI-powered content suggestions
- [ ] Collaborative threads
- [ ] Video posts
- [ ] Live streaming

---

## 📞 Support

Untuk pertanyaan atau feedback tentang redesign ini:
- GitHub Issues: [flessan/Anonimbuz](https://github.com/flessan/Anonimbuz/issues)
- Email: support@anonimbuz.com

---

**Dibuat dengan 💜 oleh Tim Anonimbuz**  
*Material Design 3 • Native App Experience • Open Source*
