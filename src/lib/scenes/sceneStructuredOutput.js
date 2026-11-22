/**
 * LOOKING GLASS — Structured outputs for AI scene operations
 *
 * Builds prompts that force an LLM to answer with JSON only, and parses the
 * model's response back into a validated scene. Everything here is pure and
 * defensive: parsing never throws, even on malformed or hostile input.
 */

import { validateScene } from '../sceneSchema.js';

export const SCENE_OPERATIONS = ['variant', 'enhance', 'accessibility'];

/**
 * Safely stringify a value for embedding in a prompt.
 *
 * @param {*} value
 * @returns {string}
 */
function safeStringify(value) {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return 'null';
  }
}

/**
 * Build a prompt instructing the model to return a single JSON object.
 *
 * @param {object} scene Current scene.
 * @param {'variant'|'enhance'|'accessibility'} operation Requested operation.
 * @param {object} [options] Extra instructions/options for the model.
 * @returns {string}
 */
export function buildSceneOperationPrompt(scene, operation, options = {}) {
  const op = SCENE_OPERATIONS.includes(operation) ? operation : 'variant';
  const opts = options && typeof options === 'object' ? safeStringify(options) : '{}';

  return [
    'You are an assistant that edits Looking Glass scene JSON.',
    `Requested operation: ${op}.`,
    'Respond with a single JSON object only. No prose, no markdown fences.',
    'The object must have the keys "action" (string) and "scene" (a complete scene object).',
    'A scene has this shape:',
    '{ "id": string, "name": string, "background": string, "elements": [ { "id": string,',
    '  "kind": "rect|circle|ellipse|line|path|text", "name": string, "props": object,',
    '  "animation": { "preset": string, "keyframes": [ { "at": number, "props": object } ] } } ],',
    '  "meta": { "durationMs": number, "tags": string[] } }',
    'Keep ids unique. Preserve the requested operation intent exactly.',
    'Options:',
    opts,
    'Current scene JSON:',
    safeStringify(scene),
  ].join('\n');
}

/**
 * Extract candidate JSON strings from a raw model response. Tolerates fenced
 * code blocks and surrounding prose.
 *
 * @param {string} raw
 * @returns {string[]} Candidate JSON strings, most specific first.
 */
function extractJsonCandidates(raw) {
  const candidates = [];

  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1] && fence[1].trim()) {
    candidates.push(fence[1].trim());
  }

  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start !== -1 && end > start) {
    candidates.push(raw.slice(start, end + 1));
  }

  return candidates;
}

/**
 * Determine whether a parsed payload looks like a scene.
 *
 * @param {*} value
 * @returns {boolean}
 */
function looksLikeScene(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Array.isArray(value.elements);
}

/**
 * Parse and validate an AI scene operation result. Never throws.
 *
 * @param {string} raw
 * @returns {{ ok: boolean, action: string|null, data: object|null, error: string|null }}
 */
export function parseSceneOperationResult(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return { ok: false, action: null, data: null, error: 'Empty AI response' };
  }

  const candidates = extractJsonCandidates(raw);
  if (candidates.length === 0) {
    return { ok: false, action: null, data: null, error: 'No JSON object found in response' };
  }

  let parsed = null;
  let lastParseError = null;
  for (const candidate of candidates) {
    try {
      parsed = JSON.parse(candidate);
      break;
    } catch (err) {
      lastParseError = err;
    }
  }

  if (parsed === null) {
    const detail = lastParseError && lastParseError.message ? lastParseError.message : 'unknown error';
    return { ok: false, action: null, data: null, error: `Invalid JSON: ${detail}` };
  }

  if (typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, action: null, data: null, error: 'Payload is not a JSON object' };
  }

  const action = typeof parsed.action === 'string'
    ? parsed.action
    : (typeof parsed.operation === 'string' ? parsed.operation : null);

  let candidate = parsed;
  if (parsed.scene && typeof parsed.scene === 'object') candidate = parsed.scene;
  else if (parsed.data && typeof parsed.data === 'object') candidate = parsed.data;

  if (!looksLikeScene(candidate)) {
    return { ok: false, action, data: null, error: 'Payload is not a valid scene object' };
  }

  const result = validateScene(candidate);
  if (!result.ok) {
    const detail = result.errors.map((e) => `${e.path}: ${e.message}`).join(', ');
    return { ok: false, action, data: null, error: `Invalid scene payload: ${detail}` };
  }

  return { ok: true, action, data: result.data, error: null };
}

let _variantSeq = 0;

/**
 * Generate a fresh id that cannot collide with the source scene.
 *
 * @param {string} prefix
 * @returns {string}
 */
function freshId(prefix) {
  _variantSeq += 1;
  return `${prefix}_v${Date.now().toString(36)}_${_variantSeq.toString(36)}`;
}

/**
 * Build a validated variant scene from the current scene plus variant data.
 * Every element gets a fresh id and the whole result is deep cloned.
 *
 * @param {object} scene Current scene.
 * @param {object} data Parsed variant payload (scene-shaped).
 * @returns {object|null} A validated scene, or null when it cannot be built.
 */
export function buildVariantScene(scene, data) {
  if (!scene || typeof scene !== 'object') return null;

  let base;
  let variant;
  try {
    base = structuredClone(scene);
    variant = data && typeof data === 'object' ? structuredClone(data) : {};
  } catch {
    return null;
  }

  const baseElements = Array.isArray(base.elements) ? base.elements : [];
  const variantElements = Array.isArray(variant.elements) ? variant.elements : null;
  const sourceElements = variantElements || baseElements;

  const elements = sourceElements.map((el, index) => {
    const source = el && typeof el === 'object' ? el : {};
    const fallback = baseElements[index] || {};
    return {
      ...fallback,
      ...source,
      id: freshId('el'),
      kind: source.kind || fallback.kind,
      name: source.name !== undefined ? source.name : (fallback.name || ''),
      props: { ...(fallback.props || {}), ...(source.props || {}) },
      animation: {
        ...(fallback.animation || { preset: 'none', keyframes: [] }),
        ...(source.animation || {}),
      },
    };
  });

  const merged = {
    ...base,
    ...variant,
    id: freshId('scene'),
    name: variant.name || base.name || 'Variant Scene',
    elements,
    meta: { ...(base.meta || {}), ...(variant.meta || {}), updatedAt: Date.now() },
  };

  const result = validateScene(merged);
  return result.ok ? result.data : null;
}
