import test from 'node:test';
import assert from 'node:assert/strict';
import { isImportableDocument } from '../src/utils/importValidation.ts';

const doc = (extra: Record<string, unknown>) => ({
  title: 'Backup',
  root: { id: 'r', text: 'Root', children: [{ id: 'a', text: 'Child', children: [], ...extra }] },
});

test('accepts supported node ids, markers, sides, and progress values', () => {
  assert.equal(isImportableDocument(doc({ checked: true, collapsed: false, side: 'left', progress: 50, icon: 'star' })), true);
  assert.equal(isImportableDocument(doc({ checked: null, side: 'right', progress: 0, icon: 'check' })), true);
  assert.equal(isImportableDocument({ root: { text: 'Root without id', children: [] } }), true);
});

test('rejects node fields that break selection, markers, or layout', () => {
  for (const extra of [
    { id: 1 },
    { checked: 'yes' },
    { collapsed: 'no' },
    { side: 'up' },
    { progress: 33 },
    { progress: '50' },
    { icon: 'unknown' },
    { icon: 3 },
  ]) {
    assert.equal(isImportableDocument(doc(extra)), false, JSON.stringify(extra));
  }
});
