import test from 'node:test';
import assert from 'node:assert/strict';
import type { MindDocument, MindNode } from '../src/types/mindmap.ts';
import './helpers/load.ts';
const { markdownToNode } = await import('../src/utils/exportImport.ts');

test('removing inline tags preserves separation between surrounding words', () => {
  const node = markdownToNode('# Root\n- plan #work tomorrow #next #later end #last').children[0];
  assert.equal(node.text, 'plan tomorrow end');
  assert.deepEqual(node.tags, ['work', 'next', 'later', 'last']);
  const leading = markdownToNode('# Root\n- #first leading text').children[0];
  assert.equal(leading.text, 'leading text');
  const only = markdownToNode('# Root\n- #only').children[0];
  assert.equal(only.text, '未命名主题');
  assert.equal(markdownToNode('# Root\n- keep  spaces').children[0].text, 'keep  spaces');
});
