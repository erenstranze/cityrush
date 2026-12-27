import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { getPublicSupabaseEnv } from "@/lib/env";

export async function createSupabaseServerClient() {
  // Auth helpers read the current time and cookies. Exclude them from every
  // prerender pass (including partial-prefetch runtime prerenders) so the
  // session is always resolved at request time.
  await io();
  const cookieStore = await cookies();
  const { url, anonKey } = getPublicSupabaseEnv();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called inside a Server Component where setting cookies is a no-op;
          // middleware handles session cookie refreshes.
        }
      },
    },
  });
}
