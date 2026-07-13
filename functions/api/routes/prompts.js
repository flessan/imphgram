// functions/api/routes/prompts.js
import { Hono } from 'hono';
import { authOptional } from '../middleware/auth.js';

const promptsApp = new Hono();

// GET /prompts/today — Get today's writing prompt
promptsApp.get('/today', authOptional, async (c) => {
  const prisma = c.get('prisma');

  try {
    // Rotate daily: use day-of-year as seed
    const now = new Date();
    const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);

    const prompts = await prisma.dailyPrompt.findMany({
      where: { active: true },
      orderBy: { createdAt: 'asc' }
    });

    if (prompts.length === 0) {
      return c.json({
        prompt: { id: 'default', text: 'Apa yang ingin kamu tulis hari ini?', category: 'general' }
      });
    }

    const selected = prompts[dayOfYear % prompts.length];
    return c.json({
      prompt: {
        id: selected.id,
        text: selected.text,
        category: selected.category
      }
    });
  } catch (e) {
    console.error('Error fetching prompt:', e);
    return c.json({
      prompt: { id: 'default', text: 'Tuliskan ide terbaikmu hari ini ✍️', category: 'general' }
    });
  }
});

// GET /prompts — List all prompts (for admin)
promptsApp.get('/', authOptional, async (c) => {
  const prisma = c.get('prisma');
  try {
    const prompts = await prisma.dailyPrompt.findMany({
      where: { active: true },
      orderBy: { createdAt: 'desc' }
    });
    return c.json({ prompts });
  } catch (e) {
    return c.json({ prompts: [] });
  }
});

export default promptsApp;
