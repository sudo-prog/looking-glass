/**
 * LOOKING GLASS — Supabase Client (Lazy Singleton)
 * Reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from import.meta.env.
 * Throws a clear error if not set (to avoid silent failures).
 * Does not create a client at module level to allow building without env vars.
 */

let supabaseClientInstance = null;

/**
 * Initialize and return the Supabase client.
 * @returns {Object} The Supabase client instance
 * @throws {Error} If environment variables are missing
 */
export function initSupabaseClient() {
  if (supabaseClientInstance) {
    return supabaseClientInstance;
  }

  const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = import.meta.env;

  if (!VITE_SUPABASE_URL || !VITE_SUPABASE_ANON_KEY) {
    throw new Error(
      'Missing Supabase environment variables. ' +
      'Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
    );
  }

  // Dynamically import supabase to avoid bundling it if not used
  // Note: In a real build, we would rely on the dependency being present.
  // We are assuming the user will install @supabase/supabase-js
  // For now, we'll create a placeholder that throws if not installed.
  // In practice, we would do: import { createClient } from '@supabase/supabase-js'
  // But to keep the module import-safe, we wrap the import in a try/catch and throw a helpful error.
  try {
    const { createClient } = require('@supabase/supabase-js');
    supabaseClientInstance = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY);
  } catch (e) {
    throw new Error(
      '@supabase/supabase-js is not installed. ' +
      'Please install it with: pnpm add @supabase/supabase-js'
    );
  }

  return supabaseClientInstance;
}

/**
 * Reset the client (mainly for testing)
 */
export function resetSupabaseClient() {
  supabaseClientInstance = null;
}