import { describe, test, expect, vi, beforeEach } from 'vitest';
import {
  hasSeenScenesTour,
  markScenesTourSeen,
  resetScenesTour,
} from '../../src/onboarding/scenesTourStore.js';

describe('scenesTourStore', () => {
  let mockStorage;

  beforeEach(() => {
    mockStorage = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    };
  });

  describe('hasSeenScenesTour', () => {
    test('returns false when key is not set', () => {
      mockStorage.getItem.mockReturnValue(null);
      expect(hasSeenScenesTour(mockStorage)).toBe(false);
    });

    test('returns false when key is set to a non-true value', () => {
      mockStorage.getItem.mockReturnValue('false');
      expect(hasSeenScenesTour(mockStorage)).toBe(false);
    });

    test('returns true when key is set to "true"', () => {
      mockStorage.getItem.mockReturnValue('true');
      expect(hasSeenScenesTour(mockStorage)).toBe(true);
    });

    test('returns false and does not throw when storage.getItem throws', () => {
      mockStorage.getItem.mockImplementation(() => {
        throw new Error('Storage disabled');
      });
      expect(hasSeenScenesTour(mockStorage)).toBe(false);
    });

    test('returns false when storage is undefined', () => {
      expect(hasSeenScenesTour(undefined)).toBe(false);
    });

    test('returns false when storage is null', () => {
      expect(hasSeenScenesTour(null)).toBe(false);
    });

    test('returns false when storage has no getItem method', () => {
      expect(hasSeenScenesTour({})).toBe(false);
    });
  });

  describe('markScenesTourSeen', () => {
    test('calls setItem with the correct key and value', () => {
      markScenesTourSeen(mockStorage);
      expect(mockStorage.setItem).toHaveBeenCalledWith('lg_scenes_tour_seen', 'true');
    });

    test('does not throw when storage.setItem throws', () => {
      mockStorage.setItem.mockImplementation(() => {
        throw new Error('Storage full');
      });
      expect(() => markScenesTourSeen(mockStorage)).not.toThrow();
    });

    test('does not throw when storage is undefined', () => {
      expect(() => markScenesTourSeen(undefined)).not.toThrow();
    });

    test('does not throw when storage is null', () => {
      expect(() => markScenesTourSeen(null)).not.toThrow();
    });

    test('does not throw when storage has no setItem method', () => {
      expect(() => markScenesTourSeen({})).not.toThrow();
    });
  });

  describe('resetScenesTour', () => {
    test('calls removeItem with the correct key', () => {
      resetScenesTour(mockStorage);
      expect(mockStorage.removeItem).toHaveBeenCalledWith('lg_scenes_tour_seen');
    });

    test('does not throw when storage.removeItem throws', () => {
      mockStorage.removeItem.mockImplementation(() => {
        throw new Error('Storage disabled');
      });
      expect(() => resetScenesTour(mockStorage)).not.toThrow();
    });

    test('does not throw when storage is undefined', () => {
      expect(() => resetScenesTour(undefined)).not.toThrow();
    });

    test('does not throw when storage is null', () => {
      expect(() => resetScenesTour(null)).not.toThrow();
    });

    test('does not throw when storage has no removeItem method', () => {
      expect(() => resetScenesTour({})).not.toThrow();
    });
  });

  describe('integration flow', () => {
    test('unseen by default, mark then seen, reset then unseen', () => {
      // Initially unseen
      mockStorage.getItem.mockReturnValue(null);
      expect(hasSeenScenesTour(mockStorage)).toBe(false);

      // Mark as seen
      markScenesTourSeen(mockStorage);
      mockStorage.getItem.mockReturnValue('true');
      expect(hasSeenScenesTour(mockStorage)).toBe(true);

      // Reset
      resetScenesTour(mockStorage);
      mockStorage.getItem.mockReturnValue(null);
      expect(hasSeenScenesTour(mockStorage)).toBe(false);
    });
  });
});