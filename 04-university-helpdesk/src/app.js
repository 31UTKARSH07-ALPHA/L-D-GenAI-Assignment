import express from 'express';
import { validateChatRequest } from './validation.js';

export function createApp({ helpdeskService }) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  app.post('/helpdesk/chat', async (req, res) => {
    const { data, errors } = validateChatRequest(req.body);
    if (errors) return res.status(400).json({ error: 'Invalid request', details: errors });

    try {
      const response = await helpdeskService.chat(data.prompt);
      return res.status(200).json({ response });
    } catch (err) {
      console.error(`[helpdesk] ${err.message}:`, err.cause?.message ?? '');
      return res.status(502).json({ error: 'The helpdesk assistant is unavailable right now. Please try again later.' });
    }
  });

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body must be valid JSON' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body is too large' });
    }
    console.error('[server] unexpected error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
