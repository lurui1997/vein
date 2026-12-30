import test from 'node:test';
import assert from 'node:assert/strict';
import { addSiblingNode, createNode } from '../src/utils/tree.ts';

test('missing sibling targets do not add unexpected top-level nodes', () => {
  const root = createNode('Root', { children: [createNode('Existing')] });
  for (const position of ['before', 'after'] as const) {
    assert.equal(addSiblingNode(root, 'deleted-node', createNode('New'), position), root);
  }
});

test('sibling insertion still supports root and existing child targets', () => {
  const child = createNode('Child', { side: 'left' });
  const root = createNode('Root', { children: [child] });
  const before = addSiblingNode(root, child.id, createNode('Before'), 'before');
  assert.deepEqual(before.children.map(n => n.text), ['Before', 'Child']);
  assert.equal(before.children[0].side, 'left');
  const after = addSiblingNode(root, root.id, createNode('Top'));
  assert.deepEqual(after.children.map(n => n.text), ['Child', 'Top']);
});
