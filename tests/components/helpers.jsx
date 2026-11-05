// Shared helpers for component tests (jsdom environment).
import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

// Auth is provided through context; components only read `useAuth()`.
export const authValue = {
  user: {
    id: 'u_ana',
    username: 'ana',
    displayName: 'Ana',
    avatarUrl: '',
    role: 'user',
  },
  loading: false,
  unreadCount: 2,
  logout: vi.fn(),
  setUnreadCount: vi.fn(),
  setUser: vi.fn(),
};

export function renderWithRouter(ui, { route = '/' } = {}) {
  return render(<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>);
}

export default renderWithRouter;
