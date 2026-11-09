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