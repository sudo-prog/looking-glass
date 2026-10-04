// LOOKING GLASS — Zero-dependency test for HistoryManager
// Runs with: node --test tests/unit-node/

import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { HistoryManager } from '../../src/history/HistoryManager.js';
import { AddItemCommand, DeleteItemCommand, MoveItemCommand, UpdateItemCommand } from '../../src/history/HistoryManager.js';

describe('HistoryManager', () => {
  it('should initialize with empty stacks', () => {
    const hm = new HistoryManager();
    assert.deepEqual(hm.getCounts(), { undo: 0, redo: 0 });
  });

  it('should push commands and track counts', () => {
    const hm = new HistoryManager();
    const cmd = new AddItemCommand({ id: 'test' });
    hm.push(cmd);
    assert.deepEqual(hm.getCounts(), { undo: 1, redo: 0 });
  });

  it('should undo and redo correctly', () => {
    const hm = new HistoryManager();
    const cmd = new AddItemCommand({ id: 'test' });
    hm.push(cmd);
    
    const undone = hm.undo();
    assert.equal(undone.command.type, 'add');
    assert.deepEqual(hm.getCounts(), { undo: 0, redo: 1 });
    
    const redone = hm.redo();
    assert.equal(redone.command.type, 'add');
    assert.deepEqual(hm.getCounts(), { undo: 1, redo: 0 });
  });

  it('should clear history', () => {
    const hm = new HistoryManager();
    hm.push(new AddItemCommand({ id: 'test1' }));
    hm.push(new DeleteItemCommand({ id: 'test2' }));
    assert.deepEqual(hm.getCounts(), { undo: 2, redo: 0 });
    
    hm.clear();
    assert.deepEqual(hm.getCounts(), { undo: 0, redo: 0 });
  });

  it('should respect maxHistory limit', () => {
    const hm = new HistoryManager(2);
    hm.push(new AddItemCommand({ id: 'test1' }));
    hm.push(new AddItemCommand({ id: 'test2' }));
    hm.push(new AddItemCommand({ id: 'test3' }));
    assert.deepEqual(hm.getCounts(), { undo: 2, redo: 0 }); // Should only keep 2
  });

  it('should handle MoveItemCommand correctly', () => {
    const hm = new HistoryManager();
    const cmd = new MoveItemCommand('item1', 0, 0, 100, 200);
    hm.push(cmd);
    
    const undone = hm.undo();
    assert.deepEqual(undone.result, { x: 0, y: 0 });
    
    const redone = hm.redo();
    assert.deepEqual(redone.result, { x: 100, y: 200 });
  });

  it('should handle UpdateItemCommand correctly', () => {
    const hm = new HistoryManager();
    const oldData = { title: 'old' };
    const newData = { title: 'new' };
    const cmd = new UpdateItemCommand('item1', oldData, newData);
    hm.push(cmd);
    
    const undone = hm.undo();
    assert.deepEqual(undone.result, oldData);
    
    const redone = hm.redo();
    assert.deepEqual(redone.result, newData);
  });
});