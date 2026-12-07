import { createClient } from "@/lib/supabase/server";

export async function getCurrentUser() {
  let supabase = await createClient();
  let {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

// RLS only lets a user see their own admins row, so any row means yes.
export async function getIsAdmin() {
  let supabase = await createClient();
  let { data, error } = await supabase.from("admins").select("user_id").limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}
