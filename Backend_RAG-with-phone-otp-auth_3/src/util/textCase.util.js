/**
 * src/util/textCase.util.js
 *
 * One spelling for catalogue text, for EVERY product category.
 *
 *   "CPVC ELBOW 15MM"  -> "CPVC Elbow 15mm"
 *   "wall MOUNTED"     -> "Wall Mounted"
 *   "WALL HUNG WC"     -> "Wall Hung WC"
 *
 * It is deliberately CONSERVATIVE, because the chatbot and the category pages compare
 * values like "Wall Hung WC" or "Basin Mixer" exactly. It only touches words that are
 * ALL UPPERCASE or all lowercase. It never changes:
 *   - words that already have mixed case      ("Elbow", "iFlush", "McKenzie")
 *   - model codes / numbers with letters      ("T132DA1", "NS-1020", "3/4")
 *   - one/two-letter codes                    ("N/A", "S", "NS")
 *
 * Add your own all-caps abbreviations to ACRONYMS below.
 */

export const ACRONYMS = new Set([
  'PVC', 'CPVC', 'UPVC', 'PPR', 'PPRC', 'HDPE', 'LDPE', 'PE', 'PP', 'ABS',
  'SWR', 'CP', 'WC', 'EWC', 'IWC', 'SDR', 'ASTM', 'ISI', 'IS', 'BSP', 'NPT',
  'GI', 'MS', 'SS', 'UV', 'LED', 'RO', 'TDS', 'RAK', 'HCG', 'JAL',
]);

/** Lowercase when not the first word: "Wall Hung WC with Soft Close Seat". */
const SMALL_WORDS = new Set([
  'and', 'or', 'of', 'for', 'with', 'in', 'to', 'the', 'a', 'an', 'on', 'by',
]);

// 15mm, 1.5inch, 32x25mm, 25  ->  always lowercase
const SIZE_TOKEN = /^\d+(?:\.\d+)?(?:[x×]\d+(?:\.\d+)?)*(?:mm|cm|m|inch|in)?$/i;

function caseWord(word, isFirst, isFirstPart = true) {
  if (!word) return word;
  if (SIZE_TOKEN.test(word)) return word.toLowerCase();

  const upper = word.toUpperCase();
  if (ACRONYMS.has(upper)) return upper;

  // N/A, S, NS - short codes are kept (but a 2-letter word after a hyphen, POP-UP, is a word)
  if (/^[A-Z]{1,2}(\/[A-Z]{1,2})*$/.test(word) && (isFirstPart || word.length === 1)) return word;
  if (/\d/.test(word)) return word;                          // model codes, 3/4, 3/4"

  const hasLower = /[a-z]/.test(word);
  const hasUpper = /[A-Z]/.test(word);
  if (hasLower && hasUpper) return word;                     // already mixed case

  if (!isFirst && SMALL_WORDS.has(word.toLowerCase())) return word.toLowerCase();
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/** "CPVC ELBOW 15MM" -> "CPVC Elbow 15mm" */
export function smartCase(raw) {
  const text = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!text) return '';

  return text
    .split(' ')
    .map((token, tokenIndex) =>
      token
        .split('-')
        .map((part, partIndex) => caseWord(part, tokenIndex === 0 && partIndex === 0, partIndex === 0))
        .join('-'),
    )
    .join(' ');
}