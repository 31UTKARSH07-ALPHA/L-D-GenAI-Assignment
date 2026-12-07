import 'dotenv/config';

export const config = {
  apiKey: process.env.GOOGLE_API_KEY?.trim(),
  model: process.env.GEMINI_MODEL?.trim(),
  port: Number(process.env.PORT) || 3005,
};

/** Fail fast at startup if required configuration is missing (never prints secret values). */
export function assertConfig() {
  const missing = [];
  if (!config.apiKey) missing.push('GOOGLE_API_KEY');
  if (!config.model) missing.push('GEMINI_MODEL');
  if (missing.length) {
    throw new Error(`Missing required environment variable(s): ${missing.join(', ')}. See .env.example.`);
  }
}
