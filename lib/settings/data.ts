import { createClient } from "@/lib/supabase/server";
import type { WeightUnit } from "@/lib/weight-units";

export async function getWeightUnit(): Promise<WeightUnit> {
  let supabase = await createClient();
  let { data, error } = await supabase.from("user_settings").select("weight_unit").maybeSingle();
  if (error) throw error;
  return data?.weight_unit ?? "lbs";
}
