import { Extension } from '@tiptap/react';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

const RTL = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
/** Direction of the first strong letter, or null when there is none. */
export const dirOf = (s: string) => {
  const m = /\p{L}/u.exec(s);
  return m ? (RTL.test(m[0]) ? 'rtl' : 'ltr') : null;
};

/**
 * Gives each top-level block the direction of its own text, so bullets, checkboxes and quote bars sit on the correct side.
 * dir="auto" cannot do this: it ignores text inside children that carry their own dir. Blocks without letters follow the one above.
 */
export const BlockDirection = Extension.create({
  name: 'blockDirection',
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        decorations(state) {
          const out: Decoration[] = [];
          let last: string | null = null;
          state.doc.forEach((node, pos) => {
            const d = dirOf(node.textContent) ?? last;
            last = d;
            if (d) out.push(Decoration.node(pos, pos + node.nodeSize, { dir: d }));
          });
          return DecorationSet.create(state.doc, out);
        },
      },
    }),
  ],
});
