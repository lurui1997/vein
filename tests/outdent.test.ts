import test from 'node:test';
import assert from 'node:assert/strict';
import { createNode, outdentNode } from '../src/utils/tree.ts';

test('promoted nodes retain the explicit side of their parent branch', () => {
  for (const side of ['left', 'right'] as const) {
    const child = createNode('Child');
    const parent = createNode('Parent', { side, children: [child] });
    const after = createNode('After');
    const root = createNode('Root', { children: [parent, after] });
    const result = outdentNode(root, child.id);
    assert.deepEqual(result.children.map((n) => n.id), [parent.id, child.id, after.id]);
    assert.equal(result.children[1].side, side);
    assert.equal(parent.children[0], child);
    assert.equal(child.side, undefined);
  }
});

test('promoting within a nested branch does not assign a top-level side', () => {
  const leaf = createNode('Leaf');
  const child = createNode('Child', { children: [leaf] });
  const parent = createNode('Parent', { side: 'left', children: [child] });
  const root = createNode('Root', { children: [parent] });
  const result = outdentNode(root, leaf.id);
  assert.equal(result.children[0].children[1].id, leaf.id);
  assert.equal(result.children[0].children[1].side, undefined);
});
