import type { Exercise } from "./data";

function singular(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && /(ss|sh|ch|x|z)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

// Case, punctuation, word order and simple plurals don't distinguish
// exercises: "Bench Presses" and "press, bench" share a key. The raw key keeps
// the spelling so typos like "squatss" or "pres" are one edit from the original.
function keys(name: string): [string, string] {
  let words = name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return [words.map(singular).sort().join(" "), words.sort().join(" ")];
}

function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

// An existing exercise that's probably the same thing under a different
// spelling. Added words ("deficit bench press") are deliberate variants and
// don't count.
export function findSimilarExercise(name: string, exercises: Exercise[]): Exercise | undefined {
  let [target, raw] = keys(name);
  if (!target) return undefined;
  return exercises.find((exercise) => {
    let [other, otherRaw] = keys(exercise.name);
    return (
      other === target ||
      (target.length >= 6 && (withinOneEdit(target, other) || withinOneEdit(raw, otherRaw)))
    );
  });
}
