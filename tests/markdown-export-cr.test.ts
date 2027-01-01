import test from 'node:test';
import assert from 'node:assert/strict';
import type { MindNode } from '../src/types/mindmap.ts';
import './helpers/load.ts';
const { nodeToMarkdown, markdownToNode } = await import('../src/utils/exportImport.ts');

test('Markdown export flattens every newline convention in node titles', () => {
  for (const ending of ['\n', '\r\n', '\r']) {
    const root: MindNode = {
      id: 'r', text: 'Root' + ending + 'title',
      children: [{ id: 'c', text: 'Child' + ending + 'title', children: [] }],
    };
    const output = nodeToMarkdown(root);
    assert.equal(output, '# Root title\n\n- Child title\n');
    assert.equal(markdownToNode(output).children[0].text, 'Child title');
  }
});
