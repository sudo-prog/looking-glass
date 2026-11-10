/**
 * LOOKING GLASS — AI Scene Enhancer
 *
 * Pure deterministic scene transforms for the five enhancer modes.
 * No network, no LLM — the UI's AI button calls these directly.
 */

import { validateScene } from '../sceneSchema.js';

/**
 * Enhancer mode definitions.
 * @type {Array<{id: string, label: string, description: string}>}
 */
export const ENHANCER_MODES = [
  {
    id: 'deeper-calm',
    label: 'Deeper Calm',
    description: 'Maps presets toward gentler motion, lengthens duration by 25%, and lightens plain hex fills.',
  },
  {
    id: 'therapy',
    label: 'Therapy Mode',
    description: 'Increases stroke widths and font sizes, lengthens duration by 30%, and ensures every element has a name.',
  },
  {
    id: 'morning-energy',
    label: 'Morning Energy',
    description: 'Maps presets toward entrance motion, shortens duration to 75% (min 600ms), and warms plain hex fills.',
  },
  {
    id: 'sleep-wind-down',
    label: 'Sleep Wind-Down',
    description: 'Maps presets toward slow breathing, lengthens duration by 60%, and darkens plain hex fills.',
  },
  {
    id: 'focus-flow',
    label: 'Focus Flow',
    description: 'Sets first element to pulse and others to none, shortens duration by 10%, and dims non-focus elements to opacity 0.35.',
  },
];

/**
 * Returns a shallow copy of the enhancer modes array.
 * @returns {Array<{id: string, label: string, description: string}>}
 */
export function listEnhancerModes() {
  return [...ENHANCER_MODES];
}

/**
 * Pure helper: returns a new array with tag appearing exactly once,
 * preserving existing order and appending when absent.
 * @param {string[]} tags
 * @param {string} tag
 * @returns {string[]}
 */
export function upsertTag(tags, tag) {
  if (!Array.isArray(tags)) return [tag];
  const result = [];
  let tagAdded = false;
  for (const t of tags) {
    if (t === tag) {
      if (!tagAdded) {
        result.push(tag);
        tagAdded = true;
      }
    } else {
      result.push(t);
    }
  }
  if (!tagAdded) {
    result.push(tag);
  }
  return result;
}

/**
 * Parse a hex colour string into RGB channels.
 * Tolerant of a missing leading '#'. Returns null for invalid input.
 * 3-digit hex (#fff) is expanded to 6-digit (#ffffff).
 * @param {string|null|undefined} hex
 * @returns {{r: number, g: number, b: number} | null}
 */
export function hexChannels(hex) {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  if (!/^[0-9a-fA-F]{3}$/.test(clean) && !/^[0-9a-fA-F]{6}$/.test(clean)) {
    return null;
  }
  let r, g, b;
  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  }
  return { r, g, b };
}

/**
 * Format RGB channels into a '#rrggbb' string.
 * @param {{r: number, g: number, b: number}} channels
 * @returns {string | null}
 */
export function formatHex(channels) {
  if (!channels || typeof channels !== 'object') return null;
  const { r, g, b } = channels;
  if (
    typeof r !== 'number' || typeof g !== 'number' || typeof b !== 'number' ||
    r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255
  ) {
    return null;
  }
  const toHex = (v) => Math.round(v).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Lighten a plain 6-digit hex colour by multiplying each channel by factor (>1).
 * Leaves CSS variables, named colours, and 3-digit hex untouched.
 * @param {string} hex
 * @param {number} factor
 * @returns {string}
 */
function lightenHex(hex, factor) {
  const channels = hexChannels(hex);
  if (!channels) return hex; // not a plain 6-digit hex
  return formatHex({
    r: Math.min(255, Math.round(channels.r * factor)),
    g: Math.min(255, Math.round(channels.g * factor)),
    b: Math.min(255, Math.round(channels.b * factor)),
  });
}

/**
 * Darken a plain 6-digit hex colour by multiplying each channel by factor (<1).
 * Leaves CSS variables, named colours, and 3-digit hex untouched.
 * @param {string} hex
 * @param {number} factor
 * @returns {string}
 */
function darkenHex(hex, factor) {
  const channels = hexChannels(hex);
  if (!channels) return hex;
  return formatHex({
    r: Math.round(channels.r * factor),
    g: Math.round(channels.g * factor),
    b: Math.round(channels.b * factor),
  });
}

/**
 * Warm a plain 6-digit hex colour: add to red, subtract from blue.
 * @param {string} hex
 * @param {number} redDelta
 * @param {number} blueDelta
 * @returns {string}
 */
function warmHex(hex, redDelta, blueDelta) {
  const channels = hexChannels(hex);
  if (!channels) return hex;
  return formatHex({
    r: Math.min(255, Math.max(0, channels.r + redDelta)),
    g: channels.g,
    b: Math.min(255, Math.max(0, channels.b + blueDelta)),
  });
}

/**
 * Map a preset according to the deeper-calm rules.
 * @param {string} preset
 * @returns {string}
 */
function mapPresetDeeperCalm(preset) {
  switch (preset) {
    case 'scale-in':
    case 'slide-up':
      return 'float';
    case 'pulse':
    case 'fade':
    case 'none':
    default:
      return preset;
  }
}

/**
 * Map a preset according to the morning-energy rules.
 * @param {string} preset
 * @returns {string}
 */
function mapPresetMorningEnergy(preset) {
  switch (preset) {
    case 'fade':
    case 'float':
      return 'slide-up';
    case 'none':
      return 'scale-in';
    case 'pulse':
    case 'slide-up':
    case 'scale-in':
    default:
      return preset;
  }
}

/**
 * Map a preset according to the sleep-wind-down rules.
 * @param {string} preset
 * @returns {string}
 */
function mapPresetSleepWindDown(preset) {
  switch (preset) {
    case 'slide-up':
    case 'scale-in':
      return 'fade';
    case 'pulse':
      return 'float';
    case 'fade':
    case 'float':
    case 'none':
    default:
      return preset;
  }
}

/**
 * Apply the deeper-calm transform to a scene.
 * @param {object} scene
 * @returns {{scene: object, changes: string[]}}
 */
function applyDeeperCalm(scene) {
  const changes = [];
  const newScene = structuredClone(scene);

  // Map animation presets
  let presetChanges = 0;
  newScene.elements.forEach((el) => {
    const oldPreset = el.animation?.preset;
    const newPreset = mapPresetDeeperCalm(oldPreset);
    if (newPreset !== oldPreset) {
      el.animation.preset = newPreset;
      presetChanges++;
    }
  });
  if (presetChanges > 0) {
    changes.push(`Preset mapped to gentler motion on ${presetChanges} element${presetChanges > 1 ? 's' : ''}`);
  }

  // Multiply duration by 1.25 and round
  const oldDuration = newScene.meta.durationMs;
  const newDuration = Math.round(oldDuration * 1.25);
  if (newDuration !== oldDuration) {
    newScene.meta.durationMs = newDuration;
    changes.push(`durationMs ${oldDuration} to ${newDuration}`);
  }

  // Lighten plain hex fills (factor 1.15 = lighten by ~15%)
  let fillChanges = 0;
  newScene.elements.forEach((el) => {
    const props = el.props || {};
    Object.keys(props).forEach((key) => {
      const val = props[key];
      if (typeof val === 'string' && val.startsWith('#') && /^#[0-9a-fA-F]{6}$/.test(val)) {
        const newVal = lightenHex(val, 1.15);
        if (newVal !== val) {
          props[key] = newVal;
          fillChanges++;
        }
      }
    });
  });
  if (fillChanges > 0) {
    changes.push(`Lightened ${fillChanges} plain hex fill${fillChanges > 1 ? 's' : ''}`);
  }

  return { scene: newScene, changes };
}

/**
 * Apply the therapy transform to a scene.
 * @param {object} scene
 * @returns {{scene: object, changes: string[]}}
 */
function applyTherapy(scene) {
  const changes = [];
  const newScene = structuredClone(scene);

  // Increase strokeWidth by 1
  let strokeChanges = 0;
  newScene.elements.forEach((el) => {
    const props = el.props || {};
    if (typeof props.strokeWidth === 'number') {
      props.strokeWidth += 1;
      strokeChanges++;
    }
  });
  if (strokeChanges > 0) {
    changes.push(`Increased strokeWidth on ${strokeChanges} element${strokeChanges > 1 ? 's' : ''}`);
  }

  // Increase fontSize by 2, clamp to 48
  let fontChanges = 0;
  newScene.elements.forEach((el) => {
    const props = el.props || {};
    if (typeof props.fontSize === 'number') {
      const oldSize = props.fontSize;
      const newSize = Math.min(48, oldSize + 2);
      if (newSize !== oldSize) {
        props.fontSize = newSize;
        fontChanges++;
      }
    }
  });
  if (fontChanges > 0) {
    changes.push(`Increased fontSize on ${fontChanges} element${fontChanges > 1 ? 's' : ''} (clamped to 48)`);
  }

  // Multiply duration by 1.3
  const oldDuration = newScene.meta.durationMs;
  const newDuration = Math.round(oldDuration * 1.3);
  if (newDuration !== oldDuration) {
    newScene.meta.durationMs = newDuration;
    changes.push(`durationMs ${oldDuration} to ${newDuration}`);
  }

  // Ensure every element has a non-empty name
  let nameChanges = 0;
  newScene.elements.forEach((el) => {
    if (!el.name || el.name.trim() === '') {
      el.name = el.kind;
      nameChanges++;
    }
  });
  if (nameChanges > 0) {
    changes.push(`Assigned fallback name to ${nameChanges} element${nameChanges > 1 ? 's' : ''}`);
  }

  return { scene: newScene, changes };
}

/**
 * Apply the morning-energy transform to a scene.
 * @param {object} scene
 * @returns {{scene: object, changes: string[]}}
 */
function applyMorningEnergy(scene) {
  const changes = [];
  const newScene = structuredClone(scene);

  // Map animation presets
  let presetChanges = 0;
  newScene.elements.forEach((el) => {
    const oldPreset = el.animation?.preset;
    const newPreset = mapPresetMorningEnergy(oldPreset);
    if (newPreset !== oldPreset) {
      el.animation.preset = newPreset;
      presetChanges++;
    }
  });
  if (presetChanges > 0) {
    changes.push(`Preset mapped to entrance motion on ${presetChanges} element${presetChanges > 1 ? 's' : ''}`);
  }

  // Multiply duration by 0.75, minimum 600
  const oldDuration = newScene.meta.durationMs;
  const newDuration = Math.max(600, Math.round(oldDuration * 0.75));
  if (newDuration !== oldDuration) {
    newScene.meta.durationMs = newDuration;
    changes.push(`durationMs ${oldDuration} to ${newDuration}`);
  }

  // Warm plain hex fills: +24 red, -24 blue
  let fillChanges = 0;
  newScene.elements.forEach((el) => {
    const props = el.props || {};
    Object.keys(props).forEach((key) => {
      const val = props[key];
      if (typeof val === 'string' && val.startsWith('#') && /^#[0-9a-fA-F]{6}$/.test(val)) {
        const newVal = warmHex(val, 24, -24);
        if (newVal !== val) {
          props[key] = newVal;
          fillChanges++;
        }
      }
    });
  });
  if (fillChanges > 0) {
    changes.push(`Warmed ${fillChanges} plain hex fill${fillChanges > 1 ? 's' : ''}`);
  }

  return { scene: newScene, changes };
}

/**
 * Apply the sleep-wind-down transform to a scene.
 * @param {object} scene
 * @returns {{scene: object, changes: string[]}}
 */
function applySleepWindDown(scene) {
  const changes = [];
  const newScene = structuredClone(scene);

  // Map animation presets
  let presetChanges = 0;
  newScene.elements.forEach((el) => {
    const oldPreset = el.animation?.preset;
    const newPreset = mapPresetSleepWindDown(oldPreset);
    if (newPreset !== oldPreset) {
      el.animation.preset = newPreset;
      presetChanges++;
    }
  });
  if (presetChanges > 0) {
    changes.push(`Preset mapped to slow breathing on ${presetChanges} element${presetChanges > 1 ? 's' : ''}`);
  }

  // Multiply duration by 1.6
  const oldDuration = newScene.meta.durationMs;
  const newDuration = Math.round(oldDuration * 1.6);
  if (newDuration !== oldDuration) {
    newScene.meta.durationMs = newDuration;
    changes.push(`durationMs ${oldDuration} to ${newDuration}`);
  }

  // Darken plain hex fills by multiplying each channel by 0.7
  let fillChanges = 0;
  newScene.elements.forEach((el) => {
    const props = el.props || {};
    Object.keys(props).forEach((key) => {
      const val = props[key];
      if (typeof val === 'string' && val.startsWith('#') && /^#[0-9a-fA-F]{6}$/.test(val)) {
        const newVal = darkenHex(val, 0.7);
        if (newVal !== val) {
          props[key] = newVal;
          fillChanges++;
        }
      }
    });
  });
  if (fillChanges > 0) {
    changes.push(`Darkened ${fillChanges} plain hex fill${fillChanges > 1 ? 's' : ''}`);
  }

  return { scene: newScene, changes };
}

/**
 * Apply the focus-flow transform to a scene.
 * @param {object} scene
 * @returns {{scene: object, changes: string[]}}
 */
function applyFocusFlow(scene) {
  const changes = [];
  const newScene = structuredClone(scene);

  // Set first element preset to 'pulse', others to 'none'
  let presetChanges = 0;
  newScene.elements.forEach((el, idx) => {
    const oldPreset = el.animation?.preset;
    const newPreset = idx === 0 ? 'pulse' : 'none';
    if (newPreset !== oldPreset) {
      el.animation.preset = newPreset;
      presetChanges++;
    }
  });
  if (presetChanges > 0) {
    changes.push(`Preset set to pulse on first element and none on ${newScene.elements.length - 1} other${newScene.elements.length - 1 !== 1 ? 's' : ''}`);
  }

  // Multiply duration by 0.9
  const oldDuration = newScene.meta.durationMs;
  const newDuration = Math.round(oldDuration * 0.9);
  if (newDuration !== oldDuration) {
    newScene.meta.durationMs = newDuration;
    changes.push(`durationMs ${oldDuration} to ${newDuration}`);
  }

  // Set opacity 0.35 on every element after the first
  let opacityChanges = 0;
  newScene.elements.forEach((el, idx) => {
    if (idx > 0) {
      const props = el.props || {};
      if (props.opacity !== 0.35) {
        props.opacity = 0.35;
        opacityChanges++;
      }
    }
  });
  if (opacityChanges > 0) {
    changes.push(`Set opacity 0.35 on ${opacityChanges} non-focus element${opacityChanges > 1 ? 's' : ''}`);
  }

  return { scene: newScene, changes };
}

/**
 * Main enhancer function.
 * @param {object} scene - The scene to enhance
 * @param {string} modeId - One of the ENHANCER_MODES ids
 * @param {object} [options] - Optional options
 * @param {Function} [options.idFactory] - Function to generate new ids if needed
 * @param {number} [options.now] - Timestamp for meta.updatedAt (default Date.now())
 * @returns {{ok: boolean, scene?: object, changes?: string[], error?: string}}
 */
export function enhanceScene(scene, modeId, options = {}) {
  const { now = Date.now() } = options;

  // Validate mode
  const mode = ENHANCER_MODES.find((m) => m.id === modeId);
  if (!mode) {
    return { ok: false, error: `Unknown enhancer mode: ${modeId}` };
  }

  // Validate input scene
  const inputValidation = validateScene(scene);
  if (!inputValidation.ok) {
    return { ok: false, error: `Invalid input scene: ${inputValidation.errors.map((e) => e.message).join(', ')}` };
  }

  // Deep clone to avoid mutation
  const workingScene = structuredClone(scene);

  // Apply the transform
  let result;
  switch (modeId) {
    case 'deeper-calm':
      result = applyDeeperCalm(workingScene);
      break;
    case 'therapy':
      result = applyTherapy(workingScene);
      break;
    case 'morning-energy':
      result = applyMorningEnergy(workingScene);
      break;
    case 'sleep-wind-down':
      result = applySleepWindDown(workingScene);
      break;
    case 'focus-flow':
      result = applyFocusFlow(workingScene);
      break;
    default:
      return { ok: false, error: `Unhandled enhancer mode: ${modeId}` };
  }

  // Update meta
  result.scene.meta.updatedAt = now;
  result.scene.meta.tags = upsertTag(result.scene.meta.tags || [], modeId);

  // Validate output scene
  const outputValidation = validateScene(result.scene);
  if (!outputValidation.ok) {
    return { ok: false, error: `Transform produced invalid scene: ${outputValidation.errors.map((e) => e.message).join(', ')}` };
  }

  // Return normalised scene from validation (includes zod defaults)
  return { ok: true, scene: outputValidation.data, changes: result.changes };
}