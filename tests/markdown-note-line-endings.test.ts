import test from 'node:test';
import assert from 'node:assert/strict';
import type { MindDocument, MindNode } from '../src/types/mindmap.ts';
import './helpers/load.ts';
const { markdownToNode, nodeToMarkdown } = await import('../src/utils/exportImport.ts');

test('Markdown export normalizes root and child note line endings', () => {
  for (const ending of ['\n', '\r\n', '\r']) {
    const root: MindNode = {
      id: 'r', text: 'Root', note: ['Root one', 'Root two'].join(ending),
      children: [{ id: 'a', text: 'Child', note: ['Child one', '', 'Child two'].join(ending), children: [] }]
    };
    const exported = nodeToMarkdown(root);
    assert.equal(exported.includes('\r'), false);
    assert.ok(exported.includes('> Root one\n> Root two'));
    assert.ok(exported.includes('  > Child one\n  > \n  > Child two'));
    const imported = markdownToNode(exported);
    assert.equal(imported.note, 'Root one\nRoot two');
    assert.equal(imported.children[0].note, 'Child one\n\nChild two');
  }
});
