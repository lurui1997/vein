import './helpers/load.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { isImportableDocument } from '../src/utils/importValidation.ts';

const root = { id: 'r', text: 'Root', children: [] };

test('accepts supported document metadata', () => {
  assert.equal(isImportableDocument({
    id: 'doc',
    title: 'Backup',
    root,
    layout: 'logic',
    themeId: 'ink',
    curveStyle: 'bezier',
    rainbowBranches: false,
    compactMode: true,
    createdAt: 1,
    updatedAt: 2,
  }), true);
});

test('rejects document metadata with unsupported values', () => {
  for (const extra of [
    { id: 3 },
    { layout: 'spiral' },
    { themeId: 'neon' },
    { curveStyle: 'zigzag' },
    { rainbowBranches: 'yes' },
    { compactMode: 1 },
    { createdAt: 'yesterday' },
    { updatedAt: Number.NaN },
  ]) {
    assert.equal(isImportableDocument({ title: 'Backup', root, ...extra }), false, JSON.stringify(extra));
  }
});
