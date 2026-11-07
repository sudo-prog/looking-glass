/**
 * LOOKING GLASS — Supabase REST client (lazy singleton, ESM-safe)
 *
 * Reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from import.meta.env.
 * Talks to Supabase PostgREST over fetch — no @supabase/supabase-js dependency,
 * no CommonJS require(), so the module stays import-safe in a bare Node ESM
 * context and in the Vite browser build.
 */

let clientInstance = null;
let cachedConfig = null;

function readConfig() {
  if (cachedConfig) return cachedConfig;
  const env = (import.meta && import.meta.env) || {};
  const rawUrl = env.VITE_SUPABASE_URL || '';
  cachedConfig = {
    url: String(rawUrl).replace(/\/+$/, ''),
    anonKey: env.VITE_SUPABASE_ANON_KEY || '',
  };
  return cachedConfig;
}

/**
 * True when both Supabase env vars are present. Never throws.
 * @returns {boolean}
 */
export function isSupabaseConfigured() {
  const { url, anonKey } = readConfig();
  return Boolean(url && anonKey);
}

/**
 * Initialise and return the REST client (synchronous by design).
 * @returns {{ url: string, anonKey: string, rest: Function }}
 * @throws {Error} If environment variables are missing
 */
export function initSupabaseClient() {
  if (clientInstance) return clientInstance;

  const { url, anonKey } = readConfig();
  if (!url || !anonKey) {
    throw new Error(
      'Missing Supabase environment variables. ' +
      'Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
    );
  }

  clientInstance = {
    url,
    anonKey,

    /**
     * Perform a PostgREST request against the project.
     * @param {string} path - e.g. '/canvases?select=*'
     * @param {{method?: string, body?: any, headers?: Object, query?: Object}} [opts]
     * @returns {Promise<any>}
     */
    async rest(path, { method = 'GET', body, headers = {}, query } = {}) {
      const qs = query ? `?${new URLSearchParams(query).toString()}` : '';
      const requestHeaders = {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
        ...headers,
      };
      if (method === 'POST' || method === 'PATCH') {
        requestHeaders.Prefer = requestHeaders.Prefer || 'resolution=merge-duplicates,return=representation';
      }

      const res = await fetch(`${url}/rest/v1${path}${qs}`, {
        method,
        headers: requestHeaders,
        body: body === undefined ? undefined : JSON.stringify(body),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Supabase REST ${res.status}: ${text}`);
      }
      if (res.status === 204) return null;
      const text = await res.text();
      if (!text) return null;
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    },
  };

  return clientInstance;
}

/**
 * Reset the client (mainly for testing).
 */
export function resetSupabaseClient() {
  clientInstance = null;
  cachedConfig = null;
}