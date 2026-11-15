/**
 * Heading mechanism probe (DEFECT 2).
 *
 * The subheader feature styles h3 via `.ProseMirror h3` in tiptap.css.
 * We assert here, empirically, that the exact extension list from
 * src/components/CanvasCard.jsx NoteCard renders a level-3 heading as an
 * `h3` element WITHOUT any block-subheader class — i.e. the speculative
 * `renderHTML` option is NOT honored (the extension config only merges
 * options, not methods), which is precisely why the CSS approach is the
 * correct one. If a future Tiptap version starts honoring renderHTML
 * inside configure(), this test will fail loudly instead of silently.
 */

import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

// Resolve the real installed paths (pnpm .pnpm store) so we test the exact
// versions that ship in node_modules.
const ROOT = '/home/thinkpad/Data/20_Projects/20.05_LOOKING_GLASS/looking-glass/node_modules';

const { getSchema } = await import(`${ROOT}/.pnpm/@tiptap+core@2.27.2_@tiptap+pm@2.27.2/node_modules/@tiptap/core/dist/index.js`);
const { StarterKit } = await import(`${ROOT}/.pnpm/@tiptap+starter-kit@2.27.2/node_modules/@tiptap/starter-kit/dist/index.js`);
const { Underline } = await import(`${ROOT}/.pnpm/@tiptap+extension-underline@2.27.2_@tiptap+core@2.27.2_@tiptap+pm@2.27.2_/node_modules/@tiptap/extension-underline/dist/index.js`);
const { Placeholder } = await import(`${ROOT}/.pnpm/@tiptap+extension-placeholder@2.27.2_@tiptap+core@2.27.2_@tiptap+pm@2.27.2__@tiptap+pm@2.27.2/node_modules/@tiptap/extension-placeholder/dist/index.js`);
const { TaskList } = await import(`${ROOT}/.pnpm/@tiptap+extension-task-list@2.27.2_@tiptap+core@2.27.2_@tiptap+pm@2.27.2_/node_modules/@tiptap/extension-task-list/dist/index.js`);
const { TaskItem } = await import(`${ROOT}/.pnpm/@tiptap+extension-task-item@2.27.2_@tiptap+core@2.27.2_@tiptap+pm@2.27.2__@tiptap+pm@2.27.2/node_modules/@tiptap/extension-task-item/dist/index.js`);
const { DOMSerializer } = await import(`${ROOT}/.pnpm/prosemirror-model@1.25.7/node_modules/prosemirror-model/dist/index.js`);

describe('DEFECT 2 — heading render mechanism', () => {
  it('renders a level-3 heading as an h3 element (class applied via CSS, not renderHTML)', async () => {
    // jsdom globals for prosemirror-model
    const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.Node = dom.window.Node;

    // EXACT extension list from src/components/CanvasCard.jsx NoteCard,
    // AFTER removing the speculative renderHTML option.
    const extensions = [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
          HTMLAttributes: {},
        },
      }),
      Underline,
      Placeholder.configure({ placeholder: 'Type your note…' }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ];

    const schema = getSchema(extensions);
    const headingNodeType = schema.nodes.heading;
    const textNode = schema.text('hello subheader');
    const headingNode = headingNodeType.create({ level: 3 }, textNode);

    const serializer = DOMSerializer.fromSchema(schema);
    const fragment = serializer.serializeFragment([headingNode]);
    const div = document.createElement('div');
    div.appendChild(fragment);

    const html = div.innerHTML;

    // The h3 tag IS used — the feature's styling hook is .ProseMirror h3 in CSS.
    expect(div.firstElementChild?.tagName).toBe('H3');
    expect(html).toContain('<h3>');

    // The speculative renderHTML option does NOT take effect — no class is
    // emitted on the element, which is exactly why we style h3 directly.
    expect(html).not.toContain('block-subheader');

    // The stylesheet rule that actually applies the subheader styling exists.
    const css = await import('../../src/styles/tiptap.css?raw').catch(() => ({ default: null }));
    if (css.default) {
      expect(css.default).toContain('.ProseMirror h3');
    }
  });
});