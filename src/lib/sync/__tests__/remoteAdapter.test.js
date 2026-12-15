import { createRemoteAdapter } from '../remoteAdapter.js';
import { isSupabaseConfigured, initSupabaseClient, resetSupabaseClient } from '../supabaseClient.js';

describe('RemoteAdapter', () => {
  test('fetchRemoteState maps rows into the local shape', async () => {
    const fakeClient = {
      rest: vi.fn()
        .mockResolvedValueOnce([{ id: 'c1', title: 'Canvas One', updated_at: 5, viewport: '{"x":0,"y":0,"scale":1}' }])
        .mockResolvedValueOnce([]),
    };
    const adapter = createRemoteAdapter({ client: fakeClient });
    const result = await adapter.fetchRemoteState();
    // The wire row's `title` and JSON `viewport` become the local shape's
    // `name` and parsed viewport.
    expect(result.canvases[0].name).toBe('Canvas One');
    expect(result.canvases[0].viewport).toEqual({ x: 0, y: 0, scale: 1 });
  });

  test('fetchRemoteState parses the items payload column', async () => {
    const fakeClient = {
      rest: vi.fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{
          id: 'i1', canvas_id: 'c1', type: 'note', x: 10, y: 20,
          payload: JSON.stringify({ content: { title: 'Hi' }, meta: { tags: ['a'] }, style: {} }),
          updated_at: '2026-01-01T00:00:00.000Z',
        }]),
    };
    const adapter = createRemoteAdapter({ client: fakeClient });
    const result = await adapter.fetchRemoteState();
    expect(result.items[0].content.title).toBe('Hi');
    expect(result.items[0].meta.tags).toEqual(['a']);
    expect(typeof result.items[0].updated_at).toBe('number');
  });

  test('pushLocalState POSTs the wire shape with merge-duplicates', async () => {
    const fakeClient = {
      rest: vi.fn().mockResolvedValue({ canvases: [{ id: 'c1', updated_at: 5 }], items: [] }),
    };
    const adapter = createRemoteAdapter({ client: fakeClient });
    await adapter.pushLocalState({
      canvases: [{ id: 'c1', name: 'Canvas One', updated_at: 5 }],
      items: [],
    });
    const call = fakeClient.rest.mock.calls.find(c => c[0] === '/canvases');
    expect(call[1].method).toBe('POST');
    expect(call[1].body[0].id).toBe('c1');
    // The canvas name goes on the wire as `title`.
    expect(call[1].body[0].title).toBe('Canvas One');
  });

  test('pushLocalState packs item content into the payload column', async () => {
    const fakeClient = { rest: vi.fn().mockResolvedValue([]) };
    const adapter = createRemoteAdapter({ client: fakeClient });
    await adapter.pushLocalState({
      canvases: [],
      items: [{ id: 'i1', canvas_id: 'c1', type: 'note', x: 1, y: 2,
                content: { title: 'Hi' }, meta: { tags: [] }, style: {}, updated_at: 5 }],
    });
    const call = fakeClient.rest.mock.calls.find(c => c[0] === '/items');
    expect(call[1].method).toBe('POST');
    expect(JSON.parse(call[1].body[0].payload).content.title).toBe('Hi');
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