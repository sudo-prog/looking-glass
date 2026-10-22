// src/bookmarks/__tests__/githubStarsImport.test.js
import { fetchStars } from '../githubStarsImport.js';

describe('fetchStars', () => {
  const makeStar = (full_name, html_url, description, avatar, language, starred_at) => ({
    full_name, html_url, description, owner: { avatar_url: avatar }, language, starred_at,
  });

  const ORIGINAL_FETCH = global.fetch;

  afterEach(() => {
    global.fetch = ORIGINAL_FETCH;
  });

  test('maps starred repos to bookmark shape with pagination params', async () => {
    const payload = [
      makeStar('octocat/hello-world', 'https://github.com/octocat/hello-world', 'My first repo', 'https://avatars.com/octocat.png', 'Ruby', '2014-04-09T00:00:00Z'),
    ];
    global.fetch = (url, opts) => {
      expect(url).toBe('https://api.github.com/user/starred?page=1&per_page=30');
      expect(opts.headers.Authorization).toBe('token secret-token');
      expect(opts.headers.Accept).toBe('application/vnd.github.star+json');
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(payload),
      });
    };

    const result = await fetchStars({ token: 'secret-token' });
    expect(result).toHaveLength(1);
    const mapped = result[0];
    expect(mapped).toEqual({
      title: 'octocat/hello-world',
      url: 'https://github.com/octocat/hello-world',
      note: 'My first repo',
      thumbnail: 'https://avatars.com/octocat.png',
      tag: 'Ruby',
      starred_at: '2014-04-09T00:00:00Z',
    });
  });

  test('honours custom page and perPage parameters', async () => {
    global.fetch = (url) => {
      expect(url).toBe('https://api.github.com/user/starred?page=3&per_page=100');
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    };
    const result = await fetchStars({ token: 't', page: 3, perPage: 100 });
    expect(result).toEqual([]);
  });

  test('omits Authorization header when no token is provided', async () => {
    global.fetch = (url, opts) => {
      expect(opts.headers.Authorization).toBeUndefined();
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    };
    await fetchStars({});
  });

  test('throws a descriptive error on non-2xx response', async () => {
    global.fetch = () => Promise.resolve({
      ok: false,
      status: 401,
      text: () => Promise.resolve('Bad credentials'),
    });
    await expect(fetchStars({ token: 't' })).rejects.toThrow('GitHub API error: 401 Bad credentials');
  });

  test('maps multiple repos preserving order', async () => {
    const payload = [
      makeStar('a/one', 'https://github.com/a/one', 'desc a', 'https://a.com/a.png', 'JS', '2020-01-01T00:00:00Z'),
      makeStar('b/two', 'https://github.com/b/two', 'desc b', 'https://b.com/b.png', 'TS', '2020-02-02T00:00:00Z'),
      makeStar('c/three', 'https://github.com/c/three', null, 'https://c.com/c.png', null, '2020-03-03T00:00:00Z'),
    ];
    global.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(payload) });
    const result = await fetchStars({ token: 't' });
    expect(result).toHaveLength(3);
    expect(result[0].title).toBe('a/one');
    expect(result[1].url).toBe('https://github.com/b/two');
    expect(result[2].note).toBeNull();
    expect(result[2].tag).toBeNull();
  });

  test('callers can detect duplicate URLs across paginated responses', async () => {
    // The fetcher itself does not dedupe — it maps per-page. Two pages with the
    // same repo URL would yield duplicate bookmarks, so callers must dedupe
    // against existing items. Verify mapping is faithful per page.
    const page1 = [makeStar('a/shared', 'https://github.com/a/shared', 'd', 'https://a.com/a.png', 'JS', '2020-01-01T00:00:00Z')];
    const page2 = [makeStar('a/shared', 'https://github.com/a/shared', 'd', 'https://a.com/a.png', 'JS', '2020-01-01T00:00:00Z')];
    const urls = [];
    let page = 0;
    global.fetch = (url) => {
      page += 1;
      return Promise.resolve({ ok: true, json: () => Promise.resolve(page === 1 ? page1 : page2) });
    };
    const r1 = await fetchStars({ token: 't', page: 1 });
    const r2 = await fetchStars({ token: 't', page: 2 });
    urls.push(r1[0].url, r2[0].url);
    expect(urls[0]).toBe(urls[1]);
    expect(new Set(urls).size).toBe(1);
  });
});
