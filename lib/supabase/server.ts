import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

// Used inside Server Components, Route Handlers and Server Actions.
// Reads/writes the auth cookie so Supabase knows which user is asking.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // called from a Server Component that can't set cookies —
            // middleware.ts below refreshes the session instead.
          }
        },
      },
    }
  );
}
