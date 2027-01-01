import test from 'node:test';
import assert from 'node:assert/strict';
import type { MindDocument, MindNode } from '../src/types/mindmap.ts';
import { THEMES } from '../src/themes/themes.ts';
import './helpers/load.ts';
const { renderDocumentToSvg, documentToOpml } = await import('../src/utils/exportImport.ts');

test('exports remove isolated surrogates and preserve complete Unicode characters', () => {
  const root: MindNode = {
    id: 'r',
    text: 'A\uD800B\uDC00C😀D\uD800😀',
    note: 'note\uDBFF',
    children: [],
  };
  const doc = {
    id: 'd', title: 'Title\uDFFF😀', root, layout: 'mindmap', curveStyle: 'bezier',
    rainbowBranches: true, compactMode: false, updatedAt: 0,
  } as unknown as MindDocument;
  const svg = renderDocumentToSvg(doc, THEMES.paper);
  const opml = documentToOpml(doc);
  for (const output of [svg, opml]) {
    assert.equal(output.isWellFormed(), true);
    assert.ok(output.includes('ABC' + '😀D😀'));
  }
  assert.ok(opml.includes('<title>Title😀</title>'));
});
