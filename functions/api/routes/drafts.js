// functions/api/routes/drafts.js
import { Hono } from 'hono';
import { authRequired } from '../middleware/auth.js';

const draftsApp = new Hono();

// Helper: convert draft to JSON
function draftToJSON(draft) {
  if (!draft) return null;
  const tags = typeof draft.tags === 'string' ? JSON.parse(draft.tags || '[]') : (draft.tags || []);
  return {
    id: draft.id,
    content: draft.content || '',
    tags,
    embedUrl: draft.embedUrl || '',
    mood: draft.mood || 'default',
    title: draft.title || '',
    updatedAt: draft.updatedAt,
    createdAt: draft.createdAt,
    preview: (draft.content || '').slice(0, 120) + ((draft.content || '').length > 120 ? '...' : ''),
    wordCount: (draft.content || '').trim().split(/\s+/).filter(Boolean).length
  };
}

// GET /drafts — List all user drafts
draftsApp.get('/', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');

  try {
    const drafts = await prisma.draft.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 50
    });
    return c.json({ drafts: drafts.map(draftToJSON) });
  } catch (e) {
    console.error('Error fetching drafts:', e);
    return c.json({ error: 'Gagal memuat drafts' }, 500);
  }
});

// POST /drafts — Save a new draft
draftsApp.post('/', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const body = await c.req.json().catch(() => ({}));
  const { content, tags, embedUrl, mood, title } = body;

  if (!content || !content.trim()) {
    return c.json({ error: 'Konten draft tidak boleh kosong' }, 400);
  }

  try {
    const draft = await prisma.draft.create({
      data: {
        userId,
        content: content.trim(),
        tags: tags || [],
        embedUrl: embedUrl || '',
        mood: mood || 'default',
        title: (title || '').trim().slice(0, 200)
      }
    });
    return c.json({ draft: draftToJSON(draft) }, 201);
  } catch (e) {
    console.error('Error creating draft:', e);
    return c.json({ error: 'Gagal menyimpan draft' }, 500);
  }
});

// PUT /drafts/:id — Update an existing draft
draftsApp.put('/:id', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const draftId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const { content, tags, embedUrl, mood, title } = body;

  const existing = await prisma.draft.findUnique({ where: { id: draftId } });
  if (!existing) return c.json({ error: 'Draft tidak ditemukan' }, 404);
  if (existing.userId !== userId) return c.json({ error: 'Bukan milik Anda' }, 403);

  const update = {};
  if (content !== undefined) update.content = content.trim();
  if (tags !== undefined) update.tags = tags;
  if (embedUrl !== undefined) update.embedUrl = embedUrl;
  if (mood !== undefined) update.mood = mood;
  if (title !== undefined) update.title = String(title).trim().slice(0, 200);

  try {
    const draft = await prisma.draft.update({ where: { id: draftId }, data: update });
    return c.json({ draft: draftToJSON(draft) });
  } catch (e) {
    console.error('Error updating draft:', e);
    return c.json({ error: 'Gagal update draft' }, 500);
  }
});

// DELETE /drafts/:id — Delete a draft
draftsApp.delete('/:id', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const draftId = c.req.param('id');

  const existing = await prisma.draft.findUnique({ where: { id: draftId } });
  if (!existing) return c.json({ error: 'Draft tidak ditemukan' }, 404);
  if (existing.userId !== userId) return c.json({ error: 'Bukan milik Anda' }, 403);

  await prisma.draft.delete({ where: { id: draftId } });
  return c.json({ ok: true });
});

export default draftsApp;
