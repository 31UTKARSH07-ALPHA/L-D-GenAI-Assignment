import express from 'express';
import { validateCareerRequest } from './validation.js';

export function createApp({ careerService }) {
  const app = express();
  app.use(express.json({ limit: '20kb' }));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  app.post('/career/analyze', async (req, res) => {
    const { data, errors } = validateCareerRequest(req.body);
    if (errors) return res.status(400).json({ error: 'Invalid request', details: errors });

    try {
      const response = await careerService.analyze(data);
      return res.status(200).json({ response });
    } catch (err) {
      console.error(`[career] ${err.message}:`, err.cause?.message ?? '');
      return res.status(502).json({
        error: 'The career research agent could not complete the analysis (AI or search service failure). Please try again later.',
      });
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
