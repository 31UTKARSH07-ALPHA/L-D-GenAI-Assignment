import { z } from 'zod';

export const chatRequestSchema = z.object({
  prompt: z
    .string({ error: 'prompt must be a string' })
    .trim()
    .min(1, 'prompt must not be empty')
    .max(1000, 'prompt must be at most 1000 characters'),
  // Bonus: explicit user authorization required for add_expense to modify data.
  authorizeExpenseChanges: z.boolean({ error: 'authorizeExpenseChanges must be a boolean' }).optional().default(false),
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
