import { z } from 'zod';
import { ALLOWED_TONES } from './policies.js';

const requiredText = (field, max) =>
  z
    .string({ error: `${field} must be a string` })
    .trim()
    .min(1, `${field} must not be empty`)
    .max(max, `${field} must be at most ${max} characters`);

export const supportRequestSchema = z.object({
  customerName: requiredText('customerName', 100),
  complaint: requiredText('complaint', 2000),
  tone: z
    .string({ error: 'tone must be a string' })
    .trim()
    .toLowerCase()
    .pipe(z.enum(ALLOWED_TONES, { error: `tone must be one of: ${ALLOWED_TONES.join(', ')}` })),
});

/** Returns { data } on success or { errors: string[] } on failure. */
export function validateSupportRequest(body) {
  const result = supportRequestSchema.safeParse(body ?? {});
  if (result.success) return { data: result.data };
  return {
    errors: result.error.issues.map((issue) =>
      issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
    ),
  };
}
