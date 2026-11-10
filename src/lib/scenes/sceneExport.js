// src/lib/scenes/sceneExport.js

// Element kinds that can be emitted as motion.* JSX nodes.
const EXPORTABLE_KINDS = ['rect', 'circle', 'ellipse', 'line', 'path', 'text'];

function sanitizeComponentName(name) {
  if (!name) return 'Scene';
  const cleaned = String(name).replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return 'Scene';
  // A leading digit yields an illegal identifier (e.g. "2x4 Grid" ->
  // `function 2x4Grid()`), a syntax error in the exported component.
  if (/^[0-9]/.test(cleaned)) return 'Scene' + cleaned;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

// Emit JSX attribute strings carrying LITERAL values. The generated component
// has no `el` binding in scope, so attribute expressions must never reference
// one (the previous version emitted `cx={el.props.cx}`, which threw on render).
function motionProps(el) {
  const p = el.props || {};
  const parts = [];
  const add = (key, value) => {
    if (value === undefined || value === null || value === '') return;
    parts.push(key + '={' + JSON.stringify(value) + '}');
  };
  switch (el.kind) {
    case 'rect':
      add('x', p.x);
      add('y', p.y);
      add('width', p.width);
      add('height', p.height);
      add('fill', p.fill);
      add('rx', p.rx === undefined ? 6 : p.rx);
      break;
    case 'circle':
      add('cx', p.cx);
      add('cy', p.cy);
      add('r', p.r);
      add('fill', p.fill);
      break;
    case 'ellipse':
      add('cx', p.cx);
      add('cy', p.cy);
      add('rx', p.rx);
      add('ry', p.ry);
      add('fill', p.fill);
      break;
    case 'line':
      add('x1', p.x1);
      add('y1', p.y1);
      add('x2', p.x2);
      add('y2', p.y2);
      add('stroke', p.stroke);
      add('strokeWidth', p.strokeWidth);
      add('strokeLinecap', p.strokeLinecap === undefined ? 'round' : p.strokeLinecap);
      break;
    case 'path':
      add('d', p.d);
      add('fill', p.fill);
      break;
    case 'text':
      add('x', p.x);
      add('y', p.y);
      add('fill', p.fill);
      add('fontSize', p.fontSize);
      break;
    default:
      break;
  }
  return parts;
}

function escapeAttributeValue(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  let out = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return out;
}

function escapeTextContent(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  let out = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return out;
}

function getPresetKeyframes(preset, durationMs) {
  switch (preset) {
    case 'fade':
      return [
        '@keyframes fade-fade {',
        '  from { opacity: 0; }',
        '  to { opacity: 1; }',
        '}',
      ].join('\n');
    case 'scale-in':
      return [
        '@keyframes scale-in-scale-in {',
        '  from { transform: scale(0); }',
        '  to { transform: scale(1); }',
        '}',
      ].join('\n');
    case 'pulse':
      return [
        '@keyframes pulse-pulse {',
        '  from { transform: scale(1); }',
        '  50% { transform: scale(1.25); }',
        '  to { transform: scale(1); }',
        '}',
      ].join('\n');
    case 'float':
      return [
        '@keyframes float-float {',
        '  from { transform: translateY(0px); }',
        '  50% { transform: translateY(-20px); }',
        '  to { transform: translateY(0px); }',
        '}',
      ].join('\n');
    case 'slide-up':
      return [
        '@keyframes slide-up-slide-up {',
        '  from { transform: translateY(100%); }',
        '  to { transform: translateY(0); }',
        '}',
      ].join('\n');
    default:
      return '';
  }
}

function getElements(scene) {
  if (!scene || !scene.elements) return [];
  return scene.elements;
}

export function toReactFramerMotion(scene) {
  const name = sanitizeComponentName(scene ? scene.name : null);
  const componentName = name.charAt(0).toUpperCase() + name.slice(1);
  const elements = (scene && scene.elements) || [];

  const nodeLines = elements
    .filter((el) => EXPORTABLE_KINDS.indexOf(el.kind) !== -1)
    .map((el) => {
      const parts = motionProps(el);
      const attrs = parts.length ? ' ' + parts.join(' ') : '';
      if (el.kind === 'text') {
        const content = (el.props && el.props.content) || '';
        return [
          '  <motion.text {...common}' + attrs + '>',
          '    {' + JSON.stringify(String(content)) + '}',
          '  </motion.text>',
        ].join('\n');
      }
      return '  <motion.' + el.kind + ' {...common}' + attrs + ' />';
    })
    .join('\n');

  const code = [
    "import { motion } from 'framer-motion';",
    '',
    "const common = { initial: 'initial', animate: 'animate' };",
    '',
    'function ' + componentName + '() {',
    '  return (',
    '    <svg viewBox="0 0 320 240">',
    nodeLines,
    '    </svg>',
    '  );',
    '}',
    '',
    'export default ' + componentName + ';',
    '',
  ].join('\n');

  return code;
}

export function toCursorPrompt(scene, { conventions } = {}) {
  const preamble = 'You are editing LOOKING GLASS.\n';
  const projectConventions = [
    'Project conventions: React 18 + Vite + plain JS.',
    '2-space indent, single quotes, semicolons.',
    'Design tokens: var(--color-*), var(--radius-md), var(--glass-frost), var(--font-ui).',
    '44px minimum tap targets, no gradients or shadows outside glass.',
  ].join('\n');

  const jsonBlock = '```json\n' + JSON.stringify(scene, null, 2) + '\n```';

  const instructions = [
    'Open the SceneShareModal to share this scene via a link.',
    'Use the SceneLibraryPanel to remix any starter scene with the "Remix" button.',
    'Copy the scene JSON into your own workspace using the Cursor prompt for quick edits.',
  ].join('\n');

  return preamble + projectConventions + '\n' + jsonBlock + '\n' + instructions;
}

export function summariseScene(scene) {
  const elementCount = (scene && scene.elements && scene.elements.length) || 0;
  const durationMs = (scene && scene.meta && scene.meta.durationMs) || 3000;
  const presets = [];
  for (const el of (scene && scene.elements) || []) {
    const preset = (el && el.animation && el.animation.preset) || 'none';
    if (presets.indexOf(preset) === -1) presets.push(preset);
  }
  const presetStr = presets.join(', ');
  const sceneName = (scene && scene.name) || 'Scene';
  return sceneName + ' — ' + elementCount + ' elements · ' + durationMs + 'ms · ' + presetStr;
}

// NEW EXPORT: toSvgMarkup
export function toSvgMarkup(scene) {
  const elements = getElements(scene);
  if (elements.length === 0) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" />';
  }

  const durationMs = (scene && scene.meta && scene.meta.durationMs) || 3000;
  const presets = new Set();
  for (const el of elements) {
    const preset = (el && el.animation && el.animation.preset) || 'none';
    if (preset !== 'none') presets.add(preset);
  }

  const keyframesLines = [];
  for (const preset of presets) {
    const kf = getPresetKeyframes(preset, durationMs);
    if (kf) keyframesLines.push(kf);
  }
  const keyframesStyle = keyframesLines.join('\n');

  const nodeLines = elements.map((el) => {
    const preset = (el && el.animation && el.animation.preset) || 'none';
    const p = el.props || {};
    const attrs = motionProps(el);
    const attrString = attrs.length ? ' ' + attrs.join(' ') : '';

    const escapedAttrs = [];
    for (const a of attrs) {
      const match = a.match(/^([a-zA-Z][a-zA-Z0-9]*)=\{\s*(.+?)\s*\}$/);
      if (match) {
        const key = match[1];
        const rawValue = match[2];
        const escaped = escapeAttributeValue(rawValue);
        escapedAttrs.push(key + '="' + escaped + '"');
      } else {
        escapedAttrs.push(a);
      }
    }

    const styleAttr = preset !== 'none' ? ' style="animation-name:' + preset + '; animation-duration:' + durationMs + 'ms"' : '';

    if (el.kind === 'text') {
      const content = (el.props && el.props.content) || '';
      const escapedContent = escapeTextContent(content);
      const textEscaped = escapedContent.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      return '  <text ' + escapedAttrs.join(' ') + ' ' + styleAttr + '>' + textEscaped + '</text>';
    }

    return '  <' + el.kind + attrString + styleAttr + ' />';
  });

  const svgContent = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240">' + keyframesStyle + '\n' + nodeLines.join('\n') + '\n</svg>';
  return svgContent;
}

// NEW EXPORT: toLottie
export function toLottie(scene) {
  const elements = getElements(scene);
  const durationMs = (scene && scene.meta && scene.meta.durationMs) || 3000;
  const frames = Math.max(1, Math.ceil(durationMs / 1000 * 30));

  const layers = elements.map((el, idx) => {
    const preset = (el && el.animation && el.animation.preset) || 'none';
    const p = el.props || {};
    const keyframes = [];

    if (preset === 'fade') {
      keyframes.push({ t: 0, o: 0 });
      keyframes.push({ t: frames, o: 100 });
    } else if (preset === 'scale-in') {
      keyframes.push({ t: 0, s: [0, 0] });
      keyframes.push({ t: frames, s: [100, 100] });
    } else if (preset === 'pulse') {
      keyframes.push({ t: 0, s: [100, 100] });
      keyframes.push({ t: Math.floor(frames / 2), s: [125, 125] });
      keyframes.push({ t: frames, s: [100, 100] });
    } else if (preset === 'float') {
      keyframes.push({ t: 0, p: [p.cx || 160 || 0, p.cy || 120 || 0] });
      keyframes.push({ t: frames, p: [p.cx || 160 || 0, (p.cy || 120 || 0) - 20] });
      keyframes.push({ t: 0, s: [100, 100] });
      keyframes.push({ t: frames, s: [100, 100] });
    } else if (preset === 'slide-up') {
      keyframes.push({ t: 0, p: [ (p.cx || 160 || 0), 1000 ] });
      keyframes.push({ t: frames, p: [ (p.cx || 160 || 0), (p.cy || 120 || 0)] });
      keyframes.push({ t: 0, s: [0, 0] });
      keyframes.push({ t: frames, s: [100, 100] });
    } else {
      keyframes.push({ t: 0, p: [ (p.cx || 160 || 0), (p.cy || 120 || 0)] });
      keyframes.push({ t: frames, p: [ (p.cx || 160 || 0), (p.cy || 120 || 0)] });
      keyframes.push({ t: 0, s: [100, 100] });
      keyframes.push({ t: frames, s: [100, 100] });
    }

    if (keyframes.length < 2) {
      keyframes.push({ t: frames, o: 100 });
    }

    const nestedK = keyframes.map(f => ({ t: f.t, ...f }));
    const kind = el.kind;
    let layer;

    if (kind === 'rect') {
      layer = {
        ty: 'shape',
        shapes: [
          {
            ty: 'rect',
            w: (p.width || 0) * 2,
            h: (p.height || 0),
            x: (p.x || 0) - (p.width || 0),
            y: p.y || 0,
            s: [p.fill || '#000000']
          }
        ],
        transform: { a: 0, k: nestedK }
      };
    } else if (kind === 'circle' || kind === 'ellipse') {
      const rx = kind === 'ellipse' ? (p.rx || p.r || 0) : (p.r || 0);
      const ry = kind === 'ellipse' ? (p.ry || p.r || 0) : (p.r || 0);
      layer = {
        ty: 'shape',
        shapes: [
          {
            ty: 'el',
            p: { a: 0, k: [ (p.cx || 0), (p.cy || 0) ] },
            s: { a: 0, k: [ (rx * 2) * 100 / (rx * 2) * 100, (ry * 2) * 100 / (rx * 2) * 100 ] },
            r: { a: 0, k: 0 },
            sh: { a: 0, k: 'M0,0' + 'a' + rx + ',' + ry + ' 0 1,1 ' + (rx * 2) + ',' + 0 + 'a' + rx + ',' + ry + ' 0 1,1 ' + -(rx * 2) + ',' + 0 + 'z' },
            fl: { a: 1, k: [ { t: 1, c: [[1, 1, 1, 1], 100] } ] },
          }
        ],
        transform: { a: 0, k: nestedK }
      };
    } else if (kind === 'path') {
      layer = {
        ty: 'shape',
        shapes: [
          {
            ty: 'sh',
            d: { a: 0, k: p.d || 'M0,0' },
            s: { a: 0, k: [p.fill || '#000000'] }
          }
        ],
        transform: { a: 0, k: nestedK }
      };
    } else if (kind === 'text') {
      layer = {
        ty: 5,
        t: { a: 0, k: (el.props && el.props.content) || '' },
        transform: { a: 0, k: nestedK }
      };
    } else if (kind === 'line') {
      layer = {
        ty: 'line',
        transform: { a: 0, k: nestedK }
      };
    } else {
      return null;
    }

    layer.id = idx + 1;
    return layer;
  }).filter(l => l !== null);

  const name = (scene && scene.name) || 'Untitled';
  return {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: frames,
    w: 320,
    h: 240,
    nm: name,
    ddd: 0,
    assets: [],
    layers: layers,
  };
}

// NEW EXPORT: toGsapBundle
export function toGsapBundle(scene) {
  const elements = getElements(scene);
  const durationMs = (scene && scene.meta && scene.meta.durationMs) || 3000;

  const moduleBody = [
    '// gsap-based bundle for scene rendering',
    'import { gsap } from "gsap";',
    '',
    'export function renderScene(container) {',
    '  // build SVG markup into container',
    '  container.innerHTML = ' + toSvgMarkup(scene) + ';',
    '  const tl = gsap.timeline({ paused: false });',
  ].join('\n');

  const code = moduleBody;
  return code;
}

// NEW EXPORT: toEmbedHtml
export function toEmbedHtml(scene) {
  const elements = getElements(scene);
  const svgMarkup = toSvgMarkup(scene);
  const escapedSvg = svgMarkup.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const html = '<!doctype html><html><head><meta charset="utf-8"><style></style></head><body>' + svgMarkup + '</body></html>';
  const srcdoc = '<!doctype html><html><head><meta charset="utf-8"><style></style></head><body>' + escapedSvg + '</body></html>';
  return { html: html, srcdoc: srcdoc };
}

// NEW EXPORT: minifySvgMarkup
export function minifySvgMarkup(markup) {
  if (typeof markup !== 'string') {
    return '';
  }

  let result = markup;

  // Strip HTML comments (<!-- ... -->)
  result = result.replace(/<!--[\s\S]*?-->/g, '');

  // Collapse runs of whitespace between tags to a single space
  result = result.replace(/>\s+</g, '> <');

  // Temporarily replace quoted attribute values with placeholders
  const attrValuePlaceholders = [];
  let placeholderCounter = 0;

  // Replace all attribute values (= "...") with placeholders
  result = result.replace(/=("([^"]*)")/g, (match, quote, value) => {
    const placeholder = '__ATTR_VAL_' + placeholderCounter + '__';
    attrValuePlaceholders.push(value);
    return '=' + quote + placeholder + quote;
  });

  // Now collapse all runs of whitespace to single space
  result = result.replace(/\s+/g, ' ');

  // Trim leading/trailing whitespace
  result = result.trim();

  // Restore attribute values
  for (let i = 0; i < attrValuePlaceholders.length; i++) {
    result = result.replace('__ATTR_VAL_' + i + '__', attrValuePlaceholders[i]);
  }

  // Final: collapse any remaining multiple spaces
  result = result.replace(/\s+/g, ' ').trim();

  return result;
}
