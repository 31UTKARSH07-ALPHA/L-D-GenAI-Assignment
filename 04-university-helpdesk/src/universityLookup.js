import { universityInformation } from './data/universityInformation.js';

/** Common alternative wordings mapped to canonical topics (plain JavaScript, no AI). */
const ALIASES = {
  exam: 'examination', exams: 'examination', examinations: 'examination', 'end-term': 'examination', 'end term': 'examination',
  fee: 'fees', 'fee payment': 'fees', tuition: 'fees', payment: 'fees',
  'library hours': 'library', 'library timings': 'library',
  assignment: 'assignments', 'late submission': 'assignments', 'late submissions': 'assignments', submission: 'assignments',
  scholarships: 'scholarship', 'merit scholarship': 'scholarship',
  'minimum attendance': 'attendance',
};

const normalise = (text) => String(text ?? '').toLowerCase().replace(/[^a-z0-9%\- ]/g, ' ').replace(/\s+/g, ' ').trim();

export function listTopics(data = universityInformation) {
  return data.map((entry) => entry.topic);
}

/**
 * Looks up one topic: exact match -> alias -> singular/plural or contained match.
 * Returns { found: true, topic, information } or { found: false, ... } — never invents data.
 */
export function getUniversityInformation(topic, data = universityInformation) {
  const query = normalise(topic);
  const byTopic = (t) => data.find((entry) => entry.topic === t);

  const match =
    byTopic(query) ??
    byTopic(ALIASES[query]) ??
    data.find((entry) => query && (query.includes(entry.topic) || entry.topic.includes(query) || `${query}s` === entry.topic));

  if (match) return { found: true, topic: match.topic, information: match.information };
  return {
    found: false,
    requestedTopic: String(topic ?? ''),
    message: 'No information is available for this topic in the university records.',
    availableTopics: listTopics(data),
  };
}
