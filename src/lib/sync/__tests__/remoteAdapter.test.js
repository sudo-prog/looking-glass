import { createRemoteAdapter } from '../remoteAdapter.js';
import { isSupabaseConfigured, initSupabaseClient, resetSupabaseClient } from '../supabaseClient.js';

describe('RemoteAdapter', () => {
  test('fetchRemoteState normalises snake_case rows', async () => {
    const fakeClient = {
      rest: vi.fn()
        .mockResolvedValueOnce([{ id: 'c1', updated_at: 5 }])
        .mockResolvedValueOnce([]),
    };
    const adapter = createRemoteAdapter({ client: fakeClient });
    const result = await adapter.fetchRemoteState();
    expect(result.canvases[0].updatedAt).toBe(5);
  });

  test('pushLocalState POSTs with merge-duplicates', async () => {
    const fakeClient = {
      rest: vi.fn().mockResolvedValue({ canvases: [{ id: 'c1', updated_at: 5 }], items: [] }),
    };
    const adapter = createRemoteAdapter({ client: fakeClient });
    await adapter.pushLocalState({ canvases: [{ id: 'c1', updated_at: 5 }], items: [] });
    expect(fakeClient.rest).toHaveBeenCalledWith('/canvases', { method: 'POST', body: [{ id: 'c1', updated_at: 5 }] });
  });

  test('pushLocalState skips empty collections', async () => {
    const adapter = createRemoteAdapter({ client: { rest: vi.fn() } });
    const result = await adapter.pushLocalState({ canvases: [], items: [] });
    expect(result.pushed).toBe(0);
  });

  test('rest() errors surface as a thrown Error', async () => {
    resetSupabaseClient();
    // Set required env vars for initSupabaseClient to succeed
    process.env.VITE_SUPABASE_URL = 'https://example.com';
    process.env.VITE_SUPABASE_ANON_KEY = 'public-anon-key';
    
    // stub fetch to return error response
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'nope',
    });
    
    try {
      const client = initSupabaseClient();
      await expect(client.rest('/canvases')).rejects.toThrow(/Supabase REST 401/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test('isSupabaseConfigured is false without env vars', () => {
    resetSupabaseClient();
    // Set env vars to undefined to ensure isSupabaseConfigured returns false
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.VITE_SUPABASE_ANON_KEY;
    expect(isSupabaseConfigured()).toBe(false);
  });
});