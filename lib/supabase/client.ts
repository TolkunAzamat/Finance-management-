import { createBrowserClient } from '@supabase/ssr';

// Used inside Client Components ('use client') that need to react to
// auth state directly in the browser (e.g. the login form).
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
