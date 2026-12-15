// src/utils/__tests__/ai-self-heal.test.js
/**
 * Pins the FIX_NOTIFICATIONS / CLEAR_STALE removal guard: a model-supplied
 * selector must never be able to delete body/html/root, dialogs, or the
 * orb/sidebar/canvas — and CLEAR_STALE must honor the same fixed/absolute
 * + notification-like restriction as FIX_NOTIFICATIONS.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  isProtectedElement,
  isNotificationLikeElement,
  isRemovableStaleElement,
  removeStaleNotifications,
  executeSelfHealOp,
} from '../ai-self-heal.js';

function mount(html) {
  document.body.innerHTML = html;
  return document.body;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('self-heal removal guard', () => {
  it('removes a fixed-position toast', () => {
    mount('<div id="t1" class="my-toast" style="position: fixed"></div>');
    expect(removeStaleNotifications('.my-toast')).toBe(1);
    expect(document.getElementById('t1')).toBeNull();
  });

  it('keeps a non-fixed/absolute toast (CLEAR_STALE restriction)', () => {
    mount('<div id="t2" class="my-toast" style="position: static"></div>');
    expect(removeStaleNotifications('.my-toast')).toBe(0);
    expect(document.getElementById('t2')).not.toBeNull();
    const result = executeSelfHealOp({ type: 'CLEAR_STALE', selector: '.my-toast', log: () => {} });
    expect(result.ok).toBe(true);
    expect(document.getElementById('t2')).not.toBeNull();
  });

  it('never removes body, html, or the app root', () => {
    mount('<div id="app" class="my-toast" style="position: fixed"></div>');
    expect(isProtectedElement(document.body)).toBe(true);
    expect(isProtectedElement(document.getElementById('app'))).toBe(true);
    expect(removeStaleNotifications('.my-toast')).toBe(0);
    expect(document.getElementById('app')).not.toBeNull();
    expect(isRemovableStaleElement(document.documentElement)).toBe(false);
  });

  it('never removes a dialog or anything inside the orb', () => {
    mount(
      '<div class="lg-orb-root"><div id="orb-toast" class="my-toast" style="position: fixed"></div></div>'
      + '<div role="dialog" id="dlg" class="my-toast" style="position: fixed"></div>',
    );
    expect(removeStaleNotifications('.my-toast')).toBe(0);
    expect(document.getElementById('orb-toast')).not.toBeNull();
    expect(document.getElementById('dlg')).not.toBeNull();
  });

  it('never removes the sidebar or canvas cards even if they match', () => {
    mount(
      '<div class="lg-sidebar my-toast" id="sb" style="position: fixed"></div>'
      + '<div class="canvas-card my-toast" id="card" style="position: absolute"></div>',
    );
    expect(removeStaleNotifications('.my-toast')).toBe(0);
    expect(document.getElementById('sb')).not.toBeNull();
    expect(document.getElementById('card')).not.toBeNull();
  });

  it('requires a notification-like match, not just any fixed element', () => {
    mount('<div id="content" style="position: fixed"></div>');
    expect(isNotificationLikeElement(document.getElementById('content'))).toBe(false);
    expect(removeStaleNotifications('#content')).toBe(0);
    expect(document.getElementById('content')).not.toBeNull();
  });

  it('FIX_NOTIFICATIONS with a hostile selector still cannot delete the dialog', () => {
    mount('<div role="dialog" id="dlg2" class="lg-modal-overlay" style="position: fixed"></div>');
    const result = executeSelfHealOp({ type: 'FIX_NOTIFICATIONS', selector: '#dlg2', log: () => {} });
    expect(result.ok).toBe(true);
    expect(document.getElementById('dlg2')).not.toBeNull();
  });

  it('FIX_NOTIFICATIONS removes default toasts but leaves the orb log alone', () => {
    mount(
      '<div id="stuck" class="stuck-toast" style="position: absolute"></div>'
      + '<div class="lg-orb-root"><div class="lg-orb-log-e" style="position: absolute"></div></div>',
    );
    const result = executeSelfHealOp({ type: 'FIX_NOTIFICATIONS', log: () => {} });
    expect(result.ok).toBe(true);
    expect(document.getElementById('stuck')).toBeNull();
    expect(document.querySelector('.lg-orb-log-e')).not.toBeNull();
  });
});
