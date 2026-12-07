import { tool } from 'langchain';
import { z } from 'zod';
import { getUniversityInformation, listTopics } from './universityLookup.js';

/**
 * Custom tool exposing internal university records to the agent.
 * The LLM only sees name/description/schema and requests a call; LangChain runs this
 * callback on the server. Zod validates the arguments — it does not prove a policy exists.
 */
export function createUniversityTool({ log = console.log } = {}) {
  return tool(
    async ({ topic }) => {
      const result = getUniversityInformation(topic);
      log(`[tool] get_university_information topic="${topic}" -> ${result.found ? `found "${result.topic}"` : 'not found'}`);
      return JSON.stringify(result);
    },
    {
      name: 'get_university_information',
      description:
        'Retrieves the official university policy or information for ONE topic from internal university records. ' +
        `Known topics: ${listTopics().join(', ')}. Returns { found, topic, information } or a not-found result. ` +
        'Call once per topic; call multiple times for questions covering several topics.',
      schema: z.object({
        topic: z
          .string()
          .trim()
          .min(1)
          .max(60)
          .describe(`A single university topic, ideally one of: ${listTopics().join(', ')} (e.g. "library" for opening hours).`),
      }),
    },
  );
}
