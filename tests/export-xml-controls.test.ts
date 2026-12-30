import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/load.ts';

const { documentToOpml, renderDocumentToSvg } = await import('../src/utils/exportImport.ts');
const { THEMES } = await import('../src/themes/themes.ts');

const doc: any = {
  id: 'd',
  title: 'Title\u0001',
  root: {
    id: 'r',
    text: 'a\u0000b\u0001c\u001F',
    note: 'note\u0002',
    children: [{ id: 'c', text: 'child\u000B', children: [] }],
  },
  layout: 'mindmap',
  themeId: Object.keys(THEMES)[0],
  curveStyle: 'bezier',
  rainbowBranches: false,
  compactMode: false,
  createdAt: 0,
  updatedAt: 0,
};

const invalid = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/;

test('OPML export drops characters that XML 1.0 cannot represent', () => {
  const opml = documentToOpml(doc);
  assert.equal(invalid.test(opml), false);
  assert.ok(opml.includes('text="abc"'));
  assert.ok(opml.includes('_note="note"'));
});

test('SVG export drops characters that XML 1.0 cannot represent', () => {
  const theme = (THEMES as any)[doc.themeId] ?? Object.values(THEMES)[0];
  const svg = renderDocumentToSvg(doc, theme as any);
  assert.equal(invalid.test(svg), false);
  assert.ok(svg.includes('abc'));
});

test('keeps tabs and line breaks in OPML attributes as character references', () => {
  const opml = documentToOpml({ ...doc, root: { ...doc.root, text: 'a\tb\nc', children: [] } });
  assert.ok(opml.includes('a&#9;b&#10;c'));
});
