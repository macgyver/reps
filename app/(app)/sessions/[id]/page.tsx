import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getLastPerformances, getSessionWithSets } from "@/lib/sessions/data";
import { getWeightUnit } from "@/lib/settings/data";
import { SessionView } from "./session-view";

export default async function SessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  let { id } = await params;
  let editing = (await searchParams).edit !== undefined;
  let user = await getCurrentUser();
  if (!user) redirect("/login");

  let session = await getSessionWithSets(id);
  if (!session) notFound();
  if (session.userId !== user.id) redirect("/");

  let [lastPerformances, weightUnit] = await Promise.all([
    getLastPerformances(
      session.exercises.map((exercise) => exercise.exerciseId),
      id,
    ),
    getWeightUnit(),
  ]);

  return (
    <SessionView session={session} lastPerformances={Object.fromEntries(lastPerformances)} weightUnit={weightUnit} editing={editing} />
  );
}
