/**
 * LOOKING GLASS — Scene performance + complexity meter
 *
 * Pure, framework-free estimators for the Scenes workspace. Both functions are
 * deterministic and never mutate the scene they are given.
 */

const FPS = 30;
const DEFAULT_DURATION_MS = 3000;

/**
 * Complexity formula (documented so the meter is reproducible):
 *
 *   complexityScore =
 *     elementCount * 1
 *   + pathCount    * 3   (paths are the most expensive primitives)
 *   + textCount    * 2   (text layout costs more than simple shapes)
 *   + animatedCount * 4  (every animated node runs a motion pipeline)
 *   + keyframeCount * 2  (each keyframe adds interpolation work)
 *
 * Label thresholds are fixed:
 *   score <= 15  -> 'light'
 *   score <= 40  -> 'moderate'
 *   score >  40  -> 'heavy'
 */

/**
 * Measure scene complexity.
 *
 * @param {object} scene
 * @returns {{ elementCount: number, pathCount: number, textCount: number,
 *   animatedCount: number, keyframeCount: number, complexityScore: number,
 *   label: 'light'|'moderate'|'heavy' }}
 */
export function measureSceneComplexity(scene) {
  const elements = scene && Array.isArray(scene.elements) ? scene.elements : [];

  let pathCount = 0;
  let textCount = 0;
  let animatedCount = 0;
  let keyframeCount = 0;

  for (const el of elements) {
    if (!el || typeof el !== 'object') continue;
    if (el.kind === 'path') pathCount += 1;
    if (el.kind === 'text') textCount += 1;

    const animation = el.animation && typeof el.animation === 'object' ? el.animation : {};
    const keyframes = Array.isArray(animation.keyframes) ? animation.keyframes : [];
    keyframeCount += keyframes.length;
    if (animation.preset !== 'none' && animation.preset != null) animatedCount += 1;
    else if (keyframes.length > 0) animatedCount += 1;
  }

  const elementCount = elements.length;
  const complexityScore =
    elementCount * 1 + pathCount * 3 + textCount * 2 + animatedCount * 4 + keyframeCount * 2;

  let label = 'light';
  if (complexityScore > 40) label = 'heavy';
  else if (complexityScore > 15) label = 'moderate';

  return { elementCount, pathCount, textCount, animatedCount, keyframeCount, complexityScore, label };
}

/**
 * Estimate render cost at a fixed 30fps.
 *
 * @param {object} scene
 * @returns {{ frames: number, durationMs: number, fps: number }}
 */
export function estimateSceneCost(scene) {
  const rawDuration = scene && scene.meta ? scene.meta.durationMs : undefined;
  const durationMs = typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration >= 0
    ? rawDuration
    : DEFAULT_DURATION_MS;
  const frames = Math.round((durationMs / 1000) * FPS);
  return { frames, durationMs, fps: FPS };
}
