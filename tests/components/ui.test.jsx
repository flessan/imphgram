// Component tests run in jsdom. Each spec renders a real component and asserts
// on the accessible output, so regressions in the reaction picker, media grid,
// poll card and comments surface before they reach a browser.

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render as rtlRender, screen, fireEvent, within, cleanup } from '@testing-library/react';
import { SnackbarProvider } from '../../web/src/components/Snackbar.jsx';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../web/src/auth.jsx', () => ({
  useAuth: () => ({
    user: { id: 'u_ana', username: 'ana', displayName: 'Ana', avatarUrl: '', role: 'user' },
    loading: false,
    unreadCount: 1,
    logout: vi.fn(),
    setUser: vi.fn(),
    setUnreadCount: vi.fn(),
  }),
  AuthProvider: ({ children }) => children,
}));

vi.mock('../../web/src/api.js', () => {
  const api = {
    get: vi.fn(() => Promise.resolve({ data: {} })),
    post: vi.fn(() => Promise.resolve({ data: {} })),
    patch: vi.fn(() => Promise.resolve({ data: {} })),
    delete: vi.fn(() => Promise.resolve({ data: {} })),
  };
  return { default: api };
});

const api = (await import('../../web/src/api.js')).default;
const Reactions = await import('../../web/src/components/Reactions.jsx');
const PollCard = (await import('../../web/src/components/PollCard.jsx')).default;
const PostCard = (await import('../../web/src/components/PostCard.jsx')).default;
const MediaGrid = (await import('../../web/src/components/MediaGrid.jsx')).default;
const CommentItem = (await import('../../web/src/components/CommentItem.jsx')).default;

function render(ui, options) {
  return rtlRender(<SnackbarProvider>{ui}</SnackbarProvider>, options);
}

const withRouter = (ui) => <MemoryRouter>{ui}</MemoryRouter>;

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
});

afterEach(() => cleanup());

describe('reaction catalogue', () => {
  it('exposes seven core reactions plus extras', () => {
    expect(Reactions.CORE_REACTIONS).toHaveLength(7);
    expect(Reactions.REACTIONS.length).toBeGreaterThanOrEqual(15);
  });

  it('resolves ids, emoji and Indonesian labels', () => {
    expect(Reactions.resolveReaction('love').id).toBe('love');
    expect(Reactions.resolveReaction('❤️').id).toBe('love');
    expect(Reactions.resolveReaction('Cinta').id).toBe('love');
    expect(Reactions.resolveReaction('nope')).toBeNull();
  });

  it('renders a glyph with an accessible label', () => {
    render(<Reactions.ReactionGlyph reaction="haha" size={20} />);
    expect(screen.getByRole('img', { name: 'Haha' })).toBeTruthy();
  });
});

describe('ReactionPicker', () => {
  it('renders the core row and fires onPick', () => {
    const onPick = vi.fn();
    render(<Reactions.ReactionPicker open onClose={() => {}} onPick={onPick} />);

    const menu = screen.getByRole('menu', { name: 'Pilih reaksi' });
    expect(within(menu).getAllByRole('menuitem').length).toBeGreaterThanOrEqual(7);

    fireEvent.click(screen.getByRole('menuitem', { name: 'Cinta' }));
    expect(onPick).toHaveBeenCalledWith('love');
  });

  it('reveals extra reactions on demand', () => {
    render(<Reactions.ReactionPicker open onClose={() => {}} onPick={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reaksi lainnya' }));
    expect(screen.getByRole('menuitem', { name: 'Keren' })).toBeTruthy();
  });

  it('closes on Escape', () => {
    const onClose = vi.fn();
    render(<Reactions.ReactionPicker open onClose={onClose} onPick={() => {}} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('renders nothing when closed', () => {
    const { container } = render(<Reactions.ReactionPicker open={false} onClose={() => {}} onPick={() => {}} />);
    expect(container.firstChild).toBeNull();
  });
});

describe('PollCard', () => {
  const poll = {
    id: 'poll1',
    question: 'Kopi atau teh?',
    totalVotes: 4,
    options: [
      { id: 'a', text: 'Kopi', votes: 3 },
      { id: 'b', text: 'Teh', votes: 1 },
    ],
  };

  it('renders options before voting', () => {
    render(<PollCard poll={poll} canVote onVote={() => {}} />);
    expect(screen.getByText('Kopi atau teh?')).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Kopi/ })).toBeTruthy();
    expect(screen.getByText('4 suara')).toBeTruthy();
  });

  it('switches to results after voting', () => {
    render(<PollCard poll={{ ...poll, userVoteOptionId: 'a' }} canVote onVote={() => {}} />);
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('calls onVote with the option id', () => {
    const onVote = vi.fn();
    render(<PollCard poll={poll} canVote onVote={onVote} />);
    fireEvent.click(screen.getByRole('radio', { name: /Teh/ }));
    expect(onVote).toHaveBeenCalledWith('b');
  });

  it('updates results from the API votesCount response after a successful vote', async () => {
    const initial = {
      ...poll,
      totalVotes: 0,
      options: [
        { id: 'a', text: 'Kopi', votesCount: 0 },
        { id: 'b', text: 'Teh', votesCount: 0 },
      ],
      userVoteOptionId: null,
      hasVoted: false,
    };

    function VotingPoll() {
      const [current, setCurrent] = React.useState(initial);
      async function vote(optionId) {
        setCurrent((previous) => ({
          ...previous,
          totalVotes: previous.totalVotes + 1,
          hasVoted: true,
          userVoteOptionId: optionId,
          options: previous.options.map((option) => ({
            ...option,
            votesCount: option.votesCount + (option.id === optionId ? 1 : 0),
          })),
        }));
      }
      return <PollCard poll={current} canVote onVote={vote} />;
    }

    render(<VotingPoll />);
    fireEvent.click(screen.getByRole('radio', { name: /Teh/ }));

    expect(await screen.findByText('100%')).toBeTruthy();
    expect(screen.getByText('1 suara')).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('does not vote when signed out', () => {
    const onVote = vi.fn();
    render(<PollCard poll={poll} canVote={false} onVote={onVote} />);
    expect(screen.getByRole('radio', { name: /Kopi/ }).disabled).toBe(true);
    expect(screen.getByText('Masuk untuk memilih')).toBeTruthy();
  });

  it('renders nothing without options', () => {
    const { container } = render(<PollCard poll={null} />);
    expect(container.firstChild).toBeNull();
  });
});


describe('PostCard poll synchronization', () => {
  it('renders the latest poll payload returned by the vote API', async () => {
    const initialPoll = {
      id: 'poll-post-1',
      question: 'Kopi atau teh?',
      totalVotes: 0,
      hasVoted: false,
      userVoteOptionId: null,
      options: [
        { id: 'a', text: 'Kopi', votesCount: 0 },
        { id: 'b', text: 'Teh', votesCount: 0 },
      ],
    };
    const updatedPoll = {
      ...initialPoll,
      totalVotes: 1,
      hasVoted: true,
      userVoteOptionId: 'b',
      options: [
        { id: 'a', text: 'Kopi', votesCount: 0, percentage: 0 },
        { id: 'b', text: 'Teh', votesCount: 1, percentage: 100 },
      ],
    };
    api.post.mockResolvedValueOnce({ data: { poll: updatedPoll } });

    render(withRouter(
      <PostCard
        post={{
          id: 'post-1',
          content: 'Uji polling',
          createdAt: new Date().toISOString(),
          author: { id: 'u_author', username: 'author', displayName: 'Author', avatarUrl: '' },
          reactions: [],
          reactionCount: 0,
          commentsCount: 0,
          media: [],
          poll: initialPoll,
        }}
      />
    ));

    fireEvent.click(screen.getByRole('radio', { name: /Teh/ }));

    expect(await screen.findByText('100%')).toBeTruthy();
    expect(screen.getByText('1 suara')).toBeTruthy();
    expect(api.post).toHaveBeenCalledWith('/posts/post-1/poll/vote', { optionId: 'b' });
  });
});

describe('MediaGrid', () => {
  const media = [
    { url: 'https://telestorage.pages.dev/a.png', alt: 'Pantai', width: 1200, height: 800 },
    { url: 'https://res.cloudinary.com/legacy/b.gif', provider: 'CLOUDINARY' },
  ];

  it('renders one tile per attachment with descriptive labels', () => {
    render(<MediaGrid media={media} postId="p1" />);
    expect(screen.getByRole('button', { name: /Buka gambar 1/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Buka gambar 2/i })).toBeTruthy();
    expect(screen.getByText('arsip')).toBeTruthy();
  });

  it('opens a lightbox on click and closes with Escape', () => {
    render(<MediaGrid media={media} postId="p1" />);
    fireEvent.click(screen.getByRole('button', { name: /Buka gambar 1/i }));

    const dialog = screen.getByRole('dialog', { name: 'Pratinjau media' });
    expect(within(dialog).getByText('1 / 2')).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps legacy Cloudinary URLs untouched', () => {
    render(<MediaGrid media={[media[1]]} postId="p1" />);
    const img = document.querySelector('img[src="https://res.cloudinary.com/legacy/b.gif"]');
    expect(img).toBeTruthy();
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(<MediaGrid media={[]} postId="p1" />);
    expect(container.firstChild).toBeNull();
  });
});

describe('CommentItem', () => {
  const comment = {
    id: 'c1',
    postId: 'p1',
    content: 'Komentar pertama',
    createdAt: new Date().toISOString(),
    author: { id: 'u_budi', username: 'budi', displayName: 'Budi' },
    reactions: [{ emoji: 'love', count: 2, reacted: false, label: 'Cinta' }],
    userReaction: null,
    reactionCount: 2,
    media: [],
  };

  const currentUser = { id: 'u_ana', username: 'ana', role: 'user' };

  it('shows the author, body and reaction summary', () => {
    render(withRouter(<CommentItem comment={comment} currentUser={currentUser} />));
    expect(screen.getByText('Budi')).toBeTruthy();
    expect(screen.getByText('Komentar pertama')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('renders comment images only once as image embeds', () => {
    const url = 'https://telestorage.pages.dev/comment/photo.png';
    const withImage = {
      ...comment,
      content: `Lihat ini ![Diagram arsitektur](${url})`,
      media: [{ url, alt: 'Diagram arsitektur', kind: 'IMAGE' }],
    };
    const { container } = render(withRouter(<CommentItem comment={withImage} currentUser={currentUser} />));

    expect(screen.getByText('Lihat ini')).toBeTruthy();
    expect(container.querySelector('.comment-content img')).toBeNull();
    expect(container.querySelector('.media-grid')).toBeNull();
    expect(container.querySelector('.comment-embed-list .embed-image-card')).toBeTruthy();
    expect(container.querySelector('.comment-embed-list img')?.getAttribute('alt')).toBe('Diagram arsitektur');
  });

  it('posts a reaction through the API', async () => {
    api.post.mockResolvedValueOnce({ data: { reactions: [], userReaction: 'like', reactionCount: 3 } });
    render(withRouter(<CommentItem comment={comment} currentUser={currentUser} />));

    fireEvent.click(screen.getByRole('button', { name: /Suka/ }));
    expect(api.post).toHaveBeenCalledWith('/comments/c1/react', { emoji: 'like' });
  });

  it('offers reply only on top-level comments', () => {
    const { unmount } = render(withRouter(<CommentItem comment={comment} currentUser={currentUser} onReply={() => {}} />));
    expect(screen.getByRole('button', { name: /Balas/ })).toBeTruthy();
    unmount();

    render(withRouter(<CommentItem comment={{ ...comment, id: 'c2', parentId: 'c1' }} currentUser={currentUser} depth={1} />));
    expect(screen.queryByRole('button', { name: /^Balas/ })).toBeNull();
  });

  it('renders a tombstone for deleted comments', () => {
    render(withRouter(<CommentItem comment={{ ...comment, isDeleted: true }} currentUser={currentUser} />));
    expect(screen.getByText('Komentar ini telah dihapus.')).toBeTruthy();
    expect(screen.queryByText('Komentar pertama')).toBeNull();
  });

  it('shows nested replies when expanded', () => {
    const replies = [{ ...comment, id: 'c9', parentId: 'c1', content: 'Balasan', author: { id: 'u_mod', username: 'moderator', displayName: 'Moderator' } }];
    render(withRouter(<CommentItem comment={comment} replies={replies} currentUser={currentUser} expanded onToggleReplies={() => {}} />));
    expect(screen.getByText('Balasan')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Sembunyikan 1 balasan/ })).toBeTruthy();
  });
});
