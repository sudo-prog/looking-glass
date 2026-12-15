/**
 * ai-self-heal.js - Self-healing AI capability for Looking Glass
 * 
 * Gives the AI the ability to:
 * 1. Inspect the live DOM (what elements/classes exist)
 * 2. Execute JavaScript fixes in the page
 * 3. Report what it found and fixed
 */

export function buildDomSnapshot(maxDepth = 4) {
  const results = [];
  
  const walk = (el, depth) => {
    if (depth > maxDepth) return;
    if (!el || el.nodeType !== 1) return;
    
    const tag = el.tagName ? el.tagName.toLowerCase() : '';
    if (!tag || tag === 'script' || tag === 'style' || tag === 'meta' || tag === 'link') return;
    
    const className = el.getAttribute('class') || '';
    const classes = className ? className.split(/\s+/).filter(c => c.length > 1 && c.length < 40) : [];
    const id = el.id || undefined;
    const text = el.children.length === 0 ? (el.textContent || '').trim().slice(0, 80) : undefined;
    
    let visible = true;
    try {
      const style = window.getComputedStyle(el);
      visible = style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
    } catch (_) { /* ignore */ }
    
    if (id || classes.length > 0) {
      results.push({ tag, id, classes: classes.length > 0 ? classes : undefined, text, visible });
    }
    
    for (let i = 0; i < el.children.length; i++) {
      walk(el.children[i], depth + 1);
    }
  };
  
  walk(document.body, 0);
  return results;
}

/**
 * Self-heal ops that inspect the live DOM and clear stuck UI.
 *
 * Removal guard (BLOCKING safety fix): FIX_NOTIFICATIONS / CLEAR_STALE take
 * model-supplied selectors, so they must never be able to delete critical
 * UI. Shared guard for both ops (and every caller of executeSelfHealOp):
 *   - an element is removable ONLY if its computed position is fixed or
 *     absolute AND it positively matches a notification-like class/role/id;
 *   - structural/critical elements are never removable: body/html/root
 *     containers, any dialog/[role=dialog], and anything inside (or being)
 *     the orb / sidebar / canvas.
 * The checks are deny-first: a single protected trait vetoes the removal.
 */

const PROTECTED_TAGS = new Set(['HTML', 'BODY', 'SCRIPT', 'STYLE', 'SVG']);
const PROTECTED_IDS = new Set(['app', 'root', 'lg-loader']);
const PROTECTED_CLASS_TOKENS = [
  'lg-orb', 'lg-sidebar', 'canvas-viewport', 'canvas-card', 'lg-modal',
  'bottom-sheet', 'minimap', 'dialog', 'modal',
];
const NOTIFICATION_CLASS_HINTS = [
  'notification', 'toast', 'alert', 'snackbar', 'banner', 'stale', 'orb-log', 'orb-toast',
];

/** True when el is (or sits inside) something the self-heal must never remove. */
export function isProtectedElement(el) {
  if (!el || el.nodeType !== 1) return true;
  // The element itself is the removal candidate: structural tags/ids veto it.
  const ownTag = el.tagName || '';
  if (PROTECTED_TAGS.has(ownTag)) return true;
  if (el === document.body || el === document.documentElement) return true;
  if (el.id && PROTECTED_IDS.has(el.id)) return true;
  if (el.getAttribute?.('role') === 'dialog' || ownTag === 'DIALOG') return true;
  // Ancestors up to (but not including) <body>: a protected ancestor vetoes
  // the removal — e.g. a "toast" inside the orb root or a dialog must stay.
  // <body>/<html> themselves are never candidates (checked above), so
  // climbing stops before them: that keeps ordinary top-level toasts
  // (direct children of body) removable.
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    if (node.id && PROTECTED_IDS.has(node.id)) return true;
    const className = typeof node.className === 'string' ? node.className : '';
    const tokens = className ? className.split(/\s+/).filter(Boolean) : [];
    // The orb root itself and everything under it: class lg-orb* lives on the
    // orb root, pill, chat and log. Any descendant is protected.
    if (tokens.some((t) => t === 'lg-orb-root' || t.startsWith('lg-orb'))) return true;
    if (node.getAttribute?.('role') === 'dialog' || node.tagName === 'DIALOG') return true;
    if (tokens.some((t) => PROTECTED_CLASS_TOKENS.includes(t))) return true;
  }
  // The candidate's own classes: a sidebar/canvas/modal element is critical
  // UI even when a selector matches it directly.
  const ownClassName = typeof el.className === 'string' ? el.className : '';
  const ownTokens = ownClassName ? ownClassName.split(/\s+/).filter(Boolean) : [];
  if (ownTokens.some((t) => PROTECTED_CLASS_TOKENS.includes(t))) return true;
  return false;
}

/** True when el positively looks like a dismissible notification/toast/banner. */
export function isNotificationLikeElement(el) {
  if (!el || el.nodeType !== 1) return false;
  const id = (el.id || '').toLowerCase();
  const cls = (typeof el.className === 'string' ? el.className : '').toLowerCase();
  const role = (el.getAttribute?.('role') || '').toLowerCase();
  if (role === 'alert' || role === 'status') return true;
  const haystack = ` ${id} ${cls} `;
  return NOTIFICATION_CLASS_HINTS.some((hint) => haystack.includes(hint));
}

/**
 * The single removal test for FIX_NOTIFICATIONS and CLEAR_STALE:
 * fixed/absolute positioning + notification-like + not protected.
 * CLEAR_STALE used to remove any match with no position check at all.
 */
export function isRemovableStaleElement(el) {
  if (isProtectedElement(el)) return false;
  if (!isNotificationLikeElement(el)) return false;
  let position = '';
  try {
    position = window.getComputedStyle(el).position;
  } catch (_) {
    return false;
  }
  return position === 'fixed' || position === 'absolute';
}

/** Remove every element matching selector that passes isRemovableStaleElement. Returns the count removed. */
export function removeStaleNotifications(selector) {
  let removed = 0;
  document.querySelectorAll(selector).forEach((el) => {
    if (isRemovableStaleElement(el)) {
      el.remove();
      removed += 1;
    }
  });
  return removed;
}

export function executeSelfHealOp(op) {
  const log = op.log || (() => {});
  
  try {
    switch (op.type) {
      case 'DOM_SNAPSHOT': {
        const snapshot = buildDomSnapshot();
        return { ok: true, result: 'Found ' + snapshot.length + ' elements with id/class', snapshot };
      }
      
      case 'EVAL': {
        if (!op.code) return { ok: false, result: 'No code provided' };
        // eslint-disable-next-line no-new-func
        const fn = new Function(op.code);
        const evalResult = fn();
        const resultStr = evalResult !== undefined ? String(evalResult) : 'executed';
        log('EVAL result: ' + resultStr);
        return { ok: true, result: 'EVAL OK: ' + resultStr };
      }
      
      case 'FIX_NOTIFICATIONS': {
        const selectors = op.selector
          ? [op.selector]
          : [
              '[class*="notification"]', '[class*="toast"]', '[class*="alert"]',
              '[role="alert"]', '[role="status"]', '[class*="snackbar"]',
              '.lg-orb-log-e', '.lg-orb-toast',
            ];
        let removed = 0;
        for (const sel of selectors) {
          try {
            removed += removeStaleNotifications(sel);
          } catch (_) { /* skip invalid selectors */ }
        }
        log('Removed ' + removed + ' stuck notifications');
        return { ok: true, result: 'Removed ' + removed + ' stuck notification elements' };
      }

      case 'CLEAR_STALE': {
        const sel = op.selector || '[class*="notification"], [class*="toast"]';
        let removed = 0;
        try {
          removed = removeStaleNotifications(sel);
        } catch (_) { /* skip invalid selector */ }
        log('Cleared ' + removed + ' elements matching: ' + sel);
        return { ok: true, result: 'Cleared ' + removed + ' elements matching "' + sel + '"' };
      }
      
      default:
        return { ok: false, result: 'Unknown op type: ' + (op.type) };
    }
  } catch (e) {
    return { ok: false, result: 'Error: ' + e.message };
  }
}

export function getSelfHealSystemPrompt() {
  return [
    '',
    '━━━ SELF-HEAL CAPABILITY ━━━',
    'You can fix ANY issue in this app using these operations:',
    '',
    'EVAL - run JavaScript to fix logic/state/DOM issues:',
    '  {"type":"EVAL","code":"document.querySelectorAll(\'.stale\').forEach(el=>el.remove())"}',
    '',
    'DOM_SNAPSHOT - get all elements with their classes/ids:',
    '  {"type":"DOM_SNAPSHOT"}',
    '',
    'FIX_NOTIFICATIONS - auto-dismiss stuck toasts/alerts:',
    '  {"type":"FIX_NOTIFICATIONS"}',
    '  {"type":"FIX_NOTIFICATIONS", "selector":".my-custom-toast"}',
    '',
    'CLEAR_STALE - remove elements matching a CSS selector:',
    '  {"type":"CLEAR_STALE","selector":".error-banner"}',
    '',
    'RULES:',
    '- Always run DOM_SNAPSHOT first to see what exists.',
    '- Use EVAL for logic fixes (state, timers, event handlers).',
    '- Use FIX_NOTIFICATIONS for stuck UI.',
    '- NEVER guess selectors - check DOM_SNAPSHOT output first.',
    ''
  ].join('\n');
}

export function autoFixIssue(issueDescription, log) {
  const lower = issueDescription.toLowerCase();
  
  if (lower.includes('notification') || lower.includes('toast') || lower.includes('stuck') || lower.includes('won') || lower.includes('dismiss')) {
    log('Detected notification/toast issue, running FIX_NOTIFICATIONS...');
    const result = executeSelfHealOp({ type: 'FIX_NOTIFICATIONS', log });
    return result.result;
  }
  
  if (lower.includes('error') || lower.includes('broken') || lower.includes('not working')) {
    log('Taking DOM snapshot for diagnosis...');
    const snapshot = buildDomSnapshot();
    const errorElements = snapshot.filter(el => 
      el.text && /error|fail|warning|invalid/.test(el.text.toLowerCase())
    );
    if (errorElements.length > 0) {
      return 'Found issues: ' + errorElements.slice(0, 3).map(e => e.tag + '#' + (e.id || '') + '.' + (e.classes ? e.classes[0] : '') + ': "' + e.text + '"').join('; ');
    }
    return 'DOM snapshot: ' + snapshot.length + ' elements. No obvious errors.';
  }
  
  return 'Issue noted. Run DOM_SNAPSHOT then EVAL to fix.';
}

export default { buildDomSnapshot, executeSelfHealOp, getSelfHealSystemPrompt, autoFixIssue };