export function formatSet(weight: number | null, reps: number | null): string {
  return (
    [weight != null ? `${weight} lb` : null, reps != null ? `${reps} reps` : null]
      .filter(Boolean)
      .join(" × ") || "—"
  );
}

export function formatSets(sets: { weight: number | null; reps: number | null }[], settings: string | null): string {
  let text = sets.map((set) => formatSet(set.weight, set.reps)).join(", ");
  return settings ? `${text} · Settings: ${settings}` : text;
}

// Numeric day/month and hour/minute only — e.g. "9/27, 3:05 PM". For a list
// of recent sessions, year and seconds just add noise.
export function formatSessionDate(isoDate: string): string {
  return new Date(isoDate).toLocaleString(undefined, {
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatMonthDay(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString(undefined, { month: "numeric", day: "numeric" });
}

export function formatTimeAgo(isoDate: string): string {
  let seconds = Math.round((Date.now() - new Date(isoDate).getTime()) / 1000);
  if (seconds < 60) return "just now";
  let formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "always", style: "short" });
  if (seconds < 3600) return formatter.format(-Math.floor(seconds / 60), "minute");
  if (seconds < 86400) return formatter.format(-Math.floor(seconds / 3600), "hour");
  return formatter.format(-Math.floor(seconds / 86400), "day");
}
