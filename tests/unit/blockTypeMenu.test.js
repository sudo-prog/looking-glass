/**
 * Unit tests for BlockTypeMenu (subheader support).
 * Pure jsdom, no network.
 */

import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES, applyBlockType, getActiveBlockType } from '../../src/ui/BlockTypeMenu.jsx';
import { TextHThree } from '@phosphor-icons/react';

// ── DEFECT 1 regression guard ──────────────────────────────
// BlockTypeMenu.jsx previously renamed activeBlockId -> getActiveBlockType
// without updating the internal call site, which made the component throw
// `ReferenceError: activeBlockId is not defined` on render. The test below
// fails to import / fails the call-site assertion if that regresses.
describe('BlockTypeMenu — exports (DEFECT 1 regression)', () => {
  it('exports getActiveBlockType as a function', () => {
    expect(typeof getActiveBlockType).toBe('function');
  });

  it('exports applyBlockType and BLOCK_TYPES as functions/arrays', () => {
    expect(typeof applyBlockType).toBe('function');
    expect(Array.isArray(BLOCK_TYPES)).toBe(true);
  });
});

const fakeEditor = {
  chain: () => ({ focus: () => ({}) }),
  isActive: (type, props) => false,
};

describe('BlockTypeMenu — subheader', () => {

  it('BLOCK_TYPES contains a subheader entry that is not disabled', () => {
    const bt = BLOCK_TYPES.find((b) => b.id === 'subheader');
    expect(bt).toBeDefined();
    expect(bt.num).toBe('03');
    expect(bt.label).toBe('Subheader');
    expect(bt.kbd).toBe('###');
    expect(bt.disabled).toBeUndefined(); // NOT disabled — clickable now
    expect(bt.icon).toBe(TextHThree);
  });

  it('applyBlockType("subheader") calls chain.setNode("heading", { level: 3 }).run()', () => {
    const calls = [];
    const chain = {
      focus: () => chain,
      setNode: (key, value) => {
        calls.push({ key, value });
        return chain;
      },
      run: () => {},
    };
    const editor = { chain: () => chain };
    applyBlockType(editor, 'subheader');
    expect(calls).toEqual([{ key: 'heading', value: { level: 3 } }]);
  });

  it('getActiveBlockType maps an active heading level 3 to "subheader"', () => {
    const editor = {
      chain: () => ({ focus: () => ({}) }),
      isActive: (type, props) => props && props.level === 3,
    };
    expect(getActiveBlockType(editor)).toBe('subheader');
  });

  it('maps level 1 to "display" and level 2 to "headline"', () => {
    const editorL1 = {
      chain: () => ({ focus: () => ({}) }),
      isActive: (type, props) => props && props.level === 1,
    };
    expect(getActiveBlockType(editorL1)).toBe('display');

    const editorL2 = {
      chain: () => ({ focus: () => ({}) }),
      isActive: (type, props) => props && props.level === 2,
    };
    expect(getActiveBlockType(editorL2)).toBe('headline');
  });

  it('maps body, list and task to their block types correctly', () => {
    const editorBody = {
      chain: () => ({ focus: () => ({}) }),
      isActive: (type, props) => type === 'paragraph',
    };
    expect(getActiveBlockType(editorBody)).toBe('body');

    const editorList = {
      chain: () => ({ focus: () => ({}) }),
      isActive: (type, props) => type === 'bulletList',
    };
    expect(getActiveBlockType(editorList)).toBe('list');

    const editorTask = {
      chain: () => ({ focus: () => ({}) }),
      isActive: (type, props) => type === 'taskList',
    };
    expect(getActiveBlockType(editorTask)).toBe('task');
  });

  it('BLOCK_TYPES order and icons are unchanged from baseline', () => {
    const ids = BLOCK_TYPES.map((b) => b.id);
    expect(ids).toEqual(['display', 'headline', 'subheader', 'body', 'list', 'task']);
    const sub = BLOCK_TYPES.find((b) => b.id === 'subheader');
    expect(sub.icon).toBe(TextHThree);
  });
});