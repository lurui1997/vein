import test from 'node:test';
import assert from 'node:assert/strict';
import type { MindNode } from '../src/types/mindmap.ts';
import './helpers/load.ts';

const { markdownToNode } = await import('../src/utils/exportImport.ts');

function shape(node: MindNode): unknown {
  return node.children.length ? [node.text, ...node.children.map(shape)] : node.text;
}

test('nests lists and paragraphs within their Markdown heading sections', () => {
  const root = markdownToNode([
    '# Root',
    '- Before',
    '## First',
    '- Item',
    '  - Nested',
    '### Detail',
    'Description',
    '1. Detail item',
    '## Second',
    '- Last'
  ].join('\n'));
  assert.deepEqual(shape(root), [
    'Root',
    'Before',
    ['First', ['Item', 'Nested'], ['Detail', 'Description', 'Detail item']],
    ['Second', 'Last']
  ]);
});

test('keeps lists directly under the root unchanged when there are no sections', () => {
  assert.deepEqual(shape(markdownToNode('# Root\n- A\n  - B\n- C')), ['Root', ['A', 'B'], 'C']);
  assert.deepEqual(shape(markdownToNode('- A\n- B', 'Fallback')), ['Fallback', 'A', 'B']);
});
