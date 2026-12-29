import test from 'node:test';
import assert from 'node:assert/strict';
import { createNode, searchNodes } from '../src/utils/tree.ts';

test('finds tags with or without the displayed hash prefix', () => {
  const tagged = createNode('Plan', { tags: ['Work'] });
  const literal = createNode('Issue #work');
  const other = createNode('Other');
  const root = createNode('Root', { children: [tagged, literal, other] });
  assert.deepEqual(searchNodes(root, '#WORK').map((hit) => hit.node.id), [tagged.id, literal.id]);
  assert.deepEqual(searchNodes(root, 'work').map((hit) => hit.node.id), [tagged.id, literal.id]);
  assert.deepEqual(searchNodes(root, '#missing'), []);
  assert.deepEqual(searchNodes(root, '#').map((hit) => hit.node.id), [literal.id]);
  assert.deepEqual(searchNodes(root, '  '), []);
});
