import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Routes, Route, Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import anonLogo from './assets/images/anon.svg';
import { ComposerModal } from './components/Composer.jsx';
import { initFingerprint } from './utils/fingerprint';
import ModerationPanel from './pages/ModerationPanel.jsx';
import KeyboardShortcutsModal from './components/KeyboardShortcutsModal.jsx';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts.js';
import {
  IconHome,
  IconSearch,
  IconNotification,
  IconProfile,
  IconTheme,
  IconBack,
  IconShield,
  IconCreate,
  IconBookmark,
  IconSettings,
  IconInfo
} from './components/Icons.jsx';
import BackToTop from './components/BackToTop.jsx';
import TrendingSidebar from './components/TrendingSidebar.jsx';

// Lazy loaded pages
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const Feed = lazy(() => import('./pages/Feed.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const PostDetail = lazy(() => import('./pages/PostDetail.jsx'));
const TagPage = lazy(() => import('./pages/TagPage.jsx'));
const Explore = lazy(() => import('./pages/Explore.jsx'));
const Notifications = lazy(() => import('./pages/Notifications.jsx'));
const AdminPanel = lazy(() => import('./pages/AdminPanel.jsx'));
const FollowList = lazy(() => import('./pages/FollowList.jsx'));
const Bookmarks = lazy(() => import('./pages/Bookmarks.jsx'));
const BlockedUsers = lazy(() => import('./pages/BlockedUsers.jsx'));
const About = lazy(() => import('./pages/About.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const EmbedPost = lazy(() => import('./pages/EmbedPost.jsx'));
const Drafts = lazy(() => import('./pages/Drafts.jsx'));

// Accent presets (Material 3 color system)
const ACCENT_PRESETS = [
  { name: 'Purple', dark: '#D0BCFF', light: '#6750A4', darkHover: '#E0D0FF', lightHover: '#5B4595', darkSoft: 'rgba(208,188,255,0.12)', lightSoft: 'rgba(103,80,164,0.08)' },
  { name: 'Blue', dark: '#A8C7FA', light: '#0B57D0', darkHover: '#C2D7FB', lightHover: '#0842A0', darkSoft: 'rgba(168,199,250,0.12)', lightSoft: 'rgba(11,87,208,0.08)' },
  { name: 'Green', dark: '#78DC78', light: '#146C2E', darkHover: '#97E997', lightHover: '#0D5521', darkSoft: 'rgba(120,220,120,0.12)', lightSoft: 'rgba(20,108,46,0.08)' },
  { name: 'Rose', dark: '#FFB2B9', light: '#BC1738', darkHover: '#FFC9CE', lightHover: '#A0142F', darkSoft: 'rgba(255,178,185,0.12)', lightSoft: 'rgba(188,23,56,0.08)' },
  { name: 'Teal', dark: '#78D9D2', light: '#006A65', darkHover: '#97E7E1', lightHover: '#005250', darkSoft: 'rgba(120,217,210,0.12)', lightSoft: 'rgba(0,106,101,0.08)' },
  { name: 'Orange', dark: '#FFB784', light: '#A83900', darkHover: '#FFCB9F', lightHover: '#8A2F00', darkSoft: 'rgba(255,183,132,0.12)', lightSoft: 'rgba(168,57,0,0.08)' },
];

function applyAccentColor(preset, theme) {
  const root = document.documentElement;
  const isDark = theme === 'dark';
  root.style.setProperty('--md-primary', isDark ? preset.dark : preset.light);
  root.style.setProperty('--color-accent', isDark ? preset.dark : preset.light);
  root.style.setProperty('--color-accent-hover', isDark ? preset.darkHover : preset.lightHover);
  root.style.setProperty('--color-accent-soft', isDark ? preset.darkSoft : preset.lightSoft);
  root.style.setProperty('--md-primary-container', isDark ? preset.light : preset.dark);
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="center">
      <div className="ptr-spinner" style={{ width: 32, height: 32 }}></div>
      <p style={{ marginTop: 16, fontSize: 14 }}>Memuat...</p>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

// Page transition wrapper
function PageTransition({ children }) {
  return (
    <div style={{ animation: 'page-enter 0.25s cubic-bezier(0.05, 0.7, 0.1, 1)' }}>
      {children}
      <style>{`
        @keyframes page-enter {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

export default function App() {
  const { user, logout, unreadCount } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const settingsRef = useRef(null);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // Close mobile drawer on path change
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Scroll detection for top bar elevation
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Theme management
  const [theme, setTheme] = useState(() => localStorage.getItem('anomia_theme') || 'dark');
  const [accentIndex, setAccentIndex] = useState(() => {
    const saved = localStorage.getItem('anomia_accent_index');
    return saved !== null ? parseInt(saved, 10) : 0;
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('anomia_theme', theme);
    // Update theme-color meta
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#141218' : '#FEF7FF');
    }
    applyAccentColor(ACCENT_PRESETS[accentIndex] || ACCENT_PRESETS[0], theme);
  }, [theme, accentIndex]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    navigator.vibrate?.(10);
  };

  const setAccent = (idx) => {
    setAccentIndex(idx);
    localStorage.setItem('anomia_accent_index', idx);
    applyAccentColor(ACCENT_PRESETS[idx], theme);
    navigator.vibrate?.(10);
  };

  // PWA install
  const [pwaInstallEvent, setPwaInstallEvent] = useState(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setPwaInstallEvent(e);
      const dismissed = sessionStorage.getItem('pwa_banner_dismissed');
      if (!dismissed) setShowInstallBanner(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    initFingerprint();
  }, []);

  const handleInstallPWA = async () => {
    if (!pwaInstallEvent) return;
    pwaInstallEvent.prompt();
    const { outcome } = await pwaInstallEvent.userChoice;
    if (outcome === 'accepted') setShowInstallBanner(false);
  };

  const dismissInstallBanner = () => {
    setShowInstallBanner(false);
    sessionStorage.setItem('pwa_banner_dismissed', '1');
  };

  // Keyboard shortcuts
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);

  useKeyboardShortcuts({
    onOpenComposer: handleOpenComposerEarly,
    onToggleTheme: toggleTheme,
    onShowShortcuts: () => setShowShortcutsModal(true),
    isLoggedIn: !!user,
  });

  // Composer modal state
  const [isComposerOpen, setComposerOpen] = useState(false);
  const [composerInitialContent, setComposerInitialContent] = useState('');

  function handleOpenComposerEarly() {
    if (!user) {
      navigate('/login');
    } else {
      setComposerOpen(true);
    }
  }

  useEffect(() => {
    const handleOpen = (e) => {
      if (!user) { navigate('/login'); return; }
      setComposerInitialContent(e?.detail?.initialContent || '');
      setComposerOpen(true);
    };
    window.addEventListener('open-composer-modal', handleOpen);
    return () => window.removeEventListener('open-composer-modal', handleOpen);
  }, [user]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('compose') === 'true' && user) {
      setComposerOpen(true);
      window.history.replaceState({}, '', '/');
    }
  }, [user]);

  const isSubPage = !['/', '/explore', '/notifications', '/admin'].includes(location.pathname);

  const handleOpenComposer = () => {
    if (!user) { navigate('/login'); }
    else { setComposerOpen(true); }
  };

  return (
    <div className="app-layout">
      {/* Top App Bar - Material 3 */}
      <header className={`top-bar ${isScrolled ? 'scrolled' : ''}`}>
        {isSubPage ? (
          <button className="top-bar-action" onClick={() => navigate(-1)} title="Kembali">
            <IconBack />
          </button>
        ) : (
          <>
            <button
              className={`hamburger-btn mobile-only ${isMenuOpen ? 'open' : ''}`}
              onClick={() => {
                navigator.vibrate?.(10);
                setMenuOpen(!isMenuOpen);
              }}
              title="Menu"
              aria-label="Menu"
            >
              <span className="hamburger-bar"></span>
              <span className="hamburger-bar"></span>
              <span className="hamburger-bar"></span>
            </button>
            <div className="desktop-only" style={{ width: 40 }}></div>
          </>
        )}

        <Link to="/" className="top-bar-center">
          <img
            src={anonLogo}
            alt="Anonimbuz"
            style={{ width: 28, height: 28, borderRadius: 8 }}
          />
          <span style={{ display: 'none' }}>Anonimbuz</span>
          <span className="desktop-only">Anonimbuz</span>
        </Link>

        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          <button className="top-bar-action" onClick={toggleTheme} title="Ganti Tema">
            <IconTheme dark={theme === 'dark'} />
          </button>
        </div>
      </header>

      {/* Sidebar Drawer Backdrop (Mobile) */}
      {isMenuOpen && (
        <div className="sidebar-overlay mobile-only" onClick={() => setMenuOpen(false)}></div>
      )}

      <div className="app-body">
        {/* Navigation Drawer (Material 3) */}
        <aside
          className={`sidebar ${isMenuOpen ? 'open' : ''}`}
          onClick={(e) => {
            if (e.target.closest('a') || e.target.closest('button')) {
              setMenuOpen(false);
            }
          }}
        >
          {/* Drawer Header (Mobile) */}
          <div className="sidebar-drawer-header mobile-only">
            <div className="drawer-logo">
              <img src={anonLogo} alt="Anonimbuz" />
              <span>Anonimbuz</span>
            </div>
            <button className="drawer-close-btn" onClick={() => setMenuOpen(false)} title="Tutup">
              ✕
            </button>
          </div>

          <div className="sidebar-group-label">COMMUNITY</div>
          <Link to="/" className={`sidebar-link ${location.pathname === '/' ? 'active' : ''}`}>
            <IconHome filled={location.pathname === '/'} />
            <span>Beranda</span>
          </Link>

          <Link to="/explore" className={`sidebar-link ${location.pathname === '/explore' ? 'active' : ''}`}>
            <IconSearch filled={location.pathname === '/explore'} />
            <span>Jelajah</span>
          </Link>

          <Link to="/about" className={`sidebar-link ${location.pathname === '/about' ? 'active' : ''}`}>
            <IconInfo filled={location.pathname === '/about'} />
            <span>Tentang</span>
          </Link>

          {user && (
            <>
              <div className="sidebar-group-label">YOUR SPACE</div>
              <Link to="/notifications" className={`sidebar-link ${location.pathname === '/notifications' ? 'active' : ''}`} style={{ position: 'relative' }}>
                <IconNotification filled={location.pathname === '/notifications'} />
                <span>Notifikasi</span>
                {unreadCount > 0 && (
                  <span className="bottom-nav-badge" style={{ right: 16, top: 12, position: 'absolute' }}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>

              <Link to="/bookmarks" className={`sidebar-link ${location.pathname === '/bookmarks' ? 'active' : ''}`}>
                <IconBookmark filled={location.pathname === '/bookmarks'} />
                <span>Bookmark</span>
              </Link>

              <Link to="/drafts" className={`sidebar-link ${location.pathname === '/drafts' ? 'active' : ''}`}>
                <span style={{ fontSize: 20, width: 24, textAlign: 'center' }}>📝</span>
                <span>Draft</span>
              </Link>

              <Link to={`/u/${user.username}`} className={`sidebar-link ${location.pathname.startsWith('/u/') ? 'active' : ''}`}>
                <IconProfile filled={location.pathname.startsWith('/u/')} />
                <span>Profil</span>
              </Link>

              <div className="sidebar-group-label">PREFERENCES</div>
              <Link to="/settings" className={`sidebar-link ${location.pathname === '/settings' ? 'active' : ''}`}>
                <IconSettings />
                <span>Pengaturan</span>
              </Link>

              {user.role === 'dev' && (
                <Link to="/admin" className={`sidebar-link ${location.pathname === '/admin' ? 'active' : ''}`}>
                  <IconShield />
                  <span>Admin Panel</span>
                </Link>
              )}

              <button className="sidebar-create-btn" onClick={handleOpenComposer}>
                <IconCreate filled={false} size={18} />
                <span>Buat Post</span>
              </button>

              <button
                className="profile-btn"
                style={{ marginTop: 'auto', width: '100%', borderColor: 'var(--md-outline-variant)' }}
                onClick={() => { logout(); navigate('/login'); }}
              >
                Keluar
              </button>
            </>
          )}

          {!user && (
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link to="/login" className="btn-filled" style={{ textAlign: 'center', justifyContent: 'center' }}>Masuk</Link>
              <Link to="/register" className="btn-outlined" style={{ textAlign: 'center', justifyContent: 'center' }}>Daftar</Link>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <main className="container">
          <Suspense fallback={
            <div style={{ padding: 16 }}>
              {[1,2,3].map(i => (
                <div key={i} className="skeleton-card">
                  <div className="skeleton-avatar"></div>
                  <div className="skeleton-body">
                    <div className="skeleton-line short"></div>
                    <div className="skeleton-line long"></div>
                    <div className="skeleton-line medium"></div>
                  </div>
                </div>
              ))}
            </div>
          }>
            <PageTransition>
              <Routes>
                <Route path="/" element={<RequireAuth><Feed /></RequireAuth>} />
                <Route path="/explore" element={<Explore />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/u/:username" element={<Profile />} />
                <Route path="/u/:username/followers" element={<FollowList type="followers" />} />
                <Route path="/u/:username/following" element={<FollowList type="following" />} />
                <Route path="/p/:id" element={<PostDetail />} />
                <Route path="/tag/:slug" element={<TagPage />} />
                <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
                <Route path="/admin" element={<RequireAuth><ModerationPanel /></RequireAuth>} />
                <Route path="/moderation" element={<RequireAuth><ModerationPanel /></RequireAuth>} />
                <Route path="/bookmarks" element={<RequireAuth><Bookmarks /></RequireAuth>} />
                <Route path="/settings/blocked" element={<RequireAuth><BlockedUsers /></RequireAuth>} />
                <Route path="/about" element={<About />} />
                <Route path="/drafts" element={<RequireAuth><Drafts /></RequireAuth>} />
                <Route path="/settings" element={<RequireAuth><Settings theme={theme} toggleTheme={toggleTheme} accentIndex={accentIndex} setAccent={setAccent} presets={ACCENT_PRESETS} onOpenShortcuts={() => setShowShortcutsModal(true)} /></RequireAuth>} />
                <Route path="/embed/:id" element={<EmbedPost />} />
                <Route path="*" element={
                  <div className="empty-state" style={{ margin: '48px auto' }}>
                    <div className="empty-state-icon">🔍</div>
                    <h3 className="empty-state-title">Halaman Tidak Ditemukan</h3>
                    <p className="empty-state-text">Halaman yang kamu cari tidak ada atau sudah dipindahkan.</p>
                    <Link to="/" className="btn-filled" style={{ textDecoration: 'none' }}>
                      Kembali ke Beranda
                    </Link>
                  </div>
                } />
              </Routes>
            </PageTransition>
          </Suspense>
        </main>

        {/* Trending Sidebar */}
        <div className="trending-sidebar-wrap">
          <TrendingSidebar />
        </div>
      </div>

      {/* Back to Top */}
      <BackToTop />

      {/* Bottom Navigation Bar - Material 3 */}
      <nav className="bottom-nav mobile-only">
        <Link to="/" className={`bottom-nav-item ${location.pathname === '/' ? 'active' : ''}`} onClick={() => navigator.vibrate?.(10)}>
          <IconHome filled={location.pathname === '/'} />
          <span className="bottom-nav-label">Beranda</span>
        </Link>

        <Link to="/explore" className={`bottom-nav-item ${location.pathname === '/explore' ? 'active' : ''}`} onClick={() => navigator.vibrate?.(10)}>
          <IconSearch filled={location.pathname === '/explore'} />
          <span className="bottom-nav-label">Jelajah</span>
        </Link>

        <button className="bottom-nav-fab" onClick={() => { navigator.vibrate?.(15); handleOpenComposer(); }} title="Buat Post">
          <IconCreate filled={true} size={24} />
        </button>

        <Link to="/notifications" className={`bottom-nav-item ${location.pathname === '/notifications' ? 'active' : ''}`} onClick={() => navigator.vibrate?.(10)}>
          <IconNotification filled={location.pathname === '/notifications'} />
          {unreadCount > 0 && (
            <span className="bottom-nav-badge">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
          <span className="bottom-nav-label">Notifikasi</span>
        </Link>

        <Link to={user ? `/u/${user.username}` : '/login'} className={`bottom-nav-item ${location.pathname.startsWith('/u/') || location.pathname === '/login' ? 'active' : ''}`} onClick={() => navigator.vibrate?.(10)}>
          <IconProfile filled={location.pathname.startsWith('/u/') || location.pathname === '/login'} />
          <span className="bottom-nav-label">Profil</span>
        </Link>
      </nav>

      {/* Composer Modal */}
      {user && (
        <ComposerModal
          isOpen={isComposerOpen}
          initialContent={composerInitialContent}
          onClose={() => setComposerOpen(false)}
        />
      )}

      {/* Keyboard Shortcuts Modal */}
      {showShortcutsModal && (
        <KeyboardShortcutsModal onClose={() => setShowShortcutsModal(false)} />
      )}

      {/* PWA Install Banner */}
      {showInstallBanner && (
        <div className="pwa-install-banner">
          <div className="pwa-install-content">
            <span className="pwa-install-icon">📱</span>
            <div className="pwa-install-text">
              <strong>Pasang Anonimbuz</strong>
              <span>Akses lebih cepat dari home screen</span>
            </div>
          </div>
          <div className="pwa-install-actions">
            <button className="pwa-install-btn" onClick={handleInstallPWA}>Pasang</button>
            <button className="pwa-dismiss-btn" onClick={dismissInstallBanner}>✕</button>
          </div>
        </div>
      )}
    </div>
  );
}
