// Immich archive proxy — same-origin bridge between the browser and the
// Immich-compatible archive API.
//
// WHY THIS EXISTS
// src/api/immichClient.js defaults to baseUrl '/api/immich'. Without a
// handler mounted there, every Immich call 404s in production (the client
// falls through to /index.html). This function IS that handler: it forwards
// the sub-path, query string, method and body upstream and streams the
// response back byte-for-byte.
//
// ROUTING
// vercel.json rewrites /api/immich/:path*  ->  /api/immich.js, so this one
// file serves the whole surface:
//   GET /api/immich/assets?page=1      GET /api/immich/projects
//   GET /api/immich/tags                GET /api/immich/assets/:id
//   GET /api/immich/assets/:id/preview GET /api/immich/assets/:id/thumb
// Because a rewrite collapses the sub-path, the real path is recovered from
// the original request URL (see extractPath) instead of trusting req.url
// alone.
//
// AUTH
// The archive API key is supplied per-request by the client in the
// `x-api-key` header (stored obfuscated in localStorage — see
// src/utils/immichConfig.js). It is forwarded upstream and is NEVER logged,
// echoed back, or included in any error text.
//
// STREAMING
// Image bytes are piped, never buffered. Previews are ~2-5KB WebP today but
// originals can be hundreds of MB, so the response body is streamed straight
// through with a byte pipeline.
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

// Hard ceiling on a single upstream call. Preview/thumb requests are small;
// anything that has not finished by now is broken and will not become fast.
const UPSTREAM_TIMEOUT_MS = Number.parseInt(process.env.IMMICH_PROXY_TIMEOUT_MS || '', 10) || 20000;

// Response headers worth passing through. Everything else (connection-specific
// and hop-by-hop) is intentionally dropped.
const RESPONSE_HEADERS = [
  'content-type',
  'content-length',
  'content-disposition',
  'etag',
  'last-modified',
  'cache-control',
  'expires',
  'accept-ranges',
  'content-range',
];

function newRequestId() {
  try {
    return globalThis.crypto?.randomUUID?.() ?? `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  } catch {
    return `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

// Redact anything key-shaped before it can reach a log line or a response.
const SECRET_RE = /(x-api-key|authorization|api[-_]?key|token|password|secret|cookie)/i;

function redact(value) {
  const text = String(value ?? '');
  if (!text) return text;
  return text
    .replace(/(x-api-key|authorization|api[-_]?key|token|password|secret)\s*[:=]\s*("?)[^\s",}&]+\2/gi,
      (m, key) => `${key}=[redacted]`)
    .slice(0, 500);
}

function logError(event, requestId, err, extra = {}) {
  const safeExtra = {};
  for (const [k, v] of Object.entries(extra)) {
    if (SECRET_RE.test(k)) continue;
    safeExtra[k] = typeof v === 'string' ? redact(v) : v;
  }
  console.error(JSON.stringify({
    event,
    requestId,
    level: 'error',
    time: new Date().toISOString(),
    message: redact(err?.message || String(err)),
    stack: process.env.NODE_ENV === 'production' ? undefined : err?.stack,
    ...safeExtra,
  }));
}

/**
 * Recover the upstream sub-path (e.g. '/assets/abc/preview') from whatever
 * URL shape the platform handed us. Prefers the original pre-rewrite URL, then
 * falls back to scanning for the /api/immich marker.
 */
function extractPath(req) {
  const candidates = [
    req.headers?.['x-vercel-original-url'],
    req.originalUrl,
    req.url,
  ];
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'string') continue;
    const pathname = candidate.split('?')[0];
    const marker = pathname.indexOf('/api/immich');
    if (marker !== -1) {
      return pathname.slice(marker + '/api/immich'.length) || '/';
    }
    // Platform already stripped the mount point (plain req.url on local dev).
    if (!pathname.startsWith('/api/')) return pathname || '/';
  }
  return '/';
}

/** Read the request body without buffering large uploads when possible. */
async function readBody(req) {
  if (req.body === undefined || req.body === null) {
    // Vercel only pre-parses JSON; otherwise the raw stream is still readable.
    if (!req.readable || req.readableEnded) return undefined;
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (!chunks.length) return undefined;
    return Buffer.concat(chunks);
  }
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return req.body;
  if (typeof req.body === 'object' && Object.keys(req.body).length === 0) return undefined;
  // Already parsed to an object by the platform — re-serialize as JSON.
  return JSON.stringify(req.body);
}

export default async function handler(req, res) {
  const requestId = req.headers?.['x-request-id'] || newRequestId();
  res.setHeader('x-request-id', requestId);

  const upstreamBase = (process.env.IMMICH_API_BASE_URL || '').trim();
  const apiKey = req.headers?.['x-api-key'] || req.headers?.['X-Api-Key'] || null;

  // Diagnosable failure beats a silent 404: name the exact variable to set.
  if (!upstreamBase) {
    logError('immich_proxy_no_upstream', requestId,
      new Error('IMMICH_API_BASE_URL is not set'), { stage: 'config' });
    return res.status(500).json({
      error: 'Immich proxy is not configured: server env IMMICH_API_BASE_URL is unset. '
        + 'Set it to the Immich API origin (e.g. https://immich.example.com) and redeploy.',
      code: 'IMMICH_API_BASE_URL_missing',
      requestId,
    });
  }

  const subPath = extractPath(req);
  const base = upstreamBase.replace(/\/+$/, '');
  const queryIndex = (req.originalUrl || req.url || '').indexOf('?');
  const rawQuery = queryIndex === -1 ? '' : (req.originalUrl || req.url).slice(queryIndex);
  const target = `${base}${subPath}${rawQuery}`;

  // Forward the client's headers, minus hop-by-hop and the host/signature
  // headers that must be regenerated for the new origin.
  const HOP_BY_HOP = new Set([
    'host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'te', 'trailer',
    'proxy-authorization', 'proxy-authenticate', 'content-length', 'accept-encoding',
    'x-vercel-original-url', 'x-forwarded-proto', 'x-forwarded-host',
    'x-invoke-path', 'x-invoke-query', 'x-matched-path', 'x-now-route-matches',
  ]);
  const headers = {};
  for (const [k, v] of Object.entries(req.headers || {})) {
    if (v === undefined) continue;
    if (HOP_BY_HOP.has(k.toLowerCase())) continue;
    headers[k] = Array.isArray(v) ? v.join(', ') : v;
  }

  const method = (req.method || 'GET').toUpperCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    // fetch rejects a null/undefined header value, so only set what we have.
    if (apiKey) headers['x-api-key'] = apiKey;
    else delete headers['x-api-key'];
    // Regenerate Host for the upstream origin (not the Vercel edge host).
    headers.host = new URL(base).host;
    headers['accept-encoding'] = 'identity';

    let body;
    if (method !== 'GET' && method !== 'HEAD') {
      body = await readBody(req);
    }

    const upstream = await fetch(target, {
      method,
      headers,
      body,
      signal: controller.signal,
      redirect: 'follow',
    });
    clearTimeout(timer);

    // Pass through the status and the headers a byte-range image client needs.
    res.status(upstream.status);
    for (const name of RESPONSE_HEADERS) {
      const value = upstream.headers.get(name);
      if (value === null) continue;
      // fetch decompresses transparently, so a stale encoding/length would
      // corrupt the payload — only forward length when nothing was decoded.
      if (name === 'content-length' && upstream.headers.get('content-encoding')) continue;
      res.setHeader(name, value);
    }
    res.setHeader('x-request-id', requestId);
    res.setHeader('x-immich-proxy', '1');

    if (method === 'HEAD' || !upstream.body) return res.end();

    // Stream: preview/thumb bytes (and any large original) pass through
    // untouched and are never accumulated in memory.
    await pipeline(Readable.fromWeb(upstream.body), res);
    return undefined;
  } catch (err) {
    clearTimeout(timer);
    const aborted = err?.name === 'AbortError';
    logError(aborted ? 'immich_proxy_timeout' : 'immich_proxy_upstream_failure',
      requestId, err, { stage: 'fetch', method, subPath, upstreamHost: base });
    if (res.headersSent) {
      // Streaming already began — the only honest signal left is to cut it.
      return res.destroy?.();
    }
    return res.status(aborted ? 504 : 502).json({
      error: aborted
        ? `Immich upstream timed out after ${UPSTREAM_TIMEOUT_MS}ms (${subPath})`
        : `Immich upstream request failed (${subPath}): ${redact(err?.message || err)}`,
      code: aborted ? 'immich_timeout' : 'immich_upstream_error',
      requestId,
    });
  }
}