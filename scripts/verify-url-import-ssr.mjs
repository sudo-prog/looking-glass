/**
 * SSRF proof script for api/url-import.js.
 *
 * Imports the handler and calls it with a fake req/res for a set of URLs,
 * verifying that blocked hosts are rejected before any network is attempted
 * (i.e. status 403 for loopback/private/reserved hosts, 400 for file: scheme,
 * and non-403 for public hosts that will fail with 502/504 upstream).
 */

import { fileURLToPath } from 'node:url';

const apiUrlImportPath = fileURLToPath(
  new URL('../api/url-import.js', import.meta.url)
);

let handlerModule;
try {
  handlerModule = await import(apiUrlImportPath);
} catch (err) {
  console.error(`Failed to import api/url-import.js: ${err.message}`);
  process.exit(1);
}

const handler = handlerModule.default;
if (typeof handler !== 'function') {
  console.error('api/url-import.js does not export a default function');
  process.exit(1);
}

/** Minimal fake response capturing statusCode + json body. */
function makeRes() {
  const state = { statusCode: null, jsonBody: null };
  const res = {
    status(code) {
      state.statusCode = code;
      return res;
    },
    json(body) {
      state.jsonBody = body;
      return res;
    }
  };
  return { res, state };
}

/** Minimal fake request with JSON body. */
function makeReq(url) {
  return { method: 'POST', body: JSON.stringify({ url }) };
}

const cases = [
  // [url, expectedStatusOrMatcher, description]
  ['http://127.0.0.1/', '403', 'loopback 127.0.0.1'],
  ['http://localhost/', '403', 'localhost hostname'],
  ['http://169.254.169.254/', '403', 'AWS metadata service'],
  ['http://10.0.0.1/', '403', 'private 10.x'],
  ['http://192.168.1.1/', '403', 'private 192.168.x'],
  ['http://[::1]/', '403', 'loopback ::1'],
  ['file:///etc/passwd', '400', 'file: scheme'],
  ['http://100.64.0.1/', '403', 'CGNAT 100.64.x'],
  ['http://localhost.localdomain/', '403', 'hosts-file IPv4 loopback alias'],
  ['http://ip6-localhost/', '403', 'hosts-file IPv6 loopback alias'],
  ['http://ip6-loopback/', '403', 'hosts-file IPv4 loopback alias (alternate)'],
  ['http://[::ffff:127.0.0.1]/', '403', 'IPv4-mapped IPv6 loopback'],
  ['http://[::ffff:169.254.169.254]/', '403', 'IPv4-mapped IPv6 AWS metadata'],
  ['http://[::ffff:10.0.0.1]/', '403', 'IPv4-mapped IPv6 private'],
  ['http://[::ffff:192.168.1.1]/', '403', 'IPv4-mapped IPv6 private'],
  ['http://this-host-does-not-exist-lg.invalid/', '403', 'nonexistent host (dns_failed)'],
  ['http://example.com/', 'not403', 'public host (will attempt fetch, expect 502/504 upstream)'],
];

async function run() {
  let failures = 0;
  for (const [url, expected, desc] of cases) {
    const req = makeReq(url);
    const { res, state } = makeRes();

    await handler(req, res);

    const statusCode = state.statusCode;
    const jsonBody = state.jsonBody;
    let pass = false;
    let detail = '';

    if (expected === '403') {
      pass = statusCode === 403;
      detail = `expected 403 got ${statusCode}`;
    } else if (expected === '400') {
      pass = statusCode === 400;
      detail = `expected 400 got ${statusCode}`;
    } else if (expected === 'not403') {
      pass = statusCode !== 403;
      detail = `expected non-403 got ${statusCode}`;
    }

    if (!pass) failures++;

    const bodyStr = JSON.stringify(jsonBody);
    console.log(`[${pass ? 'PASS' : 'FAIL'}] ${desc} | url=${url} | status=${statusCode} | ${detail} | body=${bodyStr.slice(0, 120)}`);
  }

  console.log(`\n${failures === 0 ? 'ALL PASS' : failures + ' FAILURES'}`);
  process.exit(failures === 0 ? 0 : 1);
}

run().catch((err) => {
  console.error('Script error:', err.message);
  process.exit(1);
});
