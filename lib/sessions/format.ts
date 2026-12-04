import type { WeightUnit } from "@/lib/weight-units";

type SetValues = { weight: number | null; weightUnit: WeightUnit; reps: number | null };

// "135 lb × 5"; reps keep their label only when there's no weight to give them context.
export function formatSet({ weight, weightUnit, reps }: SetValues): string {
  if (weight == null) return reps != null ? `${reps} reps` : "—";
  return reps != null ? `${weight} ${weightUnit} × ${reps}` : `${weight} ${weightUnit}`;
}

export function formatSets(sets: SetValues[], settings: string | null): string {
  let text = sets.map(formatSet).join(", ");
  return settings ? `${text} · ${settings}` : text;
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

// Time alone when it falls on the same day as `sameDayAs`; otherwise prefixed with the date.
export function formatTime(isoDate: string, sameDayAs?: string): string {
  let date = new Date(isoDate);
  let time = date.toLocaleTimeString(undefined, { timeStyle: "short" });
  if (!sameDayAs || date.toDateString() === new Date(sameDayAs).toDateString()) return time;
  return `${formatWeekdayMonthDay(isoDate)}, ${time}`;
}

export function formatWeekdayMonthDay(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString(undefined, { weekday: "short", month: "numeric", day: "numeric" });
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
