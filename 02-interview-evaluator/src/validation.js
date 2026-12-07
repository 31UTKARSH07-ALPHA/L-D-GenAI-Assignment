import { z } from 'zod';

export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];

const requiredText = (field, max) =>
  z
    .string({ error: `${field} must be a string` })
    .trim()
    .min(1, `${field} must not be empty`)
    .max(max, `${field} must be at most ${max} characters`);

export const evaluationRequestSchema = z.object({
  topic: requiredText('topic', 100),
  difficulty: z
    .string({ error: 'difficulty must be a string' })
    .trim()
    .toLowerCase()
    .pipe(z.enum(DIFFICULTIES, { error: `difficulty must be one of: ${DIFFICULTIES.join(', ')}` })),
  question: requiredText('question', 1000),
  candidateAnswer: requiredText('candidateAnswer', 4000),
  // Bonus: optional reference answer to evaluate against.
  referenceAnswer: requiredText('referenceAnswer', 4000).optional(),
});

export function validateEvaluationRequest(body) {
  const result = evaluationRequestSchema.safeParse(body ?? {});
  if (result.success) return { data: result.data };
  return {
    errors: result.error.issues.map((issue) =>
      issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
    ),
  };
}
