import { createClient } from "@/lib/supabase/server";
import type { WeightUnit } from "@/lib/weight-units";

export async function getUserSettings(): Promise<{ weightUnit: WeightUnit; handle: string | null }> {
  let supabase = await createClient();
  let { data, error } = await supabase.from("user_settings").select("weight_unit, handle").maybeSingle();
  if (error) throw error;
  return { weightUnit: data?.weight_unit ?? "lbs", handle: data?.handle ?? null };
}

export async function getWeightUnit(): Promise<WeightUnit> {
  return (await getUserSettings()).weightUnit;
}
