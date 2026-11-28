/**
 * searchTokens for Firestore array-contains search (data-model.md section 7.2):
 * lowercase words plus their 3+ letter prefixes, at most 60.
 */
export function searchTokens(...parts: Array<string | null | undefined>): string[] {
  const out = new Set<string>();
  for (const word of parts.join(' ').toLowerCase().split(/[^a-z0-9]+/)) {
    if (!word) continue;
    out.add(word);
    for (let i = 3; i < word.length; i++) out.add(word.slice(0, i));
    if (out.size >= 60) break;
  }
  return [...out].slice(0, 60);
}
