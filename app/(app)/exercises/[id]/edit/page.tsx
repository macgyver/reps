import { notFound, redirect } from "next/navigation";
import { getCurrentUser, getIsAdmin } from "@/lib/auth/session";
import { getExercise, getExercises, getExerciseUsage } from "@/lib/exercises/data";
import styles from "../../form.module.scss";
import { EditExerciseForm } from "./edit-exercise-form";
import { DeleteExercise, RecentSessions } from "./exercise-usage";
import { MergeExercise } from "./merge-exercise";

export default async function EditExercisePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  let { id } = await params;
  let [exercise, exercises, user, usage, isAdmin] = await Promise.all([
    getExercise(id),
    getExercises(),
    getCurrentUser(),
    getExerciseUsage(id),
    getIsAdmin(),
  ]);

  if (!exercise) notFound();
  let isOwner = exercise.createdBy === user?.id;
  if (!isOwner && !isAdmin) redirect("/exercises");

  let otherExercises = exercises.filter((e) => e.id !== exercise.id);

  return (
    <main className={styles.main}>
      <h1>{isOwner ? "Edit exercise" : exercise.name}</h1>
      {isOwner ? <EditExerciseForm exercise={exercise} otherExercises={otherExercises} /> : null}
      <RecentSessions usage={usage} renderId={crypto.randomUUID()} />
      {isAdmin ? <MergeExercise exercise={exercise} otherExercises={otherExercises} /> : null}
      {isOwner ? <DeleteExercise exerciseId={exercise.id} name={exercise.name} sessionCount={usage.sessionCount} /> : null}
    </main>
  );
}
