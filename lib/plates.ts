import type { WeightUnit } from "./weight-units";

// A standard bar and plate set per unit; only heavier weights get a hint.
const LOADING: Record<WeightUnit, { bar: number; above: number; plates: number[] }> = {
  lbs: { bar: 45, above: 80, plates: [45, 35, 25, 10, 5, 2.5] },
  kgs: { bar: 20, above: 36, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
};

// e.g. "Per side on a 45 lb bar: 2 × 35, 1 × 10, 1 × 2.5 lb", or null when
// the weight is light or can't be loaded exactly.
export function plateHint(weight: number | null, unit: WeightUnit): string | null {
  let { bar, above, plates } = LOADING[unit];
  if (weight === null || !(weight > above)) return null;
  let left = (weight - bar) / 2;
  let parts: string[] = [];
  for (let plate of plates) {
    let count = Math.floor(left / plate + 1e-9);
    if (!count) continue;
    parts.push(`${count} × ${plate}`);
    left -= count * plate;
  }
  let label = unit.slice(0, -1);
  return Math.abs(left) < 1e-9 ? `Per side on a ${bar} ${label} bar: ${parts.join(", ")} ${label}` : null;
}
