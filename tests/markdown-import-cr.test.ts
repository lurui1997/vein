import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/load.ts';
const { markdownToNode } = await import('../src/utils/exportImport.ts');

test('Markdown import accepts LF, CRLF, and standalone CR separators', () => {
  for (const ending of ['\n', '\r\n', '\r']) {
    const root = markdownToNode([
      '# Root', '> Root note', '## Section', '- First #work', '  - Nested', '> Child note'
    ].join(ending));
    assert.equal(root.text, 'Root');
    assert.equal(root.note, 'Root note');
    assert.equal(root.children.length, 1);
    const first = root.children[0].children[0];
    assert.equal(first.text, 'First');
    assert.deepEqual(first.tags, ['work']);
    assert.equal(first.children[0].text, 'Nested');
    assert.equal(first.children[0].note, 'Child note');
  }
});
