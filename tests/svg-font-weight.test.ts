import test from 'node:test';
import assert from 'node:assert/strict';
import type { MindDocument, MindNode } from '../src/types/mindmap.ts';
import { THEMES } from '../src/themes/themes.ts';
import './helpers/load.ts';
const { renderDocumentToSvg } = await import('../src/utils/exportImport.ts');

test('SVG export renders explicit node font weights and default weights', () => {
  const root: MindNode = {
    id: 'r', text: 'Root', style: { fontWeight: 'normal' },
    children: [
      { id: 'a', text: 'Medium', style: { fontWeight: 'medium' }, children: [] },
      { id: 'b', text: 'Bold', style: { fontWeight: 'bold' }, children: [] },
      { id: 'c', text: 'Default', children: [] }
    ]
  };
  const doc = { id: 'd', title: 'Doc', root, layout: 'mindmap', curveStyle: 'bezier', rainbowBranches: true, compactMode: false } as MindDocument;
  const svg = renderDocumentToSvg(doc, THEMES.paper);
  for (const [label, weight] of [['Root', 400], ['Medium', 500], ['Bold', 700], ['Default', 600]]) {
    const element = [...svg.matchAll(/<text\b[^>]*>[^<]*<\/text>/g)].map(m => m[0]).find(e => e.endsWith('>' + label + '</text>'));
    assert.ok(element, String(label));
    assert.ok(element.includes('font-weight="' + weight + '"'), element);
  }
});
