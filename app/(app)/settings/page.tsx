import { getWeightUnit } from "@/lib/settings/data";
import { Changelist } from "./changelist";
import { WeightUnitSetting } from "./weight-unit-setting";
import styles from "./page.module.scss";

export default async function SettingsPage() {
  let weightUnit = await getWeightUnit();
  return (
    <main className={styles.main}>
      <h1>Settings</h1>
      <WeightUnitSetting weightUnit={weightUnit} />
      <h2 className={styles.heading}>Changes</h2>
      <Changelist />
    </main>
  );
}
