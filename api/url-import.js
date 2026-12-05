import { resolve4, resolve6 } from 'node:dns/promises';
import { isIP } from 'node:net';
import http from 'node:http';
import https from 'node:https';
import { URL } from 'node:url';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const requestId = newRequestId();
  const startTime = Date.now();

  // ── logging helper (same redacted-shape pattern as api/chat.js) ──────
  function logError(event, err, extra = {}) {
    const payload = {
      event,
      requestId,
      level: 'error',
      time: new Date().toISOString(),
      message: err?.message || String(err),
      stack: process.env.NODE_ENV === 'production' ? undefined : err?.stack,
      durationMs: Date.now() - startTime,
      ...extra,
    };
    console.error(JSON.stringify(payload));
  }

  function newRequestId() {
    try {
      return globalThis.crypto?.randomUUID?.() ?? `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    } catch {
      return `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
  }

  // ── strip IPv6 brackets utility ─────────────────────────────────────
  function cleanHostname(host) {
    return host.replace(/[[\]]/g, '');
  }

  // ── parse JSON body ─────────────────────────────────────────────────
  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    res.status(400).json({ error: 'Invalid JSON body' });
    return;
  }

  const { url } = body || {};
  if (!url || typeof url !== 'string') {
    res.status(400).json({ error: 'Missing or invalid "url" field' });
    return;
  }

  const inputUrl = url.trim();

  // ── parse + protocol check ──────────────────────────────────────────
  let parsedUrl;
  try {
    parsedUrl = new URL(inputUrl);
  } catch {
    res.status(400).json({ error: 'Invalid URL' });
    return;
  }

  const hostname = cleanHostname(parsedUrl.hostname.toLowerCase());
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    logError('url_import_blocked_protocol', new Error('Invalid protocol'), { protocol: parsedUrl.protocol });
    res.status(400).json({ error: 'Only http: and https: URLs are allowed' });
    return;
  }

  // ── localhost hostname rejection ────────────────────────────────────
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) {
    logError('url_import_blocked_host', new Error('Localhost blocked'), { hostname });
    res.status(403).json({ error: 'Blocked host' });
    return;
  }

  // ── SSRF: IP-range checks ───────────────────────────────────────────
  function isPrivateOrReserved(ip) {
    const cleanIp = cleanHostname(ip);
    if (cleanIp.includes('.')) {
      const parts = cleanIp.split('.').map(Number);
      if (parts.length !== 4 || !parts.every(isFinite)) return false;
      const [a, b, c, d] = parts;
      if (a === 127) return true;       // 127.0.0.0/8 loopback
      if (a === 10) return true;        // 10.0.0.0/8 private
      if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
      if (a === 192 && b === 168) return true;          // 192.168.0.0/16
      if (a === 169 && b === 254) return true;          // 169.254.0.0/16 link-local
      if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
      if (a === 0 && b === 0 && c === 0 && d === 0) return true; // 0.0.0.0
      return false;
    }
    // IPv6
    if (cleanIp.includes(':')) {
      const n = cleanIp.toLowerCase();
      // IPv4-mapped / IPv4-compatible IPv6: ::ffff:127.0.0.1, ::ffff:7f00:1, ::127.0.0.1
      const mappedMatch = n.match(/^(?:::ffff:|::)(\d{1,3}(?:\.\d{1,3}){3})$/);
      if (mappedMatch) {
        return isPrivateOrReserved(mappedMatch[1]);
      }
      const hexMatch = n.match(/^(?:::ffff:|::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
      if (hexMatch) {
        const high = parseInt(hexMatch[1], 16);
        const low = parseInt(hexMatch[2], 16);
        const octet1 = (high >> 8) & 0xff;
        const octet2 = high & 0xff;
        const octet3 = (low >> 8) & 0xff;
        const octet4 = low & 0xff;
        return isPrivateOrReserved(`${octet1}.${octet2}.${octet3}.${octet4}`);
      }
      if (n === '::1' || n === '0:0:0:0:0:0:0:1') return true; // ::1
      if (n.startsWith('fc') || n.startsWith('fd')) return true; // fc00::/7, fd00::/8
      const firstGroup = parseInt(n.split(':')[0] || '0', 16);
      if (!Number.isNaN(firstGroup) && (firstGroup & 0xfe00) === 0xfc00) return true; // fc00::/7 full range
      if (n.startsWith('fe80:')) return true; // fe80::/10 link-local
    }
    return false;
  }

  async function checkHostAllowed(host) {
    const cleanHost = cleanHostname(host);
    // Already an IP address → check directly, no DNS needed
    if (isIP(cleanHost) !== 0) {
      if (isPrivateOrReserved(cleanHost)) {
        return { allowed: false, reason: 'private_ip', ip: cleanHost };
      }
      return { allowed: true, reason: 'public_ip', ip: cleanHost, family: isIP(cleanHost) };
    }
    // Hostname → resolve via DNS, then check every address
    let addresses;
    try {
      const [v4, v6] = await Promise.allSettled([resolve4(host), resolve6(host)]);
      addresses = [];
      if (v4.status === 'fulfilled') addresses.push(...v4.value.map(ip => ({ ip, family: 4 })));
      if (v6.status === 'fulfilled') addresses.push(...v6.value.map(ip => ({ ip, family: 6 })));
    } catch {
      // DNS resolution failed → do NOT allow (hostname may resolve to private at fetch time)
      return { allowed: false, reason: 'dns_failed', ip: cleanHost };
    }
    if (addresses.length === 0) {
      // No addresses resolved → treat as failure
      return { allowed: false, reason: 'dns_failed', ip: cleanHost };
    }
    for (const { ip: addr } of addresses) {
      if (isPrivateOrReserved(addr)) {
        return { allowed: false, reason: 'private_ip', ip: addr };
      }
    }
    // All addresses are public — pin the first one
    return { allowed: true, reason: 'public_ip', ip: addresses[0].ip, family: addresses[0].family };
  }

  // ── manual redirect following with SSRF re-check on every hop ───────
  async function fetchWithRedirects(initialUrl) {
    const maxRedirects = 3;
    let currentUrl = initialUrl;
    let redirectCount = 0;

    while (redirectCount <= maxRedirects) {
      const currentParsed = new URL(currentUrl);
      const hostCheck = await checkHostAllowed(currentParsed.hostname);
      if (!hostCheck.allowed) {
        logError('url_import_blocked_host_redirect', new Error('Private IP on redirect'), {
          hostname: currentParsed.hostname,
          ip: hostCheck.ip,
          redirectCount,
        });
        throw new Error('BLOCKED_HOST');
      }

      const validatedIp = hostCheck.ip;
      const validatedFamily = hostCheck.family;

      // Fresh re-validation of the hostname (DNS rebinding window)
      const freshCheck = await checkHostAllowed(currentParsed.hostname);
      if (!freshCheck.allowed) {
        logError('url_import_blocked_host_redirect', new Error('Private IP on fresh check'), {
          hostname: currentParsed.hostname,
          ip: freshCheck.ip,
          redirectCount,
        });
        throw new Error('BLOCKED_HOST');
      }

      // Pin the fresh check's IP to prevent DNS-rebinding.
      // The fresh check already verified all resolved addresses are public,
      // and we use it as the address to connect to.
      const requestIp = freshCheck.ip;
      const requestFamily = freshCheck.family;

      const requestOptions = {
        hostname: currentParsed.hostname,
        port: currentParsed.port || (currentParsed.protocol === 'https:' ? 443 : 80),
        path: currentParsed.pathname + currentParsed.search,
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; LookingGlass/1.0; +https://looking-glass.example.com)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        timeout: 8000,
        lookup: (host, opts, cb) => {
          cb(null, [{ address: requestIp, family: requestFamily }]);
        },
        servername: currentParsed.hostname, // TLS SNI for https
      };

      const client = currentParsed.protocol === 'https:' ? https : http;
      const response = await new Promise((resolve, reject) => {
        const req = client.request(currentUrl, requestOptions, (res) => {
          resolve(res);
        });
        req.on('error', reject);
        req.on('timeout', () => {
          req.destroy();
          reject(new Error('TIMEOUT'));
        });
        req.end();
      });

      const status = response.statusCode;
      if ((status === 301 || status === 302 || status === 303 || status === 307 || status === 308) && response.headers.location) {
        redirectCount++;
        if (redirectCount > maxRedirects) throw new Error('TOO_MANY_REDIRECTS');
        try {
          currentUrl = new URL(response.headers.location, currentUrl).href;
        } catch {
          throw new Error('INVALID_REDIRECT');
        }
        // Drain the response to free the socket
        await new Promise(resolve => response.resume().on('end', resolve)).catch(() => {});
        continue;
      }

      if (status >= 400) throw new Error(`UPSTREAM_${status}`);

      // Read body with 2 MB cap
      const maxSize = 2 * 1024 * 1024;
      let receivedSize = 0;
      const chunks = [];

      await new Promise((resolve, reject) => {
        response.on('data', (chunk) => {
          receivedSize += chunk.length;
          if (receivedSize > maxSize) {
            response.destroy();
            reject(new Error('BODY_TOO_LARGE'));
            return;
          }
          chunks.push(chunk);
        });
        response.on('end', resolve);
        response.on('error', reject);
      });

      const bodyBuffer = Buffer.concat(chunks);
      const contentType = response.headers['content-type'] || '';

      return { url: currentUrl, status, contentType, body: bodyBuffer };
    }

    throw new Error('TOO_MANY_REDIRECTS');
  }

  // ── HTML parsing helpers (plain string/regex, no parser dependency) ─
  function extractTitle(html) {
    const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    return match ? match[1].trim().replace(/\s+/g, ' ') : '';
  }

  function extractDescription(html) {
    let match = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i);
    if (match) return match[1].trim();
    match = html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']*)["']/i);
    if (match) return match[1].trim();
    return '';
  }

  function extractImageUrl(html, baseUrl) {
    let match = html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']*)["']/i);
    if (match) return resolveUrl(match[1].trim(), baseUrl);
    match = html.match(/<meta[^>]*name=["']twitter:image["'][^>]*content=["']([^"']*)["']/i);
    if (match) return resolveUrl(match[1].trim(), baseUrl);
    match = html.match(/<img[^>]*src=["']([^"']*)["']/i);
    if (match) return resolveUrl(match[1].trim(), baseUrl);
    return '';
  }

  function extractFaviconUrl(html, baseUrl) {
    const patterns = [
      /<link[^>]*rel=["']icon["'][^>]*href=["']([^"']*)["']/i,
      /<link[^>]*rel=["']shortcut icon["'][^>]*href=["']([^"']*)["']/i,
      /<link[^>]*rel=["']apple-touch-icon["'][^>]*href=["']([^"']*)["']/i,
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match) return resolveUrl(match[1].trim(), baseUrl);
    }
    try { return new URL('/favicon.ico', baseUrl).href; } catch { return ''; }
  }

  function resolveUrl(href, base) {
    if (!href) return '';
    try { return new URL(href, base).href; } catch { return href; }
  }

  function extractSvgs(html) {
    const svgs = [];
    const regex = /<svg[^>]*>([\s\S]*?)<\/svg>/gi;
    let match;
    while ((match = regex.exec(html)) !== null && svgs.length < 20) {
      const fullSvg = match[0];
      if (fullSvg.length <= 64 * 1024) svgs.push(fullSvg);
    }
    return svgs;
  }

  // ── main handler ────────────────────────────────────────────────────
  try {
    const result = await fetchWithRedirects(inputUrl);

    if (!result.contentType.includes('text/html')) {
      logError('url_import_non_html', new Error('Non-HTML response'), {
        contentType: result.contentType,
        finalUrl: result.url,
      });
      res.status(400).json({ error: 'URL did not return HTML' });
      return;
    }

    const html = result.body.toString('utf-8');
    const finalUrl = result.url;

    res.status(200).json({
      pageUrl: finalUrl,
      title: extractTitle(html),
      description: extractDescription(html),
      imageUrl: extractImageUrl(html, finalUrl),
      faviconUrl: extractFaviconUrl(html, finalUrl),
      svgs: extractSvgs(html),
    });
  } catch (err) {
    const message = err?.message || String(err);

    if (message === 'BLOCKED_HOST') {
      res.status(403).json({ error: 'Blocked host' });
    } else if (message === 'TIMEOUT') {
      logError('url_import_timeout', err, { inputUrl });
      res.status(504).json({ error: 'Request timeout' });
    } else if (message === 'BODY_TOO_LARGE') {
      logError('url_import_body_too_large', err, { inputUrl });
      res.status(413).json({ error: 'Response body too large' });
    } else if (message.startsWith('UPSTREAM_')) {
      logError('url_import_upstream_error', err, { inputUrl });
      res.status(502).json({ error: 'Upstream error' });
    } else if (message === 'TOO_MANY_REDIRECTS' || message === 'FETCH_FAILED' || message === 'NO_BODY' || message === 'INVALID_REDIRECT') {
      logError('url_import_fetch_failed', err, { inputUrl });
      res.status(502).json({ error: 'Failed to fetch URL' });
    } else {
      logError('url_import_error', err, { inputUrl });
      res.status(500).json({ error: 'Internal error' });
    }
  }
}
