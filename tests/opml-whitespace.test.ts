import test from 'node:test';
import assert from 'node:assert/strict';
import type { MindDocument } from '../src/types/mindmap.ts';
import './helpers/load.ts';

const { documentToOpml } = await import('../src/utils/exportImport.ts');

test('OPML outline attributes preserve multiline text, tabs, and escaped XML', () => {
  const doc = {
    id: 'd', title: 'Doc <&>', updatedAt: 0,
    root: {
      id: 'r', text: 'first\nsecond\tthird\rfourth & <end>', children: [
        { id: 'c', text: 'child', note: 'note one\nnote two', children: [] }
      ]
    }
  } as MindDocument;
  const opml = documentToOpml(doc);
  assert.ok(opml.includes('<outline text="first&#10;second&#9;third&#13;fourth &amp; &lt;end&gt;">'));
  assert.ok(opml.includes('<outline text="child" _note="note one&#10;note two" />'));
  assert.ok(opml.includes('<title>Doc &lt;&amp;&gt;</title>'));
});
