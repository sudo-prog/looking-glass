// src/lib/scenes/svgOptimizer.js

const DEFAULT_VALUES = {
  'stroke-width': '1',
  x: '0',
  y: '0',
  rx: '0',
  ry: '0',
  opacity: '1',
};

const PRESERVED_ATTRIBUTES = new Set([
  'id',
  'class',
  'href',
  'xlink:href',
  'style',
  'transform',
  'viewBox',
  'd',
  'points',
  'fill',
  'stroke',
  'clip-path',
  'mask',
  'filter',
]);

function roundNumericValue(value) {
  if (!/^-?\d+(\.\d+)?$/.test(value)) return value;
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  const rounded = Math.round(num * 1000) / 1000;
  return String(rounded);
}

function shouldStripAttribute(name, value) {
  // fill="none" and stroke="none" are NOT defaults and MUST be kept.
  if (name === 'fill' && value === 'none') return false;
  if (name === 'stroke' && value === 'none') return false;

  // Never strip preserved attributes (id, class, style, etc.)
  if (PRESERVED_ATTRIBUTES.has(name)) return false;

  if (!(name in DEFAULT_VALUES)) return false;
  const original = Number(value);
  if (Number.isNaN(original)) return false;
  const rounded = Math.round(original * 1000) / 1000;
  // Only strip if the ORIGINAL numeric value exactly equals the default
  return original === Number(DEFAULT_VALUES[name]);
}

function removeXmlComments(markup) {
  return markup.replace(/<!--[\s\S]*?-->/g, '');
}

function removeMetadataDescTitle(markup) {
  // Remove <metadata>, <desc> and <title> blocks entirely.
  return markup
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    .replace(/<desc[\s\S]*?<\/desc>/gi, '')
    .replace(/<title[^>]*>[\s\S]*?<\/title>/gi, '');
}

function parseAttributes(attrString) {
  const attrs = [];
  const regex = /([^\s=/>]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')/g;
  let match;
  while ((match = regex.exec(attrString)) !== null) {
    // Prefer double-quoted capture, fall back to single-quoted
    const value = match[2] !== undefined ? match[2] : match[3];
    attrs.push({ name: match[1], value: value });
  }
  return attrs;
}

function buildAttributesString(attrs) {
  return attrs.map((a) => a.name + '="' + a.value + '"').join(' ');
}

function processElementAttributes(tagName, attrString, selfClose) {
  const attrs = parseAttributes(attrString);
  if (attrs.length === 0) {
    return '<' + tagName + selfClose + '>';
  }

  // Collapse duplicates keeping LAST value per name.
  // Iterate backwards so the LAST occurrence comes first.
  const seen = new Set();
  const processed = [];
  for (let i = attrs.length - 1; i >= 0; i--) {
    const name = attrs[i].name;
    if (seen.has(name)) continue;
    seen.add(name);
    const value = roundNumericValue(attrs[i].value);
    if (shouldStripAttribute(name, value)) continue;
    processed.push({ name, value });
  }
  processed.reverse();

  const attrPart = processed.length ? ' ' + buildAttributesString(processed) : '';
  return '<' + tagName + attrPart + selfClose + '>';
}

function processElements(markup) {
  // Process the markup character by character, finding each tag.
  let result = '';
  let i = 0;
  const len = markup.length;

  while (i < len) {
    const ch = markup[i];

    // Look for '<' that starts a tag
    if (ch === '<') {
      // Check if it's a comment
      if (markup.startsWith('<!--', i)) {
        // Find closing -->
        const endComment = markup.indexOf('-->', i);
        if (endComment !== -1) {
          // Skip comment
          i = endComment + 3;
          continue;
        }
      }

      // Find the matching '>' for this tag
      let tagEnd = -1;
      let inQuotes = false;
      let quoteChar = '';

      for (let j = i + 1; j < len; j++) {
        const c = markup[j];
        if (!inQuotes && (c === '"' || c === "'")) {
          inQuotes = true;
          quoteChar = c;
        } else if (inQuotes && c === quoteChar) {
          // Check if this is an escaped quote
          if (j > i + 1 && markup[j - 1] === '\\') {
            // Escaped quote, stay in quotes
            continue;
          }
          inQuotes = false;
        } else if (!inQuotes && c === '>') {
          tagEnd = j;
          break;
        }
      }

      if (tagEnd === -1) {
        // No closing > found, just copy rest
        result += markup.slice(i);
        break;
      }

      // Extract the full tag
      const fullTag = markup.slice(i, tagEnd + 1);

      // Check if it's a closing tag
      if (fullTag.startsWith('</')) {
        result += fullTag;
        i = tagEnd + 1;
        continue;
      }

      // Check if it's self-closing
      const innerContent = fullTag.slice(1, -1).trim();
      const selfClose = innerContent.endsWith('/') ? '/' : '';

      // Parse tag name and attributes
      // For self-closing tags, innerContent already ends with '/', strip it here.
      const tagContent = selfClose ? innerContent.slice(0, -1).trim() : innerContent;
      const spaceIdx = tagContent.indexOf(' ');
      if (spaceIdx === -1) {
        result += '<' + tagContent + selfClose + '>';
      } else {
        const tagName = tagContent.slice(0, spaceIdx);
        const attrString = tagContent.slice(spaceIdx + 1);
        result += processElementAttributes(tagName, attrString, selfClose);
      }

      i = tagEnd + 1;
    } else {
      // Just copy text content
      result += ch;
      i++;
    }
  }

  return result;
}

function removeEmptyContainers(markup) {
  let result = markup;
  let previous;
  do {
    previous = result;
    result = result.replace(/<g(\s[^>]*)?>\s*<\/g>/gi, (match, attrs) => {
      const hasIdentity = /\s(?:id|class)\s*=/i.test(attrs || '');
      return hasIdentity ? match : '';
    });
  } while (result !== previous);
  return result;
}

function collapseWhitespace(markup) {
  let result = markup;
  result = result.replace(/<\s+/g, '<');
  result = result.replace(/\s+>/g, '>');
  result = result.replace(/\s+\/>/g, '/>');
  result = result.replace(/>\s+</g, '><');
  result = result.replace(/[ \t\r\n]+/g, ' ');
  return result.trim();
}

function validateXml(xml) {
  try {
    if (typeof DOMParser !== 'undefined') {
      const parser = new DOMParser();
      const doc = parser.parseFromString(xml, 'image/svg+xml');
      return doc.querySelector('parsererror') === null;
    }
    return true;
  } catch (e) {
    return false;
  }
}

export function optimizeSvgMarkup(markup, options = {}) {
  if (typeof markup !== 'string') {
    return '';
  }
  if (!markup.trim()) {
    return '';
  }

  let result = markup;
  result = removeXmlComments(result);
  result = removeMetadataDescTitle(result);
  result = processElements(result);
  result = removeEmptyContainers(result);
  result = collapseWhitespace(result);

  if (!validateXml(result)) {
    return markup;
  }
  return result;
}

const textEncoder = new TextEncoder();

function byteLength(value) {
  if (typeof value !== 'string') return 0;
  return textEncoder.encode(value).length;
}

export function estimateSvgSavings(original, optimised) {
  const originalBytes = byteLength(original);
  const optimisedBytes = byteLength(optimised);
  const savedBytes = originalBytes - optimisedBytes;
  const savedPercent = originalBytes > 0 ? Math.round((savedBytes / originalBytes) * 100) : 0;

  return {
    originalBytes,
    optimisedBytes,
    savedBytes,
    savedPercent,
  };
}