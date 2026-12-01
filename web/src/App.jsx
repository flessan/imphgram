import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Routes, Route, Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import BrandMark from './components/BrandMark.jsx';
import { ComposerModal } from './components/Composer.jsx';
import { initFingerprint } from './utils/fingerprint';
import KeyboardShortcutsModal from './components/KeyboardShortcutsModal.jsx';
import PlaygroundModal from './components/PlaygroundModal.jsx';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts.js';
import { IconHome, IconSearch, IconNotification, IconProfile, IconTheme, IconShield, IconCreate, IconBookmark, IconSettings, IconInfo, IconFlame, IconHash, IconCompass, IconDraft, IconShieldCheck, IconSun, IconMoon, IconLogOut, IconKeyboard, IconArrowRight, IconMenu, IconClose, IconFeather, IconPalette } from './components/Icons.jsx';
import BackToTop from './components/BackToTop.jsx';
import TrendingSidebar from './components/TrendingSidebar.jsx';
import Modal from './components/Modal.jsx';
import { Skeleton, EmptyState, IconButton, Tooltips } from './components/UI.jsx';
import { ACCENT_PRESETS, applyAccentColor } from './utils/theme.js';
import { initPlayfulEffects } from './utils/effects.js';
import { pageEnter } from './utils/motion.js';
import { updateSeo } from './utils/seo.js';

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

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Skeleton count={2} label="Memeriksa sesi"/>;
  if (!user) return <Navigate to="/login" replace/>;
  return children;
}
function Brand({ compact = false }) {
  return <Link to="/" className="brand" aria-label="Anonimbuz — Beranda"><span className="brand-mark"><BrandMark/></span>{!compact && <span className="brand-word">anonimbuz<span className="brand-dot">.</span></span>}</Link>;
}
function Navigation({ user, unreadCount, theme, toggleTheme, onCreate, onShortcuts, onOpenPlayground, logout }) {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const links = [
    { to: '/', label: 'Beranda', icon: IconHome, active: pathname === '/' },
    { to: '/explore', label: 'Jelajah', icon: IconCompass, active: pathname === '/explore' && !params.get('tab') },
    { to: '/explore?tab=trending', label: 'Trending', icon: IconFlame, active: pathname === '/explore' && params.get('tab') === 'trending' },
    { to: '/explore?tab=tags', label: 'Kategori & tag', icon: IconHash, active: pathname === '/explore' && params.get('tab') === 'tags' },
  ];
  const personal = user ? [
    { to: '/notifications', label: 'Notifikasi', icon: IconNotification, badge: unreadCount },
    { to: '/bookmarks', label: 'Tersimpan', icon: IconBookmark },
    { to: '/drafts', label: 'Draft saya', icon: IconDraft },
    { to: `/u/${user.username}`, label: 'Profil saya', icon: IconProfile },
  ] : [];
  const navLink = ({ to, label, icon: Icon, active, badge }) => {
    const current = active ?? pathname === to;
    return <Link key={to} to={to} className={`sidebar-link ${current ? 'active' : ''}`} aria-current={current ? 'page' : undefined}><Icon filled={current}/><span>{label}</span>{badge > 0 && <span className="sidebar-badge" aria-label={`${badge} belum dibaca`}>{badge > 99 ? '99+' : badge}</span>}</Link>;
  };
  return <div className="sidebar-inner">
    {user ? <Link to={`/u/${user.username}`} className="sidebar-identity"><span className="identity-avatar">{user.avatarUrl ? <img src={user.avatarUrl} alt=""/> : <span className="avatar-placeholder">{(user.displayName || user.username || '?').charAt(0).toUpperCase()}</span>}</span><span className="sidebar-identity-main"><strong>{user.displayName || user.username}</strong><small>@{user.username}</small></span><IconArrowRight size={13}/></Link> : <div className="guest-note"><span className="guest-note-icon"><IconFeather size={20}/></span><strong>Ruang untuk bercerita.</strong><p>Temukan sudut pandang baru, tanpa harus menjadi orang lain.</p><Link to="/register" className="btn-tonal small">Gabung komunitas <IconArrowRight size={13}/></Link></div>}
    {user && <button type="button" className="sidebar-create-btn" onClick={onCreate}><IconCreate size={17}/><span>Tulis postingan</span><kbd>N</kbd></button>}
    <nav aria-label="Jelajahi komunitas"><p className="sidebar-group-label">TEMUKAN</p>{links.map(navLink)}</nav>
    {user && <nav aria-label="Ruang pribadi"><p className="sidebar-group-label">RUANG SAYA</p>{personal.map(navLink)}</nav>}
    {!user && <Link to="/login" className="sidebar-link"><IconProfile/><span>Masuk ke akun</span><IconArrowRight size={13}/></Link>}
    <div className="sidebar-footer">
      {user && (user.role === 'dev' || user.role === 'mod') && navLink({ to: user.role === 'dev' ? '/admin' : '/moderation', label: user.role === 'dev' ? 'Administrasi' : 'Moderasi', icon: IconShieldCheck })}
      {navLink({ to: '/settings', label: 'Pengaturan', icon: IconSettings })}
      {navLink({ to: '/about', label: 'Tentang Anonimbuz', icon: IconInfo })}
      <button type="button" className="sidebar-link" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'}>{theme === 'dark' ? <IconSun/> : <IconMoon/>}<span>{theme === 'dark' ? 'Tema terang' : 'Tema gelap'}</span><kbd>T</kbd></button>
      <button type="button" className="sidebar-link" onClick={onOpenPlayground}><IconPalette/><span>Kustomisasi</span><kbd>⇧⌘P</kbd></button>
      <button type="button" className="sidebar-link shortcut-link" onClick={onShortcuts}><IconKeyboard/><span>Pintasan keyboard</span><kbd>?</kbd></button>
      {user && <button type="button" className="sidebar-link logout-link" onClick={logout}><IconLogOut/><span>Keluar</span></button>}
      <div className="sidebar-colophon"><span className="status-dot"/>Ruang kecil, pikiran besar.<small>Anonimbuz · v3.2</small></div>
    </div>
  </div>;
}

export default function App() {
  const { user, logout, unreadCount } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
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
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return undefined;
    const onChange = (event) => setSystemDark(event.matches);
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, []);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('anomia_theme', themeMode);
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', theme === 'dark' ? '#191b1e' : '#ffffff'));
    applyAccentColor(ACCENT_PRESETS[accentIndex], theme);
  }, [theme, themeMode, accentIndex]);
  useEffect(() => {
    setMenuOpen(false);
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
    setMenuOpen(false); setComposerInitialContent(initialContent); setComposerInitialDraft(draft); setComposerOpen(true);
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
  useKeyboardShortcuts({ onOpenComposer: () => openComposer(), onToggleTheme: toggleTheme, onShowShortcuts: () => setShortcutsOpen(true), onSearch: () => { if (window.innerWidth < 900) navigate('/explore'); else searchRef.current?.focus(); }, isLoggedIn: !!user, suspended: composerOpen || menuOpen || shortcutsOpen || playgroundOpen });
  const navigationProps = { user, unreadCount, theme, toggleTheme, onCreate: () => openComposer(), onShortcuts: () => { setMenuOpen(false); setShortcutsOpen(true); }, onOpenPlayground: () => { setMenuOpen(false); setPlaygroundOpen(true); }, logout: () => { logout(); navigate('/login'); } };
  const routes = <Routes>
    <Route path="/" element={<RequireAuth><Feed/></RequireAuth>}/>
    <Route path="/explore" element={<Explore/>}/>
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
    <header className={`top-bar ${scrolled ? 'scrolled' : ''}`}>
      <div className="top-bar-brand"><IconButton label="Buka navigasi" className="mobile-menu-button" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen}><IconMenu size={18}/></IconButton><Brand/><span className="brand-tagline">A little buzz. A lot of ideas.</span></div>
      <form className="global-search" role="search" onSubmit={(event) => { event.preventDefault(); const query = new FormData(event.currentTarget).get('q'); navigate(`/explore?q=${encodeURIComponent(query || '')}`); }}>
        <IconSearch size={15}/><input ref={searchRef} name="q" type="search" placeholder="Cari ide, orang, atau topik…" aria-label="Cari di Anonimbuz" autoComplete="off"/><kbd>/</kbd>
      </form>
      <div className="top-bar-actions"><IconButton label="Kustomisasi tampilan" onClick={() => setPlaygroundOpen(true)}><IconPalette size={17}/></IconButton><IconButton label={theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'} onClick={toggleTheme}><IconTheme dark={theme === 'dark'} size={17}/></IconButton>{user ? <><IconButton label="Notifikasi" className="header-notifications" onClick={() => navigate('/notifications')}><IconNotification size={17}/>{unreadCount > 0 && <span className="header-notification-dot"/>}</IconButton><Link to={`/u/${user.username}`} className="header-avatar" aria-label="Profil saya">{user.avatarUrl ? <img src={user.avatarUrl} alt=""/> : <span className="avatar-placeholder">{(user.displayName || user.username || '?').charAt(0).toUpperCase()}</span>}</Link></> : <Link to="/login" className="btn-tonal small">Masuk <IconArrowRight size={13}/></Link>}</div>
    </header>
    <div className="app-body">
      <aside className="sidebar desktop-sidebar" aria-label="Navigasi utama"><Navigation {...navigationProps}/></aside>
      <main ref={mainRef} className="container" id="main-content" tabIndex={-1}><Suspense fallback={<Skeleton count={3}/>}><div className="page-transition" ref={pageRef} key={location.pathname}>{routes}</div></Suspense></main>
      <div className="trending-sidebar-wrap"><TrendingSidebar/></div>
    </div>
    <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Navigasi Anonimbuz" hideHeader className="navigation-modal"><div className="drawer-brand"><Brand/><IconButton label="Tutup navigasi" onClick={() => setMenuOpen(false)}><IconClose/></IconButton></div><Navigation {...navigationProps}/></Modal>
    <nav className="bottom-nav mobile-only" aria-label="Navigasi cepat">{[
      { to: '/', icon: IconHome, label: 'Beranda' }, { to: '/explore', icon: IconCompass, label: 'Jelajah' },
    ].map(({ to, icon: Icon, label }) => <Link key={to} to={to} className={`bottom-nav-item ${location.pathname === to ? 'active' : ''}`} aria-current={location.pathname === to ? 'page' : undefined}><Icon filled={location.pathname === to}/><span className="bottom-nav-label">{label}</span></Link>)}
      <button type="button" className="bottom-nav-item bottom-nav-compose" onClick={() => openComposer()} aria-label="Tulis postingan"><span><IconCreate size={20}/></span><small>Tulis</small></button>
      {[{ to: '/notifications', icon: IconNotification, label: 'Notifikasi' }, { to: user ? `/u/${user.username}` : '/login', icon: IconProfile, label: 'Profil' }].map(({ to, icon: Icon, label }) => <Link key={to} to={to} className={`bottom-nav-item ${location.pathname === to ? 'active' : ''}`} aria-current={location.pathname === to ? 'page' : undefined}><span className="bottom-nav-icon"><Icon filled={location.pathname === to}/>{to === '/notifications' && unreadCount > 0 && <span className="bottom-nav-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}</span><span className="bottom-nav-label">{label}</span></Link>)}
    </nav>
    <BackToTop/>
    {user && <ComposerModal isOpen={composerOpen} initialContent={composerInitialContent} initialDraft={composerInitialDraft} onClose={() => { setComposerOpen(false); setComposerInitialContent(''); setComposerInitialDraft(null); }}/>} 
    <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)}/>
    <PlaygroundModal open={playgroundOpen} onClose={() => setPlaygroundOpen(false)} theme={theme} themeMode={themeMode} setThemeMode={setThemeMode} toggleTheme={toggleTheme} accentIndex={accentIndex} setAccent={setAccent} presets={ACCENT_PRESETS}/>
    {installEvent && !installDismissed && <aside className="pwa-install-banner" aria-label="Pasang aplikasi"><IconFeather size={24}/><div className="pwa-install-text"><strong>Anonimbuz, lebih dekat.</strong><span>Pasang untuk akses dari layar utama.</span></div><button className="btn-filled small" onClick={async () => { await installEvent.prompt(); const choice = await installEvent.userChoice; if (choice.outcome === 'accepted') { setInstallEvent(null); setInstallDismissed(true); } }}>Pasang</button><IconButton label="Tutup ajakan pemasangan" onClick={() => { setInstallDismissed(true); sessionStorage.setItem('pwa_banner_dismissed', '1'); }}><IconClose size={15}/></IconButton></aside>}
    <Tooltips/>
  </div>;
}
