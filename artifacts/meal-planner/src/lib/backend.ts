// Pantrywise runs its API as a Supabase Edge Function and signs in with the same accounts as Essence.
import { createClient, type Session } from "@supabase/supabase-js";
import { setAuthTokenGetter, setBaseUrl } from "@workspace/api-client-react";

export const SUPABASE_URL = "https://cemdcftakocwhxvxzjwn.supabase.co";
const PUBLISHABLE_KEY = "sb_publishable_AfTVvUKDcWwlFcDNA-0MuA_moNCPTdA";
// Local development talks to a local API through the Vite proxy and needs no sign-in.
export const LOCAL = import.meta.env.VITE_LOCAL_API === "1";

export const supabase = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "pantrywise-auth" },
});

if (!LOCAL) {
  setBaseUrl(`${SUPABASE_URL}/functions/v1/pantrywise`);
  setAuthTokenGetter(async () => (await supabase.auth.getSession()).data.session?.access_token ?? null);
}

export type { Session };
