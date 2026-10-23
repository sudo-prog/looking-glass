import { HistoryManager, AddItemCommand, DeleteItemCommand, MoveItemCommand, UpdateItemCommand, GroupCommand, StackCommand, FolderCommand } from '../../src/history/HistoryManager.js';

describe('HistoryManager', () => {
  let historyManager;

  beforeEach(() => {
    historyManager = new HistoryManager(100); // default max history
  });

  test('should initialize with empty stacks', () => {
    expect(historyManager.undoStack).toHaveLength(0);
    expect(historyManager.redoStack).toHaveLength(0);
    expect(historyManager.maxHistory).toBe(100);
  });

  test('should push commands to undo stack and clear redo stack', () => {
    const command = new AddItemCommand({ id: 'test-id' });
    historyManager.push(command);
    
    expect(historyManager.undoStack).toHaveLength(1);
    expect(historyManager.undoStack[0]).toBe(command);
    expect(historyManager.redoStack).toHaveLength(0);
  });

  test('should respect max history limit', () => {
    const smallHistoryManager = new HistoryManager(3);
    
    // Push 4 commands
    for (let i = 0; i < 4; i++) {
      smallHistoryManager.push(new AddItemCommand({ id: `item-${i}` }));
    }
    
    // Should only keep the last 3
    expect(smallHistoryManager.undoStack).toHaveLength(3);
    expect(smallHistoryManager.undoStack[0].item.id).toBe('item-1');
    expect(smallHistoryManager.undoStack[1].item.id).toBe('item-2');
    expect(smallHistoryManager.undoStack[2].item.id).toBe('item-3');
  });

  test('should return null when trying to undo from empty stack', () => {
    expect(historyManager.canUndo()).toBeFalsy();
    expect(historyManager.undo()).toBeNull();
  });

  test('should return null when trying to redo from empty stack', () => {
    expect(historyManager.canRedo()).toBeFalsy();
    expect(historyManager.redo()).toBeNull();
  });

  test('should correctly undo and redo AddItemCommand', () => {
    const item = { id: 'test-id', type: 'note' };
    const command = new AddItemCommand(item);
    
    historyManager.push(command);
    
    // Should be able to undo
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
    
    const undoResult = historyManager.undo();
    expect(undoResult).toEqual({ command, result: null });
    expect(historyManager.canUndo()).toBeFalsy();
    expect(historyManager.canRedo()).toBeTruthy();
    
    // Should be able to redo
    const redoResult = historyManager.redo();
    expect(redoResult).toEqual({ command, result: null });
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
  });

  test('should correctly undo and redo DeleteItemCommand', () => {
    const item = { id: 'test-id', type: 'note' };
    const command = new DeleteItemCommand(item);
    
    historyManager.push(command);
    
    // Should be able to undo
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
    
    const undoResult = historyManager.undo();
    expect(undoResult).toEqual({ command, result: null });
    expect(historyManager.canUndo()).toBeFalsy();
    expect(historyManager.canRedo()).toBeTruthy();
    
    // Should be able to redo
    const redoResult = historyManager.redo();
    expect(redoResult).toEqual({ command, result: null });
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
  });

  test('should correctly undo and redo MoveItemCommand', () => {
    const itemId = 'test-item';
    const command = new MoveItemCommand(itemId, 0, 0, 100, 200);
    
    historyManager.push(command);
    
    // Should be able to undo
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
    
    const undoResult = historyManager.undo();
    expect(undoResult).toEqual({ 
      command, 
      result: { x: 0, y: 0 } 
    });
    expect(historyManager.canUndo()).toBeFalsy();
    expect(historyManager.canRedo()).toBeTruthy();
    
    // Should be able to redo
    const redoResult = historyManager.redo();
    expect(redoResult).toEqual({ 
      command, 
      result: { x: 100, y: 200 } 
    });
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
  });

  test('should correctly undo and redo UpdateItemCommand', () => {
    const itemId = 'test-item';
    const oldData = { title: 'Old Title' };
    const newData = { title: 'New Title' };
    const command = new UpdateItemCommand(itemId, oldData, newData);
    
    historyManager.push(command);
    
    // Should be able to undo
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
    
    const undoResult = historyManager.undo();
    expect(undoResult).toEqual({ 
      command, 
      result: oldData 
    });
    expect(historyManager.canUndo()).toBeFalsy();
    expect(historyManager.canRedo()).toBeTruthy();
    
    // Should be able to redo
    const redoResult = historyManager.redo();
    expect(redoResult).toEqual({ 
      command, 
      result: newData 
    });
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
  });

  test('should correctly undo GroupCommand', () => {
    const group = { id: 'group-1' };
    const childUpdates = [
      { id: 'child-1' },
      { id: 'child-2' }
    ];
    const command = new GroupCommand(group, childUpdates);
    
    historyManager.push(command);
    
    // Should be able to undo
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
    
    const undoResult = historyManager.undo();
    expect(undoResult).toEqual({ 
      command, 
      result: {
        groupToRemove: 'group-1',
        childIds: ['child-1', 'child-2']
      } 
    });
    expect(historyManager.canUndo()).toBeFalsy();
    expect(historyManager.canRedo()).toBeTruthy();
    
    // Should be able to redo
    const redoResult = historyManager.redo();
    expect(redoResult).toEqual({ command, result: null });
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
  });

  test('should correctly undo StackCommand', () => {
    const stackItem = { id: 'stack-1' };
    const sourceItems = [
      { id: 'item-1' },
      { id: 'item-2' }
    ];
    const command = new StackCommand(stackItem, sourceItems);
    
    historyManager.push(command);
    
    // Should be able to undo
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
    
    const undoResult = historyManager.undo();
    expect(undoResult).toEqual({ 
      command, 
      result: {
        stackToRemove: 'stack-1',
        restoredItems: sourceItems
      } 
    });
    expect(historyManager.canUndo()).toBeFalsy();
    expect(historyManager.canRedo()).toBeTruthy();
    
    // Should be able to redo
    const redoResult = historyManager.redo();
    expect(redoResult).toEqual({ command, result: null });
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
  });

  test('should correctly undo FolderCommand', () => {
    const folderItem = { id: 'folder-1' };
    const sourceItems = [
      { id: 'item-1' },
      { id: 'item-2' }
    ];
    const command = new FolderCommand(folderItem, sourceItems);
    
    historyManager.push(command);
    
    // Should be able to undo
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
    
    const undoResult = historyManager.undo();
    expect(undoResult).toEqual({ 
      command, 
      result: {
        folderToRemove: 'folder-1',
        restoredItems: sourceItems
      } 
    });
    expect(historyManager.canUndo()).toBeFalsy();
    expect(historyManager.canRedo()).toBeTruthy();
    
    // Should be able to redo
    const redoResult = historyManager.redo();
    expect(redoResult).toEqual({ command, result: null });
    expect(historyManager.canUndo()).toBeTruthy();
    expect(historyManager.canRedo()).toBeFalsy();
  });

  test('should get correct counts', () => {
    expect(historyManager.getCounts()).toEqual({ undo: 0, redo: 0 });
    
    historyManager.push(new AddItemCommand({ id: 'item-1' }));
    historyManager.push(new AddItemCommand({ id: 'item-2' }));
    
    expect(historyManager.getCounts()).toEqual({ undo: 2, redo: 0 });
    
    historyManager.undo();
    
    expect(historyManager.getCounts()).toEqual({ undo: 1, redo: 1 });
    
    historyManager.redo();
    
    expect(historyManager.getCounts()).toEqual({ undo: 2, redo: 0 });
  });

  test('should clear stacks', () => {
    historyManager.push(new AddItemCommand({ id: 'item-1' }));
    historyManager.push(new AddItemCommand({ id: 'item-2' }));
    
    expect(historyManager.undoStack).toHaveLength(2);
    expect(historyManager.redoStack).toHaveLength(0);
    
    historyManager.clear();
    
    expect(historyManager.undoStack).toHaveLength(0);
    expect(historyManager.redoStack).toHaveLength(0);
  });
});