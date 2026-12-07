// Letters from any alphabet (each with up to 4 accent marks), digits, _, -
// and emoji. Case-sensitive. NFC-normalized so "é" typed two ways is one
// handle. Length counts code points to match the DB's char_length, so an
// emoji like 🏋️‍♀️ uses several. The DB constraint (db/schema.ts) enforces a
// looser version of this, since Postgres regexes lack Unicode classes.
export const HANDLE_MAX = 47;
export const HANDLE_RULES = `Up to ${HANDLE_MAX} letters (any alphabet), numbers, emoji, _ or -.`;

// `v` flag via the constructor: TS rejects it in literals below an ES2024 target.
const EMOJI = new RegExp("^\\p{RGI_Emoji}$", "v");
// A grapheme can hold several base letters (Indic conjuncts), each with marks.
const TEXT = /^(?:[\p{L}\p{N}_-]\p{M}{0,4})+$/u;
const INVISIBLE = /\p{Default_Ignorable_Code_Point}/u;
const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function normalizeHandle(handle: string) {
  return handle.normalize("NFC");
}

export function handleProblem(handle: string): string | null {
  if ([...handle].length > HANDLE_MAX) return `Too long: ${HANDLE_MAX} characters at most.`;
  for (let { segment } of segmenter.segment(handle)) {
    if (EMOJI.test(segment)) continue;
    if (INVISIBLE.test(segment) || !TEXT.test(segment)) return HANDLE_RULES;
  }
  return null;
}
