export const USAGE_EVENT_KINDS = Object.freeze(['scene_open', 'scene_close', 'animation_apply', 'style_apply', 'block_type_apply', 'export', 'gallery_remix', 'ai_enhance']);

export const EVENT_CAP = 2000;
export const SESSION_GAP_MS = 1800000;

export function isValidEvent(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return false;
  const ts = e.ts;
  const kind = e.kind;
  return typeof ts === 'number' && Number.isFinite(ts) && typeof kind === 'string' && USAGE_EVENT_KINDS.includes(kind);
}

export function appendEvent(events, event, cap = EVENT_CAP) {
  const result = [...events];
  if (!isValidEvent(event)) return result;
  result.push(event);
  while (result.length > cap) {
    result.shift();
  }
  return result;
}

function buildTopCounts(validEvents) {
  const animations = new Map();
  const styles = new Map();
  const blockTypes = new Map();
  for (const ev of validEvents) {
    if (ev.kind === 'animation_apply') {
      const payload = ev.payload || {};
      const id = payload.animationId !== undefined ? payload.animationId : payload.id;
      if (id !== undefined) animations.set(id, (animations.get(id) || 0) + 1);
    } else if (ev.kind === 'style_apply') {
      const payload = ev.payload || {};
      const id = payload.styleId !== undefined ? payload.styleId : payload.id;
      if (id !== undefined) styles.set(id, (styles.get(id) || 0) + 1);
    } else if (ev.kind === 'block_type_apply') {
      const payload = ev.payload || {};
      const id = payload.blockTypeId !== undefined ? payload.blockTypeId : payload.id;
      if (id !== undefined) blockTypes.set(id, (blockTypes.get(id) || 0) + 1);
    }
  }
  const toList = (map) => Array.from(map.entries())
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || String(a.id).localeCompare(String(b.id)))
    .slice(0, 10);
  return { animations: toList(animations), styles: toList(styles), blockTypes: toList(blockTypes) };
}

export function summarize(events) {
  let totalEvents = 0;
  let validEvents = [];
  if (events && events instanceof Array) {
    totalEvents = events.length;
    for (const item of events) {
      if (isValidEvent(item)) validEvents.push(item);
    }
  }
  const validCount = validEvents.length;
  const droppedEvents = totalEvents - validCount;

  const { animations, styles, blockTypes } = buildTopCounts(validEvents);

  let sessions = 0;
  let firstSeen = null;
  let lastSeen = null;
  let totalTimeMs = 0;
  const timeByKindMs = {};

  if (validEvents.length > 0) {
    const sorted = [...validEvents].sort((a, b) => a.ts - b.ts);
    sessions = 1;
    firstSeen = sorted[0].ts;
    lastSeen = sorted[sorted.length - 1].ts;
    let prevTs = sorted[0].ts;
    for (let i = 1; i < sorted.length; i++) {
      const gap = sorted[i].ts - prevTs;
      if (gap > SESSION_GAP_MS) {
        sessions++;
      } else {
        totalTimeMs += gap;
        // Attribute the elapsed gap to the action that PRECEDED it (the earlier
        // event), not the action that happens to come next.
        const earlierKind = sorted[i - 1].kind;
        if (earlierKind) {
          timeByKindMs[earlierKind] = (timeByKindMs[earlierKind] || 0) + gap;
        }
      }
      prevTs = sorted[i].ts;
    }
  }

  const withEmpty = (list) => (Array.isArray(list) ? list : []);

  const cleanedTime = Object.fromEntries(
    Object.entries(timeByKindMs).filter(([, v]) => v > 0)
  );

  return {
    totalEvents,
    validEvents: validCount,
    droppedEvents,
    mostUsedAnimations: withEmpty(animations),
    mostUsedStyles: withEmpty(styles),
    mostUsedBlockTypes: withEmpty(blockTypes),
    sessions,
    totalTimeMs,
    timeByKindMs: cleanedTime,
    firstSeen,
    lastSeen,
  };
}

function formatDuration(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return '0s';
  const seconds = Math.floor(n / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const minsSecs = seconds % 60;
  if (minutes < 60) return `${minutes}m ${minsSecs < 10 ? '0' : ''}${minsSecs}s`;
  const hours = Math.floor(minutes / 60);
  const hoursMins = minutes % 60;
  return `${hours}h ${String(hoursMins).padStart(2, '0')}m`;
}

export { formatDuration };
