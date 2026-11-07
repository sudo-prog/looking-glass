/**
 * LOOKING GLASS — Sync Engine
 * Last-write-wins sync engine with exponential backoff and offline queue.
 */

import * as store from '../../data/store.js';
import { offlineQueue } from './offlineQueue.js';

const SYNC_INTERVAL_MS = 30000;
const ERROR_BACKOFF_MS = 60000;

/**
 * Timestamp used for last-write-wins comparison.
 * @param {Object} record
 * @returns {number}
 */
function recordTimestamp(record) {
  if (!record || typeof record !== 'object') return 0;
  const value = record.updated_at !== undefined
    ? record.updated_at
    : (record.updatedAt !== undefined ? record.updatedAt : record.timestamp);
  if (value === undefined || value === null) return 0;
  const num = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Last-write-wins merge of one record collection.
 * Remote wins only when strictly newer; local-only records are never dropped.
 * @param {Array} localRecords
 * @param {Array} remoteRecords
 * @returns {{winners: Array, added: number, updated: number, skipped: number}}
 */
function mergeRecords(localRecords, remoteRecords) {
  const byId = new Map();
  for (const rec of localRecords) {
    if (rec && rec.id !== undefined) byId.set(rec.id, rec);
  }

  const winners = [];
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const remoteRec of remoteRecords) {
    if (!remoteRec || remoteRec.id === undefined) continue;
    const localRec = byId.get(remoteRec.id);

    if (!localRec) {
      winners.push(remoteRec);
      added += 1;
      continue;
    }

    if (recordTimestamp(remoteRec) > recordTimestamp(localRec)) {
      winners.push(remoteRec);
      updated += 1;
    } else {
      skipped += 1;
    }
  }

  return { winners, added, updated, skipped };
}

export class SyncEngine {
  /**
   * @param {Object} opts
   * @param {() => Promise<{canvases: Array, items: Array}>} opts.getLocalState
   * @param {(state: Object) => Promise<void>} opts.applyRemoteState
   * @param {?{fetchRemoteState: Function, pushLocalState: Function}} [opts.remote]
   * @param {() => number} [opts.now]
   */
  constructor({ getLocalState, applyRemoteState, remote = null, now = Date.now } = {}) {
    this.getLocalState = getLocalState;
    this.applyRemoteState = applyRemoteState;
    this.remote = remote;
    this.now = now;
    this.status = {
      syncing: false,
      lastSync: null,
      error: null,
      offlineChanges: 0,
    };
    this.pushDebounceTimer = null;
    this.pushDebounceMs = 1000;
    this.maxRetries = 5;
    this.retryDelayMs = 1000;
    this._abort = null;
    this._abortResolve = null;
    this._loopPromise = null;
  }

  /**
   * Attach or replace the remote adapter after construction.
   * @param {Object} remote
   * @returns {SyncEngine}
   */
  setRemote(remote) {
    this.remote = remote;
    return this;
  }

  /**
   * Start the background sync loop. Resolves immediately — it does NOT await
   * the loop (awaiting it hung every caller forever).
   * @returns {Promise<void>}
   */
  async startSync() {
    if (this.status.syncing) return;
    this.status.syncing = true;
    this.status.error = null;
    this._resetAbort();
    this._loopPromise = this.syncLoop().catch((err) => {
      this.status.error = err?.message || String(err);
      this.status.syncing = false;
    });
  }

  /**
   * Stop the sync loop and wake any pending sleep immediately.
   */
  stopSync() {
    this.status.syncing = false;
    if (this.pushDebounceTimer) {
      clearTimeout(this.pushDebounceTimer);
      this.pushDebounceTimer = null;
    }
    if (this._abortResolve) {
      this._abortResolve();
      this._abortResolve = null;
    }
  }

  _resetAbort() {
    this._abort = new Promise((resolve) => {
      this._abortResolve = resolve;
    });
  }

  /**
   * Sleep that resolves early when the abort signal fires.
   * @param {number} ms
   * @param {?Promise} signal
   */
  async _sleep(ms, signal) {
    const wait = new Promise((resolve) => setTimeout(resolve, ms));
    if (!signal) {
      await wait;
      return;
    }
    await Promise.race([wait, signal]);
  }

  /**
   * Get current sync status.
   * @returns {{syncing: boolean, lastSync: ?Date, error: ?string, offlineChanges: number}}
   */
  getStatus() {
    return { ...this.status };
  }

  /**
   * Push local changes to remote (debounced).
   */
  pushChanges() {
    if (this.pushDebounceTimer) {
      clearTimeout(this.pushDebounceTimer);
    }
    this.pushDebounceTimer = setTimeout(() => this._pushChanges(), this.pushDebounceMs);
  }

  /**
   * Pull remote changes into local state.
   * @returns {Promise<{added: number, updated: number, skipped: number}>}
   */
  async pullChanges() {
    return this._pullChanges();
  }

  /**
   * Internal: the background loop. Exits promptly on stopSync().
   */
  async syncLoop() {
    while (this.status.syncing) {
      const signal = this._abort;
      try {
        await this._performSync();
        await this._sleep(SYNC_INTERVAL_MS, signal);
      } catch (err) {
        this.status.error = err.message;
        console.error('[SyncEngine] Sync error:', err);
        await this._sleep(ERROR_BACKOFF_MS, signal);
      }
    }
  }

  /**
   * Internal: perform one sync cycle (push then pull).
   */
  async _performSync() {
    this.status.error = null;
    await this._pushChanges();
    await this._pullChanges();
    this.status.lastSync = new Date(this.now());
  }

  /**
   * Internal: pull remote records and apply only the last-write-wins winners.
   * @returns {Promise<{added: number, updated: number, skipped: number}>}
   */
  async _pullChanges() {
    if (!this.remote || typeof this.remote.fetchRemoteState !== 'function') {
      return { added: 0, updated: 0, skipped: 0 };
    }

    const remoteState = (await this.remote.fetchRemoteState()) || {};
    const localState = typeof this.getLocalState === 'function'
      ? ((await this.getLocalState()) || {})
      : {};

    const canvasMerge = mergeRecords(localState.canvases || [], remoteState.canvases || []);
    const itemMerge = mergeRecords(localState.items || [], remoteState.items || []);

    const totals = {
      added: canvasMerge.added + itemMerge.added,
      updated: canvasMerge.updated + itemMerge.updated,
      skipped: canvasMerge.skipped + itemMerge.skipped,
    };

    const hasWinners = canvasMerge.winners.length > 0 || itemMerge.winners.length > 0;
    if (hasWinners && typeof this.applyRemoteState === 'function') {
      await this.applyRemoteState({
        canvases: canvasMerge.winners,
        items: itemMerge.winners,
      });
    }

    return totals;
  }

  /**
   * Internal: drain the offline queue, then push the local state upstream.
   */
  async _pushChanges() {
    try {
      const failedMutations = await offlineQueue.getAll();
      if (failedMutations.length > 0) {
        for (const mutation of failedMutations) {
          try {
            await this._applyMutation(mutation);
            await offlineQueue.remove(mutation.id);
          } catch (err) {
            console.warn('[SyncEngine] Failed to retry mutation, keeping in queue:', mutation);
            break;
          }
        }
      }

      const canPush = this.remote
        && typeof this.remote.pushLocalState === 'function'
        && typeof this.getLocalState === 'function';

      if (canPush) {
        const localState = (await this.getLocalState()) || {};
        await this.remote.pushLocalState({
          canvases: localState.canvases || [],
          items: localState.items || [],
        });
      }

      this.status.offlineChanges = await offlineQueue.getCount();
    } catch (err) {
      throw new Error(`Failed to push changes: ${err.message}`);
    }
  }

  /**
   * Internal: apply a single mutation (from offline queue).
   * @param {Object} mutation - { id, type, payload }
   */
  async _applyMutation(mutation) {
    const { type, payload } = mutation;
    switch (type) {
      case 'INSERT_ITEM':
        await store.store.upsertItem(payload);
        break;
      case 'UPDATE_ITEM':
        await store.store.upsertItem(payload);
        break;
      case 'DELETE_ITEM':
        await store.store.deleteItem(payload.id);
        break;
      default:
        throw new Error(`Unknown mutation type: ${type}`);
    }
  }
}

export default SyncEngine;
