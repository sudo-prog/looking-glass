import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, '../../../index.html'), 'utf8');

describe('index.html SEO / social meta', () => {
  it('keeps the description meta', () => {
    expect(html).toContain('name="description"');
  });
  it('declares Open Graph type, title, description and site_name', () => {
    expect(html).toContain('property="og:type"');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('property="og:site_name"');
  });
  it('declares a Twitter summary card with title and description', () => {
    expect(html).toContain('name="twitter:card" content="summary"');
    expect(html).toContain('name="twitter:title"');
    expect(html).toContain('name="twitter:description"');
  });
});
