import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/load.ts';
const { markdownToNode } = await import('../src/utils/exportImport.ts');

test('imports both supported Markdown ordered-list delimiters', () => {
  for (const delimiter of ['.', ')']) {
    const root = markdownToNode([
      '# Root',
      '1' + delimiter + ' [x] [P2] First #work',
      '  2' + delimiter + ' Nested',
      '3' + delimiter + ' Last',
    ].join('\n'));
    assert.deepEqual(root.children.map(n => n.text), ['First', 'Last']);
    assert.equal(root.children[0].checked, true);
    assert.equal(root.children[0].priority, 2);
    assert.deepEqual(root.children[0].tags, ['work']);
    assert.equal(root.children[0].children[0].text, 'Nested');
  }
  assert.equal(markdownToNode('# Root\n- 1) literal').children[0].text, '1) literal');
});
