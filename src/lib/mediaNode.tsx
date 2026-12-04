import { Node, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import type { Media } from './files';
import { MediaView } from '../components/media';

function View({ node, deleteNode, selected }: NodeViewProps) {
  return (
    <NodeViewWrapper className={`md${selected ? ' sel' : ''}`} contentEditable={false} dir={document.documentElement.dir} data-drag-handle>
      <MediaView m={node.attrs as unknown as Media} onRemove={deleteNode} />
    </NodeViewWrapper>
  );
}

/** An image, recording or attachment inside a note. The document only holds a reference; the bytes are in the files table. */
export const MediaNode = Node.create({
  name: 'media',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes: () => ({
    file: { default: '' }, kind: { default: 'file' }, name: { default: '' }, size: { default: 0 }, dur: { default: 0 },
  }),
  parseHTML: () => [{
    tag: 'div[data-madar-media]',
    getAttrs: (el) => {
      try {
        const a = JSON.parse(el.getAttribute('data-madar-media')!);
        return typeof a?.file === 'string' ? { file: a.file, kind: a.kind, name: String(a.name ?? ''), size: Number(a.size) || 0, dur: Number(a.dur) || 0 } : false;
      } catch {
        return false;
      }
    },
  }],
  renderHTML: ({ node }) => ['div', { 'data-madar-media': JSON.stringify(node.attrs) }, node.attrs.name],
  renderText: ({ node }) => (node.attrs.kind === 'file' ? node.attrs.name : ''),
  addNodeView: () => ReactNodeViewRenderer(View, {
    // Buttons and the seek bar handle their own events; only a press on the frame selects or drags the block.
    stopEvent: ({ event }) => !!(event.target as Element).closest?.('button, input'),
  }),
});
