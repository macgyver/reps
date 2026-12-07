import { getUserSettings } from "@/lib/settings/data";
import { Changelist } from "./changelist";
import { HandleSetting } from "./handle-setting";
import { WeightUnitSetting } from "./weight-unit-setting";
import styles from "./page.module.scss";

export default async function SettingsPage() {
  let { weightUnit, handle } = await getUserSettings();
  return (
    <main className={styles.main}>
      <h1>Settings</h1>
      <HandleSetting handle={handle} />
      <WeightUnitSetting weightUnit={weightUnit} />
      <h2 className={styles.heading}>Changes</h2>
      <Changelist />
    </main>
  );
}
