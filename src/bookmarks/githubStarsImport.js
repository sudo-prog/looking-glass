// src/bookmarks/githubStarsImport.js
// Simple fetch wrapper for starred repos.
export async function fetchStars({ token, page = 1, perPage = 30 }) {
  const url = `https://api.github.com/user/starred?page=${page}&per_page=${perPage}`;
  const headers = { Accept: 'application/vnd.github.star+json' };
  if (token) headers.Authorization = `token ${token}`;
  const resp = await fetch(url, { headers });
  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`GitHub API error: ${resp.status} ${err}`);
  }
  const data = await resp.json();
  return data.map((s) => ({
    title: s.full_name,
    url: s.html_url,
    note: s.description,
    thumbnail: s.owner.avatar_url,
    tag: s.language,
    starred_at: s.starred_at,
  }));
}
