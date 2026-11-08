// src/lib/scenes/sceneLibrary.js
import { ANIMATION_PRESETS } from '../sceneSchema.js';

export const STARTER_SCENES = [
  {
    id: 'starter_gentle_breath',
    name: 'Gentle Breath',
    background: 'transparent',
    elements: [
      {
        id: 'gentle_inhale',
        kind: 'circle',
        name: 'Inhale',
        props: { cx: 160, cy: 120, r: 80, fill: 'var(--color-primary, #D71921)' },
        animation: { preset: 'float', keyframes: [] },
      },
      {
        id: 'gentle_box',
        kind: 'rect',
        name: 'Breath Box',
        props: { x: 80, y: 80, width: 200, height: 160, fill: 'var(--color-bg, #0A0A0A)', stroke: 'var(--color-accent, #F5F5F5)', strokeWidth: 2 },
        animation: { preset: 'pulse', keyframes: [] },
      },
      {
        id: 'gentle_label',
        kind: 'text',
        name: 'Breathe',
        props: { x: 160, y: 120, content: 'Breathe', fill: 'var(--text-primary)', fontSize: 24 },
        animation: { preset: 'fade', keyframes: [] },
      },
    ],
    meta: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      durationMs: 3000,
      tags: ['wellness', 'starter'],
    },
  },
  {
    id: 'starter_calm_waves',
    name: 'Calm Waves',
    background: 'transparent',
    elements: [
      {
        id: 'calm_wave_1',
        kind: 'line',
        name: 'Wave 1',
        props: { x1: 20, y1: 180, x2: 300, y2: 60, stroke: 'var(--color-accent, #F5F5F5)', strokeWidth: 3 },
        animation: { preset: 'float', keyframes: [] },
      },
      {
        id: 'calm_wave_2',
        kind: 'line',
        name: 'Wave 2',
        props: { x1: 40, y1: 190, x2: 280, y2: 70, stroke: 'var(--color-primary, #D71921)', strokeWidth: 2, strokeDasharray: '10,10' },
        animation: { preset: 'slide-up', keyframes: [] },
      },
      {
        id: 'calm_center',
        kind: 'circle',
        name: 'Center',
        props: { cx: 160, cy: 120, r: 60, fill: 'var(--color-bg-raised, rgba(255,255,255,0.05))', stroke: 'var(--text-primary)', strokeWidth: 1 },
        animation: { preset: 'pulse', keyframes: [] },
      },
    ],
    meta: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      durationMs: 4000,
      tags: ['wellness', 'starter'],
    },
  },
  {
    id: 'starter_focus_orbs',
    name: 'Focus Orbs',
    background: 'transparent',
    elements: [
      {
        id: 'focus_center',
        kind: 'circle',
        name: 'Center Orb',
        props: { cx: 160, cy: 120, r: 40, fill: 'var(--color-primary, #D71921)' },
        animation: { preset: 'scale-in', keyframes: [] },
      },
      {
        id: 'focus_left',
        kind: 'ellipse',
        name: 'Left Orb',
        props: { cx: 100, cy: 100, rx: 50, ry: 30, fill: 'var(--color-accent, #F5F5F5)' },
        animation: { preset: 'float', keyframes: [] },
      },
      {
        id: 'focus_right',
        kind: 'ellipse',
        name: 'Right Orb',
        props: { cx: 220, cy: 140, rx: 45, ry: 25, fill: 'var(--color-primary, #D71921)' },
        animation: { preset: 'float', keyframes: [] },
      },
      {
        id: 'focus_anchor',
        kind: 'line',
        name: 'Focus Line',
        props: { x1: 160, y1: 120, x2: 160, y2: 240, stroke: 'var(--text-disabled, #666666)', strokeWidth: 1 },
        animation: { preset: 'none', keyframes: [] },
      },
    ],
    meta: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      durationMs: 2500,
      tags: ['focus', 'starter'],
    },
  },
  {
    id: 'starter_sunrise_bloom',
    name: 'Sunrise Bloom',
    background: 'transparent',
    elements: [
      {
        id: 'sun_core',
        kind: 'circle',
        name: 'Sun',
        props: { cx: 160, cy: 240, r: 60, fill: 'var(--color-primary, #D71921)' },
        animation: { preset: 'pulse', keyframes: [] },
      },
      {
        id: 'sun_rays',
        kind: 'path',
        name: 'Ray Pattern',
        props: { d: 'M160 180 L160 240 M130 210 L190 210 M100 240 L220 240 M160 210 L160 180', stroke: 'var(--color-accent, #F5F5F5)', strokeWidth: 2 },
        animation: { preset: 'fade', keyframes: [] },
      },
      {
        id: 'sun_title',
        kind: 'text',
        name: 'New Day',
        props: { x: 160, y: 120, content: 'New Day', fill: 'var(--text-primary)', fontSize: 32 },
        animation: { preset: 'scale-in', keyframes: [] },
      },
    ],
    meta: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      durationMs: 5000,
      tags: ['wellness', 'starter'],
    },
  },
];

export function listStarterScenes() {
  return STARTER_SCENES.map((scene) => ({
    id: scene.id,
    name: scene.name,
    description: `${scene.name} — a ${scene.elements.length}-element calming starter.`,
    tags: scene.meta.tags,
    elementCount: scene.elements.length,
  }));
}

export function getStarterScene(id) {
  const scene = STARTER_SCENES.find((s) => s.id === id);
  return scene ? structuredClone(scene) : null;
}

export function instantiateStarterScene(id, { idFactory } = {}) {
  const source = getStarterScene(id);
  if (!source) return null;

  const nextId = idFactory
    ? idFactory
    : (prefix) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 11)}`;

  const remix = {
    ...structuredClone(source),
    id: nextId('scene'),
    name: `${source.name} (Remix)`,
    elements: source.elements.map((el) => ({ ...structuredClone(el), id: nextId('el') })),
    meta: { ...structuredClone(source.meta), updatedAt: Date.now() },
  };

  return remix;
}
