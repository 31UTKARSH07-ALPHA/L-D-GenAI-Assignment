import { z } from 'zod';

const requiredText = (field, max = 100) =>
  z
    .string({ error: `${field} must be a string` })
    .trim()
    .min(1, `${field} must not be empty`)
    .max(max, `${field} must be at most ${max} characters`);

export const careerRequestSchema = z.object({
  targetRole: requiredText('targetRole'),
  currentSkills: z
    .array(requiredText('each skill', 60), { error: 'currentSkills must be an array of strings' })
    .max(40, 'currentSkills may contain at most 40 skills')
    // Remove case-insensitive duplicates; an empty array is allowed (beginner).
    .transform((skills) => [...new Map(skills.map((s) => [s.toLowerCase(), s])).values()]),
  experienceLevel: requiredText('experienceLevel', 50),
  location: requiredText('location'),
  // Bonus: adapt the roadmap to the time available.
  weeksAvailable: z
    .number({ error: 'weeksAvailable must be a number' })
    .int('weeksAvailable must be a whole number')
    .min(1, 'weeksAvailable must be at least 1')
    .max(52, 'weeksAvailable must be at most 52')
    .optional(),
});

export function validateCareerRequest(body) {
  const result = careerRequestSchema.safeParse(body ?? {});
  if (result.success) return { data: result.data };
  return {
    errors: result.error.issues.map((issue) =>
      issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
    ),
  };
}
