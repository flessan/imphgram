const SITE_ORIGIN = 'https://anon.thio.qzz.io';
const DEFAULT_TITLE = 'Anonimbuz — Platform Menulis & Berdiskusi';
const DEFAULT_DESCRIPTION = 'Anonimbuz adalah platform sosial berbasis teks untuk membaca, menulis, menemukan ide, dan berdiskusi dengan komunitas.';

function setMeta(selector, attribute, key, content) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function setCanonical(url) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = url;
}

export function updateSeo(location) {
  const pathname = location.pathname || '/';
  const params = new URLSearchParams(location.search || '');
  const segments = pathname.split('/').filter(Boolean).map((part) => {
    try { return decodeURIComponent(part); } catch { return part; }
  });
  const [section, value, subroute] = segments;
  const querySearch = section === 'explore' && Boolean(params.get('q')?.trim());
  let title = DEFAULT_TITLE;
  let description = DEFAULT_DESCRIPTION;
  let indexable = false;
  let type = 'website';

  if (pathname === '/explore' && !querySearch) {
    const tab = params.get('tab');
    const labels = { trending: 'Tulisan Trending', accounts: 'Temukan Anggota', tags: 'Jelajahi Tag' };
    title = tab && labels[tab] ? `${labels[tab]} | Anonimbuz` : 'Jelajahi Tulisan & Ide | Anonimbuz';
    description = 'Temukan tulisan, topik populer, dan sudut pandang baru dari komunitas Anonimbuz.';
    indexable = !tab || Object.hasOwn(labels, tab);
  } else if (pathname === '/about') {
    title = 'Tentang Anonimbuz | Platform Menulis & Berdiskusi';
    description = 'Kenali Anonimbuz, platform sosial text-first untuk berbagi tulisan, berdiskusi, dan menemukan perspektif baru.';
    indexable = true;
  } else if (section === 'tag' && value && segments.length === 2) {
    title = `Tulisan tentang #${value} | Anonimbuz`;
    description = `Jelajahi tulisan dan diskusi komunitas Anonimbuz dengan tagar #${value}.`;
    indexable = true;
  } else if (section === 'u' && value && segments.length === 2) {
    title = `Profil @${value} | Anonimbuz`;
    description = `Lihat profil publik, tulisan, dan aktivitas @${value} di Anonimbuz.`;
    indexable = true;
  } else if (section === 'p' && value && segments.length === 2) {
    title = `Diskusi komunitas | Anonimbuz`;
    description = 'Baca tulisan dan ikuti percakapan komunitas di Anonimbuz.';
    indexable = true;
    type = 'article';
  } else if (section === 'embed' && value) {
    title = 'Postingan Anonimbuz';
    description = 'Lihat postingan publik dari Anonimbuz.';
  } else if (section === 'u' && value && ['followers', 'following'].includes(subroute)) {
    title = `Pengikut @${value} | Anonimbuz`;
  } else if (section === 'explore' && querySearch) {
    title = 'Hasil pencarian | Anonimbuz';
    description = 'Hasil pencarian tulisan dan topik di Anonimbuz.';
  } else if (['/', '/login', '/register', '/notifications', '/settings', '/settings/blocked', '/bookmarks', '/drafts', '/admin', '/moderation'].includes(pathname)) {
    title = pathname === '/login' ? 'Masuk | Anonimbuz' : pathname === '/register' ? 'Buat Akun | Anonimbuz' : DEFAULT_TITLE;
  }

  const canonical = new URL(pathname, SITE_ORIGIN).href;
  document.title = title;
  setCanonical(canonical);
  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta('meta[name="robots"]', 'name', 'robots', indexable ? 'index,follow,max-image-preview:large' : 'noindex,follow');
  setMeta('meta[property="og:type"]', 'property', 'og:type', type);
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonical);
  setMeta('meta[property="og:title"]', 'property', 'og:title', title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta('meta[property="og:site_name"]', 'property', 'og:site_name', 'Anonimbuz');
  setMeta('meta[property="og:locale"]', 'property', 'og:locale', 'id_ID');
  setMeta('meta[property="og:image"]', 'property', 'og:image', `${SITE_ORIGIN}/anon-icon.png`);
  setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary');
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', `${SITE_ORIGIN}/anon-icon.png`);
}
