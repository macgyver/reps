import type { WeightUnit } from "./weight-units";

const PLATES: Record<WeightUnit, number[]> = {
  lbs: [45, 35, 25, 10, 5, 2.5],
  kgs: [25, 20, 15, 10, 5, 2.5, 1.25],
};

type Implement = { match: string; label: string; base: Record<WeightUnit, number> };

export const BARBELL: Implement = { match: "barbell", label: "barbell", base: { lbs: 44, kgs: 20 } };

// What the empty implement weighs, matched by exercise name, first match wins.
const IMPLEMENTS: Implement[] = [
  { match: "leg press", label: "leg press", base: { lbs: 182, kgs: 83 } },
  { match: "smith", label: "Smith machine", base: { lbs: 68, kgs: 31 } },
  BARBELL,
];

export function implementFor(exerciseName: string): Implement | undefined {
  let name = exerciseName.toLowerCase();
  return IMPLEMENTS.find(({ match }) => name.includes(match));
}

export function implementLabel(implement: Implement, unit: WeightUnit) {
  return `${implement.base[unit]} ${unit.slice(0, -1)} ${implement.label}`;
}

// e.g. "Per side on a 44 lb barbell: 2 × 45 lb (134 lb total)", the closest
// load at or under the weight; null when no plates are needed.
export function plateHint(implement: Implement, weight: number | null, unit: WeightUnit): string | null {
  if (weight === null) return null;
  let base = implement.base[unit];
  let left = (weight - base) / 2;
  if (!(left > 0)) return null;
  let parts: string[] = [];
  for (let plate of PLATES[unit]) {
    let count = Math.floor(left / plate + 1e-9);
    if (!count) continue;
    parts.push(`${count} × ${plate}`);
    left -= count * plate;
  }
  if (!parts.length) return null;
  let label = unit.slice(0, -1);
  let total = left > 1e-9 ? ` (${+(weight - left * 2).toFixed(2)} ${label} total)` : "";
  return `Per side on a ${implementLabel(implement, unit)}: ${parts.join(", ")} ${label}${total}`;
}
