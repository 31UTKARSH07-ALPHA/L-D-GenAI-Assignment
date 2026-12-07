import { GoogleGenAI } from '@google/genai';
import { config } from './config.js';

/**
 * One reusable GoogleGenAI client for the whole process.
 * It is created lazily on first use so tests can run without an API key.
 */
let client;

export function getGeminiClient() {
  if (!client) client = new GoogleGenAI({ apiKey: config.apiKey });
  return client;
}
