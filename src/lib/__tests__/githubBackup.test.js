import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { backupToGitHub, runBackup, toBase64Utf8 } from '../githubBackup';

const CFG = {
  token: 'tok',
  owner: 'octo',
  repo: 'lg-backup',
  branch: 'main',
  path: 'looking-glass-backup/canvas.json',
  enabled: false,
};

describe('toBase64Utf8', () => {
  it('round-trips ASCII', () => {
    const out = toBase64Utf8('hello world');
    expect(Buffer.from(out, 'base64').toString('utf8')).toBe('hello world');
  });

  it('round-trips unicode + emoji', () => {
    const s = 'h\u00e9llo w\u00f6rld \ud83d\udc4b\ud83d\ude80';
    const out = toBase64Utf8(s);
    expect(Buffer.from(out, 'base64').toString('utf8')).toBe(s);
  });
});

describe('backupToGitHub', () => {
  let calls;

  const mockFetch = (responder) => {
    calls = [];
    const fn = async (input, init = {}) => {
      const url = typeof input === 'string' ? input : String(input);
      calls.push({ url, method: init.method, headers: init.headers, body: init.body });
      return responder(calls[calls.length - 1]);
    };
    vi.stubGlobal('fetch', fn);
  };

  beforeEach(() => {
    // stub localStorage like in useStore.test.js
    vi.stubGlobal('localStorage', {
      _store: {},
      getItem(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; },
      setItem(k, v) { this._store[k] = String(v); },
      removeItem(k) { delete this._store[k]; },
      clear() { this._store = {}; },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('GET 404 -> PUT create without sha', async () => {
    mockFetch((c) => {
      if (c.method === 'GET') return { ok: false, status: 404, statusText: 'Not Found', json: async () => ({}) };
      return { ok: true, status: 201, statusText: 'Created', json: async () => ({ sha: 'new-sha' }) };
    });

    const out = await backupToGitHub(CFG, JSON.stringify({ version: 1 }));
    expect(out.ok).toBe(true);
    expect(out.status).toBe(201);
    expect(calls).toHaveLength(2);
    expect(calls[0].method).toBe('GET');
    expect(calls[1].method).toBe('PUT');
    expect(calls[1].headers.Authorization).toBe('Bearer tok');
    expect(calls[1].headers.Accept).toBe('application/vnd.github+json');
    const body = JSON.parse(calls[1].body);
    expect(body.sha).toBeUndefined();
    expect(body.branch).toBe('main');
    expect(Buffer.from(body.content, 'base64').toString('utf8')).toBe(JSON.stringify({ version: 1 }));
  });

  it('GET 200 with sha -> PUT forwards sha', async () => {
    mockFetch((c) => {
      if (c.method === 'GET') return { ok: true, status: 200, statusText: 'OK', json: async () => ({ sha: 'existing-sha' }) };
      return { ok: true, status: 200, statusText: 'OK', json: async () => ({ sha: 'existing-sha' }) };
    });

    const out = await backupToGitHub(CFG, JSON.stringify({ version: 1 }));
    expect(out.ok).toBe(true);
    expect(out.sha).toBe('existing-sha');
    expect(JSON.parse(calls[1].body).sha).toBe('existing-sha');
  });

  it('PUT 401 -> ok:false surfaced to caller', async () => {
    mockFetch((c) => {
      if (c.method === 'GET') return { ok: false, status: 404, statusText: 'Not Found', json: async () => ({}) };
      return { ok: false, status: 401, statusText: 'Unauthorized', json: async () => ({ message: 'Bad credentials' }) };
    });

    const out = await backupToGitHub(CFG, '{}');
    expect(out.ok).toBe(false);
    expect(out.status).toBe(401);
    expect(out.error).toBeTruthy();
  });
});

describe('runBackup', () => {
  beforeEach(() => {
    // stub localStorage like in useStore.test.js
    vi.stubGlobal('localStorage', {
      _store: {},
      getItem(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; },
      setItem(k, v) { this._store[k] = String(v); },
      removeItem(k) { delete this._store[k]; },
      clear() { this._store = {}; },
    });
  });
  it('returns not configured when owner/repo/token are missing', async () => {
    localStorage.clear();
    const out = await runBackup();
    expect(out).toEqual({ ok: false, error: 'not configured' });
  });
});