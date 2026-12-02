// Page-level smoke tests: every main route is rendered in jsdom with a mocked
// API so a runtime crash (bad hook order, undefined field, broken import) is
// caught before it reaches a browser.

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { SnackbarProvider } from '../../web/src/components/Snackbar.jsx';

const currentUser = {
  id: 'u_ana', username: 'ana', displayName: 'Ana', avatarUrl: '', role: 'dev',
  bio: 'Penulis', createdAt: '2025-01-02T00:00:00.000Z', followersCount: 3, followingCount: 2,
};
const otherUser = {
  id: 'u_budi', username: 'budi', displayName: 'Budi', avatarUrl: '', role: 'user',
  bio: 'Pembaca', createdAt: '2025-02-02T00:00:00.000Z', followersCount: 1, followingCount: 4,
};

const post = {
  id: 'p1',
  content: 'Halo dunia! Ini postingan pertama. ![pantai](https://telestorage.pages.dev/p/abcdefgh1234/media/a.png)',
  createdAt: new Date().toISOString(),
  author: { id: 'u_ana', username: 'ana', displayName: 'Ana', avatarUrl: '' },
  reactions: [{ emoji: 'love', count: 2, reacted: true, reactors: [] }],
  userReaction: 'love',
  reactionCount: 2,
  commentsCount: 1,
  media: [{ url: 'https://telestorage.pages.dev/p/abcdefgh1234/media/a.png', alt: 'pantai', kind: 'IMAGE', width: 800, height: 600 }],
  poll: null,
  tags: [{ id: 't1', name: 'Fun', slug: 'fun' }],
};

// The mock returns a *stable* object: a new identity per render would retrigger
// effects that depend on `setUnreadCount` and spin the inbox forever.
const authState = {
  user: currentUser,
  loading: false,
  unreadCount: 1,
  logout: vi.fn(),
  setUser: vi.fn(),
  setUnreadCount: vi.fn(),
};

vi.mock('../../web/src/auth.jsx', () => ({
  useAuth: () => authState,
  AuthProvider: ({ children }) => children,
}));

const responses = {
  '/feed/for-you': { posts: [post], hasMore: false },
  '/feed/recent': { posts: [post], hasMore: false },
  '/posts/feed': { posts: [post], hasMore: false },
  '/feed/stories': {
    stories: [{
      id: 'p1', postId: 'p1', username: 'ana', displayName: 'Ana', avatarUrl: '',
      preview: 'Halo dunia!', createdAt: new Date().toISOString(), isMine: true,
    }],
  },
  '/prompts/today': { prompt: null },
  '/posts/p1': { post },
  '/posts/p1/comments': { comments: [] },
  '/notifications': {
    notifications: [
      {
        id: 'n1', type: 'REACTION', message: 'menyukai postingan Anda', emoji: 'love',
        isRead: false, createdAt: new Date().toISOString(), deepLink: '/p/p1',
        sender: { username: 'budi', displayName: 'Budi', avatarUrl: '' },
        post: { id: 'p1', content: 'Halo dunia!' },
      },
      {
        id: 'n2', type: 'FOLLOW', message: 'mulai mengikuti Anda', isRead: true,
        createdAt: new Date(Date.now() - 86400000).toISOString(), deepLink: '/u/budi',
        sender: { username: 'budi', displayName: 'Budi', avatarUrl: '' },
      },
    ],
    unreadCount: 1,
    hasMore: false,
  },
  '/users/ana': { user: currentUser },
  '/users/budi': { user: otherUser },
  '/posts/user/ana': { posts: [post] },
  '/posts/user/budi': { posts: [] },
  '/posts/user/ana/reposts': { posts: [] },
  '/posts/user/budi/reposts': { posts: [] },
  '/media/gallery': { assets: [{ id: 'm1', url: 'https://telestorage.pages.dev/a.png', kind: 'IMAGE', size: 1024, createdAt: new Date().toISOString() }] },
  '/media/usage': { bytes: 2048, limitBytes: 1048576, count: 1 },
  '/tags/popular': { tags: [{ id: 't1', name: 'Fun', slug: 'fun', usageCount: 4 }] },
  '/feed/trending': { posts: [post] },
  '/users/suggested': { users: [] },
  '/bookmarks': {
    posts: [post],
    hasMore: false,
    totalCount: 1,
  },
  '/drafts': {
    drafts: [{
      id: 'd1',
      content: 'Draft tersimpan',
      preview: 'Draft tersimpan',
      wordCount: 2,
      tags: ['fun'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }],
  },
  '/blocks': {
    blockedUsers: [{ id: 'u_budi', username: 'budi', displayName: 'Budi', avatarUrl: '', blockedAt: new Date().toISOString() }],
    totalCount: 1,
    hasMore: false,
  },
  '/tags': { tags: [{ id: 't1', name: 'Fun', slug: 'fun', usageCount: 4, category: 'general' }] },
  '/tags/fun': { tag: { id: 't1', name: 'Fun', slug: 'fun', usageCount: 4 }, posts: [post], hasMore: false, totalCount: 1 },
  '/feed/search': { posts: [post], total: 1, hasMore: false },
  '/users/search': { users: [otherUser] },
  '/users/moderators': { moderators: [{ id: 'u_mod', username: 'moderator', displayName: 'Mod', role: 'mod', createdAt: new Date().toISOString() }] },
  '/users/moderation-logs': { logs: [{ id: 'l1', action: 'delete_post', actor: { username: 'moderator' }, subject: { username: 'budi' }, targetPreview: 'spam', createdAt: new Date().toISOString(), reason: 'spam' }] },
  '/users/ana/followers': { followers: [otherUser], totalCount: 1, hasMore: false },
  '/users/ana/following': { following: [otherUser], totalCount: 1, hasMore: false },
};

vi.mock('../../web/src/api.js', () => ({
  default: {
    get: vi.fn((url) => {
      const key = url.split('?')[0];
      return Promise.resolve({ data: responses[key] ?? {} });
    }),
    post: vi.fn(() => Promise.resolve({ data: {} })),
    patch: vi.fn(() => Promise.resolve({ data: {} })),
    delete: vi.fn(() => Promise.resolve({ data: {} })),
  },
}));

const App = (await import('../../web/src/App.jsx')).default;
const Feed = (await import('../../web/src/pages/Feed.jsx')).default;
const PostDetail = (await import('../../web/src/pages/PostDetail.jsx')).default;
const Notifications = (await import('../../web/src/pages/Notifications.jsx')).default;
const Profile = (await import('../../web/src/pages/Profile.jsx')).default;
const Settings = (await import('../../web/src/pages/Settings.jsx')).default;
const Explore = (await import('../../web/src/pages/Explore.jsx')).default;
const Bookmarks = (await import('../../web/src/pages/Bookmarks.jsx')).default;
const Drafts = (await import('../../web/src/pages/Drafts.jsx')).default;
const BlockedUsers = (await import('../../web/src/pages/BlockedUsers.jsx')).default;
const TagPage = (await import('../../web/src/pages/TagPage.jsx')).default;
const AdminPanel = (await import('../../web/src/pages/AdminPanel.jsx')).default;
const FollowList = (await import('../../web/src/pages/FollowList.jsx')).default;

const presets = [{ name: 'Purple', dark: '#D0BCFF', light: '#6750A4' }];

function renderRoute(path, element, route = path) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <SnackbarProvider>
        <Routes>
          <Route path={path} element={element} />
        </Routes>
      </SnackbarProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    })),
  });
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => cleanup());

describe('Feed page', () => {
  it('renders discussion filters and posts without a stories rail', async () => {
    renderRoute('/', <Feed />);
    expect(screen.getByRole('tab', { name: /Terbaru/ })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /the wind/i })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Terbaru/ }).getAttribute('aria-selected')).toBe('true');
    await waitFor(() => expect(screen.getAllByText(/Halo dunia/).length).toBeGreaterThan(0));
    expect(screen.queryByRole('list', { name: 'Aktif hari ini' })).toBeNull();
  });
});

describe('PostDetail page', () => {
  it('renders the post, its media and the comments section', async () => {
    renderRoute('/p/:id', <PostDetail />, '/p/p1');
    await waitFor(() => expect(screen.getByText(/Halo dunia/)).toBeTruthy());
    expect(screen.getByRole('button', { name: /Buka gambar 1/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Komentar/ })).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Belum ada komentar/)).toBeTruthy());
  });
});

describe('Notifications page', () => {
  it('groups notifications by day and exposes filters', async () => {
    renderRoute('/notifications', <Notifications />);
    await waitFor(() => expect(screen.getAllByText('Budi').length).toBeGreaterThan(0));
    expect(screen.getByRole('heading', { name: 'Notifikasi' })).toBeTruthy();
    await waitFor(() => expect(document.querySelectorAll('.notification-row').length).toBe(2));
    expect(document.querySelectorAll('.notification-group-label').length).toBeGreaterThan(0);
    expect(screen.getByRole('tab', { name: /Belum dibaca/ })).toBeTruthy();
    expect(screen.getByText('1 belum dibaca')).toBeTruthy();
  });
});

describe('Profile page', () => {
  it('renders the header, stats and posts for the owner', async () => {
    renderRoute('/u/:username', <Profile />, '/u/ana');
    await waitFor(() => expect(screen.getByRole('heading', { name: /Ana/ })).toBeTruthy());
    expect(screen.getAllByText('@ana').length).toBeGreaterThan(0);
    expect(screen.getByRole('tab', { name: /Postingan/ })).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Halo dunia/)).toBeTruthy());
  });

  it('renders an empty state for a member without posts', async () => {
    renderRoute('/u/:username', <Profile />, '/u/budi');
    await waitFor(() => expect(screen.getByText(/belum membuat postingan/i)).toBeTruthy());
  });
});

describe('Settings page', () => {
  it('renders the profile tab with media controls', async () => {
    renderRoute('/settings', <Settings theme="dark" toggleTheme={() => {}} accentIndex={0} setAccent={() => {}} presets={presets} onOpenShortcuts={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Pengaturan' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Profil' })).toBeTruthy();
    expect(screen.getByText('Gambar profil')).toBeTruthy();
    expect(screen.getByText('Informasi profil')).toBeTruthy();
  });
});

describe('remaining routes render without crashing', () => {
  it('Explore renders its tabs and search prompt', async () => {
    renderRoute('/explore', <Explore />);
    await waitFor(() => expect(document.querySelectorAll('.explore-tab').length).toBeGreaterThan(0));
    expect(screen.getByText(/Cari Tulisan/)).toBeTruthy();
  });

  it('Explore honours ?tab= deep links used by the sidebar', async () => {
    renderRoute('/explore', <Explore />, '/explore?tab=trending');
    await waitFor(() => expect(screen.getByText(/Halo dunia/)).toBeTruthy());
    const trendingTab = [...document.querySelectorAll('.explore-tab')].find((tab) => tab.textContent.includes('Trending'));
    expect(trendingTab.className).toContain('active');
  });

  it('Bookmarks lists saved posts', async () => {
    renderRoute('/bookmarks', <Bookmarks />);
    await waitFor(() => expect(screen.getByText(/Halo dunia/)).toBeTruthy());
  });

  it('Drafts lists saved drafts and reopens them in the composer', async () => {
    const events = [];
    const listener = (event) => events.push(event.detail);
    window.addEventListener('open-composer-modal', listener);

    renderRoute('/drafts', <Drafts />);
    await waitFor(() => expect(screen.getByText(/Draft tersimpan/)).toBeTruthy());

    fireEvent.click(screen.getByText(/Draft tersimpan/));
    expect(events).toHaveLength(1);
    expect(events[0].initialContent).toBe('Draft tersimpan');

    window.removeEventListener('open-composer-modal', listener);
  });

  it('BlockedUsers lists blocked members', async () => {
    renderRoute('/settings/blocked', <BlockedUsers />);
    await waitFor(() => expect(screen.getByText('@budi')).toBeTruthy());
  });

  it('TagPage renders the tag and its posts', async () => {
    renderRoute('/tag/:slug', <TagPage />, '/tag/fun');
    await waitFor(() => expect(document.body.textContent).toMatch(/Fun|fun/i));
  });

  it('AdminPanel renders moderators for developers', async () => {
    renderRoute('/admin', <AdminPanel />);
    await waitFor(() => expect(screen.getAllByText(/@moderator/).length).toBeGreaterThan(0));
  });

  it('FollowList renders followers', async () => {
    renderRoute('/u/:username/followers', <FollowList type="followers" />, '/u/ana/followers');
    await waitFor(() => expect(screen.getByText('@budi')).toBeTruthy());
  });
});
