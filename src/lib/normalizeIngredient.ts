const DASH_PATTERN = /[‐‑‒–—―−]/g
const PUNCTUATION_PATTERN = /[.,;:!?/\\()[\]{}'"“”‘’]/g

/**
 * Normaliserar en sökterm utan att translitterera svenska å, ä eller ö.
 * Samma regler finns i den reproducerbara Python-pipelinen.
 */
export function normalizeIngredientTerm(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('sv-SE')
    .replace(DASH_PATTERN, '-')
    .replace(/\be\s+(\d{3,4})([a-z]{0,3})\b/g, 'e$1$2')
    .replace(PUNCTUATION_PATTERN, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
