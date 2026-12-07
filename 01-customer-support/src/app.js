import express from 'express';
import { validateSupportRequest } from './validation.js';
import { UpstreamError } from './errors.js';

export function createApp({ supportService }) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  app.post('/support/reply', async (req, res) => {
    // Validate BEFORE any paid model call.
    const { data, errors } = validateSupportRequest(req.body);
    if (errors) return res.status(400).json({ error: 'Invalid request', details: errors });

    try {
      const response = await supportService.generateReply(data);
      return res.status(200).json({ response });
    } catch (err) {
      const reason = err instanceof UpstreamError ? err.message : 'Unexpected error';
      console.error(`[support] ${reason}:`, err.cause?.message ?? err.message);
      return res
        .status(502)
        .json({ error: 'The AI service could not generate a reply. Please try again later.' });
    }
  });

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  // Malformed JSON and other unexpected errors.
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
