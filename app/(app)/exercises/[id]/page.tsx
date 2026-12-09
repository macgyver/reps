import { notFound } from "next/navigation";
import { getCurrentUser, getIsAdmin } from "@/lib/auth/session";
import { getExercise, getExerciseUsage } from "@/lib/exercises/data";
import styles from "../form.module.scss";
import { RecentSessions } from "./edit/exercise-usage";
import { ExerciseView } from "./exercise-view";

export default async function ExercisePage({ params }: { params: Promise<{ id: string }> }) {
  let { id } = await params;
  let [exercise, user, usage, isAdmin] = await Promise.all([
    getExercise(id),
    getCurrentUser(),
    getExerciseUsage(id),
    getIsAdmin(),
  ]);
  if (!exercise) notFound();

  return (
    <main className={styles.main}>
      <ExerciseView exercise={exercise} canEdit={isAdmin || exercise.createdBy === user?.id} />
      <RecentSessions usage={usage} renderId={crypto.randomUUID()} />
    </main>
  );
}
