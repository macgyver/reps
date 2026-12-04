"use client";

import { applyToWeightUnit } from "@/lib/changes/apply";
import { useChanges } from "@/lib/changes/hooks";
import { enqueue } from "@/lib/changes/store";
import { WEIGHT_UNITS, type WeightUnit } from "@/lib/weight-units";
import styles from "./page.module.scss";

export function WeightUnitSetting({ weightUnit: serverWeightUnit }: { weightUnit: WeightUnit }) {
  let weightUnit = applyToWeightUnit(serverWeightUnit, useChanges());
  return (
    <fieldset className={styles.unitGroup} aria-describedby="weight-unit-hint">
      <legend className={styles.heading}>Preferred weight unit</legend>
      <p id="weight-unit-hint" className={styles.hint}>
        Used for a new exercise&apos;s first set. After that, each exercise remembers the unit you last used.
      </p>
      <div className={styles.unitOptions}>
        {WEIGHT_UNITS.map((unit) => (
          <label key={unit} className={styles.unitOption}>
            <input
              type="radio"
              name="weightUnit"
              value={unit}
              checked={unit === weightUnit}
              required
              onChange={() => enqueue({ kind: "updateWeightUnit", weightUnit: unit }, `Set preferred weight unit to ${unit}`)}
            />
            {unit}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
