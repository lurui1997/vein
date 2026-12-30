import test from 'node:test';
import assert from 'node:assert/strict';
import type { CurveStyle, MindDocument, ThemeDefinition } from '../src/types/mindmap.ts';
import { THEMES } from '../src/themes/themes.ts';
import './helpers/load.ts';

const { renderDocumentToSvg } = await import('../src/utils/exportImport.ts');

function render(color: string, curveStyle: CurveStyle, theme: ThemeDefinition = THEMES.paper) {
  const doc = {
    id: 'd', title: 'Doc', layout: 'mindmap', curveStyle, rainbowBranches: true,
    compactMode: false,
    root: {
      id: 'r', text: 'Root', children: [{
        id: 'a', text: 'A', style: { fill: color, borderColor: color, textColor: color, branchColor: color },
        children: [{ id: 'b', text: 'B', style: { shape: 'underline' }, children: [] }]
      }]
    }
  } as unknown as MindDocument;
  return renderDocumentToSvg(doc, theme);
}

test('SVG export preserves normal colors for filled and stroked branches', () => {
  for (const curve of ['tapered', 'bezier'] as const) {
    const svg = render('#123456', curve);
    assert.ok(svg.includes('fill="#123456"'));
    assert.ok(svg.includes('stroke="#123456"'));
  }
});

test('SVG export escapes special characters in all color attributes', () => {
  for (const curve of ['tapered', 'bezier'] as const) {
    const color = 'red" & <blue>';
    const svg = render(color, curve, { ...THEMES.paper, canvasBg: color });
    assert.equal(svg.includes(color), false);
    const escaped = 'red&quot; &amp; &lt;blue&gt;';
    assert.ok(svg.split(escaped).length - 1 >= 7);
  }
});
