import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Routes, Route, Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import BrandMark from './components/BrandMark.jsx';
import { ComposerModal } from './components/Composer.jsx';
import { initFingerprint } from './utils/fingerprint';
import KeyboardShortcutsModal from './components/KeyboardShortcutsModal.jsx';
import PlaygroundModal from './components/PlaygroundModal.jsx';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts.js';
import { IconSearch, IconArrowRight, IconFeather, IconHome, IconFolder, IconCompass } from './components/Icons.jsx';
import AccountPopover from './components/AccountPopover.jsx';
import NotificationPopover from './components/NotificationPopover.jsx';
import BackToTop from './components/BackToTop.jsx';
import { Skeleton, EmptyState, IconButton, Tooltips } from './components/UI.jsx';
import { ACCENT_PRESETS, applyAccentColor } from './utils/theme.js';
import { initPlayfulEffects } from './utils/effects.js';
import { pageEnter } from './utils/motion.js';
import { updateSeo } from './utils/seo.js';
import { useSnackbar } from './components/Snackbar.jsx';

const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const Feed = lazy(() => import('./pages/Feed.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const PostDetail = lazy(() => import('./pages/PostDetail.jsx'));
const TagPage = lazy(() => import('./pages/TagPage.jsx'));
const Explore = lazy(() => import('./pages/Explore.jsx'));
const Notifications = lazy(() => import('./pages/Notifications.jsx'));
const ModerationPanel = lazy(() => import('./pages/ModerationPanel.jsx'));
const FollowList = lazy(() => import('./pages/FollowList.jsx'));
const Bookmarks = lazy(() => import('./pages/Bookmarks.jsx'));
const BlockedUsers = lazy(() => import('./pages/BlockedUsers.jsx'));
const About = lazy(() => import('./pages/About.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const EmbedPost = lazy(() => import('./pages/EmbedPost.jsx'));
const Drafts = lazy(() => import('./pages/Drafts.jsx'));
const Files = lazy(() => import('./pages/Files.jsx'));

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Skeleton count={2} label="Memeriksa sesi"/>;
  if (!user) return <Navigate to="/login" replace/>;
  return children;
}
function Brand() {
  return (
    <Link to="/" className="auth-brand topbar-auth-brand" aria-label="IMPHGRAM — Beranda">
      <BrandMark size={34}/>
      <span>IMPHGRAM</span>
    </Link>
  );
}
export default function App() {
  const { user, logout, unreadCount, setUnreadCount } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [themeMode, setThemeMode] = useState(() => { const saved = localStorage.getItem('anomia_theme'); return ['light', 'dark', 'system'].includes(saved) ? saved : 'light'; });
  const [systemDark, setSystemDark] = useState(() => Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches));
  const theme = themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;
  const [accentIndex, setAccentIndex] = useState(() => { const saved = localStorage.getItem('anomia_accent_index'); const index = saved === null ? 1 : Number(saved); return index >= 0 && index < ACCENT_PRESETS.length ? index : 1; });
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [playgroundOpen, setPlaygroundOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerInitialContent, setComposerInitialContent] = useState('');
  const [composerInitialDraft, setComposerInitialDraft] = useState(null);
  const [installEvent, setInstallEvent] = useState(null);
  const [installDismissed, setInstallDismissed] = useState(() => sessionStorage.getItem('pwa_banner_dismissed') === '1');
  const searchRef = useRef(null);
  const mainRef = useRef(null);
  const pageRef = useRef(null);
  const firstRoute = useRef(true);
  const isEmbed = location.pathname.startsWith('/embed/');

  useEffect(() => { updateSeo(location); }, [location.pathname, location.search]);
  useEffect(() => {
    const onUpdateReady = (event) => {
      showSnackbar('Pembaruan IMPHGRAM siap dipasang.', {
        label: 'Perbarui',
        onClick: () => event.detail?.update?.(),
      }, 12000);
    };
    window.addEventListener('imphgram:update-ready', onUpdateReady);
    return () => window.removeEventListener('imphgram:update-ready', onUpdateReady);
  }, [showSnackbar]);
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return undefined;
    const onChange = (event) => setSystemDark(event.matches);
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, []);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('anomia_theme', themeMode);
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', theme === 'dark' ? '#1d211e' : '#f4f2eb'));
    applyAccentColor(ACCENT_PRESETS[accentIndex], theme);
  }, [theme, themeMode, accentIndex]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (firstRoute.current) firstRoute.current = false;
    else mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);
  useEffect(() => initPlayfulEffects(), []);
  useEffect(() => { pageEnter(pageRef.current); }, [location.pathname]);
  useEffect(() => {
    const onKey = (event) => { if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'p') { event.preventDefault(); setPlaygroundOpen((v) => !v); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    handleScroll(); window.addEventListener('scroll', handleScroll, { passive: true });
    const handleInstall = (event) => { event.preventDefault(); setInstallEvent(event); };
    window.addEventListener('beforeinstallprompt', handleInstall);
    initFingerprint();
    return () => { window.removeEventListener('scroll', handleScroll); window.removeEventListener('beforeinstallprompt', handleInstall); };
  }, []);
  const toggleTheme = () => setThemeMode(theme === 'dark' ? 'light' : 'dark');
  const setAccent = (index) => { setAccentIndex(index); localStorage.setItem('anomia_accent_index', index); };
  function openComposer(initialContent = '', draft = null) {
    if (!user) { navigate('/login'); return; }
    setComposerInitialContent(initialContent); setComposerInitialDraft(draft); setComposerOpen(true);
  }
  useEffect(() => {
    const handleOpen = (event) => openComposer(event.detail?.initialContent || '', event.detail?.draft || null);
    window.addEventListener('open-composer-modal', handleOpen);
    return () => window.removeEventListener('open-composer-modal', handleOpen);
  }, [user]);
  useEffect(() => {
    if (new URLSearchParams(location.search).get('compose') === 'true' && user) {
      openComposer(); navigate(location.pathname, { replace: true });
    }
  }, [user, location.search]);
  useKeyboardShortcuts({ onOpenComposer: () => openComposer(), onToggleTheme: toggleTheme, onShowShortcuts: () => setShortcutsOpen(true), onSearch: () => { if (window.innerWidth < 900) navigate('/explore'); else searchRef.current?.focus(); }, isLoggedIn: !!user, suspended: composerOpen || shortcutsOpen || playgroundOpen });
  const routes = <Routes>
    <Route path="/" element={<Feed/>}/>
    <Route path="/explore" element={<Explore/>}/>
    <Route path="/files" element={<RequireAuth><Files/></RequireAuth>}/>
    <Route path="/login" element={<Login/>}/>
    <Route path="/register" element={<Register/>}/>
    <Route path="/u/:username" element={<Profile/>}/>
    <Route path="/u/:username/followers" element={<FollowList type="followers"/>}/>
    <Route path="/u/:username/following" element={<FollowList type="following"/>}/>
    <Route path="/p/:id" element={<PostDetail/>}/>
    <Route path="/tag/:slug" element={<TagPage/>}/>
    <Route path="/notifications" element={<RequireAuth><Notifications/></RequireAuth>}/>
    <Route path="/admin" element={<RequireAuth><ModerationPanel/></RequireAuth>}/>
    <Route path="/moderation" element={<RequireAuth><ModerationPanel/></RequireAuth>}/>
    <Route path="/bookmarks" element={<RequireAuth><Bookmarks/></RequireAuth>}/>
    <Route path="/settings/blocked" element={<RequireAuth><BlockedUsers/></RequireAuth>}/>
    <Route path="/about" element={<About/>}/>
    <Route path="/drafts" element={<RequireAuth><Drafts/></RequireAuth>}/>
    <Route path="/settings" element={<RequireAuth><Settings theme={theme} themeMode={themeMode} setThemeMode={setThemeMode} toggleTheme={toggleTheme} accentIndex={accentIndex} setAccent={setAccent} presets={ACCENT_PRESETS} onOpenShortcuts={() => setShortcutsOpen(true)} onOpenPlayground={() => setPlaygroundOpen(true)}/></RequireAuth>}/>
    <Route path="/embed/:id" element={<EmbedPost/>}/>
    <Route path="*" element={<EmptyState icon={IconSearch} title="Sepertinya kita tersesat" action={<Link to="/" className="btn-filled">Kembali ke beranda <IconArrowRight size={15}/></Link>}>Halaman ini tidak tersedia atau sudah dipindahkan.</EmptyState>}/>
  </Routes>;
  if (isEmbed) return <main className="embed-shell"><Suspense fallback={<Skeleton label="Memuat postingan"/>}>{routes}</Suspense></main>;
  return <div className={`app-layout ${['/login', '/register'].includes(location.pathname) ? 'is-auth' : ''}`}>
    <a className="skip-link" href="#main-content">Lewati ke konten utama</a>
    <header className={`top-bar imphgram-topbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="top-bar-brand"><Brand/><span className="brand-tagline">Ngobrol. Berbagi. Terhubung.</span></div>
      <nav className="top-primary-nav" aria-label="Navigasi utama">
        {[
          { to: '/', label: 'Diskusi', Icon: IconHome, active: location.pathname === '/' },
          { to: '/files', label: 'Berkas', Icon: IconFolder, active: location.pathname === '/files' },
          { to: '/explore', label: 'Komunitas', Icon: IconCompass, active: location.pathname === '/explore' || location.pathname.startsWith('/tag/') },
        ].map(({ to, label, Icon, active }) => <Link key={to} to={to} className={`top-primary-link ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}><Icon size={18}/><span>{label}</span></Link>)}
      </nav>
      <form className="global-search" role="search" onSubmit={(event) => { event.preventDefault(); const query = new FormData(event.currentTarget).get('q'); navigate(`/explore?q=${encodeURIComponent(query || '')}`); }}>
        <IconSearch size={15}/><button type="button" className="global-search-toggle" aria-label="Fokus pencarian" onClick={() => searchRef.current?.focus()}><IconSearch size={15}/></button><input ref={searchRef} name="q" type="search" placeholder="Cari diskusi atau anggota…" aria-label="Cari di IMPHGRAM" autoComplete="off"/><kbd>/</kbd>
      </form>
      <div className="top-bar-actions">
        {user ? <>
          <NotificationPopover user={user} unreadCount={unreadCount} onUnreadCountChange={setUnreadCount}/>
          <AccountPopover user={user} onLogout={() => { logout(); navigate('/login'); }}/>
        </> : <Link to="/login" className="btn-tonal small">Masuk <IconArrowRight size={13}/></Link>}
      </div>
    </header>
    <nav className="mobile-primary-nav" aria-label="Navigasi utama">
      {[
        { to: '/', label: 'Diskusi', Icon: IconHome, active: location.pathname === '/' },
        { to: '/files', label: 'Berkas', Icon: IconFolder, active: location.pathname === '/files' },
        { to: '/explore', label: 'Komunitas', Icon: IconCompass, active: location.pathname === '/explore' || location.pathname.startsWith('/tag/') },
      ].map(({ to, label, Icon, active }) => <Link key={to} to={to} className={`top-primary-link ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}><Icon size={18}/><span>{label}</span></Link>)}
    </nav>
    <div className="app-body imphgram-app-body">
      <main ref={mainRef} className="container" id="main-content" tabIndex={-1}><Suspense fallback={<Skeleton count={3}/>}><div className="page-transition" ref={pageRef} key={location.pathname}>{routes}</div></Suspense></main>
    </div>
    <BackToTop/>
    {user && <ComposerModal isOpen={composerOpen} initialContent={composerInitialContent} initialDraft={composerInitialDraft} onClose={() => { setComposerOpen(false); setComposerInitialContent(''); setComposerInitialDraft(null); }}/>} 
    <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)}/>
    <PlaygroundModal open={playgroundOpen} onClose={() => setPlaygroundOpen(false)} theme={theme} themeMode={themeMode} setThemeMode={setThemeMode} toggleTheme={toggleTheme} accentIndex={accentIndex} setAccent={setAccent} presets={ACCENT_PRESETS}/>
    {installEvent && !installDismissed && <aside className="pwa-install-banner" aria-label="Pasang aplikasi"><IconFeather size={24}/><div className="pwa-install-text"><strong>IMPHGRAM, lebih dekat.</strong><span>Pasang untuk akses dari layar utama.</span></div><button className="btn-filled small" onClick={async () => { await installEvent.prompt(); const choice = await installEvent.userChoice; if (choice.outcome === 'accepted') { setInstallEvent(null); setInstallDismissed(true); } }}>Pasang</button><IconButton label="Tutup ajakan pemasangan" onClick={() => { setInstallDismissed(true); sessionStorage.setItem('pwa_banner_dismissed', '1'); }}><IconClose size={15}/></IconButton></aside>}
    <Tooltips/>
  </div>;
}
