import { SupabaseClient } from "@supabase/supabase-js";

// Typing for the data passed in local storage from middleware to endpoint in `res.local`
export type authenticatedResLocal = {
  supabase: SupabaseClient,
  user_id: string
}