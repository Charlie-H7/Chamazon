// api/src/lib/supabase.ts

import {
  verifyCredentials,
  createContextClient,
} from "@supabase/server/core";

import type { Request } from "express";

// Takes in a request
/*
  checks the req headers for access token, 
  Verifys it,
  and returns a supabase client under the req credentials 
*/
export async function createAuthenticatedSupabaseClient(req: Request) {
  const authorization = req.headers.authorization;

  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7)
    : null;

  // https://supabase.com/docs/reference/server/primitives-verifycredentials -> verify that the thing that is here is like the way it should be.
  // 1. Why slice at 7 for the authorization heady 
  // 2. where the fuck does `apikey` come from
  // Also between `withSupabase` and `createContextClient` it said something about handling cors or something like that. Is this something I should be worried about??
  const { data: auth, error } = await verifyCredentials(
    { token, apikey: null },
    { auth: "user" }
  );

  if (error) {
    return { supabase: null, user_id: null, error };
  }

  const supabase = createContextClient({
    auth: {
      token: auth.token,
      keyName: auth.keyName,
    },
  });

  // return { supabase, user_id: auth.userClaims!.id, is_anonymous: auth.jwtClaims?.is_anonymous, error: null };

  // Temporary debugging USE THIS TO VERIFY WHAT INFO IS AVAILABLE WITHIN JWT CLAIMS (unclear in server/core `dont think it does tho https://supabase.com/docs/reference/server/primitives-verifycredentials`)
    console.log("User claims:", auth.userClaims);
    console.log("Is anonymous:", auth.jwtClaims?.["is_anonymous"]);
  return { supabase, user_id: auth.userClaims!.id , error: null };
}
