import { z } from 'zod';

export const chatRequestSchema = z.object({
  prompt: z
    .string({ error: 'prompt must be a string' })
    .trim()
    .min(1, 'prompt must not be empty')
    .max(1000, 'prompt must be at most 1000 characters'),
});

export function validateChatRequest(body) {
  const result = chatRequestSchema.safeParse(body ?? {});
  if (result.success) return { data: result.data };
  return {
    errors: result.error.issues.map((issue) =>
      issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
    ),
  };
}
