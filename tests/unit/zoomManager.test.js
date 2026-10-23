import { vi } from 'vitest';
import { ZoomManager } from '../../src/canvas/ZoomManager.js';

// Mock engine for testing
const createMockEngine = () => {
  return {
    state: { scale: 1 },
    viewport: { clientWidth: 800, clientHeight: 600 },
    zoomTo: vi.fn(),
    panTo: vi.fn(),
    fitToContent: vi.fn()
  };
};

describe('ZoomManager', () => {
  let zoomManager;
  let mockEngine;

  beforeEach(() => {
    mockEngine = createMockEngine();
    zoomManager = new ZoomManager(mockEngine);
  });

  test('should initialize with correct default values', () => {
    expect(zoomManager.min).toBe(0.1);
    expect(zoomManager.max).toBe(3.0);
    expect(zoomManager.step).toBe(0.1);
    expect(zoomManager.engine).toBe(mockEngine);
  });

  test('zoomIn should increase scale within bounds', () => {
    mockEngine.state.scale = 1.0;
    zoomManager.zoomIn();
    
    expect(mockEngine.zoomTo).toHaveBeenCalledWith(
      1.1, // 1.0 * (1 + 0.1)
      400, // 800 / 2
      300  // 600 / 2
    );
  });

  test('zoomIn should not exceed max scale', () => {
    mockEngine.state.scale = 3.0;
    zoomManager.zoomIn();
    
    expect(mockEngine.zoomTo).toHaveBeenCalledWith(
      3.0, // should stay at max
      400,
      300
    );
  });

  test('zoomOut should decrease scale within bounds', () => {
    mockEngine.state.scale = 1.0;
    zoomManager.zoomOut();
    
    expect(mockEngine.zoomTo).toHaveBeenCalledWith(
      0.9, // 1.0 * (1 - 0.1)
      400,
      300
    );
  });

  test('zoomOut should not go below min scale', () => {
    mockEngine.state.scale = 0.1;
    zoomManager.zoomOut();
    
    expect(mockEngine.zoomTo).toHaveBeenCalledWith(
      0.1, // should stay at min
      400,
      300
    );
  });

  test('reset should reset scale to 1 and pan to origin', () => {
    zoomManager.reset();
    
    expect(mockEngine.zoomTo).toHaveBeenCalledWith(
      1,
      400,
      300
    );
    expect(mockEngine.panTo).toHaveBeenCalledWith(0, 0);
  });

  test('fitToContent should call engine.fitToContent', () => {
    zoomManager.fitToContent();
    
    expect(mockEngine.fitToContent).toHaveBeenCalled();
  });
});