export const WEIGHT_UNITS = ["lbs", "kgs"] as const;

export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export function isWeightUnit(value: unknown): value is WeightUnit {
  return WEIGHT_UNITS.includes(value as WeightUnit);
}
