/**
 * Code-level guard against fabricated links: every URL in the final answer should
 * appear in the content returned by the search tool during the same run.
 */
const URL_PATTERN = /https?:\/\/[^\s"'<>)\]]+/g;

const clean = (url) => url.replace(/[.,;:!?]+$/, '').replace(/\/$/, '');

export function extractUrls(text) {
  return [...new Set((String(text).match(URL_PATTERN) ?? []).map(clean))];
}

/** Returns { cited, verified, unverified } comparing answer URLs with tool-result URLs. */
export function verifyCitedUrls(answerText, toolResultTexts) {
  const retrieved = new Set(toolResultTexts.flatMap(extractUrls));
  const cited = extractUrls(answerText);
  const unverified = cited.filter((u) => !retrieved.has(u));
  return { cited: cited.length, verified: cited.length - unverified.length, unverified };
}
